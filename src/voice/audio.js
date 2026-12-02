// Audio : contexte WebAudio, micro (tours de parole, détection de fin de phrase), signaux sonores synthétisés.
// Le son du micro n'est jamais stocké ni envoyé : seuls les extraits de parole sont passés au worker Whisper local.

export class AudioEngine {
  constructor(settings, diag) {
    this.settings = settings; this.diag = diag;
    this.ctx = null; this.stream = null; this.node = null; this.src = null;
    this.listening = null;
  }

  // Doit être appelé dans le geste de l'adulte (déblocage audio iOS).
  async unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = this.ctx || new AC({ latencyHint: 'interactive' });
    if (this.ctx.state !== 'running') await this.ctx.resume();
    const b = this.ctx.createBuffer(1, 1, 22050); const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0);
    this.out = this.ctx.createGain(); this.out.gain.value = this.settings.volume ?? 1; this.out.connect(this.ctx.destination);
    await this.ctx.audioWorklet.addModule(new URL('worklets/capture.js', this.settings.base).href);
    this._setSession('playback');
    return this.ctx;
  }

  _setSession(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* API absente */ } }

  async requestMic() {
    const constraints = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    return stream;
  }

  async _openMic() {
    if (this.stream) return;
    this._setSession('play-and-record');
    this.stream = await this.requestMic();
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.ctx, 'nino-capture');
    const mute = this.ctx.createGain(); mute.gain.value = 0; // le worklet doit être relié à la sortie pour tourner
    this.src.connect(this.node); this.node.connect(mute); mute.connect(this.ctx.destination);
    this.node.port.onmessage = (e) => this.listening?.onFrame(e.data);
  }

  closeMic() {
    if (this.node) { this.node.port.onmessage = null; try { this.node.disconnect(); this.src.disconnect(); } catch { /* déjà fermé */ } }
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null; this.node = null; this.src = null;
    this._setSession('playback');
  }

  // Écoute un tour : attend le début de parole (ou le silence), puis la courte pause de fin.
  // Retour : { type: 'speech', audio16k } | { type: 'silence' } | { type: 'aborted' }
  async listen({ timeoutMs = 9000, maxSpeechMs = 7000, endSilenceMs = 850, onSpeechStart } = {}) {
    await this._openMic();
    const sr = this.ctx.sampleRate; const frameMs = (1024 / sr) * 1000;
    return new Promise((resolve) => {
      let floor = null, calib = [], speaking = false, voiced = 0, quiet = 0, chunks = [], pre = [], startAt = performance.now(), speechMs = 0;
      const finish = (res) => { clearTimeout(timer); this.listening = null; if (this.settings.micOff) this.closeMic(); resolve(res); };
      const timer = setTimeout(() => { if (!speaking) finish({ type: 'silence' }); }, timeoutMs);
      this.listening = {
        abort: () => finish({ type: 'aborted' }),
        onFrame: (f) => {
          let e = 0; for (let i = 0; i < f.length; i++) e += f[i] * f[i]; const rms = Math.sqrt(e / f.length);
          this.level = rms;
          if (floor === null) { calib.push(rms); if (calib.length * frameMs >= 250) { calib.sort((a, b) => a - b); floor = Math.max(0.0025, calib[Math.floor(calib.length / 2)]); } pre.push(f); return; }
          const on = Math.max(floor * 3.2, 0.012), keep = Math.max(floor * 2.0, 0.008);
          if (!speaking) {
            pre.push(f); if (pre.length > 14) pre.shift(); // ~300 ms gardés avant le début
            voiced = rms > on ? voiced + 1 : 0;
            if (voiced >= 3) { speaking = true; chunks = [...pre]; quiet = 0; onSpeechStart?.(); }
          } else {
            chunks.push(f); speechMs += frameMs;
            quiet = rms > keep ? 0 : quiet + frameMs;
            if (quiet >= endSilenceMs || speechMs >= maxSpeechMs) {
              const audio = AudioEngine.toMono16k(chunks, sr);
              finish({ type: 'speech', audio16k: audio, ms: Math.round(performance.now() - startAt) });
            }
          }
        },
      };
    });
  }

  abortListen() { this.listening?.abort(); }

  static toMono16k(chunks, sr) {
    const n = chunks.reduce((s, c) => s + c.length, 0); const all = new Float32Array(n); let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    if (sr === 16000) return all;
    const ratio = sr / 16000, m = Math.floor(n / ratio), out = new Float32Array(m);
    for (let i = 0; i < m; i++) { // moyenne sur la fenêtre (passe-bas simple) puis décimation
      const a = Math.floor(i * ratio), b = Math.min(n, Math.floor((i + 1) * ratio)); let s = 0; for (let k = a; k < b; k++) s += all[k]; out[i] = s / Math.max(1, b - a);
    }
    // normalisation douce du niveau (voix d'enfant parfois faible)
    let peak = 0; for (let i = 0; i < m; i++) peak = Math.max(peak, Math.abs(out[i]));
    if (peak > 0 && peak < 0.5) { const g = Math.min(4, 0.5 / peak); for (let i = 0; i < m; i++) out[i] *= g; }
    return out;
  }

  // ---------- signaux sonores (synthétisés, aucun fichier) ----------
  tone(freq, dur, { type = 'sine', gain = 0.18, at = 0, slide = 0 } = {}) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  earcon() { this.tone(880, 0.16, { gain: 0.16 }); this.tone(1318.5, 0.22, { gain: 0.14, at: 0.12 }); return new Promise((r) => setTimeout(r, 380)); }
  sfx(name, i = 0) {
    switch (name) {
      case 'coin': this.tone(1567.98, 0.12, { type: 'triangle', gain: 0.16 }); this.tone(2093, 0.25, { type: 'triangle', gain: 0.12, at: 0.06 }); break;
      case 'bonk': this.tone(220, 0.25, { type: 'square', gain: 0.06, slide: 0.5 }); break;
      case 'chime': this.tone([659.25, 783.99, 987.77, 1174.66, 1318.5, 1567.98, 1760][Math.max(0, i) % 7], 0.35, { gain: 0.12 }); break;
      case 'unlock': [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => this.tone(f, 0.4, { type: 'triangle', gain: 0.13, at: k * 0.09 })); break;
      case 'magic': for (let k = 0; k < 6; k++) this.tone(900 + k * 220, 0.18, { gain: 0.07, at: k * 0.05 }); break;
      case 'whoosh': this.tone(300, 0.4, { type: 'sawtooth', gain: 0.03, slide: 3 }); break;
      default: break;
    }
  }
}
