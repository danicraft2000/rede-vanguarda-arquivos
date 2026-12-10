// Entrada: portal monumental com guarita 24h e fontes, estacionamento com cobertura solar
// e a galeria de vidro com os 9 carros da coleção em plataformas giratórias.
import * as THREE from 'three';
import { AREAS, CARS, CAMBIO } from '../layout.js';
import { M, VC, solid } from '../materials.js';
import { Builder, instanced, mulberry32 } from '../util.js';
import { glassBox, sign, floodPoles, planter, rim } from './kit.js';
import { waterSurface, fountainJets } from '../water.js';
import { commonCar } from '../models.js';
import { makeCar, CAR_KIND } from '../cars.js';
import { plant, block } from '../vegetation.js';
import { world } from './world.js';

const A = Object.fromEntries(AREAS.map(a => [a.id, a]));
const fmt = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export function buildEntrada(scene) {
  const g = new THREE.Group(); g.name = 'entrada';
  const b = new Builder();

  // ---------- portal ----------
  const pz = A.portal.z; // 271
  for (const sx of [-1, 1]) {
    const x = sx * 12;
    b.span(M.stone, x - 2.6, 0, pz - 4.5, x + 2.6, 14, pz + 4.5, 3);
    b.span(M.limestone, x - 2.8, 14, pz - 4.7, x + 2.8, 14.4, pz + 4.7);
    b.span(M.stone, sx * 14.6, 0, pz - 0.6, sx * 23, 4, pz + 0.6, 3);           // muros laterais
    b.span(M.limestone, sx * 14.6, 4, pz - 0.75, sx * 23, 4.2, pz + 0.75);
    world.solid(x - 2.6, pz - 4.5, x + 2.6, pz + 4.5); world.solid(sx * 14.6, pz - 0.6, sx * 23, pz + 0.6);
  }
  b.span(M.woodDark, -9.4, 10.6, pz - 1.6, 9.4, 13.8, pz + 1.6, 1.6);             // viga de madeira
  b.span(M.frame, -9.4, 10.45, pz - 1.7, 9.4, 10.6, pz + 1.7);
  b.span(M.lamp, -9.2, 10.4, pz + 1.45, 9.2, 10.45, pz + 1.6);
  for (const [z, ry] of [[pz + 1.62, 0], [pz - 1.62, Math.PI]]) {
    sign(g, 'CASARÃO DA REDE\nVANGUARDA DE FÃS', { x: 0, y: 12.2, z, ry, h: 2.7, glowAmt: 1.4, fg: '#f3e6c8', font: '800 150px Manrope, "Segoe UI", sans-serif', cw: 1536, chh: 400 });
  }
  // guarita 24h (caixa de vidro com laje e pedra) + cancelas
  b.span(M.stone, 16, 0, 256, 17, 3.4, 264, 3);
  glassBox(b, 17, 256, 24, 264, 0, 3.0, { step: 1.4, mat: M.glassDark });
  b.span(M.slab, 15, 3.0, 254.5, 25.5, 3.45, 265.5);
  b.span(M.lamp, 15.6, 2.97, 265.2, 25, 3.0, 265.35);
  sign(g, 'GUARITA 24H', { x: 20.5, y: 2.2, z: 264.15, h: 0.45, glowAmt: 1.2, fg: '#ffffff' });
  world.solid(16, 256, 24, 264);
  for (const [x, dir] of [[-8.6, 1], [8.6, -1]]) {
    b.box(M.frame, 0.5, 1.1, 0.5, x, 0, 262);
    const arm = new THREE.BoxGeometry(7.4, 0.12, 0.12); arm.translate(dir * 3.9, 1.0, 0);
    const stripes = new THREE.Mesh(arm, solid(0xd83a2a, 0.5)); stripes.position.set(x, 0, 262); g.add(stripes);
  }
  // fontes do portal (dois espelhos com jatos em arco)
  const jets = [];
  for (const sx of [-1, 1]) {
    const cx = sx * 35, cz = 262;
    rim(b, M.stone, cx - 9, cz - 3, cx + 9, cz + 3, 0, 0.55, 0.5, 3);
    b.floor(M.poolTile, 18, 6, cx, 0.02, cz, 2);
    waterSurface(b, 'fonte', { x: cx, y: 0.42, z: cz, w: 18, d: 6 });
    world.solidBox(cx, cz, 19, 7);
    for (let i = 0; i < 9; i++) {
      const x = cx - 8 + i * 2;
      jets.push({ x, y: 0.45, z: cz + 2.6, dx: 0, dy: 1, dz: -0.42, v: 6.2, n: 60, color: 0x9fd8ff, size: 0.2 });
      jets.push({ x, y: 0.45, z: cz - 2.6, dx: 0, dy: 1, dz: 0.42, v: 6.2, n: 60, color: 0x9fd8ff, size: 0.2 });
    }
  }
  g.add(fountainJets(jets));
  block(-48, 250, 48, 280);

  // ---------- estacionamento ----------
  const E = A.estacionamento, ex0 = E.x - E.w / 2, ex1 = E.x + E.w / 2, ez0 = E.z - E.d / 2, ez1 = E.z + E.d / 2;
  b.floor(M.asphalt, E.w, E.d, E.x, 0.04, E.z, 6);
  b.span(M.concrete, ex0 - 0.3, 0, ez0 - 0.3, ex1 + 0.3, 0.15, ez0, 2);
  const N = 30, sw = 2.6, rowL = N * sw, sx0 = E.x - rowL / 2;
  const zA = ez0 + 2 + 2.6, zB = zA + 5.2; // centros das fileiras (encostadas uma na outra)
  for (let i = 0; i <= N; i++) {
    const x = sx0 + i * sw;
    b.floor(M.slab, 0.12, 5.0, x, 0.06, zA, 4); b.floor(M.slab, 0.12, 5.0, x, 0.06, zB, 4);
  }
  // cobertura solar (pórtico de aço + painéis inclinados)
  const cz = (zA + zB) / 2;
  for (let i = 0; i <= 10; i++) {
    const x = sx0 + i * (rowL / 10);
    b.box(M.frame, 0.3, 3.4, 0.3, x, 0, cz); world.solidBox(x, cz, 0.4, 0.4);
    b.boxR(M.frame, 0.2, 0.3, 11.4, x, 3.4, cz, 0, 0, 0);
  }
  for (const side of [-1, 1]) for (let x = sx0; x < sx0 + rowL - 0.5; x += 2.2) {
    b.boxR(M.solar, 2.1, 0.06, 5.4, x + 1.1, 3.55 + 0.25, cz + side * 2.8, side * -0.09, 0, 0, 1.7);
  }
  // carros estacionados (cores comuns) e carregadores elétricos
  const rnd = mulberry32(88), cols = ['#e8e8e6', '#1c1c1e', '#8e9399', '#b9bcc0', '#2b3b5c', '#7a1f22', '#f2f2ef', '#404448', '#5e6a4f'];
  const lists = { sedan: [], suv: [], van: [] };
  for (const [zc, ry] of [[zA, Math.PI / 2], [zB, -Math.PI / 2]]) for (let i = 0; i < N; i++) {
    if (rnd() < 0.36) continue;
    const k = rnd() < 0.45 ? 'suv' : rnd() < 0.9 ? 'sedan' : 'van';
    lists[k].push({ x: sx0 + (i + 0.5) * sw, z: zc + (rnd() - 0.5) * 0.3, ry: ry + (rnd() - 0.5) * 0.04, color: cols[(rnd() * cols.length) | 0] });
  }
  const glassCar = M.glassDark, wheelM = solid(0x1a1a1a, 0.85);
  for (const [k, list] of Object.entries(lists)) {
    if (!list.length) continue;
    const car = commonCar(k);
    g.add(instanced(car.body, new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 }), list));
    g.add(instanced(car.glass, glassCar, list.map(({ color, ...t }) => t)));
    g.add(instanced(car.wheels, wheelM, list.map(({ color, ...t }) => t), { receive: false }));
  }
  for (let i = 0; i < 6; i++) b.vbox(VC.satin, '#1d8f83', 0.35, 1.4, 0.3, sx0 + 6 + i * 12, 0, ez0 + 1.8);
  floodPoles(g, [[ex0 + 4, ez1 - 4], [ex1 - 4, ez1 - 4], [E.x, ez1 - 4]].map(([x, z]) => ({ x, z, ry: Math.PI })), 9);
  for (let x = ex0 + 6; x < ex1 - 4; x += 10) plant('broad', x, ez1 + 4, { s: 0.75 });
  block(ex0, ez0, ex1, ez1);

  // ---------- galeria dos carros ----------
  const G = A.galeria, gx0 = G.x - G.w / 2, gx1 = G.x + G.w / 2, gz0 = G.z - G.d / 2, gz1 = G.z + G.d / 2;
  b.span(M.stone, gx0 - 1.5, 0, gz0 - 1.5, gx1 + 1.5, 0.5, gz1 + 1.5, 3);
  b.floor(M.marble, G.w, G.d, G.x, 0.51, G.z, 3);
  glassBox(b, gx0, gz0, gx1, gz1, 0.5, 6.0, { step: 3.2, mat: M.glassClear, transom: false, fin: 0.12 });
  // cobertura com claraboia de vidro (os carros aparecem vistos de cima)
  b.span(M.slab, gx0 - 3.5, 6.5, gz0 - 3.5, gx1 + 3.5, 7.1, gz0 + 2); b.span(M.slab, gx0 - 3.5, 6.5, gz1 - 2, gx1 + 3.5, 7.1, gz1 + 3.5);
  b.span(M.slab, gx0 - 3.5, 6.5, gz0 + 2, gx0 + 2, 7.1, gz1 - 2); b.span(M.slab, gx1 - 2, 6.5, gz0 + 2, gx1 + 3.5, 7.1, gz1 - 2);
  b.span(M.glassClear, gx0 + 2, 6.95, gz0 + 2, gx1 - 2, 7.0, gz1 - 2);
  for (let x = gx0 + 6; x < gx1 - 3; x += 4) b.span(M.frame, x - 0.07, 6.62, gz0 + 2, x + 0.07, 7.04, gz1 - 2);
  b.span(M.frame, gx0 + 2, 6.62, G.z - 0.07, gx1 - 2, 7.04, G.z + 0.07);
  b.span(M.lamp, gx0 - 3, 6.47, gz1 + 3.2, gx1 + 3, 6.5, gz1 + 3.35);
  for (let x = gx0 + 2; x < gx1; x += 8) b.span(M.lampCool, x, 6.44, gz0 + 2, x + 0.25, 6.5, gz1 - 2);   // trilhos de luz
  for (const [x, z] of [[gx0, gz0], [gx1, gz0], [gx0, gz1], [gx1, gz1]]) b.box(M.frame, 0.35, 6.0, 0.35, x, 0.5, z);
  sign(g, 'GALERIA DOS CARROS', { x: G.x, y: 7.25, z: gz1 + 3.55, h: 1.0, glowAmt: 1.1, fg: '#ffffff', font: '800 72px Manrope, "Segoe UI", sans-serif' });
  // paredes de vidro como obstáculo, com porta de correr no meio da frente
  world.solid(gx0, gz0 - 0.2, gx1, gz0 + 0.2); world.solid(gx0 - 0.2, gz0, gx0 + 0.2, gz1); world.solid(gx1 - 0.2, gz0, gx1 + 0.2, gz1);
  world.solid(gx0, gz1 - 0.2, G.x - 3, gz1 + 0.2); world.solid(G.x + 3, gz1 - 0.2, gx1, gz1 + 0.2);
  world.floor(gx0 - 1.5, gz0 - 1.5, gx1 + 1.5, gz1 + 1.5, 0.5);
  const tables = [];
  const spots = [[-24, -7], [-12, -7], [0, -7], [12, -7], [24, -7], [-18, 7], [-6, 7], [6, 7], [18, 7]];
  CARS.forEach((c, i) => {
    const [ox, oz] = spots[i], x = G.x + ox, z = G.z + oz;
    b.cyl(M.steel, 3.1, 3.2, 0.16, x, 0.51, z, 40);
    b.cyl(M.lampCool, 3.22, 3.22, 0.03, x, 0.52, z, 40, { open: true });
    world.round(x, z, 3.2);
    const car = makeCar(CAR_KIND[i], c.cor);
    const holder = new THREE.Group(); holder.position.set(x, 0.67, z); holder.rotation.y = i * 0.7;
    holder.add(car); g.add(holder); tables.push(holder);
    world.labels.push({ x, y: 2.5, z, text: c.nome, sub: `US$ ${fmt(c.usd)} mi · R$ ${fmt(c.usd * CAMBIO)} mi`, maxDist: 70 });
  });
  world.updaters.push((dt) => { for (let i = 0; i < tables.length; i++) tables[i].rotation.y += dt * (0.14 + (i % 3) * 0.02); });
  block(gx0 - 6, gz0 - 6, gx1 + 6, gz1 + 6);
  for (const x of [gx0 - 5, gx1 + 5]) for (let z = gz0; z <= gz1; z += 8) plant('california', x, z);

  b.build(g);
  scene.add(g);
  world.pinY.portal = 18; world.pinY.estacionamento = 8; world.pinY.galeria = 10;
  world.walkStart.portal = { x: 0, z: 284, lx: 0, lz: 250 };
  world.walkStart.galeria = { x: G.x, z: gz1 - 2.5, lx: G.x, lz: G.z - 6 };
  world.walkStart.estacionamento = { x: E.x + 10, z: ez1 - 3, lx: E.x, lz: E.z };
  return g;
}
