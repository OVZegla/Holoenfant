// Client du worker Whisper (reconnaissance locale).
export class ASR {
  constructor(base, diag) {
    this.base = base; this.diag = diag; this.id = 0; this.pend = new Map(); this.ready = false;
  }
  load(onProgress) {
    this.worker = new Worker(new URL('./asr.worker.js', import.meta.url), { type: 'module' });
    const t0 = performance.now();
    return new Promise((resolve, reject) => {
      this.worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'progress') onProgress?.(m);
        else if (m.type === 'ready') { this.ready = true; this.diag.set('asr', `Whisper Tiny prêt en ${Math.round(performance.now() - t0)} ms (préchauffage ${m.warmupMs} ms) — local, WebAssembly, ${self.crossOriginIsolated ? 'multi-fil' : '1 fil'}`, 'ok'); resolve(m); }
        else if (m.type === 'error' && !m.id) { this.diag.set('asr', `Whisper indisponible : ${m.message}`, 'bad'); reject(new Error(m.message)); }
        else if (m.id && this.pend.has(m.id)) { const p = this.pend.get(m.id); this.pend.delete(m.id); m.type === 'error' ? p.rej(new Error(m.message)) : p.res(m); }
      };
      this.worker.onerror = (e) => { this.diag.set('asr', `Whisper : erreur du worker (${e.message})`, 'bad'); reject(e); };
      this.worker.postMessage({ type: 'load', base: this.base });
    });
  }
  transcribe(audio, prompt, timeoutMs = 20000) {
    return new Promise((res, rej) => {
      const i = ++this.id; const timer = setTimeout(() => { this.pend.delete(i); rej(new Error('délai dépassé')); }, timeoutMs);
      this.pend.set(i, { res: (m) => { clearTimeout(timer); res(m); }, rej: (e) => { clearTimeout(timer); rej(e); } });
      this.worker.postMessage({ type: 'transcribe', id: i, audio, prompt }, [audio.buffer]);
    });
  }
}
