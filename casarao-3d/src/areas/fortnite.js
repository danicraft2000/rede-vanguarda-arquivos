// Área de Treino temática (homenagem de fã ao jogo, sem marcas oficiais): arena circular com
// peças de construção em madeira, tijolo e metal (rampas que dá para subir no passeio a pé,
// torre, caixas de duelo), pista de obstáculos, tiro ao alvo com lançadores de espuma,
// telão, arquibancada e a "tempestade" roxa animada que brilha à noite.
import * as THREE from 'three';
import { AREAS } from '../layout.js';
import { M, VC, solid } from '../materials.js';
import { T } from '../textures.js';
import { Builder, scaleUV, planarUV, paint } from '../util.js';
import { sign } from './kit.js';
import { plant, block } from '../vegetation.js';
import { world } from './world.js';

const A = Object.fromEntries(AREAS.map(a => [a.id, a]));
const G = 4;  // grade das peças de construção (m)

function targetTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const cols = ['#ffffff', '#d6262b', '#ffffff', '#d6262b', '#ffffff', '#d6262b', '#ffd23a'];
  cols.forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(64, 64, 63 - i * 9, 0, Math.PI * 2); x.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildFortnite(scene) {
  const g = new THREE.Group(); g.name = 'fortnite';
  const b = new Builder();
  const F = A.fortnite, cx = F.x, cz = F.z, R = 30;       // centro (-215, -128)
  const WOOD = M.wood, BRICK = M.brick, METAL = M.metalBuild;
  const ARENA = new THREE.MeshStandardMaterial({ map: T.rubber, color: 0x5b3fa8, roughness: 0.95 }); ARENA.userData.uvs = 2;
  const wall = (mat, x, y, z, along = 'x') => b.box(mat, G, G, 0.3, x, y, z, along === 'z' ? Math.PI / 2 : 0, 2);
  const floorP = (mat, x, y, z) => b.box(mat, G, 0.3, G, x, y, z, 0, 2);
  const cone = (mat, x, y, z) => { const c = new THREE.ConeGeometry(G / Math.SQRT2, G * 0.45, 4, 1); c.rotateY(Math.PI / 4); scaleUV(c, 3, 1); c.translate(x, y + G * 0.225, z); b.add(mat, c); };

  // ---------- piso da arena, borda neon e acesso ----------
  { const d = new THREE.CircleGeometry(R, 64); d.rotateX(-Math.PI / 2); d.translate(cx, 0.1, cz); planarUV(d, 2); b.add(ARENA, d);
    b.cyl(M.concrete, R, R + 0.1, 0.1, cx, 0, cz, 64, { open: true });
    const ring = new THREE.RingGeometry(R - 0.45, R - 0.1, 72); ring.rotateX(-Math.PI / 2); ring.translate(cx, 0.12, cz); b.add(VC.neon, paint(ring, '#29e0c9'));
    const ring2 = new THREE.RingGeometry(9.6, 10, 56); ring2.rotateX(-Math.PI / 2); ring2.translate(cx, 0.12, cz); b.add(VC.neon, paint(ring2, '#b061ff'));
    world.floors.push({ x: cx, z: cz, r: R, h: 0.1 });
    b.floor(M.pavers, 13, 8, -179.5, 0.05, cz, 4);
  }

  // ---------- portal de entrada (leste) ----------
  { const gx = cx + R + 0.5;
    for (const s of [-1, 1]) { b.box(BRICK, 1.2, 6, 1.2, gx, 0, cz + s * 5, 0, 2); world.solidBox(gx, cz + s * 5, 1.2, 1.2); }
    b.box(METAL, 1.4, 1.2, 11.4, gx, 6, cz, 0, 2);
    b.vbox(VC.neon, '#b061ff', 0.1, 0.12, 11.2, gx - 0.72, 6.0, cz);
    sign(g, 'ÁREA DE TREINO', { x: gx + 0.72, y: 6.6, z: cz, ry: Math.PI / 2, h: 0.95, glowAmt: 1.6, fg: '#f4e9ff', font: '900 80px Manrope, "Segoe UI", sans-serif' });
    sign(g, 'ÁREA DE TREINO', { x: gx - 0.72, y: 6.6, z: cz, ry: -Math.PI / 2, h: 0.95, glowAmt: 1.6, fg: '#f4e9ff', font: '900 80px Manrope, "Segoe UI", sans-serif' });
  }

  // ---------- rampa de construção (dá para subir a pé até 16 m) ----------
  { const z = cz + 15, x0 = cx + 11;   // começa no chão em x0 e sobe para oeste
    for (let i = 0; i < 4; i++) {
      const mat = [WOOD, WOOD, BRICK, METAL][i], rx = x0 - G * i - G / 2;
      b.boxR(mat, G * Math.SQRT2 + 0.12, 0.25, G, rx, G * i + G / 2 + 0.1, z, 0, 0, -Math.PI / 4, 2);
      wall(WOOD, rx, G * i + 0.1, z - G / 2 - 0.15);
      b.cyl(M.steel, 0.08, 0.08, G * (i + 1), x0 - G * (i + 1) + 0.3, 0, z + G / 2 - 0.3, 6);
    }
    const tx = x0 - G * 4 - G / 2, ty = G * 4 + 0.1;
    floorP(METAL, tx, ty - 0.3, z);
    for (const [ax, az, al] of [[tx - G / 2, z, 'z'], [tx, z + G / 2, 'x'], [tx, z - G / 2, 'x']]) b.box(M.glassClear, al === 'x' ? G : 0.05, 1.1, al === 'x' ? 0.05 : G, ax, ty, az);
    for (const [px, pz] of [[tx - G / 2 + 0.2, z - G / 2 + 0.2], [tx - G / 2 + 0.2, z + G / 2 - 0.2], [tx + G / 2 - 0.2, z + G / 2 - 0.2]]) b.cyl(M.steel, 0.12, 0.12, ty, px, 0, pz, 8);
    b.cyl(M.steel, 0.03, 0.03, 3, tx - 1.5, ty, z + 1.5, 6); b.vbox(VC.satin, '#b061ff', 1.2, 0.7, 0.03, tx - 0.9, ty + 2.2, z + 1.5);
    world.floors.push({ x0: x0 - G * 4, z0: z - G / 2, x1: x0, z1: z + G / 2, h: (x) => Math.max(0.1, Math.min(G * 4, x0 - x) + 0.1) });
    world.floors.push({ x0: tx - G / 2, z0: z - G / 2, x1: tx + G / 2, z1: z + G / 2, h: ty });
    world.solid(tx - G / 2 - 0.1, z - G / 2, tx - G / 2 + 0.1, z + G / 2); world.solid(tx - G / 2, z + G / 2 - 0.1, tx + G / 2, z + G / 2 + 0.1);
    world.solid(tx - G / 2, z - G / 2 - 0.1, tx + G / 2, z - G / 2 + 0.1);
  }

  // ---------- torre 1x1 de quatro andares (madeira, tijolo, metal) ----------
  { const tx = cx - 20, tz = cz - 12;
    [WOOD, BRICK, METAL, WOOD].forEach((mat, i) => {
      const y = G * i + 0.1;
      wall(mat, tx, y, tz - G / 2); wall(mat, tx, y, tz + G / 2); wall(mat, tx - G / 2, y, tz, 'z'); wall(mat, tx + G / 2, y, tz, 'z');
      floorP(mat, tx, y + G - 0.3, tz);
    });
    cone(METAL, tx, G * 4 + 0.1, tz);
    b.cyl(M.steel, 0.04, 0.04, 4, tx, G * 4.45, tz, 6); b.vbox(VC.satin, '#29e0c9', 1.6, 0.9, 0.03, tx + 0.8, G * 4.45 + 2.9, tz);
    world.solid(tx - G / 2, tz - G / 2, tx + G / 2, tz + G / 2);
  }

  // ---------- caixas de duelo (abertas para o sul, dá para entrar) ----------
  for (const [bx, mat] of [[cx + 11, BRICK], [cx + 16.5, METAL]]) {
    const bz = cz - 13;
    wall(mat, bx, 0.1, bz - G / 2); wall(mat, bx - G / 2, 0.1, bz, 'z'); wall(mat, bx + G / 2, 0.1, bz, 'z');
    b.box(mat, G, G * 0.4, 0.3, bx, G * 0.6 + 0.1, bz + G / 2, 0, 2);
    cone(mat, bx, G + 0.1, bz);
    world.solid(bx - G / 2, bz - G / 2 - 0.15, bx + G / 2, bz - G / 2 + 0.15);
    world.solid(bx - G / 2 - 0.15, bz - G / 2, bx - G / 2 + 0.15, bz + G / 2); world.solid(bx + G / 2 - 0.15, bz - G / 2, bx + G / 2 + 0.15, bz + G / 2);
  }

  // ---------- pista de obstáculos: plataformas que sobem em espiral ----------
  { const cols = ['#29e0c9', '#b061ff', '#ffd23a', '#ff5fa2'];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 1.6 + 0.4, r = 5.5, px = cx + Math.cos(a) * r, pz = cz + Math.sin(a) * r, h = 0.45 + i * 0.38;
      b.vbox(VC.satin, cols[i % 4], 2.2, h, 2.2, px, 0.1, pz);
      world.floor(px - 1.1, pz - 1.1, px + 1.1, pz + 1.1, h + 0.1);
    }
    b.vcyl(VC.satin, '#f4f1ea', 1.2, 1.4, 4.0, cx, 0.1, cz, 20); b.vcyl(VC.neon, '#b061ff', 1.25, 1.25, 0.12, cx, 4.0, cz, 20);
    world.round(cx, cz, 1.4);
  }

  // ---------- tiro ao alvo (lançadores de espuma) ----------
  { const TG = new THREE.MeshStandardMaterial({ map: targetTex(), roughness: 0.6 });
    const lx = cx - 26, fx = cx - 15;
    for (let i = 0; i < 5; i++) {
      const z = cz + 1 + i * 2.6;
      b.cyl(M.frame, 0.05, 0.05, 1.3, lx, 0.1, z, 6);
      const d = new THREE.CircleGeometry(0.55, 28); d.rotateY(Math.PI / 2); d.translate(lx + 0.06, 1.9, z); b.add(TG, d);
      b.vcyl(VC.satin, '#2b2d30', 0.6, 0.6, 0.08, lx, 1.9, z, 28, { rz: Math.PI / 2, center: true });
      b.vbox(VC.satin, i % 2 ? '#ff8a1e' : '#2f7bff', 0.55, 0.12, 0.14, fx - 0.2, 1.06, z);
    }
    b.span(M.wood, fx - 0.4, 0.1, cz - 0.6, fx + 0.4, 1.0, cz + 12.6, 1.6);
    world.solid(fx - 0.4, cz - 0.6, fx + 0.4, cz + 12.6);
    world.solid(lx - 0.3, cz, lx + 0.3, cz + 12.4);
  }

  // ---------- telão e arquibancada ----------
  { const sz = cz - R + 4, W = 13, H = 7.3;
    for (const s of [-1, 1]) { b.box(M.frame, 0.5, 9.5, 0.5, cx + s * (W / 2 + 0.2), 0.1, sz); world.solidBox(cx + s * (W / 2 + 0.2), sz, 0.6, 0.6); }
    b.box(M.frame, W + 0.9, H + 0.6, 0.4, cx, 2.0, sz - 0.25);
    b.panel(M.screenArcade, W, H, cx, 2.3, sz - 0.03);
    b.vbox(VC.neon, '#29e0c9', W + 0.9, 0.1, 0.05, cx, 2.0 + H + 0.6, sz - 0.03);
    const bz = cz + R - 6;
    for (let i = 0; i < 3; i++) {
      b.span(M.concrete, cx - 11, 0.1, bz + i * 0.85, cx + 11, 0.1 + 0.45 * (i + 1), bz + (i + 1) * 0.85, 4);
      b.vbox(VC.satin, ['#b061ff', '#29e0c9', '#ffd23a'][i], 21.6, 0.06, 0.42, cx, 0.1 + 0.45 * (i + 1), bz + i * 0.85 + 0.25);
    }
    world.floors.push({ x0: cx - 11, z0: bz, x1: cx + 11, z1: bz + 2.55, h: (x, z) => 0.1 + 0.45 * Math.min(3, Math.floor((z - bz) / 0.85) + 1) });
  }

  b.build(g);

  // ---------- "tempestade": parede roxa animada ao redor da arena ----------
  { const tex = T.storm;
    const geo = new THREE.CylinderGeometry(R + 0.6, R + 0.6, 13, 72, 1, true);
    scaleUV(geo, 7, 1);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const t = 1 - (p.getY(i) + 6.5) / 13; const v = t * t; col[i * 3] = v; col[i * 3 + 1] = v; col[i * 3 + 2] = v; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.translate(cx, 6.5, cz);
    const mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true });
    const storm = new THREE.Mesh(geo, mat); storm.renderOrder = 4; storm.name = 'tempestade';
    g.add(storm);
    world.updaters.push((dt, t) => { tex.offset.x = t * 0.008; tex.offset.y = -t * 0.05; });
    world.hourFns.push((h, n) => mat.color.setScalar(0.5 + 1.3 * n));
  }

  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + 0.2; if (Math.abs(Math.cos(a)) > 0.93 && Math.cos(a) > 0) continue; plant('broad', cx + Math.cos(a) * (R + 7), cz + Math.sin(a) * (R + 6), { s: 0.8 }); }
  block(cx - R - 4, cz - R - 4, cx + R + 4, cz + R + 4);
  scene.add(g);
  world.pinY.fortnite = 24;
  world.walkStart.fortnite = { x: -176, z: cz, lx: cx, lz: cz };
  return g;
}
