// Ponto de partida: monta o renderizador, carrega por etapas (com "% pronto"), cria o mundo
// e roda o laço de desenho com qualidade automática para tablet.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SITE, AREAS, LEVELS } from './layout.js';
import { TEXTURE_STEPS, makeTexture, setAniso, T } from './textures.js';
import { makeMaterials, U } from './materials.js';
import { Env } from './env.js';
import { buildTerrain, heightAt } from './terrain.js';
import { buildVegetation } from './vegetation.js';
import { fountainUniforms } from './water.js';
import { CameraRig } from './controls.js';
import { PRESETS, guessPreset, AutoQuality } from './quality.js';
import { UI } from './ui.js';
import { INFO, TOUR } from './content.js';
import { AREA_BUILDERS, world } from './areas/index.js';
import { nextFrame, clamp } from './util.js';

const MSG = {
  texturas: 'Pintando a grama, o asfalto e a pedra…', materiais: 'Escolhendo vidro, madeira e mármore…', ceu: 'Colocando o sol de Taubaté no lugar…',
  terreno: 'Terraplanagem e a Serra da Mantiqueira ao fundo…', vegetacao: 'Plantando palmeiras e flamboyants…', compilar: 'Acendendo as luzes…',
};

async function start() {
  const canvas = document.getElementById('cena');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  } catch (e) { UI.fail(e); return; }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.5, 16000);
  camera.position.set(330, 250, 520);

  // ---------- etapas de carregamento ----------
  const steps = [];
  for (const t of TEXTURE_STEPS) steps.push({ w: 1, msg: MSG.texturas, fn: () => makeTexture(t) });
  let env, terrain;
  steps.push({ w: 1, msg: MSG.materiais, fn: () => makeMaterials() });
  steps.push({ w: 2, msg: MSG.ceu, fn: () => { env = new Env(renderer, scene); } });
  steps.push({ w: 4, msg: MSG.terreno, fn: () => { terrain = buildTerrain(scene); } });
  for (const b of AREA_BUILDERS) steps.push({ w: b.w ?? 3, msg: b.msg, fn: () => b.build(scene, { env, renderer }) });
  steps.push({ w: 4, msg: MSG.vegetacao, fn: () => buildVegetation(scene) });
  const total = steps.reduce((s, x) => s + x.w, 0);
  let done = 0;
  const quality = { level: 'med' };
  // espera a fonte dos letreiros (no máximo 2,5 s)
  try { await Promise.race([Promise.all([document.fonts.load('800 64px Manrope'), document.fonts.load('700 64px Manrope')]), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* sem fonte: usa a do sistema */ }
  try {
    const guess = window.__forceQuality || guessPreset(renderer); quality.level = guess; setAniso(PRESETS[guess].aniso);
    for (const s of steps) {
      UI.progress((done / total) * 92, s.msg);
      await nextFrame();
      s.fn();
      done += s.w;
    }
    UI.progress(93, MSG.compilar); await nextFrame();
    env.setTime(16.5);
    await renderer.compileAsync(scene, camera);
  } catch (e) { console.error(e); UI.fail(e); return; }

  // ---------- pós-processamento (brilho das luzes à noite) ----------
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.55, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let useComposer = false;

  // ---------- câmera e interface ----------
  const rig = new CameraRig(camera, canvas, { floorAt: (x, z) => world.floorAt(x, z, heightAt), colliders: world.colliders, bounds: SITE });
  rig.orbit.target.set(0, 4, 40);
  let ui;
  const app = {
    rig,
    pinHeight: (id) => world.pinY[id] ?? 14,
    setHour: (h) => { env.setTime(h); world.onHour?.(h, env.night); markShadows(); },
    setQuality: (k) => { if (k === 'auto') auto.set(auto.level, true); else auto.set(k, false); ui.setQualityUI(auto.level, auto.auto, auto.fps); },
    selectArea: (id) => {
      if (!id) { ui.hideCard(); return; }
      if (rig.mode !== 'aerea') app.setMode('aerea');
      const v = INFO[id].view;
      rig.flyTo(new THREE.Vector3(...v.pos), new THREE.Vector3(...v.target));
      ui.showArea(id);
    },
    walkAt: (id) => {
      const w = world.walkStart[id] ?? (() => { const a = AREAS.find(x => x.id === id); return { x: a.x, z: a.z + (a.d ?? a.r ?? 20) / 2 + 8, lx: a.x, lz: a.z }; })();
      app.setMode('pe');
      rig.placeWalker(w.x, w.z, w.lx, w.lz);
    },
    setMode: (m) => {
      if (m === rig.mode && m !== 'tour') return;
      const prev = rig.mode;
      if (prev === 'andares') { world.showInteriors?.(null); markShadows(); }
      ui.setMode(m);
      if (m === 'tour') {
        rig.onCaption = (s, i, n) => ui.tourCaption(s.id, i, n, !rig.tour?.paused);
        rig.playTour(TOUR.map(id => ({ id, pos: new THREE.Vector3(...INFO[id].view.pos), target: new THREE.Vector3(...INFO[id].view.target) })));
      } else rig.setMode(m);
      if (m === 'andares') app.showLevel('todos');
      if (m === 'aerea' && prev === 'pe') ui.hideCard();
    },
    showLevel: (id) => {
      const res = world.showInteriors(id);
      markShadows();
      ui.clearLabels();
      const lv = LEVELS.find(l => l.id === id) || null;
      ui.showLevelCard(lv, res?.rooms || []);
      if (lv) for (const r of res.rooms) if (r.tipo !== 'core') ui.addLabel(r.cx, r.cy, r.cz, r.nome, { cls: 'sala' });
      for (const l of res.levels || []) ui.addLabel(l.x, l.y, l.z, l.nome, { sub: l.tema, cls: 'camada' });
      const v = res.pts ? fitView(res.pts, res.dir, ui.safeRect()) : { pos: new THREE.Vector3(...res.view.pos), target: new THREE.Vector3(...res.view.target) };
      rig.flyTo(v.pos, v.target, 1.6);
    },
    tourPause: () => { if (!rig.tour) return; rig.pauseTour(!rig.tour.paused); const T2 = rig.tour; ui.tourCaption(T2.stops[T2.i].id, T2.i, T2.stops.length, !T2.paused); },
    tourStep: (d) => { rig.pauseTour(false); rig.tourStep(d); },
  };
  ui = new UI(app);
  ui.setFixedLabels(world.labels);

  // qualidade
  let shadowsOn = false;
  const applyQuality = (k) => {
    const p = PRESETS[k];
    renderer.setPixelRatio(Math.min(p.pr, devicePixelRatio || 1));
    env.setShadowSize(p.shadow);
    shadowsOn = p.shadow > 0;
    renderer.shadowMap.enabled = shadowsOn;
    useComposer = p.bloom;
    resize();
    markShadows();
    world.onQuality?.(k);
  };
  const auto = new AutoQuality(applyQuality);
  function markShadows() { env.shadowDirty = true; }
  // enquadra um conjunto de pontos na área livre da tela (entre os painéis), com a câmera na direção dir
  function fitView(list, dir, safe) {
    const { W, H } = safe;
    const cam = new THREE.PerspectiveCamera(camera.fov, W / H, 0.5, 16000);
    const D = new THREE.Vector3(...dir).normalize();
    const pts = list.map(p => new THREE.Vector3(...p));
    const bb = new THREE.Box3().setFromPoints(pts), tgt = bb.getCenter(new THREE.Vector3());
    let d = bb.getSize(new THREE.Vector3()).length() * 1.2;
    const sx0 = safe.l / W * 2 - 1, sx1 = safe.r / W * 2 - 1, sy0 = 1 - safe.b / H * 2, sy1 = 1 - safe.t / H * 2;
    const v = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), th = Math.tan(cam.fov * Math.PI / 360);
    for (let it = 0; it < 8; it++) {
      cam.position.copy(tgt).addScaledVector(D, d); cam.lookAt(tgt); cam.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) { v.copy(p).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      R.setFromMatrixColumn(cam.matrixWorld, 0); U.setFromMatrixColumn(cam.matrixWorld, 1);
      tgt.addScaledVector(R, ((x0 + x1) - (sx0 + sx1)) / 2 * d * th * cam.aspect).addScaledVector(U, ((y0 + y1) - (sy0 + sy1)) / 2 * d * th);
      d *= Math.max((x1 - x0) / (sx1 - sx0), (y1 - y0) / (sy1 - sy0)) * 1.02;
    }
    return { pos: tgt.clone().addScaledVector(D, d), target: tgt };
  }
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const pr = renderer.getPixelRatio();
    composer.setPixelRatio(pr); composer.setSize(w, h);
    bloom.resolution.set(w * pr * 0.5, h * pr * 0.5);
    fountainUniforms.uScale.value = (h * pr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }
  addEventListener('resize', resize);
  auto.set(quality.level, true);
  ui.setQualityUI(auto.level, true);
  ui.setHour(16.5, true);

  // hash simples (#mansao etc.) abre a área
  const fromHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (AREAS.some(a => a.id === id)) app.selectArea(id); };

  // ---------- laço ----------
  const clock = new THREE.Clock(); const v = new THREE.Vector3();
  let last = 0, acc = 0, fovNow = camera.fov;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, clock.getDelta());
    const cap = PRESETS[auto.level].fps;
    acc += dt;
    if (cap < 60 && acc < 1 / cap - 0.004) return;
    const step = acc; acc = 0;
    U.time.value += step;
    env.tick(U.time.value);
    rig.update(step);
    if (fovNow !== camera.fov) { fovNow = camera.fov; resize(); }
    world.update?.(step, U.time.value, camera);
    T.caustics.offset.set(U.time.value * 0.012, U.time.value * 0.007);
    fountainUniforms.uNight.value = env.night; fountainUniforms.uDay.value = 1 - env.night;
    if (shadowsOn && env.follow(rig.target, rig.distance())) renderer.shadowMap.needsUpdate = true;
    if (useComposer && env.night > 0.05) { bloom.strength = 0.65 * env.night; composer.render(step); }
    else renderer.render(scene, camera);
    auto.tick(step);
    if (now - last > 1000) { last = now; ui.setQualityUI(auto.level, auto.auto, auto.fps); }
    ui.updatePins(camera, innerWidth, innerHeight, v);
  }

  UI.ready(() => {
    canvas.focus();
    if (location.hash.length > 1) fromHash();
    else rig.flyTo(new THREE.Vector3(150, 120, 330), new THREE.Vector3(0, 4, 20), 3.2);
  });
  addEventListener('hashchange', fromHash);
  window.__casarao = { scene, camera, renderer, rig, env, app, world, auto };
  requestAnimationFrame(frame);
}

start();
