// Test navigateur : Whisper Tiny (local, WebAssembly, worker) sur des phrases d'enfant synthétiques.
const log = (...a) => { document.getElementById('log').textContent += a.join(' ') + '\n'; console.log(...a); };
const appBase = new URL('../../', import.meta.url).href;
import { asrPrompt } from '../../src/engine/asr-prompts.js';
const CTX = { 'Je veux le costume de pirate.': 'menu', 'Raconte une histoire avec un renard qui veut aller sur la Lune.': 'story', 'Allons dans la grotte.': 'route', 'Il en manque trois.': 'number', 'Un indice.': 'number', 'Répète.': 'route', 'On recommence.': 'yesno', 'Arrête.': 'detail', 'La plage.': 'route', 'Un dauphin.': 'companion', 'Deux lapins qui deviennent amis.': 'story', "Un pirate qui a peur de l'eau.": 'story', 'Plus facile.': 'number', 'Explorateur.': 'menu', 'Il en manque deux.': 'number', 'Et il y a un chat.': 'detail', "J'ai mal.": 'number', 'Cinq.': 'number', 'Le coffre.': 'menu', 'Une histoire.': 'menu', 'La lanterne.': ['choice', ['la lanterne', 'les lucioles']], 'La suite.': 'detail' };
const q = new URLSearchParams(location.search); const usePrompt = q.get('prompt') !== '0'; const modelId = q.get('model') || undefined;
function rpc(worker) {
  let id = 0; const pending = new Map(); let readyRes, readyRej; const ready = new Promise((r, j) => { readyRes = r; readyRej = j; });
  worker.onmessage = (e) => { const m = e.data; if (m.type === 'ready') readyRes(m); else if (m.type === 'error') { log('ERR', m.message); if (m.id) pending.get(m.id)?.rej(m.message); else readyRej(m.message); } else if (m.id !== undefined) pending.get(m.id)?.res(m); };
  return { ready, call: (msg, tr) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); worker.postMessage({ ...msg, id: i }, tr || []); }) };
}
async function decodeWav(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  const dv = new DataView(buf); let off = 12;
  while (off < dv.byteLength) { const id = String.fromCharCode(...new Uint8Array(buf, off, 4)); const size = dv.getUint32(off + 4, true); if (id === 'data') { const n = size / 2; const out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = dv.getInt16(off + 8 + i * 2, true) / 32768; return out; } off += 8 + size; }
  throw new Error('wav');
}
window.results = [];
(async () => {
  const urlsSeen = new Set();
  new PerformanceObserver((l) => l.getEntries().forEach((e) => urlsSeen.add(e.name))).observe({ type: 'resource', buffered: true });
  const t0 = performance.now();
  const asr = rpc(new Worker(new URL('../../src/voice/asr.worker.js', import.meta.url), { type: 'module' }));
  asr.call({ type: 'load', base: appBase, model: modelId }).catch(() => {});
  const ar = await asr.ready; log('ASR prêt', JSON.stringify(ar), 'total', Math.round(performance.now() - t0), 'ms');
  window.asrReady = ar;
  const index = await (await fetch(new URL('../fixtures/asr/index.json', import.meta.url))).json();
  const only = q.get('n');
  for (const item of only ? index.slice(0, +only) : index) {
    const pcm = await decodeWav(new URL(`../fixtures/asr/${item.file}`, import.meta.url));
    const c = CTX[item.text] || 'menu'; const prompt = usePrompt ? (Array.isArray(c) ? asrPrompt(c[0], c[1]) : asrPrompt(c)) : '';
    const r = await asr.call({ type: 'transcribe', audio: pcm, prompt }, [pcm.buffer]);
    const res = { ...item, ctx: Array.isArray(c) ? c[0] : c, asr: r.text, ms: r.ms, seconds: +r.seconds.toFixed(2) };
    window.results.push(res); log(JSON.stringify(res));
  }
  window.remote = [...urlsSeen].filter((u) => !u.startsWith(location.origin));
  log('Requêtes hors origine :', JSON.stringify(window.remote));
  window.done = true;
})().catch((e) => { log('FATAL', e.stack || e); window.done = true; });
