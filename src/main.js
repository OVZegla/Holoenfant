// Point d'entrée : espace adulte (réglages, diagnostic, lancement) + scène enfant pilotée à la voix.
import { Stage } from './scene/stage.js';
import { AudioEngine } from './voice/audio.js';
import { Voice } from './voice/speech.js';
import { ASR } from './voice/asr.js';
import { Session } from './session.js';

const BASE = new URL('./', document.baseURI).href;
const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);

// ---------- réglages (stockés localement : aucun profil enfant, aucune donnée personnelle) ----------
const DEFAULTS = { profile: 'phone', bgMode: 'black', bgColor: '#000000', decorOpacity: 0.25, clean: true, camY: 1.45, camZ: 8.4, camFov: 34, anchorY: 0, ninoScale: 1, shadowK: 0.7,
  voiceMode: 'auto', sysVoice: '', sysPitch: 1.4, volume: 1, micOff: true, showText: false };
const settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('nino-settings') || '{}'), base: BASE };
const save = () => { const { base, ...rest } = settings; localStorage.setItem('nino-settings', JSON.stringify(rest)); };

// ---------- diagnostic adulte ----------
const diagItems = new Map();
const diag = {
  set(key, text, level = 'ok') { diagItems.set(key, { text, level }); render(); },
};
function render() {
  $('diag').innerHTML = [...diagItems.values()].map((d) => `<li class="${d.level}">${d.level === 'ok' ? '✔' : d.level === 'warn' ? '⚠' : '✖'} ${escapeHtml(d.text)}</li>`).join('');
}
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
window.__ninoDiag = diagItems;

// ---------- liaison des contrôles ----------
function bindControls(stage, voice) {
  document.querySelectorAll('input[name=profile]').forEach((r) => { r.checked = r.value === settings.profile; r.onchange = () => { settings.profile = r.value; save(); stage.applySettings(); $('boxSettings').open = r.value === 'box'; }; });
  $('boxSettings').open = settings.profile === 'box';
  const bind = (id, key, conv = (v) => v) => {
    const el = $(id); if (!el) return;
    if (el.type === 'checkbox') el.checked = !!settings[key]; else el.value = settings[key];
    el.oninput = el.onchange = () => { settings[key] = el.type === 'checkbox' ? el.checked : conv(el.value); save(); stage.applySettings(); if (id === 'volume' && voice.audio.out) voice.audio.out.gain.value = settings.volume; };
  };
  bind('bgMode', 'bgMode'); bind('bgColor', 'bgColor'); bind('decorOpacity', 'decorOpacity', Number); bind('clean', 'clean');
  bind('camY', 'camY', Number); bind('camZ', 'camZ', Number); bind('camFov', 'camFov', Number); bind('anchorY', 'anchorY', Number); bind('ninoScale', 'ninoScale', Number); bind('shadowK', 'shadowK', Number);
  bind('voiceMode', 'voiceMode'); bind('sysPitch', 'sysPitch', Number); bind('volume', 'volume', Number); bind('micOff', 'micOff'); bind('showText', 'showText');
  $('resetBox').onclick = () => { for (const k of ['bgMode', 'bgColor', 'decorOpacity', 'clean', 'camY', 'camZ', 'camFov', 'anchorY', 'ninoScale', 'shadowK']) settings[k] = DEFAULTS[k]; save(); bindControls(stage, voice); stage.applySettings(); };
  voice.onVoices = (vs) => {
    const sel = $('sysVoice');
    sel.innerHTML = vs.map((v) => `<option value="${escapeHtml(v.name)}">${escapeHtml(v.name)} (${v.lang}${v.localService ? ', locale' : ', distante ⚠'})</option>`).join('') || '<option value="">aucune</option>';
    sel.value = settings.sysVoice || vs.find((v) => v.localService)?.name || '';
    sel.onchange = () => { settings.sysVoice = sel.value; save(); };
  };
  if (voice.systemVoices) voice.onVoices(voice.systemVoices);
}

// ---------- chargement ----------
const progress = { stage: 0, asr: 0 };
const asrFiles = {};
function showProgress(text) {
  const p = progress.stage * 0.2 + progress.asr * 0.8;
  $('loadBar').style.width = `${Math.round(p * 100)}%`;
  $('loadText').textContent = text || `Chargement ${Math.round(p * 100)} %`;
}

let stage, audio, voice, asr, session;
async function boot() {
  diag.set('env', `${navigator.userAgent.match(/(iPhone|iPad|Android|Macintosh|Windows|Linux)[^;)]*/)?.[0] || 'appareil'} · isolation ${self.crossOriginIsolated ? 'oui (multi-fil)' : 'non (1 fil)'} · ${navigator.onLine ? 'en ligne' : 'hors ligne'}`, 'ok');
  if (!window.isSecureContext) diag.set('https', 'Page non sécurisée : le micro exige HTTPS', 'bad');
  registerSW();
  stage = new Stage($('stage'), settings);
  audio = new AudioEngine(settings, diag);
  voice = new Voice(audio, settings, diag);
  bindControls(stage, voice);
  const t0 = performance.now();
  await stage.load(BASE, (p) => { progress.stage = p; showProgress(); });
  diag.set('scene', `Scène 3D chargée en ${Math.round(performance.now() - t0)} ms (WebGL ${stage.renderer.capabilities.isWebGL2 ? '2' : '1'})`, 'ok');
  stage.beforeRender = () => stage.nino.setVoiceLevel(voice.level);
  await voice.init(BASE);
  asr = new ASR(BASE, diag);
  try {
    await asr.load((m) => { if (m.total) { asrFiles[m.file] = m.loaded / m.total; const v = Object.values(asrFiles); progress.asr = v.reduce((a, b) => a + b, 0) / Math.max(2, v.length); showProgress(`Reconnaissance vocale : ${Math.round(progress.asr * 100)} %`); } });
    progress.asr = 1; showProgress('Prêt');
    $('launch').disabled = false;
  } catch (err) {
    showProgress('La reconnaissance vocale ne peut pas démarrer sur cet appareil (voir diagnostic).');
  }
  // Kokoro en arrière-plan (les clips préenregistrés suffisent pour démarrer)
  voice.startKokoro((m) => { if (m.total) diag.set('kokoroLoad', `Kokoro : ${Math.round((m.loaded / m.total) * 100)} % (${m.file})`, 'warn'); }).then(() => diagItems.delete('kokoroLoad') && render());
  if (q.get('autostart') === '1') launch();
}

// ---------- lancement (un seul geste de l'adulte) ----------
async function launch() {
  $('launch').disabled = true;
  try {
    await audio.unlock();
    voice.unlockSystem();
    if (q.get('testmic') === '1') { installTestMic(audio); window.__ninoSaid = []; const orig = voice.say.bind(voice); voice.say = (t, up) => { window.__ninoSaid.push({ text: t, tier: voice.tierFor(t), at: performance.now() }); return orig(t, up); }; }
    const s = await audio.requestMic(); // demande d'autorisation dans le geste
    s.getTracks().forEach((t) => t.stop());
    $('micState').textContent = 'Micro autorisé.';
    diag.set('mic', 'micro autorisé (écoute seulement pendant les tours de Nino)', 'ok');
  } catch (err) {
    $('micState').textContent = 'Micro refusé ou indisponible : l\'aventure se joue à la voix, elle ne peut pas démarrer. Autorisez le micro dans les réglages du navigateur (Safari : aA → Réglages du site web → Micro), puis réessayez.';
    diag.set('mic', `micro refusé : ${err.name || err.message}`, 'bad');
    $('launch').disabled = false;
    return;
  }
  try { await navigator.wakeLock?.request('screen'); } catch { /* facultatif */ }
  try { if (document.documentElement.requestFullscreen && !window.navigator.standalone) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* iPhone : pas d'API plein écran pour la page */ }
  if (settings.profile === 'phone') enableParallax();
  document.body.classList.add('playing');
  stage.resize(); stage.applySettings();
  if (!stage.raf) stage.start();
  diag.set('display', `affichage ${innerWidth}×${innerHeight}, ${window.navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches ? 'mode autonome (sans barre)' : 'onglet de navigateur'}`, 'ok');
  session = new Session({ stage, voice, audio, asr, settings, diag,
    onHeard: (t) => { if (q.get('testmic') === '1') window.__ninoHeard = t; if (settings.showText) { const el = $('testText'); el.hidden = false; el.textContent = t; clearTimeout(el._t); el._t = setTimeout(() => (el.hidden = true), 3500); } },
    onEnd: () => { window.__ninoEnded = true; } });
  window.__nino = { session, stage, voice, audio, asr };
  session.start();
}

function exitToAdult() {
  session?.stop('adulte');
  document.body.classList.remove('playing');
  if (document.fullscreenElement) document.exitFullscreen?.();
  $('launch').disabled = false;
}

// Sortie adulte : appui long à deux doigts (2 s) ou Échap — inaccessible à la voix.
(function adultExit() {
  let timer = null;
  const stageEl = $('stage');
  stageEl.addEventListener('touchstart', (e) => { if (e.touches.length >= 2) timer = setTimeout(exitToAdult, 2000); else e.preventDefault(); }, { passive: false });
  stageEl.addEventListener('touchend', () => clearTimeout(timer));
  stageEl.addEventListener('touchcancel', () => clearTimeout(timer));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('playing')) exitToAdult(); });
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());
})();

function enableParallax() {
  const onOri = (e) => { if (e.gamma == null) return; stage.setParallax((e.gamma || 0) / 25, ((e.beta || 45) - 45) / 30); };
  const DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission === 'function') DOE.requestPermission().then((s) => s === 'granted' && addEventListener('deviceorientation', onOri)).catch(() => {});
  else addEventListener('deviceorientation', onOri);
}

// Micro de test (automatisation) : remplace le micro par un flux alimenté par des fichiers audio.
function installTestMic(audio) {
  const dest = audio.ctx.createMediaStreamDestination();
  navigator.mediaDevices.getUserMedia = async () => new MediaStream(dest.stream.getAudioTracks().map((t) => t.clone()));
  window.__ninoMic = {
    async play(url) {
      const buf = await audio.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      const s = audio.ctx.createBufferSource(); s.buffer = buf; s.connect(dest); s.start();
      return new Promise((r) => (s.onended = r));
    },
  };
}

// Service worker : cache hors ligne + en-têtes d'isolation (WebAssembly multi-fil) sur un hébergement statique.
function registerSW() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) { diag.set('sw', 'service worker inactif (développement)', 'warn'); return; }
  navigator.serviceWorker.register('./sw.js').then(async (reg) => {
    diag.set('sw', 'cache hors ligne actif', 'ok');
    if (!self.crossOriginIsolated && !sessionStorage.getItem('coi-reloaded') && navigator.serviceWorker.controller) { sessionStorage.setItem('coi-reloaded', '1'); location.reload(); }
    else if (!navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!self.crossOriginIsolated && !sessionStorage.getItem('coi-reloaded')) { sessionStorage.setItem('coi-reloaded', '1'); location.reload(); } });
    const ask = () => navigator.serviceWorker.controller?.postMessage({ type: 'precache' });
    navigator.serviceWorker.addEventListener('message', (m) => {
      if (m.data?.type === 'precache-progress') diag.set('offline', `mise en cache hors ligne : ${m.data.have}/${m.data.total} fichiers`, 'warn');
      if (m.data?.type === 'precache-done') diag.set('offline', `hors ligne prêt : ${m.data.have}/${m.data.total} fichiers en cache (${(m.data.totalBytes / 1e6).toFixed(0)} Mo)`, m.data.have === m.data.total ? 'ok' : 'warn');
    });
    setTimeout(ask, 8000);
    try { const est = await navigator.storage?.estimate?.(); const persisted = await navigator.storage?.persist?.(); if (est) diag.set('storage', `stockage utilisé ${(est.usage / 1e6).toFixed(0)} Mo / ${(est.quota / 1e6).toFixed(0)} Mo · persistant : ${persisted ? 'oui' : 'non (le navigateur peut vider le cache)'}`, persisted ? 'ok' : 'warn'); } catch { /* facultatif */ }
  }).catch((e) => diag.set('sw', `service worker refusé : ${e.message}`, 'warn'));
}

$('launch').onclick = launch;
$('testVoice').onclick = async () => { await audio.unlock(); voice.unlockSystem(); await voice.say("Bonjour ! Moi, c'est Nino. Je suis un personnage de jeu, et j'habite dans cette boîte."); };
boot().catch((e) => { console.error(e); showProgress(`Erreur : ${e.message}`); diag.set('boot', e.stack || e.message, 'bad'); });
