// Cenas 3D (three.js): paredão de pirâmides e letras cromadas "VAN GUAR DA"
// com os glifos especiais da Vanguarda (V = U+E04F, A = U+E000).
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

export const V_ESP = '\uE04F'; // V da Vanguarda (glifo V.alt02)
export const A_ESP = '\uE000'; // A da Vanguarda (glifo A.alt01)

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const saiCubica = (x) => 1 - Math.pow(1 - clamp(x), 3);
const saiVolta = (x) => { x = clamp(x); const c1 = 1.25, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

// Gerador pseudoaleatório determinístico (o mesmo quadro sai igual em qualquer processo).
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Ambiente equiretangular: céu escuro, softbox branca logo acima do horizonte, linha do
// horizonte e uma faixa de arco-íris logo abaixo. As letras cromadas refletem isso.
function texturaAmbiente() {
  const W = 2048, H = 1024;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const v = (graus) => (0.5 - graus / 180); // ângulo de elevação -> posição vertical (0..1)
  const base = g.createLinearGradient(0, 0, 0, H);
  const paradas = [[90, '#07080d'], [34, '#1f2431'], [16, '#59647a'], [10, '#e9eef7'], [7, '#ffffff'], [4.5, '#c9d1dc'],
    [1.6, '#4a5160'], [0.2, '#15171d'], [-1.2, '#20232b'], [-14, '#1a1c22'], [-30, '#0b0c10'], [-90, '#030304']];
  for (const [a, cor] of paradas) base.addColorStop(v(a), cor);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  // arco-íris abaixo do horizonte (matiz varia na horizontal)
  const ai = document.createElement('canvas'); ai.width = W; ai.height = H;
  const ga = ai.getContext('2d');
  const hz = ga.createLinearGradient(0, 0, W, 0);
  for (let i = 0; i <= 12; i++) hz.addColorStop(i / 12, `hsl(${(i * 60) % 360},100%,55%)`);
  ga.fillStyle = hz; ga.fillRect(0, 0, W, H);
  ga.globalCompositeOperation = 'destination-in';
  const mv = ga.createLinearGradient(0, 0, 0, H);
  mv.addColorStop(v(-1.5), 'rgba(0,0,0,0)'); mv.addColorStop(v(-4), 'rgba(0,0,0,1)'); mv.addColorStop(v(-9), 'rgba(0,0,0,.85)');
  mv.addColorStop(v(-16), 'rgba(0,0,0,.25)'); mv.addColorStop(v(-26), 'rgba(0,0,0,0)');
  ga.fillStyle = mv; ga.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  g.drawImage(ai, 0, 0);
  // tiras verticais de luz: viram brilhos que passam pelas letras quando o ambiente gira
  g.globalCompositeOperation = 'source-over';
  for (const [x, w, a] of [[0.12, 0.018, 0.9], [0.37, 0.01, 0.75], [0.62, 0.022, 0.85], [0.86, 0.012, 0.7]]) {
    const gr = g.createLinearGradient(x * W, 0, (x + w) * W, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x * W, v(40) * H, w * W, (v(-6) - v(40)) * H);
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Cena3D {
  constructor(canvas, { largura = 960, altura = 540, dpr = 2 } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(largura, altura, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.camera = new THREE.PerspectiveCamera(30, largura / altura, 0.1, 200);
  }

  async iniciar(kerning) {
    const json = await (await fetch('assets/fonts/avantgarde_bold.typeface.json')).json();
    this.fonte = new FontLoader().parse(json);
    this.kerning = kerning || (() => 0);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.ambiente = pmrem.fromEquirectangular(texturaAmbiente()).texture;
    this.montarLetras();
    this.montarParedao();
  }

  // ---------- letras cromadas ----------
  geometria(ch) {
    const g = new TextGeometry(ch, {
      font: this.fonte, size: 1, depth: 0.34, curveSegments: 10,
      bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.024, bevelSegments: 4,
    });
    g.computeBoundingBox();
    const b = g.boundingBox;
    const c = new THREE.Vector3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
    g.translate(-c.x, -c.y, -c.z);
    return { g, c };
  }

  linha(texto, y, x0, grupo, lista, escala = 1) {
    const res = this.fonte.data.resolution;
    let x = x0, ant = null;
    for (const ch of texto) {
      if (ch === ' ') { x += 0.3 * escala; ant = null; continue; }
      if (ant) x += this.kerning(ant, ch) * escala;
      const { g, c } = this.geometria(ch);
      const m = new THREE.Mesh(g, [this.matFace, this.matLado]);
      m.scale.setScalar(escala);
      const alvo = new THREE.Vector3(x + c.x * escala, y + c.y * escala, 0);
      m.position.copy(alvo);
      grupo.add(m);
      lista.push({ m, alvo });
      x += (this.fonte.data.glyphs[ch].ha / res) * escala;
      ant = ch;
    }
    return x;
  }

  montarLetras() {
    this.matFace = new THREE.MeshPhysicalMaterial({ color: 0xf4f7fb, metalness: 1, roughness: 0.09, envMapIntensity: 1.35 });
    this.matLado = new THREE.MeshPhysicalMaterial({ color: 0xc9d2de, metalness: 1, roughness: 0.2, envMapIntensity: 1.1 });
    const cena = new THREE.Scene();
    cena.environment = this.ambiente;
    const luz = new THREE.DirectionalLight(0xffffff, 2.2); luz.position.set(-3, 4, 6); cena.add(luz);
    const luz2 = new THREE.DirectionalLight(0x9fd0ff, 1.2); luz2.position.set(5, -2, 4); cena.add(luz2);

    // VAN / GUAR / DA empilhado como nas vinhetas de 2004
    const grupo = new THREE.Group();
    const letras = [];
    const lh = 0.86;
    this.linha(V_ESP + A_ESP + 'N', lh, 0.28, grupo, letras);
    this.linha('GU' + A_ESP + 'R', 0, 0, grupo, letras);
    this.linha('D' + A_ESP, -lh, 1.62, grupo, letras);
    const caixa = new THREE.Box3().setFromObject(grupo);
    const centro = caixa.getCenter(new THREE.Vector3());
    for (const l of letras) { l.alvo.sub(centro); l.m.position.copy(l.alvo); }
    cena.add(grupo);

    // VANGUARDA em uma linha (encerramento)
    const grupo2 = new THREE.Group();
    const letras2 = [];
    this.linha(V_ESP + A_ESP + 'NGU' + A_ESP + 'RD' + A_ESP, 0, 0, grupo2, letras2, 0.62);
    const c2 = new THREE.Box3().setFromObject(grupo2).getCenter(new THREE.Vector3());
    for (const l of letras2) { l.alvo.sub(c2); l.m.position.copy(l.alvo); }
    cena.add(grupo2);

    const r = rng(2004);
    const espalhar = (lista) => lista.forEach((l, i) => {
      l.de = new THREE.Vector3((r() - 0.5) * 9, (r() - 0.5) * 6, 2 + r() * 6);
      l.rot = new THREE.Euler((r() - 0.5) * 5, (r() - 0.5) * 6, (r() - 0.5) * 3);
      l.atraso = i * 0.09 + r() * 0.12;
    });
    espalhar(letras); espalhar(letras2);
    this.letras = { cena, grupo, letras, grupo2, letras2 };
  }

  janela(rect) {
    const W = 960, H = 540, r = this.renderer;
    r.setScissorTest(false);
    r.setViewport(0, 0, W, H);
    r.clear();
    if (rect) {
      const y = H - rect.y - rect.h;
      r.setScissorTest(true);
      r.setScissor(rect.x, y, rect.w, rect.h);
      r.setViewport(rect.x, y, rect.w, rect.h);
      this.camera.aspect = rect.w / rect.h;
    } else this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
  }

  // t: segundos desde que as letras começam a se montar; variante 'empilhado' ou 'linha'
  renderLetras(t, { variante = 'empilhado', montar = 1.6, rect = null, alvoY = 0, dist = 7.4 } = {}) {
    const L = this.letras;
    const empilhado = variante === 'empilhado';
    L.grupo.visible = empilhado; L.grupo2.visible = !empilhado;
    const lista = empilhado ? L.letras : L.letras2;
    for (const l of lista) {
      const p = saiVolta((t - l.atraso) / montar);
      const q = saiCubica((t - l.atraso) / montar);
      l.m.position.lerpVectors(l.de, l.alvo, p);
      l.m.rotation.set(l.rot.x * (1 - q), l.rot.y * (1 - q), l.rot.z * (1 - q));
    }
    const g = empilhado ? L.grupo : L.grupo2;
    // balanço lento + inclinação que faz a faixa branca e o arco-íris varrerem as letras
    g.rotation.set(-0.05 + Math.sin(t * 0.55) * 0.09, Math.sin(t * 0.33) * (empilhado ? 0.2 : 0.14), empilhado ? -0.05 : 0);
    L.cena.environmentRotation.set(0, 1.2 + t * 0.32, 0);
    this.janela(rect);
    this.camera.position.set(0, -alvoY, dist);
    this.camera.lookAt(0, -alvoY, 0);
    this.renderer.render(L.cena, this.camera);
    this.renderer.setScissorTest(false);
  }

  // ---------- paredão de pirâmides ----------
  // Cada pirâmide tem sua cor (gradiente de arco-íris que anda com o tempo) e duas
  // luzes brancas fazem o sombreado das faces, como no paredão da abertura de 2004.
  montarParedao() {
    let geo = new THREE.ConeGeometry(Math.SQRT1_2, 0.55, 4, 1);
    geo.rotateY(Math.PI / 4); geo.rotateX(Math.PI / 2); geo.translate(0, 0, 0.275);
    geo = geo.toNonIndexed(); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.15, roughness: 0.42, flatShading: true, toneMapped: false });
    const nx = 96, ny = 30;
    const inst = new THREE.InstancedMesh(geo, mat, nx * ny);
    const m = new THREE.Matrix4();
    const pos = [];
    let k = 0;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = i - nx / 2, y = j - ny / 2;
      m.makeTranslation(x, y, 0); inst.setMatrixAt(k, m); inst.setColorAt(k, new THREE.Color(1, 1, 1)); pos.push([x, y]); k++;
    }
    const cena = new THREE.Scene();
    cena.background = new THREE.Color(0x000000);
    cena.fog = new THREE.FogExp2(0x000000, 0.042);
    cena.add(inst);
    const chave = new THREE.DirectionalLight(0xffffff, 2.3); chave.position.set(-0.7, 0.85, 0.55); cena.add(chave);
    const preenche = new THREE.DirectionalLight(0xffffff, 0.55); preenche.position.set(0.8, -0.6, 0.45); cena.add(preenche);
    cena.add(new THREE.AmbientLight(0xffffff, 0.18));
    this.paredao = { cena, inst, pos, cor: new THREE.Color() };
  }

  renderParedao(t) {
    const P = this.paredao;
    P.pos.forEach(([x, y], i) => {
      const h = (300 + x * 5.5 + Math.sin(y * 0.22 + t * 0.8) * 38 + t * 34) % 360;
      const l = 0.5 + 0.08 * Math.sin(x * 0.35 - t * 2.2);
      P.cor.setHSL(((h % 360) + 360) % 360 / 360, 1, l);
      P.inst.setColorAt(i, P.cor);
    });
    P.inst.instanceColor.needsUpdate = true;
    this.janela(null);
    // começa quase de frente para a parede e vira para deslizar rente a ela
    const k = suave(t / 5.2);
    const x = -6 + t * 2.4;
    this.camera.position.set(x - 2 * k, -0.8 + Math.sin(t * 0.6) * 0.4, 13 - 9.2 * k);
    this.camera.lookAt(x + 9 * k, 0.4 * k, 0);
    this.camera.rotateZ(0.22 * k * Math.sin(t * 0.5 + 0.6));
    this.renderer.render(P.cena, this.camera);
  }

  limpar() { this.renderer.clear(); }
}
