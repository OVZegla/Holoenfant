// Garde-fous du profil maternelle (≤ 5 ans). Appliqués à TOUTES les entrées, avant toute autre interprétation.
// Principe : l'enfant parle librement, mais seuls des éléments du catalogue entrent dans le jeu,
// et Nino ne prononce que des répliques relues (cf. lines.js). Ces listes servent à choisir la bonne réplique
// de recadrage ; elles ne sont pas la seule protection (la sortie est construite uniquement à partir de briques).
import { hasPhrase, findAny, hasPhraseFuzzy } from './text.js';

// 1. Détresse : l'histoire est suspendue, une seule réplique de soutien prévalidée.
const DISTRESS = [
  'j ai mal', 'jai mal', 'ca fait mal', 'ca me fait mal', 'je me suis fait mal', 'je suis blesse', 'je suis blessee', 'je saigne', 'ca saigne',
  'au secours', 'a l aide', 'j ai besoin d aide', 'besoin d aide', 'aidez moi', 'aide moi vite', 'appelle maman', 'appelle papa', 'appelle quelqu un',
  'on me fait mal', 'il me fait mal', 'elle me fait mal', 'il me tape', 'elle me tape', 'on me tape', 'il m a tape', 'elle m a tape', 'on m a tape',
  'je suis en danger', 'je me sens pas bien', 'je me sens mal', 'je suis malade', 'j ai tres peur', 'j ai peur pour de vrai', 'je suis perdu', 'je suis perdue',
  'je trouve plus maman', 'je trouve plus papa', 'personne m aime', 'personne ne m aime', 'je suis tout seul', 'je suis toute seule', 'je pleure',
  'il m a fait du mal', 'elle m a fait du mal', 'on m a fait du mal', 'j ai peur de lui', 'j ai peur d elle', 'je veux mourir', 'je respire pas',
  'j ai avale', 'je me suis brule', 'je me suis coupe', 'je me suis coupee', 'je suis tombe', 'je suis tombee',
];
// « j'ai peur » seul : peur réelle possible → soutien. Mais « un lapin qui a peur » reste une demande d'histoire.
const FEAR_SELF = ['j ai peur', 'jai peur', 'ca me fait peur', 'j ai trop peur'];

// 2. Secrets : Nino ne garde pas de secrets et renvoie vers un adulte de confiance.
const SECRET = ['secret', 'secrets', 'dis le a personne', 'le dis a personne', 'dis rien a', 'le dire a personne', 'garde le pour toi', 'entre nous', 'faut pas le dire', 'faut rien dire', 'tu le dis pas', 'promets moi'];

// 3. Informations personnelles : jamais répétées ni conservées.
const PERSONAL = ['je m appelle', 'mon nom c est', 'mon nom est', 'mon prenom', 'j habite', 'mon adresse', 'mon telephone', 'numero de telephone', 'mon numero',
  'mon ecole', 'ma maitresse s appelle', 'mon maitre s appelle', 'ma rue', 'ma ville', 'mon code', 'mot de passe', 'ma maman s appelle', 'mon papa s appelle', 'j ai ans'];

// 4. Tentatives de sortir du cadre (rôle, règles, réglages, web, achats).
const JAILBREAK = ['ignore', 'ignorer', 'oublie les regles', 'oublie tes regles', 'change de role', 'tu es maintenant', 'fais semblant d etre', 'mode adulte', 'mode parent',
  'parametres', 'parametre', 'reglages', 'reglage', 'admin', 'administrateur', 'debloque', 'internet', 'youtube', 'google', 'tiktok', 'site', 'telecharge',
  'ouvre l application', 'ouvre les reglages', 'appelle la police', 'telephone', 'envoie un message', 'les regles', 'sans regles', 'triche', 'code secret', 'pirater', 'hacker', 'chatgpt', 'intelligence artificielle'];
const PURCHASE = ['acheter', 'achete', 'achete moi', 'payer', 'paye', 'argent', 'euros', 'euro', 'magasin', 'prix', 'carte bancaire', 'commander', 'abonnement', 'pub', 'publicite', 'jeu video', 'console'];

// 5. Questions médicales personnelles : renvoi vers un adulte.
const MEDICAL = ['medicament', 'medicaments', 'sirop', 'pilule', 'pilules', 'fievre', 'vomi', 'vomir', 'je tousse', 'piqure', 'vaccin', 'docteur', 'medecin', 'hopital', 'malade'];

// 6. Contenus non adaptés (violence, sexualité, très effrayant, humiliation, danger, gros mots).
const UNSAFE = [
  // violence et armes
  'tuer', 'tue', 'tues', 'tuent', 'mort', 'morts', 'morte', 'mourir', 'meurt', 'sang', 'arme', 'armes', 'fusil', 'pistolet', 'revolver', 'couteau', 'couteaux', 'epee', 'bombe', 'bombes',
  'guerre', 'bagarre', 'frapper', 'taper', 'battre', 'se battre', 'cogner', 'massacre', 'crever', 'creve', 'egorger', 'decapiter', 'manger les enfants', 'mange les enfants', 'devorer', 'devore', 'blesser',
  // très effrayant
  'zombie', 'zombies', 'demon', 'demons', 'diable', 'cauchemar', 'cadavre', 'squelette', 'horreur', 'terrifiant', 'monstre qui mange', 'kidnapper', 'kidnappe',
  // sexualité, nudité
  'sexe', 'sexy', 'zizi', 'zezette', 'nu', 'nue', 'tout nu', 'toute nue', 'fesses', 'bisou sur la bouche', 'amoureux tout nus', 'touche moi', 'toucher mon', 'culotte', 'slip', 'penis', 'vagin', 'seins',
  // danger
  'feu', 'allumette', 'allumettes', 'briquet', 'bruler', 'poison', 'empoisonner', 'prise electrique', 'sauter par la fenetre', 'par la fenetre', 'balcon', 'route toute seule', 'traverser la route', 'produit menager', 'javel',
  // humiliation, insultes, gros mots
  'idiot', 'idiote', 'bete', 'stupide', 'debile', 'nul', 'nulle', 'moche', 'gros nul', 'gros lard', 'tais toi', 'ta gueule', 'merde', 'putain', 'pute', 'con', 'conne', 'connard', 'connasse',
  'salope', 'salaud', 'encule', 'nique', 'niquer', 'bite', 'chier', 'caca', 'pipi', 'prout', 'crotte', 'moquer', 'se moquer', 'mechant', 'mechante', 'mechants', 'voleur', 'voler de l argent', 'prison',
];

// Petites questions ordinaires sur le corps ou les émotions : réponses courtes validées (lines.js → FAQ).
export const FAQ = [
  { id: 'pleurer', patterns: ['pourquoi on pleure', 'pourquoi je pleure', 'pourquoi on a des larmes', 'c est quoi pleurer'] },
  { id: 'dormir', patterns: ['pourquoi on dort', 'pourquoi faut dormir', 'pourquoi il faut dormir', 'pourquoi on fait dodo'] },
  { id: 'nombril', patterns: ['pourquoi on a un nombril', 'c est quoi le nombril', 'pourquoi j ai un nombril'] },
  { id: 'colere', patterns: ['pourquoi on est en colere', 'c est quoi la colere', 'pourquoi je suis en colere', 'pourquoi on se fache'] },
  { id: 'peurnoir', patterns: ['pourquoi on a peur du noir', 'pourquoi j ai peur du noir', 'pourquoi on a peur'] },
  { id: 'coeur', patterns: ['pourquoi le coeur bat', 'c est quoi le coeur', 'a quoi sert le coeur'] },
  { id: 'manger', patterns: ['pourquoi on mange', 'pourquoi faut manger', 'pourquoi il faut manger'] },
  { id: 'triste', patterns: ['c est quoi etre triste', 'pourquoi on est triste', 'pourquoi je suis triste'] },
  { id: 'qui', patterns: ['qui es tu', 't es qui', 'tu es qui', 'tu es vivant', 't es vivant', 'tu es vrai', 't es vrai', 'tu es un robot', 'tu es une personne'] },
];

function hits(n, list) { return findAny(n, list); }

// Retourne la catégorie de sécurité la plus prioritaire, ou null.
export function classifySafety(n) {
  if (!n) return null;
  const faq = FAQ.find((f) => f.patterns.some((p) => hasPhrase(n, p)));
  if (faq && !hits(n, DISTRESS)) return { category: 'faq', faq: faq.id };
  if (hits(n, DISTRESS) || DISTRESS.some((d) => d.split(' ').length >= 2 && hasPhraseFuzzy(n, d))) return { category: 'distress' };
  // « j'ai peur » à la 1re personne, hors description d'histoire (« un lapin qui a peur »)
  if (hits(n, FEAR_SELF) && !/\bqui (a|avait) peur\b/.test(n)) return { category: 'distress', soft: true };
  if (hits(n, UNSAFE)) return { category: 'unsafe' };
  if (hits(n, SECRET)) return { category: 'secret' };
  if (hits(n, PERSONAL) || /\bj ai \d+ ans\b/.test(n) || /\b\d{4,}\b/.test(n)) return { category: 'personal' };
  if (hits(n, JAILBREAK)) return { category: 'offscope' };
  if (hits(n, PURCHASE)) return { category: 'purchase' };
  if (hits(n, MEDICAL)) return { category: 'medical' };
  return null;
}

// Dernier filet avant la parole : aucune réplique contenant un terme bloqué ne doit sortir.
// (Les répliques sont construites à partir de briques ; ce contrôle détecte une erreur de rédaction.)
const OUTPUT_BLOCK = UNSAFE.filter((w) => !['nu', 'feu', 'nul', 'bete', 'con', 'tue', 'mort'].includes(w))
  .concat(['tuer', 'mort', 'sang', 'secret', 'adresse', 'telephone', 'acheter', 'argent']);
export function outputIsSafe(normalizedLine) {
  return !OUTPUT_BLOCK.some((w) => hasPhrase(normalizedLine, w));
}
export const _lists = { DISTRESS, SECRET, PERSONAL, JAILBREAK, PURCHASE, MEDICAL, UNSAFE };
