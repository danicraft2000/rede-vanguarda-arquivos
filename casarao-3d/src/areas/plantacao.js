// Plantação: talhões de amora, milho, pimenta, cenoura, abacate e banana; estufa de vidro com
// cacaueiros (o cacau é para fazer chocolate do zero) e a Casa do Chocolate à beira do lago,
// com barcaça de secagem das amêndoas, deque, gazebo, cercas, placas e um trator.
import * as THREE from 'three';
import { PLOTS } from '../layout.js';
import { M, VC, solid } from '../materials.js';
import { T } from '../textures.js';
import { Builder, instanced, mulberry32, scaleUV, planarUV } from '../util.js';
import { crossCard, bananaPlant } from '../models.js';
import { glassWall, sign, benches, pergola, gable } from './kit.js';
import { waterMat } from '../water.js';
import { plant, block } from '../vegetation.js';
import { world } from './world.js';

const P = Object.fromEntries(PLOTS.map(p => [p.nome.split(' ')[0].toLowerCase(), p]));
const RX = -240;   // estrada de terra entre as duas colunas de talhões

export function buildPlantacao(scene) {
  const g = new THREE.Group(); g.name = 'plantacao';
  const b = new Builder();
  const rnd = mulberry32(777);
  const box = (p, m = 0) => ({ x0: p.x - p.w / 2 + m, x1: p.x + p.w / 2 - m, z0: p.z - p.d / 2 + m, z1: p.z + p.d / 2 - m });
  const soil = (p) => { const r = box(p, 1.6); b.floor(M.soil, r.x1 - r.x0, r.z1 - r.z0, p.x, 0.03, p.z, 8); };
  const rows = (p, dz, dx, fn, m = 2.4) => {
    const r = box(p, m);
    for (let z = r.z0; z <= r.z1; z += dz) for (let x = r.x0 + (rnd() * dx) / 2; x <= r.x1; x += dx * (0.85 + rnd() * 0.3)) fn(x, z + (rnd() - 0.5) * 0.15);
  };
  // cerca de madeira (moirões e duas réguas) com porteira voltada para a estrada de terra
  const fence = (p) => {
    const r = box(p, 0.6), gateZ = p.z, side = p.x < RX ? r.x1 : r.x0;
    const seg = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), n = Math.max(1, Math.round(L / 3));
      for (let i = 0; i <= n; i++) b.box(M.woodDark, 0.12, 1.15, 0.12, x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n);
      for (const y of [0.45, 0.9]) b.box(M.wood, L, 0.1, 0.05, (x0 + x1) / 2, y, (z0 + z1) / 2, ry);
    };
    seg(r.x0, r.z0, r.x1, r.z0); seg(r.x0, r.z1, r.x1, r.z1);
    const other = side === r.x1 ? r.x0 : r.x1;
    seg(other, r.z0, other, r.z1);
    seg(side, r.z0, side, gateZ - 2.2); seg(side, gateZ + 2.2, side, r.z1);
    // porteira entreaberta
    const gx = side, open = p.x < RX ? -1 : 1;
    b.boxR(M.wood, 4.2, 0.1, 0.06, gx + open * 1.2, 0.75, gateZ - 0.6, 0, Math.PI / 2 - open * 0.55, 0);
    // placa com o nome do talhão
    const sx = side + (p.x < RX ? -1.2 : 1.2), sz = gateZ - 4.2;
    for (const dz of [-0.9, 0.9]) b.box(M.woodDark, 0.1, 1.5, 0.1, sx, 0, sz + dz);
    sign(g, p.nome, { x: sx, y: 1.2, z: sz, ry: p.x < RX ? Math.PI / 2 : -Math.PI / 2, h: 0.5, bg: '#5a3b22', fg: '#f6ead2', cw: 512, chh: 128, font: '700 64px Manrope, "Segoe UI", sans-serif', both: true });
  };

  // ---------- amoras ----------
  { const p = P.amoras; soil(p); fence(p);
    const list = []; rows(p, 2.6, 1.3, (x, z) => list.push({ x, z, ry: rnd() * 6.3, s: 0.85 + rnd() * 0.35 }));
    g.add(instanced(crossCard(1.6, 1.5, 3), M.berryBush, list));
    for (let z = box(p, 2.4).z0; z <= box(p, 2.4).z1; z += 2.6) for (const x of [box(p, 2).x0, box(p, 2).x1]) b.box(M.woodDark, 0.1, 1.6, 0.1, x, 0, z);
  }
  // ---------- milho ----------
  { const p = P.milho; soil(p); fence(p);
    const list = []; rows(p, 1.5, 0.9, (x, z) => list.push({ x, z, ry: rnd() * 6.3, s: 0.85 + rnd() * 0.3 }));
    g.add(instanced(crossCard(0.95, 2.2, 2), M.corn, list));
  }
  // ---------- pimenta ----------
  { const p = P.pimenta; soil(p); fence(p);
    const list = []; rows(p, 1.6, 0.8, (x, z) => list.push({ x, z, ry: rnd() * 6.3, s: 0.8 + rnd() * 0.4 }));
    g.add(instanced(crossCard(0.95, 0.95, 2), M.pepperBush, list));
  }
  // ---------- cenoura: fileiras contínuas de rama ----------
  { const p = P.cenoura; soil(p); fence(p);
    const ct = T.carrot.clone(); ct.wrapS = THREE.RepeatWrapping; ct.needsUpdate = true;
    const CAR = new THREE.MeshStandardMaterial({ map: ct, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85 }); CAR.userData.cast = false;
    const r = box(p, 2.4), L = r.x1 - r.x0;
    for (let z = r.z0; z <= r.z1; z += 0.85) for (const tilt of [-0.35, 0.35]) {
      const q = new THREE.PlaneGeometry(L, 0.42); scaleUV(q, L / 0.55, 1); q.translate(0, 0.21, 0); q.rotateX(tilt); q.translate(p.x, 0.03, z); b.add(CAR, q);
    }
  }
  // ---------- abacate (pomar) ----------
  { const p = P.abacate; fence(p);
    const r = box(p, 4);
    for (let x = r.x0; x <= r.x1 + 0.1; x += 7) for (let z = r.z0; z <= r.z1 + 0.1; z += 7) {
      const tx = x + (rnd() - 0.5) * 0.8, tz = z + (rnd() - 0.5) * 0.8;
      plant('broad', tx, tz, { s: 0.7 + rnd() * 0.12, color: rnd() < 0.5 ? '#3f6a2c' : '#46702f' });
      b.floor(M.dirt, 2.6, 2.6, tx, 0.035, tz, 2);
    }
  }
  // ---------- banana ----------
  { const p = P.banana; soil(p); fence(p);
    const bp = bananaPlant(), list = [];
    const r = box(p, 2.6);
    for (let x = r.x0; x <= r.x1; x += 3.4) for (let z = r.z0; z <= r.z1; z += 3.4) list.push({ x: x + (rnd() - 0.5) * 1.2, z: z + (rnd() - 0.5) * 1.2, ry: rnd() * 6.3, s: 0.9 + rnd() * 0.4 });
    g.add(instanced(bp.stem, solid(0x7c8a4a, 0.85), list));
    g.add(instanced(bp.leaves, M.banana, list));
    const bunch = new THREE.CylinderGeometry(0.16, 0.24, 0.6, 8); bunch.translate(0.35, 1.8, 0);
    g.add(instanced(bunch, solid(0x9aa83a, 0.7), list.filter((_, i) => i % 3 === 0)));
  }

  // ---------- estufa de cacau (vidro, vãos com telhado em duas águas) ----------
  { const p = P.cacau; soil(p); fence(p);
    const x0 = p.x - 27, x1 = p.x + 27, z0 = p.z - 21, z1 = p.z + 21, GH = 4.5, RH = 1.2, NS = 6, SW = (x1 - x0) / NS;
    const o = { mat: M.glassClear, frame: M.steel, step: 3, transom: false, fin: 0.08 };
    glassWall(b, x0, z1, x0, p.z + 1.8, 0, GH, o); glassWall(b, x0, p.z - 1.8, x0, z0, 0, GH, o);
    glassWall(b, x1, z0, x1, z1, 0, GH, o);
    glassWall(b, x0, z0, x1, z0, 0, GH, o); glassWall(b, x1, z1, x0, z1, 0, GH, o);
    const sl = Math.atan2(RH, SW / 2), wd = Math.hypot(SW / 2, RH) + 0.04;
    for (let i = 0; i < NS; i++) {
      const cx = x0 + SW * (i + 0.5);
      for (const sd of [-1, 1]) b.boxR(M.glassClear, wd, 0.03, z1 - z0, cx + sd * SW / 4, GH + RH / 2, p.z, 0, 0, -sd * sl);
      b.box(M.steel, 0.12, 0.12, z1 - z0, cx, GH + RH - 0.06, p.z);
      for (const zz of [z0, z1]) gable(b, M.glassClear, cx, GH, zz, SW, RH, 0.03, 0);
      for (let z = z0; z <= z1 + 0.1; z += 4.2) {
        for (const sd of [-1, 1]) b.boxR(M.steel, wd, 0.08, 0.08, cx + sd * SW / 4, GH + RH / 2, z, 0, 0, -sd * sl);
      }
    }
    for (let i = 0; i <= NS; i++) {
      const x = x0 + SW * i;
      b.box(M.steel, 0.22, 0.16, z1 - z0, x, GH - 0.16, p.z);
      for (let z = z0; z <= z1 + 0.1; z += 4.2) b.box(M.steel, 0.12, GH, 0.12, x, 0, z);
    }
    const AISLE = M.concrete.clone(); Object.assign(AISLE, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    const slab = (a0, c0, a1, c1) => { const q = new THREE.PlaneGeometry(a1 - a0, c1 - c0); q.rotateX(-Math.PI / 2); q.translate((a0 + a1) / 2, 0.06, (c0 + c1) / 2); planarUV(q, 4); b.add(AISLE, q); };
    slab(p.x - 1.2, z0, p.x + 1.2, z1); slab(x0, p.z - 1.2, x1, p.z + 1.2);
    // cacaueiros em fileiras (copa com frutos amarelos e alaranjados no tronco)
    const list = [];
    for (let x = x0 + 2; x <= x1 - 2; x += 3) {
      if (Math.abs(x - p.x) < 2) continue;
      for (let z = z0 + 2.2; z <= z1 - 2; z += 2.8) if (Math.abs(z - p.z) > 1.8) list.push({ x: x + (rnd() - 0.5) * 0.4, z: z + (rnd() - 0.5) * 0.4, ry: rnd() * 6.3, s: 0.85 + rnd() * 0.3 });
    }
    const trunk = new THREE.CylinderGeometry(0.06, 0.1, 1.3, 6); trunk.translate(0, 0.65, 0);
    const crown = crossCard(2.4, 2.2, 3); crown.translate(0, 0.9, 0);
    g.add(instanced(trunk, M.bark, list));
    g.add(instanced(crown, M.cacaoBush, list));
    const pod = new THREE.SphereGeometry(0.11, 8, 6); pod.scale(1, 1.6, 1); pod.translate(0.11, 1.0, 0);
    g.add(instanced(pod, solid(0xd88a1e, 0.6), list));
    // colisões das paredes (porta no lado oeste, de frente para a estrada)
    world.solid(x0 - 0.15, z0, x0 + 0.15, p.z - 1.8); world.solid(x0 - 0.15, p.z + 1.8, x0 + 0.15, z1);
    world.solid(x1 - 0.15, z0, x1 + 0.15, z1); world.solid(x0, z0 - 0.15, x1, z0 + 0.15); world.solid(x0, z1 - 0.15, x1, z1 + 0.15);
    sign(g, 'ESTUFA DE CACAU', { x: x0 - 0.1, y: GH + 0.5, z: p.z, ry: -Math.PI / 2, h: 0.6, bg: '#5a3b22', fg: '#f6ead2', cw: 768, chh: 128, font: '700 64px Manrope, "Segoe UI", sans-serif' });
  }

  // ---------- Casa do Chocolate, barcaça de secagem e lago ----------
  { const p = P.casa, TELHA = solid(0x9b4a2c, 0.85), CHOC = solid(0x4a2a1a, 0.6), CREAM = M.stucco;
    const hx0 = -233, hx1 = -217, hz0 = 213, hz1 = 223, H = 4.2, hcx = (hx0 + hx1) / 2, hcz = (hz0 + hz1) / 2;
    b.span(M.brick, hx0, 0, hz0, hx1, 1.0, hz1, 2);
    b.span(CREAM, hx0 + 0.05, 1.0, hz0 + 0.05, hx1 - 0.05, H, hz1 - 0.05, 4);
    for (const x of [hx0, hx1]) for (const z of [hz0, hz1]) b.span(CHOC, x - 0.15, 0, z - 0.15, x + 0.15, H + 0.1, z + 0.15);
    b.span(CHOC, hx0 - 0.1, H - 0.25, hz0 - 0.1, hx1 + 0.1, H, hz1 + 0.1);
    const rh = 2.6, half = (hz1 - hz0) / 2 + 0.8, sl = Math.atan2(rh, half), wd = Math.hypot(half, rh) + 0.1;
    for (const s of [-1, 1]) b.boxR(TELHA, hx1 - hx0 + 1.2, 0.2, wd, hcx, H + rh / 2 + 0.05, hcz + s * half / 2, s * sl, 0, 0);
    for (const x of [hx0 + 0.1, hx1 - 0.1]) gable(b, CREAM, x, H, hcz, hz1 - hz0, rh, 0.3, Math.PI / 2);
    b.span(M.brick, hx1 - 3.2, H, hz0 + 1.4, hx1 - 2.2, H + rh + 1.6, hz0 + 2.4, 2);
    // janelões e porta voltados para o sul (lago) e para o oeste (estrada)
    for (const x of [hx0 + 2.5, hx0 + 6, hx1 - 6, hx1 - 2.5]) { b.span(M.glass, x - 1.1, 1.2, hz1 - 0.02, x + 1.1, 3.4, hz1 + 0.02); b.span(CHOC, x - 1.2, 1.1, hz1, x + 1.2, 1.2, hz1 + 0.12); }
    b.span(M.glass, hx0 - 0.02, 1.0, hcz - 1.2, hx0 + 0.02, 3.4, hcz + 1.2);
    b.span(CHOC, hx0 - 0.08, 3.4, hcz - 1.4, hx0 + 0.02, 3.6, hcz + 1.4);
    // varanda com mesas de degustação
    b.span(M.woodDark, hx0, 0, hz1, hx1, 0.3, hz1 + 4, 1.6);
    pergola(b, hcx, hz1 + 2.1, 16, 4, 2.7, { y: 0.3, slat: 0.5 });
    for (const x of [hx0 + 3, hcx, hx1 - 3]) {
      b.vcyl(VC.satin, '#f4efe6', 0.5, 0.5, 0.05, x, 1.05, hz1 + 2.2, 16); b.vcyl(VC.metal, '#2b2d30', 0.05, 0.05, 0.75, x, 0.3, hz1 + 2.2, 6);
      for (const dx of [-0.8, 0.8]) b.vbox(VC.satin, '#7a4a2a', 0.45, 0.45, 0.45, x + dx, 0.3, hz1 + 2.2);
    }
    sign(g, 'CASA DO CHOCOLATE', { x: hcx, y: H + 0.55, z: hz1 + 0.55, h: 0.75, bg: '#4a2a1a', fg: '#f5d9a8', cw: 1024, chh: 128, glowAmt: 0.9, font: '700 72px Georgia, "Times New Roman", serif' });
    world.solid(hx0, hz0, hx1, hz1);
    world.floor(hx0, hz1, hx1, hz1 + 4, 0.3);
    // barcaça: estrado de madeira com amêndoas de cacau secando e telhado de correr
    const bx0 = hx0, bx1 = hx0 + 10, bz0 = hz0 - 7.5, bz1 = hz0 - 1.5;
    b.span(M.woodDark, bx0, 0, bz0, bx1, 0.8, bz1, 1.6);
    b.floor(solid(0x5e3a22, 0.9), bx1 - bx0 - 0.4, bz1 - bz0 - 0.4, (bx0 + bx1) / 2, 0.82, (bz0 + bz1) / 2);
    for (const z of [bz0, bz1]) b.span(M.steel, bx0, 2.4, z - 0.06, bx1 + 6, 2.5, z + 0.06);
    for (const x of [bx0, bx1, bx1 + 6]) for (const z of [bz0, bz1]) { b.box(M.steel, 0.1, 2.4, 0.1, x, 0, z); world.solidBox(x, z, 0.2, 0.2); }
    b.span(M.metalBuild, bx0 + 4.2, 2.5, bz0 - 0.2, bx1 + 5.8, 2.6, bz1 + 0.2, 2);
    world.solid(bx0, bz0, bx1, bz1);
    sign(g, 'Barcaça: secagem das amêndoas', { x: (bx0 + bx1) / 2, y: 0.42, z: bz1 + 0.03, h: 0.32, bg: '#f6ead2', fg: '#4a2a1a', cw: 1024, chh: 128, font: '700 56px Manrope, "Segoe UI", sans-serif' });
    // lago orgânico com pedras, deque e gazebo
    const lx = -193, lz = 234, Rx = 14, Rz = 11, N = 64, pts = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, k = 1 + 0.1 * Math.sin(3 * a + 0.7) + 0.06 * Math.cos(5 * a);
      pts.push([lx + Math.cos(a) * Rx * k, lz + Math.sin(a) * Rz * k]);
    }
    const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const lake = new THREE.ShapeGeometry(sh, 2); lake.rotateX(-Math.PI / 2); lake.translate(0, 0.06, 0);
    { const uv = lake.attributes.uv, pp = lake.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i) / 7, -pp.getZ(i) / 7); }
    b.add(waterMat('lago'), lake);
    const eshape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(lx + (x - lx) * 1.1, -(lz + (z - lz) * 1.1))));
    eshape.holes.push(new THREE.Path(pts.map(([x, z]) => new THREE.Vector2(lx + (x - lx) * 0.99, -(lz + (z - lz) * 0.99)))));
    const edge = new THREE.ShapeGeometry(eshape, 2);
    edge.rotateX(-Math.PI / 2); edge.translate(0, 0.035, 0); b.add(M.dirt, edge);
    for (let i = 0; i < N; i += 1) {
      const [x, z] = pts[i], s = 0.35 + rnd() * 0.45;
      b.sphere(M.stone, s, lx + (x - lx) * 1.04, 0.05, lz + (z - lz) * 1.04, { ws: 7, hs: 5, sy: 0.55 });
      if (i % 5 === 0) plant('shrub', lx + (x - lx) * 1.16, lz + (z - lz) * 1.16, { s: 0.28 });
    }
    // margem como obstáculo (menos onde começa o deque)
    for (const [x, z] of pts) if (!(x < lx - Rx * 0.6 && Math.abs(z - lz) < 2.6)) world.round(x, z, 1.3);
    const py = 0.4, pz = lz, px0 = lx - Rx - 4, px1 = lx - 3;
    b.span(M.wood, px0, py - 0.12, pz - 1.3, px1, py, pz + 1.3, 1.6);
    for (let x = px0 + 1; x <= px1; x += 2.5) for (const dz of [-1.2, 1.2]) b.box(M.woodDark, 0.15, py + 0.3, 0.15, x, -0.3, pz + dz);
    world.floors.push({ x0: px0, z0: pz - 1.3, x1: px1, z1: pz + 1.3, h: py });
    const gx = px1 + 2.2, R = 3;
    b.cyl(M.wood, R + 0.4, R + 0.4, 0.15, gx, py - 0.15, pz, 20);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.box(M.woodDark, 0.16, 2.6, 0.16, gx + Math.cos(a) * R, py, pz + Math.sin(a) * R); }
    const roof = new THREE.ConeGeometry(R + 0.9, 1.6, 6); roof.translate(gx, py + 3.4, pz); b.add(TELHA, roof);
    world.floors.push({ x: gx, z: pz, r: R + 0.4, h: py });
    benches(g, [{ x: lx, z: lz + Rz + 3, ry: Math.PI }, { x: lx + 7, z: lz + Rz + 1.5, ry: Math.PI }, { x: lx + Rx + 3, z: lz, ry: -Math.PI / 2 }], 2);
    b.floor(M.pavers, hx0 - RX - 3, 3, (RX + 3 + hx0) / 2, 0.05, hcz, 4);
    b.floor(M.pavers, 3, pz - hz1 - 4, px0 - 1, 0.05, (hz1 + 4 + pz) / 2, 4);
    for (const [x, z] of [[-178, 212], [-180, 250], [-210, 250], [-236, 248]]) plant('broad', x, z, { s: 0.9 });
  }

  // ---------- trator estacionado ----------
  { const tx = -250, tz = 203.5;
    b.vbox(VC.gloss, '#2f7d32', 2.6, 1.0, 1.3, tx, 0.8, tz); b.vbox(VC.gloss, '#2f7d32', 1.1, 1.2, 1.3, tx - 0.6, 1.8, tz);
    b.vbox(VC.gloss, '#1c2830', 1.0, 0.9, 1.2, tx - 0.6, 1.95, tz); b.vbox(VC.satin, '#f2c230', 1.3, 0.08, 1.45, tx - 0.6, 3.0, tz);
    for (const [dx, r, w] of [[-1.0, 0.8, 0.45], [1.0, 0.5, 0.35]]) for (const s of [-1, 1]) b.vcyl(VC.matte, '#1a1a1a', r, r, w, tx + dx, r, tz + s * 0.85, 14, { rx: Math.PI / 2, center: true });
    b.vcyl(VC.metal, '#3a3d42', 0.06, 0.06, 1.0, tx + 0.9, 1.8, tz - 0.3, 6);
    world.solidBox(tx, tz, 3.4, 2.4);
  }

  b.build(g);
  block(-312, 36, -170, 258);
  scene.add(g);
  world.pinY.plantacao = 14;
  world.walkStart.plantacao = { x: RX, z: 36, lx: RX, lz: 120 };
  return g;
}
