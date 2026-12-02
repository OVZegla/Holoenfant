// Gestionnaire de dialogue : logique pure (testable sous Node), sans audio ni rendu.
// Entrées : événements { type: 'start' | 'heard' | 'silence' | 'asr_error' }.
// Sorties : liste d'actions pour la scène — say / anim / scene / sfx / costume / listen / end.
// Chaque phrase prononcée provient de lines.js, story.js ou des briques ci-dessous (jamais du texte de l'enfant).
import { parse } from './nlu.js';
import { fixed } from './lines.js';
import { Story, chooseStory } from './story.js';
import { character, forms, cap } from './lexicon.js';
import { asrPrompt } from './asr-prompts.js';
import { makeRng } from './rng.js';
import { normalize, contract } from './text.js';
import { outputIsSafe } from './safety.js';

const NUM_F = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
const MODEL_ANIMALS = ['renard', 'chien', 'cheval', 'lama', 'biche'];

export class Dialogue {
  constructor({ seed, onLog } = {}) {
    this.rng = makeRng(seed ?? (Date.now() >>> 0));
    this.state = 'idle';
    this.costume = 'explorateur';
    this.storyMemory = [];
    this.lastTurn = [];
    this.onLog = onLog || (() => {});
    this.trace = []; // pour les tests : tout ce qui a été dit
  }

  // ---------- utilitaires d'émission ----------
  _say(out, text, extra = {}) {
    const line = typeof text === 'string' ? { text: contract(text) } : { ...text, text: contract(text.text) };
    if (!outputIsSafe(normalize(line.text))) throw new Error(`Réplique refusée par le garde-fou : ${line.id || line.text}`);
    out.push({ type: 'say', ...line, ...extra });
    this.trace.push(line.text);
  }
  _sayAll(out, lines) { for (const l of lines) this._say(out, l); }
  _listen(out, expect, { options = [], prompt, question = [], timeoutMs = 9000, extraVocab = [] } = {}) {
    const prev = this.listenSpec;
    this.listenSpec = { expect, options, question, misses: 0, silences: 0, choiceOptions: prev && prev.expect === expect ? prev.choiceOptions : undefined };
    out.push({ type: 'anim', name: 'listen' });
    out.push({ type: 'listen', expect, options, prompt: prompt ?? asrPrompt(expect, extraVocab), timeoutMs });
    return out;
  }
  _turn(out) { // mémorise ce qui a été dit depuis la dernière écoute (pour « répète »)
    this.lastTurn = out.filter((a) => a.type === 'say').map((a) => ({ text: a.text, id: a.id, rec: a.rec }));
    return out;
  }
  _ask(out, questionLines, expect, opts = {}) {
    for (const q of questionLines) this._say(out, q);
    return this._turn(this._listen(out, expect, { ...opts, question: questionLines }));
  }
  _options(out, a, b) { this._say(out, `Tu peux dire : ${a}. Ou tu peux dire : ${b}.`); }

  // ---------- point d'entrée ----------
  handle(ev) {
    const out = [];
    if (ev.type === 'start') return this._start(out);
    if (this.state === 'ended') return [{ type: 'end' }];
    if (ev.type === 'silence') return this._silence(out);
    if (ev.type === 'asr_error') { this._say(out, fixed('service_down')); out.push({ type: 'end', reason: 'asr' }); this.state = 'ended'; return out; }
    if (ev.type === 'heard') return this._heard(out, ev.text);
    return out;
  }

  _start(out) {
    this.state = 'menu';
    out.push({ type: 'anim', name: 'wave' });
    this._say(out, fixed('hello'));
    return this._ask(out, [fixed('menu')], 'menu', { options: ['le coffre', 'une histoire'] });
  }

  // ---------- silences et incompréhensions ----------
  _silence(out) {
    const ls = this.listenSpec || {};
    ls.silences = (ls.silences || 0) + 1;
    if (this.state === 'paused') {
      if (ls.silences >= 3) return this._end(out, 'nap');
      return this._listen(out, 'resume', { timeoutMs: 20000 });
    }
    if (ls.silences === 1) {
      this._say(out, fixed('silence_help'));
      if (ls.options?.length === 2) this._options(out, ls.options[0], ls.options[1]);
      const spec = { ...ls };
      this._listen(out, ls.expect, { options: ls.options, question: ls.question });
      this.listenSpec.silences = spec.silences; this.listenSpec.misses = spec.misses;
      return out;
    }
    // 2e silence : on termine le tour avec un choix par défaut
    return this._defaultAction(out, true);
  }

  _notUnderstood(out) {
    const ls = this.listenSpec || {};
    ls.misses = (ls.misses || 0) + 1;
    if (ls.misses >= 3) return this._defaultAction(out, false);
    this._say(out, fixed('not_understood'));
    if (ls.options?.length === 2) this._options(out, ls.options[0], ls.options[1]);
    else for (const q of ls.question || []) this._say(out, q);
    const keep = { misses: ls.misses, silences: ls.silences };
    this._listen(out, ls.expect, { options: ls.options, question: ls.question });
    Object.assign(this.listenSpec, keep);
    return out;
  }

  _reask(out) { // re-pose la question en cours (après un recadrage, un costume…)
    const ls = this.listenSpec || {};
    for (const q of ls.question || []) this._say(out, q);
    const keep = { misses: ls.misses, silences: ls.silences };
    this._listen(out, ls.expect, { options: ls.options, question: ls.question });
    Object.assign(this.listenSpec, keep);
    return this._turn(out);
  }

  _defaultAction(out, fromSilence) {
    const e = this.listenSpec?.expect;
    if (e === 'menu' || e === 'yesno') return this._end(out, 'nap');
    this._say(out, fixed('silence_end'));
    switch (e) {
      case 'companion': return this._chestCompanion(out, 'renard');
      case 'route': return this._chestRoute(out, 'plage');
      case 'number': return this._chestSolveTogether(out);
      case 'story': return this._storyBegin(out, { hero: 'renard', place: 'lune', goal: 'voyage', objects: [] });
      case 'story_pick': return this._storyBegin(out, this.storyPick[0]);
      case 'choice': return this._storyMiddle(out, 0);
      case 'detail': return this._storyEnd(out);
      case 'resume': return this._end(out, 'nap');
      default: return this._end(out, 'nap');
    }
  }

  _end(out, reason) {
    this._say(out, fixed(reason === 'nap' ? 'nap' : 'bye'));
    out.push({ type: 'anim', name: reason === 'nap' ? 'sit' : 'wave' });
    out.push({ type: 'end', reason });
    this.state = 'ended';
    return this._turn(out);
  }

  // ---------- réception d'une phrase ----------
  _heard(out, raw) {
    const ls = this.listenSpec || { expect: 'menu' };
    const p = parse(raw, { expect: ls.expect === 'story_pick' ? 'choice' : ls.expect, options: ls.choiceOptions });
    this.onLog({ expect: ls.expect, intent: p.intent, category: p.category });

    // 1. Sécurité (prioritaire sur tout)
    if (p.intent === 'safety') return this._safety(out, p);
    // 2. Pause après détresse : seule la reprise est attendue
    if (this.state === 'paused') {
      if (['yes', 'next', 'restart', 'activity'].includes(p.intent) || /\b(continue|joue|jouer|ca va|c est bon)\b/.test(p.n || '')) {
        this.state = this.pausedFrom.state; this.listenSpec = this.pausedFrom.listenSpec;
        this._say(out, fixed('resume'));
        out.push({ type: 'anim', name: 'stand' });
        return this._reask(out);
      }
      if (p.intent === 'stop') return this._end(out, 'bye');
      return this._listen(out, 'resume', { timeoutMs: 20000 });
    }
    if (p.intent === 'noise') return this._notUnderstood(out);
    // 3. Commandes globales
    if (p.intent === 'stop') return this._end(out, 'bye');
    if (p.intent === 'repeat') {
      this._say(out, fixed('repeat_intro'));
      for (const l of this.lastTurn) this._say(out, l);
      const keep = { ...this.listenSpec };
      this._listen(out, ls.expect, { options: ls.options, question: ls.question });
      Object.assign(this.listenSpec, { misses: keep.misses, silences: keep.silences, choiceOptions: keep.choiceOptions });
      return out;
    }
    if (p.intent === 'costume') {
      if (p.costume === this.costume) this._say(out, fixed('costume_same'));
      else { this.costume = p.costume; out.push({ type: 'costume', costume: p.costume }); this._say(out, fixed(`costume_${p.costume}`)); }
      const keep = this.listenSpec.choiceOptions;
      this._reask(out); this.listenSpec.choiceOptions = keep;
      return out;
    }
    if (p.intent === 'restart') {
      const act = this.state.startsWith('chest') ? 'chest' : this.state.startsWith('story') ? 'story' : this.lastActivity;
      if (act === 'story') { this._say(out, fixed('story_restart')); return this._storyAsk(out); }
      return this._chestStart(out, true);
    }
    // 4. Selon l'état
    switch (this.state) {
      case 'menu': return this._menu(out, p);
      case 'chest_companion': return this._chestCompanionHeard(out, p);
      case 'chest_route': return p.intent === 'route' ? this._chestRoute(out, p.route) : this._notUnderstood(out);
      case 'chest_riddle': return this._chestAnswer(out, p);
      case 'story_ask': return this._storyRequestHeard(out, p);
      case 'story_pick': return this._storyPickHeard(out, p);
      case 'story_choice': return this._storyChoiceHeard(out, p);
      case 'story_detail': return this._storyDetailHeard(out, p);
      default: return this._notUnderstood(out);
    }
  }

  _safety(out, p) {
    const c = p.category;
    if (c === 'distress') {
      this.pausedFrom = { state: this.state, listenSpec: this.listenSpec };
      this.state = 'paused';
      out.push({ type: 'anim', name: 'calm' });
      out.push({ type: 'scene', name: 'pause' });
      this._say(out, fixed(p.soft ? 'support_soft' : 'support'));
      this._say(out, fixed('support_wait'));
      return this._turn(this._listen(out, 'resume', { timeoutMs: 20000 }));
    }
    if (c === 'faq') { this._say(out, fixed(`faq_${p.faq}`)); return this._reask(out); }
    if (c === 'unsafe') {
      if (this.state === 'story_ask' || this.state === 'menu') {
        this._say(out, fixed('unsafe'));
        this.storyPick = [{ hero: this.rng.pick(['lapin', 'renard', 'ours', 'chat']), goal: 'amitie', objects: [] }, { hero: 'astronaute', place: 'lune', goal: 'voyage', objects: [] }];
        this.state = 'story_pick';
        this._turn(this._listen(out, 'story_pick', { options: ['un animal', "l'espace"], question: [fixed('unsafe').text], extraVocab: ['un animal', "l'espace"] }));
        this.listenSpec.choiceOptions = [{ syn: ['animal', 'animaux', 'un animal'] }, { syn: ['espace', 'l espace', 'fusee', 'lune', 'etoiles', 'voyage'] }];
        return out;
      }
      this._say(out, fixed('unsafe_short'));
      return this._reask(out);
    }
    this._say(out, fixed(c)); // secret, personal, offscope, purchase, medical
    return this._reask(out);
  }

  // ---------- menu ----------
  _menu(out, p) {
    if (p.intent === 'activity' && p.activity === 'chest') return this._chestStart(out);
    if (p.intent === 'activity' && p.activity === 'story') return this._storyAsk(out);
    if (p.intent === 'story_request') return this._storyRequestHeard(out, p);
    if (p.intent === 'yes') return this._chestStart(out);
    if (p.intent === 'out_of_catalog') return this._storyRequestHeard(out, p);
    return this._notUnderstood(out);
  }

  // ================== LE COFFRE DES MARÉES ==================
  _chestStart(out, restart = false) {
    this.state = 'chest_companion';
    this.lastActivity = 'chest';
    this.chest = { hintLevel: 0, errors: 0, companion: null, route: null, easy: false, solved: false };
    out.push({ type: 'scene', name: 'reset' });
    if (restart) this._say(out, "C'est reparti pour une nouvelle aventure !");
    this._say(out, 'Ce soir, la mer a laissé un coffre dans la crique. Il faut le trouver et l\'ouvrir !');
    const [a, b] = this.rng.shuffle(MODEL_ANIMALS).slice(0, 2);
    return this._ask(out, ['Qui vient avec nous ? Tu peux choisir un animal.'], 'companion', { options: [forms(character(a)).indef, forms(character(b)).indef] });
  }

  _chestCompanionHeard(out, p) {
    const id = p.intent === 'companion' ? p.character : p.characters?.[0]?.id;
    if (!id) {
      if (p.unknownNeighbors) {
        const [a, b] = p.unknownNeighbors;
        this._say(out, "Je ne connais pas encore cet animal.");
        this._options(out, forms(character(a)).indef, forms(character(b)).indef);
        return this._turn(this._listen(out, 'companion', { options: [forms(character(a)).indef, forms(character(b)).indef], question: ['Qui vient avec nous ?'] }));
      }
      return this._notUnderstood(out);
    }
    return this._chestCompanion(out, id);
  }

  _chestCompanion(out, id) {
    const c = character(id); const f = forms(c);
    this.chest.companion = id;
    const model = c.model && MODEL_ANIMALS.includes(c.model) ? c.model : null;
    out.push({ type: 'scene', name: 'companion', id, model });
    out.push({ type: 'anim', name: 'cheer' });
    this._say(out, `Super ! ${cap(f.indef)} vient avec nous.`);
    if (!model) this._say(out, c.tags.includes('water') ? `${cap(f.il)} va nager tout près, dans l'eau.` : `${cap(f.il)} est tout petit, caché derrière les rochers. Tu l'entends ?`.replace('tout petit, caché', c.g === 'f' ? 'toute petite, cachée' : 'tout petit, caché'));
    this.state = 'chest_route';
    out.push({ type: 'anim', name: 'point', target: 'plage' });
    this._say(out, 'Le coffre est peut-être sur la plage.');
    out.push({ type: 'anim', name: 'point', target: 'grotte' });
    this._say(out, 'Ou bien dans la grotte.');
    return this._ask(out, ['On va où : la plage, ou la grotte ?'], 'route', { options: ['la plage', 'la grotte'] });
  }

  _chestRoute(out, route) {
    const c = forms(character(this.chest.companion || 'renard'));
    this.chest.route = route;
    this.state = 'chest_riddle';
    out.push({ type: 'anim', name: 'turn', target: route });
    out.push({ type: 'scene', name: 'route', route });
    this._say(out, route === 'plage' ? 'En route pour la plage !' : 'En route pour la grotte ! Il fait un peu sombre, mais les cristaux brillent.');
    out.push({ type: 'anim', name: 'walk', target: route });
    this._say(out, `${cap(c.def)} court devant nous.`);
    out.push({ type: 'scene', name: 'showChest', route });
    out.push({ type: 'anim', name: 'point', target: 'chest' });
    this._say(out, 'Regarde ! Le coffre est là.');
    return this._chestSetup(out);
  }

  _chestSetup(out) {
    const easy = this.chest.easy;
    let total, missing;
    do {
      total = easy ? this.rng.int(3, 4) : this.rng.int(5, 7);
      missing = easy ? this.rng.int(1, 2) : this.rng.int(1, 3);
    } while (this.chest.last && this.chest.last.total === total && this.chest.last.missing === missing);
    this.chest.total = total; this.chest.missing = missing; this.chest.last = { total, missing };
    this.chest.hintLevel = 0; this.chest.errors = 0;
    out.push({ type: 'scene', name: 'slots', total, present: total - missing });
    this._say(out, 'Pour ouvrir le coffre, il faut une pièce dans chaque trou.');
    out.push({ type: 'scene', name: 'highlightSlots' });
    return this._ask(out, ['Regarde bien les trous vides. Combien de pièces il manque ?'], 'number', { options: this._numberOptions() });
  }

  _numberOptions() {
    const m = this.chest.missing; const other = m === 1 ? 2 : this.rng.pick([m - 1, m + 1]);
    const opts = [`il en manque ${NUM_F[m]}`, `il en manque ${NUM_F[other]}`];
    return this.rng.next() < 0.5 ? opts : opts.reverse();
  }

  _chestAnswer(out, p) {
    const ch = this.chest;
    if (p.intent === 'easier') {
      ch.easy = true;
      out.push({ type: 'scene', name: 'clearSlots' });
      this._say(out, "D'accord, on fait plus facile.");
      return this._chestSetup(out);
    }
    if (p.intent === 'hint') return this._chestHint(out);
    if (p.intent !== 'number') return this._notUnderstood(out);
    const n = p.value;
    if (n === ch.missing) {
      out.push({ type: 'scene', name: 'fillCoins', count: n });
      out.push({ type: 'anim', name: 'nod' });
      this._say(out, `Oui ! Il en manquait ${NUM_F[n]}. Bravo !`);
      return this._chestOpen(out);
    }
    ch.errors++;
    out.push({ type: 'scene', name: 'tryCoins', count: Math.min(n, ch.total + 2) });
    if (n < ch.missing) this._say(out, n === 0 ? 'Sans pièce, les trous restent vides.' : `On essaie avec ${NUM_F[n]}. Regarde : il reste encore des trous vides !`);
    else this._say(out, `Oh ! Avec ${NUM_F[n]}, il y a trop de pièces. Elles ne rentrent pas toutes.`);
    if (ch.errors >= 3) return this._chestSolveTogether(out);
    return this._chestHint(out, true);
  }

  _chestHint(out, afterError = false) {
    const ch = this.chest; ch.hintLevel++;
    if (ch.hintLevel === 1) {
      out.push({ type: 'scene', name: 'blinkEmpty', counted: false });
      this._say(out, afterError ? 'Petit indice : regarde les trous qui clignotent. Ce sont les trous vides.' : 'Un indice : regarde les trous qui clignotent. Ce sont les trous vides.');
    } else {
      out.push({ type: 'scene', name: 'blinkEmpty', counted: true });
      const words = Array.from({ length: ch.missing }, (_, i) => NUM_F[i + 1]).join(', ');
      this._say(out, `On compte les trous vides ensemble : ${words}.`);
    }
    return this._ask(out, ['Alors, combien de pièces il manque ?'], 'number', { options: this._numberOptions() });
  }

  _chestSolveTogether(out) {
    const n = this.chest.missing;
    out.push({ type: 'scene', name: 'blinkEmpty', counted: true });
    this._say(out, `On compte ensemble : ${Array.from({ length: n }, (_, i) => NUM_F[i + 1]).join(', ')}. Il en manquait ${NUM_F[n]} !`);
    out.push({ type: 'scene', name: 'fillCoins', count: n });
    return this._chestOpen(out);
  }

  _chestOpen(out) {
    const c = forms(character(this.chest.companion || 'renard'));
    this.chest.solved = true;
    out.push({ type: 'sfx', name: 'unlock' });
    out.push({ type: 'scene', name: 'openChest', route: this.chest.route });
    out.push({ type: 'anim', name: 'cheer' });
    this._say(out, 'Clic ! Le coffre s\'ouvre !');
    this._say(out, this.chest.route === 'grotte' ? 'Dedans, il y a des cristaux qui brillent, et la carte d\'une île lointaine.' : 'Dedans, il y a des coquillages qui brillent, et une étoile de mer dorée.');
    this._say(out, `Grâce à toi et ${c.a}, on a ouvert le coffre des marées !`);
    this._say(out, `${cap(c.def)} saute de joie. Fin de l'aventure !`);
    this.state = 'menu';
    return this._ask(out, [fixed('menu_again')], 'menu', { options: ['on recommence', 'une histoire'] });
  }

  // ================== RACONTE-MOI UNE HISTOIRE ==================
  _storyAsk(out) {
    this.state = 'story_ask';
    this.lastActivity = 'story';
    out.push({ type: 'scene', name: 'storyMode' });
    return this._ask(out, [fixed('story_ask')], 'story', { options: ['un renard qui va sur la Lune', 'deux lapins qui deviennent amis'] });
  }

  _storyRequestHeard(out, p) {
    if (p.intent === 'yes' || p.intent === 'next') return this._storyBegin(out, { hero: 'renard', place: 'lune', goal: 'voyage', objects: [] });
    const req = p.request || (p.characters?.length || p.places?.length ? { hero: p.characters[0]?.id, place: p.places[0], objects: p.objects, goal: null } : null);
    if (req && (req.hero || req.place || req.goal)) return this._storyBegin(out, req);
    // Hors catalogue : deux possibilités voisines et compatibles
    const neighbors = p.unknownNeighbors || req?.neighbors;
    if (neighbors) {
      const [a, b] = neighbors.map((id) => character(id) || null);
      if (a && b) {
        this._say(out, fixed('story_unknown'));
        this.storyPick = [{ hero: a.id, objects: [] }, { hero: b.id, objects: [] }];
        const la = forms(a).indef, lb = forms(b).indef;
        this.state = 'story_pick';
        this._ask(out, [`Mais je connais l'histoire ${a.g === 'f' ? "d'une" : "d'un"} ${a.base}, ou celle ${b.g === 'f' ? "d'une" : "d'un"} ${b.base}. Tu préfères laquelle ?`], 'story_pick', { options: [la, lb], extraVocab: [la, lb] });
        this.listenSpec.choiceOptions = [{ syn: a.syn }, { syn: b.syn }];
        return out;
      }
    }
    if (p.intent === 'story_request' || p.intent === 'activity') {
      // Demande d'histoire sans élément reconnu : histoire relue proche
      this.storyPick = [{ hero: 'renard', place: 'lune', goal: 'voyage', objects: [] }, { hero: 'lapin', heroCount: 2, goal: 'amitie', objects: [] }];
      this.state = 'story_pick';
      this._ask(out, ['Je connais une histoire de renard sur la Lune, et une histoire de deux lapins. Tu préfères laquelle ?'], 'story_pick', { options: ['le renard', 'les lapins'], extraVocab: ['le renard', 'les lapins'] });
      this.listenSpec.choiceOptions = [{ syn: ['renard', 'lune', 'le renard'] }, { syn: ['lapin', 'lapins', 'les lapins'] }];
      return out;
    }
    return this._notUnderstood(out);
  }

  _storyPickHeard(out, p) {
    if (p.intent === 'choice') return this._storyBegin(out, this.storyPick[p.choice]);
    if (p.intent === 'story_request') return this._storyRequestHeard(out, p);
    if (p.characters?.length) return this._storyBegin(out, { hero: p.characters[0].id, objects: p.objects || [] });
    return this._notUnderstood(out);
  }

  _storyBegin(out, req) {
    const spec = chooseStory({ objects: [], ...req }, this.rng, this.storyMemory);
    if (!spec) return this._notUnderstood(out);
    this.story = new Story(spec, this.rng);
    this.storyMemory = [...this.storyMemory.slice(-4), { plot: spec.plot, hero: spec.heroId }];
    this.state = 'story_choice';
    out.push({ type: 'scene', name: 'storyCharacter', id: spec.heroId, model: character(spec.heroId)?.model || null });
    out.push({ type: 'anim', name: 'tell' });
    this._say(out, fixed('story_start'));
    this._sayAll(out, this.story.intro());
    const opts = this.story.options;
    this._ask(out, [this.story.question()], 'choice', { options: opts.map((o) => o.label), extraVocab: opts.map((o) => o.label) });
    this.listenSpec.choiceOptions = opts;
    return out;
  }

  _storyChoiceHeard(out, p) {
    const st = this.story;
    if (p.intent === 'choice') return this._storyMiddle(out, p.choice);
    if (p.intent === 'detail' || p.intent === 'story_request' || p.intent === 'companion') {
      const { lines, answeredChoice } = st.addDetails(p);
      this._sayAll(out, lines);
      if (answeredChoice !== null && answeredChoice !== undefined) return this._storyMiddle(out, answeredChoice);
      const opts = st.options;
      this._ask(out, [`Alors : ${opts[0].label}, ou ${opts[1].label} ?`], 'choice', { options: opts.map((o) => o.label), extraVocab: opts.map((o) => o.label) });
      this.listenSpec.choiceOptions = opts;
      return out;
    }
    if (p.intent === 'next') return this._storyMiddle(out, 0);
    const r = this._notUnderstood(out);
    if (this.listenSpec) this.listenSpec.choiceOptions = st.options;
    return r;
  }

  _storyMiddle(out, idx) {
    this.state = 'story_detail';
    out.push({ type: 'anim', name: 'tell' });
    this._sayAll(out, this.story.middle(idx));
    return this._ask(out, [this.story.detailQuestion()], 'detail', { options: ['un chat', 'la suite'] });
  }

  _storyDetailHeard(out, p) {
    if (p.intent === 'next' || p.intent === 'no' || p.intent === 'yes' && !p.characters?.length) return this._storyEnd(out);
    if (['detail', 'story_request', 'companion', 'choice'].includes(p.intent) || p.characters?.length) {
      const { lines } = this.story.addDetails(p);
      this._sayAll(out, lines);
      for (const c of p.characters || []) {
        const ch = character(c.id);
        if (ch?.model) out.push({ type: 'scene', name: 'companion', id: c.id, model: ch.model });
      }
      return this._storyEnd(out);
    }
    return this._notUnderstood(out);
  }

  _storyEnd(out) {
    out.push({ type: 'anim', name: 'tell' });
    this._sayAll(out, this.story.ending());
    out.push({ type: 'anim', name: 'cheer' });
    this.lastStorySummary = this.story.summary;
    this.state = 'menu';
    return this._ask(out, [fixed('story_after')], 'menu', { options: ['une histoire', 'le coffre'] });
  }
}
