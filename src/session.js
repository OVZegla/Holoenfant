// Session de jeu : exécute les actions du dialogue (voix, gestes, scène, écoute) dans l'ordre.
// Aucune transcription n'est conservée : le texte entendu sert à une seule interprétation puis est oublié.
import * as THREE from 'three';
import { Dialogue } from './engine/dialogue.js';
import { SPOTS } from './scene/stage.js';

export class Session {
  constructor({ stage, voice, audio, asr, settings, diag, onEnd, onHeard }) {
    Object.assign(this, { stage, voice, audio, asr, settings, diag, onEnd, onHeard });
    this.nino = stage.nino; this.stopped = false;
    stage.onChime = (i) => audio.sfx('chime', i);
    stage.onCoin = (over) => audio.sfx(over ? 'bonk' : 'coin');
    stage.onUnlock = () => audio.sfx('unlock');
  }

  async start() {
    this.dialogue = new Dialogue({ onLog: (l) => this.diag.set('intent', `attendu « ${l.expect} » → compris « ${l.intent}${l.category ? ' / ' + l.category : ''} »`, l.intent === 'unknown' || l.intent === 'noise' ? 'warn' : 'ok') });
    try { await this.run(this.dialogue.handle({ type: 'start' })); }
    catch (err) {
      console.error(err); this.diag.set('session', `erreur de session : ${err.message}`, 'bad');
      // panne : réplique préparée, puis fin propre
      try { await this.voice.say("Oups, mes oreilles sont fatiguées. Un grand peut m'aider à redémarrer."); } catch { /* rien */ }
      this.stop('error');
    }
  }

  async run(actions) {
    while (actions && actions.length && !this.stopped) {
      let next = null;
      for (let i = 0; i < actions.length && !this.stopped; i++) {
        const a = actions[i];
        if (a.type === 'say') {
          const upcoming = actions.slice(i + 1).filter((x) => x.type === 'say').map((x) => x.text);
          if (!['tell', 'listen'].includes(this.mode)) { this.nino.gesture('quiet'); }
          await this.voice.say(a.text, upcoming);
          await sleep(120);
        } else if (a.type === 'anim') await this.anim(a);
        else if (a.type === 'scene') await this.scene(a);
        else if (a.type === 'costume') await this.costume(a.costume);
        else if (a.type === 'sfx') this.audio.sfx(a.name);
        else if (a.type === 'listen') { next = await this.listen(a); break; }
        else if (a.type === 'end') { await sleep(300); this.stop(a.reason); return; }
      }
      actions = next;
    }
  }

  target(name) {
    if (name === 'chest') return this.stage.chest.position.clone().setY(0.5);
    if (name === 'grotte') return new THREE.Vector3(2.6, 0.6, -3.0);
    if (name === 'plage') return SPOTS.plage.clone().setY(0.4).add(new THREE.Vector3(-0.8, 0, -0.6));
    return SPOTS[name] || new THREE.Vector3(0, 1, 5);
  }

  async anim(a) {
    const n = this.nino;
    switch (a.name) {
      case 'wave': n.gesture('wave'); this.audio.sfx('magic'); break;
      case 'point': n.gesture('point', { at: this.target(a.target), hold: 1600 }); await sleep(250); break;
      case 'listen': n.gesture('listen'); this.mode = 'listen'; break;
      case 'tell': n.gesture('tell'); this.mode = 'tell'; break;
      case 'nod': n.gesture('nod'); break;
      case 'cheer': n.gesture('cheer'); break;
      case 'calm': case 'sit': await n.gesture('calm'); break;
      case 'stand': await n.gesture('stand'); break;
      case 'turn': { // demi-tour : Nino se retourne vers le lieu choisi (on voit son dos et sa cape), puis repart
        const t = this.target(a.target); const o = n.object.position;
        n.turnTo(Math.atan2(t.x - o.x, t.z - o.z)); this.audio.sfx('whoosh'); await sleep(900); break;
      }
      case 'walk': break; // la marche est jouée par l'action de scène « route »
      default: break;
    }
  }

  async scene(a) {
    const p = this.stage.do(a.name, a);
    // les mises en scène longues sont attendues (marche, apparition du coffre, pièces, ouverture)
    if (['route', 'showChest', 'fillCoins', 'tryCoins', 'openChest', 'blinkEmpty', 'reset', 'slots', 'companion', 'storyCharacter'].includes(a.name)) await p;
  }

  async costume(c) {
    this.audio.sfx('magic');
    const anim = this.nino.gesture('costume');
    await sleep(450);
    this.stage.sparkles.burst(this.nino.object.position.clone().setY(2.0), 60, c === 'pirate' ? 0xffd27a : 0x9bffb0, 0.8);
    this.nino.setCostume(c);
    await anim;
  }

  async listen(spec) {
    if (this.stopped) return null;
    await sleep(150);
    await this.audio.earcon(); // signal « à toi de parler », puis le micro s'ouvre (Nino ne s'entend pas)
    this.stage.listenGlow?.(true);
    let res;
    try {
      res = await this.audio.listen({ timeoutMs: spec.timeoutMs, onSpeechStart: () => this.nino.gesture('nod') });
    } catch (err) {
      this.diag.set('mic', `micro indisponible : ${err.message}`, 'bad');
      return this.dialogue.handle({ type: 'asr_error' });
    } finally { this.stage.listenGlow?.(false); }
    if (this.stopped || res.type === 'aborted') return null;
    if (res.type === 'silence') { this.diag.set('turn', 'silence', 'warn'); return this.dialogue.handle({ type: 'silence' }); }
    this.nino.gesture('think'); this.mode = 'think';
    const t0 = performance.now();
    let text = '';
    const speechS = (res.audio16k.length / 16000).toFixed(1);
    try {
      const r = await this.asr.transcribe(res.audio16k, spec.prompt);
      text = r.text;
      this.diag.set('turn', `parole ${speechS} s → transcription ${r.ms} ms (fin de parole → interprétation : ${Math.round(performance.now() - t0)} ms)`, 'ok');
    } catch (err) {
      this.diag.set('turn', `transcription impossible : ${err.message}`, 'bad');
      return this.dialogue.handle({ type: 'heard', text: '' }); // traité comme « pas compris » → reformulation préparée
    }
    this.onHeard?.(text);
    const out = this.dialogue.handle({ type: 'heard', text });
    text = null; // rien n'est conservé
    this.nino.gesture('quiet'); this.mode = null;
    return out;
  }

  stop(reason = 'stop') {
    if (this.stopped) return;
    this.stopped = true;
    this.audio.abortListen();
    this.audio.closeMic();
    this.voice.stop();
    this.diag.set('session', `session terminée (${reason}) : micro fermé, lecture arrêtée`, 'ok');
    this.onEnd?.(reason);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
