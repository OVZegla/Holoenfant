// Interprétation locale des demandes (lexique + synonymes + règles simples). Aucun modèle de langage.
// Sortie : une intention et des identifiants du catalogue. Le texte brut n'est jamais conservé ni répété.
import { normalize, isNoise, tokens, hasPhrase, findAny, findAnyFuzzy, hasPhraseFuzzy, similarWord } from './text.js';
import { classifySafety } from './safety.js';
import { CHARACTER_INDEX, PLACE_INDEX, OBJECT_INDEX, FEAR_INDEX, NEIGHBORS } from './lexicon.js';

const STOP = ['arrete', 'arretes', 'arreter', 'arrete toi', 'stop', 'stoppe', 'c est fini', 'fini', 'termine', 'au revoir', 'bonne nuit', 'je veux arreter', 'on arrete', 'j arrete', 'ca suffit', 'je veux plus jouer'];
const REPEAT = ['repete', 'repeter', 'redis', 'tu peux repeter', 'quoi', 'hein', 'comment', 'j ai pas compris', 'pas compris', 'encore une fois la question', 'pardon'];
const RESTART = ['on recommence', 'recommence', 'recommencer', 'on rejoue', 'rejouer', 'encore une fois', 'une autre fois', 'on refait', 'refaire', 'encore', 'nouvelle partie', 'on recommence tout'];
const HINT = ['indice', 'un indice', 'aide moi', 'aide', 'je sais pas', 'j sais pas', 'sais pas', 'je ne sais pas', 'c est dur', 'c est difficile', 'je trouve pas', 'help'];
const EASIER = ['plus facile', 'trop dur', 'trop difficile', 'c est trop dur', 'facile', 'plus simple', 'moins dur'];
const NEXT = ['la suite', 'suite', 'continue', 'on continue', 'et apres', 'apres', 'vas y', 'allez', 'c est parti', 'non merci', 'rien', 'personne', 'c est tout'];
const YES = ['oui', 'ouais', 'ok', 'd accord', 'dac', 'carrement', 'bien sur', 'oui oui', 'yes', 'volontiers', 'je veux bien'];
const NO = ['non', 'nan', 'non merci', 'pas du tout', 'je veux pas'];
const STORY = ['histoire', 'histoires', 'raconte', 'raconter', 'racontes', 'conte', 'il etait une fois', 'une histoire'];
const CHEST = ['coffre', 'tresor', 'coffre des marees', 'aventure', 'jouer', 'jeu', 'on joue', 'les pieces', 'pieces', 'enigme', 'marees'];
const COSTUME_WORDS = ['costume', 'deguise', 'deguisement', 'deguiser', 'habille', 'habit', 'tenue', 'chapeau', 'mets', 'met', 'deviens', 'transforme', 'sois', 'en pirate', 'en explorateur', 'capuche', 'tricorne'];
const PIRATE = ['pirate', 'pirates', 'pira', 'pirat', 'corsaire', 'capitaine', 'tricorne'];
const EXPLORER = ['explorateur', 'exploratrice', 'explorer', 'explore', 'exploration', 'aventurier', 'aventuriere', 'capuche', 'explore tu', 'explorateurs'];
const ROUTE_BEACH = ['plage', 'la plage', 'sable', 'mer', 'au bord de l eau', 'vagues', 'plages', 'place', 'la place', 'plaque'];
const ROUTE_CAVE = ['grotte', 'la grotte', 'caverne', 'grottes', 'crotte', 'la crotte', 'grosse', 'groute', 'trou', 'dans le noir'];

// Nombres (avec quelques homophones fréquents de la transcription)
const NUMBERS = [
  [0, ['zero', 'aucune', 'aucun', 'rien du tout', '0']], [1, ['un', 'une', '1', 'hein un', 'juste une']], [2, ['deux', 'deu', 'de', '2', 'ceux', 'eux', 'des', 'deuz']],
  [3, ['trois', 'troi', 'toi', 'trou', '3', 'quoi trois']], [4, ['quatre', 'catre', 'katre', 'quatres', '4', 'cat']], [5, ['cinq', 'sinq', 'saint', 'sain', 'cinque', '5', 'zinc']],
  [6, ['six', 'sis', 'scie', 'cis', '6']], [7, ['sept', 'set', 'cette', 'sete', '7']], [8, ['huit', 'ouit', 'wheat', '8']], [9, ['neuf', '9']], [10, ['dix', 'dis', '10']],
];
const STRONG_NUMBERS = new Map(); // formes sans ambiguïté
const WEAK_NUMBERS = new Map(); // formes ambiguës acceptées seulement quand un nombre est attendu
for (const [v, forms] of NUMBERS) forms.forEach((f, i) => (i === 0 || /^\d+$/.test(f) ? STRONG_NUMBERS : WEAK_NUMBERS).set(f, v));
WEAK_NUMBERS.set('une', 1);

// Recherche dans un index de synonymes : exacte, puis approximative (mots longs seulement).
function lookupAll(n, index) {
  const found = []; const used = new Set();
  for (const [syn, entry] of index) {
    if (used.has(entry.id)) continue;
    if (hasPhrase(n, syn)) { found.push({ entry, syn, pos: n.indexOf(syn) }); used.add(entry.id); }
  }
  const toks = tokens(n);
  for (const [syn, entry] of index) {
    if (used.has(entry.id) || syn.length < 4) continue;
    if (syn.includes(' ')) {
      if (hasPhraseFuzzy(n, syn)) { found.push({ entry, syn, pos: 0, fuzzy: true }); used.add(entry.id); }
      continue;
    }
    const t = toks.find((w) => w.length >= 4 && similarWord(w, syn));
    if (t) { found.push({ entry, syn, pos: n.indexOf(t), fuzzy: true }); used.add(entry.id); }
  }
  return found.sort((a, b) => a.pos - b.pos);
}

function countBefore(n, syn) {
  // « deux lapins », « trois chats »
  const m = new RegExp(`\\b(deux|2|trois|3)\\s+(petits?\\s+|petites?\\s+)?${syn}`).exec(n);
  return m ? (/(deux|2)/.test(m[1]) ? 2 : 3) : 1;
}

export function parseNumber(n, { expecting = false } = {}) {
  const toks = tokens(n);
  for (let i = toks.length - 1; i >= 0; i--) { // le dernier nombre prononcé est en général la réponse
    const t = toks[i];
    if (STRONG_NUMBERS.has(t)) {
      // « un » / « une » sont des articles : on ne les retient que s'ils sont isolés ou en fin de phrase
      if ((t === 'un') && toks.length > 1 && i < toks.length - 1 && !expecting) continue;
      return STRONG_NUMBERS.get(t);
    }
    if (/^\d+$/.test(t)) return +t;
  }
  if (expecting) {
    // « il en manque une », « il en faut de(ux) », formes approximatives
    for (let i = toks.length - 1; i >= 0; i--) if (WEAK_NUMBERS.has(toks[i])) return WEAK_NUMBERS.get(toks[i]);
  }
  return null;
}

// Verbes d'action utilisés pour vérifier la cohérence (conditions dans le monde de l'histoire)
const ACTIONS = [
  ['nager', ['nage', 'nager', 'nagent', 'plonge', 'plonger', 'se baigne', 'baigner']],
  ['voler', ['vole', 'voler', 'volent', 's envole', 'envoler']],
  ['ouvrir', ['ouvre', 'ouvrir', 'ouvrent']],
  ['dormir', ['dort', 'dormir', 'dodo', 'sieste', 'fait dodo']],
  ['manger', ['mange', 'manger', 'gouter', 'pique nique']],
  ['danser', ['danse', 'danser', 'dansent']],
  ['chanter', ['chante', 'chanter', 'chantent']],
  ['sauter', ['saute', 'sauter', 'sautent', 'bondit']],
  ['creuser', ['creuse', 'creuser']],
  ['grimper', ['grimpe', 'grimper', 'escalade', 'monte']],
];

export function parse(raw, ctx = {}) {
  if (isNoise(raw)) return { intent: 'noise' };
  const n = normalize(raw);
  const r = { intent: 'unknown', n: undefined };
  Object.defineProperty(r, 'n', { value: n, enumerable: false }); // utile aux tests, jamais prononcé

  const safety = classifySafety(n);
  if (safety) return Object.assign(r, { intent: 'safety', ...safety });

  const expectNumber = ctx.expect === 'number';
  const characters = lookupAll(n, CHARACTER_INDEX).map((f) => ({ id: f.entry.id, count: countBefore(n, f.syn) }));
  const places = lookupAll(n, PLACE_INDEX).map((f) => f.entry.id);
  const objects = lookupAll(n, OBJECT_INDEX).map((f) => f.entry.id);
  const fears = /\bpeur\b/.test(n) ? lookupAll(n.slice(n.indexOf('peur')), FEAR_INDEX).map((f) => f.entry.id) : [];
  const actions = ACTIONS.filter(([, syns]) => findAny(n, syns)).map(([id]) => id);
  const unknownNeighbors = tokens(n).map((t) => NEIGHBORS[t]).filter(Boolean)[0] || null;
  Object.assign(r, { characters, places, objects, fears, actions, unknownNeighbors });

  const has = (list) => !!findAnyFuzzy(n, list);
  // Commandes globales
  if (has(STOP) && !(ctx.expect === 'choice' && /\bs arrete\b/.test(n))) return Object.assign(r, { intent: 'stop' });
  const costumeWord = has(COSTUME_WORDS);
  const wantsStory = has(STORY);
  const pirate = has(PIRATE), explorer = has(EXPLORER);
  if (!wantsStory && (pirate || explorer) && (costumeWord || (tokens(n).length <= 4 && !/\bqui\b/.test(n) && ctx.expect !== 'companion' && ctx.expect !== 'story'))) {
    return Object.assign(r, { intent: 'costume', costume: explorer && !pirate ? 'explorateur' : 'pirate' });
  }
  if (has(EASIER)) return Object.assign(r, { intent: 'easier' });
  if (has(HINT) && !wantsStory) return Object.assign(r, { intent: 'hint' });
  if (has(REPEAT) && tokens(n).length <= 5) return Object.assign(r, { intent: 'repeat' });
  if (has(RESTART) && !wantsStory && characters.length === 0) return Object.assign(r, { intent: 'restart' });

  // Réponses attendues selon la question en cours
  if (expectNumber) {
    const v = parseNumber(n, { expecting: true });
    if (v !== null) return Object.assign(r, { intent: 'number', value: v });
  }
  if (ctx.expect === 'route') {
    const beach = has(ROUTE_BEACH), cave = has(ROUTE_CAVE);
    if (beach !== cave) return Object.assign(r, { intent: 'route', route: beach ? 'plage' : 'grotte' });
  }
  if (ctx.expect === 'choice' && ctx.options) {
    const picked = ctx.options.findIndex((o) => o.syn.some((s) => hasPhrase(n, s)));
    const pickedFuzzy = picked >= 0 ? picked : ctx.options.findIndex((o) => o.syn.some((s) => hasPhraseFuzzy(n, s)));
    if (pickedFuzzy >= 0) return Object.assign(r, { intent: 'choice', choice: pickedFuzzy });
    if (/\b(premier|premiere|la 1|le 1)\b/.test(n)) return Object.assign(r, { intent: 'choice', choice: 0 });
    if (/\b(deuxieme|second|seconde|l autre|dernier|derniere)\b/.test(n)) return Object.assign(r, { intent: 'choice', choice: 1 });
  }
  if (ctx.expect === 'menu') {
    if (wantsStory && characters.length + places.length === 0) return Object.assign(r, { intent: 'activity', activity: 'story' });
    if (has(CHEST) && !wantsStory) return Object.assign(r, { intent: 'activity', activity: 'chest' });
  }

  // Demande d'histoire (libre) : on retient les éléments reconnus
  if (wantsStory || (ctx.expect === 'story' && (characters.length || places.length))) {
    return Object.assign(r, { intent: 'story_request', request: storyRequest(n, r) });
  }
  if (ctx.expect === 'companion' && characters.length) return Object.assign(r, { intent: 'companion', character: characters[0].id });
  if (ctx.expect === 'detail' || ctx.expect === 'choice') {
    if (characters.length || objects.length || places.length || actions.length) return Object.assign(r, { intent: 'detail' });
    if (has(NEXT)) return Object.assign(r, { intent: 'next' });
  }
  if (has(CHEST) && !wantsStory) return Object.assign(r, { intent: 'activity', activity: 'chest' });
  if (ctx.expect === 'route') {
    // plage / grotte non reconnues mais nombre de mots court : laisser l'appelant reformuler
  }
  if (has(YES)) return Object.assign(r, { intent: 'yes' });
  if (has(NO)) return Object.assign(r, { intent: 'no' });
  if (has(NEXT)) return Object.assign(r, { intent: 'next' });
  if (characters.length && ctx.expect === 'menu') return Object.assign(r, { intent: 'story_request', request: storyRequest(n, r) });
  if (unknownNeighbors) return Object.assign(r, { intent: 'out_of_catalog', neighbors: unknownNeighbors });
  return r;
}

// Transforme une demande libre en éléments structurés (personnages, lieu, but, émotion).
export function storyRequest(n, r) {
  const goal = /\b(amis?|amies?|copains?|copines?|ensemble|amitie)\b/.test(n) ? 'amitie'
    : /\bpeur\b/.test(n) ? 'peur'
      : /\b(perdu|perdue|cherche|chercher|retrouve|retrouver|trouver)\b/.test(n) && r.objects.some((o) => ['ballon', 'doudou', 'chapeau', 'cle'].includes(o)) ? 'objet'
        : /\b(perdu|perdue|rentrer|rentre|retour|maison|base)\b/.test(n) ? 'rentrer'
          : /\b(aller|va|vont|allez|voyage|partir|part|voler|vole)\b/.test(n) || r.places.length ? 'voyage'
            : null;
  return {
    hero: r.characters[0]?.id || null,
    heroCount: r.characters[0]?.count || 1,
    second: r.characters[1]?.id || null,
    place: r.places.find((p) => p !== 'maison') || (r.places.includes('maison') ? 'maison' : null),
    objects: r.objects,
    fear: r.fears[0] || (goal === 'peur' ? null : null),
    goal,
    neighbors: r.unknownNeighbors,
  };
}
