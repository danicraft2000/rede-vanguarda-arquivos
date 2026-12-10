// Carros da coleção: modelos 3D genéricos (sem logotipos), gerados por perfil lateral
// com a planta arredondada e o teto afinado. Três tipos: luxo (longo e alto), hiper (baixo) e cauda longa.
import * as THREE from 'three';
import { M, reflect } from './materials.js';
import { combine } from './util.js';

const PROF = {
  // [x, y] do perfil lateral (frente em +x), comprimento/largura e altura da cabine
  luxo: { L: 5.6, W: 2.05, pts: [[2.8, 0.34], [2.8, 0.86], [2.55, 0.98], [1.05, 1.06], [0.45, 1.42], [-0.55, 1.45], [-1.2, 1.08], [-2.7, 0.96], [-2.8, 0.7], [-2.8, 0.34]], cab: [0.42, -1.15], open: true },
  hiper: { L: 4.6, W: 2.02, pts: [[2.3, 0.3], [2.3, 0.52], [1.6, 0.7], [0.75, 0.84], [0.05, 1.18], [-0.65, 1.16], [-1.6, 1.0], [-2.28, 0.92], [-2.3, 0.62], [-2.3, 0.3]], cab: [0.72, -0.95] },
  longo: { L: 5.0, W: 2.0, pts: [[2.5, 0.3], [2.5, 0.5], [1.8, 0.66], [0.85, 0.82], [0.15, 1.14], [-0.6, 1.12], [-1.6, 0.98], [-2.5, 0.86], [-2.5, 0.58], [-2.5, 0.3]], cab: [0.8, -0.95] },
};

function bodyGeo(p) {
  const s = new THREE.Shape(p.pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: p.W, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 3, steps: 6, curveSegments: 4 });
  g.translate(0, 0, -p.W / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const fx = Math.abs(x) / (p.L / 2);                       // 0 no meio, 1 nas pontas
    const plan = 1 - Math.pow(Math.min(1, fx), 4) * 0.22;      // planta arredondada
    const top = 1 - Math.max(0, (y - 0.95) / 0.5) * 0.28;      // teto mais estreito
    pos.setZ(i, z * plan * top);
    if (y < 0.45) pos.setY(i, y + Math.pow(Math.min(1, fx), 6) * 0.08); // frente/traseira levantadas
  }
  g.computeVertexNormals();
  return g;
}

function cabinGeo(p) {
  // capota de vidro: elipsoide achatado sobre a cabine
  const [x0, x1] = p.cab, len = x0 - x1, cx = (x0 + x1) / 2;
  const g = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(len / 2 + 0.25, p.open ? 0.32 : 0.42, p.W * 0.39);
  g.translate(cx, p.open ? 1.02 : 0.88, 0);
  return g;
}

function wheels(p) {
  const tires = [], rims = [];
  const ax = p.L * 0.33, r = p === PROF.luxo ? 0.42 : 0.38;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const t = new THREE.CylinderGeometry(r, r, 0.32, 22); t.rotateX(Math.PI / 2); t.translate(sx * ax, r, sz * (p.W / 2 - 0.1)); tires.push(t);
    const rm = new THREE.CylinderGeometry(r * 0.68, r * 0.68, 0.34, 16); rm.rotateX(Math.PI / 2); rm.translate(sx * ax, r, sz * (p.W / 2 - 0.09)); rims.push(rm);
  }
  return { tires: combine(tires), rims: combine(rims) };
}

function lights(p) {
  const f = [], r = [];
  const fx = p.L / 2 + 0.06, y = p.pts[1][1] - 0.06;
  for (const sz of [-1, 1]) {
    const a = new THREE.BoxGeometry(0.08, 0.06, 0.55); a.translate(fx, y, sz * p.W * 0.32); f.push(a);
    const b = new THREE.BoxGeometry(0.08, 0.05, 0.7); b.translate(-fx, p.pts[p.pts.length - 2][1] - 0.04, sz * p.W * 0.28); r.push(b);
  }
  return { front: combine(f), rear: combine(r) };
}

const tireMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 });
const tailMat = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1a10, emissiveIntensity: 1.2 });
const headMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0xf4f8ff, emissiveIntensity: 1.5 });
const cache = {};

// Retorna um grupo com o carro (frente em +x), pronto para girar na plataforma.
export function makeCar(kind, color) {
  const p = PROF[kind];
  if (!cache[kind]) cache[kind] = { body: bodyGeo(p), cab: cabinGeo(p), ...wheels(p), ...lights(p) };
  const c = cache[kind];
  const paint = reflect(new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 }), 2.6);
  const g = new THREE.Group();
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  add(c.body, paint); add(c.cab, M.glassDark); add(c.tires, tireMat); add(c.rims, M.chrome);
  add(c.front, headMat, false); add(c.rear, tailMat, false);
  g.userData.L = p.L;
  return g;
}

export const CAR_KIND = ['luxo', 'luxo', 'hiper', 'longo', 'hiper', 'longo', 'longo', 'hiper', 'hiper'];
