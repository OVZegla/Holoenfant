// Normalisation du texte transcrit (Whisper) avant interprétation.
// Le texte de l'enfant n'est JAMAIS prononcé : il sert uniquement à repérer des éléments du catalogue.

export function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[’'`´]/g, ' ')
    .replace(/[-_]/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Hallucinations connues de Whisper sur du silence ou du bruit (souvent en français).
const HALLUCINATIONS = [
  'sous titres', 'sous titrage', 'amara org', 'merci d avoir regarde', 'abonnez vous', 'merci de votre attention',
  'musique', 'applaudissements', 'rires', 'la la la', 'transcription', 'societe radio canada', 'st 501',
  'merci a tous', 'a bientot pour une nouvelle video', 'n oubliez pas de vous abonner', 'je vous remercie',
];

export function isNoise(raw) {
  const n = normalize(raw);
  if (!n) return true;
  if (/^[\s.…!?,]*$/.test(String(raw || ''))) return true;
  if (/[[(♪*]/.test(String(raw || '')) && n.split(' ').length <= 3) return true;
  if (HALLUCINATIONS.some((h) => n.includes(h))) return true;
  const words = n.split(' ');
  // répétition d'un même mot (« merci merci merci… ») = artefact
  if (words.length >= 4 && new Set(words).size === 1) return true;
  return false;
}

export function tokens(n) {
  return n ? n.split(' ') : [];
}

// Recherche d'une expression (suite de mots) en respectant les frontières de mots.
export function hasPhrase(n, phrase) {
  return (` ${n} `).includes(` ${phrase} `);
}

export function findAny(n, phrases) {
  for (const p of phrases) if (hasPhrase(n, p)) return p;
  return null;
}

// Clé phonétique française simplifiée : rapproche les erreurs de transcription courantes
// (« répeite » ≈ « répète », « plagi » ≈ « plage », « dauphaine » ≈ « dauphin »).
export function phon(w) {
  return w
    .replace(/ph/g, 'f').replace(/qu/g, 'k').replace(/ck/g, 'k').replace(/c(?=[aouklr])/g, 'k').replace(/c(?=[eiy])/g, 's')
    .replace(/gu(?=[eiy])/g, 'g').replace(/ge(?=[aou])/g, 'j').replace(/g(?=[eiy])/g, 'j').replace(/w/g, 'v')
    .replace(/eau|au/g, 'o').replace(/oi|oy/g, 'wa').replace(/ou/g, 'u')
    .replace(/(ain|ein|in|un|aine|ine)(?![aeiouy])/g, 'I').replace(/(an|en|am|em)(?![aeiouy])/g, 'A').replace(/(on|om)(?![aeiouy])/g, 'O')
    .replace(/ai|ei|e(?=[a-z]{2})|er$|ez$|et$/g, 'e')
    .replace(/y/g, 'i').replace(/h/g, '')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/(es|s|x|t|d|e|i)$/g, '')
    .replace(/([a-z])\1+/g, '$1');
}

function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => i);
  for (let j = 1; j <= b.length; j++) {
    let prev = dp[0]; dp[0] = j;
    for (let i = 1; i <= a.length; i++) {
      const tmp = dp[i];
      dp[i] = Math.min(dp[i] + 1, dp[i - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[a.length];
}
export { lev };

// Deux mots se ressemblent-ils assez ? Les mots courts (≤ 3 lettres) doivent être identiques.
export function similarWord(a, b) {
  if (a === b) return true;
  if (a.length <= 3 || b.length <= 3) return false;
  const pa = phon(a), pb = phon(b);
  if (pa === pb && pa.length >= 3) return true;
  const m = Math.min(a.length, b.length);
  if (m < 6 || a[0] !== b[0]) return false; // mots courts : même clé phonétique exigée
  if (m >= 9) return lev(pa, pb, 2) <= 2 || lev(a, b, 2) <= 2;
  return lev(a, b, 1) <= 1 || (lev(pa, pb, 1) <= 1 && a.slice(0, 3) === b.slice(0, 3));
}

// Version tolérante de hasPhrase : chaque mot de l'expression doit ressembler au mot correspondant.
export function hasPhraseFuzzy(n, phrase) {
  if (hasPhrase(n, phrase)) return true;
  const t = n.split(' '), p = phrase.split(' ');
  if (!p.some((w) => w.length >= 4)) return false; // expressions faites de mots courts : exactes seulement
  for (let i = 0; i + p.length <= t.length; i++) {
    let ok = true;
    for (let k = 0; k < p.length && ok; k++) ok = similarWord(t[i + k], p[k]);
    if (ok) return true;
  }
  return false;
}

export function findAnyFuzzy(n, phrases) {
  return findAny(n, phrases) || phrases.find((p) => hasPhraseFuzzy(n, p)) || null;
}

// Contractions françaises sur les phrases assemblées : « à le » → « au », « de les » → « des »…
export function contract(s) {
  return s
    .replace(/(^|[\s(«])([àÀ]) le (?=[^aeiouyéèêàâîïôûh])/g, (m, p, a) => `${p}${a === 'À' ? 'Au' : 'au'} `)
    .replace(/(^|[\s(«])([àÀ]) les /g, (m, p, a) => `${p}${a === 'À' ? 'Aux' : 'aux'} `)
    .replace(/(^|[\s(«])([dD])e le (?=[^aeiouyéèêàâîïôûh])/g, (m, p, d) => `${p}${d}u `)
    .replace(/(^|[\s(«])([dD])e les /g, (m, p, d) => `${p}${d}es `)
    .replace(/\s+([,.])/g, '$1');
}
