// Test de bout en bout : vraie chaîne (détection de parole → Whisper local → moteur → voix → scène),
// seul le micro physique est remplacé par des fichiers audio de voix d'enfant synthétiques.
// Usage : NODE_PATH=$(npm root -g) node tests/browser/e2e.cjs http://127.0.0.1:5174/ out_dir
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const [url, outDir = 'test-results'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const requests = []; page.on('request', (r) => requests.push(r.url())); const failed = []; page.on('requestfailed', (r) => failed.push(r.url()));
  const logs = []; page.on('console', (m) => { const t = m.text(); if (!/GL Driver|vite|deprecated|PCFSoft/.test(t)) { logs.push(t); console.log('  page:', t.slice(0, 200)); } });
  page.on('pageerror', (e) => { logs.push('PAGEERROR ' + e.message); console.log('  PAGEERROR', e.message); });
  const t0 = Date.now();
  await page.goto(new URL('?testmic=1', url).href);
  if (process.env.OFFLINE === '1') { await page.waitForFunction(() => self.crossOriginIsolated || !!sessionStorage.getItem('coi-reloaded'), null, { timeout: 120000 }).catch(() => {}); }
  await page.waitForSelector('#launch:not([disabled])', { timeout: 600000 });
  let loadMs = Date.now() - t0; console.log('chargé en', loadMs, 'ms');
  if (process.env.OFFLINE === '1') {
    // attendre l'isolation (rechargement par le service worker) puis la mise en cache complète
    await page.waitForFunction(() => { const d = window.__ninoDiag?.get('offline'); return d && /hors ligne prêt/.test(d.text); }, null, { timeout: 600000, polling: 1000 });
    console.log('cache :', await page.evaluate(() => window.__ninoDiag.get('offline').text), '| isolé :', await page.evaluate(() => self.crossOriginIsolated));
    // les fichiers du « micro de test » passent aussi par le service worker (mis en cache avant la coupure)
    await page.evaluate(async (urls) => { for (const u of urls) await fetch(u); }, ['coffre', 'renard', 'grotte', 'plage', 'n1', 'n2', 'n3', 'indice', 'pirate', 'histoire', 'renardlune', 'carte', 'longuevue', 'lanterne', 'chat', 'arrete', 'mal', 'continue', 'blabla'].map((k) => new URL(`${process.env.FX}${k}.wav`, url).href));
    await ctx.setOffline(true);
    const t1 = Date.now();
    await page.reload();
    await page.waitForSelector('#launch:not([disabled])', { timeout: 600000 });
    loadMs = Date.now() - t1; console.log('MODE AVION : rechargé depuis le cache en', loadMs, 'ms ; isolé :', await page.evaluate(() => self.crossOriginIsolated), '; en ligne :', await page.evaluate(() => navigator.onLine));
  }
  const nRequestsBeforePlay = requests.length;
  await page.click('#launch');
  const report = { loadMs, steps: [] };
  const waitListening = async () => page.waitForFunction(() => window.__nino?.audio?.listening || window.__ninoEnded, null, { timeout: 240000, polling: 100 });
  const state = () => page.evaluate(() => ({ state: window.__nino.session.dialogue.state, missing: window.__nino.session.dialogue.chest?.missing, options: window.__nino.session.dialogue.story?.options?.map((o) => o.id), costume: window.__nino.stage.nino.costume, ended: !!window.__ninoEnded }));
  const fixture = (k) => new URL(process.env.FX ? `${process.env.FX}${k}.wav` : `tests/fixtures/e2e/${k}.wav`, url).href;
  let shot = 0;
  const choose = (s, step) => {
    const plan = (process.env.PLAN || 'pirate,coffre,histoire,mal,arrete').split(',');
    if (s.state === 'menu') return plan[Math.min(report.menuVisits++, plan.length - 1)];
    if (s.state === 'chest_companion') return 'renard';
    if (s.state === 'chest_route') return 'grotte';
    if (s.state === 'chest_riddle') { if (!report.wrongDone) { report.wrongDone = true; return s.missing === 1 ? 'n2' : 'n1'; } if (!report.hintDone) { report.hintDone = true; return 'indice'; } return `n${s.missing}`; }
    if (s.state === 'story_ask') return 'renardlune';
    if (s.state === 'story_choice') return ['carte', 'longuevue', 'lanterne'].find((k) => s.options.includes(k)) || 'blabla';
    if (s.state === 'story_detail') return 'chat';
    if (s.state === 'paused') return 'continue';
    return 'blabla';
  };
  report.menuVisits = 0;
  for (let step = 0; step < 30; step++) {
    await waitListening();
    let s = await state();
    if (s.ended) break;
    await page.waitForTimeout(450); // calibration du bruit de fond
    let key = choose(s, step);
    const saidBefore = await page.evaluate(() => window.__ninoSaid.length);
    const ts = Date.now();
    await page.evaluate((u) => window.__ninoMic.play(u), fixture(key));
    // attendre la fin du tour : nouvelle écoute ou fin
    await page.waitForFunction((n) => (window.__ninoSaid.length > n) || window.__ninoEnded, saidBefore, { timeout: 120000, polling: 100 });
    const firstReplyMs = Date.now() - ts;
    await page.waitForFunction(() => window.__nino?.audio?.listening || window.__ninoEnded, null, { timeout: 240000, polling: 100 });
    const said = await page.evaluate((n) => window.__ninoSaid.slice(n), saidBefore);
    const diag = await page.evaluate(() => Object.fromEntries([...window.__ninoDiag.entries()].map(([k, v]) => [k, v.text])));
    const after = await state();
    const heardText = await page.evaluate(() => window.__ninoHeard);
    report.steps.push({ before: s.state, child: key, transcript: heardText, heard: diag.intent, turn: diag.turn, firstReplyMs, after: after.state, costume: after.costume, nino: said.map((x) => `[${x.tier}] ${x.text}`) });
    console.log(`#${step} ${s.state} ← « ${key} » → « ${heardText} » | ${diag.intent} | ${diag.turn} | 1re réplique ${firstReplyMs} ms → ${after.state}`);
    if (['coffre', 'pirate', 'grotte', 'indice', 'renardlune', 'chat'].includes(key) || after.state === 'menu') await page.screenshot({ path: path.join(outDir, `e2e_${String(++shot).padStart(2, '0')}_${key}.png`) });
    if (after.ended) break;
  }
  const ended = await page.evaluate(() => !!window.__ninoEnded);
  const micClosed = await page.evaluate(() => !window.__nino.audio.stream);
  const origin = new URL(url).origin;
  const remote = requests.filter((r) => !r.startsWith(origin) && !r.startsWith('data:') && !r.startsWith('blob:'));
  report.summary = { ended, micClosed, remoteRequests: remote, failedRequests: failed.slice(0, 10), requestsDuringPlay: requests.length - nRequestsBeforePlay, pageErrors: logs.filter((l) => l.startsWith('PAGEERROR')) };
  report.diag = await page.evaluate(() => Object.fromEntries([...window.__ninoDiag.entries()].map(([k, v]) => [k, v.text])));
  fs.writeFileSync(path.join(outDir, 'e2e-report.json'), JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report.summary, null, 1));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
