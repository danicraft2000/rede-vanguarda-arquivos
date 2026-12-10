// Emissoras "TV Vanguarda" de Taubaté e de São José dos Campos (homenagem de fã: só o nome em
// letras simples, sem logotipo): prédio de escritórios envidraçado, bloco de estúdio escuro com
// telão "AO VIVO", antenas parabólicas, vans de externa, heliponto e torres de transmissão
// treliçadas vermelho e branco com balizadores que piscam à noite.
import * as THREE from 'three';
import { AREAS, TOWERS } from '../layout.js';
import { M, VC, solid } from '../materials.js';
import { Builder, paint } from '../util.js';
import { glassBox, glassRail, sign, planter, fenceRect } from './kit.js';
import { plant, block } from '../vegetation.js';
import { world } from './world.js';

const A = Object.fromEntries(AREAS.map(a => [a.id, a]));
const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _q = new THREE.Quaternion();

// Barra cilíndrica entre dois pontos (cor por vértice).
function strut(b, hex, ax, ay, az, bx, by, bz, r) {
  _d.set(bx - ax, by - ay, bz - az); const L = _d.length(); _d.divideScalar(L);
  const geo = new THREE.CylinderGeometry(r, r, L, 5, 1, true);
  _q.setFromUnitVectors(_up, _d); geo.applyQuaternion(_q);
  geo.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return b.add(VC.satin, paint(geo, hex));
}

// Torre treliçada de 4 pernas, pintada em faixas vermelho/branco (sinalização aeronáutica).
function lattice(b, x, z, H) {
  const base = H * 0.09, top = 1.5, n = Math.round(H / 4);
  const half = (y) => (base + (top - base) * (y / H)) / 2;
  const band = (y) => (Math.floor((y / H) * 7) % 2 ? '#f2f2ee' : '#c92a26');
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < n; i++) {
    const y0 = (i * H) / n, y1 = ((i + 1) * H) / n, h0 = half(y0), h1 = half(y1), col = band((y0 + y1) / 2);
    for (let k = 0; k < 4; k++) {
      const [sx, sz] = C[k], [tx, tz] = C[(k + 1) % 4];
      strut(b, col, x + sx * h0, y0, z + sz * h0, x + sx * h1, y1, z + sz * h1, 0.15 - 0.09 * (y0 / H));
      strut(b, col, x + sx * h1, y1, z + sz * h1, x + tx * h1, y1, z + tz * h1, 0.045);
      strut(b, col, x + sx * h0, y0, z + sz * h0, x + tx * h1, y1, z + tz * h1, 0.04);
      strut(b, col, x + tx * h0, y0, z + tz * h0, x + sx * h1, y1, z + sz * h1, 0.04);
    }
  }
  for (const [sx, sz] of C) b.box(M.concrete, 1.4, 0.6, 1.4, x + sx * half(0), 0, z + sz * half(0));
  // mastro com antenas de painel e plataforma
  b.vcyl(VC.satin, '#c92a26', 0.12, 0.17, 11, x, H, z, 8);
  b.vbox(VC.metal, '#9aa1a8', top + 0.8, 0.1, top + 0.8, x, H, z);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    b.vbox(VC.satin, '#e8e8e4', 0.38, 1.7, 0.12, x + Math.cos(a) * 0.48, H + 1.4 + i * 2.7, z + Math.sin(a) * 0.48, -a + Math.PI / 2);
  }
  // parabólicas de enlace presas nas pernas
  for (const [hh, a] of [[H * 0.55, 0.6], [H * 0.42, 2.4]]) {
    const hw = half(hh), dx = Math.cos(a) * (hw + 0.6), dz = Math.sin(a) * (hw + 0.6);
    const d = new THREE.CylinderGeometry(0.9, 0.9, 0.45, 18); d.rotateX(Math.PI / 2); d.rotateY(-a + Math.PI / 2); d.translate(x + dx, hh, z + dz);
    b.add(VC.satin, paint(d, '#eef0f1'));
  }
  // balizadores (piscam à noite)
  const pts = [[x, H + 11.2, z]];
  for (const f of [1 / 3, 2 / 3]) for (const [sx, sz] of [C[0], C[2]]) pts.push([x + sx * (half(H * f) + 0.15), H * f, z + sz * (half(H * f) + 0.15)]);
  for (const [px, py, pz] of pts) b.sphere(M.redBeacon, 0.32, px, py, pz, { ws: 10, hs: 8 });
}

// Antena parabólica de solo (aponta para o norte, onde ficam os satélites vistos do Brasil).
function dish(b, mat, x, z, r, y = 0, ry = 0) {
  b.cyl(M.concrete, r * 0.7, r * 0.8, 0.3, x, y, z, 12);
  b.vcyl(VC.satin, '#d9dcdf', 0.16, 0.22, 1.4 + r * 0.35, x, y + 0.3, z, 10);
  const th = 0.62, R = r / Math.sin(th);
  const cap = new THREE.SphereGeometry(R, 26, 5, 0, Math.PI * 2, 0, th);
  cap.rotateX(Math.PI); cap.translate(0, R, 0);
  const tilt = -(Math.PI / 2 - 0.95);
  cap.rotateX(tilt); cap.rotateY(ry); cap.translate(x, y + 1.7 + r * 0.35, z);
  b.add(mat, cap);
  const st = Math.sin(tilt), by = y + 1.7 + r * 0.35;
  const fx = x + st * Math.sin(ry) * r * 0.95, fy = by + Math.cos(tilt) * r * 0.95, fz = z + st * Math.cos(ry) * r * 0.95;
  strut(b, '#9aa1a8', x, by, z, fx, fy, fz, 0.035);
  b.vbox(VC.satin, '#5a6066', 0.18, 0.22, 0.18, fx, fy - 0.1, fz);
  world.round(x, z, r * 0.8);
}

// Van de transmissão externa (baú branco com faixas, antena no teto).
function obVan(b, x, z, ry, cor) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  let [px, pz] = P(-0.6, 0); b.vbox(VC.gloss, '#f4f5f2', 5.2, 2.3, 2.2, px, 0.45, pz, ry);
  [px, pz] = P(2.55, 0); b.vbox(VC.gloss, '#f4f5f2', 1.5, 1.5, 2.15, px, 0.45, pz, ry);
  [px, pz] = P(3.29, 0); b.vbox(VC.gloss, '#1c2830', 0.06, 0.7, 1.9, px, 1.25, pz, ry);
  [px, pz] = P(-0.6, 0); b.vbox(VC.satin, cor, 5.22, 0.35, 2.22, px, 1.25, pz, ry);
  for (const lx of [-2.3, 2.3]) for (const lz of [-1, 1]) { [px, pz] = P(lx, lz); b.vcyl(VC.matte, '#1a1a1a', 0.42, 0.42, 0.3, px, 0.42, pz, 12, { rx: Math.PI / 2, ry, center: true }); }
  [px, pz] = P(-1.2, 0); b.vcyl(VC.satin, '#e8e8e4', 0.6, 0.6, 0.12, px, 2.95, pz, 16, { rx: -0.8, ry });
  [px, pz] = P(0.8, 0.6); b.vcyl(VC.metal, '#9aa1a8', 0.05, 0.07, 3.2, px, 2.75, pz, 6);
  world.solidBox(x, z, Math.abs(c) * 7 + Math.abs(s) * 2.4, Math.abs(s) * 7 + Math.abs(c) * 2.4);
}

function station(g, b, o) {
  const { ox0, ox1, oz0, oz1, floors, sx0, sx1, sz0, sz1, SH, city, door, heli } = o;
  const FH = 4, OH = floors * FH, STUDIO = solid(0x1f2a44, 0.55, 0.35), BAND = M.slab;
  // prédio de escritórios: vidro com faixas brancas em cada laje
  b.span(M.concrete, ox0 - 0.6, 0, oz0 - 0.6, ox1 + 0.6, 0.3, oz1 + 0.6, 4);
  glassBox(b, ox0, oz0, ox1, oz1, 0.3, OH - 0.3, { step: 1.6, transom: false, fin: 0.14 });
  for (let f = 1; f <= floors; f++) b.span(BAND, ox0 - 0.25, f * FH - 0.45, oz0 - 0.25, ox1 + 0.25, f * FH, oz1 + 0.25, 4);
  b.span(M.slab, ox0 - 1.2, OH, oz0 - 1.2, ox1 + 1.2, OH + 0.5, oz1 + 1.2, 4);
  b.span(M.roof, ox0 + 0.2, OH + 0.5, oz0 + 0.2, ox1 - 0.2, OH + 0.55, oz1 - 0.2, 2);
  glassRail(b, ox0 - 1, oz0 - 1, ox1 + 1, oz0 - 1, OH + 0.5); glassRail(b, ox0 - 1, oz1 + 1, ox1 + 1, oz1 + 1, OH + 0.5);
  glassRail(b, ox0 - 1, oz0 - 1, ox0 - 1, oz1 + 1, OH + 0.5); glassRail(b, ox1 + 1, oz0 - 1, ox1 + 1, oz1 + 1, OH + 0.5);
  // entrada com marquise
  b.span(M.slab, door - 5, 4.0, oz1, door + 5, 4.45, oz1 + 5.5, 4);
  b.span(M.lamp, door - 4.8, 3.97, oz1 + 0.5, door + 4.8, 4.0, oz1 + 5.3);
  for (const dx of [-4.4, 4.4]) { b.box(M.frame, 0.3, 4.0, 0.3, door + dx, 0, oz1 + 5.0); world.solidBox(door + dx, oz1 + 5.0, 0.4, 0.4); }
  // bloco do estúdio (escuro, sem janelas) com telão e nome
  b.span(STUDIO, sx0, 0, sz0, sx1, SH, sz1, 4);
  b.span(M.slab, sx0 - 0.4, SH, sz0 - 0.4, sx1 + 0.4, SH + 0.6, sz1 + 0.4, 4);
  const sw = Math.min(sx1 - sx0 - 4, 10), shh = sw * 9 / 16;
  b.box(M.frame, sw + 0.5, shh + 0.5, 0.25, (sx0 + sx1) / 2, 2.4, sz1 + 0.02);
  b.panel(M.screenTV, sw, shh, (sx0 + sx1) / 2, 2.65, sz1 + 0.16);
  sign(g, 'TV VANGUARDA', { x: (sx0 + sx1) / 2, y: SH - 1.5, z: sz1 + 0.05, h: 1.5, glowAmt: 1.6, fg: '#ffffff', font: '800 92px Manrope, "Segoe UI", sans-serif' });
  sign(g, city.toUpperCase(), { x: (sx0 + sx1) / 2, y: SH - 3.05, z: sz1 + 0.05, h: 1.0, glowAmt: 1.4, fg: '#9fd0ff', font: '700 100px Manrope, "Segoe UI", sans-serif' });
  // equipamentos no teto
  for (let i = 0; i < 3; i++) b.vbox(VC.metal, '#b7bcc1', 2.2, 1.2, 1.4, sx0 + 2 + i * 3, SH + 0.6, sz0 + 2);
  dish(b, o.dishMat, sx1 - 3, sz0 + 4, 1.4, SH + 0.6, 0.3);
  if (heli) {
    const hx = (ox0 + ox1) / 2, hz = (oz0 + oz1) / 2, HR = Math.min(ox1 - ox0, oz1 - oz0) / 2 - 2.2;
    b.cyl(M.concrete, HR, HR, 0.25, hx, OH + 0.5, hz, 40);
    const ring = new THREE.RingGeometry(HR - 1.1, HR - 0.7, 48); ring.rotateX(-Math.PI / 2); ring.translate(hx, OH + 0.79, hz); b.add(VC.satin, paint(ring, '#f2c230'));
    const Hs = [[-1.1, 0, 0.5, 4.2], [1.1, 0, 0.5, 4.2], [0, 0, 1.7, 0.5]];
    for (const [dx, dz, w, d] of Hs) b.vbox(VC.satin, '#f4f4f0', w, 0.03, d, hx + dx, OH + 0.76, hz + dz);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.sphere(M.lamp, 0.12, hx + Math.cos(a) * (HR - 0.3), OH + 0.8, hz + Math.sin(a) * (HR - 0.3), { ws: 8, hs: 6 }); }
  }
  world.solid(ox0, oz0, ox1, oz1); world.solid(sx0, sz0, sx1, sz1);
}

export function buildTV(scene) {
  const g = new THREE.Group(); g.name = 'emissoras';
  const b = new Builder();
  const DISH = new THREE.MeshStandardMaterial({ color: 0xeceeef, roughness: 0.45, side: THREE.DoubleSide });
  const TT = A['tv-taubate'], TS = A['tv-sjc'];

  // ---------- TV Vanguarda Taubaté ----------
  station(g, b, { ox0: -121, ox1: -97, oz0: -232, oz1: -217, floors: 3, sx0: -96, sx1: -79, sz0: -236, sz1: -215, SH: 14, city: 'Taubaté', door: -109, dishMat: DISH });
  b.floor(M.pavers, TT.w, 11, TT.x, 0.05, -211.5, 4);
  for (const x of [-117, -101]) dish(b, DISH, x, -236, 2.2, 0, (x + 109) * 0.03);
  obVan(b, -88, -209.5, 0, '#1f4f8f'); obVan(b, -80, -209.5, 0, '#c8102e');
  b.span(M.stone, -122, 0, -206.4, -110, 1.4, -205.4, 3);
  sign(g, 'TV Vanguarda · Taubaté', { x: -116, y: 0.72, z: -205.35, h: 0.62, glowAmt: 1, fg: '#ffffff' });
  world.solid(-122, -206.4, -110, -205.4);

  // ---------- TV Vanguarda São José dos Campos ----------
  station(g, b, { ox0: -239, ox1: -211, oz0: -232, oz1: -213, floors: 4, sx0: -209, sx1: -191, sz0: -234, sz1: -211, SH: 15, city: 'São José dos Campos', door: -225, heli: true, dishMat: DISH });
  b.floor(M.pavers, TS.w, 10, TS.x, 0.05, -208, 4);
  for (const x of [-236, -228, -220]) dish(b, DISH, x, -235.5, 2.0, 0, (x + 228) * 0.03);
  obVan(b, -204, -206, 0, '#1f4f8f'); obVan(b, -196, -206, 0, '#c8102e');
  b.span(M.stone, -241, 0, -202.4, -226, 1.4, -201.4, 3);
  sign(g, 'TV Vanguarda · São José dos Campos', { x: -233.5, y: 0.72, z: -201.35, h: 0.55, glowAmt: 1, fg: '#ffffff' });
  world.solid(-241, -202.4, -226, -201.4);

  // ---------- torres de transmissão ----------
  for (const t of TOWERS) {
    const base = t.h * 0.09, fs = base + 12;
    lattice(b, t.x, t.z, t.h);
    fenceRect(b, t.x, t.z, fs, fs, 2.4);
    world.solidBox(t.x, t.z, fs, fs);
    b.span(M.concrete, t.x + base / 2 + 1.2, 0, t.z - 2, t.x + base / 2 + 4.7, 2.8, t.z + 2, 4);
    b.span(M.slab, t.x + base / 2 + 1.0, 2.8, t.z - 2.2, t.x + base / 2 + 4.9, 3.0, t.z + 2.2, 4);
  }
  // balizadores piscando (duas piscadas por segundo e meio)
  let night = 0;
  world.hourFns.push((h, n) => { night = n; });
  world.updaters.push((dt, t) => { const on = (t % 1.5) < 0.75; M.redBeacon.emissiveIntensity = (0.5 + 7.5 * night) * (on ? 1 : 0.08); });

  for (const [x, z] of [[-124, -224], [-76, -228], [-243, -222], [-188, -226], [-60, -228], [-248, -232]]) plant('broad', x, z, { s: 0.8 });
  for (const t of [TT, TS]) block(t.x - t.w / 2 - 3, t.z - t.d / 2 - 3, t.x + t.w / 2 + 3, t.z + t.d / 2 + 6);
  for (const t of TOWERS) block(t.x - 9, t.z - 9, t.x + 13, t.z + 9);

  b.build(g);
  scene.add(g);
  world.pinY['tv-taubate'] = 22; world.pinY['tv-sjc'] = 24;
  world.walkStart['tv-taubate'] = { x: -109, z: -204, lx: -100, lz: -225 };
  world.walkStart['tv-sjc'] = { x: -222, z: -201, lx: -215, lz: -222 };
  return g;
}
