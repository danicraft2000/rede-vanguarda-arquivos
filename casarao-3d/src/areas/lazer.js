// Lazer: churrasqueira moderna, playground, parque aquático coberto (galpão em abóbada
// translúcida com toboáguas) e o mirante no alto do morro.
import * as THREE from 'three';
import { AREAS } from '../layout.js';
import { M, VC, solid } from '../materials.js';
import { Builder, instanced, boxGeo, paint, combine } from '../util.js';
import { glassWall, glassRail, pergola, benches, planter, rim, floorWithHoles, stairs } from './kit.js';
import { waterSurface, poolBasin, waterMat } from '../water.js';
import { plant, block } from '../vegetation.js';
import { hillH, MIR } from '../terrain.js';
import { world } from './world.js';

const A = Object.fromEntries(AREAS.map(a => [a.id, a]));

export function buildLazer(scene) {
  const g = new THREE.Group(); g.name = 'lazer';
  const b = new Builder();

  // ---------- churrasqueira ----------
  { const C = A.churrasqueira, x0 = C.x - 13, x1 = C.x + 13, z0 = C.z - 8, z1 = C.z + 8;
    b.span(M.slate, x0, 0, z0, x1, 0.12, z1, 2);
    b.span(M.slab, x0 + 1, 3.6, z0 + 1, x1 - 1, 4.05, z1 - 1);
    b.span(M.wood, x0 + 1.2, 3.55, z0 + 1.2, x1 - 1.2, 3.6, z1 - 1.2);
    for (const x of [x0 + 2, C.x, x1 - 2]) for (const z of [z0 + 2, z1 - 2]) { b.box(M.frame, 0.22, 3.5, 0.22, x, 0.1, z); world.solidBox(x, z, 0.3, 0.3); }
    // bancada de pedra com churrasqueira e chaminé
    b.span(M.stone, x0 + 2, 0.12, z0 + 1.2, x1 - 6, 1.0, z0 + 2.1, 3);
    b.span(M.slate, x0 + 1.9, 1.0, z0 + 1.1, x1 - 5.9, 1.08, z0 + 2.2, 2);
    b.span(solid(0x1a1a1a, 0.6, 0.6), x0 + 4, 1.08, z0 + 1.3, x0 + 7.5, 1.12, z0 + 2.0);
    b.span(M.stone, x0 + 4.2, 1.08, z0 + 1.2, x0 + 7.3, 2.4, z0 + 2.1, 3);
    b.span(M.stone, x0 + 5.1, 2.4, z0 + 1.3, x0 + 6.4, 6.2, z0 + 2.0, 3);
    world.solid(x0 + 2, z0 + 1.2, x1 - 6, z0 + 2.1);
    // forno de pizza (cúpula de tijolo)
    b.span(M.stone, x1 - 4.8, 0.12, z0 + 1.0, x1 - 2.6, 1.0, z0 + 3.2, 3);
    b.sphere(M.brick, 1.05, x1 - 3.7, 1.0, z0 + 2.1, { half: true, ws: 18, hs: 8 });
    b.cyl(M.brick, 0.16, 0.18, 1.4, x1 - 3.7, 1.9, z0 + 1.6, 10);
    world.solid(x1 - 4.8, z0 + 1, x1 - 2.6, z0 + 3.2);
    // mesas compridas com bancos (40 lugares) e luminárias pendentes
    for (let i = 0; i < 4; i++) {
      const tx = x0 + 4 + i * 5.6, tz = C.z + 1.5;
      b.vbox(VC.satin, '#8a5a3a', 1.0, 0.06, 4.6, tx, 0.74, tz); b.vbox(VC.metal, '#2b2d30', 0.8, 0.74, 0.1, tx, 0.12, tz - 1.8); b.vbox(VC.metal, '#2b2d30', 0.8, 0.74, 0.1, tx, 0.12, tz + 1.8);
      for (const s of [-1, 1]) b.vbox(VC.satin, '#8a5a3a', 0.35, 0.45, 4.4, tx + s * 0.85, 0.12, tz);
      world.solidBox(tx, tz, 2.2, 4.6);
      b.sphere(M.lamp, 0.22, tx, 2.9, tz, { ws: 12, hs: 8 }); b.cyl(M.frame, 0.01, 0.01, 0.65, tx, 3.0, tz, 4);
    }
    for (const x of [x0 - 1, x1 + 1]) planter(b, x, C.z, 1.4, 12, 0.5);
    plant('broad', x0 - 6, z0 - 4); plant('broad', x1 + 5, z1 + 6);
    block(x0 - 3, z0 - 3, x1 + 3, z1 + 3);
  }

  // ---------- playground ----------
  { const Pg = A.playground, x0 = Pg.x - 15, x1 = Pg.x + 15, z0 = Pg.z - 13, z1 = Pg.z + 13;
    b.span(M.rubberBlue, x0, 0, z0, Pg.x, 0.1, z1, 2); b.span(M.rubberOrange, Pg.x, 0, z0, x1, 0.1, z1, 2);
    b.span(M.woodDark, x0 - 0.15, 0, z0 - 0.15, x1 + 0.15, 0.25, z0, 1.6); b.span(M.woodDark, x0 - 0.15, 0, z1, x1 + 0.15, 0.25, z1 + 0.15, 1.6);
    b.span(M.woodDark, x0 - 0.15, 0, z0, x0, 0.25, z1, 1.6); b.span(M.woodDark, x1, 0, z0, x1 + 0.15, 0.25, z1, 1.6);
    // torre com dois escorregadores
    const tx = Pg.x + 5, tz = Pg.z - 3;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.vbox(VC.satin, '#f2c230', 0.16, 4.2, 0.16, tx + sx * 1.6, 0.1, tz + sz * 1.6);
    b.vbox(VC.satin, '#d9d2c3', 3.4, 0.12, 3.4, tx, 2.0, tz);
    const roofP = new THREE.ConeGeometry(2.7, 1.5, 4); roofP.rotateY(Math.PI / 4); roofP.translate(tx, 5.0, tz); b.vgeo(VC.satin, '#d8442e', roofP);
    for (const [dz, col] of [[1, '#2f8fd8'], [-1, '#43b36a']]) {
      const len = 4.6, ang = Math.atan2(2.0, len - 0.6);
      b.vboxR(VC.gloss, col, 0.9, 0.08, len, tx + 0.6, 1.05, tz + dz * (1.7 + len / 2 - 0.4), dz * ang, 0, 0);
      for (const s of [-1, 1]) b.vboxR(VC.gloss, col, 0.06, 0.25, len, tx + 0.6 + s * 0.45, 1.2, tz + dz * (1.7 + len / 2 - 0.4), dz * ang, 0, 0);
    }
    for (let i = 0; i < 7; i++) b.vbox(VC.metal, '#9aa1a8', 0.9, 0.05, 0.05, tx - 1.95, 0.25 + i * 0.28, tz - 0.3); // escada
    world.solidBox(tx, tz, 3.6, 3.6);
    // balanços (3 lugares)
    const sx0 = Pg.x - 9, sz0 = Pg.z + 4;
    for (const s of [-1, 1]) { b.vboxR(VC.metal, '#3a6fb0', 0.12, 3.0, 0.12, sx0 + s * 3.4, 1.45, sz0 - 0.6, 0.22, 0, 0); b.vboxR(VC.metal, '#3a6fb0', 0.12, 3.0, 0.12, sx0 + s * 3.4, 1.45, sz0 + 0.6, -0.22, 0, 0); }
    b.vbox(VC.metal, '#3a6fb0', 7.2, 0.14, 0.14, sx0, 2.85, sz0);
    for (let i = -1; i <= 1; i++) {
      const x = sx0 + i * 2.1;
      for (const s of [-0.25, 0.25]) b.vbox(VC.metal, '#b8bec4', 0.02, 2.25, 0.02, x + s, 0.6, sz0);
      b.vbox(VC.satin, '#202326', 0.6, 0.05, 0.25, x, 0.55, sz0);
    }
    world.solidBox(sx0, sz0, 7.4, 1.6);
    // gangorra, gira-gira e caixa de areia
    b.vbox(VC.satin, '#f2c230', 0.3, 0.5, 0.3, Pg.x - 9, 0.1, Pg.z - 6);
    b.vboxR(VC.satin, '#d8442e', 4.0, 0.1, 0.35, Pg.x - 9, 0.62, Pg.z - 6, 0, 0, 0.12);
    b.vcyl(VC.satin, '#43b36a', 1.4, 1.4, 0.12, Pg.x - 2, 0.35, Pg.z + 7, 24); b.vcyl(VC.metal, '#9aa1a8', 0.06, 0.06, 1.0, Pg.x - 2, 0.35, Pg.z + 7, 8);
    b.span(M.woodDark, Pg.x + 7, 0.1, Pg.z + 4, Pg.x + 13, 0.4, Pg.z + 10, 1.6);
    b.span(M.sand, Pg.x + 7.2, 0.1, Pg.z + 4.2, Pg.x + 12.8, 0.38, Pg.z + 9.8, 3);
    benches(g, [{ x: x0 + 3, z: z1 + 1.5, ry: Math.PI }, { x: x0 + 9, z: z1 + 1.5, ry: Math.PI }, { x: x1 - 3, z: z1 + 1.5, ry: Math.PI }]);
    for (const [x, z] of [[x0 - 4, z0 - 3], [x1 + 4, z0 - 2], [x1 + 4, z1 + 3]]) plant('broad', x, z, { s: 1.1 });
    block(x0 - 2, z0 - 2, x1 + 2, z1 + 2);
  }

  // ---------- parque aquático coberto ----------
  { const Q = A.aquatico, x0 = Q.x - Q.w / 2, x1 = Q.x + Q.w / 2, z0 = Q.z - Q.d / 2, z1 = Q.z + Q.d / 2;
    const FY = 1.0, WALL = 6.5, R = Q.d / 2, RISE = 13;
    // piso interno elevado com furos para as piscinas
    const wave = { x0: x0 + 6, z0: z0 + 6, x1: x0 + 46, z1: z0 + 30 };
    const kidsP = { x: x1 - 16, z: z1 - 14, r: 8 };
    floorWithHoles(b, M.travertine, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x, z]), [wave, kidsP], FY);
    rim(b, M.concrete, x0, z0, x1, z1, 0, FY, 0.3, 4);
    // piscina de ondas (rasa de um lado) e piscina infantil
    poolBasin(b, { x: (wave.x0 + wave.x1) / 2, z: (wave.z0 + wave.z1) / 2, w: wave.x1 - wave.x0, d: wave.z1 - wave.z0, topY: FY, depth: FY - 0.02, waterGap: 0.15 });
    poolBasin(b, { x: kidsP.x, z: kidsP.z, r: kidsP.r, topY: FY, depth: FY - 0.02, waterGap: 0.15, tipo: 'infantil' });
    // rio lento (anel raso em volta de uma ilha com palmeiras)
    const rx = x0 + 70, rz = Q.z - 4;
    const river = new THREE.RingGeometry(6, 10, 48, 1); river.rotateX(-Math.PI / 2); river.translate(rx, FY + 0.06, rz);
    const ruv = river.attributes.uv, rp = river.attributes.position; for (let i = 0; i < ruv.count; i++) ruv.setXY(i, rp.getX(i) / 3, rp.getZ(i) / 3);
    b.add(waterMat('piscina'), river);
    b.cyl(M.limestone, 10.3, 10.3, 0.35, rx, FY, rz, 48, { open: true });
    b.cyl(M.limestone, 6, 6, 0.4, rx, FY, rz, 32); b.cyl(M.lawn, 5.8, 5.8, 0.02, rx, FY + 0.4, rz, 32);
    // torre dos toboáguas e 3 tobogãs coloridos em espiral
    const tx = x0 + 52, tz = z0 + 10, TH = 11;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(M.steel, 0.3, TH, 0.3, tx + sx * 2, FY, tz + sz * 2);
    for (const y of [FY + 4, FY + 8, FY + TH]) b.span(M.metalBuild, tx - 2.3, y - 0.2, tz - 2.3, tx + 2.3, y, tz + 2.3, 2);
    b.span(M.slab, tx - 3, FY + TH + 2.4, tz - 3, tx + 3, FY + TH + 2.7, tz + 3);
    const cols = ['#e8452c', '#f2b51f', '#2a7fd4'];
    cols.forEach((c, i) => {
      const pts = [], turns = 1.6 + i * 0.35, top = FY + TH - 0.4 - i * 3.2, r0 = 4 + i * 1.6;
      for (let k = 0; k <= 60; k++) {
        const t = k / 60, a = i * 2.1 + t * turns * Math.PI * 2;
        pts.push(new THREE.Vector3(tx + Math.cos(a) * (r0 + t * 4) + t * (8 + i * 4), top - t * (top - FY - 0.7), tz + Math.sin(a) * (r0 + t * 3) + t * 10));
      }
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.62, 12, false);
      paint(tube, c); b.add(VC.gloss, tube);
    });
    world.solidBox(tx, tz, 4.6, 4.6);
    // balde gigante
    const bx = x1 - 16, bz = z0 + 12;
    for (const s of [-1, 1]) b.vbox(VC.satin, '#2a7fd4', 0.4, 9, 0.4, bx + s * 2.5, FY, bz);
    b.vbox(VC.satin, '#2a7fd4', 5.4, 0.4, 0.4, bx, FY + 9, bz);
    b.vcyl(VC.gloss, '#f2b51f', 1.6, 1.1, 2.0, bx, FY + 6.6, bz, 20);
    b.vbox(VC.satin, '#43b36a', 7, 0.35, 7, bx, FY, bz);
    world.solidBox(bx, bz, 7, 7);
    // galpão: paredes laterais de vidro, arcos de aço e abóbada translúcida
    glassWall(b, x0, z0, x1, z0, FY, WALL - FY, { step: 4 }); glassWall(b, x1, z1, x0, z1, FY, WALL - FY, { step: 4 });
    const arcs = 12;
    for (let i = 0; i <= arcs; i++) {
      const x = x0 + (i / arcs) * Q.w;
      const arc = new THREE.TorusGeometry(R, 0.22, 6, 36, Math.PI);
      arc.scale(1, RISE / R, 1); arc.rotateY(Math.PI / 2); arc.translate(x, WALL, Q.z);
      b.add(M.steel, arc);
      if (i > 0 && i < arcs) for (const s of [-1, 1]) b.box(M.steel, 0.35, WALL, 0.35, x, 0, Q.z + s * R);
    }
    const vault = new THREE.CylinderGeometry(R, R, Q.w, 48, 1, true, 0, Math.PI);
    vault.rotateZ(Math.PI / 2); vault.scale(1, RISE / R, 1);
    vault.translate(Q.x, WALL, Q.z);
    const poly = new THREE.MeshStandardMaterial({ color: 0xe6f1f2, roughness: 0.35, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.5 });
    poly.userData.cast = false;
    b.add(poly, vault);
    // empenas: vidro em meia-lua nas duas pontas
    for (const [x, ry] of [[x0, -Math.PI / 2], [x1, Math.PI / 2]]) {
      const sh = new THREE.Shape(); sh.moveTo(-R, 0);
      for (let k = 0; k <= 24; k++) { const a = Math.PI - (k / 24) * Math.PI; sh.lineTo(Math.cos(a) * R, Math.sin(a) * RISE); }
      sh.lineTo(R, -(WALL - FY)); sh.lineTo(-R, -(WALL - FY)); sh.closePath();
      const eg = new THREE.ShapeGeometry(sh, 4); eg.rotateY(ry); eg.translate(x, WALL, Q.z);
      b.add(M.glassClear, eg);
    }
    b.span(M.lamp, x0 - 0.1, WALL - 0.05, z1 + 0.25, x1 + 0.1, WALL, z1 + 0.35);
    world.solid(x0, z0 - 0.3, x1, z0 + 0.3); world.solid(x0, z1 - 0.3, x1, z1 + 0.3);
    world.solid(x0 - 0.3, z0, x0 + 0.3, Q.z - 4); world.solid(x0 - 0.3, Q.z + 4, x0 + 0.3, z1); world.solid(x1 - 0.3, z0, x1 + 0.3, z1);
    world.solid(wave.x0, wave.z0, wave.x1, wave.z1); world.round(kidsP.x, kidsP.z, kidsP.r); world.round(rx, rz, 10.3);
    world.floor(x0, z0, x1, z1, FY);
    for (const [x, z] of [[x0 + 30, z1 - 10], [x0 + 38, z1 - 8], [rx, rz], [rx + 2, rz - 1]]) plant('california', x, z, { y: FY + 0.4, s: 0.55 });
    for (let i = 0; i < 8; i++) b.vbox(VC.satin, '#f3efe6', 0.8, 0.35, 2, x0 + 8 + i * 4.5, FY, z1 - 4);
    block(x0 - 4, z0 - 4, x1 + 4, z1 + 4);
    world.walkStart.aquatico = { x: x0 + 3, z: Q.z, lx: Q.x, lz: Q.z };
  }

  // ---------- mirante ----------
  { const top = MIR.h, mx = MIR.x, mz = MIR.z;
    // caminho de pedra subindo o morro
    const path = new THREE.PlaneGeometry(4, 40, 1, 40); path.rotateX(-Math.PI / 2); path.translate(mx, 0, -206);
    const pp = path.attributes.position;
    for (let i = 0; i < pp.count; i++) pp.setY(i, hillH(pp.getX(i), pp.getZ(i)) + 0.06);
    const puv = path.attributes.uv; for (let i = 0; i < puv.count; i++) puv.setXY(i, pp.getX(i) / 4, pp.getZ(i) / 4);
    path.computeVertexNormals(); b.add(M.pavers, path);
    // deque circular no topo e torre de aço e madeira
    b.cyl(M.stone, 9, 9.4, 0.8, mx, top - 0.5, mz, 40); b.cyl(M.wood, 9, 9, 0.05, mx, top + 0.3, mz, 40);
    world.floors.push({ x: mx, z: mz, r: 9.2, h: top + 0.35 });
    const TW = 6, levels = [top + 6, top + 12, top + 18];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(M.steel, 0.4, 18.4, 0.4, mx + sx * TW / 2, top + 0.3, mz + sz * TW / 2);
    for (const y of levels) {
      b.span(M.wood, mx - TW / 2 - 0.6, y - 0.25, mz - TW / 2 - 0.6, mx + TW / 2 + 0.6, y, mz + TW / 2 + 0.6, 1.6);
      const e = TW / 2 + 0.5;
      glassRail(b, mx - e, mz - e, mx + e, mz - e, y); glassRail(b, mx + e, mz - e, mx + e, mz + e, y);
      glassRail(b, mx + e, mz + e, mx - e, mz + e, y); glassRail(b, mx - e, mz + e, mx - e, mz - e, y);
    }
    for (let i = 0; i < 3; i++) { // lances de escada entre os pisos (em diagonal)
      const y0 = i === 0 ? top + 0.3 : levels[i - 1], y1 = levels[i], dz = i % 2 ? -1 : 1;
      const len = Math.hypot(5.4, y1 - y0);
      b.boxR(M.metalBuild, 1.1, 0.18, len, mx + TW / 2 + 1.3, (y0 + y1) / 2, mz, -dz * Math.atan2(y1 - y0, 5.4), 0, 0);
    }
    b.span(M.slab, mx - TW / 2 - 1.2, top + 21.2, mz - TW / 2 - 1.2, mx + TW / 2 + 1.2, top + 21.5, mz + TW / 2 + 1.2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(M.steel, 0.15, 3.2, 0.15, mx + sx * (TW / 2 + 0.4), top + 18, mz + sz * (TW / 2 + 0.4));
    b.span(M.lamp, mx - TW / 2 - 1.1, top + 21.15, mz + TW / 2 + 1.05, mx + TW / 2 + 1.1, top + 21.2, mz + TW / 2 + 1.15);
    world.solidBox(mx, mz, TW + 0.6, TW + 0.6);
    benches(g, [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI * 2 + 0.3; return { x: mx + Math.cos(a) * 7.6, y: top + 0.35, z: mz + Math.sin(a) * 7.6, ry: -a - Math.PI / 2 }; }));
    world.walkStart.mirante = { x: mx, z: -190, lx: mx, lz: mz };
  }

  b.build(g);
  scene.add(g);
  world.pinY.churrasqueira = 7; world.pinY.playground = 7; world.pinY.aquatico = 22; world.pinY.mirante = 36;
  world.walkStart.churrasqueira = { x: A.churrasqueira.x, z: A.churrasqueira.z + 11, lx: A.churrasqueira.x, lz: A.churrasqueira.z };
  world.walkStart.playground = { x: A.playground.x, z: A.playground.z + 16, lx: A.playground.x, lz: A.playground.z };
  return g;
}

