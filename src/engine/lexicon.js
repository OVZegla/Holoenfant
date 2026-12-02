// Catalogue relu par un adulte : seuls ces éléments peuvent entrer dans une histoire.
// Chaque entrée fournit ses propres formes françaises (articles, élisions) : aucun mot de l'enfant n'est recopié.

// g = genre ('m' | 'f'), v = commence par une voyelle (élision « l' »), syn = formes normalisées reconnues.
// tags : capacités utilisées par les règles de cohérence.
const C = (id, g, base, syn, tags = [], extra = {}) => ({ id, kind: 'character', g, base, syn, tags, ...extra });

export const CHARACTERS = [
  C('renard', 'm', 'renard', ['renard', 'renards', 'renarde', 'renardeau'], ['land', 'run'], { model: 'renard' }),
  C('lapin', 'm', 'lapin', ['lapin', 'lapins', 'lapinou', 'lapine', 'lapereau'], ['land', 'jump']),
  C('chat', 'm', 'chat', ['chat', 'chats', 'chaton', 'chatons', 'minou', 'chatte'], ['land', 'climb']),
  C('chien', 'm', 'chien', ['chien', 'chiens', 'chiot', 'chiots', 'toutou', 'chienne'], ['land', 'run', 'smell'], { model: 'chien' }),
  C('ours', 'm', 'ourson', ['ours', 'ourson', 'oursons', 'nounours'], ['land', 'climb', 'strong'], { v: true }),
  C('souris', 'f', 'souris', ['souris', 'souriceau'], ['land', 'small']),
  C('tortue', 'f', 'tortue', ['tortue', 'tortues'], ['land', 'swim']),
  C('herisson', 'm', 'hérisson', ['herisson', 'herissons'], ['land'], { hAspire: true }),
  C('chouette', 'f', 'chouette', ['chouette', 'hibou', 'hiboux', 'chouettes'], ['fly', 'night']),
  C('poussin', 'm', 'poussin', ['poussin', 'poussins', 'poule', 'poulette'], ['land']),
  C('canard', 'm', 'canard', ['canard', 'canards', 'caneton'], ['fly', 'swim']),
  C('poisson', 'm', 'poisson', ['poisson', 'poissons'], ['water']),
  C('dauphin', 'm', 'dauphin', ['dauphin', 'dauphins'], ['water']),
  C('baleine', 'f', 'baleine', ['baleine', 'baleines'], ['water', 'strong']),
  C('pingouin', 'm', 'pingouin', ['pingouin', 'pingouins', 'manchot', 'manchots'], ['land', 'swim']),
  C('ecureuil', 'm', 'écureuil', ['ecureuil', 'ecureuils'], ['land', 'climb'], { v: true }),
  C('grenouille', 'f', 'grenouille', ['grenouille', 'grenouilles', 'crapaud'], ['land', 'swim', 'jump']),
  C('elephant', 'm', 'éléphant', ['elephant', 'elephants', 'elephanteau'], ['land', 'strong'], { v: true }),
  C('girafe', 'f', 'girafe', ['girafe', 'girafes', 'girafon'], ['land', 'tall']),
  C('lion', 'm', 'lionceau', ['lion', 'lions', 'lionceau', 'lionne'], ['land', 'strong']),
  C('cheval', 'm', 'poney', ['cheval', 'chevaux', 'poney', 'poneys', 'jument'], ['land', 'run', 'strong'], { model: 'cheval' }),
  C('lama', 'm', 'lama', ['lama', 'lamas', 'alpaga', 'alpagas'], ['land'], { model: 'lama' }),
  C('biche', 'f', 'biche', ['biche', 'biches', 'faon', 'cerf', 'chevreuil'], ['land', 'run'], { model: 'biche' }),
  C('licorne', 'f', 'licorne', ['licorne', 'licornes'], ['land', 'magic']),
  C('dragon', 'm', 'petit dragon', ['dragon', 'dragons', 'dragonne'], ['fly', 'magic'], { adjGentle: true }),
  C('coccinelle', 'f', 'coccinelle', ['coccinelle', 'coccinelles'], ['fly', 'small']),
  C('papillon', 'm', 'papillon', ['papillon', 'papillons'], ['fly', 'small']),
  C('escargot', 'm', 'escargot', ['escargot', 'escargots'], ['land', 'small'], { v: true }),
  C('perroquet', 'm', 'perroquet', ['perroquet', 'perroquets', 'oiseau', 'oiseaux', 'moineau'], ['fly']),
  C('robot', 'm', 'petit robot', ['robot', 'robots'], ['land', 'machine']),
  C('astronaute', 'm', 'astronaute', ['astronaute', 'astronautes', 'cosmonaute', 'spationaute'], ['land', 'space'], { v: true }),
  C('pirate', 'm', 'petit pirate', ['pirate', 'pirates', 'moussaillon'], ['land', 'sea']),
  C('fee', 'f', 'petite fée', ['fee', 'fees', 'fee clochette'], ['fly', 'magic']),
  C('princesse', 'f', 'princesse', ['princesse', 'princesses', 'prince', 'princes'], ['land']),
  C('mouton', 'm', 'mouton', ['mouton', 'moutons', 'agneau', 'brebis'], ['land']),
  C('vache', 'f', 'vache', ['vache', 'vaches', 'veau'], ['land']),
  C('cochon', 'm', 'petit cochon', ['cochon', 'cochons', 'porcelet'], ['land']),
  C('singe', 'm', 'singe', ['singe', 'singes', 'ouistiti'], ['land', 'climb']),
  C('koala', 'm', 'koala', ['koala', 'koalas'], ['land', 'climb']),
  C('panda', 'm', 'panda', ['panda', 'pandas'], ['land', 'climb']),
  C('hippopotame', 'm', 'hippopotame', ['hippopotame', 'hippopotames', 'hippo'], ['land', 'swim', 'strong'], { v: true }),
  C('crocodile', 'm', 'petit crocodile', ['crocodile', 'crocodiles'], ['land', 'swim'], { adjGentle: true }),
];

// Lieux : transport = moyen d'y aller ; water = on peut y nager ; dark = il y fait sombre.
const P = (id, label, syn, props) => ({ id, kind: 'place', label, syn, ...props });
export const PLACES = [
  P('lune', { def: 'la Lune', a: 'sur la Lune', de: 'de la Lune' }, ['lune', 'la lune'], { transport: 'fusee', sky: true, home: false, fun: 'fait de grands bonds tout doux, boing, boing' }),
  P('etoiles', { def: 'les étoiles', a: 'dans les étoiles', de: 'des étoiles' }, ['etoiles', 'etoile', 'espace', 'planete', 'planetes', 'cosmos', 'mars'], { transport: 'fusee', sky: true, fun: 'compte les étoiles qui brillent' }),
  P('foret', { def: 'la forêt', a: 'dans la forêt', de: 'de la forêt' }, ['foret', 'forets', 'bois'], { transport: 'pied', fun: 'ramasse de jolies feuilles orange' }),
  P('mer', { def: 'la mer', a: 'sur la mer', de: 'de la mer' }, ['mer', 'ocean', 'oceans'], { transport: 'bateau', water: true, fun: 'regarde les dauphins sauter dans les vagues' }),
  P('plage', { def: 'la plage', a: 'à la plage', de: 'de la plage' }, ['plage', 'sable'], { transport: 'pied', water: true, fun: 'construit un grand château de sable' }),
  P('montagne', { def: 'la montagne', a: 'en haut de la montagne', de: 'de la montagne' }, ['montagne', 'montagnes', 'colline', 'sommet'], { transport: 'pied', high: true, fun: 'regarde tout le pays, tout petit en bas' }),
  P('jardin', { def: 'le jardin', a: 'dans le jardin', de: 'du jardin' }, ['jardin', 'potager', 'parc'], { transport: 'pied', fun: 'sent les fleurs qui sentent bon' }),
  P('grotte', { def: 'la grotte', a: 'dans la grotte', de: 'de la grotte' }, ['grotte', 'caverne', 'grottes'], { transport: 'pied', dark: true, fun: 'découvre des cristaux qui brillent comme des étoiles' }),
  P('ile', { def: "l'île", a: "sur l'île", de: "de l'île" }, ['ile', 'iles', 'ile au tresor'], { transport: 'bateau', water: true, fun: 'trouve des coquillages tout roses' }),
  P('riviere', { def: 'la rivière', a: 'au bord de la rivière', de: 'de la rivière' }, ['riviere', 'ruisseau', 'lac', 'etang'], { transport: 'pied', water: true, fun: 'fait des ricochets, plic, ploc' }),
  P('ferme', { def: 'la ferme', a: 'à la ferme', de: 'de la ferme' }, ['ferme', 'fermes'], { transport: 'pied', fun: 'dit bonjour aux poules et aux moutons' }),
  P('chateau', { def: 'le château', a: 'au château', de: 'du château' }, ['chateau', 'chateaux'], { transport: 'pied', fun: 'danse dans la grande salle du château' }),
  P('nuages', { def: 'les nuages', a: 'dans les nuages', de: 'des nuages' }, ['nuages', 'nuage', 'ciel', 'arc en ciel'], { transport: 'montgolfiere', sky: true, fun: 'touche un nuage tout doux, comme du coton' }),
  P('banquise', { def: 'la banquise', a: 'sur la banquise', de: 'de la banquise' }, ['banquise', 'pole nord', 'neige', 'glace'], { transport: 'bateau', fun: 'glisse sur la glace, zou' }),
  P('maison', { def: 'la maison', a: 'à la maison', de: 'de la maison' }, ['maison', 'chez lui', 'chez elle', 'chez moi'], { transport: 'pied', home: true, fun: 'boit un bon chocolat chaud' }),
];

// Objets : fn = rôle dans une intrigue.
const O = (id, g, base, syn, fn, extra = {}) => ({ id, kind: 'object', g, base, syn, fn, ...extra });
export const OBJECTS = [
  O('fusee', 'f', 'fusée', ['fusee', 'fusees', 'vaisseau', 'vaisseau spatial'], 'transport'),
  O('bateau', 'm', 'bateau', ['bateau', 'bateaux', 'barque', 'navire', 'voilier'], 'transport'),
  O('montgolfiere', 'f', 'montgolfière', ['montgolfiere', 'ballon dirigeable'], 'transport'),
  O('carte', 'f', 'carte', ['carte', 'plan', 'carte au tresor'], 'way'),
  O('longuevue', 'f', 'longue-vue', ['longue vue', 'jumelles', 'telescope', 'lunette'], 'way'),
  O('lanterne', 'f', 'lanterne', ['lanterne', 'lampe', 'lampe de poche', 'lumiere', 'bougie'], 'light'),
  O('lucioles', 'f', 'lucioles', ['luciole', 'lucioles'], 'light', { plural: true }),
  O('corde', 'f', 'corde', ['corde', 'ficelle', 'liane'], 'cross'),
  O('branches', 'f', 'branches', ['branche', 'branches', 'planche', 'planches', 'pont'], 'cross', { plural: true }),
  O('bouee', 'f', 'bouée', ['bouee', 'brassards', 'brassard', 'gilet'], 'float'),
  O('parapluie', 'm', 'parapluie', ['parapluie', 'parapluies'], 'rain', { v: true }),
  O('cle', 'f', 'clé', ['cle', 'cles', 'clef'], 'open'),
  O('panier', 'm', 'panier', ['panier', 'paniers', 'sac', 'sac a dos'], 'carry'),
  O('pelle', 'f', 'pelle', ['pelle', 'seau'], 'dig'),
  O('ballon', 'm', 'ballon', ['ballon', 'balle'], 'toy'),
  O('doudou', 'm', 'doudou', ['doudou', 'peluche'], 'toy'),
  O('chapeau', 'm', 'chapeau', ['chapeau', 'casquette', 'bonnet'], 'toy'),
  O('fleur', 'f', 'fleur', ['fleur', 'fleurs', 'bouquet'], 'gift'),
  O('gateau', 'm', 'gâteau', ['gateau', 'gateaux', 'biscuit', 'biscuits', 'tarte'], 'gift'),
  O('chanson', 'f', 'chanson', ['chanson', 'chansons', 'chanter', 'chante', 'musique douce'], 'song'),
];

// Peurs « douces » acceptées dans l'intrigue « peur ».
export const FEARS = [
  { id: 'eau', label: "l'eau", syn: ['eau', 'l eau', 'la mer', 'nager', 'vagues', 'piscine'] },
  { id: 'noir', label: 'le noir', syn: ['noir', 'le noir', 'nuit', 'la nuit', 'obscurite'] },
  { id: 'hauteur', label: 'monter tout en haut', syn: ['hauteur', 'haut', 'tomber', 'vertige', 'grimper'] },
  { id: 'orage', label: "l'orage", syn: ['orage', 'tonnerre', 'eclair', 'eclairs', 'pluie', 'vent'] },
];

// Mots hors catalogue fréquents → deux propositions voisines et compatibles.
export const NEIGHBORS = {
  dinosaure: ['dragon', 'elephant'], dinosaures: ['dragon', 'elephant'], tigre: ['lion', 'chat'], loup: ['chien', 'renard'], loups: ['chien', 'renard'],
  requin: ['dauphin', 'baleine'], requins: ['dauphin', 'baleine'], sorciere: ['fee', 'chouette'], monstre: ['dragon', 'robot'], monstres: ['dragon', 'robot'],
  fantome: ['chouette', 'fee'], fantomes: ['chouette', 'fee'], vampire: ['chouette', 'perroquet'], zombie: ['robot', 'astronaute'],
  serpent: ['tortue', 'grenouille'], araignee: ['coccinelle', 'papillon'], chevalier: ['pirate', 'princesse'], superheros: ['astronaute', 'robot'],
  pompier: ['astronaute', 'robot'], policier: ['pirate', 'robot'], voiture: ['fusee', 'bateau'], camion: ['fusee', 'bateau'], train: ['bateau', 'montgolfiere'],
  avion: ['montgolfiere', 'fusee'], helicoptere: ['montgolfiere', 'fusee'], abeille: ['coccinelle', 'papillon'], guepe: ['coccinelle', 'papillon'],
  rat: ['souris', 'ecureuil'], kangourou: ['lapin', 'koala'], zebre: ['cheval', 'girafe'], ane: ['cheval', 'lama'], chevre: ['mouton', 'lama'],
  marmotte: ['ecureuil', 'ours'], phoque: ['pingouin', 'dauphin'], pieuvre: ['poisson', 'tortue'], poulpe: ['poisson', 'tortue'], crabe: ['tortue', 'poisson'],
  hamster: ['souris', 'lapin'], tortues: ['tortue', 'grenouille'], bebe: ['poussin', 'ourson'], maman: ['ours', 'chouette'],
};

// ---------------------------------------------------------------------------
// Formes grammaticales générées à partir du catalogue (jamais à partir de la transcription).
const VOWEL_START = (w) => /^[aeiouyéèêàâîïôûh]/i.test(w);

export function forms(entry, opts = {}) {
  const base = entry.base;
  const plural = entry.plural || opts.plural;
  const elide = (entry.v || (VOWEL_START(base) && !entry.hAspire && !/^h/.test(base))) && !plural;
  const g = entry.g;
  if (plural) return { def: `les ${base}`, indef: `des ${base}`, de: `des ${base}`, a: `aux ${base}`, poss: `ses ${base}`, il: g === 'f' ? 'elles' : 'ils', base };
  const def = elide ? `l'${base}` : `${g === 'f' ? 'la' : 'le'} ${base}`;
  const indef = `${g === 'f' ? 'une' : 'un'} ${base}`;
  const de = elide ? `de l'${base}` : g === 'f' ? `de la ${base}` : `du ${base}`;
  const a = elide ? `à l'${base}` : g === 'f' ? `à la ${base}` : `au ${base}`;
  const poss = `${g === 'f' && !elide ? 'sa' : 'son'} ${base}`;
  return { def, indef, de, a, poss, il: g === 'f' ? 'elle' : 'il', base, g };
}

export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const byId = Object.fromEntries([...CHARACTERS, ...PLACES, ...OBJECTS, ...FEARS.map((f) => ({ ...f, kind: 'fear' }))].map((e) => [`${e.kind}:${e.id}`, e]));
export const character = (id) => byId[`character:${id}`];
export const place = (id) => byId[`place:${id}`];
export const object = (id) => byId[`object:${id}`];
export const fear = (id) => byId[`fear:${id}`];

// Index des synonymes : expression normalisée → entrée (les expressions longues d'abord).
function indexOf(list) {
  const out = [];
  for (const e of list) for (const s of e.syn) out.push([s, e]);
  return out.sort((a, b) => b[0].length - a[0].length);
}
export const CHARACTER_INDEX = indexOf(CHARACTERS);
export const PLACE_INDEX = indexOf(PLACES);
export const OBJECT_INDEX = indexOf(OBJECTS);
export const FEAR_INDEX = indexOf(FEARS);
