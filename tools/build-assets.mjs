// Prépare les modèles 3D du POC à partir des sources CC0 (voir ASSETS.md).
// Usage : node tools/build-assets.mjs   (sources attendues dans tools/.sources/, cf. tools/fetch-sources.sh)
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, weld, quantize } from '@gltf-transform/functions';
import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'tools/.sources');
const OUT = path.join(ROOT, 'public/assets/models');
fs.mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

const report = [];
async function save(doc, name) {
  const file = path.join(OUT, name);
  await io.write(file, doc);
  const kb = (fs.statSync(file).size / 1024).toFixed(0);
  report.push(`${name}\t${kb} Ko`);
}

function keepAnimations(doc, names) {
  for (const a of [...doc.getRoot().listAnimations()]) if (!names.includes(a.getName())) {
    for (const s of a.listSamplers()) s.dispose();
    for (const c of a.listChannels()) c.dispose();
    a.dispose();
  }
}
function removeNodes(doc, test) {
  for (const n of [...doc.getRoot().listNodes()]) if (test(n.getName())) {
    const m = n.getMesh(); n.dispose(); if (m) m.dispose();
  }
}
async function optimize(doc, { anims = true, q = true } = {}) {
  const steps = [dedup(), prune({ keepLeaves: true, keepAttributes: false })];
  if (anims) steps.unshift(resample({ tolerance: 1e-4 }));
  await doc.transform(...steps);
  if (q) await doc.transform(quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8, cleanup: true, pattern: /^(POSITION|NORMAL|TEXCOORD_0)$/ }));
}

// ---------- 1. Héros : KayKit Rogue (CC0, Kay Lousberg) ----------
const HERO_ANIMS = ['Idle', 'Unarmed_Idle', 'Cheer', 'Interact', 'PickUp', 'Walking_A', 'Walking_B', 'Running_A',
  'Jump_Full_Short', 'Use_Item', 'Sit_Floor_Down', 'Sit_Floor_Idle', 'Sit_Floor_StandUp', 'Hit_B', 'Spellcast_Raise', 'Dodge_Backward'];
{
  const doc = await io.read(path.join(SRC, 'kaykit/Rogue.glb'));
  removeNodes(doc, (n) => /Knife|Crossbow|Throwable/.test(n));
  keepAnimations(doc, HERO_ANIMS);
  await optimize(doc, { q: false });
  await save(doc, 'nino.glb');
}
{
  // Tête à capuche : même squelette, on ne garde que le maillage de tête (lié au squelette à l'exécution)
  const doc = await io.read(path.join(SRC, 'kaykit/Rogue_Hooded.glb'));
  removeNodes(doc, (n) => /Knife|Crossbow|Throwable|Rogue_Arm|Rogue_Body|Rogue_Leg|Rogue_Cape/.test(n));
  keepAnimations(doc, []);
  await optimize(doc, { anims: false, q: false });
  await save(doc, 'nino_hood.glb');
}

// ---------- 2. Tricorne extrait de Captain Barbarossa (Quaternius Pirate Kit, CC0) ----------
{
  const src = await io.read(path.join(SRC, 'quaternius-pirate/Characters_Captain_Barbarossa.gltf'));
  const node = src.getRoot().listNodes().find((n) => n.getName().trim() === 'Captain_Barbarossa');
  const skin = node.getSkin(); const joints = skin.listJoints().map((j) => j.getName());
  const headIdx = joints.indexOf('Head');
  const ibm = skin.getInverseBindMatrices().getElement(headIdx, []);
  const prim = node.getMesh().listPrimitives()[0];
  const png = PNG.sync.read(Buffer.from(prim.getMaterial().getBaseColorTexture().getImage()));
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), UV = prim.getAttribute('TEXCOORD_0'),
    J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
  const idx = prim.getIndices().getArray();
  const HAT = new Set(['44,44,44', '139,30,31']);
  const color = (i) => { const uv = UV.getElement(i, []); const x = Math.min(png.width - 1, Math.floor(uv[0] * png.width)), y = Math.min(png.height - 1, Math.floor(uv[1] * png.height)); const o = (y * png.width + x) * 4; return [png.data[o], png.data[o + 1], png.data[o + 2]]; };
  const isHat = (i) => { const w = W.getElement(i, []), j = J.getElement(i, []); let b = 0; for (let k = 1; k < 4; k++) if (w[k] > w[b]) b = k; return j[b] === headIdx && HAT.has(color(i).join(',')) && P.getElement(i, [])[1] > 1.27; };
  const mul = (m, v, w) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12] * w, m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13] * w, m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14] * w];
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const map = new Map(); const pos = [], nor = [], col = [], tri = [];
  for (let t = 0; t < idx.length; t += 3) {
    const vs = [idx[t], idx[t + 1], idx[t + 2]]; if (!vs.every(isHat)) continue;
    for (const i of vs) {
      if (!map.has(i)) {
        map.set(i, pos.length / 3);
        pos.push(...mul(ibm, P.getElement(i, []), 1));
        const n = mul(ibm, N.getElement(i, []), 0); const l = Math.hypot(...n); nor.push(n[0] / l, n[1] / l, n[2] / l);
        col.push(...color(i).map((c) => lin(c / 255)));
      }
      tri.push(map.get(i));
    }
  }
  const doc = new Document(); const buf = doc.createBuffer();
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const mat = doc.createMaterial('PirateHat').setRoughnessFactor(0.75).setMetallicFactor(0);
  const p = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(nor)))
    .setAttribute('COLOR_0', acc('VEC3', new Float32Array(col))).setIndices(acc('SCALAR', new Uint16Array(tri))).setMaterial(mat);
  const hat = doc.createNode('PirateHat').setMesh(doc.createMesh('PirateHat').addPrimitive(p));
  doc.createScene('Scene').addChild(hat);
  await save(doc, 'pirate_hat.glb');
}

// ---------- 3. Coffre découpé en caisse + couvercle (charnière à l'arrière, y = 0.44) ----------
{
  const src = await io.read(path.join(SRC, 'quaternius-pirate/Prop_Chest_Closed.gltf'));
  const srcPrim = src.getRoot().listMeshes()[0].listPrimitives()[0];
  const png = PNG.sync.read(Buffer.from(srcPrim.getMaterial().getBaseColorTexture().getImage()));
  const P = srcPrim.getAttribute('POSITION'), N = srcPrim.getAttribute('NORMAL'), UV = srcPrim.getAttribute('TEXCOORD_0');
  const idx = srcPrim.getIndices().getArray();
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const HINGE_Y = 0.44, HINGE_Z = -0.42;
  const parts = { base: { map: new Map(), pos: [], nor: [], col: [], tri: [] }, lid: { map: new Map(), pos: [], nor: [], col: [], tri: [] } };
  for (let t = 0; t < idx.length; t += 3) {
    const vs = [idx[t], idx[t + 1], idx[t + 2]];
    const cy = vs.reduce((s, i) => s + P.getElement(i, [])[1], 0) / 3;
    const part = cy > HINGE_Y ? parts.lid : parts.base;
    for (const i of vs) {
      if (!part.map.has(i)) {
        part.map.set(i, part.pos.length / 3);
        const p = P.getElement(i, []);
        if (part === parts.lid) { p[1] -= HINGE_Y; p[2] -= HINGE_Z; } // couvercle exprimé depuis la charnière
        part.pos.push(...p); part.nor.push(...N.getElement(i, []));
        const uv = UV.getElement(i, []); const x = Math.min(png.width - 1, Math.floor(uv[0] * png.width)), y = Math.min(png.height - 1, Math.floor(uv[1] * png.height)); const o = (y * png.width + x) * 4;
        part.col.push(lin(png.data[o] / 255), lin(png.data[o + 1] / 255), lin(png.data[o + 2] / 255));
      }
      part.tri.push(part.map.get(i));
    }
  }
  const doc = new Document(); const buf = doc.createBuffer();
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const mat = doc.createMaterial('Chest').setRoughnessFactor(0.8).setMetallicFactor(0);
  const scene = doc.createScene('Scene');
  const root = doc.createNode('Chest'); scene.addChild(root);
  for (const [name, part] of Object.entries(parts)) {
    const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(part.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(part.nor)))
      .setAttribute('COLOR_0', acc('VEC3', new Float32Array(part.col))).setIndices(acc('SCALAR', new Uint16Array(part.tri))).setMaterial(mat);
    const n = doc.createNode(name === 'lid' ? 'Chest_Lid' : 'Chest_Base').setMesh(doc.createMesh(name).addPrimitive(prim));
    if (name === 'lid') n.setTranslation([0, HINGE_Y, HINGE_Z]);
    root.addChild(n);
  }
  await save(doc, 'chest.glb');
}

// ---------- 4. Décor (Quaternius Pirate Kit, CC0) ----------
const PROPS = ['Prop_Chest_Gold', 'Prop_Coins', 'Prop_Barrel', 'Prop_Bucket', 'Prop_Anchor', 'Prop_GoldBag', 'Ship_Small',
  'Environment_PalmTree_1', 'Environment_PalmTree_2', 'Environment_PalmTree_3',
  'Environment_Rock_1', 'Environment_Rock_2', 'Environment_Rock_3', 'Environment_Rock_4', 'Environment_Rock_5',
  'Environment_Cliff1', 'Environment_Cliff2', 'Environment_Cliff3', 'Environment_Cliff4', 'Environment_Dock', 'Environment_Dock_Pole'];
for (const name of PROPS) {
  const doc = await io.read(path.join(SRC, `quaternius-pirate/${name}.gltf`));
  await doc.transform(weld());
  await optimize(doc, { anims: false });
  await save(doc, `${name.replace(/^(Environment_|Prop_)/, '').toLowerCase()}.glb`);
}

// ---------- 5. Compagnons animés (Quaternius Ultimate Animated Animals, CC0) ----------
const ANIMALS = { Fox: 'renard', ShibaInu: 'chien', Horse: 'cheval', Alpaca: 'lama', Deer: 'biche' };
for (const [src, out] of Object.entries(ANIMALS)) {
  const doc = await io.read(path.join(SRC, `quaternius-animals/${src}.gltf`));
  keepAnimations(doc, ['Idle', 'Idle_2', 'Walk', 'Gallop', 'Jump_ToIdle', 'Jump_toIdle', 'Eating', 'Idle_2_HeadLow', 'Idle_Headlow']);
  await optimize(doc, { q: false });
  await save(doc, `animal_${out}.glb`);
}

console.log(report.join('\n'));
const total = fs.readdirSync(OUT).reduce((s, f) => s + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`TOTAL ${(total / 1024 / 1024).toFixed(2)} Mo`);
