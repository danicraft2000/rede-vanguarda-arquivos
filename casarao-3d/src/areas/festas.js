// Salão de Festas Francês: palacete em pedra de cantaria com telhados de mansarda em ardósia,
// lucarnas, pórtico de colunas com frontão, detalhes dourados e jardim à francesa nos fundos
// (canteiros de buxinho bordados, flores, topiarias, espelho d'água com repuxo e gazebo).
import * as THREE from 'three';
import { AREAS } from '../layout.js';
import { M } from '../materials.js';
import { Builder, planarUV, scaleUV } from '../util.js';
import { sign, frustum, archWindow, balustrade, gable, stairs, benches } from './kit.js';
import { waterSurface, fountainJets, ringJets } from '../water.js';
import { plant, block } from '../vegetation.js';
import { world } from './world.js';

const A = Object.fromEntries(AREAS.map(a => [a.id, a]));

// Lucarna: caixa de pedra com janela em arco, frontão triangular e capa de ardósia.
function dormer(b, x, y, z, ry, w = 1.6, h = 2.3) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  let [px, pz] = P(0, -0.8);
  b.box(M.ashlar, w, h, 1.6, px, y, pz, ry);
  archWindow(b, x, y + 0.25, z, w - 0.55, h - 0.55, ry, { surround: null });
  [px, pz] = P(0, 0.02);
  gable(b, M.ashlar, px, y + h, pz, w + 0.3, 0.62, 0.3, ry);
  const half = (w + 0.3) / 2, sl = Math.atan2(0.62, half), wd = Math.hypot(half, 0.62) + 0.12;
  for (const sd of [-1, 1]) { [px, pz] = P(sd * half / 2, -0.75); b.boxR(M.slateRoof, wd, 0.08, 1.9, px, y + h + 0.36, pz, 0, ry, -sd * sl); }
  [px, pz] = P(0, 0.2); b.sphere(M.gold, 0.09, px, y + h + 0.66, pz, { ws: 8, hs: 6 });
}

// Coluna clássica (plinto, base, fuste, capitel com anel dourado e ábaco).
function column(b, x, y, z, h, r = 0.42) {
  b.box(M.ashlar, r * 2.6, 0.3, r * 2.6, x, y, z);
  b.cyl(M.ashlar, r * 1.22, r * 1.28, 0.22, x, y + 0.3, z, 18);
  b.cyl(M.ashlar, r * 0.86, r, h - 1.12, x, y + 0.52, z, 18);
  b.cyl(M.ashlar, r * 1.38, r * 0.88, 0.45, x, y + h - 0.6, z, 18);
  b.cyl(M.gold, r * 0.95, r * 0.95, 0.07, x, y + h - 0.62, z, 18);
  b.box(M.ashlar, r * 2.9, 0.15, r * 2.9, x, y + h - 0.15, z);
}

// Cornija em três degraus ao redor de um retângulo.
function cornice(b, x0, z0, x1, z1, y) {
  for (const [dy, hh, o] of [[0, 0.3, 0.14], [0.3, 0.3, 0.32], [0.6, 0.22, 0.52]]) b.span(M.ashlar, x0 - o, y + dy, z0 - o, x1 + o, y + dy + hh, z1 + o);
}

// Cunhais (pedras de canto alternadas) numa quina.
function quoins(b, x, z, y0, y1, sx, sz) {
  for (let y = y0, i = 0; y < y1 - 0.2; y += 0.5, i++) {
    const La = i % 2 ? 0.7 : 1.1, Lb = i % 2 ? 1.1 : 0.7;
    b.span(M.ashlar, x - sx * La, y + 0.03, z - sz * 0.1, x + sx * 0.08, y + 0.47, z + sz * 0.08);
    b.span(M.ashlar, x - sx * 0.1, y + 0.03, z - sz * Lb, x + sx * 0.08, y + 0.47, z + sz * 0.08);
  }
}

// Lanterna clássica de ferro (poste preto, lanterna que acende à noite).
function lantern(b, x, z, h = 4.2) {
  b.cyl(M.frame, 0.26, 0.3, 0.5, x, 0, z, 10);
  b.cyl(M.frame, 0.07, 0.09, h - 0.5, x, 0.5, z, 8);
  b.box(M.lamp, 0.42, 0.62, 0.42, x, h, z);
  b.cyl(M.frame, 0.02, 0.36, 0.34, x, h + 0.62, z, 4, { ry: Math.PI / 4 });
  b.sphere(M.gold, 0.07, x, h + 1.0, z, { ws: 8, hs: 6 });
  b.floor(M.lightPool, 9, 9, x, 0.07, z, 9);
}

export function buildFestas(scene) {
  const g = new THREE.Group(); g.name = 'festas';
  const b = new Builder();
  const F = A.festas, cx = F.x;                     // cx = 220
  const Y0 = 1.0;                                   // piso do salão (embasamento)

  // ---------- embasamento, pórtico e terraço do jardim ----------
  b.span(M.limestone, 185, 0, 1, 255, Y0, 33, 2);
  b.span(M.limestone, 211, 0, 33, 229, Y0, 36.6, 2);
  b.span(M.ashlar, 184.8, 0, 0.8, 255.2, 0.35, 33.2);
  stairs(b, M.limestone, cx, 39.3, 0, Y0, 17, 'n', 0.45);
  stairs(b, M.limestone, cx, -1.7, 0, Y0, 8, 's', 0.45);
  balustrade(b, 185.2, 1.2, 216, 1.2, Y0); balustrade(b, 224, 1.2, 254.8, 1.2, Y0);
  balustrade(b, 185.2, 1.2, 185.2, 6, Y0); balustrade(b, 254.8, 1.2, 254.8, 6, Y0);

  // ---------- volumes ----------
  const PW = [186, 6, 198, 32], PE = [242, 6, 254, 32], MB = [198, 9, 242, 30], AC = [212, 9, 228, 33];
  const top = { P: 9.6, M: 8.2, A: 9.2 };
  for (const p of [PW, PE]) b.span(M.ashlar, p[0], Y0, p[1], p[2], top.P, p[3]);
  b.span(M.ashlar, MB[0], Y0, MB[1], MB[2], top.M, MB[3]);
  b.span(M.ashlar, AC[0], Y0, AC[1], AC[2], top.A, AC[3]);
  // faixas de pedra entre os pavimentos dos pavilhões e cunhais
  for (const p of [PW, PE]) {
    b.span(M.ashlar, p[0] - 0.12, 5.3, p[1] - 0.12, p[2] + 0.12, 5.6, p[3] + 0.12);
    for (const [x, sx] of [[p[0], -1], [p[2], 1]]) for (const [z, sz] of [[p[1], -1], [p[3], 1]]) quoins(b, x, z, Y0, top.P, sx, sz);
  }
  for (const [x, sx] of [[AC[0], -1], [AC[2], 1]]) quoins(b, x, AC[3], Y0, top.A, sx, 1);
  cornice(b, PW[0], PW[1], PW[2], PW[3], top.P); cornice(b, PE[0], PE[1], PE[2], PE[3], top.P);
  cornice(b, MB[0], MB[1], MB[2], MB[3], top.M); cornice(b, AC[0], AC[1], AC[2], AC[3], top.A);
  const cT = { P: top.P + 0.82, M: top.M + 0.82, A: top.A + 0.82 };

  // pilastras do corpo central (frente e fundos)
  const bays = [200.33, 205, 209.67, 230.33, 235, 239.67];
  for (const z of [MB[3], MB[1]]) {
    const sz = z === MB[3] ? 1 : -1;
    for (const x of [198.4, 202.67, 207.33, 211.6, 228.4, 232.67, 237.33, 241.6]) {
      b.box(M.ashlar, 0.72, top.M - Y0, 0.3, x, Y0, z + sz * 0.15);
      b.box(M.ashlar, 0.95, 0.4, 0.42, x, top.M - 0.4, z + sz * 0.2);
      b.box(M.ashlar, 0.95, 0.35, 0.42, x, Y0, z + sz * 0.2);
    }
  }

  // ---------- janelas ----------
  for (const x of bays) {
    archWindow(b, x, 1.6, MB[3], 2.3, 5.4, 0);
    archWindow(b, x, Y0, MB[1], 2.3, 6.0, Math.PI);
  }
  for (const x of [215.4, 220, 224.6]) {                     // portas do corpo avançado
    archWindow(b, x, Y0, AC[3], 2.6, 6.2, 0, { sill: false });
    archWindow(b, x, Y0, AC[1], 2.6, 6.2, Math.PI, { sill: false });
  }
  for (const p of [PW, PE]) {
    const xs = [p[0] + 3.6, p[2] - 3.6];
    for (const x of xs) {
      archWindow(b, x, 1.6, p[3], 1.9, 3.4, 0); archWindow(b, x, 6.1, p[3], 1.7, 2.9, 0);
      archWindow(b, x, 1.6, p[1], 1.9, 3.4, Math.PI); archWindow(b, x, 6.1, p[1], 1.7, 2.9, Math.PI);
    }
    const outer = p === PW ? p[0] : p[2], ry = p === PW ? -Math.PI / 2 : Math.PI / 2;
    for (const z of [10, 16, 22, 28]) { archWindow(b, outer, 1.6, z, 1.9, 3.4, ry); archWindow(b, outer, 6.1, z, 1.7, 2.9, ry); }
  }

  // ---------- telhados de mansarda ----------
  // corpo central: mansarda + topo de quatro águas, lucarnas e balaustrada na frente e nos fundos
  frustum(b, M.slateRoof, 198.5, 10, 241.5, 29, cT.M, 3.6, 1.4, 1.5, false);
  frustum(b, M.slateRoof, 199.9, 11.5, 240.1, 27.5, cT.M + 3.6, 1.5, 8, 8);
  for (const x of bays) { dormer(b, x, cT.M + 0.15, 29.15, 0); dormer(b, x, cT.M + 0.15, 9.85, Math.PI); }
  for (const z of [MB[3] + 0.4, MB[1] - 0.4]) { balustrade(b, 198.2, z, 212, z, cT.M); balustrade(b, 228, z, 241.8, z, cT.M); }
  // pavilhões: telhado alto de pavilhão com crista dourada, lucarnas e chaminés
  for (const p of [PW, PE]) {
    const x0 = p[0] + 0.5, x1 = p[2] - 0.5, z0 = p[1] + 0.5, z1 = p[3] - 0.5, y = cT.P;
    frustum(b, M.slateRoof, x0, z0, x1, z1, y, 5.2, 2.0, 2.0, false);
    frustum(b, M.slateRoof, x0 + 2, z0 + 2, x1 - 2, z1 - 2, y + 5.2, 1.6, 3.5, 3.5);
    const mx = (x0 + x1) / 2;
    b.span(M.gold, mx - 0.05, y + 6.8, z0 + 5.5, mx + 0.05, y + 7.15, z1 - 5.5);           // crista
    for (const z of [z0 + 5.5, z1 - 5.5]) { b.cyl(M.gold, 0.03, 0.05, 1.2, mx, y + 6.8, z, 6); b.sphere(M.gold, 0.16, mx, y + 7.75, z, { ws: 10, hs: 8 }); }
    b.span(M.gold, x0 + 2, y + 5.2, z0 + 2, x1 - 2, y + 5.3, z0 + 2.08); b.span(M.gold, x0 + 2, y + 5.2, z1 - 2.08, x1 - 2, y + 5.3, z1 - 2);
    b.span(M.gold, x0 + 2, y + 5.2, z0 + 2, x0 + 2.08, y + 5.3, z1 - 2); b.span(M.gold, x1 - 2.08, y + 5.2, z0 + 2, x1 - 2, y + 5.3, z1 - 2);
    for (const x of [mx - 2.4, mx + 2.4]) { dormer(b, x, y + 0.2, z1 + 0.1, 0, 1.4, 2.2); dormer(b, x, y + 0.2, z0 - 0.1, Math.PI, 1.4, 2.2); }
    const outer = p === PW ? x0 - 0.1 : x1 + 0.1, ry = p === PW ? -Math.PI / 2 : Math.PI / 2;
    for (const z of [12.5, 19, 25.5]) dormer(b, outer, y + 0.2, z, ry, 1.4, 2.2);
    for (const z of [p[1] + 3, p[3] - 3]) {
      const chx = p === PW ? p[0] + 2.2 : p[2] - 2.2;
      b.span(M.ashlar, chx - 0.7, y, z - 0.5, chx + 0.7, y + 7.6, z + 0.5);
      b.span(M.ashlar, chx - 0.85, y + 7.6, z - 0.65, chx + 0.85, y + 7.9, z + 0.65);
      for (const dx of [-0.35, 0.35]) b.cyl(M.brick, 0.14, 0.16, 0.5, chx + dx, y + 7.9, z, 8);
    }
  }
  // corpo avançado: cúpula "à imperial" com lanternim envidraçado e pináculo dourado
  { const y = cT.A;
    frustum(b, M.slateRoof, 212.6, 9.6, 227.4, 32.4, y, 4.2, 2.2, 2.2, false);
    frustum(b, M.slateRoof, 214.8, 11.8, 225.2, 30.2, y + 4.2, 1.3, 5.2, 5.2);
    const ly = y + 4.6, lz = 21;
    b.cyl(M.ashlar, 2.5, 2.6, 0.6, cx, ly, lz, 16);
    b.cyl(M.glass, 2.1, 2.1, 2.4, cx, ly + 0.6, lz, 16);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.box(M.gold, 0.16, 2.4, 0.16, cx + Math.cos(a) * 2.15, ly + 0.6, lz + Math.sin(a) * 2.15, -a); }
    b.cyl(M.gold, 2.45, 2.45, 0.22, cx, ly + 3.0, lz, 16);
    scaleUV(b.sphere(M.slateRoof, 2.3, cx, ly + 3.2, lz, { half: true, ws: 20, hs: 8, sy: 1.25 }), 7, 1.6);
    b.cyl(M.gold, 0.04, 0.12, 1.7, cx, ly + 5.85, lz, 8);
    b.sphere(M.gold, 0.32, cx, ly + 6.65, lz, { ws: 12, hs: 8 });
  }

  // ---------- pórtico: 6 colunas, entablamento, frontão com medalhão dourado ----------
  { const xs = [212.4, 215.44, 218.48, 221.52, 224.56, 227.6], cz = 35.7, H = 7.0;
    for (const x of xs) { column(b, x, Y0, cz, H); world.round(x, cz, 0.55); }
    b.span(M.ashlar, 211.4, Y0 + H, 33, 228.6, Y0 + H + 1.2, 36.5);
    b.span(M.ashlar, 211.2, Y0 + H + 1.2, 33, 228.8, Y0 + H + 1.55, 36.75);
    const py = Y0 + H + 1.55, half = 8.8, ph = 3.0;
    gable(b, M.ashlar, cx, py, 36.3, half * 2, ph, 0.7, 0);
    const sl = Math.atan2(ph, half), wd = Math.hypot(half, ph) + 0.25;
    for (const sd of [-1, 1]) {
      b.boxR(M.ashlar, wd, 0.32, 0.95, cx + sd * half / 2, py + ph / 2 + 0.12, 36.45, 0, 0, -sd * sl);          // cornijas inclinadas
      b.boxR(M.slateRoof, wd, 0.12, 5.6, cx + sd * half / 2, py + ph / 2 + 0.3, 33.8, 0, 0, -sd * sl);          // telhado do pórtico
    }
    b.cyl(M.gold, 0.95, 0.95, 0.12, cx, py + 1.15, 36.7, 28, { rx: Math.PI / 2, center: true });
    b.cyl(M.ashlar, 0.72, 0.72, 0.14, cx, py + 1.15, 36.76, 28, { rx: Math.PI / 2, center: true });
    b.sphere(M.gold, 0.22, cx, py + ph + 0.35, 36.3, { ws: 10, hs: 8 });
    for (const sd of [-1, 1]) b.sphere(M.gold, 0.18, cx + sd * half, py + 0.3, 36.3, { ws: 10, hs: 8 });
    b.span(M.ashlar, 211.4, Y0 + H - 0.2, 33, 228.6, Y0 + H, 36.5);
    sign(g, 'SALÃO DE FESTAS', { x: cx, y: Y0 + H + 0.62, z: 36.52, h: 0.78, glowAmt: 1.2, fg: '#e8c870', font: '700 80px Georgia, "Times New Roman", serif' });
    // lustres dourados acesos dentro do pórtico
    for (const x of [216, 224]) { b.cyl(M.gold, 0.01, 0.01, 0.9, x, Y0 + H - 1.1, 34.7, 4); b.sphere(M.lamp, 0.36, x, Y0 + H - 1.3, 34.7, { ws: 14, hs: 10 }); b.cyl(M.gold, 0.55, 0.3, 0.22, x, Y0 + H - 1.55, 34.7, 12); }
  }

  // ---------- portões e lanternas da frente ----------
  for (const x of [192, 204, 236, 248]) lantern(b, x, 42.6);
  for (const x of [208.5, 231.5]) lantern(b, x, 37.6, 4.8);

  // ---------- jardim à francesa (parterre) ----------
  const GZ0 = -40, GZ1 = -2.5, GX0 = 190, GX1 = 250, gcz = (GZ0 + GZ1) / 2;
  const gravel = (x0, z0, x1, z1) => { const gg = new THREE.PlaneGeometry(x1 - x0, z1 - z0); gg.rotateX(-Math.PI / 2); gg.translate((x0 + x1) / 2, 0.04, (z0 + z1) / 2); planarUV(gg, 2); b.add(M.gravel, gg); };
  gravel(cx - 4, GZ0, cx + 4, GZ1);                                                  // alameda central
  gravel(GX0, gcz - 3, GX1, gcz + 3);                                                // alameda transversal
  gravel(GX0, GZ0, GX1, GZ0 + 3); gravel(GX0, GZ1 - 3, GX1, GZ1);                    // contorno
  gravel(GX0, GZ0, GX0 + 3, GZ1); gravel(GX1 - 3, GZ0, GX1, GZ1);
  gravel(cx - 35, -2.5, cx + 35, 1.5);                                               // passeio junto ao terraço
  const lowHedge = (x0, z0, x1, z1) => b.span(M.hedge, x0, 0, z0, x1, 0.55, z1, 1.2);
  const ringHedge = (x, z, R, t = 0.42) => {
    const sh = new THREE.Shape(); sh.absarc(0, 0, R, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absarc(0, 0, R - t, 0, Math.PI * 2, true); sh.holes.push(hole);
    const gg = new THREE.ExtrudeGeometry(sh, { depth: 0.55, bevelEnabled: false, curveSegments: 40 });
    gg.rotateX(-Math.PI / 2); gg.translate(x, 0, z); b.add(M.hedge, gg);
  };
  const disc = (mat, x, z, R, y = 0.06) => { const gg = new THREE.CircleGeometry(R, 40); gg.rotateX(-Math.PI / 2); const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * R, uv.getY(i) * R); gg.translate(x, y, z); b.add(mat, gg); };
  const topiary = (x, z, h = 2.4) => { b.cyl(M.concrete, 0.45, 0.35, 0.5, x, 0, z, 10); const cn = new THREE.ConeGeometry(0.75, h, 12); cn.translate(x, 0.5 + h / 2, z); b.add(M.hedge, cn); };
  const ball = (x, z) => { b.cyl(M.ashlar, 0.4, 0.4, 0.6, x, 0, z, 10); b.sphere(M.hedge, 0.62, x, 1.2, z, { ws: 14, hs: 10 }); };
  for (const [qx0, qx1] of [[GX0 + 3, cx - 4], [cx + 4, GX1 - 3]]) for (const [qz0, qz1] of [[GZ0 + 3, gcz - 3], [gcz + 3, GZ1 - 3]]) {
    lowHedge(qx0, qz0, qx1, qz0 + 0.4); lowHedge(qx0, qz1 - 0.4, qx1, qz1); lowHedge(qx0, qz0, qx0 + 0.4, qz1); lowHedge(qx1 - 0.4, qz0, qx1, qz1);
    const mx = (qx0 + qx1) / 2, mz = (qz0 + qz1) / 2, w = qx1 - qx0, d = qz1 - qz0;
    b.floor(M.flowers, w - 4, 1.3, mx, 0.06, qz0 + 1.3); b.floor(M.flowers, w - 4, 1.3, mx, 0.06, qz1 - 1.3);
    ringHedge(mx, mz, Math.min(w, d) * 0.3); disc(M.flowers, mx, mz, Math.min(w, d) * 0.3 - 0.45);
    for (const sx of [-1, 1]) { ringHedge(mx + sx * w * 0.33, mz, 1.6); disc(M.flowers, mx + sx * w * 0.33, mz, 1.2); }
    topiary(mx, mz, 2.8);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) topiary(mx + sx * (w / 2 - 0.9), mz + sz * (d / 2 - 0.9), 1.9);
  }
  for (let z = GZ0 + 11; z < GZ1 - 2; z += 6) if (Math.abs(z - gcz) > 7) { ball(cx - 3.3, z); ball(cx + 3.3, z); }
  // espelho d'água redondo com repuxo no cruzamento das alamedas
  { const R = 5.2, by = 0.55;
    const sh = new THREE.Shape(); sh.absarc(0, 0, R + 0.5, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absarc(0, 0, R, 0, Math.PI * 2, true); sh.holes.push(hole);
    const rg = new THREE.ExtrudeGeometry(sh, { depth: by, bevelEnabled: false, curveSegments: 48 }); rg.rotateX(-Math.PI / 2); rg.translate(cx, 0, gcz); b.add(M.ashlar, rg);
    disc(M.slate, cx, gcz, R, 0.05);
    waterSurface(b, 'fonte', { x: cx, y: by - 0.1, z: gcz, r: R });
    b.cyl(M.ashlar, 0.9, 1.2, 0.9, cx, 0, gcz, 16); b.cyl(M.ashlar, 1.6, 0.5, 0.35, cx, 0.9, gcz, 16); b.cyl(M.gold, 0.25, 0.4, 0.6, cx, 1.25, gcz, 12);
    world.round(cx, gcz, R + 0.5);
    g.add(fountainJets([
      { x: cx, y: 1.85, z: gcz, dx: 0, dy: 1, dz: 0, v: 10.5, n: 220, color: 0xffe2a8, size: 0.26, spread: 0.05 },
      ...ringJets({ x: cx, y: by - 0.05, z: gcz, r: R - 0.4, count: 16, out: -0.32, up: 1, v: 5.2, n: 40, color: 0xbfe6ff, size: 0.18 }),
    ]));
  }
  // gazebo branco (gloriette) no fim da alameda e cerca viva alta nas laterais
  { const gx = cx, gz = GZ0 + 5, R = 3.4;
    disc(M.marble, gx, gz, R + 0.6, 0.32); b.cyl(M.ashlar, R + 0.6, R + 0.6, 0.3, gx, 0, gz, 24);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.cyl(M.slab, 0.14, 0.16, 3.4, gx + Math.cos(a) * R, 0.32, gz + Math.sin(a) * R, 10); world.round(gx + Math.cos(a) * R, gz + Math.sin(a) * R, 0.25); }
    b.cyl(M.slab, R + 0.35, R + 0.35, 0.35, gx, 3.72, gz, 24);
    scaleUV(b.sphere(M.slateRoof, R + 0.2, gx, 4.05, gz, { half: true, ws: 24, hs: 8, sy: 0.6 }), 11, 2);
    b.sphere(M.gold, 0.2, gx, 4.05 + (R + 0.2) * 0.6 + 0.15, gz, { ws: 10, hs: 8 });
    world.floors.push({ x: gx, z: gz, r: R + 0.6, h: 0.32 });
  }
  for (const x of [GX0 - 1, GX1 + 1]) { b.span(M.hedge, x - 0.7, 0, GZ0 - 1, x + 0.7, 2.6, GZ1, 1.2); world.solid(x - 0.7, GZ0 - 1, x + 0.7, GZ1); }
  b.span(M.hedge, GX0 - 1.7, 0, GZ0 - 2.2, GX1 + 1.7, 2.6, GZ0 - 0.8, 1.2); world.solid(GX0 - 1.7, GZ0 - 2.2, GX1 + 1.7, GZ0 - 0.8);
  benches(g, [[cx - 8.5, gcz - 2.3, 0], [cx + 8.5, gcz - 2.3, 0], [cx - 8.5, gcz + 2.3, Math.PI], [cx + 8.5, gcz + 2.3, Math.PI]].map(([x, z, ry]) => ({ x, z, ry })), 2.2);
  for (const z of [GZ0 + 4, GZ1 - 3]) for (const x of [GX0 + 2, GX1 - 2]) lantern(b, x, z, 3.6);
  for (let z = GZ0; z <= GZ1 + 4; z += 7) { plant('broad', GX0 - 6, z, { s: 0.8, color: '#4f7a35' }); plant('broad', GX1 + 6, z, { s: 0.8, color: '#557f38' }); }
  for (const x of [188, 252]) plant('california', x, 46);

  // ---------- colisões e pisos para o passeio a pé ----------
  for (const p of [PW, PE, MB, AC]) world.solid(p[0], p[1], p[2], p[3]);
  world.floor(185, 1, 255, 33, Y0); world.floor(211, 33, 229, 36.6, Y0);
  world.floors.push({ x0: 211.5, z0: 36.6, x1: 228.5, z1: 39.3, h: (x, z) => Y0 * Math.max(0, Math.min(1, (39.3 - z) / 2.7)) });
  world.floors.push({ x0: 216, z0: -1.7, x1: 224, z1: 1.0, h: (x, z) => Y0 * Math.max(0, Math.min(1, (z + 1.7) / 2.7)) });
  world.solid(184.6, 1, 185.4, 33); world.solid(254.6, 1, 255.4, 33);
  world.solid(185, 32.6, 211.2, 33.4); world.solid(228.8, 32.6, 255, 33.4);
  world.solid(210.8, 33, 211.4, 36.6); world.solid(228.6, 33, 229.2, 36.6);
  world.solid(185, 0.8, 216, 1.4); world.solid(224, 0.8, 255, 1.4);

  block(182, -44, 258, 46);
  b.build(g);
  scene.add(g);
  world.pinY.festas = 26;
  world.walkStart.festas = { x: cx, z: 47, lx: cx, lz: 20 };
  return g;
}
