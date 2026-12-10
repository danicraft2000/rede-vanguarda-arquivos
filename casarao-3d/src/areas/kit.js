// Peças de construção reaproveitadas pelas áreas: fachadas de vidro com caixilhos, guarda-corpos,
// escadas, pergolados, letreiros, refletores, bancos, bebedouros e cercas.
import * as THREE from 'three';
import { M, VC, signMat, solid } from '../materials.js';
import { Builder, instanced, boxGeo, paint, combine, scaleUV } from '../util.js';
import { bench } from '../models.js';

// Pano de vidro de (x0,z0) a (x1,z1), base y, altura h. Caixilhos verticais a cada "step" m.
export function glassWall(b, x0, z0, x1, z1, y, h, { step = 1.8, mat = M.glass, frame = M.frame, transom = true, fin = 0.22 } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const g = new THREE.PlaneGeometry(L, h);
  // UV em metros para o mapa de janelas acesas à noite
  const uvs = mat.userData.uvs || 1, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * L + cx * 0.37 + cz * 0.61) / uvs, (uv.getY(i) * h + y) / uvs);
  // a face do plano aponta para +z local; girar para o lado de fora (direita do sentido x0→x1)
  g.rotateY(ry + Math.PI); g.translate(cx, y + h / 2, cz);
  b.add(mat, g);
  const n = Math.max(1, Math.round(L / step)), ux = (x1 - x0) / L, uz = (z1 - z0) / L;
  const nx = uz, nz = -ux; // normal para fora
  for (let i = 0; i <= n; i++) {
    const t = i / n, px = x0 + (x1 - x0) * t + nx * fin * 0.5, pz = z0 + (z1 - z0) * t + nz * fin * 0.5;
    b.box(frame, 0.07, h, fin, px, y, pz, ry);
  }
  if (transom) b.box(frame, L, 0.07, fin * 0.6, cx + nx * fin * 0.3, y + Math.min(h - 0.1, 2.9), cz + nz * fin * 0.3, ry);
}

// Retângulo fechado de vidro (sentido horário visto de cima → normais para fora).
export function glassBox(b, x0, z0, x1, z1, y, h, o) {
  glassWall(b, x0, z0, x1, z0, y, h, o); // norte (z0)
  glassWall(b, x1, z0, x1, z1, y, h, o); // leste
  glassWall(b, x1, z1, x0, z1, y, h, o); // sul
  glassWall(b, x0, z1, x0, z0, y, h, o); // oeste
}

// Guarda-corpo de vidro com corrimão.
export function glassRail(b, x0, z0, x1, z1, y, h = 1.1) {
  const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
  b.box(M.glassClear, L, h, 0.03, (x0 + x1) / 2, y, (z0 + z1) / 2, ry);
  b.box(M.steel, L, 0.05, 0.07, (x0 + x1) / 2, y + h, (z0 + z1) / 2, ry);
}

// Escada reta: de (x,z) subindo "rise" ao longo de dir ('n','s','l','o') com largura w.
export function stairs(b, mat, x, z, y0, rise, w, dir = 'n', tread = 0.45) {
  const n = Math.max(2, Math.round(rise / 0.17)), r = rise / n;
  const d = { n: [0, -1], s: [0, 1], l: [1, 0], o: [-1, 0] }[dir];
  for (let i = 0; i < n; i++) {
    const off = (i + 0.5) * tread, px = x + d[0] * off, pz = z + d[1] * off;
    const ww = d[0] ? tread : w, dd = d[0] ? w : tread;
    b.box(mat, ww, r * (i + 1), dd, px, y0, pz);
  }
  return n * tread;
}

// Pergolado: pilares + vigas + ripas.
export function pergola(b, x, z, w, d, h, { y = 0, mat = M.wood, post = M.frame, slat = 0.6, dir = 'x' } = {}) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(post, 0.2, h, 0.2, x + sx * (w / 2 - 0.2), y, z + sz * (d / 2 - 0.2));
  b.box(mat, w, 0.3, 0.2, x, y + h, z - d / 2 + 0.2); b.box(mat, w, 0.3, 0.2, x, y + h, z + d / 2 - 0.2);
  if (dir === 'x') for (let s = -d / 2 + 0.4; s < d / 2 - 0.3; s += slat) b.box(mat, w + 0.4, 0.18, 0.08, x, y + h + 0.3, z + s);
  else for (let s = -w / 2 + 0.4; s < w / 2 - 0.3; s += slat) b.box(mat, 0.08, 0.18, d + 0.4, x + s, y + h + 0.3, z);
}

// Mureta em volta de um retângulo (4 paredes de espessura t), sem tampa.
export function rim(b, mat, x0, z0, x1, z1, y0, y1, t = 0.4, uvs) {
  b.span(mat, x0 - t, y0, z0 - t, x1 + t, y1, z0, uvs); b.span(mat, x0 - t, y0, z1, x1 + t, y1, z1 + t, uvs);
  b.span(mat, x0 - t, y0, z0, x0, y1, z1, uvs); b.span(mat, x1, y0, z0, x1 + t, y1, z1, uvs);
}

// Piso com furos (retângulos {x0,z0,x1,z1} e círculos {x,z,r}). Contorno: lista de [x,z].
export function floorWithHoles(b, mat, outline, holes, y) {
  const sh = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of holes) {
    const p = new THREE.Path();
    if (h.r != null) p.absarc(h.x, -h.z, h.r, 0, Math.PI * 2, true);
    else { p.moveTo(h.x0, -h.z0); p.lineTo(h.x0, -h.z1); p.lineTo(h.x1, -h.z1); p.lineTo(h.x1, -h.z0); p.closePath(); }
    sh.holes.push(p);
  }
  const g = new THREE.ShapeGeometry(sh, 24);
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  const uv = g.attributes.uv, pos = g.attributes.position, u = mat.userData.uvs || 1;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / u, -pos.getZ(i) / u);
  return b.add(mat, g);
}

// Letreiro de texto (plano). Retorna a malha já posicionada.
export function sign(parent, text, { x, y, z, ry = 0, h = 1, w, glowAmt = 0, bg = null, fg = '#ffffff', font, both = false, cw = 1024, chh = 128 }) {
  const m = signMat(text, { glow: glowAmt, bg, fg, font, w: cw, h: chh });
  const ww = w ?? h * m.userData.aspect;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ww, h), m);
  mesh.position.set(x, y, z); mesh.rotation.y = ry;
  if (both) m.side = THREE.DoubleSide;
  parent.add(mesh);
  return mesh;
}

// Refletor alto (quadras e estacionamento): poste + cabeça com lente que acende.
export function floodPoles(parent, list, h = 14) {
  const pole = new THREE.CylinderGeometry(0.11, 0.18, h, 8); pole.translate(0, h / 2, 0);
  const head = boxGeo(1.6, 0.6, 0.35); head.rotateX(-0.5); head.translate(0, h + 0.1, 0.25);
  const lens = new THREE.PlaneGeometry(1.4, 0.48); lens.rotateX(Math.PI / 2 - 0.5); lens.translate(0, h - 0.05, 0.45);
  parent.add(instanced(combine([pole, head]), M.frame, list, { receive: false }));
  parent.add(instanced(lens, M.lampCool, list, { cast: false, receive: false }));
}

// Bancos e bebedouros instanciados.
let _bench = null, _fount = null;
export function benches(parent, list, len = 2) {
  _bench ??= bench(len);
  parent.add(instanced(_bench, VC.satin, list));
}
export function drinkingFountains(parent, list) {
  if (!_fount) {
    const p = boxGeo(0.45, 0.95, 0.4); p.translate(0, 0.475, 0); paint(p, '#b9bfc4');
    const bowl = new THREE.CylinderGeometry(0.24, 0.18, 0.12, 14); bowl.translate(0, 1.0, 0.05); paint(bowl, '#e4e8ea');
    const top = new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8); top.translate(0, 1.1, -0.05); paint(top, '#9aa2a8');
    _fount = combine([p, bowl, top]);
  }
  parent.add(instanced(_fount, VC.metal, list));
}

// Cerca de alambrado retangular (quadras).
export function fenceRect(b, x, z, w, d, h = 4) {
  const sides = [[x - w / 2, z - d / 2, x + w / 2, z - d / 2], [x + w / 2, z - d / 2, x + w / 2, z + d / 2], [x + w / 2, z + d / 2, x - w / 2, z + d / 2], [x - w / 2, z + d / 2, x - w / 2, z - d / 2]];
  for (const [x0, z0, x1, z1] of sides) {
    const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
    b.panel(M.chainlink, L, h, (x0 + x1) / 2, 0, (z0 + z1) / 2, ry, M.chainlink.userData.uvs);
    const n = Math.max(1, Math.round(L / 3.2));
    for (let i = 0; i <= n; i++) b.cyl(M.frame, 0.04, 0.04, h + 0.05, x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n, 6);
    b.cyl(M.frame, 0.03, 0.03, L, (x0 + x1) / 2, h, (z0 + z1) / 2, 6, { rz: Math.PI / 2, ry, center: true });
  }
}

// Vaso/jardineira com arbusto aparado.
export function planter(b, x, z, w, d, h = 0.6, y = 0) {
  b.box(M.concrete, w, h, d, x, y, z);
  b.box(M.hedge, w - 0.3, 0.7, d - 0.3, x, y + h, z);
}

// Empena triangular (base w, altura h) extrudada com profundidade depth, girada por ry.
export function gable(b, mat, x, y, z, w, h, depth, ry = 0) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return b.add(mat, g);
}

// Telhado em tronco de pirâmide (mansarda) ou de quatro águas (recuo = metade do lado menor).
// Base x0..x1 / z0..z1 na altura y; topo recuado ix (em x) e iz (em z) na altura y + h.
export function frustum(b, mat, x0, z0, x1, z1, y, h, ix, iz = ix, top = true) {
  const uvs = mat.userData.uvs || 1;
  const B = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
  const Tp = [[x0 + ix, z1 - iz], [x1 - ix, z1 - iz], [x1 - ix, z0 + iz], [x0 + ix, z0 + iz]];
  const pos = [], uv = [], ind = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, a = B[i], c = B[j], e = Tp[j], f = Tp[i];
    const ex = c[0] - a[0], ez = c[1] - a[1], L = Math.hypot(ex, ez), ux = ex / L, uz = ez / L;
    const slant = Math.hypot(h, i % 2 ? ix : iz) / uvs, o = pos.length / 3;
    for (const [p, py, vv] of [[a, y, 0], [c, y, 0], [e, y + h, slant], [f, y + h, slant]]) {
      pos.push(p[0], py, p[1]);
      uv.push(((p[0] - a[0]) * ux + (p[1] - a[1]) * uz) / uvs, vv);
    }
    ind.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  if (top && ix * 2 < x1 - x0 - 1e-6 && iz * 2 < z1 - z0 - 1e-6) {
    const o = pos.length / 3;
    for (const p of Tp) { pos.push(p[0], y + h, p[1]); uv.push(p[0] / uvs, -p[1] / uvs); }
    ind.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind); g.computeVertexNormals();
  return b.add(mat, g);
}

// Janela/porta francesa em arco: vidro (acende à noite) + caixilho branco + moldura de pedra.
// (x, y, z) = centro da base, na face da parede; a janela olha para +z girada por ry.
export function archWindow(b, x, y, z, w, h, ry = 0, { surround = M.ashlar, sill = true } = {}) {
  const r = w / 2, hs = h - r, c = Math.cos(ry), s = Math.sin(ry);
  const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const sh = new THREE.Shape();
  sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.lineTo(r, hs); sh.absarc(0, hs, r, 0, Math.PI, false); sh.lineTo(-r, 0);
  const mk = (mat, off, uvFn) => {
    const g = new THREE.ShapeGeometry(sh, 10), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const [u, v] = uvFn(p.getX(i), p.getY(i)); uv.setXY(i, u, v); }
    g.translate(0, 0, off); if (ry) g.rotateY(ry); g.translate(x, y, z);
    return b.add(mat, g);
  };
  const gu = M.glass.userData.uvs || 16;
  mk(M.glass, 0.02, (px, py) => [(px + x * 0.37 + z * 0.61) / gu, (py + y) / gu]);
  mk(M.frenchWin, 0.05, (px, py) => [(px + r) / w, py / h]);
  if (!surround) return;
  for (const sx of [-1, 1]) { const [px, pz] = P(sx * (r + 0.13), 0.07); b.box(surround, 0.26, hs, 0.14, px, y, pz, ry); }
  const ring = new THREE.Shape();
  ring.moveTo(r + 0.26, hs); ring.absarc(0, hs, r + 0.26, 0, Math.PI, false); ring.lineTo(-r, hs);
  ring.absarc(0, hs, r, Math.PI, 0, true); ring.lineTo(r + 0.26, hs);
  const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.14, bevelEnabled: false, curveSegments: 12 });
  if (ry) rg.rotateY(ry); rg.translate(x, y, z); b.add(surround, rg);
  const [kx, kz] = P(0, 0.1); b.box(surround, 0.42, 0.55, 0.2, kx, y + h - 0.12, kz, ry);   // aduela de fecho
  if (sill) { const [sx2, sz2] = P(0, 0.12); b.box(surround, w + 0.6, 0.14, 0.3, sx2, y - 0.14, sz2, ry); }
}

// Balaustrada clássica entre dois pontos (plinto, balaústres, corrimão e pedestais).
export function balustrade(b, x0, z0, x1, z1, y, { h = 0.95, mat = M.ashlar, posts = 4 } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.box(mat, L, 0.15, 0.36, cx, y, cz, ry);
  b.box(mat, L + 0.1, 0.14, 0.4, cx, y + h - 0.14, cz, ry);
  const g = new THREE.PlaneGeometry(L, h - 0.29); scaleUV(g, L / 1.2, 1);
  g.rotateY(ry); g.translate(cx, y + 0.15 + (h - 0.29) / 2, cz);
  b.add(M.balustrade, g);
  const n = Math.max(1, Math.round(L / posts));
  for (let i = 0; i <= n; i++) b.box(mat, 0.4, h + 0.06, 0.42, x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n, ry);
}

export { Builder, M, VC, solid };
