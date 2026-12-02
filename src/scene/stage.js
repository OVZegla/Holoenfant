// Scène 3D : crique nocturne (Quaternius Pirate Kit, CC0), Nino au centre, coffre, cases et pièces, compagnon.
// Deux profils : « téléphone » (décor complet, parallaxe discrète) et « boîte » (fond et opacité réglables, vue épurée).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Nino } from './nino.js';

const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const SPOTS = {
  home: new THREE.Vector3(0, 0, 0.2),
  plage: new THREE.Vector3(-1.55, 0, -0.35), // coffre sur la plage
  grotte: new THREE.Vector3(1.75, 0, -1.35), // coffre devant la grotte
  storyStage: new THREE.Vector3(-1.45, 0, 0.6),
};

export class Stage {
  constructor(container, settings) {
    this.container = container;
    this.settings = settings;
    this.clock = new THREE.Clock();
    this.tweens = [];
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
    this.camBase = { pos: new THREE.Vector3(0, 1.45, 8.4), look: new THREE.Vector3(0, 1.0, 0) };
    this.camFocus = { pos: this.camBase.pos.clone(), look: this.camBase.look.clone() };
    this.camCur = { pos: this.camBase.pos.clone(), look: this.camBase.look.clone() };
    this.parallax = new THREE.Vector2(); this.parallaxTarget = new THREE.Vector2();
    this.decor = new THREE.Group(); this.decor.name = 'decor'; // masquable / transparent en profil boîte
    this.far = new THREE.Group(); this.far.name = 'far'; // fond lointain (ciel, mer)
    this.scene.add(this.decor, this.far);
    this.loader = new GLTFLoader();
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  async load(base, onProgress = () => {}) {
    this.base = base;
    const url = (f) => new URL(`assets/models/${f}`, base).href;
    const files = ['chest.glb', 'chest_gold.glb', 'coins.glb', 'palmtree_1.glb', 'palmtree_2.glb', 'palmtree_3.glb', 'rock_1.glb', 'rock_2.glb', 'rock_3.glb', 'rock_4.glb', 'rock_5.glb',
      'cliff1.glb', 'cliff2.glb', 'cliff3.glb', 'cliff4.glb', 'ship_small.glb', 'barrel.glb', 'dock.glb', 'dock_pole.glb', 'anchor.glb', 'bucket.glb'];
    let done = 0;
    const models = {};
    await Promise.all(files.map(async (f) => { models[f.replace('.glb', '')] = await this.loader.loadAsync(url(f)); onProgress(++done / (files.length + 1)); }));
    this.models = models;
    this.nino = await new Nino().load(base);
    onProgress(1);
    this._build();
    return this;
  }

  _clone(name, { scale = 1, pos = [0, 0, 0], rotY = 0, shadow = true, receive = true, parent = this.decor } = {}) {
    const o = this.models[name].scene.clone(true);
    o.scale.setScalar(scale); o.position.set(...pos); o.rotation.y = rotY;
    o.traverse((m) => { if (m.isMesh) { m.castShadow = shadow; m.receiveShadow = receive; if (m.material) { m.material = m.material.clone(); m.material.vertexColors = !!m.geometry.attributes.color; } } });
    parent.add(o); return o;
  }

  _build() {
    const S = this.scene;
    // ----- ciel, étoiles, lune -----
    const skyGeo = new THREE.SphereGeometry(90, 32, 16);
    const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color(0x070b22) }, mid: { value: new THREE.Color(0x1b2456) }, horizon: { value: new THREE.Color(0x4a3d7a) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(horizon, mid, smoothstep(-0.05, 0.25, h)); c = mix(c, top, smoothstep(0.25, 0.8, h)); gl_FragColor = vec4(c,1.); }' });
    this.sky = new THREE.Mesh(skyGeo, skyMat); this.far.add(this.sky);
    const starGeo = new THREE.BufferGeometry(); const sp = [];
    for (let i = 0; i < 700; i++) { const th = Math.random() * Math.PI * 2, ph = Math.random() * 0.45 + 0.08; sp.push(Math.cos(th) * Math.cos(ph) * 80, Math.sin(ph) * 80, Math.sin(th) * Math.cos(ph) * 80); }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfff6d8, size: 0.35, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false }));
    this.far.add(this.stars);
    const moonTex = this._glowTexture('#fffbe8', '#fff3c4');
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false }));
    this.moon.position.set(-16, 20, -60); this.moon.scale.set(9, 9, 1); this.far.add(this.moon);

    // ----- mer animée -----
    const seaMat = new THREE.ShaderMaterial({ transparent: false, uniforms: { t: { value: 0 }, deep: { value: new THREE.Color(0x0b1840) }, shallow: { value: new THREE.Color(0x1f4d86) }, moon: { value: new THREE.Vector3(-16, 20, -60) } },
      vertexShader: 'uniform float t; varying vec3 vW; void main(){ vec3 p = position; p.z += sin(p.x*0.35+t*0.8)*0.06 + sin(p.y*0.5+t*1.1)*0.05; vec4 w = modelMatrix*vec4(p,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform float t; uniform vec3 deep; uniform vec3 shallow; uniform vec3 moon; varying vec3 vW; void main(){ float d = clamp((-vW.z-2.0)/30.0,0.,1.); vec3 c = mix(shallow, deep, d); float streak = exp(-pow((vW.x - moon.x*(-vW.z)/60.0)*0.55,2.)) * (0.5+0.5*sin(vW.z*3.0+t*2.0+vW.x*2.))*smoothstep(1.,25.,-vW.z); c += vec3(0.9,0.85,0.6)*streak*0.35; float foam = smoothstep(0.9,1.0, sin(vW.z*2.2 - t*1.5 + sin(vW.x*1.3)*0.6)) * smoothstep(6.0,2.0,-vW.z); c += foam*0.18; gl_FragColor = vec4(c,1.); }' });
    this.seaMat = seaMat;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 120, 80, 40), seaMat);
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.12, -58); this.far.add(sea);

    // ----- sable (avec ombre de contact réelle + ombre douce sous Nino) -----
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xa88f66, roughness: 0.95, metalness: 0 });
    const sandGeo = new THREE.PlaneGeometry(34, 26, 68, 52); const sp2 = sandGeo.attributes.position;
    // plan XY → après rotation, y local = -z monde ; le sable descend doucement dans la mer à l'arrière
    for (let i = 0; i < sp2.count; i++) { const x = sp2.getX(i), y = sp2.getY(i); const zw = -y; sp2.setZ(i, -Math.max(0, -zw - 3.6) * 0.16 + Math.sin(x * 1.3) * 0.025 + Math.cos(y * 1.1) * 0.025 + Math.max(0, Math.abs(x) - 7) * 0.08); }
    sandGeo.computeVertexNormals();
    const sand = new THREE.Mesh(sandGeo, sandMat); sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true; sand.position.z = 2;
    this.sand = sand; this.decor.add(sand);
    // plan d'ombre seul (gardé en profil « boîte », même quand le décor est masqué)
    this.shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.45 }));
    this.shadowCatcher.rotation.x = -Math.PI / 2; this.shadowCatcher.position.y = 0.003; this.shadowCatcher.receiveShadow = true;
    S.add(this.shadowCatcher);
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), new THREE.MeshBasicMaterial({ map: this._blobTexture(), transparent: true, depthWrite: false, opacity: 0.7 }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.006; this.blob.renderOrder = 1; S.add(this.blob);

    // ----- décor : falaises / grotte (droite), plage et palmiers (gauche), premier plan -----
    this._clone('cliff4', { scale: 0.9, pos: [5.4, -0.1, -4.6], rotY: -0.6 });
    this._clone('cliff2', { scale: 0.85, pos: [3.4, -0.1, -5.2], rotY: 0.4 });
    this._clone('cliff3', { scale: 0.7, pos: [7.2, -0.1, -1.6], rotY: -1.4 });
    // entrée de grotte : arche sombre + cristaux lumineux
    const caveMouth = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x05060f }));
    caveMouth.position.set(2.75, -0.02, -3.05); caveMouth.rotation.y = -0.35; this.decor.add(caveMouth); this.caveMouth = caveMouth;
    this.crystals = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const h = 0.25 + Math.random() * 0.4;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.07 + Math.random() * 0.05, h, 5), new THREE.MeshStandardMaterial({ color: 0x7fe7ff, emissive: 0x3fb8ff, emissiveIntensity: 1.4, roughness: 0.2 }));
      c.position.set(1.9 + Math.random() * 1.5, h / 2, -2.0 - Math.random() * 0.9); c.rotation.z = (Math.random() - 0.5) * 0.5; this.crystals.add(c);
    }
    this.decor.add(this.crystals);
    this.caveLight = new THREE.PointLight(0x55c8ff, 2.2, 5, 1.6); this.caveLight.position.set(2.4, 0.8, -2.1); this.decor.add(this.caveLight);

    this._clone('palmtree_1', { scale: 1.15, pos: [-3.6, 0, -2.4], rotY: 0.4 });
    this._clone('palmtree_3', { scale: 1.0, pos: [-5.4, 0, -4.2], rotY: 1.2 });
    this._clone('rock_2', { scale: 0.55, pos: [-2.9, 0, -2.0], rotY: 0.2 });
    this._clone('rock_4', { scale: 0.5, pos: [1.6, 0, -3.0], rotY: 1.1 });
    this._clone('dock', { scale: 0.7, pos: [-1.2, -0.05, -5.6], rotY: 0.1 });
    this._clone('dock_pole', { scale: 0.7, pos: [-0.2, -0.05, -6.6] });
    this._clone('ship_small', { scale: 0.9, pos: [-7, -0.15, -20], rotY: 0.9, shadow: false });
    this.barrel = this._clone('barrel', { scale: 0.42, pos: [-0.45, 0, -2.4], rotY: 0.5 });
    this._clone('bucket', { scale: 0.32, pos: [0.1, 0, -2.1], rotY: 0.2 });
    // lanterne chaude sur le tonneau
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
    lantern.position.set(-0.45, 0.78, -2.4); this.decor.add(lantern);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._glowTexture('#ffcf70', 'rgba(255,190,90,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(0.55, 0.55, 1); halo.position.copy(lantern.position); this.decor.add(halo); this.lanternHalo = halo;
    // premier plan léger (cadre la scène, flou de profondeur suggéré par l'assombrissement)
    this.fore = new THREE.Group();
    this._clone('rock_1', { scale: 0.75, pos: [-2.6, -0.05, 3.4], rotY: 0.7, parent: this.fore });
    this._clone('rock_3', { scale: 0.6, pos: [2.7, -0.05, 3.2], rotY: -0.3, parent: this.fore });
    this._clone('palmtree_2', { scale: 1.25, pos: [-3.1, 0, 2.4], rotY: -0.8, parent: this.fore });
    this.fore.traverse((m) => { if (m.isMesh) { m.material.color?.multiplyScalar(0.45); } });
    this.decor.add(this.fore);

    // ----- lumières : lune (clé douce), contre-jour froid, lanterne chaude, ambiance -----
    this.hemi = new THREE.HemisphereLight(0x7d8fd8, 0x5a4630, 0.85); S.add(this.hemi);
    const key = (this.key = new THREE.DirectionalLight(0xdfe6ff, 1.55));
    key.position.set(-4, 7, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 1, far: 20 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
    S.add(key); S.add(key.target);
    const rim = (this.rim = new THREE.DirectionalLight(0x9fc4ff, 2.6)); rim.position.set(2.5, 3.5, -6); S.add(rim);
    const warm = (this.warm = new THREE.PointLight(0xffb45a, 3.2, 6, 1.5)); warm.position.set(-0.2, 1.1, -2.0); S.add(warm);
    const fill = (this.fill = new THREE.DirectionalLight(0xffe3c0, 0.35)); fill.position.set(3, 2, 6); S.add(fill);

    // ----- Nino -----
    S.add(this.nino.object);
    this.nino.object.position.copy(SPOTS.home);

    // ----- coffre + plateau à trous -----
    this._buildChest();
    this.companion = null;
    this.sparkles = this._makeSparkles();
    S.add(this.sparkles.points);
    // anneau lumineux doux aux pieds de Nino : « c'est ton tour de parler »
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 48), new THREE.MeshBasicMaterial({ color: 0x9be8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.ring.rotation.x = -Math.PI / 2; S.add(this.ring);
    this.applySettings();
  }

  listenGlow(on) { this.ringOn = on; }

  _glowTexture(inner, outer) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64); grd.addColorStop(0, inner); grd.addColorStop(0.35, inner); grd.addColorStop(0.42, outer); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  _blobTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64); grd.addColorStop(0, 'rgba(0,0,0,0.85)'); grd.addColorStop(0.5, 'rgba(0,0,0,0.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  }

  _buildChest() {
    const chest = (this.chest = new THREE.Group()); chest.name = 'ChestGroup';
    const body = this.models.chest.scene.clone(true);
    body.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }); } });
    body.scale.setScalar(1.0); chest.add(body);
    this.lid = body.getObjectByName('Chest_Lid');
    this.lidClosed = this.lid.rotation.x;
    // trésor (révélé à l'ouverture)
    const gold = this.models.chest_gold.scene.clone(true); gold.scale.setScalar(0.95); gold.position.y = 0.0; gold.visible = false; chest.add(gold);
    this.treasureGold = gold;
    this.treasureLight = new THREE.PointLight(0xffd36b, 0, 3, 1.5); this.treasureLight.position.set(0, 0.8, 0.2); chest.add(this.treasureLight);
    // plateau à trous devant le coffre, incliné vers la caméra
    const board = (this.board = new THREE.Group());
    board.position.set(0, 0.3, 0.78); board.rotation.x = -0.3; chest.add(board);
    this.slots = []; this.coins = [];
    chest.visible = false;
    this.scene.add(chest);
    this.coinGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.03, 28); this.coinGeo.rotateX(Math.PI / 2);
    this.coinMat = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.85, roughness: 0.28, emissive: 0x4a3200, emissiveIntensity: 0.35 });
    this.ghostMat = new THREE.MeshStandardMaterial({ color: 0xffe08a, metalness: 0.5, roughness: 0.3, transparent: true, opacity: 0.55, emissive: 0x6a4800, emissiveIntensity: 0.5 });
  }

  _makeSparkles() {
    const n = 140; const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3); const vel = new Float32Array(n * 3); const life = new Float32Array(n);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffe9a0, size: 0.09, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, map: this._glowTexture('#ffffff', 'rgba(255,255,255,0)') });
    const points = new THREE.Points(geo, mat); points.frustumCulled = false;
    return { points, pos, vel, life, n, burst: (at, count = 60, color = 0xffe9a0, spread = 1) => {
      mat.color.set(color); let k = 0;
      for (let i = 0; i < n && k < count; i++) if (life[i] <= 0) { life[i] = 1 + Math.random() * 0.6; pos.set([at.x, at.y, at.z], i * 3); vel.set([(Math.random() - 0.5) * 2 * spread, Math.random() * 2.2 * spread + 0.4, (Math.random() - 0.5) * 2 * spread], i * 3); k++; }
    }, update: (dt) => {
      for (let i = 0; i < n; i++) { if (life[i] > 0) { life[i] -= dt; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; vel[i * 3 + 1] -= 2.2 * dt; if (life[i] <= 0) pos[i * 3 + 1] = -99; } }
      geo.attributes.position.needsUpdate = true;
    } };
  }

  // ---------- réglages / profils ----------
  applySettings() {
    const s = this.settings;
    const box = s.profile === 'box';
    const r = this.renderer;
    if (!this.sky) return;
    let bg = null, decorOpacity = 1, showFar = true, clean = false;
    if (box) {
      clean = s.clean; decorOpacity = s.decorOpacity;
      if (s.bgMode === 'black') bg = new THREE.Color(0x000000);
      else if (s.bgMode === 'white') bg = new THREE.Color(0xffffff);
      else if (s.bgMode === 'color') bg = new THREE.Color(s.bgColor);
      showFar = s.bgMode === 'decor';
    }
    this.scene.background = bg;
    r.setClearColor(bg || 0x000000, 1);
    this.far.visible = showFar || !box;
    this.decor.visible = !clean || decorOpacity > 0.02;
    this.decor.traverse((m) => { if (m.isMesh && m.material) { const mats = Array.isArray(m.material) ? m.material : [m.material]; for (const mt of mats) { mt.transparent = box && decorOpacity < 1; mt.opacity = box ? decorOpacity : 1; mt.depthWrite = !(box && decorOpacity < 1); } } });
    if (box && clean) { this.fore.visible = false; } else this.fore.visible = true;
    this.shadowCatcher.material.opacity = box ? 0.5 * s.shadowK : 0.35;
    this.blob.material.opacity = 0.75 * (box ? s.shadowK : 0.85);
    // caméra calibrable
    this.camBase.pos.set(0, box ? s.camY : 1.45, box ? s.camZ : 8.4);
    this.camBase.look.set(0, box ? Math.max(0.6, s.camY - 0.45) : 1.0, 0);
    this.camera.fov = box ? s.camFov : 34;
    this.nino.object.scale.setScalar(box ? s.ninoScale : 1);
    this.scene.position.y = box ? s.anchorY : 0;
    this.resize();
    if (!this.focusLocked) { this.camFocus.pos.copy(this.camBase.pos); this.camFocus.look.copy(this.camBase.look); }
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // en paysage, on recule un peu pour garder Nino en pied
    this.aspectK = this.camera.aspect > 1 ? 0.8 : 1;
    this.camera.updateProjectionMatrix();
  }

  setParallax(x, y) { this.parallaxTarget.set(THREE.MathUtils.clamp(x, -1, 1), THREE.MathUtils.clamp(y, -1, 1)); }

  // ---------- caméra : petites mises en scène ----------
  focus(where) {
    const b = this.camBase;
    if (where === 'home' || !where) { this.focusLocked = false; this.camFocus.pos.copy(b.pos); this.camFocus.look.copy(b.look); return; }
    this.focusLocked = true;
    const p = SPOTS[where] || where;
    const stand = this.standSpot(where);
    const mid = p.clone().add(stand).multiplyScalar(0.5);
    // distance pour cadrer Nino + coffre (≈ 3,4 u de large, 2,7 u de haut) quel que soit le format d'écran
    const vf = THREE.MathUtils.degToRad(this.camera.fov) / 2, hf = Math.atan(Math.tan(vf) * this.camera.aspect);
    const dist = Math.max(1.7 / Math.tan(hf), 1.45 / Math.tan(vf));
    this.camFocus.look.set(mid.x, 0.95, mid.z);
    this.camFocus.pos.set(mid.x * 0.7, 1.55, mid.z + dist);
  }

  // ---------- actions de scène (appelées par la session) ----------
  async do(name, a = {}) {
    switch (name) {
      case 'reset': return this.resetScene();
      case 'companion': return this.showCompanion(a.model, a.id);
      case 'route': return this.goRoute(a.route);
      case 'showChest': return this.showChest(a.route);
      case 'slots': return this.setupSlots(a.total, a.present);
      case 'clearSlots': return this.clearSlots();
      case 'highlightSlots': return this.blinkEmpty(false, 1);
      case 'blinkEmpty': return this.blinkEmpty(a.counted);
      case 'fillCoins': return this.fillCoins(a.count);
      case 'tryCoins': return this.tryCoins(a.count);
      case 'openChest': return this.openChest();
      case 'storyMode': return this.storyMode();
      case 'storyCharacter': return this.showCompanion(a.model, a.id, true);
      case 'pause': return this.pause();
      default: return null;
    }
  }

  resetScene() {
    this.chest.visible = false; this.clearSlots();
    this.lid.rotation.x = this.lidClosed; this.treasureGold.visible = false; this.treasureLight.intensity = 0;
    this.hideCompanion();
    this.focus('home');
    this.lid.visible = true;
    return this.nino.walkTo(SPOTS.home, this.camera.position);
  }

  storyMode() { this.chest.visible = false; this.clearSlots(); this.focus('home'); return this.nino.walkTo(SPOTS.home, this.camera.position); }
  pause() { this.focus('home'); }

  async showCompanion(model, id, story = false) {
    this.hideCompanion();
    const n = this.nino.object.position;
    const spot = story ? SPOTS.storyStage.clone() : new THREE.Vector3(n.x + 1.0, 0, n.z + 0.35);
    this.sparkles.burst(spot.clone().setY(0.4), 50, 0xbfe8ff, 0.7);
    if (!model) return; // élément absent à l'écran : raconté à l'oral, le décor reste disponible
    const g = await this.loader.loadAsync(new URL(`assets/models/animal_${model}.glb`, this.base).href);
    const o = g.scene; o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
    const box = new THREE.Box3().setFromObject(o); const h = box.max.y - box.min.y;
    const targetH = model === 'cheval' ? 1.35 : model === 'biche' ? 1.15 : 0.75;
    o.scale.setScalar(targetH / h);
    const holder = new THREE.Group(); holder.add(o); holder.position.copy(spot); holder.rotation.y = -0.5;
    this.scene.add(holder);
    const mixer = new THREE.AnimationMixer(o); const acts = {};
    for (const c of g.animations) acts[c.name] = mixer.clipAction(c);
    (acts.Idle || Object.values(acts)[0])?.play();
    this.companion = { holder, mixer, acts, offset: new THREE.Vector3(1.0, 0, 0.35), follow: !story, state: 'Idle' };
    holder.scale.setScalar(0.01);
    this.tween(0.5, (k) => holder.scale.setScalar(Math.max(0.01, ease(k))));
  }
  hideCompanion() { if (this.companion) { this.scene.remove(this.companion.holder); this.companion = null; } }
  companionAnim(name) {
    const c = this.companion; if (!c || c.state === name) return;
    const a = c.acts[name] || (name === 'Walk' ? c.acts.Walk : null); if (!a) return;
    const prev = c.acts[c.state]; a.reset().play(); if (prev) a.crossFadeFrom(prev, 0.25, true); c.state = name;
  }

  standSpot(route) { const spot = SPOTS[route] || SPOTS.home; return spot.clone().add(new THREE.Vector3(route === 'plage' ? 1.05 : -1.05, 0, 0.3)); }

  async goRoute(route) {
    const spot = SPOTS[route];
    const stand = this.standSpot(route);
    this.focus(route);
    if (this.companion) this.companion.offset.set(route === 'plage' ? 0.95 : -0.95, 0, 0.45);
    this.nino.lookAt(spot.clone().setY(0.9));
    await this.nino.walkTo(stand, this.camera.position);
    this.nino.lookAt(null);
  }

  async showChest(route) {
    const spot = SPOTS[route];
    this.chest.position.copy(spot); this.chest.rotation.y = Math.atan2(this.camFocus.pos.x - spot.x, this.camFocus.pos.z - spot.z);
    this.chest.visible = true; this.chest.scale.setScalar(0.01);
    this.sparkles.burst(spot.clone().setY(0.4), 40, 0xfff0b0, 0.6);
    await this.tween(0.6, (k) => this.chest.scale.setScalar(Math.max(0.01, ease(k))));
  }

  clearSlots() { for (const s of this.slots) this.board.remove(s.hole, s.glow); for (const c of this.coins) this.board.remove(c); this.slots = []; this.coins = []; }

  setupSlots(total, present) {
    this.clearSlots();
    const w = Math.min(1.45, 0.25 * total);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.34, 0.06), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.85 }));
    plank.castShadow = true; plank.receiveShadow = true;
    if (this.plank) this.board.remove(this.plank);
    this.plank = plank; this.board.add(plank);
    for (let i = 0; i < total; i++) {
      const x = -w / 2 + (w / (total)) * (i + 0.5);
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x24140a, roughness: 1 }));
      hole.position.set(x, 0, 0.031);
      const glow = new THREE.Mesh(new THREE.RingGeometry(0.115, 0.15, 28), new THREE.MeshBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0, depthWrite: false }));
      glow.position.set(x, 0, 0.045);
      this.board.add(hole, glow);
      const slot = { hole, glow, x, filled: i < present };
      this.slots.push(slot);
      if (i < present) { const c = new THREE.Mesh(this.coinGeo, this.coinMat); c.position.set(x, 0, 0.05); c.castShadow = true; this.board.add(c); this.coins.push(c); slot.coin = c; }
    }
  }

  emptySlots() { return this.slots.filter((s) => !s.filled); }

  async blinkEmpty(counted = false, rounds = 2) {
    const empty = this.emptySlots();
    for (let r = 0; r < rounds; r++) {
      for (const s of empty) {
        this.onChime?.(counted ? empty.indexOf(s) : -1);
        await this.tween(counted ? 0.55 : 0.3, (k) => { s.glow.material.opacity = Math.sin(k * Math.PI) * 0.95; s.glow.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.35); });
      }
    }
    for (const s of empty) s.glow.material.opacity = 0.25;
  }

  _boardWorld(local) { return this.board.localToWorld(local.clone()); }

  async fillCoins(count) {
    const empty = this.emptySlots().slice(0, count);
    for (const s of empty) {
      const c = new THREE.Mesh(this.coinGeo, this.coinMat); c.castShadow = true;
      const start = this.board.worldToLocal(this.nino.object.position.clone().add(new THREE.Vector3(0, 1.1, 0.2)));
      const end = new THREE.Vector3(s.x, 0, 0.05);
      this.board.add(c); this.coins.push(c);
      await this.tween(0.45, (k) => { c.position.lerpVectors(start, end, ease(k)); c.position.z += Math.sin(k * Math.PI) * 0.5; c.rotation.y = k * Math.PI * 4; });
      s.filled = true; s.coin = c; s.glow.material.opacity = 0;
      this.onCoin?.();
      this.sparkles.burst(this._boardWorld(end), 10, 0xfff0a0, 0.3);
    }
  }

  async tryCoins(count) {
    const empty = this.emptySlots();
    const ghosts = [];
    for (let i = 0; i < count; i++) {
      const g = new THREE.Mesh(this.coinGeo, this.ghostMat.clone()); this.board.add(g); ghosts.push(g);
      const start = this.board.worldToLocal(this.nino.object.position.clone().add(new THREE.Vector3(0, 1.1, 0.2)));
      const target = i < empty.length ? new THREE.Vector3(empty[i].x, 0, 0.06) : new THREE.Vector3((i - empty.length - 0.5) * 0.25, 0.32, 0.12);
      await this.tween(0.32, (k) => { g.position.lerpVectors(start, target, ease(k)); g.position.z += Math.sin(k * Math.PI) * 0.4; });
      this.onCoin?.(i >= empty.length);
      if (i >= empty.length) { // trop de pièces : elles rebondissent et tombent
        const v = new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.2, 0.9); const p0 = g.position.clone();
        this.tween(0.8, (k) => { g.position.set(p0.x + v.x * k, p0.y + v.y * k - 3.5 * k * k, p0.z + v.z * k); g.rotation.x += 0.3; });
      }
    }
    await sleep(500);
    for (const s of empty.slice(count)) s.glow.material.opacity = 0.9;
    await sleep(900);
    await this.tween(0.4, (k) => ghosts.forEach((g) => (g.material.opacity = 0.55 * (1 - k))));
    ghosts.forEach((g) => this.board.remove(g));
    for (const s of this.emptySlots()) s.glow.material.opacity = 0.25;
  }

  async openChest() {
    this.onUnlock?.();
    const startRot = this.lid.rotation.x;
    this.treasureGold.visible = true; this.treasureGold.scale.setScalar(0.01);
    await this.tween(0.9, (k) => {
      const e = ease(k); this.lid.rotation.x = startRot - e * 1.95;
      this.treasureLight.intensity = e * 4; this.treasureGold.scale.setScalar(Math.max(0.01, 0.95 * e));
    });
    this.lid.visible = false; // le coffre « or » contient déjà son couvercle ouvert
    this.sparkles.burst(this.chest.position.clone().setY(0.9), 90, 0xffe27a, 1);
    if (this.companion) { this.companionAnim('Jump_ToIdle'); this.companionAnim('Jump_toIdle'); }
  }

  tween(dur, fn) {
    return new Promise((resolve) => this.tweens.push({ t: 0, dur, fn, resolve }));
  }

  // ---------- boucle ----------
  update() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    for (const tw of [...this.tweens]) { tw.t += dt / tw.dur; tw.fn(Math.min(1, tw.t)); if (tw.t >= 1) { this.tweens.splice(this.tweens.indexOf(tw), 1); tw.resolve(); } }
    // caméra : interpolation douce + parallaxe discrète (téléphone) + respiration
    this.parallax.lerp(this.parallaxTarget, 1 - Math.exp(-3 * dt));
    const phone = this.settings.profile !== 'box';
    const px = (phone ? this.parallax.x * 0.45 + Math.sin(t * 0.21) * 0.12 : 0), py = phone ? this.parallax.y * 0.2 + Math.sin(t * 0.17) * 0.05 : 0;
    const kf = 1 - Math.exp(-2.2 * dt);
    this.camCur.pos.lerp(this.camFocus.pos, kf); this.camCur.look.lerp(this.camFocus.look, kf);
    this.camera.position.set(this.camCur.pos.x + px, this.camCur.pos.y + py, this.focusLocked ? this.camCur.pos.z : this.camCur.pos.z / this.aspectK);
    this.camera.lookAt(this.camCur.look);
    // monde
    this.seaMat.uniforms.t.value = t;
    this.stars.material.opacity = 0.75 + Math.sin(t * 2.3) * 0.08;
    this.lanternHalo.material.opacity = 0.8 + Math.sin(t * 7.1) * 0.05 + Math.sin(t * 11.3) * 0.04;
    this.warm.intensity = 3.0 + Math.sin(t * 7.1) * 0.25;
    this.crystals.children.forEach((c, i) => (c.material.emissiveIntensity = 1.2 + Math.sin(t * 2 + i) * 0.4));
    this.nino.update(dt, this.camera);
    // ombre douce qui suit Nino
    const np = this.nino.object.position; this.blob.position.set(np.x, 0.006, np.z);
    this.key.position.set(np.x - 4, 7, np.z + 5); this.key.target.position.set(np.x, 0, np.z);
    // compagnon : suit Nino
    const c = this.companion;
    if (c) {
      c.mixer.update(dt);
      if (c.follow) {
        const want = np.clone().add(c.offset);
        const d = want.distanceTo(c.holder.position);
        if (d > 0.08) { c.holder.position.lerp(want, 1 - Math.exp(-2.5 * dt)); c.holder.rotation.y = Math.atan2(want.x - c.holder.position.x, want.z - c.holder.position.z); this.companionAnim('Walk'); }
        else { this.companionAnim('Idle'); c.holder.rotation.y += (Math.atan2(this.camera.position.x - c.holder.position.x, this.camera.position.z - c.holder.position.z) - c.holder.rotation.y) * (1 - Math.exp(-2 * dt)); }
      }
    }
    this.sparkles.update(dt);
    if (this.ring) { this.ring.material.opacity += ((this.ringOn ? 0.55 + Math.sin(t * 5) * 0.15 : 0) - this.ring.material.opacity) * (1 - Math.exp(-6 * dt)); this.ring.position.set(np.x, 0.012, np.z); this.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.04); }
    this.beforeRender?.();
    this.renderer.render(this.scene, this.camera);
  }

  start() {
    const loop = () => { this.raf = requestAnimationFrame(loop); this.update(); };
    loop();
  }
}
