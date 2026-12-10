// Área de Esportes: 16 quadras (4 de futebol society, 4 de vôlei de praia, 4 de tênis e 4 de basquete),
// refletores que acendem à noite, arquibancadas, vestiário e, ao longo do caminho central,
// bebedouros e bancos de descanso com pergolados.
import * as THREE from 'three';
import { COURTS, VESTIARIO } from '../layout.js';
import { M, VC, solid } from '../materials.js';
import { T } from '../textures.js';
import { Builder, scaleUV } from '../util.js';
import { fenceRect, floodPoles, benches, drinkingFountains, pergola, sign, glassWall, planter } from './kit.js';
import { plant, block } from '../vegetation.js';
import { world } from './world.js';

export function buildEsportes(scene) {
  const g = new THREE.Group(); g.name = 'esportes';
  const b = new Builder();
  const NET = new THREE.MeshStandardMaterial({ map: T.chainlink, alphaTest: 0.35, side: THREE.DoubleSide, color: 0x1c1c1c, roughness: 0.8 });
  NET.userData.uvs = 0.3; NET.userData.cast = false;
  const WHITE = solid(0xf2f2ee, 0.45), RIM = solid(0xe0621f, 0.4, 0.4), POST = solid(0x2a2d30, 0.4, 0.6), RED = solid(0xc8202a, 0.5);
  const netPanel = (w, h, x, y, z, ry) => b.panel(NET, w, h, x, y, z, ry, NET.userData.uvs);
  const fit = (mat, w, d, x, y, z) => { const p = new THREE.PlaneGeometry(w, d); p.rotateX(-Math.PI / 2); p.translate(x, y, z); return b.add(mat, p); };
  const poles = [];
  const pole = (px, pz, cx, cz) => poles.push({ x: px, z: pz, ry: Math.atan2(cx - px, cz - pz) });
  const fenceSolid = (x0, z0, x1, z1) => { world.solid(x0 - 0.1, z0 - 0.1, x1 + 0.1, z0 + 0.1); world.solid(x0 - 0.1, z1 - 0.1, x1 + 0.1, z1 + 0.1); world.solid(x0 - 0.1, z0, x0 + 0.1, z1); world.solid(x1 - 0.1, z0, x1 + 0.1, z1); };

  for (const c of COURTS) {
    const x0 = c.x - c.w / 2, x1 = c.x + c.w / 2, z0 = c.z - c.d / 2, z1 = c.z + c.d / 2;
    if (c.tipo === 'volei') {
      // caixa de areia com borda de madeira, rede de vôlei de praia
      b.span(M.woodDark, x0, 0, z0, x1, 0.28, z0 + 0.25); b.span(M.woodDark, x0, 0, z1 - 0.25, x1, 0.28, z1);
      b.span(M.woodDark, x0, 0, z0, x0 + 0.25, 0.28, z1); b.span(M.woodDark, x1 - 0.25, 0, z0, x1, 0.28, z1);
      fit(M.volei, c.w - 0.5, c.d - 0.5, c.x, 0.2, c.z);
      for (const s of [-1, 1]) { b.cyl(POST, 0.06, 0.06, 2.62, c.x, 0.2, c.z + s * 4.9, 8); world.round(c.x, c.z + s * 4.9, 0.2); }
      netPanel(9.8, 0.95, c.x, 1.45, c.z, Math.PI / 2);
      b.box(WHITE, 0.03, 0.07, 9.8, c.x, 2.38, c.z);
      world.floor(x0, z0, x1, z1, 0.2);
      pole(c.x - 9, z0 - 1.2, c.x, c.z); pole(c.x + 9, z1 + 1.2, c.x, c.z);
    } else {
      b.span(M.concrete, x0, 0, z0, x1, 0.12, z1, 4);
      fit(M[c.tipo], c.w, c.d, c.x, 0.125, c.z);
      world.floor(x0, z0, x1, z1, 0.12);
      for (const [px, pz] of [[x0 - 0.9, z0 - 0.9], [x1 + 0.9, z0 - 0.9], [x0 - 0.9, z1 + 0.9], [x1 + 0.9, z1 + 0.9]]) pole(px, pz, c.x, c.z);
      if (c.tipo === 'futebol') {
        for (const s of [-1, 1]) {
          const gx = c.x + s * 20;
          for (const zz of [-2.5, 2.5]) b.cyl(WHITE, 0.06, 0.06, 2.2, gx, 0.12, c.z + zz, 10);
          b.cyl(WHITE, 0.06, 0.06, 5.12, gx, 2.32, c.z, 10, { rx: Math.PI / 2, center: true });
          netPanel(5, 2.2, gx + s * 1.2, 0.12, c.z, Math.PI / 2);
          netPanel(1.2, 2.2, gx + s * 0.6, 0.12, c.z - 2.5, 0); netPanel(1.2, 2.2, gx + s * 0.6, 0.12, c.z + 2.5, 0);
          b.floor(NET, 1.2, 5, gx + s * 0.6, 2.32, c.z, NET.userData.uvs);
        }
        fenceRect(b, c.x, c.z, c.w, c.d, 5);
      } else if (c.tipo === 'tenis') {
        for (const s of [-1, 1]) b.cyl(POST, 0.05, 0.05, 0.98, c.x, 0.12, c.z + s * 6.4, 8);
        netPanel(12.8, 0.86, c.x, 0.16, c.z, Math.PI / 2);
        b.box(WHITE, 0.03, 0.07, 12.8, c.x, 1.0, c.z);
        // cadeira do juiz
        const jz = c.z - 7.2;
        for (const dx of [-0.35, 0.35]) b.box(POST, 0.06, 1.9, 0.06, c.x + dx, 0.12, jz);
        b.vbox(VC.satin, '#2f5f96', 0.8, 0.08, 0.7, c.x, 1.95, jz); b.vbox(VC.satin, '#2f5f96', 0.8, 0.6, 0.06, c.x, 2.0, jz - 0.32);
        fenceRect(b, c.x, c.z, c.w, c.d, 4);
      } else {
        for (const s of [-1, 1]) {
          b.cyl(POST, 0.1, 0.13, 4.1, c.x + s * 15.1, 0.12, c.z, 10);
          b.box(POST, 2.3, 0.14, 0.14, c.x + s * 13.95, 3.55, c.z);
          b.box(WHITE, 0.05, 1.05, 1.8, c.x + s * 12.8, 2.9, c.z);
          b.box(RED, 0.06, 0.05, 0.59, c.x + s * 12.8 - s * 0.01, 3.05, c.z); b.box(RED, 0.06, 0.45, 0.05, c.x + s * 12.8 - s * 0.01, 3.05, c.z - 0.27); b.box(RED, 0.06, 0.45, 0.05, c.x + s * 12.8 - s * 0.01, 3.05, c.z + 0.27);
          const rim = new THREE.TorusGeometry(0.23, 0.018, 6, 22); rim.rotateX(Math.PI / 2); rim.translate(c.x + s * 12.42, 3.05, c.z); b.add(RIM, rim);
          const net = new THREE.CylinderGeometry(0.23, 0.15, 0.42, 12, 1, true); scaleUV(net, 4.8, 1.4); net.translate(c.x + s * 12.42, 2.84, c.z); b.add(NET, net);
          world.round(c.x + s * 15.1, c.z, 0.25);
        }
        fenceRect(b, c.x, c.z, c.w, c.d, 3.4);
      }
      fenceSolid(x0, z0, x1, z1);
    }
    // luz dos refletores sobre a quadra (acende à noite)
    fit(M.lightPool, c.w * 1.15, c.d * 1.3, c.x, 0.32, c.z);
  }
  floodPoles(g, poles, 13);

  // ---------- arquibancadas ao lado das quadras de futebol ----------
  for (const c of COURTS.filter(k => k.tipo === 'futebol')) {
    const bx = c.x + c.w / 2 + 1.4, L = 14;
    for (let i = 0; i < 4; i++) {
      b.span(M.concrete, bx + i * 0.85, 0, c.z - L / 2, bx + (i + 1) * 0.85, 0.45 * (i + 1), c.z + L / 2, 4);
      b.vbox(VC.satin, i % 2 ? '#1d6fb8' : '#1a8f6f', 0.42, 0.06, L - 0.4, bx + i * 0.85 + 0.25, 0.45 * (i + 1), c.z);
    }
    world.floors.push({ x0: bx, z0: c.z - L / 2, x1: bx + 3.4, z1: c.z + L / 2, h: (x) => 0.45 * Math.min(4, Math.floor((x - bx) / 0.85) + 1) });
  }

  // ---------- caminho central: bancos de descanso, bebedouros e pergolados ----------
  const PX = 227, bl = [];
  for (let z = -252; z <= -72; z += 15) {
    if ([-234, -170, -106].some(p => Math.abs(z - p) < 4)) continue;
    bl.push({ x: PX - 4.4, z, ry: Math.PI / 2 }, { x: PX + 4.4, z, ry: -Math.PI / 2 });
  }
  for (const pz of [-234, -170, -106]) {
    pergola(b, PX, pz, 12.4, 4.2, 2.8, { dir: 'x', slat: 0.45 });
    bl.push({ x: PX - 4.4, z: pz - 1, ry: Math.PI / 2 }, { x: PX - 4.4, z: pz + 1.2, ry: Math.PI / 2 }, { x: PX + 4.4, z: pz - 1, ry: -Math.PI / 2 }, { x: PX + 4.4, z: pz + 1.2, ry: -Math.PI / 2 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) world.solidBox(PX + sx * (6.2 - 0.2), pz + sz * (2.1 - 0.2), 0.3, 0.3);
  }
  benches(g, bl, 2);
  const df = [];
  for (const z of [-246, -214, -182, -150, -118, -86]) df.push({ x: PX - 3.8, z, ry: Math.PI / 2 });
  drinkingFountains(g, df);
  for (const d of df) world.solidBox(d.x, d.z, 0.5, 0.5);
  for (let z = -255; z <= -70; z += 18) plant('broad', PX - 9, z + 6, { s: 0.75 });

  // ---------- vestiário ----------
  { const V = VESTIARIO, x0 = V.x - V.w / 2, x1 = V.x + V.w / 2, z0 = V.z - V.d / 2, z1 = V.z + V.d / 2, H = 4.4;
    b.span(M.concrete, x0, 0, z0, x1, 0.25, z1, 4);
    b.span(M.stucco, x0 + 0.5, 0.25, z0 + 0.5, x1 - 0.5, H, z1 - 0.5, 4);
    for (const zf of [z0 + 0.42, z1 - 0.42]) for (let x = x0 + 1.2; x < x1 - 1; x += 0.32) b.box(M.wood, 0.11, H - 0.6, 0.12, x, 0.45, zf);
    glassWall(b, x0 + 0.49, V.z + 4, x0 + 0.49, V.z - 4, 0.25, 3.2, { step: 2 });
    glassWall(b, x1 - 0.49, V.z - 3, x1 - 0.49, V.z + 3, 0.25, 3.2, { step: 2 });
    b.span(M.slab, x0 - 1.6, H, z0 - 1.6, x1 + 1.6, H + 0.42, z1 + 1.6);
    b.span(M.lamp, x0 - 1.4, H - 0.03, z0 - 1.4, x1 + 1.4, H, z0 - 1.2); b.span(M.lamp, x0 - 1.4, H - 0.03, z1 + 1.2, x1 + 1.4, H, z1 + 1.4);
    for (let x = x0 + 1; x < x1 - 2; x += 2.3) for (const zz of [V.z - 3.5, V.z + 2.5]) b.boxR(M.solar, 2.1, 0.05, 2.6, x + 1.05, H + 0.75, zz, -0.36, 0, 0, 1.7);
    sign(g, 'VESTIÁRIO', { x: x0 - 1.65, y: H + 0.21, z: V.z, ry: -Math.PI / 2, h: 0.4, glowAmt: 1.1, fg: '#ffffff' });
    sign(g, 'VESTIÁRIO', { x: V.x, y: H + 0.21, z: z1 + 1.65, h: 0.4, glowAmt: 1.1, fg: '#ffffff' });
    world.solid(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5);
    b.floor(M.pavers, x0 - PX - 3, 8, (PX + 3 + x0) / 2, 0.05, V.z, 4);
    for (const z of [z0 - 3, z1 + 3]) planter(b, V.x, z, 14, 1.4);
  }

  // ---------- letreiro de entrada da área ----------
  b.span(M.stone, PX + 4, 0, -70.6, PX + 16, 1.6, -69.4, 3);
  sign(g, 'ÁREA DE ESPORTES', { x: PX + 10, y: 0.8, z: -70.65, ry: Math.PI, h: 0.7, glowAmt: 1, fg: '#ffffff' });
  sign(g, '16 QUADRAS', { x: PX + 10, y: 0.8, z: -69.35, h: 0.55, glowAmt: 1, fg: '#ffffff' });
  world.solid(PX + 4, -70.6, PX + 16, -69.4);

  block(140, -268, 314, -54);
  b.build(g);
  scene.add(g);
  world.pinY.esportes = 16;
  world.walkStart.esportes = { x: PX, z: -88, lx: PX, lz: -140 };
  return g;
}
