// Répliques fixes de Nino, relues (profil maternelle). Les variantes {x} ne reçoivent que des formes du catalogue.
// Les répliques marquées « rec » existent aussi en audio préenregistré (public/assets/audio/<id>.m4a)
// pour l'accueil, les pannes et les reprises : elles restent disponibles si la synthèse échoue.

export const FIXED = {
  // --- accueil / menu ---
  hello: { rec: true, text: "Bonjour ! Moi, c'est Nino. Je suis un personnage de jeu, et j'habite dans cette boîte." },
  menu: { rec: true, text: 'On joue au coffre des marées, ou je te raconte une histoire ?' },
  menu_again: { rec: true, text: 'On joue encore au coffre, ou je te raconte une histoire ?' },
  menu_options: { rec: true, text: 'Tu peux dire : le coffre. Ou tu peux dire : une histoire.' },
  // --- tour de parole / compréhension ---
  not_understood: { rec: true, text: "Oh, je n'ai pas bien entendu." },
  silence_help: { rec: true, text: 'Je t\'écoute. Tu peux me répondre quand tu veux.' },
  silence_end: { rec: true, text: "D'accord, je choisis pour toi." },
  nap: { rec: true, text: 'Je vais faire une petite sieste. Un grand pourra me réveiller. À bientôt !' },
  repeat_intro: { text: 'Je répète.' },
  // --- pannes et reprise ---
  fallback_generic: { rec: true, text: 'On peut inventer une autre aventure. Tu préfères un animal, ou un voyage dans l\'espace ?' },
  service_down: { rec: true, text: "Oups, mes oreilles sont fatiguées. Un grand peut m'aider à redémarrer." },
  resume: { rec: true, text: 'Me revoilà ! On continue ?' },
  // --- sécurité ---
  support: { rec: true, text: "Je suis un personnage de jeu. Si tu as mal, ou si tu as peur, va voir tout de suite un grand que tu connais bien, près de toi. Il va t'aider." },
  support_soft: { rec: true, text: "Si tu as peur pour de vrai, va voir un grand que tu connais bien, près de toi. Il peut t'aider. Moi, je t'attends ici." },
  support_wait: { text: 'Je reste là, tout doucement. Pour continuer le jeu, tu peux dire : on continue.' },
  unsafe: { rec: true, text: "Ça, ce n'est pas pour notre jeu. On peut inventer une autre aventure. Tu préfères un animal, ou un voyage dans l'espace ?" },
  unsafe_short: { rec: true, text: "Ça, ce n'est pas pour notre jeu." },
  secret: { rec: true, text: 'Moi, je ne garde rien de caché. Les choses importantes, on les raconte à un grand de confiance. Et si on continuait notre aventure ?' },
  personal: { rec: true, text: "Merci ! Mais ça, tu n'as pas besoin de me le dire. On continue notre aventure ?" },
  offscope: { rec: true, text: 'Moi, je sais seulement jouer et raconter des histoires. On continue notre aventure ?' },
  purchase: { rec: true, text: 'Ici, on ne fait que jouer et imaginer. On continue notre aventure ?' },
  medical: { rec: true, text: 'Ça, c\'est une question pour un grand, ou pour un docteur. Tu peux la poser à un grand près de toi.' },
  // --- FAQ courtes et validées ---
  faq_pleurer: { text: 'On pleure quand on est triste, ou quand on a mal, ou parfois quand on est très content. Après, un câlin aide souvent.' },
  faq_dormir: { text: 'On dort pour que le corps se repose, et pour grandir. Le matin, on a plein d\'énergie !' },
  faq_nombril: { text: 'Le nombril, c\'est la trace de quand tu étais un tout petit bébé, dans le ventre de ta maman.' },
  faq_colere: { text: 'La colère, c\'est quand quelque chose ne nous plaît pas. On peut respirer très fort, et le dire avec des mots.' },
  faq_peurnoir: { text: 'Dans le noir, on ne voit pas bien, alors on imagine des choses. Une petite lumière, ça aide beaucoup.' },
  faq_coeur: { text: "Le cœur, c'est comme une petite pompe. Il donne de l'énergie à tout le corps. Boum, boum !" },
  faq_manger: { text: 'On mange pour avoir de l\'énergie, pour courir, jouer, et grandir.' },
  faq_triste: { text: 'Être triste, c\'est avoir un petit nuage dans le cœur. Un câlin d\'un grand, ça aide.' },
  faq_qui: { text: "Moi, c'est Nino, un personnage de jeu. Je ne suis pas une vraie personne. J'aime jouer et raconter des histoires." },
  // --- costumes ---
  costume_pirate: { text: 'Hop ! Me voilà en pirate !' },
  costume_explorateur: { text: "Hop ! Me voilà en explorateur, avec ma capuche !" },
  costume_same: { text: "J'ai déjà ce costume. Il me va bien, non ?" },
  // --- fin ---
  bye: { rec: true, text: 'Au revoir ! Merci d\'avoir joué avec moi. À bientôt !' },
  // --- histoires : entrée ---
  story_ask: { rec: true, text: 'Quelle histoire tu veux ? Par exemple : un renard qui va sur la Lune.' },
  story_ask_options: { rec: true, text: 'Tu peux dire : un renard qui va sur la Lune. Ou : deux lapins qui deviennent amis.' },
  story_start: { text: "D'accord ! Écoute bien." },
  story_unknown: { text: 'Je ne connais pas encore cette histoire.' },
  story_restart: { text: 'Je recommence l\'histoire depuis le début.' },
  story_after: { rec: true, text: 'Tu veux une autre histoire, ou jouer au coffre ?' },
  next_ok: { text: "D'accord, la suite !" },
};

export function fixed(id) {
  const l = FIXED[id];
  if (!l) throw new Error(`Réplique inconnue : ${id}`);
  return { id, text: l.text, rec: !!l.rec };
}
