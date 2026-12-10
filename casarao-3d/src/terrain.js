// Chão (terreno + morros de Taubaté + Serra da Mantiqueira ao fundo), vias, praças, muro,
// postes com poças de luz noturnas e bosques de eucalipto do Vale do Paraíba.
import * as THREE from 'three';
import { SITE, ROADS, RING, PLAZAS } from './layout.js';
import { M, VC } from './materials.js';
import { Builder, makeNoise, fbmW, smooth, planarUV, instanced, mulberry32, combine, boxGeo, paint } from './util.js';
import { lampPost, bollard } from './models.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const MIR = { x: 0, z: -228, r: 50, h: 10 };
const MEDIAN = [[98, 120], [136, 207], [223, 266]]; // canteiro central da avenida (vãos nos cruzamentos)
const nH = makeNoise(77), nC = makeNoise(91);

export function hillH(x, z) {
  const d = Math.hypot(x - MIR.x, z - MIR.z);
  if (d >= MIR.r) return 0;
  const t = 1 - d / MIR.r;
  return MIR.h * t * t * (3 - 2 * t);
}
function outside(x, z) { return Math.max(0, Math.abs(x) - 335, Math.abs(z) - 295); }
function terrainH(x, z) {
  const out = outside(x, z);
  if (out <= 0) return 0;
  const r = Math.hypot(x, z), a = Math.atan2(x, -z);
  let h = (fbmW(nH, x / 520 + 3, z / 520 + 7, 4) * 0.5 + 0.5) * 36 * smooth(25, 420, out);
  const north = Math.max(0, Math.cos(a)), south = Math.max(0, -Math.cos(a));
  const ridge = fbmW(nH, Math.cos(a) * 5 + 20, Math.sin(a) * 5 + r / 1400, 5) * 0.5 + 0.5;
  h += (north ** 1.4 * 480 + south ** 1.6 * 170 + 45) * (0.45 + ridge * 0.95) * smooth(1700, 5400, r);
  return h;
}
export function groundColor(x, z, h, col) {
  const out = outside(x, z);
  const v = fbmW(nC, x / 140, z / 140, 3) * 0.1;
  if (out <= 0) { // gramado: manchas mais secas e mais escuras
    const dry = Math.max(0, fbmW(nC, x / 60 + 17, z / 60 - 5, 3)) * 0.35;
    col.setRGB(0.9 + v + dry * 0.45, 0.93 + v + dry * 0.08, 0.86 + v - dry * 0.2); return col;
  }
  const p = fbmW(nC, x / 380 + 9, z / 380, 4);
  const pasture = new THREE.Color(1.1 + v, 1.04 + v, 0.72);
  const green = new THREE.Color(0.86 + v, 0.97 + v, 0.68);
  const forest = new THREE.Color(0.42, 0.56, 0.38);
  col.copy(pasture).lerp(green, smooth(-0.2, 0.2, p));
  col.lerp(forest, smooth(0.18, 0.4, p) * 0.9);
  col.lerp(forest, smooth(60, 260, h) * 0.85);
  col.lerp(new THREE.Color(1, 1, 1), 1 - smooth(0, 40, out));
  return col;
}

export function buildTerrain(scene) {
  const group = new THREE.Group(); group.name = 'terreno';
  // ---------- terreno em malha polar (denso no centro, raro na serra) ----------
  const radii = [0.5];
  for (let r = 20; r <= 460; r += 20) radii.push(r);
  while (radii[radii.length - 1] < 7200) radii.push(radii[radii.length - 1] * 1.11);
  const SEG = 256, nv = radii.length * SEG;
  const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), c = new THREE.Color();
  radii.forEach((r, i) => {
    for (let s = 0; s < SEG; s++) {
      const a = (s / SEG) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, h = terrainH(x, z), k = (i * SEG + s) * 3;
      pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;
      groundColor(x, z, h, c); col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
  });
  const idx = [];
  for (let i = 0; i < radii.length - 1; i++) for (let s = 0; s < SEG; s++) {
    const a = i * SEG + s, b = i * SEG + ((s + 1) % SEG), cc = (i + 1) * SEG + s, d = (i + 1) * SEG + ((s + 1) % SEG);
    idx.push(a, b, cc, b, d, cc); // sentido anti-horário visto de cima (normal para cima)
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  tg.setIndex(idx); planarUV(tg, 6); tg.computeVertexNormals();
  const ground = new THREE.Mesh(tg, M.ground);
  ground.receiveShadow = true; ground.name = 'chao';
  group.add(ground);

  // morro do mirante (malha fina por cima do chão)
  const hg = new THREE.RingGeometry(0.01, MIR.r + 1, 72, 26);
  hg.rotateX(-Math.PI / 2); hg.translate(MIR.x, 0, MIR.z);
  const hp = hg.attributes.position, hc = new Float32Array(hp.count * 3);
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), z = hp.getZ(i);
    hp.setY(i, hillH(x, z) + 0.04);
    groundColor(x, z, 0, c); hc.set([c.r, c.g, c.b], i * 3);
  }
  hg.setAttribute('color', new THREE.BufferAttribute(hc, 3));
  planarUV(hg, 6); hg.computeVertexNormals();
  const hill = new THREE.Mesh(hg, M.ground); hill.receiveShadow = true; hill.castShadow = true;
  group.add(hill);

  // ---------- vias ----------
  const b = new Builder();
  // faixa de piso entre dois pontos; acompanha o morro do mirante quando passa por ele
  const strip = (mat, x1, z1, x2, z2, w, y, ext = 0) => {
    const L = Math.hypot(x2 - x1, z2 - z1) + ext * 2, g = new THREE.PlaneGeometry(w, L, 1, Math.max(1, Math.ceil(L / 4)));
    g.rotateX(-Math.PI / 2); g.rotateY(Math.atan2(x2 - x1, z2 - z1));
    g.translate((x1 + x2) / 2, y, (z1 + z2) / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, y + hillH(p.getX(i), p.getZ(i)));
    g.computeVertexNormals(); planarUV(g, mat.userData.uvs || 4);
    return b.add(mat, g);
  };
  const dash = (x1, z1, x2, z2, off = 0) => {
    const L = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / L, uz = (z2 - z1) / L;
    for (let s = 12; s < L - 12; s += 9) {
      const g = new THREE.PlaneGeometry(0.14, 3); g.rotateX(-Math.PI / 2); g.rotateY(Math.atan2(ux, uz));
      g.translate(x1 + ux * s - uz * off, 0.05, z1 + uz * s + ux * off);
      b.add(M.slab, g);
    }
  };
  for (const r of ROADS) {
    if (r.tipo === 'terra') strip(M.dirt, r.x1, r.z1, r.x2, r.z2, r.w, 0.03, r.w / 2);
    else if (r.tipo === 'pedra') strip(M.pavers, r.x1, r.z1, r.x2, r.z2, r.w, 0.05, r.w / 2);
    else {
      strip(M.asphalt, r.x1, r.z1, r.x2, r.z2, r.w, 0.035, r.w / 2);
      if (r.tipo === 'avenida') { dash(r.x1, r.z1, r.x2, r.z2, 5.5); dash(r.x1, r.z1, r.x2, r.z2, -5.5); }
      else dash(r.x1, r.z1, r.x2, r.z2, 0);
    }
  }
  strip(M.asphalt, 0, 276, 0, 284, 18, 0.035);
  strip(M.asphalt, -2600, 288, 2600, 288, 10, 0.03);
  dash(-2600, 288, 2600, 288, 0);
  // canteiro central da avenida (interrompido nos cruzamentos)
  for (const [z0, z1] of MEDIAN) {
    b.box(M.stone, 4.2, 0.22, z1 - z0, 0, 0, (z0 + z1) / 2);
    b.floor(M.lawn, 3.8, z1 - z0 - 0.4, 0, 0.225, (z0 + z1) / 2);
  }
  // rotatória
  const rg = new THREE.RingGeometry(RING.rIn, RING.rOut, 96, 1); rg.rotateX(-Math.PI / 2); rg.translate(RING.x, 0.036, RING.z);
  planarUV(rg, 6); b.add(M.asphalt, rg);
  b.cyl(M.stone, RING.rIn, RING.rIn, 0.3, RING.x, 0, RING.z, 64, { open: true });
  const isl = new THREE.CircleGeometry(RING.rIn, 64); isl.rotateX(-Math.PI / 2); isl.translate(RING.x, 0.3, RING.z); planarUV(isl, 6); b.add(M.lawn, isl);
  for (let i = 0; i < 40; i += 2) {
    const a = (i / 40) * Math.PI * 2, g = new THREE.PlaneGeometry(0.14, 2.2);
    g.rotateX(-Math.PI / 2); g.rotateY(-a); g.translate(RING.x + Math.cos(a) * 20, 0.05, RING.z + Math.sin(a) * 20);
    b.add(M.slab, g);
  }
  // praças de pedra
  for (const p of PLAZAS) if (p.tipo !== 'deck') { const g = new THREE.PlaneGeometry(p.w, p.d); g.rotateX(-Math.PI / 2); g.translate(p.x, 0.05, p.z); planarUV(g, 4); b.add(M.pavers, g); }

  // ---------- muro do perímetro com pilares ----------
  const wallSeg = (x1, z1, x2, z2) => {
    const L = Math.hypot(x2 - x1, z2 - z1), ry = -Math.atan2(z2 - z1, x2 - x1);
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    b.box(M.stucco, L, 2.6, 0.35, cx, 0, cz, ry);
    b.box(M.limestone, L, 0.12, 0.5, cx, 2.6, cz, ry);
    const n = Math.max(1, Math.round(L / 25));
    for (let i = 0; i <= n; i++) b.box(M.stone, 0.8, 3.0, 0.8, x1 + (x2 - x1) * i / n, 0, z1 + (z2 - z1) * i / n);
  };
  wallSeg(SITE.minX, SITE.minZ, SITE.maxX, SITE.minZ);
  wallSeg(SITE.minX, SITE.minZ, SITE.minX, SITE.maxZ);
  wallSeg(SITE.maxX, SITE.minZ, SITE.maxX, SITE.maxZ);
  wallSeg(SITE.minX, SITE.maxZ, -19, SITE.maxZ);
  wallSeg(19, SITE.maxZ, SITE.maxX, SITE.maxZ);
  b.build(group, { cast: false });
  group.children.forEach(m => { if (m.material === M.stucco || m.material === M.stone || m.material === M.limestone) m.castShadow = true; });

  // ---------- postes e balizadores ----------
  const lamps = [], bolls = [];
  const lp = lampPost(7), bl = bollard();
  for (const r of ROADS) {
    if (r.tipo === 'terra') continue;
    const L = Math.hypot(r.x2 - r.x1, r.z2 - r.z1), ux = (r.x2 - r.x1) / L, uz = (r.z2 - r.z1) / L;
    if (r.tipo === 'pedra') {
      for (let s = 4; s < L - 2; s += 9) for (const sd of [-1, 1]) {
        const x = r.x1 + ux * s - uz * sd * (r.w / 2 + 0.5), z = r.z1 + uz * s + ux * sd * (r.w / 2 + 0.5);
        bolls.push({ x, y: hillH(x, z), z });
      }
      continue;
    }
    if (r.tipo === 'avenida') continue;
    for (let s = 14; s < L - 6; s += 30) {
      const x = r.x1 + ux * s + uz * (r.w / 2 + 0.9), z = r.z1 + uz * s - ux * (r.w / 2 + 0.9);
      lamps.push({ x, z, ry: Math.atan2(-ux, -uz) }); // braço virado para a pista
    }
  }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; lamps.push({ x: RING.x + Math.cos(a) * (RING.rOut + 1.2), z: RING.z + Math.sin(a) * (RING.rOut + 1.2), ry: -a + Math.PI }); }
  // avenida: postes duplos no canteiro central (braços para as duas pistas)
  for (const [z0, z1] of MEDIAN) for (let z = z0 + 5; z <= z1 - 4; z += 22) lamps.push({ x: 0, z, ry: 0 }, { x: 0, z, ry: Math.PI });
  group.add(instanced(lp.pole, M.frame, lamps.map(l => ({ x: l.x, z: l.z, ry: l.ry })), { receive: false }));
  group.add(instanced(lp.lens, M.lamp, lamps.map(l => ({ x: l.x, z: l.z, ry: l.ry })), { cast: false, receive: false }));
  const pool = new THREE.PlaneGeometry(1, 1); pool.rotateX(-Math.PI / 2);
  const pools = lamps.map(l => ({ x: l.x + Math.cos(l.ry) * lp.headX * 1.0, y: 0.07, z: l.z - Math.sin(l.ry) * lp.headX, s: 13 }));
  pools.push(...bolls.map(p => ({ x: p.x, y: p.y + 0.08, z: p.z, s: 3.2 })));
  group.add(instanced(pool, M.lightPool, pools, { cast: false, receive: false }));
  group.add(instanced(bl.pole, M.frame, bolls, { receive: false }));
  group.add(instanced(bl.lens, M.lamp, bolls, { cast: false, receive: false }));

  // ---------- bosques de eucalipto e árvores das fazendas vizinhas ----------
  const rnd = mulberry32(404), euc = [], natives = [];
  for (let k = 0; k < 26000 && euc.length < 1900; k++) {
    const a = rnd() * Math.PI * 2, r = 470 + Math.pow(rnd(), 0.8) * 1500, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (outside(x, z) < 30 || Math.abs(z - 288) < 16) continue;
    const m = fbmW(nC, x / 260 + 40, z / 260 - 13, 3);
    if (m > 0.16) euc.push({ x, y: terrainH(x, z) - 0.3, z, s: 0.8 + rnd() * 0.5, ry: rnd() * 6.3, color: new THREE.Color().setHSL(0.26 + rnd() * 0.05, 0.25, 0.2 + rnd() * 0.07) });
    else if (m < -0.25 && rnd() < 0.08) natives.push({ x, y: terrainH(x, z) - 0.2, z, s: 0.9 + rnd() * 0.9, ry: rnd() * 6.3, color: new THREE.Color().setHSL(0.25 + rnd() * 0.06, 0.35, 0.27 + rnd() * 0.1) });
  }
  const eT = new THREE.CylinderGeometry(0.12, 0.2, 16, 5); eT.translate(0, 8, 0);
  const eC = new THREE.IcosahedronGeometry(1, 1); eC.scale(2.6, 6.2, 2.6); eC.translate(0, 17, 0);
  // deforma a copa pela posição (vértices repetidos andam juntos: sem rachaduras)
  const jit = (g0, amt, seed) => {
    g0.deleteAttribute('uv'); g0.deleteAttribute('normal');
    const g = mergeVertices(g0), p = g.attributes.position, nz = makeNoise(seed);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + nz(x * 0.9 + z * 0.37 + 40, y * 0.5 + z * 0.8 + 40) * amt;
      p.setXYZ(i, x * k, y * (1 + (k - 1) * 0.5), z * k);
    }
    g.computeVertexNormals(); return g;
  };
  const eCrown = jit(eC, 0.35, 7);
  const farLeaf = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  const farBark = new THREE.MeshStandardMaterial({ color: 0xc8beb0, roughness: 0.9 });
  const noCol = (l) => l.map(({ color, ...t }) => t);
  group.add(instanced(eT, farBark, noCol(euc), { cast: false }));
  group.add(instanced(eCrown, farLeaf, euc, { cast: false }));
  const nC2 = jit(Object.assign(new THREE.IcosahedronGeometry(1, 1)).scale(4.5, 3.4, 4.5).translate(0, 6.5, 0), 0.3, 9);
  const nT = new THREE.CylinderGeometry(0.2, 0.35, 5, 5); nT.translate(0, 2.5, 0);
  group.add(instanced(nT, farBark, noCol(natives), { cast: false }));
  group.add(instanced(nC2, farLeaf, natives, { cast: false }));

  scene.add(group);
  return { group, lamps };
}

export function heightAt(x, z) { return outside(x, z) > 0 ? terrainH(x, z) : hillH(x, z); }
