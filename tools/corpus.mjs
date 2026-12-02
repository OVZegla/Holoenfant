// Énumère tout ce que Nino peut prononcer (répliques fixes, coffre, histoires × variantes) → corpus pour le dictionnaire phonétique.
import fs from 'node:fs';
import { Dialogue } from '../src/engine/dialogue.js';
import { Story, chooseStory } from '../src/engine/story.js';
import { parse } from '../src/engine/nlu.js';
import { makeRng } from '../src/engine/rng.js';
import { contract } from '../src/engine/text.js';
import { CHARACTERS, PLACES, FEARS } from '../src/engine/lexicon.js';
import { FIXED } from '../src/engine/lines.js';

const S = new Set();
const add = (t) => S.add(contract(t));
Object.values(FIXED).forEach((l) => add(l.text));
const DETAILS = ['et il y a un chat', 'un dauphin', 'une baleine', 'il nage', 'il vole', 'il ouvre la porte', 'il dort', 'il mange', 'il danse', 'il chante', 'il saute', 'il grimpe', 'il creuse', 'une lanterne', 'un parapluie', 'une fleur', 'un gâteau', 'une clé', 'une pelle', 'la mer', 'la forêt', 'un bateau', 'une fusée', 'la carte'];
let n = 0;
for (const c of CHARACTERS) for (const goal of ['voyage', 'peur', 'amitie', 'objet', 'rentrer', null]) for (let seed = 0; seed < 6; seed++) {
  const places = goal === 'voyage' || goal === 'rentrer' ? PLACES.map((p) => p.id) : [null];
  for (const place of places) {
    const fearList = goal === 'peur' ? FEARS.map((f) => f.id) : [null];
    for (const fear of fearList) {
      const rng = makeRng(seed * 7919 + n++);
      const spec = chooseStory({ hero: c.id, goal, place, fear, objects: [], heroCount: seed % 3 === 0 ? 2 : 1, second: seed % 4 === 1 ? CHARACTERS[(n * 7) % CHARACTERS.length].id : null }, rng, []);
      if (!spec) continue;
      const s = new Story(spec, rng);
      s.intro().forEach(add);
      const d1 = DETAILS[(n * 3) % DETAILS.length], d2 = DETAILS[(n * 5 + 1) % DETAILS.length];
      s.addDetails(parse(d1, { expect: 'choice', options: s.options })).lines.forEach(add);
      add(s.question()); add(`Alors : ${s.options[0].label}, ou ${s.options[1].label} ?`);
      s.middle(seed % 2).forEach(add); add(s.detailQuestion());
      s.addDetails(parse(d2, { expect: 'detail' })).lines.forEach(add);
      s.addDetails(parse(DETAILS[(n * 11) % DETAILS.length] , { expect: 'detail' })).lines.forEach(add);
      s.ending().forEach(add);
    }
  }
}
// Dialogues complets (coffre, recadrages, nombres…)
const inputs = [['le coffre', ...CHARACTERS.map((c) => c.base), 'la plage', 'une', 'deux', 'trois', 'quatre', 'sept', 'un indice', 'plus facile', 'trois', 'deux', 'une', 'on recommence', 'un dinosaure', 'la grotte', 'un indice', 'zéro', 'six', 'deux', 'trois', 'une']];
for (let seed = 0; seed < 400; seed++) {
  const d = new Dialogue({ seed });
  const said = (acts) => acts.forEach((a) => a.type === 'say' && add(a.text));
  said(d.handle({ type: 'start' }));
  const nums = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
  const seq = seed % 2 ? ['le coffre', CHARACTERS[seed % CHARACTERS.length].base, seed % 4 < 2 ? 'la plage' : 'la grotte', nums[seed % 11], nums[(seed * 3) % 11], 'un indice', 'plus facile', nums[(seed * 7) % 11], 'une', 'deux', 'trois', null, null, 'on recommence']
    : ['une histoire', ['un dinosaure', 'un tigre', 'un loup', 'un requin', 'un monstre', 'une sorcière', 'un zombie', 'blabla', 'un astronaute perdu', 'un chat qui a perdu son ballon'][seed % 10], 'la première', 'un renard', 'la suite', 'une histoire', null, null];
  for (const t of seq) said(t === null ? d.handle({ type: 'silence' }) : d.handle({ type: 'heard', text: t }));
}
const lines = [...S].sort();
fs.writeFileSync(process.argv[2] || 'tools/.cache-corpus.txt', lines.join('\n'));
console.log(lines.length, 'phrases uniques ;', new Set(lines.join(' ').toLowerCase().split(/[^a-zàâçéèêëîïôûùüÿœ'-]+/)).size, 'mots');
