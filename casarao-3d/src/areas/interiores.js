// Interiores da mansão em corte ("casa de bonecas"): laje, piso de cada ambiente, paredes
// cortadas a 1,6 m com portas e os móveis de cada cômodo. Só é montado quando o modo
// Andares é aberto; em "todos" os 6 níveis aparecem separados, em leque.
import * as THREE from 'three';
import { LEVELS, roomsOf } from '../layout.js';
import { M, VC } from '../materials.js';
import { Builder, boxGeo, paint, scaleUV, mulberry32 } from '../util.js';
import { toTex } from '../textures.js';
import { sign } from './kit.js';
import { world } from './world.js';
import { P } from './mansao.js';

const WALL_H = 1.6, WT = 0.2, FIN = 0.03;
const SY = 8, SZ = 9;                        // leque do "todos": subida e recuo de cada nível
const PI = Math.PI, H = PI / 2;
const WALL = '#eee8df', CAP = '#34302c';
const _c = new THREE.Color();
const tone = (hex, k) => '#' + _c.set(hex).multiplyScalar(k).getHexString();
const cell = (i) => { const c = i % 4, r = Math.floor(i / 4) % 4; return [c / 4, 1 - (r + 1) / 4, (c + 1) / 4, 1 - r / 4]; };

// ---------- texturas e materiais próprios (criados na primeira abertura) ----------
let MAT = null;
function mats() {
  if (MAT) return MAT;
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const R = mulberry32(777);
  let [c, x] = cv(256, 256);
  x.fillStyle = '#a5a29b'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const l = 232 + Math.floor(R() * 14); x.fillStyle = `rgb(${l},${l - 1},${l - 5})`; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
  const tile = toTex(c);
  const checker = (a, b) => { const [c2, y] = cv(64, 64); y.fillStyle = a; y.fillRect(0, 0, 64, 64); y.fillStyle = b; y.fillRect(0, 0, 32, 32); y.fillRect(32, 32, 32, 32); return toTex(c2); };
  // carpete de fliperama: fundo escuro com formas neon
  [c, x] = cv(256, 256);
  x.fillStyle = '#15122b'; x.fillRect(0, 0, 256, 256);
  const neon = ['#ff4fae', '#45d8ff', '#ffe347', '#86ff5e', '#b77bff'];
  x.lineWidth = 3;
  for (let i = 0; i < 60; i++) {
    const px = R() * 256, py = R() * 256, s = 5 + R() * 9, col = neon[i % 5];
    x.strokeStyle = col; x.fillStyle = col; x.beginPath();
    if (i % 4 === 0) { x.arc(px, py, s * 0.7, 0, 6.29); x.stroke(); }
    else if (i % 4 === 1) { x.moveTo(px, py - s); x.lineTo(px + s, py + s * 0.8); x.lineTo(px - s, py + s * 0.8); x.closePath(); x.stroke(); }
    else if (i % 4 === 2) { x.moveTo(px - s, py); for (let t = 1; t <= 4; t++) x.lineTo(px - s + t * s / 2, py + (t % 2 ? -s / 2 : s / 2)); x.stroke(); }
    else x.fillRect(px - 2, py - 2, 5, 5);
  }
  const arcade = toTex(c);
  // carpete do cinema: vinho com losangos dourados
  [c, x] = cv(128, 128);
  x.fillStyle = '#4b1521'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#8a6a32';
  for (const [px, py] of [[32, 32], [96, 96], [96, 32], [32, 96]]) { x.beginPath(); x.moveTo(px, py - 7); x.lineTo(px + 7, py); x.lineTo(px, py + 7); x.lineTo(px - 7, py); x.fill(); }
  const cine = toTex(c);
  // tapete persa (sala de antiguidades)
  [c, x] = cv(256, 160);
  x.fillStyle = '#7d1f24'; x.fillRect(0, 0, 256, 160);
  x.fillStyle = '#1f3557'; x.fillRect(0, 0, 256, 18); x.fillRect(0, 142, 256, 18); x.fillRect(0, 0, 18, 160); x.fillRect(238, 0, 18, 160);
  x.strokeStyle = '#d9b56a'; x.lineWidth = 3; x.strokeRect(24, 24, 208, 112);
  x.fillStyle = '#d9b56a'; x.beginPath(); x.ellipse(128, 80, 46, 30, 0, 0, 6.29); x.fill();
  x.fillStyle = '#1f3557'; x.beginPath(); x.ellipse(128, 80, 31, 19, 0, 0, 6.29); x.fill();
  for (let i = 0; i < 40; i++) { x.fillStyle = ['#d9b56a', '#2f6f5a', '#e8dcc0'][i % 3]; x.fillRect(30 + R() * 192, 30 + R() * 96, 4, 4); }
  for (let i = 0; i < 12; i++) { x.fillStyle = '#e8dcc0'; x.fillRect(4 + i * 21, 6, 8, 6); x.fillRect(4 + i * 21, 148, 8, 6); }
  const persa = toTex(c, { rep: false });
  // tabuleiro de xadrez (sala de jogos de mesa)
  [c, x] = cv(64, 64);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#3b2a1e' : '#efe3c8'; x.fillRect(i * 8, j * 8, 8, 8); }
  const xadrez = toTex(c, { rep: false });

  const mk = (o, uvs) => { const m = new THREE.MeshStandardMaterial(o); m.userData.uvs = uvs; return m; };
  MAT = {
    tile: mk({ map: tile, roughness: 0.3 }, 1.2),
    tileGrey: mk({ map: tile, color: 0xaeb3b8, roughness: 0.4 }, 1.2),
    retro: mk({ map: checker('#f4efe3', '#b3242c'), roughness: 0.32 }, 0.9),
    rosa: mk({ map: checker('#fdf6f7', '#f0c9d4'), roughness: 0.35 }, 0.8),
    arcade: mk({ map: arcade, roughness: 0.92 }, 2.6),
    cine: mk({ map: cine, roughness: 0.95 }, 0.9),
    persa: mk({ map: persa, roughness: 0.9 }, 1),
    xadrez: mk({ map: xadrez, roughness: 0.4 }, 1),
    shade: new THREE.MeshStandardMaterial({ color: 0xf2e5cb, emissive: 0xffcf8f, emissiveIntensity: 0.05, roughness: 0.8, side: THREE.DoubleSide }),
  };
  const setN = (n) => { MAT.shade.emissiveIntensity = 0.04 + 1.5 * n; };
  setN(world.night || 0); world.hourFns.push((h, n) => setN(n));
  return MAT;
}

// ---------- colocação: origem e rotação locais (frente dos móveis = +z local) ----------
function uvMap(g, mat, w, h, uv) {
  if (uv === 'm') { const u = mat.userData.uvs ?? 1; scaleUV(g, w / u, h / u); }
  else if (uv) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * (uv[2] - uv[0]), uv[1] + a.getY(i) * (uv[3] - uv[1])); }
}
class Ctx {
  constructor(b, x, y, z, ry = 0) { this.b = b; this.x = x; this.y = y; this.z = z; this.ry = ry; this.c = Math.cos(ry); this.s = Math.sin(ry); }
  at(dx, dz, dry = 0, dy = 0) { return new Ctx(this.b, this.x + dx * this.c + dz * this.s, this.y + dy, this.z - dx * this.s + dz * this.c, this.ry + dry); }
  pos(dx = 0, y = 0, dz = 0) { return [this.x + dx * this.c + dz * this.s, this.y + y, this.z - dx * this.s + dz * this.c]; }
  put(mat, g, hex) {
    if (this.ry) g.rotateY(this.ry);
    g.translate(this.x, this.y, this.z);
    if (mat.vertexColors) paint(g, hex || '#ffffff');
    return this.b.add(mat, g);
  }
  // caixa com a base em y
  box(mat, hex, w, h, d, dx = 0, y = 0, dz = 0) { const g = boxGeo(w, h, d, mat.userData.uvs ?? 1); g.translate(dx, y + h / 2, dz); return this.put(mat, g, hex); }
  // caixa centrada em (dx, cy, dz), com giro próprio
  boxC(mat, hex, w, h, d, dx, cy, dz, rx = 0, rz = 0, ry = 0) {
    const g = boxGeo(w, h, d, mat.userData.uvs ?? 1);
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    g.translate(dx, cy, dz); return this.put(mat, g, hex);
  }
  // cilindro em pé (base em y) ou deitado (com rx/rz: y é o centro)
  cyl(mat, hex, rt, rb, h, dx = 0, y = 0, dz = 0, seg = 12, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open);
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz);
    g.translate(dx, y + (o.rx || o.rz ? 0 : h / 2), dz); return this.put(mat, g, hex);
  }
  sph(mat, hex, r, dx = 0, y = 0, dz = 0, o = {}) {
    const g = new THREE.SphereGeometry(r, o.ws ?? 12, o.hs ?? 8, 0, PI * 2, 0, o.half ? H : PI);
    if (o.sx || o.sy || o.sz) g.scale(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    g.translate(dx, y, dz); return this.put(mat, g, hex);
  }
  // plano vertical voltado para +z local (uv: [u0,v0,u1,v1] da imagem ou 'm' = em metros)
  plane(mat, w, h, dx, y, dz, dry = 0, uv = null, rx = 0) {
    const g = new THREE.PlaneGeometry(w, h); uvMap(g, mat, w, h, uv);
    if (rx) g.rotateX(rx); if (dry) g.rotateY(dry);
    g.translate(dx, y + h / 2, dz); return this.put(mat, g, null);
  }
  // plano deitado (tampo, tapete, pista)
  flat(mat, hex, w, d, dx, y, dz, uv = null) {
    const g = new THREE.PlaneGeometry(w, d); uvMap(g, mat, w, d, uv); g.rotateX(-H);
    g.translate(dx, y, dz); return this.put(mat, g, hex);
  }
  geo(mat, hex, g, dx = 0, y = 0, dz = 0) { g.translate(dx, y, dz); return this.put(mat, g, hex); }
}
// letreiro de texto (malha própria, no grupo do nível)
function placa(o, c, text, dx, y, dz, { h = 0.4, fg = '#ffffff', bg = null, font = '800 64px Manrope, "Segoe UI", sans-serif' } = {}) {
  const [x, yy, z] = c.pos(dx, y, dz);
  sign(o.g, text, { x, y: yy, z, ry: c.ry, h, fg, bg, font });
}

// ---------- paredes cortadas ----------
function wallLine(b, axis, fixed, a0, a1, gaps = [], kind = 'solid') {
  if (a1 < a0) [a0, a1] = [a1, a0];
  const segs = []; let cur = a0;
  for (const [cc, w] of [...gaps].sort((p, q) => p[0] - q[0])) { const g0 = cc - w / 2, g1 = cc + w / 2; if (g0 > cur) segs.push([cur, g0]); cur = Math.max(cur, g1); }
  if (cur < a1) segs.push([cur, a1]);
  const piece = (mat, hex, p0, p1, y0, y1, t) => {
    const len = p1 - p0, uvs = mat.userData.uvs ?? 1;
    const g = axis === 'x' ? boxGeo(len, y1 - y0, t, uvs) : boxGeo(t, y1 - y0, len, uvs);
    g.translate(axis === 'x' ? (p0 + p1) / 2 : fixed, (y0 + y1) / 2, axis === 'x' ? fixed : (p0 + p1) / 2);
    if (mat.vertexColors) paint(g, hex);
    b.add(mat, g);
  };
  for (const [p0, p1] of segs) {
    if (p1 - p0 < 0.04) continue;
    if (kind === 'glass') {
      piece(VC.satin, '#3a3d42', p0, p1, 0, 0.12, WT);
      piece(M.glassClear, null, p0, p1, 0.12, WALL_H, 0.03);
      piece(VC.satin, '#2a2d31', p0, p1, WALL_H, WALL_H + 0.05, 0.07);
      for (let a = p0 + 2.4; a < p1 - 0.3; a += 2.4) piece(VC.satin, '#2a2d31', a - 0.025, a + 0.025, 0.12, WALL_H, 0.06);
    } else {
      piece(VC.matte, WALL, p0, p1, 0, WALL_H, WT);
      piece(VC.matte, CAP, p0, p1, WALL_H, WALL_H + 0.03, WT + 0.02);
    }
  }
}
// parede dentro de um cômodo, em coordenadas do cômodo (u0==u1 ou v0==v1)
function cwall(C, u0, v0, u1, v1, gaps = []) {
  const [x0, , z0] = C.pos(u0, 0, v0), [x1, , z1] = C.pos(u1, 0, v1);
  if (u0 === u1) wallLine(C.b, 'z', x0, z0, z1, gaps.map(([cc, w]) => [C.pos(u0, 0, cc)[2], w]));
  else wallLine(C.b, 'x', z0, x0, x1, gaps.map(([cc, w]) => [C.pos(cc, 0, v0)[0], w]));
}

// ---------- móveis básicos ----------
function legs(c, w, d, h, hex, t = 0.045, ins = 0.05, mat = VC.satin) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.box(mat, hex, t, h, t, sx * (w / 2 - ins), 0, sz * (d / 2 - ins));
}
function table(c, w, d, { h = 0.75, top = '#8a6040', leg = '#3a2a1e', mat = VC.satin } = {}) {
  c.box(mat, top, w, 0.05, d, 0, h - 0.05, 0); legs(c, w, d, h - 0.05, leg);
}
function roundTable(c, r = 0.45, { h = 0.74, top = '#efe9df', base = '#2b2b2b' } = {}) {
  c.cyl(VC.satin, base, 0.035, 0.035, h - 0.03, 0, 0, 0, 8);
  c.cyl(VC.satin, base, 0.2, 0.24, 0.025, 0, 0, 0, 12);
  c.cyl(VC.satin, top, r, r, 0.03, 0, h - 0.03, 0, 20);
}
function chair(c, { seat = '#d8cfc0', frame = '#4a3426', h = 0.46 } = {}) {
  legs(c, 0.42, 0.42, h - 0.05, frame, 0.035, 0.04);
  c.box(VC.satin, seat, 0.46, 0.05, 0.46, 0, h - 0.05, 0);
  c.box(VC.satin, seat, 0.44, 0.46, 0.05, 0, h, -0.205);
}
function chairs4(c, o, r = 0.72) { for (const [x, z, a] of [[0, -r, 0], [0, r, PI], [-r, 0, H], [r, 0, -H]]) chair(c.at(x, z, a), o); }
function chairs2(c, o, r = 0.62) { chair(c.at(-r, 0, H), o); chair(c.at(r, 0, -H), o); }
function chairsAlong(c, L, d, n, o, heads = true) {
  for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * L / n; chair(c.at(x, -d / 2 - 0.3, 0), o); chair(c.at(x, d / 2 + 0.3, PI), o); }
  if (heads) { chair(c.at(-L / 2 - 0.38, 0, H), o); chair(c.at(L / 2 + 0.38, 0, -H), o); }
}
function stool(c, { h = 0.75, seat = '#2b2b2b', leg = '#b8bcc2' } = {}) {
  c.cyl(VC.metal, leg, 0.025, 0.025, h - 0.06, 0, 0, 0, 6);
  c.cyl(VC.metal, leg, 0.17, 0.19, 0.02, 0, 0, 0, 12);
  c.cyl(VC.satin, seat, 0.19, 0.18, 0.06, 0, h - 0.06, 0, 14);
}
function benchSeat(c, L, col = '#5a4a3a') {
  c.box(VC.satin, col, L, 0.06, 0.36, 0, 0.4, 0);
  for (const sx of [-1, 1]) c.box(VC.satin, '#2b2b2b', 0.05, 0.4, 0.3, sx * (L / 2 - 0.12), 0, 0);
}
function sofa(c, w = 2.2, { col = '#8c8f94', d = 0.92, leg = '#2a2a2a', pil } = {}) {
  c.box(VC.satin, leg, w - 0.14, 0.08, d - 0.14, 0, 0, 0);
  c.box(VC.matte, col, w, 0.34, d, 0, 0.08, 0);
  c.box(VC.matte, tone(col, 1.1), w - 0.38, 0.12, d - 0.27, 0, 0.42, 0.115);
  c.box(VC.matte, col, w, 0.44, 0.22, 0, 0.42, -d / 2 + 0.11);
  for (const sx of [-1, 1]) c.box(VC.matte, col, 0.18, 0.22, d, sx * (w / 2 - 0.09), 0.42, 0);
  if (pil) for (const sx of [-1, 1]) c.boxC(VC.matte, pil, 0.42, 0.4, 0.12, sx * (w / 2 - 0.45), 0.72, -d / 2 + 0.3, -0.3);
}
function armchair(c, o = {}) { sofa(c, 0.95, { d: 0.88, ...o }); }
function coffeeTable(c, w = 1.3, d = 0.7, { top = '#ece6dc', leg = '#2b2b2b', h = 0.42 } = {}) {
  c.box(VC.gloss, top, w, 0.05, d, 0, h - 0.05, 0); legs(c, w, d, h - 0.05, leg, 0.04, 0.06);
}
function rug(c, w, d, hex, border) {
  c.box(VC.matte, hex, w, 0.012, d, 0, 0, 0);
  if (border) c.box(VC.matte, border, w - 0.4, 0.022, d - 0.4, 0, 0, 0);
}
function plant(c, s = 1, { pot = '#e6e0d4', leaf = '#3f7a3a' } = {}) {
  c.cyl(VC.satin, pot, 0.22 * s, 0.16 * s, 0.42 * s, 0, 0, 0, 12);
  c.sph(VC.matte, leaf, 0.4 * s, 0, 0.82 * s, 0, { sy: 1.2 });
  c.sph(VC.matte, tone(leaf, 1.3), 0.27 * s, 0.12 * s, 1.22 * s, -0.05 * s);
}
function tableLamp(c) {
  c.cyl(VC.satin, '#d7cfbf', 0.05, 0.08, 0.26, 0, 0, 0, 10);
  c.cyl(MAT.shade, null, 0.11, 0.15, 0.2, 0, 0.26, 0, 14, { open: true });
}
function floorLamp(c) {
  c.cyl(VC.metal, '#2b2b2b', 0.16, 0.18, 0.03, 0, 0, 0, 12);
  c.cyl(VC.metal, '#2b2b2b', 0.014, 0.014, 1.42, 0, 0.03, 0, 6);
  c.cyl(MAT.shade, null, 0.17, 0.22, 0.3, 0, 1.38, 0, 16, { open: true });
}
function sideTable(c, lamp = true, col = '#5b3b26') { c.cyl(VC.satin, col, 0.25, 0.25, 0.55, 0, 0, 0, 16); if (lamp) tableLamp(c.at(0, 0, 0, 0.55)); }
function nightstand(c, col = '#6b4a35') {
  c.box(VC.satin, col, 0.5, 0.52, 0.42, 0, 0, 0);
  c.box(VC.satin, tone(col, 0.7), 0.42, 0.02, 0.012, 0, 0.3, 0.216);
  tableLamp(c.at(0, 0, 0, 0.52));
}
function bed(c, { w = 1.8, l = 2.1, cover = '#6f8fb0', frame = '#6b4a35', head = '#cdbfa8', sheet = '#f6f3ee' } = {}) {
  c.box(VC.satin, frame, w + 0.1, 0.3, l + 0.04, 0, 0, 0.02);
  c.box(VC.matte, sheet, w, 0.24, l - 0.06, 0, 0.3, 0.03);
  c.box(VC.matte, cover, w + 0.06, 0.25, l * 0.62, 0, 0.32, l / 2 - l * 0.31 + 0.04);
  const two = w > 1.3, pw = two ? w / 2 - 0.12 : w - 0.25;
  for (const sx of two ? [-1, 1] : [0]) c.boxC(VC.matte, '#ffffff', pw, 0.15, 0.4, sx * w / 4, 0.62, -l / 2 + 0.3, -0.35);
  c.box(VC.matte, head, w + 0.3, 1.15, 0.12, 0, 0, -l / 2 - 0.05);
}
function wardrobe(c, w = 2.0, { col = '#ebe5da', h = 2.2 } = {}) {
  c.box(VC.satin, col, w, h, 0.6, 0, 0, 0);
  const n = Math.max(2, Math.round(w / 0.55));
  for (let i = 1; i < n; i++) c.box(VC.satin, tone(col, 0.72), 0.012, h - 0.12, 0.012, -w / 2 + i * w / n, 0.06, 0.306);
  for (let i = 0; i < n; i++) c.box(VC.metal, '#9a9ea4', 0.02, 0.3, 0.025, -w / 2 + (i + 0.5) * w / n + (i % 2 ? -0.16 : 0.16), 0.95, 0.31);
}
function tvSet(c, tw = 1.6, mat = M.screenTV, uv = null) {   // TV sobre o móvel (y local 0 = tampo)
  const th = tw * 0.5625;
  c.box(VC.satin, '#1a1a1a', 0.34, 0.03, 0.22, 0, 0, 0);
  c.box(VC.satin, '#1a1a1a', 0.08, 0.12, 0.05, 0, 0.03, -0.03);
  c.box(VC.satin, '#111111', tw + 0.04, th + 0.04, 0.045, 0, 0.14, -0.03);
  c.plane(mat, tw, th, 0, 0.16, -0.003, 0, uv);
}
function tvUnit(c, w = 2.4, tw = 2.0, col = '#3a2e26', mat, uv) { c.box(VC.satin, col, w, 0.45, 0.45, 0, 0, 0); tvSet(c.at(0, -0.02, 0, 0.45), tw, mat, uv); }
function bookshelf(c, w = 1.8, h = 2.1, { wood = '#5b3b26', d = 0.36, both = false } = {}) {
  c.box(VC.satin, wood, w, h, d, 0, 0, 0);
  c.plane(M.books, w - 0.1, h - 0.16, 0, 0.08, d / 2 + 0.006, 0, 'm');
  if (both) c.plane(M.books, w - 0.1, h - 0.16, 0, 0.08, -d / 2 - 0.006, PI, 'm');
}
function counter(c, w, { d = 0.65, h = 0.92, body = '#f2eee8', top = '#d9d3c9', topMat = VC.gloss } = {}) {
  c.box(VC.satin, body, w, h - 0.04, d - 0.05, 0, 0, -0.025);
  c.box(topMat, top, w + 0.02, 0.04, d, 0, h - 0.04, 0);
}
function sink(c, y = 0.92) {
  c.box(VC.gloss, '#c9d1d6', 0.55, 0.012, 0.4, 0, y, 0.02);
  c.cyl(VC.metal, '#d9dde1', 0.018, 0.018, 0.28, 0, y, -0.2, 8);
  c.box(VC.metal, '#d9dde1', 0.03, 0.03, 0.17, 0, y + 0.26, -0.13);
}
function cooktop(c, y = 0.92) {
  c.box(VC.gloss, '#151515', 0.76, 0.012, 0.5, 0, y, 0);
  for (const [x, z] of [[-0.2, -0.12], [0.2, -0.12], [-0.2, 0.12], [0.2, 0.12]]) c.cyl(VC.satin, '#3a3a3a', 0.09, 0.09, 0.006, x, y + 0.012, z, 16);
}
function fridge(c, { col = '#c9cdd1', w = 0.9 } = {}) {
  c.box(VC.metal, col, w, 1.95, 0.7, 0, 0, 0);
  c.box(VC.metal, tone(col, 0.6), 0.012, 1.85, 0.012, 0, 0.05, 0.356);
  for (const sx of [-1, 1]) c.box(VC.metal, '#8a8e94', 0.025, 0.7, 0.03, sx * 0.07, 0.85, 0.365);
}
function shelfUnit(c, w, R, { h = 1.9, items = ['#c0392b', '#2980b9', '#f1c40f', '#27ae60', '#8e44ad', '#ecf0f1'], frame = '#8a8f95' } = {}) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.box(VC.metal, frame, 0.04, h, 0.04, sx * (w / 2 - 0.02), 0, sz * 0.22);
  for (const y of [0.1, 0.7, 1.3, h - 0.04]) {
    c.box(VC.metal, frame, w, 0.03, 0.48, 0, y, 0);
    if (y > h - 0.1) continue;
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.15; x += 0.3) if (R() > 0.2) c.box(VC.satin, items[Math.floor(R() * items.length)], 0.22, 0.18 + R() * 0.2, 0.3, x, y + 0.03, 0);
  }
}

// ---------- peças especiais ----------
function kiosk(c, w, col, name, o) {
  const ww = w - 0.3;
  c.box(VC.satin, col, ww - 0.5, 1.0, 0.55, 0, 0, -0.3);
  c.box(VC.gloss, '#f4f1ea', ww - 0.4, 0.05, 0.7, 0, 1.0, -0.3);
  c.box(VC.metal, '#c3c7cb', ww - 0.5, 0.9, 0.6, 0, 0, -2.6);
  const n = Math.max(1, Math.floor((ww - 0.8) / 1.1));
  for (let i = 0; i < n; i++) c.box(VC.metal, i % 2 ? '#5d6166' : '#8a8f95', 0.85, 0.45, 0.5, (i - (n - 1) / 2) * 1.1, 0.9, -2.62);
  for (const sx of [-1, 1]) {
    c.box(VC.satin, tone(col, 0.7), 0.12, 1.25, 3.0, sx * ww / 2, 0, -1.5);
    c.box(VC.satin, '#2b2b2b', 0.14, 3.05, 0.14, sx * ww / 2, 0, -0.2);
  }
  c.box(VC.satin, col, ww + 0.14, 0.95, 0.3, 0, 2.1, -0.2);
  c.plane(M.menu, 1.55, 0.775, -0.85, 2.18, -0.04, 0, [0, 0, 0.5, 1]);
  c.plane(M.menu, 1.55, 0.775, 0.85, 2.18, -0.04, 0, [0.5, 0, 1, 1]);
  placa(o, c, name, 0, 3.32, -0.2, { h: 0.42, bg: tone(col, 0.62) });
}
function booth(c, { seat = '#c8102e', top = '#ffc72c', len = 1.25 } = {}) {
  c.cyl(VC.metal, '#9aa0a6', 0.05, 0.05, 0.7, 0, 0, 0, 8);
  c.box(VC.gloss, top, len, 0.05, 0.75, 0, 0.7, 0);
  for (const sz of [-1, 1]) {
    c.box(VC.satin, seat, len + 0.1, 0.45, 0.5, 0, 0, sz * 0.72);
    c.box(VC.satin, seat, len + 0.1, 0.65, 0.15, 0, 0.45, sz * 1.03);
  }
}
function arcade(c, col, i) {
  c.box(VC.satin, '#151515', 0.72, 1.85, 0.75, 0, 0, -0.05);
  for (const sx of [-1, 1]) c.box(VC.satin, col, 0.03, 1.9, 0.82, sx * 0.375, 0, -0.01);
  c.boxC(VC.satin, '#202020', 0.66, 0.07, 0.32, 0, 0.98, 0.45, 0.25);
  c.cyl(VC.satin, '#d32f2f', 0.018, 0.012, 0.09, -0.15, 1.0, 0.45, 6);
  for (let k = 0; k < 3; k++) c.cyl(VC.gloss, ['#ffe347', '#45d8ff', '#ff4fae'][k], 0.025, 0.025, 0.03, 0.02 + k * 0.08, 1.0, 0.46, 8);
  c.plane(M.screenArcade, 0.58, 0.48, 0, 1.08, 0.332, 0, cell(i), -0.18);
  c.box(VC.neon, col, 0.66, 0.2, 0.05, 0, 1.62, 0.31);
}
function pinball(c) {
  legs(c, 0.7, 1.3, 0.75, '#1a1a1a', 0.06, 0.06);
  c.boxC(VC.satin, '#2a1a4a', 0.72, 0.22, 1.35, 0, 0.88, 0, -0.1);
  c.boxC(VC.satin, '#ff4fae', 0.66, 0.02, 1.25, 0, 0.99, 0, -0.1);
  c.box(VC.satin, '#2a1a4a', 0.72, 0.75, 0.16, 0, 0.92, -0.62);
  c.plane(M.screenArcade, 0.62, 0.6, 0, 1.0, -0.538, 0, cell(7));
}
function claw(c, R) {
  c.box(VC.satin, '#ff4fae', 1.0, 0.85, 0.9, 0, 0, 0);
  c.box(M.glassClear, null, 0.96, 0.95, 0.86, 0, 0.85, 0);
  c.box(VC.satin, '#ffe347', 1.02, 0.25, 0.92, 0, 1.8, 0);
  c.box(VC.neon, '#45d8ff', 0.9, 0.1, 0.02, 0, 1.87, 0.465);
  const T = ['#f8bbd0', '#90caf9', '#fff59d', '#a5d6a7', '#ffcc80', '#ce93d8'];
  for (let i = 0; i < 14; i++) c.sph(VC.matte, T[i % 6], 0.09, (R() - 0.5) * 0.75, 0.92 + R() * 0.1, (R() - 0.5) * 0.65, { ws: 8, hs: 6 });
  c.cyl(VC.metal, '#c0c4c8', 0.008, 0.008, 0.45, 0.1, 1.33, 0.05, 6);
  c.cyl(VC.metal, '#c0c4c8', 0.06, 0.03, 0.08, 0.1, 1.27, 0.05, 8);
}
function simulator(c, col, i) {
  c.box(VC.satin, '#1a1a1a', 0.75, 0.12, 1.7, 0, 0, 0);
  c.box(VC.satin, col, 0.6, 0.38, 0.6, 0, 0.12, -0.35);
  c.boxC(VC.satin, col, 0.6, 0.72, 0.14, 0, 0.85, -0.7, -0.3);
  c.box(VC.metal, '#555555', 0.08, 0.68, 0.08, 0, 0.12, 0.42);
  c.cyl(VC.satin, '#111111', 0.17, 0.17, 0.04, 0, 0.86, 0.36, 16, { rx: -1.15 });
  for (const [x, a] of [[-0.66, 0.55], [0, 0], [0.66, -0.55]]) {
    const s = c.at(x * 1.02, 0.95 - Math.abs(x) * 0.25, a);
    s.box(VC.satin, '#151515', 0.66, 0.42, 0.05, 0, 0.82, 0);
    s.plane(M.screenArcade, 0.6, 0.36, 0, 0.85, -0.027, PI, cell(i + Math.round(x * 3)));
  }
  c.box(VC.metal, '#333333', 0.06, 0.82, 0.06, 0, 0, 0.98);
}
function beanbag(c, col) { c.sph(VC.matte, col, 0.48, 0, 0.26, 0, { sy: 0.58 }); c.sph(VC.matte, tone(col, 1.1), 0.36, 0, 0.42, -0.14, { sy: 0.7 }); }
function poolTable(c) {
  legs(c, 2.3, 1.15, 0.6, '#3b2416', 0.16, 0.12);
  c.box(VC.satin, '#5a3420', 2.6, 0.2, 1.45, 0, 0.6, 0);
  c.box(VC.matte, '#1f6b3a', 2.3, 0.02, 1.15, 0, 0.8, 0);
  for (const sz of [-1, 1]) c.box(VC.satin, '#5a3420', 2.6, 0.06, 0.15, 0, 0.8, sz * 0.65);
  for (const sx of [-1, 1]) c.box(VC.satin, '#5a3420', 0.15, 0.06, 1.15, sx * 1.225, 0.8, 0);
  for (const [x, z] of [[-1.13, -0.56], [0, -0.58], [1.13, -0.56], [-1.13, 0.56], [0, 0.58], [1.13, 0.56]]) c.cyl(VC.matte, '#0d0d0d', 0.06, 0.06, 0.012, x, 0.82, z, 10);
  const B = ['#f5f5f5', '#f1c40f', '#2471a3', '#c0392b', '#7d3c98', '#e67e22', '#1e8449', '#111111'];
  for (let i = 0; i < 8; i++) c.sph(VC.gloss, B[i], 0.03, (i < 1 ? -0.6 : 0.45 + (i % 3) * 0.055), 0.852, i < 1 ? 0 : (Math.floor(i / 3) - 1) * 0.06 + (i % 3) * 0.03, { ws: 8, hs: 6 });
  c.boxC(VC.satin, '#c9a77a', 1.45, 0.025, 0.025, -0.2, 0.86, 0.28, 0, 0, 0.25);
}
function foosball(c) {
  legs(c, 0.7, 1.1, 0.62, '#2b2b2b', 0.08, 0.06);
  c.box(VC.satin, '#3a2a1e', 0.76, 0.26, 1.2, 0, 0.62, 0);
  c.box(VC.matte, '#2f8f3a', 0.68, 0.012, 1.1, 0, 0.88, 0);
  for (let i = 0; i < 8; i++) {
    const z = -0.49 + i * 0.14, red = i % 2 === 0;
    c.cyl(VC.metal, '#c0c4c8', 0.01, 0.01, 1.08, 0, 0.98, z, 6, { rz: H });
    c.cyl(VC.satin, '#111111', 0.025, 0.025, 0.1, (red ? -1 : 1) * 0.58, 0.98, z, 8, { rz: H });
    const n = [1, 2, 3, 5, 5, 3, 2, 1][i];
    for (let j = 0; j < n; j++) c.box(VC.satin, red ? '#d32f2f' : '#1565c0', 0.04, 0.12, 0.03, (j - (n - 1) / 2) * 0.12, 0.9, z);
  }
}
function pin(c) {
  c.cyl(VC.gloss, '#ffffff', 0.035, 0.055, 0.28, 0, 0, 0, 8);
  c.cyl(VC.gloss, '#d32f2f', 0.037, 0.037, 0.03, 0, 0.21, 0, 8);
  c.sph(VC.gloss, '#ffffff', 0.042, 0, 0.32, 0, { ws: 8, hs: 6 });
}
function cineSeat(c) {
  c.box(VC.satin, '#931d2e', 0.54, 0.13, 0.5, 0, 0.4, 0.02);
  c.boxC(VC.satin, '#931d2e', 0.54, 0.68, 0.12, 0, 0.82, -0.26, -0.14);
  c.box(VC.satin, '#1d1d1d', 0.06, 0.62, 0.56, 0.31, 0, 0);
}
function popcorn(c) {
  c.box(VC.satin, '#c62828', 0.75, 0.5, 0.55, 0, 0, 0);
  c.box(M.glassClear, null, 0.72, 0.7, 0.52, 0, 0.5, 0);
  c.box(VC.matte, '#f7df8f', 0.68, 0.32, 0.48, 0, 0.51, 0);
  c.box(VC.satin, '#c62828', 0.78, 0.16, 0.58, 0, 1.2, 0);
  c.box(VC.neon, '#ffd54f', 0.6, 0.08, 0.02, 0, 1.24, 0.3);
  for (const [x, z] of [[-0.35, -0.25], [0.35, -0.25], [-0.35, 0.25], [0.35, 0.25]]) c.box(VC.satin, '#b71c1c', 0.03, 0.7, 0.03, x, 0.5, z);
}
function sodaMachine(c) {
  c.box(VC.metal, '#2b2b2b', 1.2, 0.75, 0.6, 0, 0, 0);
  const S = ['#c62828', '#1565c0', '#f9a825', '#2e7d32', '#6a1b9a', '#ef6c00'];
  for (let i = 0; i < 6; i++) { const x = -0.5 + i * 0.2; c.box(VC.satin, S[i], 0.16, 0.2, 0.02, x, 0.45, 0.305); c.cyl(VC.metal, '#d0d4d8', 0.02, 0.02, 0.08, x, 0.3, 0.27, 6); }
  c.box(VC.satin, '#1a1a1a', 1.1, 0.03, 0.25, 0, 0.12, 0.38);
  for (let i = 0; i < 4; i++) c.cyl(VC.satin, '#f5f5f5', 0.05, 0.04, 0.4, 0.7 + (i % 2) * 0.12, 0, -0.1 + Math.floor(i / 2) * 0.14, 10);
}
function espresso(c) {
  c.box(VC.metal, '#c9cdd1', 0.9, 0.45, 0.55, 0, 0, 0);
  c.box(VC.satin, '#1a1a1a', 0.9, 0.06, 0.55, 0, 0.45, 0);
  for (const x of [-0.25, 0.25]) { c.cyl(VC.metal, '#8a8e94', 0.05, 0.05, 0.06, x, 0.22, 0.3, 10); c.box(VC.satin, '#1a1a1a', 0.03, 0.03, 0.15, x, 0.2, 0.37); }
  for (let i = 0; i < 4; i++) c.cyl(VC.gloss, '#ffffff', 0.04, 0.03, 0.07, -0.3 + i * 0.2, 0.51, -0.12, 8);
  c.cyl(VC.metal, '#2b2b2b', 0.09, 0.11, 0.42, 0.65, 0, 0, 12);
  c.cyl(VC.gloss, '#3a2a20', 0.08, 0.05, 0.2, 0.65, 0.42, 0, 12);
}
function vitrine(c, it) {
  c.box(VC.satin, '#f4f1ec', 0.9, 1.0, 0.9, 0, 0, 0);
  c.box(M.glassClear, null, 0.86, 0.7, 0.86, 0, 1.0, 0);
  const o = c.at(0, 0, 0, 1.0);
  if (it === 'camera') {
    o.box(VC.satin, '#3a3a3a', 0.36, 0.24, 0.22, 0, 0.05, 0); o.cyl(VC.gloss, '#111111', 0.06, 0.07, 0.16, 0, 0.17, 0.18, 12, { rx: H });
    o.box(VC.satin, '#555555', 0.12, 0.1, 0.16, 0.08, 0.29, -0.02); o.box(VC.satin, '#222222', 0.2, 0.05, 0.2, 0, 0, 0);
  } else if (it === 'mic') {
    o.box(VC.satin, '#222222', 0.16, 0.03, 0.16, 0, 0, 0); o.cyl(VC.metal, '#9aa0a6', 0.012, 0.012, 0.32, 0, 0.03, 0, 6);
    o.box(VC.satin, '#1f4fa0', 0.1, 0.1, 0.1, 0, 0.27, 0); o.sph(VC.metal, '#c0c4c8', 0.045, 0, 0.42, 0);
  } else if (it === 'trofeu') {
    o.box(VC.satin, '#2b2b2b', 0.2, 0.08, 0.2, 0, 0, 0); o.cyl(M.gold, null, 0.02, 0.05, 0.2, 0, 0.08, 0, 10);
    o.cyl(M.gold, null, 0.12, 0.05, 0.15, 0, 0.28, 0, 14);
    for (const sx of [-1, 1]) o.cyl(M.gold, null, 0.012, 0.012, 0.1, sx * 0.125, 0.36, 0, 6, { rz: H });
  } else if (it === 'vhs') {
    for (let i = 0; i < 6; i++) { o.box(VC.satin, '#151515', 0.19, 0.025, 0.105, (i % 2) * 0.02, i * 0.026, 0); o.box(VC.satin, '#f2f2f2', 0.1, 0.012, 0.004, (i % 2) * 0.02, i * 0.026 + 0.006, 0.054); }
  } else if (it === 'radio') {
    o.box(VC.satin, '#7b4a2a', 0.44, 0.28, 0.2, 0, 0, 0); o.box(VC.satin, '#d9c9a8', 0.24, 0.16, 0.01, -0.07, 0.06, 0.103);
    for (const y of [0.1, 0.19]) o.cyl(VC.satin, '#222222', 0.025, 0.025, 0.03, 0.14, y, 0.11, 10, { rx: H });
  } else {
    for (let i = 0; i < 7; i++) o.cyl(VC.satin, i % 2 ? '#ffffff' : '#d32f2f', 0.11 - i * 0.013, 0.125 - i * 0.013, 0.08, 0, i * 0.08, 0, 4);
    o.cyl(VC.metal, '#9aa0a6', 0.006, 0.006, 0.12, 0, 0.56, 0, 6);
  }
}
function crt(c, i) {
  c.box(VC.satin, i % 3 ? '#cbbfa8' : '#5a5a5a', 0.82, 0.64, 0.6, 0, 0, 0);
  c.box(VC.satin, '#2a2a2a', 0.7, 0.54, 0.02, 0, 0.05, 0.3);
  c.plane(M.screenTV, 0.62, 0.465, 0, 0.087, 0.312);
}
function studioCam(c) {
  c.cyl(VC.satin, '#2b2b2b', 0.32, 0.36, 0.1, 0, 0, 0, 12);
  c.cyl(VC.metal, '#8a8e94', 0.06, 0.06, 1.2, 0, 0.1, 0, 8);
  c.box(VC.satin, '#3d3d3d', 0.3, 0.32, 0.6, 0, 1.3, 0);
  c.cyl(VC.gloss, '#111111', 0.1, 0.12, 0.35, 0, 1.46, 0.45, 14, { rx: H });
  c.box(VC.satin, '#1a1a1a', 0.22, 0.18, 0.06, 0, 1.55, -0.33);
  c.box(VC.neon, '#ff2a2a', 0.06, 0.04, 0.02, 0.1, 1.58, 0.31);
}
function lightStand(c) {
  for (let i = 0; i < 3; i++) { const a = i * 2.094; c.boxC(VC.satin, '#222222', 0.03, 0.9, 0.03, Math.sin(a) * 0.2, 0.42, Math.cos(a) * 0.2, Math.cos(a) * 0.45, -Math.sin(a) * 0.45); }
  c.cyl(VC.metal, '#555555', 0.02, 0.02, 1.4, 0, 0.8, 0, 6);
  c.boxC(VC.satin, '#1a1a1a', 0.4, 0.32, 0.28, 0, 2.2, 0, -0.35);
  c.boxC(M.lampCool, null, 0.34, 0.26, 0.02, 0, 2.2 + 0.05, 0.14, -0.35);
}
function piano(c) {
  const s = new THREE.Shape();
  s.moveTo(-0.74, 0); s.lineTo(0.74, 0); s.lineTo(0.74, 0.35);
  s.bezierCurveTo(0.74, 1.0, 0.2, 0.9, 0.12, 1.5); s.bezierCurveTo(0.06, 1.85, -0.3, 1.95, -0.5, 1.9); s.lineTo(-0.74, 1.75); s.closePath();
  const body = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: false, curveSegments: 10 }); body.rotateX(-H);
  c.geo(VC.gloss, '#0e0e10', body, 0, 0.7, 0);
  const lid = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 10 }); lid.rotateX(-H);
  lid.translate(0.74, 0, 0); lid.rotateZ(0.55); c.geo(VC.gloss, '#0e0e10', lid, -0.74, 0.98, 0);
  c.boxC(VC.gloss, '#0e0e10', 0.03, 0.62, 0.03, 0.1, 1.27, -1.0, 0, -0.62);
  for (const [x, z] of [[-0.62, -0.15], [0.62, -0.15], [-0.4, -1.75]]) c.cyl(VC.gloss, '#0e0e10', 0.05, 0.04, 0.7, x, 0, z, 10);
  c.box(VC.gloss, '#f6f3ea', 1.4, 0.04, 0.17, 0, 0.84, 0.07);
  c.box(VC.gloss, '#111111', 1.36, 0.02, 0.07, 0, 0.88, 0.03);
  c.box(VC.gloss, '#0e0e10', 0.9, 0.06, 0.36, 0, 0.44, 0.72); legs(c.at(0, 0.72), 0.9, 0.36, 0.44, '#0e0e10', 0.04, 0.05);
}
function sculpture(c, i) {
  c.box(M.marble, null, 0.6, 1.0, 0.6, 0, 0, 0);
  if (i % 2) c.geo(VC.metal, '#a6784e', new THREE.TorusKnotGeometry(0.2, 0.055, 64, 8), 0, 1.32, 0);
  else { c.sph(VC.metal, '#a6784e', 0.18, 0, 1.2, 0); c.sph(VC.metal, '#b88a5e', 0.12, 0.05, 1.47, 0); c.sph(VC.metal, '#c99a6e', 0.07, -0.03, 1.64, 0); }
}
function vase(c, col = '#2f5f9e', s = 1) {
  c.cyl(VC.gloss, col, 0.06 * s, 0.07 * s, 0.05 * s, 0, 0, 0, 12);
  c.sph(VC.gloss, col, 0.12 * s, 0, 0.16 * s, 0, { sy: 1.2 });
  c.cyl(VC.gloss, col, 0.05 * s, 0.07 * s, 0.12 * s, 0, 0.27 * s, 0, 12);
}
function cabinet(c, R) {
  c.box(VC.satin, '#4a2f1e', 1.4, 0.45, 0.5, 0, 0, 0);
  c.box(VC.satin, '#5a3a26', 1.3, 1.35, 0.03, 0, 0.45, -0.21);
  c.box(M.glassClear, null, 1.3, 1.35, 0.45, 0, 0.45, 0);
  c.box(VC.satin, '#4a2f1e', 1.44, 0.1, 0.52, 0, 1.8, 0);
  for (const sx of [-1, 1]) c.box(VC.satin, '#4a2f1e', 0.05, 1.35, 0.48, sx * 0.67, 0.45, 0);
  for (const y of [0.45, 0.95, 1.38]) {
    c.box(M.glassClear, null, 1.28, 0.012, 0.42, 0, y, 0);
    for (const x of [-0.4, 0, 0.4]) vase(c.at(x, 0, 0, y + 0.012), ['#2f5f9e', '#f2f2f2', '#b5651d', '#2e7d5b'][Math.floor(R() * 4)], 0.8 + R() * 0.5);
  }
}
function clock(c) {
  c.box(VC.satin, '#3b2416', 0.55, 2.15, 0.38, 0, 0, 0);
  c.cyl(VC.satin, '#f4ecd8', 0.19, 0.19, 0.02, 0, 1.78, 0.2, 24, { rx: H });
  c.box(VC.satin, '#1a1a1a', 0.015, 0.14, 0.01, 0, 1.76, 0.215); c.box(VC.satin, '#1a1a1a', 0.1, 0.015, 0.01, 0.04, 1.78, 0.215);
  c.box(M.glassClear, null, 0.3, 0.9, 0.02, 0, 0.55, 0.195);
  c.cyl(M.gold, null, 0.006, 0.006, 0.6, 0, 0.75, 0.15, 6); c.cyl(M.gold, null, 0.08, 0.08, 0.02, 0, 0.72, 0.15, 16, { rx: H });
  c.box(VC.satin, '#3b2416', 0.62, 0.12, 0.42, 0, 2.15, 0);
}
function hammock(c, cols) {
  const L = 3.2;
  c.box(VC.satin, '#7a5230', L + 0.4, 0.08, 0.14, 0, 0, 0);
  for (const sx of [-1, 1]) {
    c.box(VC.satin, '#7a5230', 0.12, 0.08, 0.9, sx * (L / 2 - 0.2), 0, 0);
    c.boxC(VC.satin, '#7a5230', 0.1, 1.65, 0.1, sx * (L / 2 - 0.08), 0.78, 0, 0, -sx * 0.42);
  }
  const N = 10, y0 = 1.32, sag = 0.78, span = L * 0.86;
  const pt = (i) => { const x = -span / 2 + (span * i) / N, t = x / (span / 2); return [x, y0 - sag * (1 - t * t)]; };
  for (let i = 0; i < N; i++) {
    const [xa, ya] = pt(i), [xb, yb] = pt(i + 1), len = Math.hypot(xb - xa, yb - ya) + 0.01;
    c.boxC(VC.matte, cols[i % cols.length], len, 0.03, 0.95, (xa + xb) / 2, (ya + yb) / 2, 0, 0, Math.atan2(yb - ya, xb - xa));
  }
  for (const sx of [-1, 1]) c.boxC(VC.satin, '#e8dcc0', 0.42, 0.02, 0.02, sx * (span / 2 + 0.16), y0 + 0.08, 0, 0, sx * 0.35);
}
function aquarium(c) {
  c.box(VC.satin, '#2b2b2b', 2.2, 0.8, 0.6, 0, 0, 0);
  c.box(VC.gloss, '#2a7fb8', 2.12, 0.72, 0.52, 0, 0.82, 0);
  c.box(M.glassClear, null, 2.2, 0.8, 0.6, 0, 0.8, 0);
  c.box(VC.matte, '#e6d3a3', 2.1, 0.06, 0.5, 0, 0.82, 0);
  for (let i = 0; i < 7; i++) c.boxC(VC.gloss, ['#ff7f2a', '#ffd84a', '#ff4fae', '#45d8ff'][i % 4], 0.12, 0.06, 0.03, -0.8 + i * 0.26, 1.05 + (i % 3) * 0.14, -0.1 + (i % 2) * 0.2);
  for (const x of [-0.7, 0.4]) c.boxC(VC.matte, '#3f8f4a', 0.05, 0.45, 0.05, x, 1.1, -0.15, 0, 0.15);
}
function treadmill(c) {
  c.box(VC.satin, '#2b2b2b', 0.82, 0.2, 1.9, 0, 0, 0);
  c.box(VC.matte, '#151515', 0.56, 0.02, 1.62, 0, 0.2, -0.05);
  for (const sx of [-1, 1]) c.boxC(VC.metal, '#9aa0a6', 0.05, 1.2, 0.05, sx * 0.36, 0.78, 0.82, -0.15);
  c.boxC(VC.satin, '#222222', 0.8, 0.32, 0.12, 0, 1.36, 0.92, -0.5);
  c.boxC(VC.neon, '#45d8ff', 0.36, 0.14, 0.01, 0, 1.39, 0.86, -0.5);
}
function bike(c) {
  c.box(VC.satin, '#2b2b2b', 0.5, 0.06, 1.1, 0, 0, 0);
  c.boxC(VC.metal, '#c0392b', 0.07, 0.95, 0.07, 0, 0.5, -0.25, 0.25);
  c.boxC(VC.metal, '#c0392b', 0.07, 1.0, 0.07, 0, 0.55, 0.3, -0.2);
  c.cyl(VC.metal, '#7a7f86', 0.24, 0.24, 0.06, 0, 0.36, 0.28, 18, { rz: H });
  c.box(VC.satin, '#111111', 0.26, 0.07, 0.34, 0, 0.98, -0.35);
  c.box(VC.metal, '#2b2b2b', 0.5, 0.04, 0.04, 0, 1.05, 0.42);
}
function dumbbellRack(c, w) {
  c.box(VC.metal, '#2b2b2b', w, 0.08, 0.5, 0, 0.35, 0); c.box(VC.metal, '#2b2b2b', w, 0.08, 0.5, 0, 0.72, 0);
  for (const sx of [-1, 1]) c.box(VC.metal, '#2b2b2b', 0.06, 0.8, 0.5, sx * (w / 2 - 0.03), 0, 0);
  for (const y of [0.43, 0.8]) for (let x = -w / 2 + 0.25; x < w / 2 - 0.2; x += 0.3) {
    for (const z of [-0.12, 0.12]) c.cyl(VC.satin, '#1a1a1a', 0.06, 0.06, 0.1, x, y + 0.06, z, 10, { rx: H });
    c.cyl(VC.metal, '#9aa0a6', 0.015, 0.015, 0.16, x, y + 0.06, 0, 6, { rx: H });
  }
}
function benchPress(c) {
  c.box(VC.satin, '#1f1f1f', 0.32, 0.45, 1.25, 0, 0, 0);
  for (const sx of [-1, 1]) c.box(VC.metal, '#7a7f86', 0.06, 1.15, 0.06, sx * 0.55, 0, -0.45);
  c.cyl(VC.metal, '#b8bcc2', 0.015, 0.015, 1.9, 0, 1.12, -0.45, 6, { rz: H });
  for (const sx of [-1, 1]) c.cyl(VC.satin, '#111111', 0.22, 0.22, 0.05, sx * 0.75, 1.12, -0.45, 18, { rz: H });
}
function salonChair(c, col) {
  c.cyl(VC.metal, '#c0c4c8', 0.28, 0.3, 0.04, 0, 0, 0, 16); c.cyl(VC.metal, '#c0c4c8', 0.05, 0.05, 0.36, 0, 0.04, 0, 8);
  c.box(VC.satin, col, 0.58, 0.14, 0.55, 0, 0.4, 0.02); c.box(VC.satin, col, 0.58, 0.68, 0.12, 0, 0.54, -0.24);
  for (const sx of [-1, 1]) c.box(VC.satin, '#1a1a1a', 0.07, 0.07, 0.45, sx * 0.3, 0.64, 0.02);
}

// ================= cômodos =================
// C: origem no canto do cômodo junto ao corredor. u corre ao longo do corredor (0..W),
// v vai do corredor (v = 0) até a parede externa (v = D). A porta do corredor fica em u = W/2.
const ROOM = {};

ROOM.praca = (C, W, D, o) => {
  const k = o.k;
  const cols = k ? ['#2a7ab9', '#d35400', '#16a085', '#c2185b'] : ['#c0392b', '#e08a1e', '#2e9e57', '#7d3c98'];
  const names = k ? ['COMIDA JAPONESA', 'CHURRASCARIA', 'MASSAS', 'SORVETERIA'] : ['PASTELARIA', 'PIZZARIA', 'COMIDA MINEIRA', 'AÇAÍ'];
  const kw = (W - 0.4) / 4;
  for (let i = 0; i < 4; i++) kiosk(C.at(0.2 + kw * (i + 0.5), D - 3.25, PI), kw, cols[i], names[i], o);
  const seat = k ? '#3a8fb7' : '#e0b13a';
  let n = 0;
  for (let v = 3.3; v <= D - 4.8; v += 3.1) for (let u = 2.3; u <= W - 2.2; u += 3.3) {
    if (Math.abs(u - W / 2) < 1.3) continue;
    const t = C.at(u, v);
    if ((n++ + k) % 4 === 3) { table(t, 1.7, 0.8, { top: '#ece5d8', leg: '#2b2b2b' }); for (const sz of [-1, 1]) benchSeat(t.at(0, sz * 0.66), 1.6, seat); }
    else { roundTable(t, 0.45, { top: '#f3eee6' }); chairs4(t, { seat, frame: '#2b2b2b' }); }
  }
  for (const u of [0.8, W - 0.8]) for (const v of [1.2, D - 4.4]) plant(C.at(u, v), 1.1);
  for (const u of [W / 2 - 2.4, W / 2 + 2.4]) { C.box(VC.satin, '#5a4a3a', 0.9, 1.0, 0.5, u, 0, D - 4.4); C.box(VC.satin, '#cfc7b8', 0.85, 0.04, 0.45, u, 1.0, D - 4.4); }
};

ROOM.mcdonalds = (C, W, D, o) => {
  const RED = '#c8102e', YEL = '#ffc72c';
  const k = C.at(W / 2, D - 3.4, PI), cw = W - 5;
  k.box(VC.satin, RED, cw, 1.05, 0.6, 0, 0, -0.32);
  k.box(VC.gloss, YEL, cw + 0.2, 0.06, 0.76, 0, 1.05, -0.32);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * (cw - 2) / 3; k.box(VC.satin, '#2b2b2b', 0.38, 0.22, 0.32, x, 1.11, -0.32); k.boxC(VC.satin, '#121212', 0.34, 0.24, 0.03, x, 1.44, -0.3, -0.35); }
  k.box(VC.metal, '#c3c7cb', cw, 0.9, 0.7, 0, 0, -2.55);
  for (let i = 0; i < 6; i++) k.box(VC.metal, i % 2 ? '#6d7177' : '#9aa0a6', 1.1, 0.5, 0.55, (i - 2.5) * (cw - 1.6) / 5, 0.9, -2.55);
  for (const sx of [-1, 1]) k.box(VC.satin, RED, 0.22, 3.15, 0.22, sx * (cw / 2 + 0.4), 0, -0.32);
  k.box(VC.satin, RED, cw + 1.0, 1.05, 0.36, 0, 2.1, -0.32);
  k.box(VC.satin, YEL, cw + 1.04, 0.14, 0.4, 0, 2.02, -0.32);
  for (let i = 0; i < 3; i++) k.plane(M.menuRetro, 3.4, 0.85, (i - 1) * 3.6, 2.2, -0.13);
  // cabines vermelhas com mesas amarelas
  for (let col = 0; col < 2; col++) for (let row = 0; row < 3; row++) booth(C.at(1.6 + col * 3.7, 3.4 + row * 3.4, H), { seat: RED, top: YEL });
  // área de brinquedos: escorregador e piscina de bolinhas
  const pa = C.at(W - 4.6, 5.6);
  rug(pa, 7.2, 6.4, '#2f6fd1', '#3d82e8');
  for (const [x, z] of [[-1.5, -1.1], [0.3, -1.1], [-1.5, 0.7], [0.3, 0.7]]) pa.cyl(VC.satin, RED, 0.07, 0.07, 2.5, x, 0, z, 8);
  pa.box(VC.satin, YEL, 1.9, 0.12, 1.9, -0.6, 1.2, -0.2);
  pa.cyl(VC.satin, RED, 0.05, 1.45, 0.75, -0.6, 2.5, -0.2, 4);
  pa.boxC(VC.gloss, YEL, 2.7, 0.06, 0.7, 1.55, 0.68, -0.2, 0, -0.5);
  for (let i = 0; i < 5; i++) pa.cyl(VC.satin, '#1e88e5', 0.025, 0.025, 1.0, -1.55, 0.22 + i * 0.22, -0.2, 6, { rx: H });
  const bp = pa.at(-1.6, 2.0), BALL = ['#e53935', '#fdd835', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa'];
  for (const [w, d, x, z] of [[2.2, 0.12, 0, -1.04], [2.2, 0.12, 0, 1.04], [0.12, 2.2, -1.04, 0], [0.12, 2.2, 1.04, 0]]) bp.box(VC.satin, YEL, w, 0.5, d, x, 0, z);
  for (let i = 0; i < 60; i++) bp.sph(VC.gloss, BALL[i % 6], 0.075, (o.R() - 0.5) * 1.85, 0.1 + o.R() * 0.28, (o.R() - 0.5) * 1.85, { ws: 6, hs: 4 });
  // bebidas
  sodaMachine(C.at(0.5, 13.6, H));
  plant(C.at(0.8, D - 4.0), 1.1); plant(C.at(W - 0.8, D - 4.0), 1.1);
};

ROOM.jogos2 = (C, W, D, o) => {
  const nL = 6, pitch = 1.95, ux = 1.3, vF = 5.2, vE = D - 1.3, L = vE - vF;
  C.box(M.wood, null, nL * pitch, 0.1, vF - 1.7, ux + nL * pitch / 2, 0, (1.7 + vF) / 2);
  C.box(VC.satin, '#111111', nL * pitch, 0.012, 0.05, ux + nL * pitch / 2, 0.1, vF - 0.03);
  for (let i = 0; i < nL; i++) {
    const u = ux + pitch * i + 0.98, lc = C.at(u, (vF + vE) / 2);
    lc.box(VC.satin, '#b88f5e', 1.06, 0.09, L, 0, 0, 0);
    lc.flat(M.lane, null, 1.06, L, 0, 0.1, 0);
    for (const sx of [-1, 1]) lc.box(VC.gloss, '#2c2c33', 0.24, 0.05, L, sx * 0.65, 0, 0);
    const pc = C.at(u, vE - 0.95);
    for (let r = 0; r < 4; r++) for (let j = 0; j <= r; j++) pin(pc.at((j - r / 2) * 0.3, r * 0.26, 0, 0.1));
  }
  for (let i = 0; i <= nL; i++) C.box(VC.satin, '#24305e', 0.4, 0.16, L, ux + pitch * i, 0, (vF + vE) / 2);
  C.box(VC.satin, '#0f0f12', nL * pitch + 0.4, 0.05, D - 0.15 - vE, ux + nL * pitch / 2, 0, (vE + D - 0.15) / 2);
  const hood = C.at(ux + nL * pitch / 2, vE - 1.25);
  hood.box(VC.satin, '#1d2a6b', nL * pitch + 0.4, 0.7, 0.18, 0, 0.95, 0);
  for (const [y, col] of [[1.05, '#ff3fa4'], [1.25, '#45d8ff'], [1.45, '#ffe347']]) hood.box(VC.neon, col, nL * pitch, 0.05, 0.02, 0, y, -0.1);
  for (const sx of [-1, 1]) hood.box(VC.satin, '#1d2a6b', 0.2, 0.95, 0.2, sx * (nL * pitch / 2 + 0.1), 0, 0);
  const BC = ['#ff4fae', '#2f6fd1', '#43a047', '#fb8c00', '#8e24aa'];
  for (let p = 0; p < 3; p++) {
    const u = ux + pitch * (2 * p + 1), br = C.at(u, 2.6);
    br.box(VC.satin, '#2b2f3a', 0.5, 0.55, 1.5, 0, 0.1, 0);
    for (let j = 0; j < 4; j++) br.sph(VC.gloss, BC[(p + j) % 5], 0.11, 0, 0.76, -0.5 + j * 0.3);
    br.box(VC.satin, '#1a1a1a', 0.08, 1.9, 0.08, 0, 0.1, 0.8);
    br.box(VC.satin, '#111111', 1.3, 0.75, 0.06, 0, 1.95, 0.8);
    br.plane(M.screenArcade, 1.2, 0.66, 0, 1.995, 0.765, PI, cell(p + 3));
    sofa(C.at(u, 0.75), 2.8, { col: '#2d4a8a' });
  }
  for (const [u, v] of [[16.8, 6.6], [23.4, 6.6], [16.8, 12.6], [23.4, 12.6]]) poolTable(C.at(u, v));
  const cr = C.at(W - 0.3, 3.8, -H);
  cr.box(VC.satin, '#5a3420', 1.4, 0.12, 0.1, 0, 0.5, 0); cr.box(VC.satin, '#5a3420', 1.4, 0.12, 0.1, 0, 1.45, 0);
  for (let i = 0; i < 6; i++) cr.cyl(VC.satin, '#c9a77a', 0.012, 0.016, 1.45, -0.55 + i * 0.22, 0.12, 0.06, 6);
  for (const v of [6.2, 10.4, 14.6]) foosball(C.at(W - 3.6, v));
  for (const u of [18.0, 22.4]) { const t = C.at(u, D - 2.1); roundTable(t, 0.4, { h: 1.05, top: '#2b2b2b', base: '#9aa0a6' }); for (const a of [0, 2.1, 4.2]) stool(t.at(Math.sin(a) * 0.65, Math.cos(a) * 0.65), { h: 0.78 }); }
  for (const u of [14.4, W - 0.8]) plant(C.at(u, D - 0.8), 1.1);
};

ROOM.core = (C, W, D) => {
  for (const u of [1.25, 3.35]) {
    const e = C.at(u, 2.45);
    for (const [x, z] of [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95]]) e.box(VC.metal, '#2b2d31', 0.08, 2.4, 0.08, x, 0, z);
    e.box(M.glassClear, null, 1.82, 2.4, 0.02, 0, 0, 0.95);
    for (const sx of [-1, 1]) e.box(M.glassClear, null, 0.02, 2.4, 1.82, sx * 0.95, 0, 0);
    e.box(VC.metal, '#c7a46a', 1.5, 2.3, 1.5, 0, 0, 0.05);
    for (const sx of [-1, 1]) e.box(VC.metal, '#d6dadf', 0.62, 2.2, 0.04, sx * 0.33, 0, -0.74);
    e.box(VC.metal, '#2b2d31', 1.98, 0.08, 1.98, 0, 2.4, 0);
    e.box(VC.neon, '#ffe0a0', 0.08, 0.16, 0.02, 0.62, 1.1, -0.97);
  }
  const s = C.at(5.4, 1.6);
  for (let i = 0; i < 9; i++) s.box(VC.satin, '#ddd6ca', 1.3, 0.17 * (i + 1), 0.28, 0, 0, 0.14 + i * 0.28);
  s.boxC(VC.metal, '#9aa0a6', 0.05, 0.05, 2.95, -0.66, 1.72, 1.26, -0.545);
  const h2 = C.at(7.0, 1.6);
  h2.box(VC.matte, '#1f1d1b', 1.3, 0.012, 2.6, 0, 0, 1.3);
  h2.box(M.glassClear, null, 0.02, 1.0, 2.6, 0.66, 0, 1.3); h2.box(M.glassClear, null, 1.3, 1.0, 0.02, 0, 0, 2.6);
  h2.box(VC.metal, '#9aa0a6', 0.05, 0.05, 2.6, 0.66, 1.0, 1.3); h2.box(VC.metal, '#9aa0a6', 1.3, 0.05, 0.05, 0, 1.0, 2.6);
  for (const [u, col] of [[1.8, '#b5b9bd'], [6.0, '#a9adb2']]) C.box(VC.matte, col, 2.6, 1.6, 1.8, u, 0, D - 1.2);
  plant(C.at(W - 0.7, 5.6), 1.0);
};

ROOM.cozinhaind = (C, W, D, o) => {
  const ST = '#c8ccd1', TOP = '#e2e6ea';
  let i = 0;
  for (let v = 2.0; v + 1.5 < D - 4.6; v += 1.6, i++) {
    counter(C.at(0.52, v + 0.75, H), 1.55, { d: 0.8, body: ST, top: TOP, topMat: VC.metal });
    counter(C.at(W - 0.52, v + 0.75, -H), 1.55, { d: 0.8, body: ST, top: TOP, topMat: VC.metal });
    if (i % 2 === 0) { const s = C.at(0.52, v + 0.75, H); cooktop(s); s.cyl(VC.metal, '#9aa0a6', 0.16, 0.15, 0.22, -0.2, 0.94, -0.12, 14); s.cyl(VC.metal, '#7a7f86', 0.13, 0.13, 0.12, 0.2, 0.94, 0.12, 14); }
    else sink(C.at(W - 0.52, v + 0.75, -H));
  }
  const CB = ['#e74c3c', '#27ae60', '#f39c12', '#ecf0f1'];
  for (const u of [W / 2 - 1.6, W / 2 + 1.6]) {
    const t = C.at(u, D / 2 - 0.5, H);
    counter(t, 6, { d: 1.1, body: ST, top: TOP, topMat: VC.metal });
    for (let j = 0; j < 4; j++) t.box(VC.satin, CB[j], 0.45, 0.03, 0.3, -2.1 + j * 1.4, 0.92, 0);
  }
  C.box(VC.metal, '#d5d9dd', 4.8, 2.4, 3.4, 2.7, 0, D - 2.0);
  C.box(VC.metal, '#aab0b6', 1.0, 2.1, 0.04, 2.7, 0, D - 3.72);
  shelfUnit(C.at(W - 3.4, D - 0.45, PI), 5.6, o.R, { items: ['#d35400', '#27ae60', '#c0392b', '#f1c40f', '#ecf0f1', '#8e44ad'] });
};

ROOM.deposito = (C, W, D, o) => {
  const R = o.R;
  for (const u of [2.6, 6.8, 11.0]) {
    const r = C.at(u, D / 2 + 0.6, H), len = 13.2, n = 5;
    for (let i = 0; i <= n; i++) for (const sz of [-1, 1]) r.box(VC.metal, '#2f5fa8', 0.08, 2.9, 0.08, -len / 2 + i * len / n, 0, sz * 0.5);
    for (const y of [0.12, 1.1, 2.08]) {
      for (const sz of [-1, 1]) r.box(VC.metal, '#e36b1e', len, 0.1, 0.06, 0, y, sz * 0.5);
      for (let i = 0; i < n; i++) {
        if (R() < 0.18) continue;
        const x = -len / 2 + (i + 0.5) * len / n;
        r.box(VC.satin, '#a88454', 1.15, 0.12, 0.95, x, y + 0.1, 0);
        for (let j = 0; j < 4; j++) if (R() > 0.25) r.box(VC.matte, R() < 0.7 ? '#c49a62' : '#e3d4b8', 0.5, 0.3 + R() * 0.25, 0.42, x + (j % 2 ? 0.27 : -0.27), y + 0.22, j < 2 ? -0.22 : 0.22);
      }
    }
  }
  for (const u of [W - 5.2, W - 2.2]) { C.cyl(VC.satin, '#2f6db0', 1.25, 1.25, 2.6, u, 0, 3.6, 24); C.cyl(VC.satin, '#24578f', 1.3, 1.3, 0.1, u, 2.6, 3.6, 24); }
  C.box(VC.satin, '#e1b12c', 3.2, 1.8, 1.4, W - 3.6, 0, 9.4);
  C.box(VC.satin, '#2b2b2b', 0.9, 0.5, 0.6, W - 4.4, 1.8, 9.4);
  for (let i = 0; i < 5; i++) { C.box(VC.satin, '#9aa0a6', 0.8, 1.9, 0.35, W - 6.2 + i * 0.95, 0, D - 0.35); C.box(VC.neon, i % 2 ? '#86ff5e' : '#ff5a4a', 0.05, 0.05, 0.02, W - 6.2 + i * 0.95 + 0.25, 1.6, D - 0.53); }
  const ch = C.at(W - 3.4, 13.8);
  ch.box(VC.metal, '#b9bec4', 3.6, 1.6, 2.0, 0, 0, 0);
  for (const sx of [-1, 1]) ch.cyl(VC.satin, '#2b2b2b', 0.6, 0.6, 0.12, sx * 0.85, 1.6, 0, 20);
};

ROOM.bomboniere = (C, W, D, o) => {
  const WINE = '#7a1424', GOLD = '#d9b56a';
  const k = C.at(2.6, 9.5, H);
  k.box(VC.satin, WINE, 8, 1.05, 0.6, 0, 0, -0.32);
  k.box(VC.gloss, '#f4efe6', 8.2, 0.05, 0.75, 0, 1.05, -0.32);
  k.box(M.glassClear, null, 2.6, 0.42, 0.55, -2.4, 1.1, -0.32);
  const CY = ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#9b59b6', '#ff8fb1'];
  for (let i = 0; i < 18; i++) k.box(VC.gloss, CY[i % 6], 0.2, 0.12, 0.14, -3.5 + (i % 9) * 0.27, 1.12 + Math.floor(i / 9) * 0.15, -0.4 + Math.floor(i / 9) * 0.16);
  k.box(VC.satin, '#4a1b24', 8, 0.9, 0.6, 0, 0, -2.15);
  for (const x of [-2.6, -1.5]) popcorn(k.at(x, -2.15, 0, 0.9));
  sodaMachine(k.at(0.3, -2.2, 0, 0.9));
  for (const [x, col] of [[1.9, '#f39c12'], [2.4, '#7d3c98'], [2.9, '#58d68d'], [3.4, '#e74c3c']]) {
    k.cyl(VC.metal, '#c9cdd1', 0.17, 0.17, 0.05, x, 0.9, -2.2, 14);
    k.cyl(VC.gloss, col, 0.15, 0.15, 0.5, x, 0.95, -2.2, 14);
    k.cyl(VC.metal, '#c9cdd1', 0.15, 0.16, 0.06, x, 1.45, -2.2, 14);
  }
  for (const sx of [-1, 1]) k.box(VC.satin, '#2b2b2b', 0.14, 3.0, 0.14, sx * 4.15, 0, -0.32);
  k.box(VC.satin, WINE, 8.45, 0.95, 0.3, 0, 2.05, -0.32);
  for (const [x, uv] of [[-2.6, [0, 0, 0.5, 1]], [0, [0.5, 0, 1, 1]], [2.6, [0, 0, 0.5, 1]]]) k.plane(M.menu, 1.6, 0.8, x, 2.12, -0.16, 0, uv);
  placa(o, k, 'BOMBONIERE • PIPOCA • SUCOS', 0, 3.26, -0.32, { h: 0.38, bg: WINE });
  // fila organizada
  for (let r = 0; r < 3; r++) {
    for (let j = 0; j < 4; j++) { const p = C.at(4.3 + j * 1.3, 6.2 + r * 1.5); p.cyl(VC.metal, '#c0c4c8', 0.14, 0.15, 0.03, 0, 0, 0, 12); p.cyl(VC.metal, '#c0c4c8', 0.025, 0.025, 0.92, 0, 0.03, 0, 8); }
    C.box(VC.satin, WINE, 3.9, 0.05, 0.02, 4.3 + 1.95, 0.86, 6.2 + r * 1.5);
  }
  for (let i = 0; i < 3; i++) { const t = C.at(W - 0.35, 4.2 + i * 3.1, -H); t.box(VC.satin, GOLD, 1.15, 1.75, 0.06, 0, 0.25, 0); t.plane(M.posters, 1.0, 1.5, 0, 0.375, 0.035, 0, cell(i * 3 + 1)); }
  const pg = C.at(W - 1.7, D - 5.6);
  for (let i = 0; i < 5; i++) pg.cyl(VC.satin, i % 2 ? '#ffffff' : '#c62828', 0.52 + i * 0.04, 0.48 + i * 0.04, 0.36, 0, i * 0.36, 0, 20);
  for (let i = 0; i < 10; i++) { const a = i * 1.9, r = (i % 3) * 0.2; pg.sph(VC.matte, '#f7e3a1', 0.2, Math.cos(a) * r, 1.86 + (i % 3) * 0.1, Math.sin(a) * r); }
  plant(C.at(0.8, D - 0.8), 1.1); plant(C.at(W - 0.8, 1.0), 1.0);
};

ROOM.cinema = (C, W, D) => {
  const sw = 11, sh = sw / 2.37;
  const sc = C.at(W / 2, D - 0.45, PI);
  sc.box(VC.matte, '#0d0d0d', sw + 1.0, sh + 0.7, 0.2, 0, 0.45, 0.1);
  sc.plane(M.screenCinema, sw, sh, 0, 0.8, 0.205);
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) sc.box(VC.matte, i % 2 ? '#7d1726' : '#931d2e', 0.32, sh + 1.0, 0.25 + (i % 2) * 0.1, sx * (sw / 2 + 0.7 + i * 0.3), 0.15, 0.35);
  sc.box(VC.matte, '#1c1416', W - 3.5, 0.45, 1.5, 0, 0, 1.0);
  const nR = 9, rise = 0.17, pv = 1.2, vFront = 14.4;
  for (let r = 1; r < nR; r++) {
    const v = vFront - r * pv, v1 = r === nR - 1 ? 0.12 : v - pv / 2, v2 = v + pv / 2;
    C.box(MAT.cine, null, W - 3.2, rise * r, v2 - v1, W / 2, 0, (v1 + v2) / 2);
    for (const u of [2.4, W - 2.4]) C.box(M.lamp, null, 0.5, 0.03, 0.02, u, rise * r - 0.07, v2 + 0.011);
  }
  for (let r = 0; r < nR; r++) {
    const v = vFront - r * pv, y = r * rise, n = Math.floor((W - 7.2) / 0.62), u0 = W / 2 - (n - 1) * 0.31;
    for (let j = 0; j < n; j++) cineSeat(C.at(u0 + j * 0.62, v + 0.1, 0, y));
    C.box(VC.satin, '#1d1d1d', 0.06, 0.62, 0.56, u0 - 0.31, y, v + 0.1);
  }
  const pj = C.at(W / 2, 1.0, 0, rise * (nR - 1));
  pj.box(VC.satin, '#2b2b2b', 0.7, 0.45, 0.9, 0, 0, 0);
  pj.cyl(VC.gloss, '#0a0a0a', 0.09, 0.11, 0.2, 0, 0.24, 0.5, 14, { rx: H });
};

ROOM.doceria = (C, W, D, o) => {
  const PINK = '#e8a0b4', CREAM = '#fbf3ea';
  const k = C.at(W - 2.0, 9.5, -H);
  k.box(VC.satin, CREAM, 7, 0.8, 0.8, 0, 0, -0.4);
  k.box(VC.satin, PINK, 7.02, 0.12, 0.82, 0, 0.12, -0.4);
  k.box(M.glassClear, null, 7, 0.55, 0.75, 0, 0.8, -0.42);
  k.box(M.glassClear, null, 6.9, 0.012, 0.7, 0, 1.05, -0.42);
  for (let i = 0; i < 12; i++) {
    const x = -3.0 + i * 0.55;
    if (i % 3 === 0) { k.cyl(VC.satin, PINK, 0.17, 0.17, 0.1, x, 0.8, -0.42, 16); k.cyl(VC.satin, CREAM, 0.16, 0.16, 0.08, x, 0.9, -0.42, 16); k.sph(VC.gloss, '#c0392b', 0.025, x, 1.0, -0.42); }
    else { k.box(VC.satin, '#efe6da', 0.42, 0.015, 0.32, x, 0.8, -0.42); for (let j = 0; j < 6; j++) k.sph(VC.gloss, i % 3 === 1 ? '#4a2a1c' : '#fdf8f0', 0.03, x - 0.12 + (j % 3) * 0.12, 0.845, -0.49 + Math.floor(j / 3) * 0.14, { ws: 8, hs: 6 }); }
    k.cyl(VC.satin, i % 2 ? '#f2c14e' : '#7b4a2a', 0.05, 0.04, 0.07, x, 1.062, -0.42, 10);
    k.sph(VC.satin, i % 2 ? '#fbe3ec' : '#fdf8f0', 0.05, x, 1.15, -0.42, { ws: 8, hs: 6 });
  }
  k.box(VC.satin, CREAM, 7, 0.9, 0.55, 0, 0, -1.6);
  for (let i = 0; i < 7; i++) { k.cyl(M.glassClear, null, 0.1, 0.1, 0.3, -3 + i * 1.0, 0.9, -1.62, 12); k.cyl(VC.gloss, ['#e74c3c', '#f1c40f', '#ff8fb1', '#7b4a2a', '#2ecc71', '#9b59b6', '#3498db'][i], 0.085, 0.085, 0.18, -3 + i * 1.0, 0.91, -1.62, 12); }
  for (const sx of [-1, 1]) k.box(VC.satin, '#2b2b2b', 0.12, 2.9, 0.12, sx * 3.55, 0, -0.4);
  k.box(VC.satin, PINK, 7.3, 0.8, 0.28, 0, 2.05, -0.4);
  k.plane(M.menu, 1.5, 0.75, -1.6, 2.07, -0.255, 0, [0, 0, 0.5, 1]); k.plane(M.menu, 1.5, 0.75, 1.6, 2.07, -0.255, 0, [0.5, 0, 1, 1]);
  placa(o, k, 'DOCERIA', 0, 3.1, -0.4, { h: 0.44, bg: '#b5546f' });
  const bc = C.at(3.2, D - 3.6);
  bc.cyl(VC.satin, '#ffffff', 0.36, 0.42, 0.8, 0, 0, 0, 20);
  let y = 0.8;
  for (const [r, h, col] of [[0.5, 0.3, PINK], [0.37, 0.26, CREAM], [0.25, 0.24, PINK]]) { bc.cyl(VC.satin, col, r, r, h, 0, y, 0, 24); bc.cyl(VC.satin, '#ffffff', r + 0.012, r + 0.012, 0.03, 0, y + h - 0.03, 0, 24); y += h; }
  bc.sph(VC.gloss, '#c0392b', 0.06, 0, y + 0.05, 0);
  const pastel = ['#a8e0d1', '#f4b6c8', '#f9e08b'];
  let n = 0;
  for (const v of [3.6, 7.4, 11.2]) for (const u of [1.6, 4.6]) { const t = C.at(u, v); roundTable(t, 0.38, { top: '#ffffff', base: '#d9b56a' }); chairs2(t, { seat: pastel[n++ % 3], frame: '#d9b56a' }); }
  plant(C.at(0.8, 1.0), 1.0); plant(C.at(W - 0.8, D - 0.8), 1.0);
};

ROOM.cafeteria = (C, W, D, o) => {
  const k = C.at(W - 6.5, D - 3.2, PI);
  k.box(M.woodDark, null, 8, 1.05, 0.6, 0, 0, -0.32);
  k.box(VC.gloss, '#ece7de', 8.2, 0.05, 0.75, 0, 1.05, -0.32);
  k.box(M.glassClear, null, 2.2, 0.45, 0.55, 2.4, 1.1, -0.32);
  for (let i = 0; i < 4; i++) k.cyl(VC.satin, ['#7b4a2a', '#f2d7a0', '#c0392b', '#f4ecd8'][i], 0.16, 0.16, 0.14, 1.62 + i * 0.52, 1.12, -0.32, 16);
  k.box(VC.satin, '#3a2a20', 8, 0.9, 0.6, 0, 0, -2.5);
  espresso(k.at(-1.5, -2.5, 0, 0.9));
  for (let i = 0; i < 6; i++) k.box(VC.matte, i % 2 ? '#6b4a2e' : '#8a6a44', 0.3, 0.42, 0.2, 0.8 + i * 0.42, 0.9, -2.55);
  for (const sx of [-1, 1]) k.box(VC.satin, '#2b2b2b', 0.14, 3.0, 0.14, sx * 4.1, 0, -0.32);
  k.box(VC.satin, '#3a2a20', 8.35, 0.95, 0.3, 0, 2.05, -0.32);
  for (const [x, uv] of [[-1.7, [0, 0, 0.5, 1]], [1.7, [0.5, 0, 1, 1]]]) k.plane(M.menu, 1.6, 0.8, x, 2.12, -0.16, 0, uv);
  placa(o, k, 'CAFETERIA', 0, 3.26, -0.32, { h: 0.44, bg: '#3a2a20' });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const t = C.at(2.4 + i * 3.0, 3.4 + j * 3.4); roundTable(t, 0.38, { top: '#f3efe8' }); chairs2(t, { seat: '#a0522d', frame: '#2b2b2b' }); }
  const lc = C.at(W - 4.2, 4.6);
  rug(lc, 5.2, 4.4, '#cdbfa8', '#d9ccb6');
  sofa(lc.at(0, 1.25, PI), 2.6, { col: '#6b4a3a', pil: '#d9b56a' });
  armchair(lc.at(-1.95, -0.3, H), { col: '#b07a4a' }); armchair(lc.at(1.95, -0.3, -H), { col: '#b07a4a' });
  coffeeTable(lc.at(0, 0), 1.2, 0.6, { top: '#5b3b26' });
  bookshelf(C.at(W - 0.3, 10.2, -H), 2.0, 1.9);
  floorLamp(C.at(W - 0.7, 7.6));
  for (const [u, v] of [[0.8, D - 0.8], [0.8, 1.0], [W - 0.8, 1.0]]) plant(C.at(u, v), 1.1);
};

ROOM.museu = (C, W, D, o) => {
  // pórtico de entrada com o nome
  const pt = C.at(W / 2, 0.5, PI);
  for (const sx of [-1, 1]) pt.box(VC.satin, '#0d2a5c', 0.22, 2.95, 0.22, sx * 2.05, 0, 0);
  pt.box(VC.satin, '#0d2a5c', 4.4, 0.5, 0.26, 0, 2.45, 0);
  placa(o, pt, 'MUSEU DA REDE VANGUARDA', 0, 2.7, 0.14, { h: 0.34, bg: '#0d2a5c' });
  ['camera', 'mic', 'trofeu', 'vhs', 'radio', 'torre'].forEach((it, i) => vitrine(C.at(5 + i * 4.4, D / 2 + 0.5), it));
  for (let i = 0; i < 5; i++) {
    const t = C.at(4.2 + i * 5.0, i % 2 ? 4.0 : D - 3.2);
    t.box(VC.satin, '#f7f5f1', 3.2, 2.3, 0.14, 0, 0, 0);
    for (let j = 0; j < 2; j++) { t.plane(M.posters, 1.2, 1.2, -0.75 + j * 1.5, 0.75, 0.075, 0, cell(i * 2 + j)); t.plane(M.posters, 1.2, 1.2, -0.75 + j * 1.5, 0.75, -0.075, PI, cell(i * 2 + j + 5)); }
  }
  const tw = C.at(0.55, D / 2 + 0.5, H);
  tw.box(VC.satin, '#3a3a3a', 3.6, 0.5, 0.7, 0, 0, 0);
  for (let r = 0; r < 3; r++) for (let j = 0; j < 4; j++) crt(tw.at(-1.35 + j * 0.9, 0, 0, 0.5 + r * 0.66), r * 4 + j);
  benchSeat(C.at(3.0, D / 2 + 0.5, H), 2.4, '#6b4a35');
  // réplica de estúdio de telejornal
  const st = C.at(W - 3.0, D - 2.8, PI);
  st.box(VC.satin, '#0b2a6a', 5.4, 2.6, 0.2, 0, 0, -1.6);
  st.plane(M.screenTV, 3.2, 1.8, 0, 0.55, -1.49);
  st.box(VC.gloss, '#e8edf3', 3.2, 0.78, 0.8, 0, 0, 0);
  st.box(VC.satin, '#c8102e', 3.22, 0.12, 0.82, 0, 0.45, 0);
  for (const x of [-0.7, 0.7]) chair(st.at(x, -0.75), { seat: '#2b2b2b', frame: '#9aa0a6' });
  for (const x of [-1.6, 1.6]) studioCam(st.at(x, 3.4, PI));
  for (const x of [-2.7, 2.7]) lightStand(st.at(x, 2.2, PI + Math.sign(x) * 0.4));
  for (const [u, v] of [[0.8, 1.0], [W - 0.8, 1.0]]) plant(C.at(u, v), 1.1);
};

ROOM.jogos1 = (C, W, D, o) => {
  const NEON = ['#ff3fa4', '#45d8ff', '#ffe347', '#86ff5e', '#b77bff', '#ff8a3d'];
  let n = 0;
  for (let u = 1.2; u <= W - 1.2; u += 0.95) {
    if (u > 13.5 && u < 22.5) continue;
    arcade(C.at(u, D - 0.6, PI), NEON[n % 6], n); n++;
  }
  pinball(C.at(14.6, D - 1.1, PI)); pinball(C.at(15.7, D - 1.1, PI));
  claw(C.at(18.0, D - 0.9, PI), o.R); claw(C.at(19.3, D - 0.9, PI), o.R); claw(C.at(20.6, D - 0.9, PI), o.R);
  for (let i = 0; i < 5; i++) { arcade(C.at(14.1 + i * 0.95, 10.6, 0), NEON[(i + 2) % 6], 20 + i); arcade(C.at(14.1 + i * 0.95, 9.75, PI), NEON[(i + 4) % 6], 30 + i); }
  const SC = ['#3d2b6b', '#1f5f7a', '#7a1f4f', '#2f6b3a'];
  [3.5, 9.5, 26.5, 32.5].forEach((u, i) => {
    tvUnit(C.at(u, 0.5), 2.6, 2.2, '#1f1f2a', M.screenArcade, cell(9 + i));
    sofa(C.at(u, 3.4, PI), 2.6, { col: SC[i], pil: NEON[i] });
    beanbag(C.at(u - 2.0, 2.4), NEON[(i + 1) % 6]); beanbag(C.at(u + 2.0, 2.4), NEON[(i + 3) % 6]);
    const ct = C.at(u, 2.1); coffeeTable(ct, 1.1, 0.5, { top: '#222222' });
    for (const x of [-0.25, 0.25]) ct.box(VC.satin, i % 2 ? '#f5f5f5' : '#1a1a1a', 0.16, 0.04, 0.1, x, 0.42, 0);
  });
  simulator(C.at(14.6, 5.6), '#c0392b', 1); simulator(C.at(21.4, 5.6), '#2471a3', 5);
  for (const u of [0.2, W - 0.2]) C.box(VC.neon, u < 1 ? '#ff3fa4' : '#45d8ff', 0.06, 0.02, D - 1.4, u, 0, D / 2);
};

ROOM.estar = (C, W, D, o) => {
  const pals = [['#8c8f94', '#c27a4a', '#d9cfbf'], ['#d6cbb8', '#3f6f8f', '#c9bba3'], ['#4f6b5a', '#e0c070', '#d8d0c0'], ['#b9a58a', '#8a3b3b', '#e2d8c6']];
  const [sc, acc, rc] = pals[o.n % 4];
  const zw = Math.min(W, 10), cv = D / 2 + 0.4;
  const z = C.at(zw / 2 - 0.4, cv);
  rug(z, Math.min(zw - 1.2, 6.6), 4.8, rc, tone(rc, 0.92));
  tvUnit(C.at(0.45, cv, H), 2.6, 2.2);
  sofa(z.at(1.9, 0, -H), 3.0, { col: sc, pil: acc });
  armchair(z.at(-0.5, -2.0), { col: acc }); armchair(z.at(-0.5, 2.0, PI), { col: acc });
  coffeeTable(z, 1.3, 0.7, { top: '#e9e4da' });
  z.cyl(VC.gloss, '#2f5f9e', 0.07, 0.09, 0.2, 0.3, 0.42, 0, 12);
  sideTable(z.at(1.9, 1.95)); sideTable(z.at(1.9, -1.95));
  floorLamp(C.at(0.6, cv + 2.6));
  plant(C.at(0.8, D - 0.8), 1.2); plant(C.at(zw - 0.6, 0.9), 1.0);
  if (W < 14) { plant(C.at(W - 0.8, D - 0.8), 1.2); bookshelf(C.at(W - 0.3, cv, -H), 1.8, 1.9); return; }
  const kind = ['piano', 'bar', 'jogos', 'leitura'][o.n % 4];
  const xc = zw + (W - zw) / 2, e = C.at(xc, D / 2 + 0.3);
  if (kind === 'piano') { piano(e.at(0, 0.6, 0.3)); floorLamp(e.at(-2.2, -1.4)); plant(C.at(W - 0.8, D - 0.8), 1.3); }
  else if (kind === 'bar') {
    const b = C.at(W - 0.45, D / 2 + 0.3, -H);
    b.box(VC.satin, '#2b2b2b', 3.2, 1.9, 0.4, 0, 0, -0.03);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) b.cyl(VC.gloss, ['#7b3f00', '#2e7d32', '#c9a227', '#7d1f2b', '#e8e8e8'][(i + r) % 5], 0.04, 0.045, 0.28, -1.3 + i * 0.32, 0.55 + r * 0.45, 0.2, 8);
    const bc = C.at(W - 2.6, D / 2 + 0.3, -H);
    counter(bc, 2.8, { d: 0.6, h: 1.05, body: '#3a2a20', top: '#e8e2d6' });
    for (let i = 0; i < 4; i++) stool(bc.at(-1.05 + i * 0.7, 0.62), { h: 0.78 });
    plant(C.at(W - 0.8, 1.0), 1.1);
  } else if (kind === 'jogos') {
    table(e, 1.0, 1.0, { top: '#3b2a1e' }); e.flat(MAT.xadrez, null, 0.6, 0.6, 0, 0.752, 0);
    chairs4(e, { seat: '#c9b48a', frame: '#3b2a1e' }, 0.78);
    bookshelf(C.at(W - 0.3, D / 2 + 0.3, -H), 2.4, 1.9);
    plant(C.at(W - 0.8, D - 0.8), 1.2);
  } else {
    rug(e, 4, 3.6, '#c9b9a0', '#d8cab4');
    armchair(e.at(-0.9, 0.4, 0.35), { col: '#6b7b5a' }); armchair(e.at(0.9, 0.4, -0.35), { col: '#6b7b5a' });
    sideTable(e.at(0, 0.9)); bookshelf(C.at(W - 0.3, D / 2 + 0.3, -H), 3.0, 2.1);
    floorLamp(e.at(-1.7, 1.2));
  }
};

ROOM.antiguidades = (C, W, D, o) => {
  C.at(W / 2, D / 2 + 0.4).flat(MAT.persa, null, 4.6, 6.8, 0, 0.012, 0);
  for (const v of [3.0, 5.0]) cabinet(C.at(0.42, v, H), o.R);
  for (const v of [3.0, 5.0, 11.0]) cabinet(C.at(W - 0.42, v, -H), o.R);
  clock(C.at(W - 0.4, D - 1.6, -H));
  const t = C.at(W / 2, D / 2 + 0.4);
  roundTable(t, 0.45, { h: 0.6, top: '#4a2f1e', base: '#4a2f1e' });
  for (let i = 0; i < 3; i++) t.cyl(VC.gloss, '#f4f1ea', 0.04, 0.03, 0.06, Math.cos(i * 2.1) * 0.22, 0.6, Math.sin(i * 2.1) * 0.22, 10);
  vase(t.at(0, 0, 0, 0.6), '#f4f1ea', 0.8);
  armchair(t.at(-1.2, 0, H), { col: '#7a1f2b', leg: '#4a2f1e' }); armchair(t.at(1.2, 0, -H), { col: '#7a1f2b', leg: '#4a2f1e' });
  const g = C.at(1.4, D - 1.1, PI);
  table(g, 0.8, 0.6, { top: '#4a2f1e' });
  g.box(VC.satin, '#5a3a26', 0.38, 0.12, 0.38, 0, 0.75, 0); g.cyl(VC.satin, '#151515', 0.16, 0.16, 0.01, 0, 0.87, 0, 20);
  g.cyl(M.gold, null, 0.012, 0.012, 0.3, 0.12, 0.87, 0.12, 6);
  g.cyl(M.gold, null, 0.26, 0.03, 0.48, 0.12, 1.32, 0.12, 18, { open: true, rx: -0.9 });
  const bau = C.at(W / 2, 1.2);
  bau.box(VC.satin, '#6b4226', 1.1, 0.55, 0.6, 0, 0, 0); bau.cyl(VC.satin, '#6b4226', 0.3, 0.3, 1.1, 0, 0.55, 0, 12, { rz: H });
  for (const x of [-0.4, 0.4]) bau.box(M.gold, null, 0.05, 0.6, 0.62, x, 0, 0);
  for (const [u, v] of [[1.0, 7.6], [W - 1.0, 8.0]]) { const p = C.at(u, v); p.box(M.marble, null, 0.45, 1.0, 0.45, 0, 0, 0); vase(p.at(0, 0, 0, 1.0), '#2f5f9e', 1.5); }
  const gl = C.at(1.1, 10.4); gl.cyl(VC.satin, '#4a2f1e', 0.2, 0.25, 0.04, 0, 0, 0, 12); gl.cyl(VC.satin, '#4a2f1e', 0.025, 0.025, 0.7, 0, 0.04, 0, 8);
  gl.sph(VC.gloss, '#3a6ea5', 0.26, 0, 1.0, 0); gl.sph(VC.matte, '#6b8f4a', 0.2, 0.1, 1.05, 0.12, { sy: 0.6 });
};

ROOM.hall = (C, W, D, o) => {
  const c = C.at(W / 2, D / 2);
  c.cyl(VC.matte, '#cdb98f', 3.4, 3.4, 0.012, 0, 0, 0, 48); c.cyl(VC.matte, '#e2d4b6', 3.0, 3.0, 0.022, 0, 0, 0, 48);
  c.cyl(VC.satin, '#3b2a20', 0.28, 0.42, 0.74, 0, 0, 0, 16); c.cyl(VC.satin, '#3b2a20', 0.95, 0.95, 0.05, 0, 0.74, 0, 32);
  c.cyl(VC.gloss, '#f2f2f2', 0.17, 0.12, 0.5, 0, 0.79, 0, 16);
  const F = ['#f48fb1', '#ffffff', '#fff176', '#ce93d8', '#ff8a65'];
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.08; c.sph(VC.matte, i % 3 ? F[i % 5] : '#4f8a3a', 0.11, Math.cos(a) * r, 1.4 + (i % 3) * 0.1, Math.sin(a) * r, { ws: 8, hs: 6 }); }
  [[2.4, 3.6], [W - 2.4, 3.6], [2.4, D - 3.6], [W - 2.4, D - 3.6]].forEach(([u, v], i) => sculpture(C.at(u, v), i));
  for (const [u, a] of [[0.6, H], [W - 0.6, -H]]) { const b = C.at(u, D / 2, a); b.box(VC.satin, '#3b2a20', 2.4, 0.08, 0.5, 0, 0, 0); b.box(VC.matte, '#c9b48a', 2.3, 0.3, 0.45, 0, 0.12, 0); legs(b, 2.3, 0.45, 0.12, '#3b2a20', 0.05, 0.05); }
  for (const s of [-1, 1]) plant(C.at(W / 2 + s * 2.3, D - 0.8), 1.5, { pot: '#3a3a3a' });
  for (const u of [3.2, W - 3.2]) { const t = C.at(u, 0.45); t.box(VC.satin, '#3b2a20', 1.8, 0.82, 0.42, 0, 0, 0); vase(t.at(-0.5, 0, 0, 0.82), '#f2f2f2', 1.4); tableLamp(t.at(0.55, 0, 0, 0.82)); }
};

ROOM.escritorio = (C, W, D, o) => {
  const dk = C.at(W / 2, D - 4.6, PI);
  dk.box(VC.satin, '#3b2416', 2.0, 0.72, 0.9, 0, 0, 0); dk.box(VC.gloss, '#2a1a10', 2.04, 0.04, 0.94, 0, 0.72, 0);
  dk.box(VC.satin, '#111111', 0.62, 0.38, 0.03, 0, 0.88, -0.22); dk.box(VC.satin, '#111111', 0.1, 0.12, 0.08, 0, 0.76, -0.22);
  dk.plane(M.screenTV, 0.58, 0.33, 0, 0.905, -0.204);
  dk.box(VC.satin, '#2b2b2b', 0.45, 0.02, 0.15, 0, 0.76, 0.08);
  tableLamp(dk.at(-0.75, -0.2, 0, 0.76));
  const ch = C.at(W / 2, D - 3.75, PI);
  ch.cyl(VC.metal, '#2b2b2b', 0.3, 0.32, 0.04, 0, 0, 0, 10); ch.cyl(VC.metal, '#2b2b2b', 0.04, 0.04, 0.42, 0, 0.04, 0, 8);
  ch.box(VC.satin, '#1f1f1f', 0.6, 0.12, 0.58, 0, 0.44, 0); ch.box(VC.satin, '#1f1f1f', 0.56, 0.8, 0.12, 0, 0.56, -0.26);
  for (const sx of [-1, 1]) chair(C.at(W / 2 + sx * 0.6, D - 6.0), { seat: '#7a5a3a', frame: '#3b2416' });
  for (let i = 0; i < 3; i++) { bookshelf(C.at(0.3, 3.0 + i * 2.0, H), 1.9, 2.0); bookshelf(C.at(W - 0.3, 3.0 + i * 2.0, -H), 1.9, 2.0); }
  sofa(C.at(W / 2, 1.0), 2.0, { col: '#6b4a3a' });
  const sf = C.at(W - 0.55, D - 0.6, PI);
  sf.box(VC.satin, '#2b2b2b', 0.6, 0.85, 0.55, 0, 0, 0); sf.cyl(VC.metal, '#b8bcc2', 0.07, 0.07, 0.02, 0, 0.5, 0.28, 16, { rx: H });
  plant(C.at(0.8, D - 0.8), 1.2);
};

ROOM.jantar = (C, W, D, o) => {
  const along = W >= D * 0.9, Lr = along ? W : D;
  const L = Math.min(Lr - 4.4, 9, Lr * 0.6), n = Math.max(2, Math.floor(L / 0.75));
  const t = C.at(W / 2, D / 2 + 0.6, along ? 0 : H);
  const tops = ['#3b2416', '#5a3a26', '#2a1d16', '#6b4a35', '#4a3426'];
  rug(t, L + 2.0, 1.2 + 2.6, '#cbbca3', '#d8cbb4');
  table(t, L, 1.2, { top: tops[o.n % 5], leg: tops[o.n % 5] });
  chairsAlong(t, L, 1.2, n, { seat: ['#e8dfcf', '#c9b48a', '#8a3b3b', '#556b5a', '#d6c7b0'][o.n % 5], frame: '#3b2416' });
  for (let i = 0; i < 3; i++) { const x = (i - 1) * L / 3.2; if (i === 1) vase(t.at(x, 0, 0, 0.75), '#f2f2f2', 1.2); else { t.cyl(M.gold, null, 0.06, 0.08, 0.04, x, 0.75, 0, 10); for (let j = 0; j < 3; j++) t.cyl(VC.gloss, '#fff8e8', 0.018, 0.018, 0.2, x + (j - 1) * 0.07, 0.79, 0, 6); } }
  const sb = C.at(W / 2, D - 0.42, PI), sw = Math.min(W - 3, 3.2);
  sb.box(VC.satin, tops[o.n % 5], sw, 0.85, 0.5, 0, 0, 0);
  vase(sb.at(-sw / 3, 0, 0, 0.85), '#2f5f9e', 1.2); tableLamp(sb.at(sw / 3, 0, 0, 0.85));
  if (W >= 12) { const cb = C.at(0.42, D / 2 + 0.6, H); cb.box(VC.satin, tops[o.n % 5], 1.6, 2.0, 0.45, 0, 0, 0); cb.box(M.glassClear, null, 1.4, 1.1, 0.02, 0, 0.8, 0.235); for (let i = 0; i < 6; i++) cb.cyl(VC.gloss, '#f4f1ea', 0.1, 0.1, 0.02, -0.5 + i * 0.2, 1.1, 0.05, 14, { rx: H }); }
  for (const [u, v] of [[0.8, 0.9], [W - 0.8, 0.9], [W - 0.8, D - 0.8]]) plant(C.at(u, v), 1.1);
};

ROOM.cozinha = (C, W, D, o) => {
  const cab = ['#f2eee8', '#2f3a45', '#7a8a6a', '#e9dcc5', '#3a3330'][o.n % 5];
  const run = C.at(W / 2 + 0.45, D - 0.43, PI), rw = W - 2.0;
  counter(run, rw, { body: cab, top: '#e6e1d8' });
  sink(run.at(-rw / 4, 0)); cooktop(run.at(rw / 4, 0));
  fridge(C.at(0.6, D - 0.5, PI));
  if (D >= 11) { const sr = C.at(W - 0.43, D - 2.6, -H); counter(sr, 2.6, { body: cab, top: '#e6e1d8' }); sr.box(VC.metal, '#2b2b2b', 0.6, 0.5, 0.05, 0.4, 0.2, 0.31); }
  if (W >= 8) {
    const il = C.at(W / 2 - 0.3, D - 3.6), iw = Math.min(W - 4.2, 3.2);
    counter(il, iw, { d: 1.0, body: cab, top: '#f4f1ea' });
    for (let i = 0; i < Math.floor(iw / 0.7); i++) stool(il.at(-iw / 2 + 0.4 + i * 0.7, -0.78), { h: 0.72, seat: '#8a6a44' });
    vase(il.at(0.4, 0, 0, 0.92), '#d35400', 0.9);
  }
  if (D >= 12) { const t = C.at(W / 2, 3.2); roundTable(t, 0.55, { top: '#efe9df' }); chairs4(t, { seat: '#d8cfc0', frame: '#4a3426' }, 0.8); }
  plant(C.at(W - 0.7, 0.9), 0.9);
};

ROOM.banheiro = (C, W, D, o) => {
  const vt = C.at(0.38, 3.2, H);
  counter(vt, 2.4, { d: 0.55, h: 0.88, body: '#5b3b26', top: '#f1eee9' });
  for (const x of [-0.6, 0.6]) { vt.box(VC.gloss, '#ffffff', 0.5, 0.13, 0.38, x, 0.88, 0.02); vt.cyl(VC.metal, '#d9dde1', 0.015, 0.015, 0.28, x, 0.88, -0.2, 8); }
  vt.box(VC.gloss, '#d7e3e8', 2.3, 0.55, 0.03, 0, 1.0, -0.26);
  const stalls = D >= 15 ? 2 : 1;
  for (let i = 0; i < stalls; i++) {
    const v = 2.6 + i * 1.7, t = C.at(W - 0.5, v, -H);
    t.box(VC.gloss, '#ffffff', 0.38, 0.4, 0.55, 0, 0, 0.05); t.box(VC.gloss, '#ffffff', 0.42, 0.38, 0.2, 0, 0.4, -0.2); t.cyl(VC.gloss, '#ffffff', 0.2, 0.2, 0.05, 0, 0.4, 0.12, 16);
    for (const s of [-1, 1]) C.box(VC.satin, '#cfd8dc', 1.5, 1.9, 0.04, W - 0.85, 0.1, v + s * 0.85);
  }
  const sh = C.at(1.4, D - 1.3);
  sh.box(VC.gloss, '#f4f4f4', 2.5, 0.06, 2.0, 0, 0, 0);
  sh.box(M.glassClear, null, 2.5, 2.0, 0.02, 0, 0.06, -1.0); sh.box(M.glassClear, null, 0.02, 2.0, 1.2, 1.25, 0.06, -0.4);
  sh.cyl(VC.metal, '#c0c4c8', 0.015, 0.015, 2.0, -1.1, 0.06, 0.85, 6); sh.cyl(VC.metal, '#c0c4c8', 0.13, 0.13, 0.02, -1.0, 2.05, 0.75, 16);
  if (D >= 12) { const bt = C.at(W - 1.2, D - 1.3); bt.box(VC.gloss, '#ffffff', 1.0, 0.55, 1.8, 0, 0, 0); bt.box(VC.gloss, '#a7d8e8', 0.84, 0.02, 1.64, 0, 0.45, 0); bt.cyl(VC.metal, '#c0c4c8', 0.02, 0.02, 0.5, 0, 0.55, -0.85, 6); }
  plant(C.at(W - 0.6, 0.8), 0.8);
  const tw = C.at(1.0, D / 2 + 0.8, H); tw.box(VC.metal, '#b8bcc2', 0.9, 0.04, 0.04, 0, 1.2, 0); tw.box(VC.matte, '#9fc5d9', 0.4, 0.55, 0.05, -0.2, 0.68, 0.03); tw.box(VC.matte, '#f4f1ea', 0.4, 0.55, 0.05, 0.22, 0.68, 0.03);
};

ROOM.academia = (C, W, D, o) => {
  for (let i = 0; i < 6; i++) treadmill(C.at(1.6 + i * 1.25, D - 2.2));
  for (let i = 0; i < 4; i++) bike(C.at(10.2 + i * 1.0, D - 2.0));
  dumbbellRack(C.at(W - 0.55, 7.5, -H), 3.4);
  benchPress(C.at(W - 3.6, 4.2, H)); benchPress(C.at(W - 3.6, 10.6, H));
  const sq = C.at(W - 6.4, 7.4);
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) sq.box(VC.metal, '#2b2b2b', 0.08, 2.3, 0.08, x, 0, z);
  sq.box(VC.metal, '#2b2b2b', 1.3, 0.06, 1.3, 0, 2.3, 0);
  sq.cyl(VC.metal, '#b8bcc2', 0.015, 0.015, 2.0, 0, 1.4, -0.2, 6, { rz: H });
  for (const sx of [-1, 1]) sq.cyl(VC.satin, '#c0392b', 0.22, 0.22, 0.05, sx * 0.82, 1.4, -0.2, 18, { rz: H });
  const MC = ['#7e57c2', '#26a69a', '#ef5350', '#ffa726', '#42a5f5', '#66bb6a'];
  for (let i = 0; i < 6; i++) C.box(VC.matte, MC[i], 0.62, 0.012, 1.8, 1.4 + i * 1.0, 0, 6.4);
  for (let i = 0; i < 4; i++) C.sph(VC.gloss, MC[i + 1], 0.32, 1.4 + i * 1.6, 0.32, 3.2);
  C.box(VC.gloss, '#d7e3e8', 0.04, 1.4, D - 4, 0.14, 0.15, D / 2 + 0.6);
  const wc = C.at(W - 0.5, D - 0.6, PI); wc.box(VC.satin, '#f4f4f4', 0.35, 1.0, 0.35, 0, 0, 0); wc.cyl(VC.gloss, '#7fbfe8', 0.14, 0.14, 0.42, 0, 1.0, 0, 12);
  plant(C.at(W / 2 + 2.2, 0.8), 1.0);
};

ROOM.beleza = (C, W, D, o) => {
  const PINK = '#e7a6b8';
  for (let i = 0; i < 3; i++) {
    const v = 3.4 + i * 3.0, st = C.at(0.45, v, H);
    st.box(VC.satin, '#f4f1ec', 1.5, 0.85, 0.5, 0, 0, 0);
    st.box(VC.gloss, '#d7e3e8', 1.0, 1.1, 0.04, 0, 0.85, -0.2);
    st.box(M.gold, null, 1.08, 1.18, 0.02, 0, 0.81, -0.23);
    for (let j = 0; j < 4; j++) st.cyl(VC.gloss, ['#e91e63', '#9c27b0', '#ffffff', '#ffc107'][j], 0.03, 0.03, 0.16, -0.6 + j * 0.12, 0.85, 0.12, 8);
    salonChair(C.at(1.7, v, -H), i % 2 ? '#1a1a1a' : PINK);
  }
  for (let i = 0; i < 3; i++) {
    const t = C.at(W - 4.8 + i * 1.6, D - 0.6, PI);
    t.box(VC.satin, '#1a1a1a', 0.75, 0.85, 0.55, 0, 0, 0); t.box(VC.gloss, '#2b2b2b', 0.6, 0.14, 0.42, 0, 0.85, 0.02);
    const ch = t.at(0, 1.05, PI); ch.box(VC.satin, PINK, 0.6, 0.45, 1.3, 0, 0, 0.1); ch.boxC(VC.satin, PINK, 0.6, 0.6, 0.12, 0, 0.7, -0.5, 0.45);
  }
  const mt = C.at(W - 3.0, 4.2);
  table(mt, 1.1, 0.55, { top: '#f4f1ec', leg: '#d9b56a' });
  for (let j = 0; j < 6; j++) mt.cyl(VC.gloss, ['#e91e63', '#f44336', '#9c27b0', '#ff80ab', '#ffffff', '#c62828'][j], 0.018, 0.018, 0.08, -0.3 + j * 0.12, 0.75, 0.12, 6);
  chair(mt.at(0, -0.6), { seat: PINK, frame: '#d9b56a' }); chair(mt.at(0, 0.6, PI), { seat: '#f4f1ec', frame: '#d9b56a' });
  sofa(C.at(W - 3.2, 1.0), 2.2, { col: PINK, pil: '#ffffff' });
  shelfUnit(C.at(W - 0.4, 8.2, -H), 2.4, o.R, { items: ['#e91e63', '#ffffff', '#9c27b0', '#ffc107', '#ff80ab'], frame: '#d9b56a', h: 1.6 });
  plant(C.at(W - 0.8, D - 2.4), 1.1);
};

ROOM.biblioteca = (C, W, D, o) => {
  for (let v = 1.3; v + 1.8 < D - 0.3; v += 1.9) { bookshelf(C.at(0.3, v + 0.9, H), 1.8, 2.2); bookshelf(C.at(W - 0.3, v + 0.9, -H), 1.8, 2.2); }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) bookshelf(C.at(3.2 + i * 2.5, D / 2 + s * 2.6, H), 3.6, 2.1, { both: true });
  const tx = W - 6.5;
  rug(C.at(tx, D / 2 + 0.5), 5.2, D - 3.2, '#7a2e2a', '#8e3a34');
  for (const v of [4.2, 8.2, 12.0]) {
    if (v > D - 2) continue;
    const t = C.at(tx, v);
    table(t, 2.4, 1.1, { top: '#4a2f1e', leg: '#3b2416' });
    chairsAlong(t, 2.4, 1.1, 2, { seat: '#7a2e2a', frame: '#3b2416' }, false);
    for (const x of [-0.6, 0.6]) tableLamp(t.at(x, 0, 0, 0.75));
  }
  armchair(C.at(W - 2.6, D - 1.4, PI + 0.3), { col: '#3f5f4a' }); floorLamp(C.at(W - 1.6, D - 0.7));
  const gl = C.at(W - 3.0, 1.4); gl.cyl(VC.satin, '#4a2f1e', 0.22, 0.26, 0.04, 0, 0, 0, 12); gl.cyl(VC.satin, '#4a2f1e', 0.025, 0.025, 0.72, 0, 0.04, 0, 8);
  gl.sph(VC.gloss, '#3a6ea5', 0.28, 0, 1.04, 0); gl.sph(VC.matte, '#6b8f4a', 0.22, 0.1, 1.08, 0.12, { sy: 0.6 });
  const ld = C.at(0.8, D / 2, H); ld.boxC(VC.satin, '#8a6040', 0.05, 2.3, 0.05, -0.25, 1.1, 0.2, 0.22); ld.boxC(VC.satin, '#8a6040', 0.05, 2.3, 0.05, 0.25, 1.1, 0.2, 0.22);
  for (let i = 0; i < 6; i++) ld.box(VC.satin, '#8a6040', 0.5, 0.03, 0.04, 0, 0.2 + i * 0.36, 0.43 - i * 0.08);
};

ROOM.descanso = (C, W, D, o) => {
  const HC = [['#d9472b', '#f2b134', '#2a8c6b', '#2b6fb3'], ['#7e57c2', '#26a69a', '#ffca28', '#ef5350']][o.n % 2];
  hammock(C.at(3.2, D - 2.0), HC); hammock(C.at(7.6, D - 2.0), [...HC].reverse());
  for (let i = 0; i < 3; i++) { const m = C.at(W - 1.2 - i * 1.3, D - 1.6); m.box(VC.satin, '#2b2b2b', 0.75, 0.42, 1.3, 0, 0, 0); m.boxC(VC.satin, '#3a3a3a', 0.7, 0.9, 0.3, 0, 0.82, -0.5, -0.45); for (const sx of [-1, 1]) m.box(VC.satin, '#2b2b2b', 0.1, 0.3, 0.8, sx * 0.36, 0.42, -0.1); }
  const lc = C.at(W / 2, 5.0);
  rug(lc, 6.0, 4.6, '#efe6d6', '#f6efe2');
  sofa(lc.at(0, -1.4), 3.4, { col: '#b8c4b0', pil: '#e0a96d' });
  beanbag(lc.at(-1.8, 1.0), '#e0a96d'); beanbag(lc.at(0, 1.4), '#8fb3c9'); beanbag(lc.at(1.8, 1.0), '#c9a0dc');
  coffeeTable(lc, 1.2, 0.6, { top: '#d8c9b0' });
  aquarium(C.at(0.6, 6.0, H));
  for (const [u, v] of [[0.8, 0.9], [W - 0.8, 0.9], [W - 0.8, 6.4], [0.8, 10.6]]) plant(C.at(u, v), 1.2);
};

ROOM.quarto = (C, W, D, o) => {
  const pal = [['#6f8fb0', '#d8cdbb'], ['#8fae7a', '#d9cfbd'], ['#b08fbf', '#ded3dc'], ['#d9a07a', '#e2d6c4'], ['#7a8a9a', '#d6d0c6'], ['#c56f6f', '#ddd3c6'], ['#5f9ea0', '#d5dde0'], ['#e0b84f', '#dcd2bf']];
  const [cover, rc] = pal[o.n % pal.length];
  const big = W >= 12, bw = big ? 1.9 : 1.6, bl = 2.1, bv = D / 2 + 0.8;
  const bc = C.at(0.22 + bl / 2 + 0.06, bv, H);
  rug(bc.at(0, 0.5), bw + 1.6, 2.6, rc, tone(rc, 1.05));
  bed(bc, { w: bw, l: bl, cover });
  for (const s of [-1, 1]) nightstand(C.at(0.45, bv + s * (bw / 2 + 0.42), H));
  wardrobe(C.at(1.55, 0.45), Math.min(2.6, W / 2 - 1.3));
  const dk = C.at(W - 1.3, D - 0.55, PI);
  dk.box(VC.satin, '#f2eee8', 1.3, 0.04, 0.6, 0, 0.72, 0); legs(dk, 1.3, 0.6, 0.72, '#8a6040', 0.04, 0.04);
  tableLamp(dk.at(-0.45, 0.1, 0, 0.76));
  chair(C.at(W - 1.3, D - 1.25), { seat: cover, frame: '#8a6040' });
  const dr = C.at(W - 0.35, bv, -H);
  dr.box(VC.satin, '#8a6040', 1.6, 0.78, 0.45, 0, 0, 0); tvSet(dr.at(0, -0.02, 0, 0.78), big ? 1.5 : 1.2);
  armchair(C.at(W - 1.0, 1.4, -H - 0.5), { col: tone(cover, 0.85) }); floorLamp(C.at(W - 0.45, 0.55));
  if (big) plant(C.at(2.8, D - 0.6), 1.0);
};

ROOM.suite = (C, W, D, o) => {
  const [cover, head, accent] = [['#22314f', '#c9b48a', '#d9b56a'], ['#7a8f6a', '#e2d6c0', '#c27a4a']][o.n % 2];
  const split = 10.2;
  cwall(C, split, 0, split, D, [[2.4, 1.2]]);
  const bv = D / 2 + 0.5, bc = C.at(0.22 + 1.1 + 0.06, bv, H);
  rug(bc.at(0, 0.7), 3.9, 3.2, '#d9cfbf', '#e4dccd');
  bed(bc, { w: 2.0, l: 2.2, cover, head, frame: '#3b2a20' });
  bc.box(VC.matte, accent, 1.8, 0.45, 0.45, 0, 0, 1.6);
  for (const s of [-1, 1]) nightstand(C.at(0.45, bv + s * 1.45, H), '#3b2a20');
  const tv = C.at(split - 0.4, bv, -H); tv.box(VC.satin, '#3b2a20', 2.2, 0.5, 0.42, 0, 0, 0); tvSet(tv.at(0, -0.02, 0, 0.5), 1.8);
  sofa(C.at(6.2, D - 1.0, PI), 2.4, { col: head, pil: accent }); coffeeTable(C.at(6.2, D - 2.3), 1.1, 0.55);
  wardrobe(C.at(2.6, 0.45), 4.4, { col: '#e8e0d2' });
  plant(C.at(8.8, 0.9), 1.0);
  // banheiro da suíte
  const tb = C.at(split + 2.8, D - 1.5, H);
  tb.cyl(VC.gloss, '#ffffff', 0.85, 0.8, 0.58, 0, 0, 0, 24); tb.cyl(VC.gloss, '#a7d8e8', 0.75, 0.75, 0.02, 0, 0.5, 0, 24);
  tb.cyl(VC.metal, '#c0c4c8', 0.02, 0.02, 0.95, 1.0, 0, 0, 6);
  const vt = C.at(W - 0.4, 5.2, -H);
  counter(vt, 2.6, { d: 0.55, h: 0.88, body: '#3b2a20', top: '#f1eee9' });
  for (const x of [-0.65, 0.65]) vt.box(VC.gloss, '#ffffff', 0.5, 0.13, 0.38, x, 0.88, 0.02);
  vt.box(VC.gloss, '#d7e3e8', 2.4, 0.6, 0.03, 0, 1.0, -0.26);
  const sh = C.at(split + 1.4, 5.6);
  sh.box(VC.gloss, '#f4f4f4', 2.0, 0.06, 2.0, 0, 0, 0); sh.box(M.glassClear, null, 2.0, 2.0, 0.02, 0, 0.06, 1.0); sh.box(M.glassClear, null, 0.02, 2.0, 2.0, 1.0, 0.06, 0);
  sh.cyl(VC.metal, '#c0c4c8', 0.13, 0.13, 0.02, -0.5, 2.05, -0.5, 16);
  const wc = C.at(W - 0.5, 2.0, -H); wc.box(VC.gloss, '#ffffff', 0.38, 0.4, 0.55, 0, 0, 0.05); wc.box(VC.gloss, '#ffffff', 0.42, 0.38, 0.2, 0, 0.4, -0.2);
  const cl = C.at(split + 2.6, 0.5);
  cl.box(VC.metal, '#9a9ea4', 3.6, 0.03, 0.03, 0, 1.6, 0);
  for (const sx of [-1, 1]) cl.box(VC.metal, '#9a9ea4', 0.03, 1.6, 0.03, sx * 1.8, 0, 0);
  const CL = ['#22314f', '#f4f1ea', '#c27a4a', '#7a8f6a', '#2b2b2b', '#d9b56a', '#8a3b3b'];
  for (let i = 0; i < 14; i++) cl.box(VC.matte, CL[i % 7], 0.06, 0.9 - (i % 3) * 0.15, 0.4, -1.6 + i * 0.24, 0.62 + (i % 3) * 0.15, 0.05);
};

// ---------- montagem de um nível ----------
const FLOOR = {
  praca: 'travertine', mcdonalds: 'retro', jogos2: 'arcade', core: 'travertine', cozinhaind: 'tileGrey', deposito: 'concrete',
  bomboniere: 'cine', cinema: 'cine', doceria: 'rosa', cafeteria: 'wood', museu: 'concrete', jogos1: 'arcade',
  estar: 'wood', antiguidades: 'woodDark', hall: 'marble', escritorio: 'wood', jantar: 'marble', cozinha: 'tile', banheiro: 'tile',
  academia: 'rubberGym', beleza: 'marble', biblioteca: 'woodDark', descanso: 'wood', quarto: 'wood', suite: 'wood',
};
const DOOR = { praca: -1, mcdonalds: 3, jogos2: 3.2, jogos1: 3.2, museu: 3.2, cafeteria: 2.6, bomboniere: 3, doceria: 2.2, core: 5, hall: 5, cinema: 0 };
// índice global de cada cômodo dentro do seu tipo (paleta estável)
const GIDX = new Map();
{ const cnt = {}; for (const lv of LEVELS) for (const r of roomsOf(lv)) { cnt[r.tipo] = (cnt[r.tipo] ?? -1) + 1; GIDX.set(lv.id + ':' + r.nome, cnt[r.tipo]); } }

function buildLevel(lv) {
  const g = new THREE.Group(); g.name = 'andar-' + lv.id;
  const b = new Builder();
  const rooms = roomsOf(lv), under = lv.y < 0, [c0, c1] = lv.corr;
  const R = mulberry32(lv.id.charCodeAt(0) * 131 + lv.id.charCodeAt(1));
  const fmat = (k) => MAT[k] ?? M[k];
  // laje e pisos
  const sl = boxGeo(lv.x1 - lv.x0 + WT, 0.4, lv.z1 - lv.z0 + WT); sl.translate((lv.x0 + lv.x1) / 2, -0.2, (lv.z0 + lv.z1) / 2);
  b.add(VC.matte, paint(sl, '#cbc5bb'));
  b.span(under ? M.travertine : M.marble, lv.x0, 0, c0, lv.x1, FIN, c1);
  for (const r of rooms) b.span(fmat(FLOOR[r.tipo] ?? 'wood'), r.x0, 0, r.z0, r.x1, FIN, r.z1);
  // paredes do corredor, com portas no meio de cada cômodo
  for (const [faixa, zc] of [['norte', c0], ['sul', c1]]) {
    const gaps = [];
    for (const r of rooms.filter(q => q.faixa === faixa)) {
      const w = r.x1 - r.x0, dw = DOOR[r.tipo] === -1 ? w - 3 : DOOR[r.tipo] ?? 1.3;
      if (dw > 0) gaps.push([(r.x0 + r.x1) / 2, Math.min(dw, w - 1.2)]);
    }
    wallLine(b, 'x', zc, lv.x0, lv.x1, gaps);
  }
  // divisórias entre cômodos (cinema: entrada pela bomboniere, saída pela doceria)
  for (const faixa of ['norte', 'sul']) {
    const list = rooms.filter(q => q.faixa === faixa);
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i], n = list[i + 1];
      const link = (a.tipo === 'bomboniere' && n.tipo === 'cinema') || (a.tipo === 'cinema' && n.tipo === 'doceria');
      wallLine(b, 'z', a.x1, a.z0, a.z1, link ? [[faixa === 'sul' ? a.z1 - 3 : a.z0 + 3, 1.8]] : []);
    }
  }
  // perímetro: concreto nos subsolos, vidro do chão ao teto nos andares
  const kind = under ? 'solid' : 'glass', hall = rooms.find(r => r.tipo === 'hall');
  wallLine(b, 'x', lv.z1, lv.x0 - WT / 2, lv.x1 + WT / 2, hall ? [[(hall.x0 + hall.x1) / 2, 3]] : [], kind);
  wallLine(b, 'x', lv.z0, lv.x0 - WT / 2, lv.x1 + WT / 2, [], kind);
  wallLine(b, 'z', lv.x0, lv.z0, lv.z1, [], kind);
  wallLine(b, 'z', lv.x1, lv.z0, lv.z1, [], kind);
  // móveis
  const count = {};
  for (const r of rooms) {
    const W = r.x1 - r.x0, D = r.z1 - r.z0, sul = r.faixa === 'sul';
    const C = new Ctx(b, sul ? r.x0 : r.x1, FIN, sul ? r.z0 : r.z1, sul ? 0 : PI);
    count[r.tipo] = (count[r.tipo] ?? -1) + 1;
    ROOM[r.tipo]?.(C, W, D, { r, lv, g, R, k: count[r.tipo], n: GIDX.get(lv.id + ':' + r.nome) ?? 0 });
  }
  // plantas no corredor, junto às divisórias do lado sul
  for (const r of rooms) if (r.faixa === 'sul' && r.x1 < lv.x1 - 0.5) plant(new Ctx(b, r.x1, FIN, c1 - 0.5), 0.8);
  b.build(g);
  g.traverse(m => { if (m.isMesh && m.material === M.glassClear) m.castShadow = false; });
  return { g, rooms };
}

const smooth01 = (n) => n * n * (3 - 2 * n);

// ---------- modo Andares ----------
export function setupInteriores(scene) {
  const root = new THREE.Group(); root.name = 'mansao-interiores'; root.visible = false; scene.add(root);
  const built = new Map();
  const get = (lv) => { let L = built.get(lv.id); if (!L) { L = buildLevel(lv); built.set(lv.id, L); root.add(L.g); } return L; };
  // luz das salas à noite: um refletor alto sobre o andar mostrado (criado já no início para não recompilar materiais)
  const spot = new THREE.SpotLight(0xffe2bf, 0, 0, 0.62, 0.5, 0);
  spot.castShadow = false; scene.add(spot, spot.target);
  let spotOn = false;
  const spotI = () => { spot.intensity = spotOn ? 1.5 * smooth01(world.night) : 0; };
  world.hourFns.push(spotI);
  const aim = (x, y, z, h, ang) => { spot.position.set(x, y + h, z); spot.target.position.set(x, y, z); spot.target.updateMatrixWorld(); spot.angle = ang; spotOn = true; spotI(); };
  world.showInteriors = (id) => {
    if (!id) { root.visible = false; spotOn = false; spotI(); if (world.mansionExterior) world.mansionExterior.visible = true; return null; }
    mats();
    root.visible = true; if (world.mansionExterior) world.mansionExterior.visible = false;
    const asp = innerWidth / Math.max(1, innerHeight), fit = Math.max(1, Math.pow(1.45 / asp, 0.85));
    const lv = LEVELS.find(l => l.id === id);
    if (!lv) {
      const levels = [];
      LEVELS.forEach((l, i) => {
        const L = get(l), y = P + 0.4 + i * SY;
        L.g.visible = true; L.g.position.set(0, y, -i * SZ);
        levels.push({ nome: l.nome, tema: l.tema, x: l.x0 + 1.5, y: y + 2.6, z: l.z1 - i * SZ });
      });
      const t = [-5, P + 19, -16], d = 104 * fit, dir = [0.42, 0.40, 0.81];
      aim(0, P + 0.4 + SY * 2.5, -SZ * 2.5, 90, 0.62);
      const pts = [];
      LEVELS.forEach((l, i) => {
        const y = P + 0.4 + i * SY, dz = -i * SZ;
        for (const x of [l.x0, l.x1]) for (const z of [l.z0, l.z1]) pts.push([x, y, z + dz], [x, y + WALL_H, z + dz]);
        pts.push([l.x0 - 16, y + 2.6, l.z1 + dz]);   // espaço do rótulo do nível
      });
      return { rooms: [], levels, pts, dir, view: { pos: t.map((v, j) => v + dir[j] * d), target: t } };
    }
    const L = get(lv);
    for (const [k, o] of built) o.g.visible = k === id;
    const y0 = P + 0.4;
    L.g.position.set(0, y0, 0);
    const rooms = L.rooms.map(r => ({ nome: r.nome, tipo: r.tipo, cx: (r.x0 + r.x1) / 2, cy: y0 + 2.4, cz: (r.z0 + r.z1) / 2 }));
    const w = lv.x1 - lv.x0, dp = lv.z1 - lv.z0;
    const t = [(lv.x0 + lv.x1) / 2, y0, (lv.z0 + lv.z1) / 2 + 2];
    // em pé (retrato) a câmera vem mais do leste, para o comprimento do andar ocupar a altura da tela
    const d = (0.64 * w + 0.55 * dp) * fit + 6, dir = asp < 0.9 ? [0.58, 0.80, 0.22] : [0.30, 0.78, 0.55];
    aim((lv.x0 + lv.x1) / 2, y0, (lv.z0 + lv.z1) / 2, 70, Math.atan(Math.hypot(w, dp) / 2 / 70) + 0.06);
    const pts = [];
    for (const x of [lv.x0, lv.x1]) for (const z of [lv.z0, lv.z1]) pts.push([x, y0, z], [x, y0 + WALL_H, z]);
    return { rooms, pts, dir, view: { pos: t.map((v, j) => v + dir[j] * d), target: t } };
  };
}
