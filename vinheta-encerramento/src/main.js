// Vinheta de encerramento — 4 Anos RVA (versão longa)
// Recriação da referência glitch: logo RVA branco/prateado surge no meio de
// falhas digitais (RGB separado, fatias deslocadas, borrões, blocos de ruído),
// assenta, sobe, e os textos entram. Versão longa: parte parada com trocas de
// frase, "4 Anos de RVA!" com o triângulo nas cores oficiais, e desligamento.
import {
  W, H, FPS, DURACAO, TEXTO_1, FRASES, BATIDAS_INTRO, BATIDAS_TEXTO, MICRO_GLITCH,
  GAGUEJO, BATIDAS_FINAL, TL, LOGO, TEXTO,
} from './config.js';
import { criarArte, REG, CENTRO, LARG_VIS, STRIPES } from './logo.js';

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
const [camL, L] = mk(W, H); // camada do logo
const [camT, T] = mk(W, H); // camada do texto
const [camX, X] = mk(W, H); // texto já deslocado
const [camF, F] = mk(W, H); // cópia do quadro para o "desligar"
const CW = 1200;
const CHh = 820;
const PAD = 60;
const [camC, C] = mk(CW, CHh);
const CANAIS = [mk(CW, CHh), mk(CW, CHh), mk(CW, CHh)];
const CORES = ['#ff0000', '#00ff00', '#0000ff'];
const AZUIS = ['#2d4dff', '#1a2cff', '#3fa8ff', '#5d7bff', '#0f1fa8'];
const TEXTO_Y0 = 640;
const TEXTO_Y1 = 1000;
let ARTE = null;

const S_GLITCH = LOGO.glitch.larg / LARG_VIS;
const S_FINAL = LOGO.final.larg / LARG_VIS;
const FESTA = FRASES.find((f) => f.festa);

// ───────────────────────── desenho do logo ─────────────────────────

function canalizar(w, h) {
  for (let i = 0; i < 3; i++) {
    // Fundo preto opaco: o canal é somado ('lighter') sobre preto, então não
    // precisa de transparência — e evita um halo claro nas bordas antisserrilhadas.
    const g = CANAIS[i][1];
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.drawImage(camC, 0, 0, w, h, 0, 0, w, h);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = CORES[i];
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }
}

// lg = { s, cx, cy, partes:{R,T,A:{v,dx,dy}}, off:[[dx,dy]×3], ganho? }
function desenharLogo(g, lg) {
  const { s, cx, cy, partes, off } = lg;
  const w = Math.ceil(REG.w * s);
  const h = Math.ceil(REG.h * s);
  const cw = Math.min(CW, w + 2 * PAD);
  const ch = Math.min(CHh, h + 2 * PAD);
  C.globalCompositeOperation = 'source-over';
  C.clearRect(0, 0, cw, ch);
  for (const k of ['R', 'T', 'A']) {
    const p = partes[k];
    if (!p || p.oculto) continue;
    C.drawImage(ARTE[p.v][k], PAD + (p.dx || 0), PAD + (p.dy || 0), w, h);
  }
  canalizar(cw, ch);
  const x0 = cx - (CENTRO.x - REG.x) * s - PAD;
  const y0 = cy - (CENTRO.y - REG.y) * s - PAD;
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const gi = lg.ganho ? lg.ganho[i] : 1;
    if (gi <= 0) continue;
    g.globalAlpha = gi;
    g.drawImage(CANAIS[i][0], 0, 0, cw, ch, x0 + off[i][0], y0 + off[i][1], cw, ch);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// Limites do logo na tela (px), a partir das unidades do desenho original
function caixa(lg) {
  const u = (x, y) => [lg.cx + (x - CENTRO.x) * lg.s, lg.cy + (y - CENTRO.y) * lg.s];
  const [esq, topo] = u(27, 107);
  const [dir, base] = u(465, 382);
  const [triE, triTopo] = u(130, 124);
  const [triD, apice] = u(374, 377);
  const [triC] = u(252, 0);
  return { esq, dir, topo, base, triE, triD, triTopo, apice, triC };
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

function deslocar(g, src, lista, y0 = 0, y1 = H) {
  g.drawImage(src, 0, y0, W, y1 - y0, 0, y0, W, y1 - y0);
  g.fillStyle = '#000';
  for (const f of lista) {
    if (f.y + f.h < y0 || f.y > y1) continue;
    g.fillRect(0, f.y, W, f.h);
    g.drawImage(src, 0, f.y, W, f.h, f.dx, f.y, W, f.h);
  }
}

function tingir(g, x, y, w, h, cor) {
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = cor;
  g.fillRect(x, y, w, h);
  g.globalCompositeOperation = 'source-over';
}

function borrar(r, src, b) {
  for (let i = 0; i < b.n; i++) {
    const h = Math.round(6 + r() * 46);
    const y = Math.round(b.y0 + r() * (b.y1 - b.y0 - h));
    const sx = Math.round(b.x0 + r() * (b.x1 - b.x0));
    const len = Math.round(60 + r() * 280);
    const dx = r() < 0.6 ? sx - len : sx;
    ctx.drawImage(src, sx, y, 3, h, dx, y, len, h);
    if (r() < b.tinta) tingir(ctx, dx, y, len, h, escolha(r, AZUIS));
  }
}

function blocoRuido(r, x, y, w, h, cores, dens) {
  for (let yy = Math.round(y); yy < y + h; yy += 3) {
    let xx = x + r() * 12;
    while (xx < x + w) {
      const len = 3 + r() * 46;
      if (r() < dens) {
        ctx.fillStyle = escolha(r, cores);
        ctx.fillRect(Math.round(xx), yy, Math.round(Math.min(len, x + w - xx)), r() < 0.3 ? 3 : 2);
      }
      xx += len;
    }
  }
}

function poeira(r, n) {
  const cores = ['#ff3d7f', '#3dffd5', '#4b6bff', '#ffffff', '#ffe14b'];
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = 0.35 + 0.65 * r();
    ctx.fillStyle = escolha(r, cores);
    const sz = 1 + Math.floor(r() * 3);
    ctx.fillRect(Math.round(W * (0.12 + 0.76 * r())), Math.round(H * (0.08 + 0.84 * r())), sz, sz);
  }
  ctx.globalAlpha = 1;
}

// ───────────────────────── roteiro ─────────────────────────

// Abertura glitch (segundos da versão longa; a trilha repete o glitch 1,32–2,32)
const INTRO = [
  [0.00, 'preto', 0],
  [0.20, 'mini', 0.31],
  [0.27, 'contornoRGB', 1.10],
  [0.33, 'blocos', 1.50],
  [0.52, 'invertido', 1.70],
  [0.82, 'faixas', S_GLITCH],
  [1.01, 'onda', S_GLITCH],
  [1.32, 'blocos', S_GLITCH],
  [1.52, 'contornoRGB', S_GLITCH],
  [1.82, 'inverso', S_GLITCH],
  [2.01, 'ondaAmarela', S_GLITCH],
  [2.32, 'borrao', S_GLITCH],
  [2.57, 'dividido', S_GLITCH],
  [2.84, 'fatias', S_GLITCH],
  [3.10, 'assentando', S_GLITCH],
];

const partesBase = (v = 'mono') => ({ R: { v }, T: { v }, A: { v } });
const offH = (k, kg = 0.4) => [[-k, 0], [-k * kg, 0], [k, 0]];
const ultima = (t, lista) => lista.reduce((b, x) => (x <= t ? x : b), -99);

function fraseEm(t) {
  let idx = 0;
  FRASES.forEach((f, i) => { if (f.t <= t) idx = i; });
  return idx;
}

function modoIntro(nome, t, u, r, lg, fx) {
  const cx = caixa(lg);
  const zona = [cx.topo - 40, cx.base + 40];
  switch (nome) {
    case 'mini':
      lg.ganho = [0.12, 0.3, 1];
      lg.off = [[0, 0], [0, 0], [0, 0]];
      lg.cx += (r() - 0.5) * 6;
      fx.poeira = 18;
      break;
    case 'contornoRGB': {
      const k = (1.4 + r() * 1.2) * (lg.s / S_GLITCH + 0.4);
      lg.partes = partesBase('contorno');
      if (r() < 0.3) lg.partes.T.v = 'mono';
      lg.off = [[-7 * k, -3 * k], [5 * k, 2 * k], [9 * k, -2 * k]];
      fx.faixas = faixas(r, 3, ...zona, 25);
      fx.poeira = 12;
      break;
    }
    case 'blocos': {
      lg.partes.T.dx = (r() - 0.5) * 16;
      lg.off = offH(5 + r() * 4);
      const dens = u < 0.12 ? 0.75 : 0.3 * r();
      const larg = 150 * lg.s * (0.6 + 0.4 * r());
      blocoFx(fx, cx.triC - larg / 2, cx.topo - 60 * lg.s, larg, 100 * lg.s, dens);
      blocoFx(fx, cx.triC - larg * 0.35, cx.apice - 30 * lg.s, larg * 0.7, 90 * lg.s, dens);
      fx.faixas = faixas(r, 4, ...zona, 30);
      fx.poeira = 8;
      break;
    }
    case 'invertido': {
      lg.partes = partesBase('contorno');
      lg.partes.T = { v: 'mono', dx: (r() - 0.5) * 24, dy: (r() - 0.5) * 12 };
      const k = 1 + r();
      lg.off = [[-7 * k, 0], [-4 * k, 0], [3 * k, 0]];
      fx.faixas = faixas(r, 5, ...zona, 40);
      break;
    }
    case 'faixas':
      lg.partes = partesBase('contorno');
      lg.partes.T.v = 'mono';
      lg.off = offH(4, 0.3);
      fx.faixas = faixas(r, 10, ...zona, 90, 10, 80);
      break;
    case 'onda':
      lg.partes = partesBase('contorno');
      lg.partes.T.v = 'mono';
      lg.off = offH(3, 0.3);
      fx.onda = 9 + 6 * r();
      fx.faixas = faixas(r, 2, ...zona, 30);
      break;
    case 'inverso':
      lg.off = offH(5);
      fx.faixas = faixas(r, 6, ...zona, 60);
      for (let i = 0; i < 2 + Math.floor(r() * 2); i++) {
        const h = 10 + r() * 50;
        fx.inversoes.push({ x: cx.esq - 20, y: cx.topo + r() * (cx.base - cx.topo - h), w: cx.dir - cx.esq + 40, h });
      }
      break;
    case 'ondaAmarela':
      lg.partes = partesBase('contorno');
      lg.partes.T.v = 'amarelo';
      lg.off = offH(4, 0.3);
      fx.onda = 12 + 6 * r();
      break;
    case 'borrao':
      lg.partes = { R: { v: 'mono' }, T: { v: u > 0.08 && u < 0.2 ? 'amarelo' : 'mono' }, A: { v: 'contorno' } };
      lg.off = offH(3, 0.3);
      fx.borrao = { x0: cx.esq, x1: cx.triE + 40 * lg.s, y0: cx.topo, y1: cx.base, n: 9, tinta: 0.55 };
      fx.faixas = faixas(r, 3, ...zona, 40);
      break;
    case 'dividido':
      lg.partes = { R: { v: 'mono' }, T: { v: 'contorno' }, A: { v: 'contorno' } };
      lg.off = offH(4, 0.3);
      for (let i = 0; i < 4; i++) {
        const h = 12 + r() * 50;
        fx.tintas.push({ x: cx.esq - 10, y: cx.topo + r() * (cx.base - cx.topo - h), w: cx.triE - cx.esq + 40 * lg.s, h, cor: escolha(r, AZUIS) });
      }
      fx.faixas = faixas(r, 3, ...zona, 30);
      break;
    case 'fatias':
      lg.off = offH(5);
      fx.faixas = faixas(r, 6, cx.triTopo, cx.apice, 50);
      for (let i = 0; i < 3; i++) {
        const h = 8 + r() * 40;
        fx.tintas.push({ x: cx.triE, y: cx.triTopo + r() * (cx.apice - cx.triTopo - h), w: cx.triD - cx.triE, h, cor: escolha(r, ['#2d4dff', '#9fb4ff', '#c4c4c4']) });
      }
      break;
    case 'assentando': {
      const k = lerp(6, 1.6, clamp(u / 0.3));
      lg.off = [[-k, 0], [-k * 0.45, 0], [k * 0.6, 0]];
      if (r() < 0.5 * (1 - u / 0.3)) fx.faixas = faixas(r, 2, ...zona, 25);
      break;
    }
    default:
      break;
  }
}

function blocoFx(fx, x, y, w, h, dens, cores = AZUIS) {
  fx.blocos.push({ x, y, w, h, dens, cores });
}

// Intensidade de glitch na parte parada / final (0..1)
function intensidade(t) {
  let gL = 0;
  let gT = 0;
  let troca = null;
  // batidas da entrada do texto
  const bt = ultima(t, BATIDAS_TEXTO);
  if (bt > 0) gL = Math.max(gL, 0.35 * Math.exp(-(t - bt) * 12));
  // micro-glitches
  for (const m of MICRO_GLITCH) {
    if (t >= m && t < m + 0.1) { gL = Math.max(gL, 0.3); gT = Math.max(gT, 0.25); }
  }
  // trocas de frase
  for (let i = 1; i < FRASES.length; i++) {
    const f = FRASES[i];
    const D = f.festa ? 0.6 : 0.36;
    if (t >= f.t && t < f.t + D) {
      const g = Math.pow(1 - (t - f.t) / D, 1.4);
      gL = Math.max(gL, g * (f.festa ? 1 : 0.5));
      gT = Math.max(gT, g);
      troca = { i, u: t - f.t, festa: !!f.festa };
    }
  }
  // gaguejo antes do fim
  GAGUEJO.forEach((st, i) => {
    if (t >= st && t < st + 0.07) {
      const k = 0.35 + 0.6 * i / (GAGUEJO.length - 1);
      gL = Math.max(gL, k);
      gT = Math.max(gT, k);
    }
  });
  // final pesado
  if (t >= BATIDAS_FINAL[0]) {
    const b = ultima(t, BATIDAS_FINAL);
    const k = 0.75 + 0.25 * Math.exp(-(t - b) * 8);
    gL = Math.max(gL, k);
    gT = Math.max(gT, k);
  }
  return { gL, gT, troca };
}

// ───────────────────────── quadro ─────────────────────────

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
  const fx = { faixas: [], onda: 0, borrao: null, blocos: [], tintas: [], inversoes: [], poeira: 0 };
  const lg = { s: S_GLITCH, cx: LOGO.glitch.cx, cy: LOGO.glitch.cy, partes: partesBase('mono'), off: offH(1.2) };
  let mostrarLogo = true;
  let gT = 0;
  let troca = null;

  if (t < TL.move) {
    // ── abertura glitch
    let seg = 0;
    INTRO.forEach((s, i) => { if (s[0] <= t) seg = i; });
    const [t0, nome, sc] = INTRO[seg];
    const hb = ultima(t, BATIDAS_INTRO);
    const r = rng(Math.floor(f / 2) * 7919 + seg * 104729 + Math.round(hb * 100));
    if (nome === 'preto') {
      mostrarLogo = false;
      fx.poeira = t > 0.1 ? 6 : 0;
    } else {
      lg.s = sc * (1 + 0.035 * Math.exp(-(t - hb) * 14));
      modoIntro(nome, t, t - t0, r, lg, fx);
    }
  } else {
    // ── logo sobe, textos entram, parte parada e final
    const e = easeInOut(clamp((t - TL.move) / TL.moveDur));
    const z = 1 + 0.025 * clamp((t - TL.textoFim) / (GAGUEJO[0] - TL.textoFim));
    lg.s = lerp(S_GLITCH, S_FINAL, e) * z;
    lg.cy = 540 + (lerp(LOGO.glitch.cy, LOGO.final.cy, e) - 540) * z;
    if (FESTA && t >= FESTA.t + 0.45) lg.partes.T.v = 'cor';
    const kf = lerp(3, 1.1, clamp((t - TL.move) / 0.9));
    lg.off = [[-kf, 0], [-kf * 0.4, 0], [kf * 0.8, 0]];

    const it = intensidade(t);
    gT = it.gT;
    troca = it.troca;
    let gL = it.gL;
    if (t < TL.move + 0.25) gL = Math.max(gL, 0.45 * (1 - (t - TL.move) / 0.25));
    const r = rng(Math.floor(f / 2) * 6151 + 31337);
    const cx = caixa(lg);
    const zona = [cx.topo - 30, cx.base + 30];

    if (gL > 0.02) {
      fx.faixas = faixas(r, Math.round(2 + 8 * gL), ...zona, 90 * gL, 4, 20 + 50 * gL);
      const k = kf + 10 * gL * (0.5 + r());
      lg.off = [[-k, (r() - 0.5) * 6 * gL], [-kf * 0.4, 0], [k, (r() - 0.5) * 6 * gL]];
      if (r() < gL * 0.6) {
        const h = 10 + r() * 40;
        fx.tintas.push({ x: cx.esq - 10, y: cx.topo + r() * (cx.base - cx.topo - h), w: cx.dir - cx.esq + 20, h, cor: escolha(r, AZUIS) });
      }
      if (gL > 0.55 && r() < 0.45) { lg.partes.R.v = 'contorno'; lg.partes.A.v = 'contorno'; }
      if (gL > 0.7 && r() < 0.35) fx.onda = 10 * gL;
      if (gL > 0.7 && r() < 0.3) fx.borrao = { x0: cx.esq, x1: cx.dir, y0: cx.topo, y1: cx.base, n: 5, tinta: 0.5 };
    }

    // "4 Anos de RVA!": o triângulo pisca entre variantes e assume as cores oficiais
    if (troca && troca.festa) {
      lg.s *= 1 + 0.06 * Math.exp(-troca.u * 8);
      if (troca.u < 0.45) lg.partes.T.v = escolha(r, ['cor', 'mono', 'contorno', 'cor', 'amarelo']);
      if (troca.u < 0.3) {
        const larg = 150 * lg.s;
        blocoFx(fx, cx.triC - larg / 2, cx.topo - 50 * lg.s, larg, 80 * lg.s, 0.6 * (1 - troca.u / 0.3), STRIPES);
        blocoFx(fx, cx.triC - larg * 0.35, cx.apice - 20 * lg.s, larg * 0.7, 70 * lg.s, 0.6 * (1 - troca.u / 0.3), STRIPES);
      }
    }

    // final pesado: alterna modos da abertura
    if (t >= BATIDAS_FINAL[0]) {
      const modos = ['contornoRGB', 'onda', 'borrao', 'inverso', 'faixas'];
      const i = BATIDAS_FINAL.filter((b) => b <= t).length - 1;
      const nome = modos[(i + Math.floor(f / 3)) % modos.length];
      const r2 = rng(f * 977 + 5);
      modoIntro(nome, t, t - BATIDAS_FINAL[i], r2, lg, fx);
      lg.s *= 1 + 0.04 * Math.exp(-(t - BATIDAS_FINAL[i]) * 12);
    }
  }

  // ── camada do logo
  if (mostrarLogo) {
    L.fillStyle = '#000';
    L.fillRect(0, 0, W, H);
    desenharLogo(L, lg);
    const lista = fx.onda > 0 ? [...faixasOnda(t, caixa(lg).topo - 20, caixa(lg).base + 20, fx.onda), ...fx.faixas] : fx.faixas;
    deslocar(ctx, camL, lista);
    const r = rng(f * 131 + 17);
    if (fx.borrao) borrar(r, camL, fx.borrao);
    for (const b of fx.blocos) blocoRuido(r, b.x, b.y, b.w, b.h, b.cores, b.dens);
    for (const tn of fx.tintas) tingir(ctx, tn.x, tn.y, tn.w, tn.h, tn.cor);
    if (fx.inversoes.length) {
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#fff';
      for (const v of fx.inversoes) ctx.fillRect(v.x, v.y, v.w, v.h);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  // ── textos
  if (t >= TL.texto) camadaTexto(t, f, gT, troca);

  if (fx.poeira) poeira(rng(f * 53 + 3), fx.poeira);
}

function camadaTexto(t, f, gT, troca) {
  const z = 1 + 0.025 * clamp((t - TL.textoFim) / (GAGUEJO[0] - TL.textoFim));
  const zy = (y) => 540 + (y - 540) * z;
  const r = rng(Math.floor(f / 2) * 4099 + 77);

  // entrada dos textos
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

  // frase da 2ª linha (na troca, alterna entre a antiga e a nova por alguns quadros)
  let idx = fraseEm(t);
  if (troca && troca.u < 0.12 && r() > troca.u / 0.12) idx = troca.i - 1;
  const linhas = [
    { txt: TEXTO_1, y: zy(TEXTO.base1), rev: rev1 },
    { txt: FRASES[idx].txt, y: zy(TEXTO.base2), rev: rev2 },
  ];

  const k = 1 + 14 * g;
  const off = [[-k, (r() - 0.5) * 4 * g], [0, 0], [k, (r() - 0.5) * 4 * g]];
  T.fillStyle = '#000';
  T.fillRect(0, TEXTO_Y0, W, TEXTO_Y1 - TEXTO_Y0);
  T.font = `italic 800 ${Math.round(TEXTO.tam * z * 10) / 10}px Poppins`;
  T.textAlign = 'center';
  T.textBaseline = 'alphabetic';
  T.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    T.fillStyle = CORES[i];
    for (const l of linhas) T.fillText(l.txt, W / 2 + off[i][0], l.y + off[i][1]);
  }
  T.globalCompositeOperation = 'source-over';

  X.fillStyle = '#000';
  X.fillRect(0, TEXTO_Y0, W, TEXTO_Y1 - TEXTO_Y0);
  const lista = g > 0.02 ? faixas(r, Math.round(3 + 8 * g), TEXTO_Y0 + 80, TEXTO_Y1 - 60, 140 * g, 3, 10 + 25 * g) : [];
  deslocar(X, camT, lista, TEXTO_Y0, TEXTO_Y1);
  if (g > 0.15) {
    for (let i = 0; i < 1 + Math.floor(r() * 3 * g); i++) {
      const h = 6 + r() * 22;
      tingir(X, 0, TEXTO_Y0 + 90 + r() * 220, W, h, escolha(r, AZUIS));
    }
  }
  // revelação parcial (fatias apagadas)
  X.fillStyle = '#000';
  for (const l of linhas) {
    const topo = l.y - 66 * z;
    const fat = 9;
    const hF = (90 * z) / fat;
    for (let j = 0; j < fat; j++) {
      const some = r() > l.rev || (g > 0.5 && r() < 0.18 * g);
      if (some) X.fillRect(0, topo + j * hF, W, hF + 1);
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(camX, 0, TEXTO_Y0, W, TEXTO_Y1 - TEXTO_Y0, 0, TEXTO_Y0, W, TEXTO_Y1 - TEXTO_Y0);
  ctx.globalCompositeOperation = 'source-over';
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
