// Mansão moderna estilo Califórnia (caixas de vidro desencontradas, lajes finas com beirais,
// pedra, madeira e terraços) sobre um pódio de pedra com o deck das 3 piscinas.
import * as THREE from 'three';
import { LEVELS, POOLS } from '../layout.js';
import { M, VC, solid } from '../materials.js';
import { Builder, instanced, boxGeo, paint, combine } from '../util.js';
import { glassWall, glassBox, glassRail, stairs, pergola, planter, rim, floorWithHoles } from './kit.js';
import { poolBasin, waterSurface } from '../water.js';
import { plant, block } from '../vegetation.js';
import { world } from './world.js';

export const P = 1.6;                          // altura do pódio
const L = Object.fromEntries(LEVELS.map(l => [l.id, l]));
const lv = (id) => { const l = L[id]; const top = id === 't' ? 5.5 : 4.2; return { ...l, yb: P + l.y, yt: P + l.y + top }; };

export function buildMansao(scene) {
  const g = new THREE.Group(); g.name = 'mansao';
  const ext = new THREE.Group(); ext.name = 'mansao-exterior'; g.add(ext);
  const b = new Builder();
  const T = lv('t'), A2 = lv('a2'), A3 = lv('a3'), A4 = lv('a4');
  const sun = M.lamp; // fita de LED sob os beirais

  // ---------- pódio + deck ----------
  const pod = [[-46, -36, 46, 24], [-62, -96, 62, -36]];
  for (const [x0, z0, x1, z1] of pod) world.floor(x0, z0, x1, z1, P);
  const [main, lap, kids] = POOLS;
  const hole = (p, extraN = 0) => ({ x0: p.x - p.w / 2, z0: p.z - p.d / 2 - extraN, x1: p.x + p.w / 2, z1: p.z + p.d / 2 });
  floorWithHoles(b, M.travertine, [[-46, 24], [46, 24], [46, -36], [62, -36], [62, -96], [-62, -96], [-62, -36], [-46, -36]],
    [hole(main, 1.4), hole(lap), { x: kids.x, z: kids.z, r: kids.r }], P);
  const podSide = (x0, z0, x1, z1) => { b.span(M.stone, x0, 0, z0, x1, P, z1, 3); b.span(M.limestone, x0 - 0.05, P - 0.08, z0 - 0.05, x1 + 0.05, P + 0.04, z1 + 0.05); };
  podSide(-46.3, 23.7, 46.3, 24.3);                 // frente
  podSide(-46.3, -36, -45.7, 24); podSide(45.7, -36, 46.3, 24);
  podSide(-62.3, -36.3, -46, -35.7); podSide(46, -36.3, 62.3, -35.7);
  podSide(-62.3, -96.3, 62.3, -95.7);              // fundo
  podSide(-62.3, -96, -61.7, -36); podSide(61.7, -96, 62.3, -36);
  block(-66, -100, 66, 28);
  // escadarias: frente (até o pátio), laterais (churrasqueira/playground) e fundos (mirante)
  stairs(b, M.travertine, 0, 28.05, 0, P, 20, 'n');
  b.box(M.stone, 1, 1.1, 4.2, -10.5, 0, 26); b.box(M.stone, 1, 1.1, 4.2, 10.5, 0, 26);
  world.floor(-10, 24, 10, 28, (x, z) => P * (1 - (z - 24) / 4));
  for (const sx of [-1, 1]) {
    stairs(b, M.travertine, sx * 66.05, -64, 0, P, 8, sx < 0 ? 'l' : 'o');
    world.floor(sx < 0 ? -66 : 62, -68, sx < 0 ? -62 : 66, -60, (x) => P * (1 - (Math.abs(x) - 62) / 4));
  }
  // espelhos d'água na frente da casa (refletem a fachada)
  for (const sx of [-1, 1]) {
    const cx = sx * 21, cz = 28;
    b.span(M.stone, cx - 9.4, 0, cz - 3.4, cx + 9.4, 0.45, cz + 3.4, 3);
    waterSurface(b, 'espelho', { x: cx, y: 0.4, z: cz, w: 18, d: 6 });
    world.solidBox(cx, cz, 18.8, 6.8);
  }
  const hb = new Builder();   // volume da casa (some no modo Andares)
  // porte-cochère: a laje do térreo avança sobre a chegada, com pilares de pedra
  const cy = P + 5.0;
  hb.span(M.slab, -11.5, cy, 18.6, 11.5, cy + 0.48, 37);
  hb.span(sun, -10.8, cy - 0.03, 36.35, 10.8, cy, 36.45);
  for (const sx of [-1, 1]) { hb.box(M.stone, 1.1, cy, 1.1, sx * 10.6, 0, 36); world.solidBox(sx * 10.6, 36, 1.1, 1.1); }

  // ---------- volumes da casa ----------
  const roof = (l, over = 0.6, th = 0.5) => {
    hb.span(M.slab, l.x0 - over, l.yt - th, l.z0 - over, l.x1 + over, l.yt, l.z1 + over);
    // fita de LED sob o beiral (acende à noite)
    const y = l.yt - th - 0.03, i = over * 0.55;
    hb.span(sun, l.x0 - i, y, l.z1 + i - 0.05, l.x1 + i, y + 0.03, l.z1 + i + 0.05);
    hb.span(sun, l.x0 - i, y, l.z0 - i - 0.05, l.x1 + i, y + 0.03, l.z0 - i + 0.05);
  };
  const floorSlab = (l) => hb.span(M.slab, l.x0 - 0.5, l.yb - 0.48, l.z0 - 0.5, l.x1 + 0.5, l.yb - 0.02, l.z1 + 0.5);
  for (const l of [A2, A3, A4]) floorSlab(l);
  roof(T); roof(A2); roof(A3); roof(A4, 1.6, 0.55);

  // Térreo: vidro + pedra na ponta oeste + portal de entrada
  glassBox(hb, T.x0, T.z0, T.x1, T.z1, T.yb, T.yt - T.yb - 0.5, { step: 2.0 });
  hb.span(M.stone, T.x0 - 0.35, T.yb, T.z0 - 0.2, T.x0 + 0.6, T.yt - 0.5, T.z1 + 0.2, 3);
  for (const x of [-21, 21]) hb.box(M.stone, 1.4, 5.0, 0.8, x, T.yb, T.z1 + 0.35);
  hb.span(M.stone, -7.6, T.yb, T.z1, -6, T.yb + 5, T.z1 + 0.9, 3); hb.span(M.stone, 6, T.yb, T.z1, 7.6, T.yb + 5, T.z1 + 0.9, 3);
  hb.span(M.stone, -7.6, T.yb + 4.6, T.z1, 7.6, T.yb + 5, T.z1 + 0.9, 3);
  hb.span(M.woodDark, -1.4, T.yb, T.z1 + 0.06, 1.4, T.yb + 4.5, T.z1 + 0.22);            // porta pivotante
  hb.span(M.steel, 0.9, T.yb + 1.6, T.z1 + 0.22, 0.98, T.yb + 3.0, T.z1 + 0.3);           // puxador
  for (const x of [-20, -12, 12, 20]) planter(hb, x, T.z1 + 3.4, 3.6, 1.2, 0.5, P);
  world.solid(T.x0 - 0.4, T.z0, T.x1, T.z1);
  world.solid(-7.6, T.z1, 7.6, T.z1 + 0.9);

  // 2º andar: vidro, ripado de madeira na frente oeste e lateral de reboco branco
  glassBox(hb, A2.x0, A2.z0, A2.x1, A2.z1, A2.yb, A2.yt - A2.yb - 0.5);
  hb.span(M.stucco, A2.x0 - 0.3, A2.yb, A2.z0 - 0.3, A2.x0 + 0.3, A2.yt - 0.5, A2.z1 + 0.3, 4);
  for (let x = A2.x0 + 0.6; x < -18; x += 0.32) hb.box(M.wood, 0.07, A2.yt - A2.yb - 0.5, 0.16, x, A2.yb, A2.z1 + 0.42);
  // 3º andar: vidro com aletas de madeira e parede de pedra no leste
  glassBox(hb, A3.x0, A3.z0, A3.x1, A3.z1, A3.yb, A3.yt - A3.yb - 0.5, { step: 2.4 });
  for (let x = A3.x0 + 1.2; x < A3.x1 - 4; x += 2.4) hb.box(M.wood, 0.14, A3.yt - A3.yb - 0.5, 0.5, x, A3.yb, A3.z1 + 0.3);
  hb.span(M.stone, A3.x1 - 0.6, A3.yb, A3.z0 - 0.2, A3.x1 + 0.35, A3.yt - 0.5, A3.z1 + 0.2, 3);
  // 4º andar: suítes com beiral grande
  glassBox(hb, A4.x0, A4.z0, A4.x1, A4.z1, A4.yb, A4.yt - A4.yb - 0.55, { step: 2.0 });
  hb.span(M.stucco, A4.x0 - 0.3, A4.yb, A4.z0 - 0.3, A4.x0 + 0.3, A4.yt - 0.55, A4.z1 + 0.3, 4);
  // parede-lâmina de pedra atravessando a casa e chaminé
  hb.span(M.stone, 23.4, P, -22, 24.8, A3.yt + 0.6, 22.5, 3);
  world.solid(23.4, 18, 24.8, 22.5); world.solid(23.4, -22, 24.8, -18);
  hb.span(M.stone, -27.5, A4.yb, -6, -25, A4.yt + 2.4, -2.5, 3);

  // terraços: guarda-corpos, deck de madeira, piscina da cobertura e espreguiçadeiras
  const rails = (l, over) => {
    const x0 = l.x0 - over + 0.15, x1 = l.x1 + over - 0.15, z0 = l.z0 - over + 0.15, z1 = l.z1 + over - 0.15;
    glassRail(hb, x0, z1, x1, z1, l.yt); glassRail(hb, x0, z0, x1, z0, l.yt); glassRail(hb, x0, z0, x0, z1, l.yt); glassRail(hb, x1, z0, x1, z1, l.yt);
  };
  rails(T, 0.6); rails(A2, 0.6); rails(A3, 0.6);
  hb.span(M.wood, 18.4, A3.yt, -15.4, 41.6, A3.yt + 0.05, 15.4);                       // deck da cobertura leste
  for (let i = 0; i < 6; i++) hb.vbox(VC.satin, '#efe9df', 0.8, 0.35, 2, 22 + i * 3.2, A3.yt + 0.05, -9);
  pergola(hb, 34, 8, 12, 9, 2.6, { y: A3.yt + 0.05, dir: 'x' }); // ripado no terraço da cobertura
  // piscina da cobertura (terraço do 2º andar, lado oeste)
  const py = A2.yt;
  hb.span(M.wood, A2.x0 - 0.45, py, A2.z0 - 0.45, A3.x0 - 0.2, py + 0.05, A2.z1 + 0.45);
  rim(hb, M.stone, -41, -6.5, -27, -0.5, py, py + 0.62, 0.45, 3);
  poolBasin(hb, { x: -34, z: -3.5, w: 14, d: 6, topY: py + 0.62, depth: 1.1 });
  for (let i = 0; i < 4; i++) hb.vbox(VC.satin, '#efe9df', 0.8, 0.35, 2, -40 + i * 3, py + 0.05, 5.5);

  // painéis solares no telhado do 4º andar
  const solarRow = (z) => {
    for (let x = A4.x0 + 0.5; x < A4.x1 - 1.5; x += 2.2) hb.boxR(M.solar, 2.05, 0.05, 1.05, x + 1, A4.yt + 0.45, z, 0.32, 0, 0, 1.7);
    hb.span(M.frame, A4.x0 + 0.8, A4.yt, z - 0.05, A4.x1 - 1.2, A4.yt + 0.36, z + 0.05);
  };
  for (let z = A4.z0 + 1; z < A4.z1 - 1; z += 2.1) solarRow(z);
  hb.box(M.roof, A4.x1 - A4.x0 + 2.8, 0.06, A4.z1 - A4.z0 + 2.8, (A4.x0 + A4.x1) / 2, A4.yt - 0.01, (A4.z0 + A4.z1) / 2);

  // ---------- deck das piscinas ----------
  for (const p of [main, lap]) {
    if (p !== main) b.span(M.limestone, p.x - p.w / 2 - 0.6, P, p.z - p.d / 2 - 0.6, p.x + p.w / 2 + 0.6, P + 0.06, p.z - p.d / 2);
    b.span(M.limestone, p.x - p.w / 2 - 0.6, P, p.z + p.d / 2, p.x + p.w / 2 + 0.6, P + 0.06, p.z + p.d / 2 + 0.6);
    b.span(M.limestone, p.x - p.w / 2 - 0.6, P, p.z - p.d / 2, p.x - p.w / 2, P + 0.06, p.z + p.d / 2);
    b.span(M.limestone, p.x + p.w / 2, P, p.z - p.d / 2, p.x + p.w / 2 + 0.6, P + 0.06, p.z + p.d / 2);
    poolBasin(b, { x: p.x, z: p.z, w: p.w, d: p.d, topY: P + 0.06, depth: 1.66, waterGap: 0.1 });
    world.solidBox(p.x, p.z, p.w, p.d);
  }
  // calha da borda infinita (lado norte da principal)
  const zt = main.z - main.d / 2;
  b.span(M.poolTile, main.x - main.w / 2, P - 0.47, zt - 1.4, main.x + main.w / 2, P - 0.45, zt);
  b.panel(M.poolTile, main.w, 0.47, main.x, P - 0.47, zt - 1.4, 0, 2);
  b.panel(M.poolTile, 1.4, 0.47, main.x - main.w / 2, P - 0.47, zt - 0.7, Math.PI / 2, 2);
  b.panel(M.poolTile, 1.4, 0.47, main.x + main.w / 2, P - 0.47, zt - 0.7, -Math.PI / 2, 2);
  b.panel(M.poolTile, main.w, 0.53, main.x, P - 0.47, zt - 0.01, Math.PI, 2); // face externa da borda infinita
  waterSurface(b, 'piscina', { x: main.x, y: P - 0.22, z: zt - 0.7, w: main.w, d: 1.4 });
  world.solid(main.x - main.w / 2, zt - 1.4, main.x + main.w / 2, zt);
  const ring = new THREE.RingGeometry(kids.r, kids.r + 0.6, 48, 1); ring.rotateX(-Math.PI / 2); ring.translate(kids.x, P + 0.06, kids.z);
  b.add(M.limestone, ring);
  poolBasin(b, { x: kids.x, z: kids.z, r: kids.r, topY: P + 0.06, depth: 0.7, tipo: 'infantil' });
  world.round(kids.x, kids.z, kids.r);
  // deck de madeira, espreguiçadeiras e guarda-sóis
  b.span(M.wood, -30, P, -48.5, 30, P + 0.03, -40);
  const lounger = combine([
    paint(boxGeo(0.75, 0.32, 1.5).translate(0, 0.16, 0.25), '#f3efe6'),
    paint(boxGeo(0.75, 0.1, 0.8).rotateX(-0.75).translate(0, 0.55, -0.72), '#f3efe6'),
    paint(boxGeo(0.8, 0.12, 2.0).translate(0, 0.06, 0), '#6b5444'),
  ]);
  const ls = [];
  for (let x = -26; x <= 26; x += 3.4) if (Math.abs(x) > 2) ls.push({ x, y: P + 0.03, z: -46.5, ry: Math.PI });
  for (let x = -50; x <= -30; x += 3.2) ls.push({ x, y: P, z: -89, ry: 0 });
  ext.add(instanced(lounger, VC.satin, ls));
  const umb = combine([
    paint(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6).translate(0, 1.3, 0), '#d8d3c8'),
    paint(new THREE.ConeGeometry(1.5, 0.5, 8, 1, true).translate(0, 2.55, 0), '#f1ece2'),
  ]);
  const us = [];
  for (let x = -24.3; x <= 24; x += 6.8) us.push({ x, y: P + 0.03, z: -45 });
  const umbM = VC.matte.clone(); umbM.side = THREE.DoubleSide;
  ext.add(instanced(umb, umbM, us));
  // cabana com pergolado no canto nordeste do deck
  pergola(b, 48, -84, 12, 8, 2.8, { y: P });
  b.box(M.stone, 12, 0.5, 0.4, 48, P, -88);
  // canteiros com palmeiras da Califórnia
  for (const [x, z] of [[-56, -42], [56, -42], [-56, -92], [56, -92], [-30, -92], [30, -92], [-40, -30], [40, -30]]) {
    b.box(M.stone, 3, 0.5, 3, x, P, z); b.box(M.hedge, 2.6, 0.3, 2.6, x, P + 0.5, z);
    plant('california', x, z, { y: P + 0.6 });
  }
  for (const [x, z] of [[-30, 36], [30, 36], [-34, 46], [34, 46], [-14, 46], [14, 46]]) plant('california', x, z);
  for (const [x, z] of [[-44, 0], [44, 0], [-44, -24], [44, -24]]) plant('shrub', x, z, { y: P, s: 0.45, color: '#5b8a3c' });

  b.build(ext);
  const house = new THREE.Group(); house.name = 'mansao-casa';
  hb.build(house);
  house.traverse(o => { if (o.isMesh && o.material === M.glass) o.castShadow = true; });
  g.add(ext, house);
  scene.add(g);

  world.pinY.mansao = 26; world.pinY.piscinas = 6;
  world.walkStart.mansao = { x: 0, z: 42, lx: 0, lz: 0 };
  world.walkStart.piscinas = { x: 30, z: -40, lx: 0, lz: -60 };
  world.hourFns.push((h, night) => { M.poolTile.emissiveIntensity = 0.32 + night * 1.1; });
  world.mansionExterior = house;
  return g;
}
