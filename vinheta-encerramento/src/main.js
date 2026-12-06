// Vinheta de encerramento — 4 Anos RVA (emblema prateado, 12 s)
// Recriação da referência glitch com o emblema dos 4 anos: o disco prateado
// cortado pelo "4" com o logo RVA colorido surge no meio de falhas digitais
// (RGB separado, fatias deslocadas, ondas, borrões, blocos de ruído, negativo),
// assenta, sobe, os textos entram; parte parada com reflexo de luz no disco,
// troca de frase e desligamento estilo TV.
import {
  W, H, FPS, DURACAO, TEXTO_1, FRASES, BATIDAS_INTRO, BATIDAS_TEXTO, MICRO_GLITCH,
  BRILHO, GAGUEJO, BATIDAS_FINAL, TL, EMBLEMA_IMG, EMBLEMA, TEXTO, FUNDO,
} from './config.js';
import { criarArte, REG, STRIPES } from './logo.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeIn = (x) => x * x * x;

function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const escolha = (r, lista) => lista[Math.floor(r() * lista.length)];

function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

const tela = document.getElementById('tela');
tela.width = W;
tela.height = H;
const ctx = tela.getContext('2d');
const P = 40; // margem da cena (o RGB separado não deixa bordas coloridas)
const [camS, S] = mk(W + 2 * P, H + 2 * P); // cena (fundo + emblema + textos)
const CAN = [mk(W + 2 * P, H + 2 * P), mk(W + 2 * P, H + 2 * P), mk(W + 2 * P, H + 2 * P)];
const [camM, M] = mk(W, H); // cena com os canais RGB recombinados
const [camTx, Tx] = mk(W, H); // textos
const [camF, F] = mk(W, H); // cópia do quadro para o "desligar"
const CORES = ['#ff0000', '#00ff00', '#0000ff'];
const AZUIS = ['#2d4dff', '#1a2cff', '#3fa8ff', '#5d7bff', '#0f1fa8'];
const TEXTO_Y0 = 730;
const TEXTO_Y1 = 950;
let ARTE = null;
let camE = null;

const DISCO = EMBLEMA_IMG.disco;
const S_GLITCH = EMBLEMA.glitch.diam / (2 * DISCO.r);
const S_FINAL = EMBLEMA.final.diam / (2 * DISCO.r);

// ───────────────────────── emblema ─────────────────────────

async function prepararEmblema() {
  const img = new Image();
  img.src = EMBLEMA_IMG.src;
  await img.decode();
  const n = img.naturalWidth;
  const [c, g] = mk(n, n);
  g.drawImage(img, 0, 0);
  // borda suave: a imagem tem fundo branco + sombra; some antes do recorte quadrado
  const gr = g.createRadialGradient(n / 2, n / 2, n * 0.44, n / 2, n / 2, n * 0.5);
  gr.addColorStop(0, 'rgba(0,0,0,1)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = gr;
  g.fillRect(0, 0, n, n);
  return c;
}

function mapa(em) {
  return [(u) => em.cx + (u - DISCO.x) * em.s, (v) => em.cy + (v - DISCO.y) * em.s];
}

// em = { s, cx, cy, partes:{D,R,T,A:{v,dx,dy,oculto}}, brilho }
function desenharEmblema(g, em) {
  const [X, Y] = mapa(em);
  const D = em.partes.D;
  if (D && !D.oculto) {
    const lado = EMBLEMA_IMG.lado * em.s;
    g.globalCompositeOperation = 'multiply';
    g.drawImage(camE, X(EMBLEMA_IMG.x) + (D.dx || 0), Y(EMBLEMA_IMG.y) + (D.dy || 0), lado, lado);
    g.globalCompositeOperation = 'source-over';
    if (em.brilho != null) brilho(g, X(DISCO.x) + (D.dx || 0), Y(DISCO.y) + (D.dy || 0), DISCO.r * em.s, em.brilho);
  }
  const lw = REG.w * em.s;
  const lh = REG.h * em.s;
  // No emblema o "R" fica na frente do triângulo (o triângulo nasce atrás da barriga do R)
  for (const k of ['T', 'R', 'A']) {
    const p = em.partes[k];
    if (!p || p.oculto) continue;
    g.drawImage(ARTE[p.v][k], X(REG.x) + (p.dx || 0), Y(REG.y) + (p.dy || 0), lw, lh);
  }
}

function brilho(g, x, y, r, p) {
  const d = [Math.cos(0.38), -Math.sin(0.38)];
  const k = lerp(-1.35, 1.35, easeInOut(p)) * r;
  const cx = x + d[0] * k;
  const cy = y + d[1] * k;
  const w = 0.26 * r;
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.clip();
  g.globalCompositeOperation = 'screen';
  const gr = g.createLinearGradient(cx - d[0] * w, cy - d[1] * w, cx + d[0] * w, cy + d[1] * w);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.restore();
}

function caixa(em) {
  const [X, Y] = mapa(em);
  return {
    esq: X(27), dir: X(465), topo: Y(107), base: Y(382),
    triE: X(130), triD: X(374), triTopo: Y(124), apice: Y(377), triC: X(252),
    dEsq: X(DISCO.x - DISCO.r), dDir: X(DISCO.x + DISCO.r),
    dTopo: Y(DISCO.y - DISCO.r), dBase: Y(DISCO.y + DISCO.r),
  };
}

// Separa a cena em R, G e B e recombina com deslocamentos (aberração cromática)
function compor(off, ganho) {
  const w = W + 2 * P;
  const h = H + 2 * P;
  for (let i = 0; i < 3; i++) {
    const g = CAN[i][1];
    g.globalCompositeOperation = 'copy';
    g.drawImage(camS, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = CORES[i];
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }
  M.globalCompositeOperation = 'source-over';
  M.fillStyle = '#000';
  M.fillRect(0, 0, W, H);
  M.globalCompositeOperation = 'lighter';
  const lim = (v) => clamp(v, -P + 2, P - 2);
  for (let i = 0; i < 3; i++) {
    M.globalAlpha = ganho ? ganho[i] : 1;
    M.drawImage(CAN[i][0], -P + lim(off[i][0]), -P + lim(off[i][1]));
  }
  M.globalAlpha = 1;
  M.globalCompositeOperation = 'source-over';
}

// ───────────────────────── efeitos de glitch ─────────────────────────

function faixas(r, n, y0, y1, maxDx, hMin = 4, hMax = 60) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const h = Math.max(1, Math.round(hMin + (hMax - hMin) * r() * r()));
    const y = Math.round(y0 + (y1 - y0 - h) * r());
    out.push({ y, h, dx: Math.round((r() * 2 - 1) * maxDx) });
  }
  return out;
}

function faixasOnda(t, y0, y1, amp) {
  const out = [];
  for (let y = Math.floor(y0); y < y1; y += 3) {
    const dx = amp * (Math.sin(y * 0.043 + t * 23) + 0.55 * Math.sin(y * 0.151 - t * 37));
    out.push({ y, h: 3, dx: Math.round(dx) });
  }
  return out;
}

// Fatias deslocadas com "volta" pela outra borda (o fundo continua contínuo)
function deslocar(src, lista) {
  ctx.drawImage(src, 0, 0);
  for (const f of lista) {
    if (!f.dx || f.y >= H || f.y + f.h <= 0) continue;
    ctx.drawImage(src, 0, f.y, W, f.h, f.dx, f.y, W, f.h);
    ctx.drawImage(src, 0, f.y, W, f.h, f.dx - Math.sign(f.dx) * W, f.y, W, f.h);
  }
}

function tingir(x, y, w, h, cor) {
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = cor;
  ctx.fillRect(x, y, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

function inverter(x, y, w, h) {
  ctx.globalCompositeOperation = 'difference';
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

function borrar(r, b) {
  for (let i = 0; i < b.n; i++) {
    const h = Math.round(6 + r() * 46);
    const y = Math.round(b.y0 + r() * (b.y1 - b.y0 - h));
    const sx = Math.round(b.x0 + r() * (b.x1 - b.x0));
    const len = Math.round(60 + r() * 280);
    const dx = r() < 0.6 ? sx - len : sx;
    ctx.drawImage(camM, sx, y, 3, h, dx, y, len, h);
    if (r() < b.tinta) tingir(dx, y, len, h, escolha(r, AZUIS));
  }
}

function blocoRuido(r, b) {
  for (let yy = Math.round(b.y); yy < b.y + b.h; yy += 3) {
    let xx = b.x + r() * 12;
    while (xx < b.x + b.w) {
      const len = 3 + r() * 46;
      if (r() < b.dens) {
        ctx.fillStyle = escolha(r, b.cores);
        ctx.fillRect(Math.round(xx), yy, Math.round(Math.min(len, b.x + b.w - xx)), r() < 0.3 ? 3 : 2);
      }
      xx += len;
    }
  }
}

function poeira(r, n) {
  const cores = ['#ff2d6f', '#00b89c', '#2f4bff', '#ffffff', '#ffb000', '#14151a'];
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = 0.35 + 0.65 * r();
    ctx.fillStyle = escolha(r, cores);
    const sz = 1 + Math.floor(r() * 3);
    ctx.fillRect(Math.round(W * (0.12 + 0.76 * r())), Math.round(H * (0.08 + 0.84 * r())), sz, sz);
  }
  ctx.globalAlpha = 1;
}

// ───────────────────────── roteiro ─────────────────────────

// Abertura glitch (segundos; a trilha repete o glitch da referência em 1,32–2,32)
const INTRO = [
  [0.00, 'preto', 0],
  [0.20, 'mini', 0.25],
  [0.27, 'contornoRGB', 0.75],
  [0.33, 'blocos', 1.05],
  [0.52, 'invertido', 1.20],
  [0.82, 'faixas', S_GLITCH],
  [1.01, 'onda', S_GLITCH],
  [1.32, 'blocos', S_GLITCH, { oficiais: true }],
  [1.52, 'contornoRGB', S_GLITCH],
  [1.82, 'inverso', S_GLITCH],
  [2.01, 'ondaAmarela', S_GLITCH],
  [2.32, 'borrao', S_GLITCH],
  [2.57, 'dividido', S_GLITCH],
  [2.84, 'fatias', S_GLITCH],
  [3.10, 'assentando', S_GLITCH],
];

const partesBase = (v = 'cor') => ({ D: {}, R: { v }, T: { v }, A: { v } });
const offH = (k, kg = 0.4) => [[-k, 0], [-k * kg, 0], [k, 0]];
const ultima = (t, lista) => lista.reduce((b, x) => (x <= t ? x : b), -99);

function fraseEm(t) {
  let idx = 0;
  FRASES.forEach((f, i) => { if (f.t <= t) idx = i; });
  return idx;
}

// est = { em, off, ganho, escuro, fx }
function modo(nome, f, u, r, est, opts = {}) {
  const { em, fx } = est;
  const cx = caixa(em);
  const zona = [cx.dTopo - 20, cx.dBase + 20];
  const P_ = em.partes;
  switch (nome) {
    case 'mini':
      est.escuro = true;
      P_.D.oculto = true;
      est.ganho = [0.12, 0.3, 1];
      est.off = [[0, 0], [0, 0], [0, 0]];
      em.cx += (r() - 0.5) * 6;
      fx.poeira = 18;
      break;
    case 'contornoRGB': {
      const k = (1.4 + r() * 1.2) * (em.s / S_GLITCH + 0.4);
      em.partes = partesBase('contorno');
      if (r() < 0.3) em.partes.T.v = 'cor';
      em.partes.D.dx = (r() - 0.5) * 12;
      est.off = [[-7 * k, -3 * k], [5 * k, 2 * k], [9 * k, -2 * k]];
      fx.faixas.push(...faixas(r, 3, ...zona, 25));
      fx.poeira = 12;
      break;
    }
    case 'blocos': {
      P_.T.dx = (r() - 0.5) * 16;
      est.off = offH(5 + r() * 4);
      const dens = u < 0.12 ? 0.75 : 0.3 * r();
      const larg = 150 * em.s * (0.6 + 0.4 * r());
      const cores = opts.oficiais ? STRIPES : AZUIS;
      fx.blocos.push({ x: cx.triC - larg / 2, y: cx.topo - 70 * em.s, w: larg, h: 100 * em.s, dens, cores });
      fx.blocos.push({ x: cx.triC - larg * 0.35, y: cx.apice - 30 * em.s, w: larg * 0.7, h: 90 * em.s, dens, cores });
      fx.faixas.push(...faixas(r, 4, ...zona, 30));
      fx.poeira = 8;
      break;
    }
    case 'invertido': {
      em.partes = partesBase('contorno');
      em.partes.T = { v: 'mono', dx: (r() - 0.5) * 24, dy: (r() - 0.5) * 12 };
      const k = 1 + r();
      est.off = [[-7 * k, 0], [-4 * k, 0], [3 * k, 0]];
      fx.faixas.push(...faixas(r, 5, ...zona, 40));
      fx.negativo = Math.floor(f / 2) % 2 === 0;
      break;
    }
    case 'faixas':
      em.partes = partesBase('contorno');
      em.partes.T.v = 'cor';
      est.off = offH(4, 0.3);
      fx.faixas.push(...faixas(r, 10, ...zona, 90, 10, 80));
      break;
    case 'onda':
      em.partes = partesBase('contorno');
      em.partes.T.v = 'mono';
      est.off = offH(3, 0.3);
      fx.onda = 9 + 6 * r();
      fx.faixas.push(...faixas(r, 2, ...zona, 30));
      break;
    case 'inverso':
      est.off = offH(5);
      fx.faixas.push(...faixas(r, 6, ...zona, 60));
      for (let i = 0; i < 2 + Math.floor(r() * 2); i++) {
        const h = 10 + r() * 60;
        fx.inversoes.push({ x: cx.dEsq - 30, y: cx.dTopo + r() * (cx.dBase - cx.dTopo - h), w: cx.dDir - cx.dEsq + 60, h });
      }
      break;
    case 'ondaAmarela':
      em.partes = partesBase('contorno');
      em.partes.T.v = 'amarelo';
      est.off = offH(4, 0.3);
      fx.onda = 12 + 6 * r();
      break;
    case 'borrao':
      em.partes = partesBase('cor');
      em.partes.A.v = 'contorno';
      if (u > 0.08 && u < 0.2) em.partes.T.v = 'amarelo';
      est.off = offH(3, 0.3);
      fx.borrao = { x0: cx.dEsq + 40, x1: cx.triE + 40 * em.s, y0: cx.topo, y1: cx.base, n: 9, tinta: 0.5 };
      fx.faixas.push(...faixas(r, 3, ...zona, 40));
      break;
    case 'dividido':
      em.partes = { D: { dx: (r() < 0.5 ? -1 : 1) * (18 + r() * 26) }, R: { v: 'cor' }, T: { v: 'contorno' }, A: { v: 'contorno' } };
      est.off = offH(4, 0.3);
      for (let i = 0; i < 4; i++) {
        const h = 12 + r() * 50;
        fx.tintas.push({ x: cx.esq - 10, y: cx.topo + r() * (cx.base - cx.topo - h), w: cx.triE - cx.esq + 40 * em.s, h, cor: escolha(r, AZUIS) });
      }
      fx.faixas.push(...faixas(r, 3, ...zona, 30));
      break;
    case 'fatias':
      est.off = offH(5);
      fx.faixas.push(...faixas(r, 6, cx.triTopo, cx.apice, 50));
      for (let i = 0; i < 3; i++) {
        const h = 8 + r() * 40;
        fx.tintas.push({ x: cx.triE, y: cx.triTopo + r() * (cx.apice - cx.triTopo - h), w: cx.triD - cx.triE, h, cor: escolha(r, ['#2d4dff', '#9fb4ff', '#c4c4c4']) });
      }
      break;
    case 'assentando': {
      const k = lerp(6, 1.6, clamp(u / 0.3));
      est.off = [[-k, 0], [-k * 0.45, 0], [k * 0.6, 0]];
      if (r() < 0.5 * (1 - u / 0.3)) fx.faixas.push(...faixas(r, 2, ...zona, 25));
      break;
    }
    default:
      break;
  }
}

// Intensidade de glitch na parte parada / final (0..1)
function intensidade(t) {
  let gL = 0;
  let gT = 0;
  let troca = null;
  const bt = ultima(t, BATIDAS_TEXTO);
  if (bt > 0) gL = Math.max(gL, 0.35 * Math.exp(-(t - bt) * 12));
  for (const m of MICRO_GLITCH) {
    if (t >= m && t < m + 0.1) { gL = Math.max(gL, 0.3); gT = Math.max(gT, 0.25); }
  }
  for (let i = 1; i < FRASES.length; i++) {
    const f = FRASES[i];
    const D = 0.4;
    if (t >= f.t && t < f.t + D) {
      const g = Math.pow(1 - (t - f.t) / D, 1.4);
      gL = Math.max(gL, g * 0.55);
      gT = Math.max(gT, g);
      troca = { i, u: t - f.t };
    }
  }
  GAGUEJO.forEach((st, i) => {
    if (t >= st && t < st + 0.07) {
      const k = 0.35 + 0.6 * i / (GAGUEJO.length - 1);
      gL = Math.max(gL, k);
      gT = Math.max(gT, k);
    }
  });
  if (t >= BATIDAS_FINAL[0]) {
    const b = ultima(t, BATIDAS_FINAL);
    const k = 0.75 + 0.25 * Math.exp(-(t - b) * 8);
    gL = Math.max(gL, k);
    gT = Math.max(gT, k);
  }
  return { gL, gT, troca };
}

// ───────────────────────── quadro ─────────────────────────

let FUNDO_GR = null;

function quadro(t) {
  const f = Math.round(t * FPS);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const u0 = t - TL.desliga;
  if (u0 < 0.12) cena(t, f);
  if (u0 >= 0) desligar(u0);
}

function cena(t, f) {
  const fx = { faixas: [], onda: 0, borrao: null, blocos: [], tintas: [], inversoes: [], poeira: 0, negativo: false };
  const est = {
    em: { s: S_GLITCH, cx: EMBLEMA.glitch.cx, cy: EMBLEMA.glitch.cy, partes: partesBase('cor'), brilho: null },
    off: offH(1.1), ganho: null, escuro: false, fx,
  };
  let mostrar = true;
  let gT = 0;
  let troca = null;

  if (t < TL.move) {
    // ── abertura glitch
    let seg = 0;
    INTRO.forEach((s, i) => { if (s[0] <= t) seg = i; });
    const [t0, nome, sc, opts] = INTRO[seg];
    const hb = ultima(t, BATIDAS_INTRO);
    const r = rng(Math.floor(f / 2) * 7919 + seg * 104729 + Math.round(hb * 100));
    if (nome === 'preto') {
      mostrar = false;
      est.escuro = true;
      fx.poeira = t > 0.1 ? 6 : 0;
    } else {
      est.em.s = sc * (1 + 0.035 * Math.exp(-(t - hb) * 14));
      modo(nome, f, t - t0, r, est, opts);
    }
  } else {
    // ── emblema sobe, textos entram, parte parada e final
    const em = est.em;
    const e = easeInOut(clamp((t - TL.move) / TL.moveDur));
    const z = 1 + 0.025 * clamp((t - TL.textoFim) / (GAGUEJO[0] - TL.textoFim));
    em.s = lerp(S_GLITCH, S_FINAL, e) * z;
    em.cy = 540 + (lerp(EMBLEMA.glitch.cy, EMBLEMA.final.cy, e) - 540) * z;
    for (const b of BRILHO) if (t >= b && t < b + 1.0) em.brilho = (t - b) / 1.0;
    const kf = lerp(3, 1.1, clamp((t - TL.move) / 0.9));
    est.off = [[-kf, 0], [-kf * 0.4, 0], [kf * 0.8, 0]];

    const it = intensidade(t);
    gT = it.gT;
    troca = it.troca;
    let gL = it.gL;
    if (t < TL.move + 0.25) gL = Math.max(gL, 0.45 * (1 - (t - TL.move) / 0.25));
    const r = rng(Math.floor(f / 2) * 6151 + 31337);
    const cx = caixa(em);
    const zona = [cx.dTopo - 20, cx.dBase + 20];

    const gMax = Math.max(gL, gT);
    if (gMax > 0.02) {
      const k = kf + 10 * gMax * (0.5 + r());
      est.off = [[-k, (r() - 0.5) * 6 * gMax], [-kf * 0.4, 0], [k, (r() - 0.5) * 6 * gMax]];
    }
    if (gL > 0.02) {
      fx.faixas.push(...faixas(r, Math.round(2 + 8 * gL), ...zona, 90 * gL, 4, 20 + 50 * gL));
      if (r() < gL * 0.6) {
        const h = 10 + r() * 40;
        fx.tintas.push({ x: cx.esq - 10, y: cx.topo + r() * (cx.base - cx.topo - h), w: cx.dir - cx.esq + 20, h, cor: escolha(r, AZUIS) });
      }
      if (gL > 0.55 && r() < 0.45) { em.partes.R.v = 'contorno'; em.partes.A.v = 'contorno'; }
      if (gL > 0.7 && r() < 0.35) fx.onda = 10 * gL;
      if (gL > 0.7 && r() < 0.3) fx.borrao = { x0: cx.esq, x1: cx.dir, y0: cx.topo, y1: cx.base, n: 5, tinta: 0.5 };
    }

    // final pesado: alterna modos da abertura
    if (t >= BATIDAS_FINAL[0]) {
      const modos = ['contornoRGB', 'onda', 'borrao', 'inverso', 'faixas', 'invertido'];
      const i = BATIDAS_FINAL.filter((b) => b <= t).length - 1;
      const nome = modos[(i + Math.floor(f / 3)) % modos.length];
      modo(nome, f, t - BATIDAS_FINAL[i], rng(f * 977 + 5), est);
      em.s *= 1 + 0.04 * Math.exp(-(t - BATIDAS_FINAL[i]) * 12);
    }
  }

  // ── cena: fundo + emblema + textos
  S.setTransform(1, 0, 0, 1, P, P);
  S.globalCompositeOperation = 'source-over';
  S.fillStyle = est.escuro ? '#000' : FUNDO_GR;
  S.fillRect(-P, -P, W + 2 * P, H + 2 * P);
  if (mostrar) desenharEmblema(S, est.em);
  if (t >= TL.texto) fx.faixas.push(...camadaTexto(t, f, gT, troca));
  S.setTransform(1, 0, 0, 1, 0, 0);

  compor(est.off, est.ganho);

  // ── falhas sobre o quadro
  const ondas = fx.onda > 0 ? faixasOnda(t, caixa(est.em).dTopo, caixa(est.em).dBase, fx.onda) : [];
  deslocar(camM, [...ondas, ...fx.faixas]);
  const r = rng(f * 131 + 17);
  if (fx.borrao) borrar(r, fx.borrao);
  for (const b of fx.blocos) blocoRuido(r, b);
  for (const tn of fx.tintas) tingir(tn.x, tn.y, tn.w, tn.h, tn.cor);
  for (const v of fx.inversoes) inverter(v.x, v.y, v.w, v.h);
  if (fx.negativo) inverter(0, 0, W, H);
  if (fx.poeira) poeira(rng(f * 53 + 3), fx.poeira);
}

// Desenha os textos na cena; devolve as fatias de glitch da zona do texto
function camadaTexto(t, f, gT, troca) {
  const z = 1 + 0.025 * clamp((t - TL.textoFim) / (GAGUEJO[0] - TL.textoFim));
  const zy = (y) => 540 + (y - 540) * z;
  const r = rng(Math.floor(f / 2) * 4099 + 77);

  let g = gT;
  if (t < TL.textoFim) {
    g = Math.max(g, 1 - (t - TL.texto) / (TL.textoFim - TL.texto));
    const b = ultima(t, BATIDAS_TEXTO);
    if (b > 0) g = Math.max(g, 0.7 * Math.exp(-(t - b) * 9));
  }
  let rev1 = clamp((t - TL.texto) / 0.25);
  let rev2 = clamp((t - BATIDAS_TEXTO[0]) / 0.3);
  if (t >= BATIDAS_FINAL[0]) {
    const q = 1 - 0.85 * clamp((t - BATIDAS_FINAL[0]) / 0.8);
    rev1 = Math.min(rev1, q);
    rev2 = Math.min(rev2, q);
  }

  let idx = fraseEm(t);
  if (troca && troca.u < 0.12 && r() > troca.u / 0.12) idx = troca.i - 1;
  const linhas = [
    { txt: TEXTO_1, y: zy(TEXTO.base1), rev: rev1 },
    { txt: FRASES[idx].txt, y: zy(TEXTO.base2), rev: rev2 },
  ];

  Tx.clearRect(0, TEXTO_Y0, W, TEXTO_Y1 - TEXTO_Y0);
  Tx.font = `italic 800 ${Math.round(TEXTO.tam * z * 10) / 10}px Poppins`;
  Tx.textAlign = 'center';
  Tx.textBaseline = 'alphabetic';
  Tx.fillStyle = TEXTO.cor;
  for (const l of linhas) Tx.fillText(l.txt, W / 2, l.y);
  // revelação parcial (fatias apagadas)
  for (const l of linhas) {
    const topo = l.y - 62 * z;
    const fat = 9;
    const hF = (84 * z) / fat;
    for (let j = 0; j < fat; j++) {
      if (r() > l.rev || (g > 0.5 && r() < 0.18 * g)) Tx.clearRect(0, topo + j * hF, W, hF + 1);
    }
  }
  S.drawImage(camTx, 0, TEXTO_Y0, W, TEXTO_Y1 - TEXTO_Y0, 0, TEXTO_Y0, W, TEXTO_Y1 - TEXTO_Y0);
  return g > 0.02 ? faixas(r, Math.round(3 + 8 * g), TEXTO_Y0 + 30, TEXTO_Y1 - 20, 140 * g, 3, 10 + 25 * g) : [];
}

// ───────────────────────── "TV desligando" ─────────────────────────

function linha(y, w, h, a) {
  ctx.globalAlpha = a;
  const gr = ctx.createLinearGradient(0, y - 34, 0, y + 34);
  gr.addColorStop(0, 'rgba(150,180,255,0)');
  gr.addColorStop(0.5, 'rgba(200,220,255,0.38)');
  gr.addColorStop(1, 'rgba(150,180,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(W / 2 - w / 2 - 24, y - 34, w + 48, 68);
  ctx.fillStyle = '#fff';
  ctx.fillRect(W / 2 - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = 1;
}

function ponto(x, y, raio, a) {
  const R = raio * 9;
  const gr = ctx.createRadialGradient(x, y, 0, x, y, R);
  gr.addColorStop(0, `rgba(255,255,255,${a})`);
  gr.addColorStop(0.12, `rgba(225,235,255,${a * 0.85})`);
  gr.addColorStop(0.4, `rgba(150,180,255,${a * 0.18})`);
  gr.addColorStop(1, 'rgba(150,180,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
}

function desligar(u) {
  if (u < 0.12) {
    F.globalCompositeOperation = 'copy';
    F.drawImage(tela, 0, 0);
    F.globalCompositeOperation = 'source-over';
    const p = easeIn(u / 0.12);
    const h = H * lerp(1, 0.006, p);
    const w = W * lerp(1, 1.06, p);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(camF, (W - w) / 2, 540 - h / 2, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = p;
    ctx.drawImage(camF, (W - w) / 2, 540 - h / 2, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    linha(540, w * 0.75, 2 + 4 * p, p * 0.85);
  } else if (u < 0.26) {
    const p = easeIn((u - 0.12) / 0.14);
    linha(540, lerp(W * 0.9, 8, p), lerp(5, 3, p), 1);
  } else if (u < 0.75) {
    const p = (u - 0.26) / 0.49;
    ponto(W / 2, 540, lerp(5, 1.6, p), 1 - p);
  }
}

// ───────────────────────── início / prévia ─────────────────────────

async function iniciar() {
  await document.fonts.load(`italic 800 ${TEXTO.tam}px Poppins`, TEXTO_1);
  if (!document.fonts.check(`italic 800 ${TEXTO.tam}px Poppins`, TEXTO_1)) {
    console.warn('Fonte Poppins não carregou');
  }
  ARTE = criarArte();
  camE = await prepararEmblema();
  FUNDO_GR = S.createRadialGradient(960, 470, 0, 960, 470, 1150);
  FUNDO_GR.addColorStop(0, FUNDO.centro);
  FUNDO_GR.addColorStop(0.5, '#f1f2f4');
  FUNDO_GR.addColorStop(1, FUNDO.borda);
  window.__duration = DURACAO;
  window.__fps = FPS;
  window.__seek = (t) => quadro(t);
  window.__frame = (t, tipo = 'image/jpeg', q = 0.95) => {
    quadro(t);
    return tela.toDataURL(tipo, q);
  };
  const params = new URLSearchParams(location.search);
  const t0 = parseFloat(params.get('t') || '0');
  quadro(t0);
  window.__ready = true;
  if (params.has('render')) {
    document.body.classList.add('render');
    return;
  }
  previa(t0);
}

function previa(t0) {
  const som = document.getElementById('som');
  const botao = document.getElementById('play');
  const pos = document.getElementById('pos');
  const rotulo = document.getElementById('tempo');
  pos.max = DURACAO;
  let tocando = false;
  let t = t0;
  let inicio = 0;
  const mostrar = () => {
    quadro(t);
    pos.value = t;
    rotulo.textContent = `${t.toFixed(2).replace('.', ',')} s · quadro ${Math.round(t * FPS)}/${DURACAO * FPS}`;
  };
  const passo = (agora) => {
    if (!tocando) return;
    t = som.readyState >= 2 && !som.paused ? som.currentTime : (agora - inicio) / 1000;
    if (t >= DURACAO) {
      t = DURACAO - 1 / FPS;
      parar();
    }
    mostrar();
    requestAnimationFrame(passo);
  };
  const parar = () => {
    tocando = false;
    som.pause();
    botao.textContent = '▶ Tocar';
  };
  const tocar = () => {
    if (t >= DURACAO - 0.05) t = 0;
    tocando = true;
    som.currentTime = t;
    som.play().catch(() => {});
    inicio = performance.now() - t * 1000;
    botao.textContent = '❚❚ Pausar';
    requestAnimationFrame(passo);
  };
  botao.onclick = () => (tocando ? parar() : tocar());
  pos.oninput = () => {
    t = parseFloat(pos.value);
    if (tocando) som.currentTime = t;
    mostrar();
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      botao.click();
    }
  });
  mostrar();
}

iniciar();
