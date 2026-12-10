// Biblioteca de materiais PBR (texturas procedurais). userData.uvs = metros por repetição da textura.
import * as THREE from 'three';
import { T, textTex } from './textures.js';

export const M = {};
export const VC = {};            // materiais com cor por vértice (móveis, brinquedos, objetos)
export const glowList = [];      // materiais que acendem à noite
export const U = { time: { value: 0 } };

const std = (o, uvs) => { const m = new THREE.MeshStandardMaterial(o); if (uvs) m.userData.uvs = uvs; return m; };
export function glow(mat, max, prop = 'emissiveIntensity') { glowList.push({ mat, max, prop }); return mat; }
// Materiais que refletem o céu com força própria (vidro, água, cromado, pintura de carro).
export const reflective = [];
export const ENV = { tex: null, amb: 0.16 };
export function reflect(mat, k = 1) {
  reflective.push({ mat, k }); mat.userData.reflect = k;
  if (ENV.tex) { mat.envMap = ENV.tex; mat.envMapIntensity = k * ENV.amb; }
  return mat;
}
// Quebra a repetição da grama: mistura a textura com ela mesma em outra escala.
function antiTile(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        vec3 big = texture2D( map, vMapUv * 0.137 + vec2( 0.31, 0.77 ) ).rgb;
        vec3 huge = texture2D( map, vMapUv * 0.029 + vec2( 0.53, 0.11 ) ).rgb;
        sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, big, 0.45 ) * ( 0.72 + 0.56 * smoothstep( 0.02, 0.12, huge.g ) );
        diffuseColor *= sampledDiffuseColor;
      #endif`);
  };
  mat.customProgramCacheKey = () => 'anti-tile';
  return mat;
}
const cache = new Map();
export function solid(hex, rough = 0.7, metal = 0) {
  const k = `${hex}|${rough}|${metal}`;
  if (!cache.has(k)) cache.set(k, std({ color: hex, roughness: rough, metalness: metal }));
  return cache.get(k);
}

export function makeMaterials() {
  const D = THREE.DoubleSide;
  Object.assign(M, {
    ground: antiTile(std({ map: T.grass, vertexColors: true, roughness: 0.96 })),
    lawn: antiTile(std({ map: T.grass, roughness: 0.96 }, 6)),
    asphalt: std({ map: T.asphalt, roughness: 0.9 }, 6),
    pavers: std({ map: T.pavers, roughness: 0.82 }, 4),
    travertine: std({ map: T.travertine, color: 0xdcd2c1, roughness: 0.55 }, 2),
    wood: std({ map: T.wood, roughness: 0.6 }, 1.6),
    woodDark: std({ map: T.wood, color: 0x7a5a48, roughness: 0.5 }, 1.6),
    stucco: std({ map: T.stucco, roughness: 0.86 }, 4),
    slab: std({ map: T.stucco, color: 0xe9e7e1, roughness: 0.75 }, 4),
    concrete: std({ map: T.stucco, color: 0xb4b0a8, roughness: 0.9 }, 4),
    stone: std({ map: T.stone, normalMap: T.stoneN, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.82 }, 3),
    limestone: std({ map: T.travertine, color: 0xe2d6c0, roughness: 0.7 }, 2),
    roof: std({ map: T.gravel, color: 0xd9d7d0, roughness: 0.95 }, 2),
    marble: std({ map: T.marble, roughness: 0.22 }, 3),
    slate: std({ map: T.slate, roughness: 0.65 }, 2),
    brick: std({ map: T.brick, roughness: 0.9 }, 2),
    metalBuild: std({ map: T.metal, metalness: 0.55, roughness: 0.45 }, 2),
    sand: std({ map: T.sand, roughness: 1 }, 3),
    dirt: std({ map: T.dirt, roughness: 1 }, 4),
    soil: std({ map: T.soil, roughness: 1 }, 8),
    hedge: std({ map: T.hedge, roughness: 0.95 }, 1.2),
    rubberOrange: std({ map: T.rubber, color: 0xe07a4c, roughness: 0.95 }, 2),
    rubberBlue: std({ map: T.rubber, color: 0x4f7fc0, roughness: 0.95 }, 2),
    rubberGym: std({ map: T.rubber, color: 0x3a3d42, roughness: 0.95 }, 2),
    glass: glow(std({ color: 0x2a3a44, metalness: 0.62, roughness: 0.04, envMapIntensity: 1.25, emissive: 0xffd9aa, emissiveMap: T.facadeNight, emissiveIntensity: 0 }, 16), 1.5),
    glassDark: std({ color: 0x1c2830, metalness: 0.6, roughness: 0.05, envMapIntensity: 1.3 }),
    glassClear: std({ color: 0xc4dde0, roughness: 0.04, transparent: true, opacity: 0.26, envMapIntensity: 2, depthWrite: false }),
    frame: std({ color: 0x23262a, metalness: 0.7, roughness: 0.36 }),
    steel: std({ color: 0xc9cdd1, metalness: 0.9, roughness: 0.3 }),
    chrome: std({ color: 0xffffff, metalness: 1, roughness: 0.06 }),
    gold: std({ color: 0xd8ad52, metalness: 1, roughness: 0.25 }),
    solar: std({ map: T.solar, metalness: 0.35, roughness: 0.22, envMapIntensity: 1.5 }, 1.7),
    poolTile: std({ map: T.poolTile, roughness: 0.3, emissive: 0xc8f6ff, emissiveMap: T.caustics, emissiveIntensity: 0.32 }, 2),
    leaves: std({ map: T.leaves, alphaTest: 0.42, side: D, roughness: 0.82 }),
    frond: std({ map: T.frond, alphaTest: 0.38, side: D, roughness: 0.78 }),
    bark: std({ map: T.bark, roughness: 0.95 }, 1),
    palmTrunk: std({ map: T.palmTrunk, color: 0xcfcac2, roughness: 0.9 }),
    palmTrunk2: std({ map: T.palmTrunk, color: 0x8a7b68, roughness: 0.95 }),
    corn: std({ map: T.corn, alphaTest: 0.4, side: D, roughness: 0.85 }),
    berryBush: std({ map: T.berryBush, alphaTest: 0.4, side: D, roughness: 0.85 }),
    pepperBush: std({ map: T.pepperBush, alphaTest: 0.4, side: D, roughness: 0.85 }),
    cacaoBush: std({ map: T.cacaoBush, alphaTest: 0.4, side: D, roughness: 0.85 }),
    carrot: std({ map: T.carrot, alphaTest: 0.4, side: D, roughness: 0.85 }),
    banana: std({ map: T.banana, alphaTest: 0.4, side: D, roughness: 0.8 }),
    chainlink: std({ map: T.chainlink, alphaTest: 0.35, side: D, color: 0xa7b0ab, metalness: 0.5, roughness: 0.5 }, 0.5),
    futebol: std({ map: T.futebol, roughness: 0.9 }),
    tenis: std({ map: T.tenis, roughness: 0.75 }),
    basquete: std({ map: T.basquete, roughness: 0.6 }),
    volei: std({ map: T.volei, roughness: 1 }),
    ashlar: std({ map: T.ashlar, roughness: 0.8 }, 4),
    slateRoof: std({ map: T.roofSlate, roughness: 0.46, metalness: 0.2 }, 2),
    frenchWin: std({ map: T.frenchWin, alphaTest: 0.5, roughness: 0.45 }),
    balustrade: std({ map: T.balustrade, alphaTest: 0.5, side: D, roughness: 0.8 }, 1.2),
    flowers: std({ map: T.flowers, roughness: 0.92 }, 2),
    gravel: std({ map: T.gravel, color: 0xf6dfb8, roughness: 1 }, 2),
    lane: std({ map: T.lane, roughness: 0.18 }),
    books: std({ map: T.books, roughness: 0.8 }, 1.4),
    lamp: glow(std({ color: 0x2a2a2a, emissive: 0xffe0b0, emissiveIntensity: 0.1 }), 9),
    lampCool: glow(std({ color: 0x333333, emissive: 0xe8f0ff, emissiveIntensity: 0.1 }), 10),
    redBeacon: glow(std({ color: 0x550000, emissive: 0xff2010, emissiveIntensity: 0.4 }), 8),
    screenCinema: std({ color: 0x000000, emissive: 0xffffff, emissiveMap: T.cinema, emissiveIntensity: 1.6 }),
    screenArcade: std({ color: 0x000000, emissive: 0xffffff, emissiveMap: T.arcade, emissiveIntensity: 1.4 }),
    screenTV: std({ color: 0x000000, emissive: 0xffffff, emissiveMap: T.tv, emissiveIntensity: 1.2 }),
    menu: std({ color: 0x000000, emissive: 0xffffff, emissiveMap: T.menu, emissiveIntensity: 1.2 }),
    menuRetro: std({ color: 0x000000, emissive: 0xffffff, emissiveMap: T.menuRetro, emissiveIntensity: 1.2 }),
    posters: std({ map: T.posters, roughness: 0.6 }),
    lightPool: glow(new THREE.MeshBasicMaterial({ map: T.lightPool, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4 }), 0.85, 'opacity'),
    blob: new THREE.MeshBasicMaterial({ map: T.blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  });
  for (const k of ['glassClear', 'chainlink', 'lightPool', 'blob']) M[k].userData.cast = false;
  reflect(M.glass, 3.2); reflect(M.glassDark, 3); reflect(M.glassClear, 3); reflect(M.chrome, 2.5); reflect(M.steel, 1.6);
  reflect(M.gold, 2); reflect(M.solar, 2.4); reflect(M.marble, 1.4); reflect(M.lane, 1.4); reflect(M.frame, 1.2); reflect(M.slateRoof, 1.1);
  // pisos rente ao chão: empurra para frente no teste de profundidade (sem "piscar" de longe)
  for (const k of ['asphalt', 'dirt', 'pavers', 'gravel', 'flowers', 'soil', 'sand']) Object.assign(M[k], { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  M.lightPool.userData.receive = false; M.blob.userData.receive = false;
  M.lightPool.userData.order = 2; M.blob.userData.order = 1;

  VC.matte = std({ vertexColors: true, roughness: 0.85 });
  VC.satin = std({ vertexColors: true, roughness: 0.5 });
  VC.gloss = std({ vertexColors: true, roughness: 0.2 });
  VC.metal = std({ vertexColors: true, metalness: 0.75, roughness: 0.32 });
  VC.neon = new THREE.MeshBasicMaterial({ vertexColors: true });
  VC.neon.color.setScalar(2.2);
}

// Letreiro como material (texto claro sobre fundo), com brilho noturno opcional.
export function signMat(text, o = {}) {
  const { tex, aspect } = textTex(text, o);
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, transparent: !o.bg, alphaTest: o.bg ? 0 : 0.1 });
  if (o.glow) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = tex; glow(m, o.glow); m.emissiveIntensity = 0.05; }
  m.userData.aspect = aspect; m.userData.cast = false;
  return m;
}
