// Utilitários: números aleatórios com semente, ruído, geometrias com UV em metros,
// um "Builder" que junta milhares de peças em poucas malhas (bom para tablet) e instâncias.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ruído de valor 2D, periódico em "per" (para texturas que se repetem sem emenda). Saída em [-1, 1].
export function makeNoise(seed = 1) {
  const r = mulberry32(seed), N = 256, vals = new Float32Array(N * N);
  for (let i = 0; i < vals.length; i++) vals[i] = r() * 2 - 1;
  return (x, y, per = 256, perY = per) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, w = y - yi;
    u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
    const p = per | 0, q = perY | 0;
    const x0 = ((xi % p) + p) % p, x1 = (x0 + 1) % p, y0 = ((yi % q) + q) % q, y1 = (y0 + 1) % q;
    const a = vals[(y0 & 255) * N + (x0 & 255)], b = vals[(y0 & 255) * N + (x1 & 255)];
    const c = vals[(y1 & 255) * N + (x0 & 255)], d = vals[(y1 & 255) * N + (x1 & 255)];
    const top = a + (b - a) * u, bot = c + (d - c) * u;
    return top + (bot - top) * w;
  };
}

// fbm periódico: x,y em [0,1) e f inteiro → repete sem emenda. fy permite esticar num eixo.
export function fbm(noise, x, y, oct = 4, f = 4, fy = f) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(x * f, y * fy, f, fy); n += a; a *= 0.5; f *= 2; fy *= 2; }
  return s / n;
}
// fbm sem periodicidade (coordenadas do mundo).
export function fbmW(noise, x, y, oct = 4) {
  let s = 0, a = 0.5, n = 0, f = 1;
  for (let i = 0; i < oct; i++) { s += a * noise(x * f, y * f, 256); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Caixa com UV em metros (divididos por uvs) para a textura repetir no tamanho real.
export function boxGeo(w, h, d, uvs = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * dims[f][0] / uvs, uv.getY(k) * dims[f][1] / uvs);
  }
  return g;
}
export function scaleUV(g, su, sv = su) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
}
// UV planar a partir de x/z do mundo (para pisos que se sobrepõem sem costura).
export function planarUV(g, uvs = 1, ox = 0, oz = 0) {
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = (p.getX(i) + ox) / uvs; uv[i * 2 + 1] = -(p.getZ(i) + oz) / uvs; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

const _col = new THREE.Color();
export function paint(g, hex) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  _col.set(hex);
  for (let i = 0; i < n; i++) { a[i * 3] = _col.r; a[i * 3 + 1] = _col.g; a[i * 3 + 2] = _col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

function mergeAll(geos) {
  if (geos.length === 1) return geos[0];
  const anyNonIndexed = geos.some(g => !g.index);
  const names = ['position', 'normal', 'uv', 'color'].filter(nm => geos.some(g => g.attributes[nm]));
  const list = geos.map(g0 => {
    const g = anyNonIndexed && g0.index ? g0.toNonIndexed() : g0;
    for (const k of Object.keys(g.attributes)) if (!names.includes(k)) g.deleteAttribute(k);
    const cnt = g.attributes.position.count;
    for (const nm of names) if (!g.attributes[nm]) {
      if (nm === 'uv') g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
      else if (nm === 'color') g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cnt * 3).fill(1), 3));
      else if (nm === 'normal') g.computeVertexNormals();
    }
    g.morphAttributes = {};
    g.clearGroups();
    return g;
  });
  const merged = mergeGeometries(list, false);
  if (!merged) throw new Error('Falha ao juntar geometrias');
  for (const g of list) g.dispose();
  return merged;
}

// Junta peças por material. y das caixas é a BASE da peça.
export class Builder {
  constructor() { this.b = new Map(); }
  add(mat, g) { let a = this.b.get(mat); if (!a) this.b.set(mat, (a = [])); a.push(g); return g; }
  box(mat, w, h, d, x, y, z, ry = 0, uvs) {
    const g = boxGeo(w, h, d, uvs ?? mat.userData.uvs ?? 1);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    return this.add(mat, g);
  }
  // caixa centrada com rotação livre (ordem: x, z, y)
  boxR(mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, uvs) {
    const g = boxGeo(w, h, d, uvs ?? mat.userData.uvs ?? 1);
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return this.add(mat, g);
  }
  // caixa entre dois cantos (x0..x1, y0..y1, z0..z1)
  span(mat, x0, y0, z0, x1, y1, z1, uvs) {
    return this.box(mat, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, Math.min(y0, y1), (z0 + z1) / 2, 0, uvs);
  }
  cyl(mat, rt, rb, h, x, y, z, seg = 12, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open, o.t0 || 0, o.tl || Math.PI * 2);
    if (o.uvs) scaleUV(g, (Math.PI * 2 * Math.max(rt, rb)) / o.uvs, h / o.uvs);
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry);
    g.translate(x, y + (o.center ? 0 : h / 2), z);
    return this.add(mat, g);
  }
  sphere(mat, r, x, y, z, o = {}) {
    const g = new THREE.SphereGeometry(r, o.ws || 12, o.hs || 8, 0, Math.PI * 2, 0, o.half ? Math.PI / 2 : Math.PI);
    if (o.sx || o.sy || o.sz) g.scale(o.sx || 1, o.sy || 1, o.sz || 1);
    g.translate(x, y, z);
    return this.add(mat, g);
  }
  // plano horizontal (piso) com UV em metros
  floor(mat, w, d, x, y, z, uvs, ry = 0) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    scaleUV(g, w / (uvs ?? mat.userData.uvs ?? 1), d / (uvs ?? mat.userData.uvs ?? 1));
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return this.add(mat, g);
  }
  // plano vertical voltado para +z (rotacionável)
  panel(mat, w, h, x, y, z, ry = 0, uvMode = 'fit') {
    const g = new THREE.PlaneGeometry(w, h);
    if (uvMode !== 'fit') scaleUV(g, w / uvMode, h / uvMode);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    return this.add(mat, g);
  }
  geo(mat, g, x = 0, y = 0, z = 0, ry = 0, s = 1) {
    if (s !== 1) g.scale(s, s, s);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return this.add(mat, g);
  }
  // versões com cor por vértice (material com vertexColors)
  vbox(mat, hex, w, h, d, x, y, z, ry = 0) { return paint(this.box(mat, w, h, d, x, y, z, ry), hex); }
  vboxR(mat, hex, w, h, d, x, y, z, rx, ry, rz) { return paint(this.boxR(mat, w, h, d, x, y, z, rx, ry, rz), hex); }
  vcyl(mat, hex, rt, rb, h, x, y, z, seg = 12, o) { return paint(this.cyl(mat, rt, rb, h, x, y, z, seg, o), hex); }
  vsphere(mat, hex, r, x, y, z, o) { return paint(this.sphere(mat, r, x, y, z, o), hex); }
  vgeo(mat, hex, g, x, y, z, ry, s) { return paint(this.geo(mat, g, x, y, z, ry, s), hex); }
  build(parent, { cast = true, receive = true } = {}) {
    const out = [];
    for (const [mat, geos] of this.b) {
      if (!geos.length) continue;
      const m = new THREE.Mesh(mergeAll(geos), mat);
      m.castShadow = mat.userData.cast ?? cast;
      m.receiveShadow = mat.userData.receive ?? receive;
      if (mat.userData.order != null) m.renderOrder = mat.userData.order;
      m.matrixAutoUpdate = false; m.updateMatrix();
      parent.add(m); out.push(m);
    }
    this.b.clear();
    return out;
  }
}

// Instâncias: lista de {x,y,z, ry, rx, rz, s, sx, sy, sz, color}
const _o = new THREE.Object3D();
export function instanced(geo, mat, list, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  m.count = list.length;
  list.forEach((t, i) => {
    _o.position.set(t.x, t.y || 0, t.z);
    _o.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
    _o.scale.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1);
    _o.updateMatrix();
    m.setMatrixAt(i, _o.matrix);
    if (t.color != null) m.setColorAt(i, _col.set(t.color));
  });
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.castShadow = cast; m.receiveShadow = receive;
  m.computeBoundingSphere();
  m.matrixAutoUpdate = false;
  return m;
}

// Junta várias geometrias (com cor por vértice opcional) numa só, para instanciar.
export function combine(parts) { return mergeAll(parts); }

// Espera um quadro (para a tela de carregamento atualizar a porcentagem).
export const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

export function rectsOverlap(a, b, m = 0) {
  return a.x0 - m < b.x1 && a.x1 + m > b.x0 && a.z0 - m < b.z1 && a.z1 + m > b.z0;
}
