// Céu físico com nuvens, sol na posição real de Taubaté em dezembro, lua e estrelas,
// neblina de distância, luz ambiente e mapa de reflexos gerado do próprio céu.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { glowList, reflective, ENV } from './materials.js';
import { clamp, smooth, lerp, mulberry32 } from './util.js';

const LAT = THREE.MathUtils.degToRad(-23.03);   // Taubaté
const DEC = THREE.MathUtils.degToRad(-22.9);    // declinação do sol em 9 de dezembro

// Direção do sol (norte = -z, leste = +x) para a hora local (aprox. hora solar).
export function sunDirection(hour, out = new THREE.Vector3()) {
  const H = THREE.MathUtils.degToRad((hour - 11.9) * 15);
  const sinEl = Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H);
  const el = Math.asin(clamp(sinEl, -1, 1));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(LAT) - Math.tan(DEC) * Math.cos(LAT)) + Math.PI;
  out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  return out;
}

const C = (h) => new THREE.Color(h);
const FOG = { day: C(0xbfd3e6), gold: C(0xf0c49a), dusk: C(0x6f6a86), night: C(0x0b1220) };

export class Env {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene;
    this.hour = 16.5; this.night = 0;
    this.sunDir = new THREE.Vector3(); this.lightDir = new THREE.Vector3();
    this.target = new THREE.Vector3(); this.shadowSize = 0; this.shadowS = 120; this.shadowDirty = true;

    const sky = (this.sky = new Sky());
    sky.scale.setScalar(9000);
    sky.renderOrder = -1000; sky.frustumCulled = false;
    sky.material.depthWrite = false;
    const u = sky.material.uniforms;
    u.turbidity.value = 4.2; u.rayleigh.value = 1.5; u.mieCoefficient.value = 0.0045; u.mieDirectionalG.value = 0.84;
    u.cloudCoverage.value = 0.32; u.cloudDensity.value = 0.55; u.cloudScale.value = 0.00016; u.cloudElevation.value = 0.55;
    u.cloudSpeed.value = 0.00006;
    scene.add(sky);

    // céu duplicado numa cena separada para gerar o mapa de reflexos
    this.envScene = new THREE.Scene();
    const sky2 = new Sky(); sky2.material = sky.material; sky2.scale.setScalar(900);
    this.envScene.add(sky2);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = null; this.lastEnv = -1;

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.near = 10; sc.far = 1600;
    this.sun.shadow.bias = -0.00035; this.sun.shadow.radius = 2.5;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0x9ec4ff, 0x5a5040, 0.5);
    scene.add(this.hemi);
    scene.fog = new THREE.FogExp2(0xbfd3e6, 0.00019);

    // estrelas e lua
    const rnd = mulberry32(5), n = 2600, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, y = 0.04 + rnd() * 0.96, r = Math.sqrt(1 - y * y), b = 0.4 + rnd() * 0.6;
      pos.set([Math.cos(a) * r * 4000, y * 4000, Math.sin(a) * r * 4000], i * 3);
      col.set([b, b * (0.92 + rnd() * 0.08), b * (0.95 + rnd() * 0.1)], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.renderOrder = -999; this.stars.frustumCulled = false;
    scene.add(this.stars);
    const mc = document.createElement('canvas'); mc.width = mc.height = 128;
    const mx = mc.getContext('2d'), g = mx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,248,1)'); g.addColorStop(0.32, 'rgba(250,250,240,1)'); g.addColorStop(0.36, 'rgba(200,210,255,0.35)'); g.addColorStop(1, 'rgba(160,180,255,0)');
    mx.fillStyle = g; mx.fillRect(0, 0, 128, 128);
    const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.moon.scale.setScalar(260); this.moon.renderOrder = -998;
    this.moonDir = new THREE.Vector3(0.45, 0.62, -0.64).normalize();
    this.moon.position.copy(this.moonDir).multiplyScalar(3800);
    scene.add(this.moon);
  }

  setShadowSize(size) {
    this.shadowSize = size;
    this.sun.castShadow = size > 0;
    if (size > 0) {
      this.sun.shadow.mapSize.set(size, size);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this.shadowDirty = true;
  }

  setTime(hour, updateEnv = true) {
    this.hour = hour;
    sunDirection(hour, this.sunDir);
    const el = Math.asin(this.sunDir.y), deg = THREE.MathUtils.radToDeg(el);
    const night = (this.night = smooth(2, -9, deg));
    const day = smooth(-2, 12, deg), gold = 1 - smooth(4, 24, deg);
    this.sky.material.uniforms.sunPosition.value.copy(this.sunDir);

    // luz principal: sol de dia, lua à noite
    const moonMode = night > 0.5;
    this.lightDir.copy(moonMode ? this.moonDir : this.sunDir);
    if (!moonMode && this.lightDir.y < 0.06) this.lightDir.y = 0.06, this.lightDir.normalize();
    const sunCol = new THREE.Color(1, 0.97, 0.92).lerp(new THREE.Color(1, 0.58, 0.32), gold * 0.9);
    if (moonMode) this.sun.color.setRGB(0.62, 0.72, 1);
    else this.sun.color.copy(sunCol);
    this.sun.intensity = moonMode ? 0.32 * smooth(0.5, 1, night) : 3.4 * smooth(-1.5, 8, deg) * (1 - gold * 0.35);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.lightDir, 700);
    this.hemi.intensity = lerp(0.12, 0.3, day);
    this.hemi.color.setRGB(lerp(0.16, 0.62, day), lerp(0.2, 0.76, day), lerp(0.36, 1, day));
    this.hemi.groundColor.setRGB(lerp(0.05, 0.36, day), lerp(0.05, 0.31, day), lerp(0.07, 0.24, day));
    // o céu é muito claro (HDR): luz ambiente baixa para as sombras aparecerem;
    // vidro, água e metais ganham reflexo próprio
    const amb = lerp(0.05, 0.16, day) * (1 - gold * 0.15);
    this.scene.environmentIntensity = amb;
    ENV.amb = amb;
    for (const r of reflective) r.mat.envMapIntensity = r.k * amb;

    const fog = FOG.day.clone().lerp(FOG.gold, gold * day).lerp(FOG.dusk, smooth(3, -4, deg) * (1 - night)).lerp(FOG.night, night);
    this.scene.fog.color.copy(fog);
    this.r.toneMappingExposure = lerp(0.62, 0.92, night) + gold * day * 0.06;

    this.stars.material.opacity = night;
    this.moon.material.opacity = night;
    for (const g of glowList) g.mat[g.prop] = g.max * (g.prop === 'opacity' ? night : Math.max(night, 0.012));
    this.shadowDirty = true;
    if (updateEnv) this.updateEnvMap();
  }

  updateEnvMap() {
    if (Math.abs(this.lastEnv - this.hour) < 0.01) return;
    this.lastEnv = this.hour;
    const u = this.sky.material.uniforms, show = u.showSunDisc.value;
    u.showSunDisc.value = 0;
    const rt = this.pmrem.fromScene(this.envScene, 0, 1, 2000);
    u.showSunDisc.value = show;
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
    ENV.tex = rt.texture;
    for (const r of reflective) r.mat.envMap = rt.texture;
  }

  // Sombra acompanha o ponto para onde a câmera olha (nítida perto, leve no tablet).
  follow(target, dist) {
    if (!this.sun.castShadow) return false;
    const S = clamp(dist * 0.62, 45, 340);
    const cam = this.sun.shadow.camera;
    if (Math.abs(this.shadowS - S) / this.shadowS > 0.18) { this.shadowS = S; this.shadowDirty = true; }
    const texel = (2 * this.shadowS) / (this.shadowSize || 1024);
    const tx = Math.round(target.x / (texel * 4)) * texel * 4, tz = Math.round(target.z / (texel * 4)) * texel * 4;
    if (Math.abs(tx - this.target.x) > texel * 3 || Math.abs(tz - this.target.z) > texel * 3) { this.target.set(tx, 0, tz); this.shadowDirty = true; }
    if (!this.shadowDirty) return false;
    cam.left = -this.shadowS; cam.right = this.shadowS; cam.top = this.shadowS; cam.bottom = -this.shadowS;
    cam.updateProjectionMatrix();
    this.sun.shadow.normalBias = texel * 1.4;
    this.sun.target.position.copy(this.target);
    this.sun.position.copy(this.target).addScaledVector(this.lightDir, 700);
    this.sun.target.updateMatrixWorld();
    this.shadowDirty = false;
    return true;
  }

  tick(t) { this.sky.material.uniforms.time.value = t; }
}
