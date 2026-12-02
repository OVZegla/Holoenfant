// Moteur d'histoires « Raconte-moi une histoire » (profil maternelle).
// Chaque histoire suit une intrigue relue : quelqu'un veut quelque chose → un obstacle concret l'en empêche →
// quelqu'un agit (avec le choix de l'enfant) → l'action résout le problème → fin rassurante.
// Tout le texte est assemblé à partir de briques écrites ici et de formes du catalogue (lexicon.js).
import { character, place, object, fear, forms, cap, CHARACTERS } from './lexicon.js';

// ---------- Acteurs ----------
const COLORS = [['gris', 'grise'], ['blanc', 'blanche'], ['roux', 'rousse'], ['brun', 'brune']];
function actor(id, adjIdx = null) {
  const e = character(id);
  if (!e) return null;
  let base = e.base;
  if (adjIdx !== null) base = `${base} ${COLORS[adjIdx][e.g === 'f' ? 1 : 0]}`;
  else if (e.adjGentle) base = e.g === 'f' ? `${base} gentille` : `${base} gentil`;
  const f = forms({ ...e, base });
  const tags = e.tags;
  const human = ['astronaute', 'pirate', 'princesse', 'fee', 'robot'].includes(id);
  const part = human ? 'sa main' : tags.includes('water') ? 'sa nageoire' : tags.includes('fly') ? 'son aile' : 'sa patte';
  const partDef = human ? 'la main' : tags.includes('water') ? 'la nageoire' : tags.includes('fly') ? "l'aile" : 'la patte';
  return { id, e, f, tags, g: e.g, lui: e.g === 'f' ? 'elle' : 'lui', part, partDef, model: e.model || null };
}
const A = (a, m, f) => (a.g === 'f' ? f : m); // accord
const D = (a) => a.f.def;
const Dc = (a) => cap(a.f.def);
const IL = (a) => cap(a.f.il);
const il = (a) => a.f.il;
// « à l'écureuil, au chat et à la tortue »
const listA = (actors) => { const a = actors.map((x) => x.f.a); return a.length > 1 ? `${a.slice(0, -1).join(', ')} et ${a.at(-1)}` : a[0]; };
const listD = (actors) => { const a = actors.map((x) => x.f.def); return a.length > 1 ? `${a.slice(0, -1).join(', ')} et ${a.at(-1)}` : a[0]; };

// ---------- Options de choix (deux réponses simples à dire) ----------
const OPT = {
  carte: { id: 'carte', label: 'la carte', syn: ['carte', 'la carte', 'plan', 'cartes'] },
  longuevue: { id: 'longuevue', label: 'la longue-vue', syn: ['longue vue', 'longue', 'vue', 'jumelles', 'lunette', 'telescope'] },
  lanterne: { id: 'lanterne', label: 'la lanterne', syn: ['lanterne', 'lampe', 'lumiere', 'lanternes', 'la lanterne'] },
  lucioles: { id: 'lucioles', label: 'les lucioles', syn: ['luciole', 'lucioles', 'les lucioles', 'ciole'] },
  corde: { id: 'corde', label: 'la corde', syn: ['corde', 'la corde', 'cordes', 'ficelle'] },
  branches: { id: 'branches', label: 'les branches', syn: ['branche', 'branches', 'pont', 'les branches', 'bois'] },
  bouee: { id: 'bouee', label: 'la bouée', syn: ['bouee', 'la bouee', 'brassard', 'brassards', 'boue', 'bouer'] },
  patte: { id: 'patte', label: "la main d'un ami", syn: ['patte', 'main', 'ami', 'amie', 'copain', 'aile', 'nageoire', 'donner la main'] },
  chanson: { id: 'chanson', label: 'une chanson', syn: ['chanson', 'chanter', 'chante', 'musique', 'chansons'] },
  parapluie: { id: 'parapluie', label: 'le parapluie', syn: ['parapluie', 'parapluies', 'le parapluie'] },
  fleur: { id: 'fleur', label: 'une fleur', syn: ['fleur', 'fleurs', 'une fleur', 'bouquet'] },
  ballon: { id: 'ballon', label: 'le ballon', syn: ['ballon', 'balle', 'le ballon'] },
  jardin: { id: 'jardin', label: 'dans le jardin', syn: ['jardin', 'dans le jardin', 'potager'] },
  riviere: { id: 'riviere', label: 'près de la rivière', syn: ['riviere', 'pres de la riviere', 'eau', 'ruisseau'] },
};
// Un objet dit par l'enfant peut servir d'option s'il correspond.
const OBJECT_TO_OPT = { carte: 'carte', longuevue: 'longuevue', lanterne: 'lanterne', lucioles: 'lucioles', corde: 'corde', branches: 'branches', bouee: 'bouee', chanson: 'chanson', parapluie: 'parapluie', fleur: 'fleur', ballon: 'ballon' };

// ---------- Obstacles et actions associées ----------
// Chaque obstacle : phrase de problème + deux options + action correspondant à chaque option.
const OBSTACLES = {
  chemin: {
    problem: (w) => [`Mais il y a un problème : ${D(w.hero)} ne sait pas quel chemin prendre.`],
    options: ['carte', 'longuevue'],
    act: {
      carte: (w) => [`${Dc(w.hero)} déplie la carte.`, `${Dc(w.helper)} montre le bon chemin avec ${w.helper.part}.`],
      longuevue: (w) => [`${Dc(w.helper)} regarde dans la longue-vue.`, `Tout au loin, ${il(w.helper)} voit ${w.dest ? w.dest.label.def : 'le bon chemin'} !`],
    },
    recall: { carte: 'la carte', longuevue: 'la longue-vue' },
  },
  nuit: {
    problem: (w) => ['Mais la nuit tombe.', `Il fait tout noir, et ${D(w.hero)} ne voit plus le chemin.`],
    options: ['lanterne', 'lucioles'],
    act: {
      lanterne: (w) => [`${Dc(w.hero)} allume la lanterne.`, 'Tout le chemin devient jaune et doré.'],
      lucioles: (w) => [`${Dc(w.helper)} appelle les lucioles.`, 'Elles arrivent et brillent comme des petites étoiles.'],
    },
    recall: { lanterne: 'la lanterne', lucioles: 'les lucioles' },
  },
  riviere: {
    problem: (w) => ['Mais une rivière coupe le chemin.', `${Dc(w.hero)} ne peut pas passer.`],
    options: ['corde', 'branches'],
    act: {
      corde: (w) => [`${Dc(w.helper)} tient la corde bien fort.`, `Alors ${D(w.hero)} traverse, un pas après l'autre.`],
      branches: (w) => [`${Dc(w.hero)} et ${D(w.helper)} posent des branches sur la rivière.`, 'Ça fait un petit pont, et ils passent !'],
    },
    recall: { corde: 'la corde', branches: 'le petit pont de branches' },
  },
};

// ---------- Peurs ----------
const FEAR_PLOTS = {
  eau: {
    de: "de l'eau", want: "jouer dans l'eau avec ses amis, à la plage", done: "joue dans l'eau avec ses amis",
    problem: ["Mais l'eau est froide et fait des vagues."], stay: 'reste sur le sable', options: ['bouee', 'patte'],
  },
  noir: {
    de: 'du noir', want: 'regarder les étoiles dans le jardin, le soir', done: 'regarde les étoiles dans le jardin',
    problem: ['Mais dehors, il fait tout noir.'], stay: 'reste devant la porte', options: ['lanterne', 'chanson'],
  },
  hauteur: {
    de: 'de monter tout en haut', want: 'voir le paysage en haut de la colline', done: 'regarde le paysage en haut de la colline',
    problem: ['Mais la colline est haute, et le chemin monte beaucoup.'], stay: 'reste en bas', options: ['corde', 'patte'],
  },
  orage: {
    de: "de l'orage", want: 'rentrer à la maison', done: 'est bien au chaud à la maison',
    problem: ["Mais il y a de l'orage. Le tonnerre fait boum, et la pluie tombe fort."], stay: 'reste sous un arbre', options: ['parapluie', 'chanson'],
  },
};
const FEAR_ACT = {
  bouee: (w) => [`${Dc(w.hero)} met une bouée.`, `Puis ${il(w.hero)} avance dans l'eau, tout doucement. Un pas, puis deux pas.`],
  patte: (w) => [`${Dc(w.helper)} donne ${w.helper.part} à ${D(w.hero)}.`, 'Ensemble, ils avancent tout doucement.'],
  lanterne: (w) => [`${Dc(w.hero)} prend la lanterne.`, `La lumière est douce, et ${D(w.hero)} voit le jardin.`],
  chanson: (w) => [`${Dc(w.helper)} chante une chanson douce.`, `${Dc(w.hero)} écoute, et ${il(w.hero)} se sent plus calme.`],
  corde: (w) => [`${Dc(w.helper)} attache une corde le long du chemin.`, `${Dc(w.hero)} tient la corde et monte, pas à pas.`],
  parapluie: (w) => [`${Dc(w.hero)} ouvre le parapluie.`, `Sous le parapluie, ${D(w.hero)} et ${D(w.helper)} restent au sec.`],
};

// ---------- Aides par défaut (présentées avant d'agir) ----------
function defaultHelper(hero, ctx, rng, avoid = []) {
  const pool = ctx === 'sky' ? ['chouette', 'robot', 'perroquet'] : ctx === 'sea' ? ['dauphin', 'tortue', 'canard'] : ['chouette', 'ecureuil', 'herisson', 'souris', 'coccinelle', 'tortue'];
  const choices = pool.filter((id) => id !== hero.id && !avoid.includes(id));
  return actor(rng.pick(choices));
}

// ---------- Construction d'une histoire ----------
const PLOTS = ['voyage', 'peur', 'amitie', 'objet', 'rentrer'];
const DEFAULT_DEST = { astronaute: 'lune', pirate: 'ile', poisson: 'mer', dauphin: 'mer', baleine: 'mer', pingouin: 'banquise', chouette: 'nuages', perroquet: 'ile', dragon: 'nuages', fee: 'nuages', canard: 'riviere', grenouille: 'riviere' };

export function chooseStory(req, rng, memory = []) {
  const notes = []; // transitions dites avant l'histoire (demande adaptée)
  let goal = req.goal;
  let heroId = req.hero;
  let destId = req.place;
  if (!heroId && !destId && !goal && !req.fear) return null;
  if (!heroId) {
    const recent = memory.map((m) => m.hero);
    heroId = rng.pick(CHARACTERS.filter((c) => !c.tags.includes('water') && !recent.includes(c.id) && !c.adjGentle).map((c) => c.id));
  }
  const heroEntry = character(heroId);
  const waterOnly = heroEntry.tags.includes('water');
  if (!goal) {
    const used = new Set(memory.filter((m) => m.hero === heroId).map((m) => m.plot));
    const candidates = PLOTS.filter((p) => !used.has(p) && !(waterOnly && ['peur', 'objet'].includes(p)));
    goal = destId ? 'voyage' : rng.pick(candidates.length ? candidates : ['voyage', 'amitie']);
  }
  if (goal === 'voyage' || goal === 'rentrer') {
    if (!destId || (goal === 'voyage' && destId === 'maison')) destId = DEFAULT_DEST[heroId] || rng.pick(['foret', 'montagne', 'ile', 'lune', 'plage', 'chateau', 'nuages']);
    if (waterOnly && !place(destId).water) {
      notes.push(`${cap(forms(heroEntry).def)} vit dans l'eau. Alors son voyage se passera sur la mer.`);
      destId = 'mer';
    }
  }
  return { plot: goal, heroId, heroCount: req.heroCount || 1, secondId: req.second, destId, fearId: req.fear, objects: req.objects || [], notes };
}

export class Story {
  constructor(spec, rng) {
    this.rng = rng;
    this.spec = spec;
    this.phase = 'intro';
    this.choice = null;
    this.companions = []; // ajoutés par l'enfant
    this.farCompanions = []; // ajoutés mais incompatibles avec le lieu (font coucou de loin)
    this.extras = []; // objets dans le sac
    this.endFlavor = [];
    this.log = [];
    const w = (this.world = { inventory: new Set(), present: new Set(), place: null, vehicle: null, sky: false, water: false });
    const { plot } = spec;
    if (plot === 'amitie') {
      const same = !spec.secondId || spec.secondId === spec.heroId;
      const c1 = same ? 0 : null, c2 = same ? 1 : null;
      w.hero = actor(spec.heroId, c1);
      w.helper = actor(same ? spec.heroId : spec.secondId, c2);
      w.obstacle = rng.pick(['timide', 'riviere', 'jeux']);
    } else {
      w.hero = actor(spec.heroId);
      if (spec.secondId && spec.secondId !== spec.heroId) w.helper = actor(spec.secondId);
    }
    if (plot === 'voyage' || plot === 'rentrer') {
      const d = place(spec.destId);
      w.dest = d;
      w.vehicle = d.transport === 'pied' ? null : d.transport;
      w.sky = !!d.sky; w.water = !!d.water || w.vehicle === 'bateau';
      const ctx = d.sky ? 'sky' : (w.vehicle === 'bateau' || w.hero.tags.includes('water')) ? 'sea' : 'land';
      if (!w.helper) w.helper = defaultHelper(w.hero, ctx, rng);
      if (plot === 'voyage') {
        const pool = d.sky || w.vehicle === 'bateau' ? ['chemin', 'nuit'] : ['chemin', 'nuit', 'riviere'];
        w.obstacle = rng.pick(pool.filter((o) => !(o === 'riviere' && spec.destId === 'riviere')));
      } else w.obstacle = 'retour';
    }
    if (plot === 'peur') {
      w.fear = spec.fearId && FEAR_PLOTS[spec.fearId] ? spec.fearId : (w.hero.tags.includes('water') ? 'noir' : rng.pick(['eau', 'noir', 'hauteur', 'orage']));
      if (!w.helper) w.helper = defaultHelper(w.hero, 'land', rng);
      w.water = w.fear === 'eau';
    }
    if (plot === 'objet') {
      const lost = spec.objects.find((o) => ['ballon', 'doudou', 'chapeau', 'cle'].includes(o)) || rng.pick(['ballon', 'doudou', 'chapeau']);
      w.lost = object(lost);
      w.truth = rng.pick(['jardin', 'riviere']);
      if (!w.helper) w.helper = defaultHelper(w.hero, 'land', rng);
    }
    w.present.add(w.hero.id); w.present.add(w.helper.id);
    // objets cités dans la demande initiale
    for (const o of spec.objects) if (!(plot === 'objet' && o === w.lost?.id)) this._addObject(o, true);
  }

  get summary() {
    const w = this.world; const h = D(w.hero);
    switch (this.spec.plot) {
      case 'voyage': return { qui: h, veut: `aller ${w.dest.label.a}`, probleme: w.obstacle, solution: this.choice && `${this.choice} + ${D(w.helper)}` };
      case 'peur': return { qui: h, veut: FEAR_PLOTS[w.fear].want, probleme: `peur ${FEAR_PLOTS[w.fear].de}`, solution: this.choice && `${this.choice} + ${D(w.helper)}` };
      case 'amitie': return { qui: h, veut: `jouer avec ${D(w.helper)}`, probleme: w.obstacle, solution: this.choice };
      case 'objet': return { qui: h, veut: `retrouver ${w.lost.base}`, probleme: `${w.lost.base} perdu`, solution: `trouvé ${w.truth} avec ${D(w.helper)}` };
      case 'rentrer': return { qui: h, veut: 'rentrer à la maison', probleme: 'ne voit plus le chemin', solution: this.choice && `${this.choice} + ${D(w.helper)}` };
      default: return {};
    }
  }

  // --- Question à deux options du milieu d'histoire ---
  get options() {
    const w = this.world;
    switch (this.spec.plot) {
      case 'voyage': return OBSTACLES[w.obstacle].options.map((k) => OPT[k]);
      case 'peur': return FEAR_PLOTS[w.fear].options.map((k) => (k === 'patte' ? { ...OPT.patte, label: `${w.helper.partDef} ${w.helper.f.de}` } : OPT[k]));
      case 'amitie': return (w.obstacle === 'riviere' ? ['branches', 'corde'] : w.obstacle === 'timide' ? ['fleur', 'chanson'] : ['ballon', 'chanson']).map((k) => OPT[k]);
      case 'objet': return [OPT.jardin, OPT.riviere];
      case 'rentrer': return [OPT.longuevue, OPT.lanterne];
      default: return [];
    }
  }

  // --- Début ---
  intro() {
    const w = this.world; const p = this.spec.plot; const out = [...this.spec.notes];
    const h = w.hero, f = w.helper;
    if (p === 'voyage') {
      out.push(`Il était une fois ${h.f.indef}.`, `${Dc(h)} veut aller ${w.dest.label.a}.`);
      if (w.vehicle) out.push(`Pour y aller, ${il(h)} a ${forms(object(w.vehicle)).indef}.`);
      out.push(`${cap(f.f.indef)} part avec ${h.lui}. C'est ${A(f, 'son ami', 'son amie')}.`);
      out.push(...OBSTACLES[w.obstacle].problem(w));
    } else if (p === 'peur') {
      const fp = FEAR_PLOTS[w.fear];
      out.push(`Il était une fois ${h.f.indef}.`, `${Dc(h)} a peur ${fp.de}.`, `Pourtant, ${il(h)} veut ${fp.want}.`);
      out.push(...fp.problem, `Alors ${D(h)} ${fp.stay}.`);
      out.push(`${cap(f.f.indef)} arrive. C'est ${A(f, 'son ami', 'son amie')}, et ${il(f)} veut l'aider.`);
    } else if (p === 'amitie') {
      out.push(`Il était une fois ${h.f.indef} et ${f.f.indef}.`, `${Dc(h)} veut jouer avec ${D(f)}.`);
      if (w.obstacle === 'timide') out.push(`Mais ${D(f)} est timide.`, `${IL(f)} se cache derrière un arbre.`);
      if (w.obstacle === 'riviere') out.push('Mais une rivière les sépare.', `${Dc(h)} est d'un côté, et ${D(f)} est de l'autre côté.`);
      if (w.obstacle === 'jeux') out.push(`Mais ${D(h)} veut faire la course, et ${D(f)} veut faire des châteaux de sable.`, 'Ils ne savent pas à quoi jouer ensemble.');
    } else if (p === 'objet') {
      const lost = forms(w.lost);
      out.push(`Il était une fois ${h.f.indef}.`, `${Dc(h)} veut jouer avec ${lost.poss}.`, `Mais ${lost.poss} a disparu !`, `${IL(h)} ne ${w.lost.g === 'f' ? 'la' : 'le'} trouve plus.`);
      out.push(`${cap(f.f.indef)} arrive. ${IL(f)} veut aider ${D(h)} à chercher.`);
    } else if (p === 'rentrer') {
      out.push(`Il était une fois ${h.f.indef}.`, `${Dc(h)} se promène ${w.dest.label.a}.`);
      if (w.vehicle) out.push(`${IL(h)} est venu avec ${forms(object(w.vehicle)).indef}.`.replace('venu', A(h, 'venu', 'venue')));
      out.push(`${cap(f.f.indef)} est avec ${h.lui}.`, `Maintenant, ${D(h)} veut rentrer à la maison.`, `Mais le soir tombe, et ${il(h)} ne voit plus où est la maison.`);
    }
    out.push(...this._pendingIntegration());
    this.phase = 'choice';
    return out;
  }

  question() {
    const [a, b] = this.options;
    const w = this.world;
    switch (this.spec.plot) {
      case 'objet': return `Où chercher ? ${cap(a.label)}, ou ${b.label} ?`;
      case 'amitie': return `Qu'est-ce qui peut aider ${D(w.hero)} : ${a.label}, ou ${b.label} ?`;
      default: return `Qu'est-ce qui peut aider ${D(w.hero)} : ${a.label}, ou ${b.label} ?`;
    }
  }

  // --- Milieu : action choisie ---
  middle(choiceIdx) {
    const w = this.world; const p = this.spec.plot; const opt = this.options[choiceIdx ?? 0];
    this.choice = opt.id;
    const out = [...this._pendingIntegration()];
    const h = w.hero, f = w.helper;
    if (p === 'voyage') {
      out.push(...OBSTACLES[w.obstacle].act[opt.id](w));
      out.push(...this._companionsHelp());
      out.push(w.vehicle === 'fusee' ? 'La fusée monte, monte, vers le ciel.' : w.vehicle === 'bateau' ? 'Le bateau avance sur les vagues.' : w.vehicle === 'montgolfiere' ? 'La montgolfière monte doucement.' : 'Ils marchent, ils marchent.');
    } else if (p === 'peur') {
      out.push(...FEAR_ACT[opt.id](w), ...this._companionsHelp());
      out.push(`${Dc(h)} a encore un peu peur.`, `Mais ${il(h)} respire bien fort, et ${il(h)} continue.`);
    } else if (p === 'amitie') {
      if (opt.id === 'fleur') out.push(`${Dc(h)} cueille une fleur jaune.`, `${IL(h)} la pose doucement devant l'arbre.`, `${Dc(f)} sort de sa cachette et sourit.`);
      if (opt.id === 'chanson') out.push(`${Dc(h)} chante une petite chanson.`, w.obstacle === 'timide' ? `${Dc(f)} écoute, puis ${il(f)} sort de sa cachette.` : `${Dc(f)} chante aussi. C'est encore plus joli à deux !`);
      if (opt.id === 'branches') out.push(`${Dc(h)} pousse des branches sur l'eau.`, `De l'autre côté, ${D(f)} pousse des branches aussi.`, 'Les branches font un petit pont !');
      if (opt.id === 'corde') out.push(`${Dc(h)} lance une corde de l'autre côté.`, `${Dc(f)} attrape la corde et l'attache à un arbre.`, `Alors ${D(f)} traverse en tenant la corde.`);
      if (opt.id === 'ballon') out.push(`${Dc(h)} lance le ballon vers ${D(f)}.`, `${Dc(f)} le renvoie. Hop ! Ils jouent tous les deux.`);
      out.push(...this._companionsHelp());
    } else if (p === 'objet') {
      const where = opt.id;
      if (where === w.truth) out.push(`${Dc(h)} et ${D(f)} cherchent ${OPT[where].label}.`, 'Ils regardent partout, partout.');
      else {
        out.push(`${Dc(h)} et ${D(f)} cherchent ${OPT[where].label}.`, 'Mais il n\'y a rien ici.', `Alors ${D(f)} trouve des petites traces sur le chemin.`, `Les traces vont ${OPT[w.truth].label.replace(/^dans/, 'vers').replace(/^près de/, 'vers')}.`);
        w.followedTraces = true;
      }
      out.push(...this._companionsHelp());
    } else if (p === 'rentrer') {
      if (opt.id === 'longuevue') out.push(`${Dc(f)} regarde dans la longue-vue.`, 'Tout au loin, il y a trois petites lumières.', `Ce sont les lumières de la maison ${h.f.de} !`);
      if (opt.id === 'lanterne') out.push(`${Dc(h)} allume la lanterne.`, `${Dc(f)} reconnaît le chemin : « Par ici ! »`);
      out.push(...this._companionsHelp());
    }
    out.push(...this._pendingIntegration());
    this.phase = 'detail';
    return out;
  }

  detailQuestion() {
    return "Tu veux ajouter un ami dans l'histoire ? Dis un animal, ou dis : la suite.";
  }

  // --- Fin : le problème du début est résolu, avec la trace du choix et des ajouts ---
  ending() {
    const w = this.world; const p = this.spec.plot; const out = [];
    const h = w.hero, f = w.helper; const all = [f, ...this.companions];
    const thanks = listD(all); // « l'écureuil et le chat »
    const thanksA = listA(all); // « à l'écureuil et au chat »
    const recall = this.choice && (OBSTACLES[w.obstacle]?.recall?.[this.choice] || OPT[this.choice]?.label);
    out.push(...this._pendingIntegration());
    if (p === 'voyage') {
      out.push(`Enfin, ${D(h)} ${A(h, 'arrive', 'arrive')} ${w.dest.label.a} !`, `${IL(h)} ${w.dest.fun}.`);
      out.push(`Grâce ${recall.startsWith('le ') || recall.startsWith('les ') ? 'à ' + recall : 'à ' + recall}, et grâce ${thanksA}, ${D(h)} a fait son voyage.`);
    } else if (p === 'peur') {
      const fp = FEAR_PLOTS[w.fear];
      out.push(`Et voilà : ${D(h)} ${fp.done} !`, `${IL(h)} n'a plus peur. ${IL(h)} est ${A(h, 'très fier', 'très fière')}.`);
      out.push(`Grâce à ${recall}, et grâce ${thanksA}, ${D(h)} a été ${A(h, 'courageux', 'courageuse')}.`);
    } else if (p === 'amitie') {
      out.push(`Maintenant, ${D(h)} et ${D(f)} jouent ensemble.`, `Ils sont devenus ${h.g === 'f' && f.g === 'f' ? 'amies' : 'amis'} !`);
      if (this.companions.length) out.push(`${cap(this.companions.map(D).join(' et '))} ${this.companions.length > 1 ? 'jouent' : 'joue'} avec eux.`);
      out.push(`Et c'est grâce à ${recall}.`, 'Depuis ce jour, ils jouent ensemble tous les jours.');
    } else if (p === 'objet') {
      const lost = forms(w.lost);
      out.push(w.truth === 'jardin' ? `Et là, sous un gros buisson du jardin, il y a ${lost.poss} !` : `Et là, au bord de la rivière, entre deux cailloux, il y a ${lost.poss} !`);
      if (w.followedTraces) out.push(`Les petites traces étaient les bonnes.`);
      out.push(`${Dc(h)} est ${A(h, 'tout content', 'toute contente')}. ${IL(h)} dit merci ${thanksA}.`);
      out.push(`Grâce ${thanksA}, ${D(h)} a retrouvé ${lost.poss}.`);
    } else if (p === 'rentrer') {
      out.push(`${Dc(h)} marche vers les lumières, avec ${thanks}.`.replace(`avec ${thanks}`, `avec ${all.length > 1 ? 'tous ses amis' : D(f)}`));
      out.push(`Et voilà la maison ! ${Dc(h)} est bien ${A(h, 'rentré', 'rentrée')}.`, `Grâce à ${recall}, et grâce ${thanksA}, ${il(h)} a retrouvé le chemin.`);
    }
    for (const c of this.farCompanions) out.push(c.tags.includes('water') ? `Et ${D(c)} fait un grand coucou depuis l'eau.` : `Et ${D(c)} les attend pour faire une grande fête.`);
    for (const o of this.extras) out.push(o.fn === 'gift' ? `Pour finir, ${D(h)} partage ${forms(o).def} avec tout le monde.` : `Et ${forms(o).def} ? ${IL(h)} ${o.g === 'f' || o.plural ? (o.plural ? 'les' : 'la') : 'le'} garde pour la prochaine aventure.`);
    out.push(...this.endFlavor);
    out.push(p === 'rentrer' || p === 'objet' ? 'Le soir, tout le monde fait un gros dodo. Fin de l\'histoire.' : 'Puis tout le monde rentre à la maison, fatigué et content. Fin de l\'histoire.');
    this.phase = 'done';
    return out;
  }

  // ---------- Ajouts de l'enfant en cours de route ----------
  // Retourne { lines, answeredChoice } ; les ajouts compatibles sont intégrés au prochain tour.
  addDetails(parsed) {
    const lines = []; const w = this.world;
    this.pending = this.pending || [];
    let answeredChoice = null;
    for (const c of parsed.characters || []) {
      if (w.present.has(c.id) || this.companions.some((x) => x.id === c.id) || this.farCompanions.some((x) => x.id === c.id)) continue;
      const a = actor(c.id); if (!a) continue;
      const big = ['baleine', 'elephant', 'hippopotame'].includes(c.id);
      if (a.tags.includes('water') && !w.water) {
        this.farCompanions.push(a);
        lines.push(`${Dc(a)} vit dans l'eau.`, `Ici, il n'y a pas d'eau. Mais ${il(a)} fait un grand coucou de loin !`);
      } else if (big && w.vehicle === 'fusee') {
        this.farCompanions.push(a);
        lines.push(`${Dc(a)} est ${A(a, 'trop grand', 'trop grande')} pour la fusée.`, `Alors ${il(a)} attend en bas, et ${il(a)} prépare une fête pour le retour.`);
      } else {
        this.companions.push(a); w.present.add(a.id);
        this.pending.push(`Tiens ! ${cap(a.f.indef)} arrive. ${IL(a)} veut aider ${D(w.hero)}.`);
        lines.push(`D'accord ! ${cap(a.f.indef)} va venir dans l'histoire.`);
      }
    }
    for (const oid of parsed.objects || []) {
      const opt = OBJECT_TO_OPT[oid];
      if (this.phase === 'choice' && opt) {
        const idx = this.options.findIndex((o) => o.id === opt);
        if (idx >= 0) { answeredChoice = idx; continue; }
      }
      if (['fusee', 'bateau', 'montgolfiere'].includes(oid)) {
        if (w.vehicle && w.vehicle !== oid) lines.push(`Pour l'instant, ${D(w.hero)} voyage avec ${forms(object(w.vehicle)).def}.`, `${forms(object(oid)).def.replace(/^./, (c) => c.toUpperCase())}, ce sera pour une autre aventure.`);
        continue;
      }
      if (oid === this.world.lost?.id) continue;
      if (this._addObject(oid)) lines.push(`D'accord ! ${Dc(w.hero)} prend ${forms(object(oid)).indef}.`);
    }
    for (const pid of parsed.places || []) {
      if (w.dest && pid === w.dest.id) continue;
      if (this.spec.plot === 'objet' && ['jardin', 'riviere'].includes(pid) && this.phase === 'choice') { answeredChoice = pid === 'jardin' ? 0 : 1; continue; }
      const P = place(pid);
      lines.push(`Pour l'instant, ${D(w.hero)} ne va pas ${P.label.a}.`, `${IL(w.hero)} ira ${P.label.a} une autre fois.`);
    }
    const placeRejected = (parsed.places || []).some((pid) => !(w.dest && pid === w.dest.id));
    for (const act of parsed.actions || []) if (!(placeRejected && act === 'nager')) lines.push(...this._action(act));
    return { lines, answeredChoice };
  }

  _action(act) {
    const w = this.world; const h = w.hero;
    const flies = h.tags.includes('fly') || w.sky;
    switch (act) {
      case 'nager':
        if (w.vehicle === 'fusee') return ['Dans la fusée, on ne peut pas nager.', `Mais dans l'espace, on flotte un peu. ${IL(h)} flotte, tout léger !`];
        if (!w.water) return [`Ici, il n'y a pas d'eau pour nager.`, `${Dc(h)} nagera une autre fois.`];
        this.endFlavor.push(`Et ${D(h)} fait encore un petit plouf dans l'eau.`); return ['Plouf ! D\'accord, on nagera un peu.'];
      case 'voler':
        if (!flies) return [`${Dc(h)} n'a pas d'ailes.`, `Mais ${il(h)} peut sauter très haut. Hop !`];
        return [`${Dc(h)} vole un petit moment. Youpi !`];
      case 'ouvrir':
        if (!w.inventory.has('cle')) return [`Pour ouvrir, il faut une clé.`, `Et ${D(h)} n'a pas de clé.`];
        return [`${Dc(h)} ouvre avec la clé. Clic !`];
      case 'dormir':
        this.endFlavor.push(`Et le soir, ${D(h)} fait un gros dodo.`); return [`Pas encore ! ${Dc(h)} dormira à la fin de l'histoire.`];
      case 'creuser':
        if (!w.inventory.has('pelle')) return [`Sans pelle, c'est difficile de creuser.`];
        return [`${Dc(h)} creuse un petit trou avec la pelle.`];
      case 'manger': this.endFlavor.push(`Puis ${D(h)} mange un bon goûter.`); return ["D'accord, il y aura un goûter à la fin."];
      case 'danser': this.endFlavor.push(`Et ${D(h)} danse de joie.`); return ["D'accord, on dansera à la fin !"];
      case 'chanter': this.endFlavor.push(`Et tout le monde chante une chanson.`); return ["D'accord, on chantera à la fin !"];
      case 'sauter': return [`${Dc(h)} fait un grand saut. Hop !`];
      case 'grimper': return [`${Dc(h)} grimpe un petit peu. Hop, hop !`];
      default: return [];
    }
  }

  _addObject(oid, silent = false) {
    const o = object(oid); if (!o) return false;
    if (this.world.inventory.has(oid)) return false;
    if (['fusee', 'bateau', 'montgolfiere'].includes(oid)) return false;
    if (['chanson'].includes(oid)) return false;
    this.world.inventory.add(oid);
    this.extras.push(o);
    if (!silent) this.pending = [...(this.pending || []), `${Dc(this.world.hero)} met ${forms(o).def} dans son sac.`];
    return true;
  }

  _pendingIntegration() { const p = this.pending || []; this.pending = []; return p; }

  _companionsHelp() {
    return this.companions.map((c, i) => (i === 0 ? `${Dc(c)} aide aussi, de toutes ses forces.` : `Et ${D(c)} encourage tout le monde.`));
  }
}

export const _internals = { OPT, OBSTACLES, FEAR_PLOTS, actor };
