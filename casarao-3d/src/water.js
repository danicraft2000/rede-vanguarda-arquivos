// Água: superfície com duas camadas de ondinhas que andam (piscinas, lago, espelhos d'água),
// bacia de azulejo com cáusticas e jatos de fonte feitos na placa de vídeo (partículas).
import * as THREE from 'three';
import { T } from './textures.js';
import { U, M, reflect } from './materials.js';
import { mulberry32 } from './util.js';

const NORMAL_LINE = 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;';
const WAVES = `
  vec2 wv = vNormalMapUv;
  vec3 mapN = texture2D( normalMap, wv + vec2( uTime * 0.021, uTime * 0.013 ) ).xyz * 2.0 - 1.0;
  mapN += texture2D( normalMap, wv * 1.73 + vec2( - uTime * 0.016, uTime * 0.024 ) ).xyz * 2.0 - 1.0;
  mapN = vec3( mapN.xy * 0.5, 1.0 );`;

const waterCache = new Map();
// Material de água. tipo: 'piscina' | 'espelho' | 'lago' | 'infantil'
export function waterMat(tipo = 'piscina') {
  if (waterCache.has(tipo)) return waterCache.get(tipo);
  const P = {
    piscina: { color: 0x3fa9b8, opacity: 0.72, rep: 3.2, ns: 0.42 },
    infantil: { color: 0x58c3cc, opacity: 0.62, rep: 2.4, ns: 0.35 },
    espelho: { color: 0x0a1418, opacity: 0.94, rep: 5, ns: 0.18 },
    lago: { color: 0x2c4a3e, opacity: 0.95, rep: 7, ns: 0.6 },
    fonte: { color: 0x4a8f9c, opacity: 0.8, rep: 2, ns: 0.9 },
  }[tipo];
  const m = new THREE.MeshStandardMaterial({
    color: P.color, roughness: 0.03, metalness: 0.0, envMapIntensity: 1.35,
    normalMap: T.waterN, normalScale: new THREE.Vector2(P.ns, P.ns),
    transparent: true, opacity: P.opacity,
  });
  m.userData.uvs = P.rep; m.userData.cast = false;
  reflect(m, tipo === 'espelho' ? 5 : 3.5);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time;
    sh.fragmentShader = 'uniform float uTime;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>',
      THREE.ShaderChunk.normal_fragment_maps.replace(NORMAL_LINE, WAVES));
  };
  m.customProgramCacheKey = () => 'agua-ondas';
  waterCache.set(tipo, m);
  return m;
}

// Superfície retangular (ou redonda com r) de água em (x, y, z).
export function waterSurface(builder, tipo, { x, y, z, w, d, r, ry = 0 }) {
  const mat = waterMat(tipo);
  const g = r ? new THREE.CircleGeometry(r, 48) : new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / mat.userData.uvs, -p.getZ(i) / mat.userData.uvs);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  builder.add(mat, g);
  return g;
}

// Bacia de azulejo (paredes internas + fundo com cáusticas). Topo da borda em topY.
export function poolBasin(builder, { x, z, w, d, r, topY, depth = 1.6, waterGap = 0.12, tipo = 'piscina' }) {
  const fy = topY - depth;
  if (r) {
    builder.cyl(M.poolTile, r, r, depth, x, fy, z, 48, { open: true, uvs: 2 });
    const fl = new THREE.CircleGeometry(r, 48); fl.rotateX(-Math.PI / 2);
    const uv = fl.attributes.uv, p = fl.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 2, p.getZ(i) / 2);
    fl.translate(x, fy, z); builder.add(M.poolTile, fl);
    // paredes internas: inverte a normal do cilindro aberto (vista de dentro)
    const last = builder.b.get(M.poolTile); const cyl = last[last.length - 2];
    flipInside(cyl);
  } else {
    builder.floor(M.poolTile, w, d, x, fy, z, 2);
    const wall = (ww, px, pz, ry) => builder.panel(M.poolTile, ww, depth, px, fy, pz, ry, 2);
    wall(w, x, z - d / 2, 0); wall(w, x, z + d / 2, Math.PI);
    wall(d, x - w / 2, z, Math.PI / 2); wall(d, x + w / 2, z, -Math.PI / 2);
  }
  waterSurface(builder, tipo, { x, y: topY - waterGap, z, w, d, r });
}
function flipInside(g) {
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), n.getY(i), -n.getZ(i));
  const idx = g.index;
  if (idx) for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); }
}

// ---------- jatos de fonte (partículas na placa de vídeo) ----------
// Cada jato: { x, y, z, dx, dy, dz, v, spread, n, life, size, color, dance }
const VERT = /* glsl */`
  uniform float uTime, uScale, uDance;
  attribute vec3 aVel; attribute vec4 aInfo; attribute vec3 aCol;
  varying vec3 vCol; varying float vA;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    float life = aInfo.y;
    float t = mod( uTime + aInfo.x * life, life );
    float k = t / life;
    float amp = mix( 1.0, 0.62 + 0.38 * sin( uTime * 0.9 + aInfo.w ), uDance );
    vec3 p = position + aVel * amp * t + vec3( 0.0, -4.9, 0.0 ) * t * t;
    vec4 mvPosition = modelViewMatrix * vec4( p, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = min( aInfo.z * ( 0.6 + k * 1.4 ) * uScale / - mvPosition.z, 42.0 );
    vA = smoothstep( 0.0, 0.08, k ) * ( 1.0 - smoothstep( 0.7, 1.0, k ) );
    vCol = aCol;
    #include <fog_vertex>
  }`;
const FRAG = /* glsl */`
  uniform float uNight, uDay;
  varying vec3 vCol; varying float vA;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot( c, c ) * 4.0;
    if ( d > 1.0 ) discard;
    float a = ( 1.0 - d ) * vA;
    vec3 day = vec3( 0.86, 0.92, 0.96 ) * ( 0.55 + 0.45 * uDay );
    vec3 col = mix( day, vCol * 2.4, uNight );
    gl_FragColor = vec4( col, a * mix( 0.5, 0.75, uNight ) );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

export const fountainUniforms = {
  uTime: U.time, uScale: { value: 600 }, uDance: { value: 0 }, uNight: { value: 0 }, uDay: { value: 1 },
};
export function fountainJets(jets, { dance = false } = {}) {
  let total = 0; for (const j of jets) total += j.n;
  const pos = new Float32Array(total * 3), vel = new Float32Array(total * 3), info = new Float32Array(total * 4), col = new Float32Array(total * 3);
  const rnd = mulberry32(jets.length * 7 + total), c = new THREE.Color();
  let i = 0;
  for (const j of jets) {
    const dir = new THREE.Vector3(j.dx ?? 0, j.dy ?? 1, j.dz ?? 0).normalize();
    c.set(j.color ?? 0x66ccff);
    for (let k = 0; k < j.n; k++, i++) {
      const s = j.spread ?? 0.04;
      const v = new THREE.Vector3(dir.x + (rnd() - 0.5) * s, dir.y + (rnd() - 0.5) * s, dir.z + (rnd() - 0.5) * s).normalize().multiplyScalar(j.v * (0.94 + rnd() * 0.08));
      pos.set([j.x + (rnd() - 0.5) * 0.06, j.y, j.z + (rnd() - 0.5) * 0.06], i * 3);
      vel.set([v.x, v.y, v.z], i * 3);
      info.set([rnd(), j.life ?? (2 * v.y / 9.8) * 1.05, j.size ?? 0.22, j.dance ?? 0], i * 4);
      col.set([c.r, c.g, c.b], i * 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  const u = dance ? { ...fountainUniforms, uDance: { value: 1 } } : fountainUniforms;
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true,
  });
  Object.assign(m.uniforms, u);
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false; pts.renderOrder = 3;
  return pts;
}

// Jato em arco: n jatos em círculo apontando para fora/dentro.
export function ringJets({ x, y, z, r, count, out = 0.35, up = 1, v = 7, n = 70, color, size, danceStep = 0 }) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    list.push({ x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r, dx: Math.cos(a) * out, dy: up, dz: Math.sin(a) * out, v, n, color, size, dance: i * danceStep });
  }
  return list;
}
