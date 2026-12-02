// Nino : héros KayKit « Rogue » (CC0) avec animations du pack, gestes procéduraux (salut, pointer, regard),
// bouche animée par la voix et deux costumes (explorateur = capuche KayKit, pirate = tricorne Quaternius).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const _v1 = V(), _v2 = V(), _v3 = V(), _q1 = Q(), _q2 = Q(), _q3 = Q();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// Oriente un os pour que son segment (os → enfant) pointe vers une direction monde, avec un poids de mélange.
function aimBone(bone, child, dirWorld, weight) {
  if (weight <= 0.001) return;
  bone.updateWorldMatrix(true, false); child.updateWorldMatrix(false, false);
  const p = bone.getWorldPosition(_v1), c = child.getWorldPosition(_v2);
  const cur = _v2.sub(p).normalize();
  const rot = _q1.setFromUnitVectors(cur, _v3.copy(dirWorld).normalize());
  const world = bone.getWorldQuaternion(_q2);
  const target = rot.multiply(world); // nouvelle orientation monde
  const parentW = bone.parent.getWorldQuaternion(_q3).invert();
  const local = parentW.multiply(target);
  bone.quaternion.slerp(local, weight);
  bone.updateMatrixWorld(true);
}

export class Nino {
  constructor() {
    this.object = new THREE.Group(); // ancrage au sol (position, orientation)
    this.object.name = 'NinoAnchor';
    this.mixer = null; this.actions = {}; this.current = null;
    this.mouthOpen = 0; this.voiceLevel = 0;
    this.layers = { wave: 0, point: 0, listen: 0, think: 0, tell: 0, look: 1, nod: 0 };
    this.targets = { wave: 0, point: 0, listen: 0, think: 0, tell: 0, look: 1, nod: 0 };
    this.lookTarget = new THREE.Vector3(0, 1.4, 6);
    this.pointTarget = new THREE.Vector3();
    this.time = 0; this.busy = null; this.costume = 'explorateur';
    this.walk = null; this.yaw = 0; this.yawTarget = 0;
  }

  async load(base, onProgress) {
    const loader = new GLTFLoader();
    const url = (f) => new URL(`assets/models/${f}`, base).href;
    const [g, hood, hat] = await Promise.all([
      loader.loadAsync(url('nino.glb'), onProgress), loader.loadAsync(url('nino_hood.glb')), loader.loadAsync(url('pirate_hat.glb')),
    ]);
    this.gltf = g;
    const model = g.scene;
    this.model = model;
    this.object.add(model);
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
        const m = o.material; m.roughness = 0.62; m.metalness = 0;
        m.envMapIntensity = 0.6;
      }
    });
    // GLTFLoader retire les caractères réservés des noms (« upperarm.r » → « upperarmr »)
    const bone = (n) => model.getObjectByName(n) || model.getObjectByName(n.replace(/[.\[\]:/]/g, ''));
    this.b = {
      root: bone('root'), hips: bone('hips'), spine: bone('spine'), chest: bone('chest'), head: bone('head'),
      uaR: bone('upperarm.r'), laR: bone('lowerarm.r'), wrR: bone('wrist.r'), haR: bone('hand.r'),
      uaL: bone('upperarm.l'), laL: bone('lowerarm.l'), wrL: bone('wrist.l'), haL: bone('hand.l'),
    };
    // Os modifiés par les gestes procéduraux : on mémorise leur pose de repos pour la rétablir
    // à chaque image (sinon les rotations s'accumulent sur les os non animés par le clip).
    this.procBones = ['head', 'chest', 'uaR', 'laR', 'wrR', 'uaL', 'laL', 'wrL'].map((k) => this.b[k]).filter(Boolean);
    this.restQ = this.procBones.map((b) => b.quaternion.clone());
    this.headMesh = model.getObjectByName('Rogue_Head');
    this.cape = model.getObjectByName('Rogue_Cape');
    // Repère du visage : direction « avant » de la tête, mesurée dans la pose de repos.
    model.updateMatrixWorld(true);
    this.headFwdLocal = new THREE.Vector3(0, 0, 1).applyQuaternion(this.b.head.getWorldQuaternion(Q()).invert());
    this.headUpLocal = new THREE.Vector3(0, 1, 0).applyQuaternion(this.b.head.getWorldQuaternion(Q()).invert());

    // --- Tête à capuche (costume explorateur), liée au même squelette ---
    const hoodMesh = hood.scene.getObjectByProperty('type', 'SkinnedMesh');
    const skel = this.headMesh.skeleton;
    const bones = hoodMesh.skeleton.bones.map((b) => skel.bones.find((x) => x.name === b.name));
    hoodMesh.bind(new THREE.Skeleton(bones, hoodMesh.skeleton.boneInverses), hoodMesh.bindMatrix);
    hoodMesh.material = this.headMesh.material;
    hoodMesh.castShadow = true; hoodMesh.frustumCulled = false;
    this.headMesh.parent.add(hoodMesh);
    this.hoodMesh = hoodMesh;

    // --- Tricorne (costume pirate), attaché à l'os de la tête ---
    const hatMesh = hat.scene.getObjectByName('PirateHat') || hat.scene.children[0];
    hatMesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 });
    hatMesh.castShadow = true;
    this.hat = new THREE.Group(); this.hat.add(hatMesh);
    this._fitHat(hatMesh);
    this.b.head.add(this.hat);

    // --- Bouche animée (accessoire sur l'os de la tête) ---
    this._buildMouth();

    // --- Animations ---
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of g.animations) {
      const a = this.mixer.clipAction(clip);
      this.actions[clip.name] = a;
    }
    for (const n of ['Cheer', 'Interact', 'PickUp', 'Jump_Full_Short', 'Use_Item', 'Sit_Floor_Down', 'Sit_Floor_StandUp', 'Hit_B', 'Spellcast_Raise', 'Dodge_Backward']) {
      if (this.actions[n]) { this.actions[n].setLoop(THREE.LoopOnce, 1); this.actions[n].clampWhenFinished = true; }
    }
    this.mixer.addEventListener('finished', (e) => this._onFinished(e));
    this.play(this.idleName = this.actions.Idle ? 'Idle' : 'Unarmed_Idle', 0);
    this.setCostume('explorateur', true);
    return this;
  }

  _fitHat(hatMesh) {
    // Le tricorne est exprimé dans l'espace de l'os « Head » du capitaine ; on l'adapte à la grosse tête KayKit.
    hatMesh.geometry.computeBoundingBox();
    const bb = hatMesh.geometry.boundingBox; const size = bb.getSize(V()); const c = bb.getCenter(V());
    // Boîte de la tête KayKit dans l'espace de l'os « head » (pose de repos)
    const hm = this.headMesh; hm.geometry.computeBoundingBox();
    const hb = hm.geometry.boundingBox.clone().applyMatrix4(hm.matrixWorld);
    const inv = this.b.head.matrixWorld.clone().invert();
    const hbl = hb.clone().applyMatrix4(inv);
    const hsize = hbl.getSize(V()); const hc = hbl.getCenter(V());
    const s = (hsize.x * 0.86) / size.x;
    hatMesh.scale.setScalar(s);
    hatMesh.position.set(hc.x - c.x * s, hbl.max.y - (bb.min.y * s) - hsize.y * 0.3 - c.y * 0 , hc.z - c.z * s - hsize.z * 0.02);
    this._hatBase = hatMesh.position.clone();
  }

  _buildMouth() {
    // Point de la bouche peinte du modèle (espace modèle, pose de repos) → espace local de l'os « head ».
    const pModel = new THREE.Vector3(0, 1.372, 0.452);
    const world = pModel.clone().applyMatrix4(this.headMesh.matrixWorld);
    const local = this.b.head.worldToLocal(world.clone());
    const g = new THREE.Group(); g.position.copy(local);
    // orienter le plan de la bouche vers l'avant du visage
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.headFwdLocal.clone().normalize());
    const shape = new THREE.Shape();
    const w = 0.115, h = 0.07;
    shape.moveTo(-w, 0.012); shape.quadraticCurveTo(0, 0.03, w, 0.012); // lèvre du haut
    shape.quadraticCurveTo(w * 0.85, -h, 0, -h * 1.05); shape.quadraticCurveTo(-w * 0.85, -h, -w, 0.012);
    const geo = new THREE.ShapeGeometry(shape, 12);
    // épouser la courbure du visage
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, -x * x * 1.9); }
    geo.computeVertexNormals();
    this.mouthMat = new THREE.MeshStandardMaterial({ color: 0xc9776a, roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
    const inner = new THREE.Mesh(geo, this.mouthMat);
    const tongueGeo = new THREE.CircleGeometry(0.05, 16); tongueGeo.scale(1, 0.55, 1);
    const tongue = new THREE.Mesh(tongueGeo, new THREE.MeshStandardMaterial({ color: 0xe0858a, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3 }));
    tongue.position.set(0, -h * 0.72, 0.002);
    this.tongue = tongue;
    const m = new THREE.Group(); m.add(inner); m.add(tongue);
    m.position.z = 0.006;
    g.add(m);
    this.mouth = m; this.mouthGroup = g;
    this.b.head.add(g);
  }

  // ---------- costumes ----------
  setCostume(name, instant = false) {
    this.costume = name;
    const pirate = name === 'pirate';
    this.hoodMesh.visible = !pirate;
    this.headMesh.visible = pirate;
    this.hat.visible = pirate;
    if (this.cape) this.cape.visible = !pirate;
    if (!instant) this.hatPop = 1;
  }

  // ---------- animations du pack ----------
  play(name, fade = 0.3) {
    const a = this.actions[name]; if (!a) return null;
    if (this.current === a && a.isRunning()) return a;
    a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.setEffectiveTimeScale(1);
    if (this.current && fade > 0) a.crossFadeFrom(this.current, fade, true);
    a.play();
    this.current = a; this.currentName = name;
    return a;
  }
  once(name, fade = 0.2) {
    return new Promise((resolve) => {
      const a = this.play(name, fade); if (!a) return resolve();
      this._onceResolve = () => { resolve(); };
      this._onceName = name;
    });
  }
  _onFinished(e) {
    if (this.currentName === this._onceName && e.action === this.current) {
      const r = this._onceResolve; this._onceResolve = null; this._onceName = null;
      if (this.currentName === 'Sit_Floor_Down') this.play('Sit_Floor_Idle', 0.2);
      else this.play(this.sitting ? 'Sit_Floor_Idle' : this.idleName, 0.35);
      if (r) r();
    }
  }

  // ---------- gestes de haut niveau (appelés par la session) ----------
  async gesture(name, opt = {}) {
    const T = this.targets;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    switch (name) {
      case 'wave': T.wave = 1; await sleep(1800); T.wave = 0; break;
      case 'point': this.pointTarget.copy(opt.at); T.point = 1; this.lookAt(opt.at.clone().setY(Math.max(opt.at.y, 0.9))); await sleep(opt.hold ?? 1500); T.point = 0; this.lookAt(null); break;
      case 'listen': T.listen = 1; T.think = 0; T.tell = 0; this.lookAt(null); break;
      case 'stopListen': T.listen = 0; break;
      case 'think': T.think = 1; T.listen = 0; break;
      case 'tell': T.tell = 1; T.listen = 0; T.think = 0; break;
      case 'quiet': T.tell = 0; T.think = 0; break;
      case 'nod': T.nod = 1; await sleep(900); T.nod = 0; break;
      case 'cheer': T.tell = 0; T.listen = 0; await this.once('Cheer'); break;
      case 'costume': await this.once('Spellcast_Raise', 0.15); break;
      case 'calm': if (!this.sitting) { this.sitting = true; T.tell = 0; T.listen = 0; await this.once('Sit_Floor_Down', 0.3); } break;
      case 'stand': if (this.sitting) { this.sitting = false; await this.once('Sit_Floor_StandUp', 0.2); } break;
      case 'interact': await this.once('Interact', 0.2); break;
      case 'jump': await this.once('Jump_Full_Short', 0.15); break;
      default: break;
    }
  }

  lookAt(p) { this.lookOverride = p ? p.clone() : null; }

  // Marche vers un point (au sol), puis se tourne vers « faceTo » (souvent la caméra).
  walkTo(target, faceTo = null, speed = 1.15) {
    return new Promise((resolve) => {
      const from = this.object.position.clone();
      const to = new THREE.Vector3(target.x, 0, target.z);
      const dist = from.distanceTo(to);
      if (dist < 0.05) { if (faceTo) this.faceTowards(faceTo); resolve(); return; }
      this.yawTarget = Math.atan2(to.x - from.x, to.z - from.z);
      this.play(dist > 2.5 ? 'Running_A' : 'Walking_A', 0.25);
      this.walk = { from, to, t: 0, dur: dist / (dist > 2.5 ? speed * 2.1 : speed), faceTo, resolve };
    });
  }
  faceTowards(p) { const o = this.object.position; this.yawTarget = Math.atan2(p.x - o.x, p.z - o.z); }
  turnTo(yaw) { this.yawTarget = yaw; }

  setVoiceLevel(v) { this.voiceLevel = v; }

  // ---------- mise à jour par image ----------
  update(dt, camera) {
    this.time += dt;
    const L = this.layers, T = this.targets;
    for (const k of Object.keys(L)) L[k] = damp(L[k], T[k], 6, dt);
    // déplacement
    if (this.walk) {
      const w = this.walk; w.t += dt / w.dur;
      const k = Math.min(1, w.t); const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.object.position.lerpVectors(w.from, w.to, e);
      if (k >= 1) { this.walk = null; this.play(this.sitting ? 'Sit_Floor_Idle' : this.idleName, 0.3); if (w.faceTo) this.faceTowards(w.faceTo); w.resolve(); }
    }
    // orientation (demi-tour visible)
    let dy = this.yawTarget - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * (1 - Math.exp(-5 * dt));
    this.object.rotation.y = this.yaw;

    this.procBones.forEach((b, i) => b.quaternion.copy(this.restQ[i]));
    this.mixer.update(dt);
    this.model.updateMatrixWorld(true);
    this._procedural(dt, camera);
    this._mouth(dt);
    if (this.hatPop > 0) { this.hatPop = Math.max(0, this.hatPop - dt * 2.5); const s = 1 + Math.sin(this.hatPop * Math.PI) * 0.25; this.hat.scale.setScalar(s); }
  }

  _procedural(dt, camera) {
    const L = this.layers, b = this.b, t = this.time;
    const charQ = this.object.getWorldQuaternion(Q());
    const toWorld = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(charQ);
    // Salut (bras droit, côté -X du personnage)
    if (L.wave > 0.01) {
      // bras vers l'avant et sur le côté (la grosse tête cacherait un salut « au-dessus de l'épaule »)
      aimBone(b.uaR, b.laR, toWorld(-0.75, 0.15, 0.8), L.wave);
      aimBone(b.laR, b.wrR, toWorld(-0.35 + Math.sin(t * 9) * 0.45, 1, 0.55), L.wave);
    }
    // Pointer vers une cible (bras du côté de la cible)
    if (L.point > 0.01) {
      const local = this.object.worldToLocal(this.pointTarget.clone());
      const right = local.x < 0;
      const [ua, la, wr] = right ? [b.uaR, b.laR, b.wrR] : [b.uaL, b.laL, b.wrL];
      const sh = ua.getWorldPosition(V());
      const dir = this.pointTarget.clone().setY(this.pointTarget.y + 0.6).sub(sh).normalize();
      aimBone(ua, la, dir, L.point); aimBone(la, wr, dir, L.point);
    }
    // Petits gestes pendant le récit
    if (L.tell > 0.01) {
      const s1 = Math.sin(t * 1.7), s2 = Math.sin(t * 1.3 + 1.5);
      aimBone(b.uaR, b.laR, toWorld(-0.55, -0.55 + 0.25 * s1, 0.55), L.tell * 0.6);
      aimBone(b.laR, b.wrR, toWorld(-0.25, 0.15 + 0.3 * s1, 0.9), L.tell * 0.6);
      aimBone(b.uaL, b.laL, toWorld(0.55, -0.6 + 0.25 * s2, 0.5), L.tell * 0.5);
      aimBone(b.laL, b.wrL, toWorld(0.25, 0.1 + 0.3 * s2, 0.9), L.tell * 0.5);
    }
    // Regard (vers la caméra = l'enfant, ou vers ce qu'il montre)
    const head = b.head; head.updateWorldMatrix(true, false);
    const hp = head.getWorldPosition(V());
    let target = this.lookOverride ? this.lookOverride.clone() : camera.getWorldPosition(V());
    if (L.think > 0.01) target.add(toWorld(0.9, 0.9, 0).multiplyScalar(L.think));
    const want = target.sub(hp).normalize();
    // limiter la rotation du cou par rapport au buste
    const fwdBody = toWorld(0, 0, 1);
    const ang = fwdBody.angleTo(want); const maxA = 0.9;
    if (ang > maxA) want.lerp(fwdBody, (ang - maxA) / ang).normalize();
    const curFwd = this.headFwdLocal.clone().applyQuaternion(head.getWorldQuaternion(Q())).normalize();
    const rot = Q().setFromUnitVectors(curFwd, want);
    const newW = rot.multiply(head.getWorldQuaternion(Q()));
    const local = head.parent.getWorldQuaternion(Q()).invert().multiply(newW);
    head.quaternion.slerp(local, 0.85 * L.look);
    // inclinaison d'écoute + hochement + respiration
    const tilt = L.listen * 0.17 + Math.sin(t * 0.9) * 0.02;
    head.rotateOnAxis(this.headFwdLocal, tilt);
    if (L.nod > 0.01) head.rotateOnAxis(new THREE.Vector3(1, 0, 0), Math.sin(t * 12) * 0.12 * L.nod);
    head.updateMatrixWorld(true);
    if (b.chest) { b.chest.rotateOnAxis(new THREE.Vector3(1, 0, 0), Math.sin(t * 1.6) * 0.012 + L.listen * 0.05); b.chest.updateMatrixWorld(true); }
  }

  _mouth(dt) {
    // Ouverture pilotée par le niveau sonore de la voix (clips et Kokoro) ou par syllabes estimées (voix système).
    const target = Math.min(1, this.voiceLevel);
    this.mouthOpen = damp(this.mouthOpen, target, target > this.mouthOpen ? 28 : 16, dt);
    const o = this.mouthOpen;
    this.mouth.scale.set(0.92 + o * 0.1, 0.22 + o * 0.95, 1);
    this.mouthMat.color.setRGB(0.79 - o * 0.52, 0.47 - o * 0.36, 0.42 - o * 0.3);
    this.tongue.visible = o > 0.35;
  }
}
