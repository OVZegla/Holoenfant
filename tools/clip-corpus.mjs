// Répliques à préenregistrer avec Kokoro (voix cartoon) : répliques fixes + toute l'aventure du coffre + menus.
// Les histoires libres, trop combinatoires, sont lues en direct (Kokoro si l'appareil est assez rapide, sinon voix système).
import fs from 'node:fs';
import { Dialogue } from '../src/engine/dialogue.js';
import { FIXED } from '../src/engine/lines.js';
import { CHARACTERS } from '../src/engine/lexicon.js';
import { contract } from '../src/engine/text.js';

const S = new Set(Object.values(FIXED).map((l) => contract(l.text)));
const nums = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
const companions = [...CHARACTERS.map((c) => c.base), 'un dinosaure', 'un tigre', 'blabla'];
let k = 0;
for (let seed = 0; seed < 1200; seed++) {
  const d = new Dialogue({ seed });
  const take = (acts) => acts.forEach((a) => a.type === 'say' && !d.state.startsWith('story') && S.add(a.text));
  take(d.handle({ type: 'start' }));
  const comp = companions[seed % companions.length];
  const seq = ['le coffre', ...(seed % 7 === 0 ? [null] : []), comp, ...(seed % 5 === 0 ? ['blabla', null] : []), seed % 2 ? 'la plage' : 'la grotte',
    nums[seed % 11], nums[(seed * 3 + 1) % 11], seed % 3 ? 'un indice' : 'plus facile', nums[(seed * 7) % 11], 'une', 'deux', 'trois', null, null, seed % 4 ? 'on recommence' : 'arrête'];
  for (const t of seq) take(t === null ? d.handle({ type: 'silence' }) : d.handle({ type: 'heard', text: t }));
  k++;
}
// début du mode histoire (avant le récit)
for (let seed = 0; seed < 50; seed++) { const d = new Dialogue({ seed }); d.handle({ type: 'start' }); for (const t of ['une histoire', 'un dinosaure', null, 'blabla', 'un tigre']) for (const a of (t === null ? d.handle({ type: 'silence' }) : d.handle({ type: 'heard', text: t }))) if (a.type === 'say' && (d.state === 'story_ask' || d.state === 'story_pick' || d.state === 'menu')) S.add(a.text); }
const lines = [...S].sort();
fs.writeFileSync(process.argv[2], lines.join('\n'));
console.log(lines.length, 'répliques à préenregistrer');
