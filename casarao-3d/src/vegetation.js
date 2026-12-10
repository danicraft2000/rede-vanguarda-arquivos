// Paisagismo: palmeiras-imperiais na avenida, palmeiras da Califórnia perto da mansão,
// árvores nativas (flamboyants e quaresmeiras floridas em dezembro), arbustos e o cinturão verde do muro.
import * as THREE from 'three';
import { SITE, AREAS, ROADS, PLAZAS, RING } from './layout.js';
import { M, VC } from './materials.js';
import { broadleafTree, palmTree } from './models.js';
import { instanced, mulberry32, makeNoise, fbmW } from './util.js';
import { hillH } from './terrain.js';

// Outros módulos pedem plantas aqui; tudo vira poucas malhas instanciadas no final.
export const plants = { broad: [], imperial: [], california: [], shrub: [] };
export const keepOut = [];        // retângulos {x0,z0,x1,z1} onde não nasce árvore espalhada
export function plant(kind, x, z, o = {}) { plants[kind].push({ x, z, ...o }); }
export function block(x0, z0, x1, z1) { keepOut.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) }); }

const GREENS = ['#4f7a35', '#5d8a3a', '#46702f', '#6a9440', '#557f38', '#3f6a2c', '#62893c'];
const FLOWER = { flamboyant: '#d9472b', quaresmeira: '#8e4fb0', ipe: '#e3bb2a' };

function blocked(x, z, m = 0) {
  for (const a of AREAS) {
    if (a.r) { if (Math.hypot(x - a.x, z - a.z) < a.r + m) return true; }
    else if (Math.abs(x - a.x) < a.w / 2 + m && Math.abs(z - a.z) < a.d / 2 + m) return true;
  }
  for (const r of ROADS) {
    const hw = r.w / 2 + m + 2;
    if (x > Math.min(r.x1, r.x2) - hw && x < Math.max(r.x1, r.x2) + hw && z > Math.min(r.z1, r.z2) - hw && z < Math.max(r.z1, r.z2) + hw) return true;
  }
  for (const p of PLAZAS) if (Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.d / 2 + m) return true;
  if (Math.hypot(x - RING.x, z - RING.z) < RING.rOut + m + 3) return true;
  for (const k of keepOut) if (x > k.x0 - m && x < k.x1 + m && z > k.z0 - m && z < k.z1 + m) return true;
  return false;
}

export function buildVegetation(scene) {
  const group = new THREE.Group(); group.name = 'vegetacao';
  const rnd = mulberry32(2026), nz = makeNoise(303);

  // palmeiras-imperiais dos dois lados da avenida (com vão nos cruzamentos)
  for (let z = 104; z <= 266; z += 12) {
    if (Math.abs(z - 128) < 9 || Math.abs(z - 215) < 9) continue;
    plant('imperial', -11.6, z); plant('imperial', 11.6, z);
  }
  // cinturão verde junto ao muro + bosques espalhados nos gramados
  const S = 8.5;
  for (let x = SITE.minX + 4; x < SITE.maxX - 3; x += S) for (let z = SITE.minZ + 4; z < SITE.maxZ - 3; z += S) {
    const px = x + (rnd() - 0.5) * S * 0.9, pz = z + (rnd() - 0.5) * S * 0.9;
    const edge = Math.min(px - SITE.minX, SITE.maxX - px, pz - SITE.minZ, SITE.maxZ - pz);
    if (blocked(px, pz, 4)) continue;
    const dens = fbmW(nz, px / 70, pz / 70, 3);
    const belt = edge < 16;
    if (belt ? rnd() < 0.82 : dens > 0.12 && rnd() < 0.55 + dens) plant('broad', px, pz);
    else if (!belt && dens > -0.05 && rnd() < 0.08) plant('shrub', px, pz);
  }

  // ---------- malhas ----------
  const variants = [broadleafTree(11), broadleafTree(23), broadleafTree(37)];
  const broad = plants.broad.map(p => {
    const s = p.s ?? 0.85 + rnd() * 0.7;
    const r = rnd();
    const color = p.color ?? (r < 0.07 ? FLOWER.flamboyant : r < 0.12 ? FLOWER.quaresmeira : r < 0.14 ? FLOWER.ipe : GREENS[(rnd() * GREENS.length) | 0]);
    return { x: p.x, y: hillH(p.x, p.z) - 0.05, z: p.z, s, ry: rnd() * Math.PI * 2, color, v: (rnd() * 3) | 0 };
  });
  variants.forEach((v, i) => {
    const list = broad.filter(t => t.v === i);
    if (!list.length) return;
    group.add(instanced(v.trunk, M.bark, list.map(({ color, ...t }) => t)));
    group.add(instanced(v.crown, M.leaves, list));
  });
  const shrubs = plants.shrub.map(p => {
    const s = p.s ?? 0.35 + rnd() * 0.25; // copa sem tronco, enterrada até a base
    return { x: p.x, y: (p.y ?? hillH(p.x, p.z)) - 2.2 * s, z: p.z, s, ry: rnd() * 6.3, color: p.color ?? GREENS[(rnd() * GREENS.length) | 0] };
  });
  if (shrubs.length) group.add(instanced(variants[1].crown, M.leaves, shrubs));

  for (const kind of ['imperial', 'california']) {
    const list = plants[kind].map(p => ({ x: p.x, y: (p.y ?? hillH(p.x, p.z)) - 0.05, z: p.z, s: p.s ?? 0.9 + rnd() * 0.22, ry: rnd() * Math.PI * 2 }));
    if (!list.length) continue;
    const pm = palmTree(kind, kind === 'imperial' ? 5 : 9);
    group.add(instanced(pm.trunk, kind === 'imperial' ? M.palmTrunk : M.palmTrunk2, list));
    group.add(instanced(pm.crown, M.frond, list.map(t => ({ ...t, color: kind === 'imperial' ? '#7da24a' : '#86a457' }))));
    if (pm.extra) group.add(instanced(pm.extra, VC.matte, list));
  }

  // sombra de contato (escurece o chão sob as copas)
  const blob = new THREE.PlaneGeometry(1, 1); blob.rotateX(-Math.PI / 2);
  const blobs = broad.map(t => ({ x: t.x, y: t.y + 0.1, z: t.z, s: 5.5 * t.s }));
  group.add(instanced(blob, M.blob, blobs, { cast: false, receive: false }));
  group.children.forEach(m => { m.renderOrder = m.material === M.blob ? 1 : 0; });

  scene.add(group);
  return { group, count: broad.length + shrubs.length + plants.imperial.length + plants.california.length };
}
