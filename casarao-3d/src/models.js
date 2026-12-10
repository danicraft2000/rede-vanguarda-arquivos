// Modelos reutilizáveis (geometrias para instanciar): árvores, palmeiras, plantas, postes,
// bancos e carros comuns. Cada modelo devolve geometrias separadas por material.
import * as THREE from 'three';
import { mulberry32, combine, paint, boxGeo } from './util.js';

// Copa feita de "cartões" de folhas com normais esféricas (iluminação macia e volumosa).
function crownCards(rnd, { cx = 0, cy = 4.6, cz = 0, rx = 2.3, ry = 1.9, n = 16, size = 2.7 } = {}) {
  const parts = [];
  const add = (g) => {
    const p = g.attributes.position, nrm = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3(p.getX(i) - cx, (p.getY(i) - cy) * 1.25, p.getZ(i) - cz).normalize();
      nrm.setXYZ(i, v.x, v.y, v.z);
    }
    parts.push(g);
  };
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(size * (0.8 + rnd() * 0.4), size * (0.8 + rnd() * 0.4));
    const a = rnd() * Math.PI * 2, b = Math.acos(1.6 * rnd() - 0.8);
    g.rotateX((rnd() - 0.5) * 1.2); g.rotateY(a + Math.PI / 2 + (rnd() - 0.5));
    g.translate(cx + Math.cos(a) * Math.sin(b) * rx * 0.75, cy + Math.cos(b) * ry * 0.75, cz + Math.sin(a) * Math.sin(b) * rx * 0.75);
    add(g);
  }
  for (let i = 0; i < 3; i++) { const g = new THREE.PlaneGeometry(rx * 2.1, ry * 2.1); g.rotateY(i * Math.PI / 3); g.translate(cx, cy, cz); add(g); }
  return combine(parts);
}

// Árvore de copa larga (variantes com semente). Escala ~ 1 → 7 m de altura.
export function broadleafTree(seed = 1) {
  const rnd = mulberry32(seed);
  const trunk = [];
  const t = new THREE.CylinderGeometry(0.15, 0.27, 3.6, 7); t.translate(0, 1.8, 0); trunk.push(t);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.CylinderGeometry(0.06, 0.11, 1.9, 5);
    b.translate(0, 0.95, 0); b.rotateZ(0.55 + rnd() * 0.3); b.rotateY(i * 2.1 + rnd());
    b.translate(0, 3.1, 0); trunk.push(b);
  }
  const crown = combine([
    crownCards(rnd, { cy: 4.9, rx: 2.4, ry: 1.9, n: 14 }),
    crownCards(rnd, { cx: 1.0, cy: 4.2, cz: 0.6, rx: 1.4, ry: 1.2, n: 5, size: 2 }),
    crownCards(rnd, { cx: -0.9, cy: 4.4, cz: -0.7, rx: 1.4, ry: 1.2, n: 5, size: 2 }),
  ]);
  return { trunk: combine(trunk), crown };
}

// Palmeira: 'imperial' (tronco liso cinza, avenida) ou 'california' (fina e alta, de leque).
export function palmTree(kind = 'imperial', seed = 3) {
  const rnd = mulberry32(seed);
  const H = kind === 'imperial' ? 15 : 17, r0 = kind === 'imperial' ? 0.34 : 0.24, r1 = kind === 'imperial' ? 0.24 : 0.2;
  const trunk = [];
  const t = new THREE.CylinderGeometry(r1, r0, H, 10, 8);
  const p = t.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / H + 0.5; p.setX(i, p.getX(i) + Math.sin(y * 2.2) * 0.25 * y); }
  t.computeVertexNormals();
  t.translate(0, H / 2, 0); trunk.push(t);
  const fronds = [], extra = [];
  if (kind === 'imperial') {
    const cs = new THREE.CylinderGeometry(0.3, r1 * 1.05, 2.4, 10); cs.translate(0.22, H + 1.2, 0); extra.push(paint(cs, '#6f9a45'));
  } else {
    const sk = new THREE.CylinderGeometry(0.42, 0.26, 2.2, 9); sk.translate(0.22, H - 0.6, 0); extra.push(paint(sk, '#8a7454'));
  }
  const n = kind === 'imperial' ? 13 : 20, len = kind === 'imperial' ? 4.6 : 3.2;
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(kind === 'imperial' ? 1.3 : 1.6, len, 1, 6);
    const q = g.attributes.position;
    for (let k = 0; k < q.count; k++) {
      const s = (q.getY(k) / len) + 0.5;      // 0 na base → 1 na ponta
      q.setY(k, s * len); q.setZ(k, -s * s * len * (kind === 'imperial' ? 0.55 : 0.45));
    }
    g.computeVertexNormals();
    const up = kind === 'imperial' ? 0.75 - (i % 3) * 0.35 : 0.5 - (i % 4) * 0.3;
    g.rotateX(-up); g.rotateY((i / n) * Math.PI * 2 + rnd() * 0.3);
    g.translate(0.22, H + (kind === 'imperial' ? 2.3 : 0.4), 0);
    fronds.push(g);
  }
  return { trunk: combine(trunk), crown: combine(fronds), extra: extra.length ? combine(extra) : null, height: H };
}

// Planta em "cartões cruzados" (milho, arbustos, bananeira…).
export function crossCard(w, h, n = 2, tilt = 0) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
    if (tilt) g.rotateX(tilt * (i % 2 ? 1 : -1));
    g.rotateY((i / n) * Math.PI);
    parts.push(g);
  }
  return combine(parts);
}
export function bananaPlant() {
  const st = new THREE.CylinderGeometry(0.12, 0.18, 2.4, 7); st.translate(0, 1.2, 0);
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.PlaneGeometry(0.9, 2.6, 1, 4);
    const q = g.attributes.position;
    for (let k = 0; k < q.count; k++) { const s = q.getY(k) / 2.6 + 0.5; q.setY(k, s * 2.6); q.setZ(k, -s * s * 1.3); }
    g.computeVertexNormals();
    g.rotateX(-0.5 - (i % 2) * 0.3); g.rotateY(i * 0.9); g.translate(0, 2.3, 0);
    leaves.push(g);
  }
  return { stem: st, leaves: combine(leaves) };
}

// Poste de luz moderno (haste + braço + luminária). Lente separada para acender à noite.
export function lampPost(h = 7) {
  const pole = [];
  const c = new THREE.CylinderGeometry(0.06, 0.1, h, 8); c.translate(0, h / 2, 0); pole.push(c);
  const arm = boxGeo(1.3, 0.12, 0.16); arm.translate(0.55, h - 0.1, 0); pole.push(arm);
  const head = boxGeo(0.7, 0.14, 0.32); head.translate(1.05, h - 0.2, 0); pole.push(head);
  const lens = new THREE.PlaneGeometry(0.6, 0.26); lens.rotateX(Math.PI / 2); lens.translate(1.05, h - 0.275, 0);
  return { pole: combine(pole), lens, headX: 1.05 };
}
export function bollard() {
  const c = new THREE.CylinderGeometry(0.09, 0.09, 0.9, 10); c.translate(0, 0.45, 0);
  const l = new THREE.CylinderGeometry(0.092, 0.092, 0.12, 10); l.translate(0, 0.78, 0);
  return { pole: c, lens: l };
}

// Banco de madeira com pés de metal (cor por vértice).
export function bench(len = 2) {
  const parts = [];
  for (let i = 0; i < 4; i++) { const s = boxGeo(len, 0.04, 0.09); s.translate(0, 0.45, -0.17 + i * 0.11); parts.push(paint(s, '#9a6a42')); }
  for (let i = 0; i < 2; i++) { const s = boxGeo(len, 0.09, 0.04); s.translate(0, 0.62 + i * 0.13, -0.24); s.rotateX(0); parts.push(paint(s, '#9a6a42')); }
  for (const sx of [-len / 2 + 0.15, len / 2 - 0.15]) { const l = boxGeo(0.06, 0.45, 0.5); l.translate(sx, 0.225, -0.02); parts.push(paint(l, '#2a2c2e')); }
  return combine(parts);
}

// Carro comum (sedã/SUV/van) para instanciar: corpo pintável, vidros e rodas.
export function commonCar(kind = 'sedan') {
  const L = kind === 'van' ? 5.4 : kind === 'suv' ? 4.8 : 4.6, W = 1.85;
  const H0 = kind === 'van' ? 1.3 : kind === 'suv' ? 0.95 : 0.72;
  const body = [], glass = [], wheels = [];
  const b = boxGeo(L, H0, W); b.translate(0, 0.32 + H0 / 2, 0); body.push(b);
  if (kind === 'van') {
    const top = boxGeo(L * 0.78, 0.9, W * 0.98); top.translate(-L * 0.08, 0.32 + H0 + 0.45, 0); body.push(top);
    const gl = boxGeo(0.06, 0.7, W * 0.9); gl.translate(L * 0.31 + 0.03, 0.32 + H0 + 0.45, 0); glass.push(gl);
    const sw = boxGeo(L * 0.6, 0.5, W * 0.99); sw.translate(-L * 0.1, 0.32 + H0 + 0.5, 0); glass.push(sw);
  } else {
    const ch = kind === 'suv' ? 0.75 : 0.6, cl = L * (kind === 'suv' ? 0.62 : 0.52);
    const cab = new THREE.CylinderGeometry(0.5, 0.5, 1, 4, 1); // tronco de pirâmide para a cabine
    cab.rotateY(Math.PI / 4); cab.scale(cl / 0.707, ch, W * 0.86 / 0.707);
    const q = cab.attributes.position;
    for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) q.setX(i, q.getX(i) * 0.72 - cl * 0.04);
    cab.computeVertexNormals();
    cab.translate(-L * 0.05, 0.32 + H0 + ch / 2, 0); glass.push(cab);
    const roof = boxGeo(cl * 0.66, 0.06, W * 0.82); roof.translate(-L * 0.08, 0.32 + H0 + ch, 0); body.push(roof);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14); w.rotateX(Math.PI / 2);
    w.translate(sx * L * 0.33, 0.34, sz * (W / 2 - 0.08)); wheels.push(w);
  }
  return { body: combine(body), glass: combine(glass), wheels: combine(wheels), L, W };
}
