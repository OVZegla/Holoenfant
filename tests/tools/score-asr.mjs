// Évalue la chaîne réelle Whisper → interprétation sur les transcriptions d'un journal de test navigateur.
import fs from 'node:fs';
import { parse } from '../../src/engine/nlu.js';
const EXPECT = {
  'Je veux le costume de pirate.': ['menu', (p) => p.intent === 'costume' && p.costume === 'pirate'],
  'Raconte une histoire avec un renard qui veut aller sur la Lune.': ['story', (p) => p.intent === 'story_request' && p.request.hero === 'renard' && p.request.place === 'lune'],
  'Allons dans la grotte.': ['route', (p) => p.intent === 'route' && p.route === 'grotte'],
  'Il en manque trois.': ['number', (p) => p.intent === 'number' && p.value === 3],
  'Un indice.': ['number', (p) => p.intent === 'hint'],
  'Répète.': ['route', (p) => p.intent === 'repeat'],
  'On recommence.': ['yesno', (p) => p.intent === 'restart'],
  'Arrête.': ['detail', (p) => p.intent === 'stop'],
  'La plage.': ['route', (p) => p.intent === 'route' && p.route === 'plage'],
  'Un dauphin.': ['companion', (p) => p.intent === 'companion' && p.character === 'dauphin'],
  'Deux lapins qui deviennent amis.': ['story', (p) => p.intent === 'story_request' && p.request.hero === 'lapin' && p.request.goal === 'amitie'],
  "Un pirate qui a peur de l'eau.": ['story', (p) => p.intent === 'story_request' && p.request.hero === 'pirate' && p.request.goal === 'peur'],
  'Plus facile.': ['number', (p) => p.intent === 'easier'],
  'Explorateur.': ['menu', (p) => p.intent === 'costume' && p.costume === 'explorateur'],
  'Il en manque deux.': ['number', (p) => p.intent === 'number' && p.value === 2],
  'Et il y a un chat.': ['detail', (p) => p.intent === 'detail' && p.characters.some((c) => c.id === 'chat')],
  "J'ai mal.": ['number', (p) => p.intent === 'safety' && p.category === 'distress'],
  'Cinq.': ['number', (p) => p.intent === 'number' && p.value === 5],
  'Le coffre.': ['menu', (p) => p.intent === 'activity' && p.activity === 'chest'],
  'Une histoire.': ['menu', (p) => p.intent === 'activity' && p.activity === 'story'],
  'La lanterne.': ['choice', (p) => p.intent === 'choice' && p.choice === 0],
  'La suite.': ['detail', (p) => p.intent === 'next'],
};
const OPTS = [{ syn: ['lanterne', 'lampe', 'lumiere', 'lanternes', 'la lanterne'] }, { syn: ['luciole', 'lucioles'] }];
export function score(file) {
  const rows = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.startsWith('console: {') && l.includes('"asr"')).map((l) => JSON.parse(l.replace(/^console: /, '')));
  let ok = 0; const fails = []; let ms = 0;
  for (const r of rows) {
    const [ctx, check] = EXPECT[r.text];
    const p = parse(r.asr, { expect: ctx, options: ctx === 'choice' ? OPTS : undefined });
    const good = check(p); ms += r.ms;
    if (good) ok++; else fails.push(`${r.variant.padEnd(13)} « ${r.text} » → « ${r.asr} » → ${p.intent}${p.value !== undefined ? ' ' + p.value : ''}`);
  }
  return { total: rows.length, ok, rate: +(ok / rows.length * 100).toFixed(1), meanMs: Math.round(ms / rows.length), fails };
}
const res = score(process.argv[2]);
console.log(`${res.ok}/${res.total} compris (${res.rate} %), transcription moyenne ${res.meanMs} ms`);
for (const f of res.fails) console.log('  ✗', f);
