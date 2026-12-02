// Voix de Nino, 100 % locale, en trois niveaux :
//  1. clips Kokoro préenregistrés (voix « cartoon ») pour les répliques fixes et l'aventure du coffre ;
//  2. Kokoro-82M en direct dans un worker si l'appareil est assez rapide (RTF mesuré au lancement) ;
//  3. sinon voix système française signalée comme locale, hauteur relevée.
// La bouche suit le niveau sonore réel (niveaux 1-2) ou des syllabes estimées (niveau 3).

const PITCH = 1.26, TEMPO = 1.05; // même effet « cartoon » que les clips (cf. tools/build-voice.py)

export class Voice {
  constructor(audio, settings, diag) {
    this.audio = audio; this.settings = settings; this.diag = diag;
    this.clips = {}; this.buffers = new Map(); this.pending = new Map();
    this.kokoro = null; this.kokoroReady = false; this.rtf = null; this.level = 0;
    this.speaking = false; this.cancelled = false;
  }

  async init(base) {
    this.base = base;
    try {
      const idx = await (await fetch(new URL('assets/voice/index.json', base))).json();
      this.clips = idx.clips || {};
      this.diag.set('clips', `${Object.keys(this.clips).length} répliques préenregistrées (Kokoro, voix cartoon)`, 'ok');
    } catch { this.diag.set('clips', 'clips préenregistrés indisponibles', 'bad'); }
    this.loadSystemVoices();
  }

  // Charge Kokoro en arrière-plan puis mesure la vitesse (temps de calcul / durée audio).
  startKokoro(onProgress) {
    if (this.settings.voiceMode === 'system' || this.settings.voiceMode === 'clips-system') { this.diag.set('kokoro', 'désactivé par le réglage « voix »', 'warn'); return Promise.resolve(); }
    this.kokoro = new Worker(new URL('./tts.worker.js', import.meta.url), { type: 'module' });
    let id = 0; const pend = new Map();
    this.kokoroCall = (msg) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); this.kokoro.postMessage({ ...msg, id: i }); });
    return new Promise((resolve) => {
      this.kokoro.onmessage = async (e) => {
        const m = e.data;
        if (m.type === 'progress') onProgress?.(m);
        else if (m.type === 'ready') {
          const t = performance.now();
          const a = await this.kokoroCall({ type: 'synth', text: 'Il était une fois un petit renard.', speed: TEMPO / PITCH });
          const audioMs = (a.audio.length / 24000) * 1000 / PITCH * TEMPO;
          this.rtf = (performance.now() - t) / audioMs;
          this.kokoroReady = true;
          const fast = this.rtf < 0.9 || this.settings.voiceMode === 'kokoro';
          this.useKokoroLive = fast;
          this.diag.set('kokoro', `Kokoro prêt (chargement ${m.loadMs} ms), RTF ${this.rtf.toFixed(2)} → ${fast ? 'histoires en direct avec Kokoro' : 'trop lent ici : histoires en voix système'}`, fast ? 'ok' : 'warn');
          resolve();
        } else if (m.type === 'error') {
          if (m.id && pend.get(m.id)) pend.get(m.id).rej(new Error(m.message));
          else { this.diag.set('kokoro', `Kokoro indisponible : ${m.message}`, 'bad'); resolve(); }
        } else if (m.id && pend.get(m.id)) { pend.get(m.id).res(m); pend.delete(m.id); }
      };
      this.kokoro.postMessage({ type: 'load', base: this.base });
    });
  }

  loadSystemVoices() {
    const fill = () => {
      const vs = (speechSynthesis.getVoices() || []).filter((v) => /^fr/i.test(v.lang));
      this.systemVoices = vs.sort((a, b) => (b.localService - a.localService) || (/(Amélie|Thomas|Audrey|Aurélie|Marie|Daniel)/.test(b.name) - /(Amélie|Thomas|Audrey|Aurélie|Marie|Daniel)/.test(a.name)));
      const local = vs.filter((v) => v.localService);
      this.diag.set('sysvoice', vs.length ? `${vs.length} voix françaises système, dont ${local.length} locales (${local.slice(0, 4).map((v) => v.name).join(', ') || 'aucune'})` : 'aucune voix française système', local.length ? 'ok' : 'warn');
      this.onVoices?.(this.systemVoices);
    };
    if (window.speechSynthesis) { fill(); speechSynthesis.onvoiceschanged = fill; }
  }

  // Déblocage iOS : premier énoncé dans le geste de l'adulte.
  unlockSystem() { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* indisponible */ } }

  tierFor(text) {
    if (this.clips[text] && this.settings.voiceMode !== 'system' && this.settings.voiceMode !== 'kokoro') return 'clip';
    if (this.kokoroReady && (this.useKokoroLive || this.settings.voiceMode === 'kokoro') && this.settings.voiceMode !== 'system' && this.settings.voiceMode !== 'clips-system') return 'kokoro';
    if (this.clips[text] && this.settings.voiceMode !== 'system') return 'clip';
    return 'system';
  }

  // Prépare à l'avance les répliques à venir (clips décodés, synthèse Kokoro en file).
  prefetch(texts) {
    for (const t of texts.slice(0, 3)) {
      const tier = this.tierFor(t);
      if (tier === 'clip' && !this.pending.has(t)) this.pending.set(t, this._loadClip(t));
      if (tier === 'kokoro' && !this.pending.has(t)) this.pending.set(t, this._synth(t));
    }
  }

  async _loadClip(text) {
    const url = new URL(`assets/voice/${this.clips[text]}`, this.base);
    const buf = await (await fetch(url)).arrayBuffer();
    const ab = await this.audio.ctx.decodeAudioData(buf);
    return { buffer: ab, rate: 1 };
  }
  async _synth(text) {
    const m = await this.kokoroCall({ type: 'synth', text, speed: TEMPO / PITCH });
    const ab = this.audio.ctx.createBuffer(1, m.audio.length, 24000); ab.copyToChannel(m.audio, 0);
    this.diag.set('lastSynth', `Kokoro : ${m.ms} ms pour ${(m.audio.length / 24000 / PITCH * TEMPO).toFixed(1)} s de parole`, 'ok');
    return { buffer: ab, rate: PITCH };
  }

  async say(text, upcoming = []) {
    this.cancelled = false;
    const tier = this.tierFor(text);
    this.prefetch(upcoming);
    const t0 = performance.now();
    try {
      if (tier === 'system') await this._sayDevice(text);
      else {
        let p = this.pending.get(text);
        if (!p) p = tier === 'clip' ? this._loadClip(text) : this._synth(text);
        this.pending.delete(text);
        const { buffer, rate } = await p;
        this.diag.set('latency', `dernière réplique (${tier}) démarrée en ${Math.round(performance.now() - t0)} ms`, 'ok');
        if (!this.cancelled) await this._play(buffer, rate);
      }
    } catch (err) {
      this.diag.set('voiceErr', `voix : ${err.message} → repli voix système`, 'warn');
      if (!this.cancelled) await this._sayDevice(text);
    }
  }

  _play(buffer, rate) {
    const ctx = this.audio.ctx;
    return new Promise((resolve) => {
      const src = ctx.createBufferSource(); src.buffer = buffer; src.playbackRate.value = rate;
      const an = ctx.createAnalyser(); an.fftSize = 512; const data = new Float32Array(an.fftSize);
      src.connect(an); an.connect(this.audio.out);
      this.current = src; this.speaking = true;
      const tick = () => {
        if (!this.speaking) return;
        an.getFloatTimeDomainData(data); let e = 0; for (let i = 0; i < data.length; i++) e += data[i] * data[i];
        const rms = Math.sqrt(e / data.length); this.level = Math.min(1, Math.max(0, (rms - 0.012) * 7.5));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      src.onended = () => { this.speaking = false; this.level = 0; this.current = null; resolve(); };
      src.start();
    });
  }

  _sayDevice(text) {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      const v = this.systemVoices?.find((x) => x.name === this.settings.sysVoice) || this.systemVoices?.find((x) => x.localService) || this.systemVoices?.[0];
      if (v) u.voice = v; u.lang = 'fr-FR'; u.pitch = this.settings.sysPitch ?? 1.4; u.rate = 1.0; u.volume = this.settings.volume ?? 1;
      // syllabes estimées → mouvement de bouche approximatif, recalé à chaque mot si le navigateur envoie « boundary »
      let start = 0, wordAt = 0;
      const tick = () => {
        if (!this.speaking) return;
        const t = (performance.now() - wordAt) / 1000;
        this.level = 0.15 + 0.6 * Math.max(0, Math.sin(t * Math.PI * 2 * 5.2)) * (t < 0.6 ? 1 : 0.4);
        requestAnimationFrame(tick);
      };
      u.onstart = () => { start = wordAt = performance.now(); this.speaking = true; requestAnimationFrame(tick); };
      u.onboundary = () => { wordAt = performance.now(); };
      const done = () => { this.speaking = false; this.level = 0; resolve(); };
      u.onend = done; u.onerror = done;
      speechSynthesis.speak(u);
      setTimeout(() => { if (!this.speaking && start === 0) { done(); } }, 4000 + text.length * 120); // garde-fou
    });
  }

  stop() {
    this.cancelled = true; this.speaking = false; this.level = 0;
    try { this.current?.stop(); } catch { /* déjà arrêté */ }
    try { speechSynthesis.cancel(); } catch { /* indisponible */ }
  }
}
