// Capela Nossa Senhora Aparecida (colonial paulista: branca, barrado azul, telhado de barro e torre),
// Praça das Fontes (jatos dançantes coloridos à noite) e Fonte Monumental da rotatória.
import * as THREE from 'three';
import { AREAS, RING } from '../layout.js';
import { M, VC, solid } from '../materials.js';
import { Builder, instanced } from '../util.js';
import { sign, benches, planter, rim, gable } from './kit.js';
import { waterSurface, fountainJets, ringJets } from '../water.js';
import { plant, block } from '../vegetation.js';
import { world } from './world.js';

const A = Object.fromEntries(AREAS.map(a => [a.id, a]));
const AZUL = solid(0x1f4f8f, 0.55), TELHA = solid(0x9b4a2c, 0.85), OURO = solid(0xc9a14a, 0.35, 0.8), BRONZE = solid(0x6b4a2a, 0.4, 0.8);

export function buildCapela(scene) {
  const g = new THREE.Group(); g.name = 'capela';
  const b = new Builder();
  // ---------- capela ----------
  const x0 = -94, x1 = -66, z0 = 122, z1 = 134, H = 7, cz = (z0 + z1) / 2;
  b.span(M.stone, x0 - 0.8, 0, z0 - 0.8, x1 + 1.6, 0.45, z1 + 0.8, 3);                     // embasamento
  b.span(M.stucco, x0, 0.45, z0, x1, H, z1, 4);
  b.span(AZUL, x0 - 0.04, 0.45, z0 - 0.04, x1 + 0.04, 1.35, z1 + 0.04);                    // barrado azul
  for (const x of [x0, x1]) for (const z of [z0, z1]) b.span(AZUL, x - 0.25, 0.45, z - 0.25, x + 0.25, H + 0.1, z + 0.25); // cunhais
  b.span(AZUL, x0 - 0.15, H - 0.35, z0 - 0.15, x1 + 0.15, H, z1 + 0.15);                   // cimalha
  // telhado de duas águas (cumeeira no eixo x)
  const rh = 3.6, half = (z1 - z0) / 2 + 0.7, slope = Math.atan2(rh, half), wid = Math.hypot(half, rh) + 0.1;
  for (const s of [-1, 1]) b.boxR(TELHA, x1 - x0 + 1.4, 0.22, wid, (x0 + x1) / 2, H + rh / 2 + 0.05, cz + s * half / 2, s * slope, 0, 0);
  gable(b, M.stucco, x1 - 0.2, H, cz, z1 - z0, rh, 0.4, Math.PI / 2);
  gable(b, M.stucco, x0 + 0.2, H, cz, z1 - z0, rh, 0.4, Math.PI / 2);
  // fachada (leste): porta, nicho com a imagem, óculo e cruz
  b.span(AZUL, x1, 0.45, cz - 1.7, x1 + 0.18, 5.2, cz + 1.7);
  b.span(M.woodDark, x1 + 0.05, 0.45, cz - 1.3, x1 + 0.22, 4.7, cz + 1.3);
  b.span(AZUL, x1, 5.6, cz - 0.9, x1 + 0.16, 7.6, cz + 0.9);
  b.span(solid(0x14213a, 0.8), x1 + 0.12, 5.75, cz - 0.7, x1 + 0.2, 7.45, cz + 0.7);           // fundo do nicho
  // imagem de Nossa Senhora Aparecida: manto azul em triângulo, rosto escuro, coroa dourada
  const manto = new THREE.ConeGeometry(0.42, 1.15, 16); manto.translate(x1 + 0.45, 6.35, cz); b.add(AZUL, manto);
  b.sphere(solid(0x3a2418, 0.6), 0.14, x1 + 0.45, 7.02, cz, { ws: 10, hs: 8 });
  b.cyl(OURO, 0.16, 0.12, 0.16, x1 + 0.45, 7.12, cz, 10);
  b.cyl(OURO, 0.72, 0.72, 0.06, x1 + 0.3, 6.3, cz, 24, { rz: Math.PI / 2, center: true, open: true });
  b.cyl(AZUL, 0.7, 0.7, 0.16, x1 + 0.02, H + 1.6, cz, 24, { rz: Math.PI / 2, center: true });  // óculo
  b.cyl(solid(0x1b2c44, 0.1, 0.4), 0.52, 0.52, 0.2, x1 + 0.04, H + 1.6, cz, 24, { rz: Math.PI / 2, center: true });
  b.span(OURO, x1 - 0.3, H + rh, cz - 0.07, x1 - 0.16, H + rh + 1.6, cz + 0.07);                  // cruz
  b.span(OURO, x1 - 0.3, H + rh + 1.0, cz - 0.5, x1 - 0.16, H + rh + 1.14, cz + 0.5);
  // janelas laterais
  for (let x = x0 + 3.5; x < x1 - 2; x += 4.6) for (const [z, d] of [[z0, -1], [z1, 1]]) {
    b.span(AZUL, x - 0.75, 2.4, z + d * 0.02 - 0.08, x + 0.75, 5.4, z + d * 0.02 + 0.08);
    b.span(M.glassDark, x - 0.55, 2.6, z + d * 0.1 - 0.05, x + 0.55, 5.2, z + d * 0.1 + 0.05);
  }
  // torre sineira (canto nordeste)
  const tx = -66.2, tz = z0 + 1.6, TH = 15;
  b.span(M.stucco, tx - 2, 0.45, tz - 2, tx + 2, TH, tz + 2, 4);
  b.span(AZUL, tx - 2.06, 0.45, tz - 2.06, tx + 2.06, 1.35, tz + 2.06);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.span(AZUL, tx + sx * 2 - 0.22, 0.45, tz + sz * 2 - 0.22, tx + sx * 2 + 0.22, TH + 0.1, tz + sz * 2 + 0.22);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ox = tx + dx * 2.02, oz = tz + dz * 2.02;
    b.span(solid(0x101418, 0.9), ox - (dz ? 0.8 : 0.06), 11.2, oz - (dx ? 0.8 : 0.06), ox + (dz ? 0.8 : 0.06), 13.6, oz + (dx ? 0.8 : 0.06));
  }
  b.cyl(BRONZE, 0.25, 0.6, 1.0, tx, 11.6, tz, 14);
  const pyr = new THREE.ConeGeometry(3.1, 3.2, 4); pyr.rotateY(Math.PI / 4); pyr.translate(tx, TH + 1.6, tz); b.add(TELHA, pyr);
  b.span(OURO, tx - 0.07, TH + 3.1, tz - 0.07, tx + 0.07, TH + 4.6, tz + 0.07);
  b.span(OURO, tx - 0.07, TH + 4.0, tz - 0.45, tx + 0.07, TH + 4.12, tz + 0.45);
  world.solid(x0 - 0.8, z0 - 0.8, x1 + 0.4, z1 + 0.8); world.solid(tx - 2, tz - 2, tx + 2, tz + 2);
  sign(g, 'CAPELA NOSSA SENHORA APARECIDA', { x: x1 + 0.2, y: H - 0.17, z: cz, ry: Math.PI / 2, h: 0.32, fg: '#ffffff', glowAmt: 0.8 });
  // cruzeiro no adro e bancos
  b.span(M.stone, -52.5, 0, 136.5, -49.5, 0.8, 139.5, 3);
  b.span(M.woodDark, -51.25, 0.8, 137.75, -50.75, 6.8, 138.25); b.span(M.woodDark, -52.6, 4.8, 137.75, -49.4, 5.3, 138.25);
  world.solid(-52.5, 136.5, -49.5, 139.5);
  benches(g, [-58, -44, -30, -16].flatMap(x => [{ x, z: 121.5 }, { x, z: 134.5, ry: Math.PI }]));
  for (const x of [-60, -12]) for (const z of [119, 137]) plant('imperial', x, z, { s: 0.8 });
  block(x0 - 4, z0 - 6, -8, z1 + 6);

  // ---------- Praça das Fontes ----------
  const F = A.fontes, fx0 = F.x - 16, fx1 = F.x + 16, fz0 = F.z - 8, fz1 = F.z + 8;
  rim(b, M.limestone, fx0, fz0, fx1, fz1, 0, 0.55, 0.6, 2);
  b.floor(M.poolTile, 32, 16, F.x, 0.02, F.z, 2);
  waterSurface(b, 'fonte', { x: F.x, y: 0.4, z: F.z, w: 32, d: 16 });
  world.solid(fx0 - 0.6, fz0 - 0.6, fx1 + 0.6, fz1 + 0.6);
  const cores = [0x2f7bff, 0xff3fa8, 0xffc23a, 0x29e0c9, 0x9b5cff, 0xff6a2a, 0x3ad06a];
  const jets = [];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) {
    const x = fx0 + 3.2 + i * 3.2, z = F.z + (j - 1) * 4;
    jets.push({ x, y: 0.42, z, dy: 1, v: j === 1 ? 10.5 : 8, n: 90, spread: 0.03, color: cores[(i + j) % cores.length], size: 0.24, dance: i * 0.55 + j * 1.3 });
  }
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
    jets.push({ x: fx0 + 2 + i * 2.55, y: 0.5, z: F.z + s * 7.4, dx: 0, dy: 1, dz: -s * 0.5, v: 6.5, n: 50, color: cores[(i + 3) % cores.length], size: 0.2, dance: i * 0.4 });
  }
  g.add(fountainJets(jets, { dance: true }));
  // luzes submersas (acendem à noite)
  for (let i = 0; i < 9; i++) b.cyl(M.lampCool, 0.25, 0.25, 0.04, fx0 + 3.2 + i * 3.2, 0.03, F.z, 12);
  benches(g, [-20, -10, 10, 20].flatMap(dx => [{ x: F.x + dx, z: F.z - 16 }, { x: F.x + dx, z: F.z + 16, ry: Math.PI }]));
  for (const [x, z] of [[F.x - 24, F.z - 18], [F.x + 24, F.z - 18], [F.x - 24, F.z + 18], [F.x + 24, F.z + 18]]) plant('california', x, z);
  for (const dx of [-22, 22]) planter(b, F.x + dx, F.z, 3, 10, 0.55);
  block(F.x - 28, F.z - 22, F.x + 28, F.z + 22);

  // ---------- Fonte Monumental (rotatória) ----------
  const fy = 0.3, R = 11;
  b.cyl(M.limestone, R + 0.6, R + 0.6, 0.75, RING.x, fy, RING.z, 64, { open: true });
  const lip = new THREE.RingGeometry(R, R + 0.6, 64, 1); lip.rotateX(-Math.PI / 2); lip.translate(RING.x, fy + 0.75, RING.z); b.add(M.limestone, lip);
  const fl = new THREE.CircleGeometry(R, 64); fl.rotateX(-Math.PI / 2); fl.translate(RING.x, fy + 0.02, RING.z); b.add(M.poolTile, fl);
  waterSurface(b, 'fonte', { x: RING.x, y: fy + 0.6, z: RING.z, r: R });
  b.cyl(M.limestone, 2.6, 3.2, 1.6, RING.x, fy, RING.z, 32);
  b.cyl(M.limestone, 2.8, 0.7, 0.7, RING.x, fy + 2.6, RING.z, 32);
  b.cyl(M.limestone, 0.5, 0.6, 1.2, RING.x, fy + 1.6, RING.z, 16);
  b.cyl(M.limestone, 1.4, 0.35, 0.45, RING.x, fy + 4.2, RING.z, 24);
  b.cyl(M.limestone, 0.28, 0.32, 1.3, RING.x, fy + 3.1, RING.z, 12);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.cyl(M.lamp, 0.22, 0.22, 0.04, RING.x + Math.cos(a) * 6, fy + 0.04, RING.z + Math.sin(a) * 6, 10); }
  const mj = [{ x: RING.x, y: fy + 4.65, z: RING.z, dy: 1, v: 13, n: 260, spread: 0.02, color: 0xfff2d0, size: 0.28 }];
  mj.push(...ringJets({ x: RING.x, y: fy + 0.65, z: RING.z, r: 9.2, count: 24, out: -0.38, v: 7.2, n: 55, color: 0xbfe6ff, size: 0.2 }));
  mj.push(...ringJets({ x: RING.x, y: fy + 3.3, z: RING.z, r: 2.6, count: 12, out: 0.55, up: 0.6, v: 3.2, n: 40, color: 0xfff2d0, size: 0.18 }));
  g.add(fountainJets(mj));
  world.round(RING.x, RING.z, R + 0.6);

  b.build(g);
  scene.add(g);
  world.pinY.capela = 20; world.pinY.fontes = 8; world.pinY.fonte = 14;
  world.walkStart.capela = { x: -48, z: 128, lx: -80, lz: 128 };
  world.walkStart.fontes = { x: F.x, z: F.z + 14, lx: F.x, lz: F.z };
  world.walkStart.fonte = { x: 0, z: 92, lx: 0, lz: 70 };
  return g;
}
