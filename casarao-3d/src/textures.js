// Texturas geradas no próprio navegador (nada é baixado): grama, asfalto, pedra, madeira,
// água, folhas, quadras, telas e letreiros. Cada uma é uma etapa da barra de carregamento.
import * as THREE from 'three';
import { makeNoise, fbm, mulberry32, smooth, clamp } from './util.js';

export const T = {};
let ANISO = 4;
export function setAniso(a) { ANISO = a; }

const rnd = mulberry32(90210);
const N1 = makeNoise(11), N2 = makeNoise(23), N3 = makeNoise(37);

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
export function toTex(c, { srgb = true, rep = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO;
  return t;
}
function pix(w, h, fn) {
  const [c, x] = canvas(w, h);
  const img = x.createImageData(w, h), d = img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4; d[k + 3] = 255; fn(i / w, j / h, d, k, i, j); }
  x.putImageData(img, 0, 0);
  return c;
}
// Mapa normal a partir de um campo de altura (Float32Array w*h, repete nas bordas).
function normalCanvas(H, w, h, strength = 2) {
  return pix(w, h, (u, v, d, k, i, j) => {
    const l = H[j * w + ((i - 1 + w) % w)], r = H[j * w + ((i + 1) % w)];
    const t = H[((j - 1 + h) % h) * w + i], b = H[((j + 1) % h) * w + i];
    let nx = (l - r) * strength, ny = (b - t) * strength, nz = 1;
    const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
    d[k] = (nx * 0.5 + 0.5) * 255; d[k + 1] = (ny * 0.5 + 0.5) * 255; d[k + 2] = (nz * 0.5 + 0.5) * 255;
  });
}

// ---------- pisos e superfícies ----------
const gen = {
  grass() {
    T.grass = toTex(pix(512, 512, (u, v, d, k) => {
      const a = fbm(N1, u, v, 5, 4), b = fbm(N2, u, v, 3, 32), r = rnd();
      const g0 = clamp(0.5 + a * 0.9 + b * 0.35, 0, 1);
      let R = 64 + 52 * g0, G = 90 + 52 * g0, B = 40 + 26 * g0;
      const dry = smooth(0.22, 0.6, a); R += dry * 20; G += dry * 6; B -= dry * 4;
      if (r < 0.08) { R += 20; G += 26; B += 8; } else if (r > 0.94) { R -= 16; G -= 22; B -= 10; }
      d[k] = R; d[k + 1] = G; d[k + 2] = B;
    }));
  },
  asphalt() {
    T.asphalt = toTex(pix(512, 512, (u, v, d, k) => {
      const a = fbm(N2, u, v, 4, 8), r = rnd();
      let L = 66 + a * 16;
      if (r < 0.05) L += 26 + rnd() * 34; else if (r > 0.975) L -= 18;
      d[k] = L; d[k + 1] = L + 1; d[k + 2] = L + 3;
    }));
  },
  pavers() {
    const col = Array.from({ length: 16 }, () => 206 + (rnd() - 0.5) * 22);
    T.pavers = toTex(pix(512, 512, (u, v, d, k) => {
      const sx = Math.floor(u * 4), sy = Math.floor(v * 4), fu = u * 4 - sx, fv = v * 4 - sy;
      const joint = fu < 0.012 || fv < 0.012 || fu > 0.988 || fv > 0.988;
      let L = col[sy * 4 + sx] + fbm(N1, u, v, 4, 16) * 12 + (rnd() - 0.5) * 8;
      if (joint) L = 150;
      d[k] = L; d[k + 1] = L - 6; d[k + 2] = L - 17;
    }));
  },
  travertine() {
    const col = Array.from({ length: 8 }, () => (rnd() - 0.5) * 14);
    T.travertine = toTex(pix(512, 512, (u, v, d, k) => {
      const sx = Math.floor(u * 2), sy = Math.floor(v * 4), fu = u * 2 - sx, fv = v * 4 - sy;
      const joint = fu < 0.006 || fv < 0.012;
      const vein = fbm(N3, u, v, 4, 2, 24);
      let L = 228 + col[sy * 2 + sx] + vein * 26 + (rnd() - 0.5) * 6;
      if (rnd() < 0.004) L -= 40;
      if (joint) L = 196;
      d[k] = L; d[k + 1] = L - 9; d[k + 2] = L - 26;
    }));
  },
  wood() {
    const tone = Array.from({ length: 8 }, () => rnd());
    T.wood = toTex(pix(512, 512, (u, v, d, k) => {
      const p = Math.floor(u * 8), fu = u * 8 - p;
      const grain = Math.sin((fu * 5 + fbm(N2, u, v, 3, 8, 2) * 2.2 + p * 1.7) * Math.PI * 2);
      let R = 146 + tone[p] * 46 + grain * 9 + fbm(N1, u, v, 3, 16, 4) * 14;
      if (fu < 0.035 || fu > 0.985) R = 52;
      d[k] = R; d[k + 1] = R * 0.66; d[k + 2] = R * 0.43;
    }));
  },
  stucco() {
    T.stucco = toTex(pix(256, 256, (u, v, d, k) => {
      const L = 236 + fbm(N3, u, v, 4, 8) * 7 + (rnd() - 0.5) * 4;
      d[k] = L; d[k + 1] = L - 1; d[k + 2] = L - 4;
    }));
  },
  stone() {
    // pedra empilhada (filete): cor + mapa normal com relevo nas juntas
    const W = 512, H = new Float32Array(W * W), C = new Uint8ClampedArray(W * W * 3);
    const tones = [[196, 182, 160], [176, 170, 160], [184, 164, 136], [208, 196, 176], [160, 150, 138]];
    let y = 0;
    while (y < W) {
      let rh = 18 + Math.floor(rnd() * 22); if (W - y < 24) rh = W - y;
      let x = Math.floor(rnd() * 80);
      const xs = [];
      while (xs.length === 0 || x < xs[0] + W) { const len = 50 + Math.floor(rnd() * 140); xs.push(x); x += len; }
      xs.push(xs[0] + W);
      for (let s = 0; s < xs.length - 1; s++) {
        const x0 = xs[s], x1 = xs[s + 1], t = tones[Math.floor(rnd() * tones.length)], sh = 0.85 + rnd() * 0.25;
        for (let py = y; py < y + rh; py++) for (let px = x0; px < x1; px++) {
          const i = ((px % W) + W) % W, e = Math.min(px - x0, x1 - px, py - y, y + rh - py);
          const n = fbm(N1, i / W, py / W, 3, 16) * 0.5;
          const h = e < 2 ? 0 : Math.min(1, (e - 2) / 5) * (0.8 + n * 0.4);
          H[py * W + i] = h;
          const k = (py * W + i) * 3, f = e < 2 ? 0.45 : sh * (0.9 + n * 0.25);
          C[k] = t[0] * f; C[k + 1] = t[1] * f; C[k + 2] = t[2] * f;
        }
      }
      y += rh;
    }
    T.stone = toTex(pix(W, W, (u, v, d, k, i, j) => { const q = (j * W + i) * 3; d[k] = C[q]; d[k + 1] = C[q + 1]; d[k + 2] = C[q + 2]; }));
    T.stoneN = toTex(normalCanvas(H, W, W, 2.5), { srgb: false });
  },
  gravel() {
    T.gravel = toTex(pix(256, 256, (u, v, d, k) => {
      const r = rnd(); let L = 156 + fbm(N2, u, v, 3, 16) * 20 + (r - 0.5) * 50;
      d[k] = L; d[k + 1] = L - 2; d[k + 2] = L - 6;
    }));
  },
  marble() {
    T.marble = toTex(pix(512, 512, (u, v, d, k) => {
      const t = Math.abs(Math.sin((u * 2 + v + fbm(N3, u, v, 5, 3) * 2.6) * Math.PI * 2));
      const vein = Math.pow(1 - t, 10);
      const L = 236 - vein * 70 + fbm(N1, u, v, 3, 8) * 6;
      d[k] = L; d[k + 1] = L - 1; d[k + 2] = L + 1;
    }));
  },
  sand() {
    T.sand = toTex(pix(256, 256, (u, v, d, k) => {
      const r = rnd(), L = fbm(N2, u, v, 4, 8) * 14 + (r - 0.5) * 26;
      d[k] = 224 + L; d[k + 1] = 204 + L; d[k + 2] = 160 + L;
    }));
  },
  dirt() {
    T.dirt = toTex(pix(256, 256, (u, v, d, k) => {
      const r = rnd(), n = fbm(N3, u, v, 4, 8);
      let R = 128 + n * 26, G = 100 + n * 20, B = 72 + n * 16;
      if (r < 0.03) { R += 40; G += 36; B += 30; }
      d[k] = R; d[k + 1] = G; d[k + 2] = B;
    }));
  },
  soil() {
    T.soil = toTex(pix(512, 512, (u, v, d, k) => {
      const row = 0.5 + 0.5 * Math.cos(v * Math.PI * 2 * 16);
      const n = fbm(N1, u, v, 4, 16) * 0.5 + 0.5, r = rnd();
      const L = 0.62 + row * 0.3 + (n - 0.5) * 0.25 + (r < 0.04 ? 0.15 : 0);
      d[k] = 128 * L; d[k + 1] = 90 * L; d[k + 2] = 60 * L;
    }));
  },
  rubber() {
    T.rubber = toTex(pix(256, 256, (u, v, d, k) => {
      const r = rnd(); const L = 205 + (r < 0.3 ? 30 : r > 0.8 ? -40 : 0) + fbm(N2, u, v, 2, 8) * 10;
      d[k] = L; d[k + 1] = L; d[k + 2] = L;
    }));
  },
  slate() {
    T.slate = toTex(pix(256, 256, (u, v, d, k) => {
      const row = Math.floor(v * 8), off = row % 2 ? 0.0625 : 0, col = Math.floor((u + off) * 8);
      const fu = (u + off) * 8 - col, fv = v * 8 - row;
      const tone = ((row * 7 + col * 13) % 5) * 5;
      let L = 74 + tone + fbm(N1, u, v, 3, 16) * 8;
      if (fu < 0.04 || fv > 0.93) L = 52; else if (fv > 0.85) L += 18;
      d[k] = L; d[k + 1] = L + 4; d[k + 2] = L + 12;
    }));
  },
  brick() {
    T.brick = toTex(pix(256, 256, (u, v, d, k) => {
      const row = Math.floor(v * 8), off = row % 2 ? 0.125 : 0, col = Math.floor((u + off) * 4);
      const fu = (u + off) * 4 - col, fv = v * 8 - row;
      const tone = (((row * 5 + col * 3) % 4) - 1.5) * 8;
      let R = 160 + tone + fbm(N2, u, v, 3, 16) * 14, G = 70 + tone * 0.5, B = 52;
      if (fu < 0.03 || fv < 0.08) { R = 196; G = 188; B = 176; }
      d[k] = R; d[k + 1] = G; d[k + 2] = B;
    }));
  },
  metal() {
    T.metal = toTex(pix(256, 256, (u, v, d, k) => {
      const L = 150 + Math.sin(u * Math.PI * 2 * 16) * 22 + fbm(N3, u, v, 2, 4) * 10;
      d[k] = L; d[k + 1] = L + 4; d[k + 2] = L + 8;
    }));
  },
  solar() {
    T.solar = toTex(pix(256, 256, (u, v, d, k) => {
      const fu = u * 6 - Math.floor(u * 6), fv = v * 10 - Math.floor(v * 10);
      let R = 22, G = 36, B = 70 + v * 18;
      if (fu < 0.04 || fv < 0.06) { R = 150; G = 160; B = 175; }
      else if (Math.abs(fu - 0.5) < 0.012) { R = 90; G = 100; B = 120; }
      if (u < 0.02 || u > 0.98 || v < 0.012 || v > 0.988) { R = 185; G = 190; B = 196; }
      d[k] = R; d[k + 1] = G; d[k + 2] = B;
    }));
  },
  hedge() {
    const [c, x] = canvas(256, 256);
    x.fillStyle = '#1f3d18'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const l = 30 + rnd() * 40;
      x.fillStyle = `hsl(${95 + rnd() * 25}, ${35 + rnd() * 20}%, ${l}%)`;
      x.beginPath(); x.ellipse(rnd() * 256, rnd() * 256, 2 + rnd() * 3, 1 + rnd() * 2, rnd() * 3.14, 0, 6.29); x.fill();
    }
    T.hedge = toTex(c);
  },

  ashlar() {
    // pedra de cantaria francesa: blocos de calcário claro (4 m por repetição, fiadas de 0,5 m)
    T.ashlar = toTex(pix(512, 512, (u, v, d, k) => {
      const row = Math.floor(v * 8), off = (row % 2) * 0.125, col = Math.floor((u + off) * 4);
      const fu = (u + off) * 4 - col, fv = v * 8 - row;
      const tone = (((row * 7 + col * 5) % 6) - 2.5) * 3.2;
      let L = 220 + tone + fbm(N3, u, v, 4, 16) * 9 + fbm(N1, u, v, 2, 64) * 4;
      if (fu < 0.016 || fv < 0.031) L -= 34; else if (fu < 0.03 || fv < 0.06) L -= 9;
      d[k] = L + 3; d[k + 1] = L - 1; d[k + 2] = L - 15;
    }));
  },
  roofSlate() {
    // ardósia de mansarda em escamas, fiadas desencontradas (2 m por repetição)
    T.roofSlate = toTex(pix(256, 256, (u, v, d, k) => {
      const row = Math.floor(v * 10), off = (row % 2) * 0.0625, col = Math.floor((u + off) * 8);
      const fu = (u + off) * 8 - col, fv = v * 10 - row;
      const tone = (((row * 3 + col * 7) % 5) - 2) * 4 + fbm(N2, u, v, 3, 16) * 6;
      let L = 80 + tone;
      const edge = 0.78 + 0.22 * Math.sqrt(Math.max(0, 1 - (2 * fu - 1) ** 2));
      if (fv > edge) L -= 24; else if (fv > edge - 0.08) L += 16;
      if (fu < 0.035) L -= 14;
      d[k] = L - 7; d[k + 1] = L; d[k + 2] = L + 13;
    }));
  },
  classic() {
    // caixilho branco de janela francesa (fundo transparente)
    let [c, x] = canvas(128, 256);
    x.strokeStyle = '#f3efe6'; x.lineWidth = 8; x.strokeRect(4, 4, 120, 248);
    x.lineWidth = 6; x.beginPath(); x.moveTo(64, 0); x.lineTo(64, 256); x.stroke();
    x.lineWidth = 3.5;
    for (let i = 1; i < 6; i++) { const y = i * 256 / 6; x.beginPath(); x.moveTo(0, y); x.lineTo(128, y); x.stroke(); }
    T.frenchWin = toTex(c, { rep: false });
    // balaústres (4 por repetição de 1,2 m)
    [c, x] = canvas(256, 128);
    for (let i = 0; i < 4; i++) {
      const cx = 32 + i * 64, g = x.createLinearGradient(cx - 20, 0, cx + 20, 0);
      g.addColorStop(0, '#a99f8a'); g.addColorStop(0.42, '#f3eee2'); g.addColorStop(1, '#978d79');
      x.fillStyle = g; x.beginPath();
      x.moveTo(cx - 10, 0); x.lineTo(cx + 10, 0);
      x.bezierCurveTo(cx + 6, 22, cx + 7, 30, cx + 6, 36);
      x.bezierCurveTo(cx + 27, 64, cx + 23, 96, cx + 12, 110);
      x.lineTo(cx + 15, 128); x.lineTo(cx - 15, 128); x.lineTo(cx - 12, 110);
      x.bezierCurveTo(cx - 23, 96, cx - 27, 64, cx - 6, 36);
      x.bezierCurveTo(cx - 7, 30, cx - 6, 22, cx - 10, 0);
      x.fill();
    }
    T.balustrade = toTex(c);
    // canteiro de flores
    [c, x] = canvas(256, 256);
    x.fillStyle = '#2f5a22'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) { x.fillStyle = `hsl(${95 + rnd() * 30}, 45%, ${20 + rnd() * 18}%)`; x.fillRect(rnd() * 256, rnd() * 256, 3, 3); }
    const pal = ['#e8344a', '#f06292', '#ffffff', '#f5c542', '#c2185b', '#ff8a65', '#b39ddb'];
    for (let i = 0; i < 1100; i++) { x.fillStyle = pal[(rnd() * pal.length) | 0]; x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 1.6 + rnd() * 1.9, 0, 6.29); x.fill(); }
    T.flowers = toTex(c);
    // "tempestade" roxa (faixas que sobem, para mistura aditiva)
    T.storm = toTex(pix(256, 256, (u, v, d, k) => {
      const a = fbm(N2, u, v, 4, 4, 2), b = fbm(N3, u, v, 3, 16, 3);
      const L = clamp(0.32 + a * 0.95 + b * 0.45, 0, 1);
      d[k] = 255 * L * 0.72; d[k + 1] = 255 * L * 0.3; d[k + 2] = 255 * L;
    }));
  },

  // ---------- água ----------
  water() {
    const W = 256, H = new Float32Array(W * W);
    const waves = Array.from({ length: 14 }, () => ({
      fx: Math.round((rnd() - 0.5) * 12), fy: Math.round((rnd() - 0.5) * 12), a: 0.3 + rnd(), p: rnd() * 6.28,
    })).filter(w => w.fx || w.fy);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const u = i / W, v = j / W;
      let h = fbm(N2, u, v, 4, 8) * 1.2;
      for (const w of waves) h += w.a / Math.hypot(w.fx, w.fy) * Math.sin((w.fx * u + w.fy * v) * 6.2832 + w.p);
      H[j * W + i] = h;
    }
    T.waterN = toTex(normalCanvas(H, W, W, 3.5), { srgb: false });
  },
  poolTile() {
    const pal = [[118, 204, 216], [96, 192, 210], [134, 214, 224], [108, 198, 214]];
    T.poolTile = toTex(pix(256, 256, (u, v, d, k) => {
      const cx = Math.floor(u * 16), cy = Math.floor(v * 16), fu = u * 16 - cx, fv = v * 16 - cy;
      const t = pal[(cx * 7 + cy * 13) % 4];
      const g = fu < 0.08 || fv < 0.08;
      d[k] = g ? 226 : t[0]; d[k + 1] = g ? 236 : t[1]; d[k + 2] = g ? 236 : t[2];
    }));
  },
  caustics() {
    const G = 7, pts = [];
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pts.push([(i + 0.15 + rnd() * 0.7) / G, (j + 0.15 + rnd() * 0.7) / G]);
    T.caustics = toTex(pix(256, 256, (u, v, d, k) => {
      let f1 = 9, f2 = 9;
      for (const p of pts) {
        let dx = Math.abs(u - p[0]); dx = Math.min(dx, 1 - dx);
        let dy = Math.abs(v - p[1]); dy = Math.min(dy, 1 - dy);
        const q = dx * dx + dy * dy;
        if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q;
      }
      const c = Math.pow(1 - smooth(0, 0.05, Math.sqrt(f2) - Math.sqrt(f1)), 2) * 255;
      d[k] = c; d[k + 1] = c; d[k + 2] = c;
    }));
  },

  // ---------- vegetação (com transparência) ----------
  leaves() {
    const [c, x] = canvas(512, 512);
    const leaves = [];
    for (let i = 0; i < 700; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.47 * (0.82 + 0.18 * Math.sin(a * 5 + 1.3));
      leaves.push({ x: 256 + Math.cos(a) * r * 512, y: 256 + Math.sin(a) * r * 512 * 0.92, r });
    }
    leaves.sort((p, q) => p.r - q.r);
    for (const l of leaves) {
      const L = 38 + l.r * 70 + rnd() * 18;
      x.fillStyle = `hsl(${70 + rnd() * 30}, ${12 + rnd() * 10}%, ${L}%)`;
      x.beginPath(); x.ellipse(l.x, l.y, 8 + rnd() * 9, 3.5 + rnd() * 3.5, rnd() * 6.28, 0, 6.29); x.fill();
    }
    T.leaves = toTex(c, { rep: false });
  },
  frond() {
    const [c, x] = canvas(128, 512);
    x.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const t = i / 70, y = 500 - t * 490, len = 58 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.6);
      for (const s of [-1, 1]) {
        x.strokeStyle = `hsl(${95 + rnd() * 20}, ${42 + rnd() * 15}%, ${24 + rnd() * 16}%)`;
        x.lineWidth = 2.2 + rnd();
        x.beginPath(); x.moveTo(64, y); x.quadraticCurveTo(64 + s * len * 0.5, y - 10, 64 + s * len, y + 6 + rnd() * 10); x.stroke();
      }
    }
    x.strokeStyle = '#8a9a5a'; x.lineWidth = 4; x.beginPath(); x.moveTo(64, 512); x.lineTo(64, 6); x.stroke();
    T.frond = toTex(c, { rep: false });
  },
  bark() {
    T.bark = toTex(pix(256, 256, (u, v, d, k) => {
      const L = 92 + fbm(N2, u, v, 4, 16, 2) * 40 + (rnd() - 0.5) * 10;
      d[k] = L; d[k + 1] = L * 0.86; d[k + 2] = L * 0.72;
    }));
  },
  palmTrunk() {
    T.palmTrunk = toTex(pix(128, 256, (u, v, d, k) => {
      const L = 150 + Math.sin(v * Math.PI * 2 * 12) * 20 + fbm(N1, u, v, 3, 8, 16) * 24;
      d[k] = L; d[k + 1] = L * 0.93; d[k + 2] = L * 0.84;
    }));
  },
  crops() {
    // milho, arbusto de amora, arbusto de pimenta, cenoura, folha de bananeira, cacaueiro
    const [c, x] = canvas(256, 512);
    x.lineCap = 'round';
    x.strokeStyle = '#5c8a2e'; x.lineWidth = 7; x.beginPath(); x.moveTo(128, 512); x.lineTo(128, 70); x.stroke();
    for (let i = 0; i < 11; i++) {
      const y = 470 - i * 36, s = i % 2 ? 1 : -1, len = 70 + rnd() * 50;
      x.strokeStyle = `hsl(${85 + rnd() * 15}, 50%, ${28 + rnd() * 12}%)`; x.lineWidth = 9;
      x.beginPath(); x.moveTo(128, y); x.quadraticCurveTo(128 + s * len * 0.7, y - 50, 128 + s * len, y + 10); x.stroke();
    }
    x.fillStyle = '#d8c36a'; x.beginPath(); x.ellipse(140, 250, 10, 34, 0.2, 0, 6.29); x.fill();
    x.strokeStyle = '#c9a54a'; x.lineWidth = 3;
    for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(128, 75); x.lineTo(128 + (rnd() - 0.5) * 50, 10 + rnd() * 30); x.stroke(); }
    T.corn = toTex(c, { rep: false });

    const bush = (fruit, fruitColor) => {
      const [c2, y] = canvas(256, 256);
      for (let i = 0; i < 420; i++) {
        const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 110;
        y.fillStyle = `hsl(${95 + rnd() * 25}, ${40 + rnd() * 15}%, ${18 + (r / 110) * 18 + rnd() * 8}%)`;
        y.beginPath(); y.ellipse(128 + Math.cos(a) * r, 140 + Math.sin(a) * r * 0.85, 7, 3.5, rnd() * 6.28, 0, 6.29); y.fill();
      }
      for (let i = 0; i < 60; i++) {
        const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 95;
        y.fillStyle = fruitColor[Math.floor(rnd() * fruitColor.length)];
        y.beginPath();
        if (fruit === 'pimenta') y.ellipse(128 + Math.cos(a) * r, 140 + Math.sin(a) * r * 0.85, 2.5, 7, rnd() - 0.5, 0, 6.29);
        else y.arc(128 + Math.cos(a) * r, 140 + Math.sin(a) * r * 0.85, 4, 0, 6.29);
        y.fill();
      }
      return toTex(c2, { rep: false });
    };
    T.berryBush = bush('amora', ['#2a0f2e', '#3d1240', '#5a1a3a', '#8a2b3a']);
    T.pepperBush = bush('pimenta', ['#c41e1e', '#e0301e', '#b01515', '#e8a01e']);
    T.cacaoBush = bush('cacau', ['#e0a020', '#c86a18', '#b8a030']);

    const [c3, z] = canvas(128, 128);
    z.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2, len = 40 + rnd() * 70;
      z.strokeStyle = `hsl(${95 + rnd() * 20}, 55%, ${28 + rnd() * 18}%)`; z.lineWidth = 1.6;
      z.beginPath(); z.moveTo(64, 128); z.lineTo(64 + Math.cos(a) * len, 128 + Math.sin(a) * len); z.stroke();
    }
    T.carrot = toTex(c3, { rep: false });

    const [c4, w] = canvas(128, 512);
    w.fillStyle = '#4f8f2a';
    w.beginPath(); w.moveTo(64, 508); w.bezierCurveTo(-8, 380, -6, 120, 64, 4); w.bezierCurveTo(134, 120, 136, 380, 64, 508); w.fill();
    w.strokeStyle = '#3c7420'; w.lineWidth = 1;
    for (let i = 0; i < 60; i++) { const yy = 20 + i * 8; w.beginPath(); w.moveTo(64, yy); w.lineTo(6, yy - 16); w.moveTo(64, yy); w.lineTo(122, yy - 16); w.stroke(); }
    w.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) { const yy = 60 + rnd() * 380, s = rnd() < 0.5; w.fillRect(s ? 0 : 92, yy, 36, 2); }
    w.globalCompositeOperation = 'source-over';
    w.strokeStyle = '#a7c86a'; w.lineWidth = 4; w.beginPath(); w.moveTo(64, 508); w.lineTo(64, 8); w.stroke();
    T.banana = toTex(c4, { rep: false });
  },
  chainlink() {
    const [c, x] = canvas(64, 64);
    x.strokeStyle = 'rgba(205,212,208,1)'; x.lineWidth = 1.6;
    for (let i = -64; i <= 128; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke(); x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 64, 0); x.stroke(); }
    T.chainlink = toTex(c);
  },

  // ---------- quadras ----------
  courts() {
    const court = (Wm, Hm, pxw, draw) => {
      const s = pxw / Wm, [c, x] = canvas(pxw, Math.round(Hm * s));
      draw(x, s, Wm, Hm); return toTex(c, { rep: false });
    };
    const line = (x, s, pts, w = 0.08) => { x.lineWidth = Math.max(1.5, w * s); x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a * s, b * s) : x.moveTo(a * s, b * s))); x.stroke(); };
    const rect = (x, s, cx, cy, w, h, lw = 0.08) => { x.lineWidth = Math.max(1.5, lw * s); x.strokeRect((cx - w / 2) * s, (cy - h / 2) * s, w * s, h * s); };
    T.futebol = court(44, 26, 1024, (x, s, W, H) => {
      for (let i = 0; i < 11; i++) { x.fillStyle = i % 2 ? '#3f8f35' : '#49993c'; x.fillRect(i * 4 * s, 0, 4 * s, H * s); }
      x.strokeStyle = '#f4f4f0';
      rect(x, s, W / 2, H / 2, 40, 22, 0.1);
      line(x, s, [[W / 2, 2], [W / 2, H - 2]], 0.1);
      x.beginPath(); x.lineWidth = 0.1 * s; x.arc(W / 2 * s, H / 2 * s, 3 * s, 0, 6.29); x.stroke();
      for (const sd of [-1, 1]) { rect(x, s, W / 2 + sd * (20 - 3), H / 2, 6, 10, 0.1); rect(x, s, W / 2 + sd * (20 - 1), H / 2, 2, 5, 0.1); }
    });
    T.tenis = court(35, 17, 1024, (x, s, W, H) => {
      x.fillStyle = '#3d7a5a'; x.fillRect(0, 0, W * s, H * s);
      x.fillStyle = '#2f5f96'; x.fillRect((W / 2 - 11.885) * s, (H / 2 - 5.485) * s, 23.77 * s, 10.97 * s);
      x.strokeStyle = '#f4f4f0';
      rect(x, s, W / 2, H / 2, 23.77, 10.97, 0.07); rect(x, s, W / 2, H / 2, 23.77, 8.23, 0.06);
      for (const sd of [-1, 1]) line(x, s, [[W / 2 + sd * 6.4, H / 2 - 4.115], [W / 2 + sd * 6.4, H / 2 + 4.115]], 0.06);
      line(x, s, [[W / 2 - 6.4, H / 2], [W / 2 + 6.4, H / 2]], 0.06);
    });
    T.basquete = court(32, 19, 1024, (x, s, W, H) => {
      x.fillStyle = '#2f6f8f'; x.fillRect(0, 0, W * s, H * s);
      x.fillStyle = '#d48a45'; x.fillRect(2 * s, 2 * s, 28 * s, 15 * s);
      x.strokeStyle = '#f4f4f0';
      rect(x, s, W / 2, H / 2, 28, 15, 0.08); line(x, s, [[W / 2, 2], [W / 2, H - 2]]);
      x.lineWidth = 0.08 * s; x.beginPath(); x.arc(W / 2 * s, H / 2 * s, 1.8 * s, 0, 6.29); x.stroke();
      for (const sd of [-1, 1]) {
        const bx = W / 2 + sd * 14;
        x.fillStyle = '#2f6f8f'; x.fillRect((sd < 0 ? bx : bx - 5.8) * s, (H / 2 - 2.45) * s, 5.8 * s, 4.9 * s);
        rect(x, s, bx - sd * 2.9, H / 2, 5.8, 4.9);
        x.beginPath(); x.arc((bx - sd * 5.8) * s, H / 2 * s, 1.8 * s, 0, 6.29); x.stroke();
        x.beginPath(); x.arc((bx - sd * 1.575) * s, H / 2 * s, 6.75 * s, sd < 0 ? -1.36 : Math.PI - 1.36, sd < 0 ? 1.36 : Math.PI + 1.36); x.stroke();
      }
    });
    T.volei = court(26, 18, 512, (x, s, W, H) => {
      const img = x.createImageData(Math.round(W * s), Math.round(H * s));
      for (let i = 0; i < img.data.length; i += 4) { const L = (rnd() - 0.5) * 30; img.data[i] = 226 + L; img.data[i + 1] = 206 + L; img.data[i + 2] = 160 + L; img.data[i + 3] = 255; }
      x.putImageData(img, 0, 0);
      x.strokeStyle = '#2c5aa0'; rect(x, s, W / 2, H / 2, 16, 8, 0.08);
    });
  },

  // ---------- interiores, telas e letreiros ----------
  facadeNight() {
    const [c, x] = canvas(512, 512);
    x.fillStyle = '#0a0806'; x.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const on = rnd(), b = on < 0.18 ? 0.05 : 0.35 + rnd() * 0.65, x0 = i * 128, y0 = j * 128;
      const g = x.createRadialGradient(x0 + 64, y0 + 18, 4, x0 + 64, y0 + 40, 120);
      g.addColorStop(0, `rgba(255,222,172,${b})`); g.addColorStop(1, `rgba(120,70,30,${b * 0.35})`);
      x.fillStyle = g; x.fillRect(x0 + 3, y0 + 3, 122, 122);
      if (rnd() < 0.5) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(x0 + 3 + rnd() * 90, y0 + 3, 20 + rnd() * 20, 122); }
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(x0 + 10 + rnd() * 70, y0 + 92, 40, 33);
    }
    T.facadeNight = toTex(c);
  },
  books() {
    const [c, x] = canvas(256, 256);
    x.fillStyle = '#5a3b22'; x.fillRect(0, 0, 256, 256);
    const pal = ['#7a2e2a', '#2f4f6f', '#3e5f3a', '#8a6a2a', '#5a3d6a', '#b0a080', '#1f2f3f', '#9a4a2a', '#d8cbb0'];
    for (let r = 0; r < 6; r++) {
      let xx = 2; const y1 = r * 42 + 38;
      while (xx < 254) {
        const w = 4 + Math.floor(rnd() * 7), h = 24 + Math.floor(rnd() * 12);
        x.fillStyle = pal[Math.floor(rnd() * pal.length)]; x.fillRect(xx, y1 - h, w, h);
        x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(xx, y1 - h + 4, w, 2);
        xx += w + (rnd() < 0.1 ? 5 : 0.6);
      }
      x.fillStyle = '#6b4a2e'; x.fillRect(0, y1, 256, 4);
    }
    T.books = toTex(c);
  },
  screens() {
    // tela do cinema: paisagem de fim de tarde
    let [c, x] = canvas(512, 216);
    let g = x.createLinearGradient(0, 0, 0, 216);
    g.addColorStop(0, '#2a2a6a'); g.addColorStop(0.5, '#d0603a'); g.addColorStop(0.72, '#ffc070'); g.addColorStop(1, '#3a2a40');
    x.fillStyle = g; x.fillRect(0, 0, 512, 216);
    x.fillStyle = '#fff0c0'; x.beginPath(); x.arc(300, 140, 22, 0, 6.29); x.fill();
    for (const [col, base, amp] of [['#4a2f4a', 150, 30], ['#2a1f30', 170, 22]]) {
      x.fillStyle = col; x.beginPath(); x.moveTo(0, 216);
      for (let i = 0; i <= 512; i += 16) x.lineTo(i, base - Math.abs(Math.sin(i * 0.013 + base)) * amp - rnd() * 6);
      x.lineTo(512, 216); x.fill();
    }
    T.cinema = toTex(c, { rep: false });
    // telas de fliperama (4×4 telas diferentes)
    [c, x] = canvas(256, 256);
    for (let s = 0; s < 16; s++) {
      const ox = (s % 4) * 64, oy = Math.floor(s / 4) * 64;
      x.fillStyle = '#05050c'; x.fillRect(ox, oy, 64, 64);
      const hue = rnd() * 360;
      for (let i = 0; i < 40; i++) { x.fillStyle = `hsl(${(hue + rnd() * 120) % 360}, 90%, ${50 + rnd() * 20}%)`; x.fillRect(ox + 4 + Math.floor(rnd() * 14) * 4, oy + 6 + Math.floor(rnd() * 13) * 4, 4, 4); }
      x.fillStyle = '#fff'; x.fillRect(ox + 8, oy + 4, 20, 2);
    }
    T.arcade = toTex(c, { rep: false });
    // telão de estúdio de TV (genérico)
    [c, x] = canvas(256, 144);
    g = x.createLinearGradient(0, 0, 256, 144); g.addColorStop(0, '#0b2a6a'); g.addColorStop(1, '#1c5fbf');
    x.fillStyle = g; x.fillRect(0, 0, 256, 144);
    for (let i = 0; i < 8; i++) { x.strokeStyle = `rgba(255,255,255,${0.05 + rnd() * 0.1})`; x.beginPath(); x.arc(200, 40, 20 + i * 14, 0, 6.29); x.stroke(); }
    x.fillStyle = '#c8102e'; x.fillRect(0, 104, 256, 22); x.fillStyle = '#fff'; x.fillRect(0, 126, 256, 12);
    x.fillStyle = '#fff'; x.font = 'bold 15px sans-serif'; x.fillText('AO VIVO', 10, 120);
    T.tv = toTex(c, { rep: false });
    // quadros de cardápio (praça de alimentação e lanchonete retrô)
    const menu = (bg, block, text) => {
      const [c2, y] = canvas(512, 128);
      y.fillStyle = bg; y.fillRect(0, 0, 512, 128);
      for (let i = 0; i < 4; i++) {
        y.fillStyle = block; y.fillRect(12 + i * 126, 12, 110, 62);
        y.fillStyle = `hsl(${20 + rnd() * 40}, 70%, ${45 + rnd() * 15}%)`; y.beginPath(); y.ellipse(67 + i * 126, 46, 34, 20, 0, 0, 6.29); y.fill();
        y.fillStyle = text; y.fillRect(14 + i * 126, 84, 80, 8); y.fillRect(14 + i * 126, 100, 50, 8);
      }
      return toTex(c2, { rep: false });
    };
    T.menu = menu('#1c1c1c', '#2e2e2e', '#f4f1e6');
    T.menuRetro = menu('#c8102e', '#ffc72c', '#fff8e0');
    // pôsteres e quadros do museu
    [c, x] = canvas(256, 256);
    for (let s = 0; s < 16; s++) {
      const ox = (s % 4) * 64, oy = Math.floor(s / 4) * 64;
      x.fillStyle = `hsl(${rnd() * 360}, 35%, 25%)`; x.fillRect(ox, oy, 64, 64);
      x.fillStyle = `hsl(${rnd() * 360}, 60%, 60%)`; x.beginPath(); x.arc(ox + 32, oy + 26, 12 + rnd() * 8, 0, 6.29); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.8)'; x.fillRect(ox + 8, oy + 48, 48, 4); x.fillRect(ox + 8, oy + 56, 30, 3);
      x.strokeStyle = '#d8c690'; x.lineWidth = 3; x.strokeRect(ox + 1.5, oy + 1.5, 61, 61);
    }
    T.posters = toTex(c, { rep: false });
  },
  lane() {
    T.lane = toTex(pix(64, 1024, (u, v, d, k) => {
      const b = Math.floor(u * 8), fu = u * 8 - b;
      let R = 214 + ((b * 13) % 5) * 4 + fbm(N2, u, v, 2, 2, 32) * 10;
      if (fu < 0.05) R -= 26;
      const ay = Math.abs(v - 0.2) < 0.012 && Math.abs(u - 0.5) < 0.3 * (1 - Math.abs(v - 0.2) * 40);
      if (ay || (Math.abs(v - 0.1) < 0.004 && b % 2 === 0)) R = 70;
      d[k] = R; d[k + 1] = R * 0.8; d[k + 2] = R * 0.58;
    }));
  },
  decals() {
    let [c, x] = canvas(128, 128);
    let g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,226,180,0.95)'); g.addColorStop(0.35, 'rgba(255,200,140,0.45)'); g.addColorStop(1, 'rgba(255,190,120,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    T.lightPool = toTex(c, { rep: false });
    [c, x] = canvas(128, 128);
    g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    T.blob = toTex(c, { rep: false });
    [c, x] = canvas(64, 64);
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    T.glow = toTex(c, { rep: false });
  },
};

export const TEXTURE_STEPS = Object.keys(gen);
export function makeTexture(name) { gen[name](); }

// Letreiro de texto (fundo opcional). Retorna { tex, aspect }.
export function textTex(text, { w = 1024, h = 128, bg = null, fg = '#ffffff', font = '700 72px Manrope, "Segoe UI", sans-serif', align = 'center', pad = 24, stroke = null } = {}) {
  const lines = String(text).split('\n');
  // mede o texto e alarga a tela se não couber (nada de letreiro cortado)
  const [, mx] = canvas(8, 8); mx.font = font;
  const need = Math.ceil(Math.max(...lines.map(l => mx.measureText(l).width)) + pad * 2);
  if (need > w) w = Math.ceil(need / 64) * 64;
  const [c, x] = canvas(w, h);
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.font = font; x.textBaseline = 'middle'; x.textAlign = align;
  const tx = align === 'center' ? w / 2 : align === 'left' ? pad : w - pad;
  const lh = h / lines.length;
  lines.forEach((l, i) => {
    const ty = lh * (i + 0.5) + 2;
    if (stroke) { x.strokeStyle = stroke; x.lineWidth = 6; x.strokeText(l, tx, ty); }
    x.fillStyle = fg; x.fillText(l, tx, ty);
  });
  const t = toTex(c, { rep: false });
  return { tex: t, aspect: w / h };
}
