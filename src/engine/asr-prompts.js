// Vocabulaire attendu donné à Whisper comme contexte (« prompt ») selon la question en cours.
// Il ne contient que des mots du jeu ; il n'est jamais prononcé.
// Mots de commande ajoutés seulement au menu : dans les autres contextes, un prompt contenant « Arrête »
// poussait Whisper à transcrire « Arrêtes » sur une phrase mal articulée (arrêt intempestif mesuré en test).
const GLOBAL_MENU = 'Répète. On recommence. Arrête. Pirate. Explorateur.';
const GLOBAL = 'Répète.';
export const ASR_PROMPTS = {
  menu: 'Le coffre des marées, ou une histoire ? Le coffre. Une histoire. Raconte une histoire.',
  companion: 'Un chat. Un chien. Un renard. Un lapin. Un dauphin. Un poney. Une licorne. Un dragon. Une tortue.',
  route: 'La plage, ou la grotte ? La plage. La grotte.',
  number: 'Il en manque un. Il en manque deux. Il en manque trois. Un, deux, trois, quatre, cinq, six, sept. Un indice. Plus facile.',
  story: "Raconte une histoire avec un renard qui veut aller sur la Lune. Un pirate qui a peur de l'eau. Deux lapins qui deviennent amis.",
  detail: 'Et il y a un chat. Un ami. La suite.',
  yesno: 'Oui. Non. On recommence. Une histoire. Le coffre.',
  resume: 'On continue. On joue.',
};
export function asrPrompt(expect, extra = []) {
  const base = ASR_PROMPTS[expect] || '';
  const opts = extra.length ? extra.map((e) => e.charAt(0).toUpperCase() + e.slice(1) + '.').join(' ') : '';
  return [base, opts, expect === 'menu' || expect === 'yesno' ? GLOBAL_MENU : GLOBAL].filter(Boolean).join(' ');
}
