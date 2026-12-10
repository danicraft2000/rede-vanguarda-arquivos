// Vídeo de orçamento: linha do tempo determinística. window.seek(t) desenha o quadro do
// instante t (segundos); o render.mjs chama seek e tira um print por quadro.
import { TETO, TAXA_99, VINHETAS, NIVEIS, calcular, precoNivel, brl, duracao } from './data.js';
import { Cena3D, V_ESP, A_ESP } from './three3d.js';
import LT from './linha_do_tempo.json' with { type: 'json' };

const R = calcular();
const VANGUARDA = V_ESP + A_ESP + 'NGU' + A_ESP + 'RD' + A_ESP;

// ---------- utilitários ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const eOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmtDur = (s) => s.toFixed(1).replace('.', ',') + ' s';
const num = (v) => Math.round(v).toLocaleString('pt-BR');

function entra(e, t, t0, dur = 0.6, dy = 14, dx = 0) {
  const p = eOut(prog(t, t0, t0 + dur));
  e.style.opacity = p;
  e.style.transform = `translate(${(1 - p) * dx}px, ${(1 - p) * dy}px)`;
  return p;
}
function sai(e, t, t0, dur = 0.4) { if (t >= t0) e.style.opacity = Math.min(+e.style.opacity, 1 - prog(t, t0, t0 + dur)); }

// ícones (SVG em traço, cor do texto)
const IC = {
  cubo: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"><path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9z"/><path d="M3.8 7.6 12 12.2l8.2-4.6M12 12.2v8.8"/></svg>',
  nota: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18.2V5.6l11-2.4v12.4"/><circle cx="6.4" cy="18.2" r="2.6"/><circle cx="17.4" cy="15.6" r="2.6"/><path d="M9 9.4l11-2.4"/></svg>',
  filme: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"><rect x="3" y="8.5" width="18" height="12" rx="1.5"/><path d="M3.4 8.4 19.6 3.6l.9 3.2L4.3 11.6z"/><path d="M8 4.9l2.4 3M13.4 3.4l2.4 3"/></svg>',
  seta: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#9c9c9c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v15M6 13l6 6 6-6"/></svg>',
  ok: '<svg class="chk" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#0aac23"/><path d="M5.8 10.3l2.8 2.8 5.6-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  alerta: '<svg width="14" height="14" viewBox="0 0 20 20"><path d="M10 1.8 19 17.6H1z" fill="#dc3c3d"/><path d="M10 7.2v5" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="14.9" r="1.2" fill="#fff"/></svg>',
};

// ---------- estrutura ----------
const palco = $('#palco');
const fundo = $('#fundo');
const gl = $('#gl');
const flash = $('#flash');
const moldura = $('#moldura');
const CENAS = [];

function cena(id, [ini, fim], { capitulo, fadeIn = 0.5, fadeOut = 0.45 } = {}) {
  const base = el(`<div class="cena" id="c-${id}"></div>`);
  const sobre = el(`<div class="cena" id="c-${id}-sobre" style="z-index:6"></div>`);
  palco.append(base, sobre);
  const c = { id, ini, fim, base, sobre, capitulo, fadeIn, fadeOut, atualizar: () => {} };
  CENAS.push(c);
  return c;
}

// fundo animado
fundo.append(
  el('<div class="brilho" id="b1"></div>'), el('<div class="brilho" id="b2"></div>'), el('<div class="brilho" id="b3"></div>'),
  el('<div class="piramides"></div>'), el('<div class="vinheta-escura"></div>'),
);
function atualizarFundo(t) {
  const forca = clamp(Math.min(prog(t, 12.6, 14), 1 - prog(t, 179.4, 181)));
  const brilhos = $$('.brilho', fundo);
  brilhos.forEach((b, i) => {
    const hue = (t * 6 + i * 120) % 360;
    const x = 480 + Math.sin(t * 0.07 + i * 2.1) * 360 - 380;
    const y = 270 + Math.cos(t * 0.05 + i * 1.7) * 200 - 380;
    b.style.background = `radial-gradient(closest-side, hsla(${hue},90%,55%,${0.2 * forca}), hsla(${hue},90%,50%,0) 100%)`;
    b.style.transform = `translate(${x}px, ${y}px)`;
  });
  const pir = $('.piramides', fundo);
  pir.style.opacity = 0.9 * forca;
  pir.style.transform = `translate(${(t * 3) % 22}px, ${(t * 1.5) % 22}px)`;
}

// moldura (selo + capítulo)
moldura.append(el(`<div class="selo"><span class="barra"></span>VINHETAS 2004 · RECRIAÇÃO 3D · ORÇAMENTO</div>`), el('<div class="capitulo"></div>'));
const CAPS = [];
function atualizarMoldura(t) {
  const a = clamp(Math.min(prog(t, 13.3, 14.0), 1 - prog(t, 179.2, 179.8)));
  moldura.style.opacity = a;
  const cap = CAPS.find((c) => t >= c.ini && t < c.fim);
  const capEl = $('.capitulo', moldura);
  if (cap) {
    capEl.innerHTML = `<b>${String(cap.n).padStart(2, '0')}</b> / ${String(CAPS.length).padStart(2, '0')} · ${cap.nome}`;
    capEl.style.opacity = Math.min(prog(t, cap.ini + 0.15, cap.ini + 0.6), 1 - prog(t, cap.fim - 0.45, cap.fim));
  } else capEl.style.opacity = 0;
}

// ---------- 3D ----------
let cena3d = null;
const modo3D = { tipo: null };

// =====================================================================
// 1. ABERTURA (3D: paredão de pirâmides -> letras cromadas VAN GUAR DA)
// =====================================================================
{
  const c = cena('abertura', LT.cenas.abertura, { fadeIn: 0.8, fadeOut: 0.6 });
  c.sobre.append(el(`<div class="bloco">
      <div class="kicker">Projeto · Animação 3D + trilhas sonoras</div>
      <div class="titulo cromo">RECRIAÇÃO DAS VINHETAS DE 2004</div>
      <div class="sub">Orçamento e plano de produção pelo 99Freelas · teto: Prêmio Empreenda Senac</div>
    </div>`));
  const [k, ti, su] = $$('.bloco > *', c.sobre);
  c.atualizar = (t) => {
    const T0 = LT.flash;
    modo3D.tipo = t < T0 + 0.2 ? 'paredao' : 'letras';
    modo3D.t = modo3D.tipo === 'paredao' ? t : t - LT.letras_montam[0];
    modo3D.opts = { variante: 'empilhado', alvoY: 0.42, dist: 8.6 };
    flash.style.opacity = t < T0 ? eOut(prog(t, T0 - 0.35, T0)) : 1 - prog(t, T0, T0 + 0.7);
    entra(k, t, 7.6); entra(ti, t, 7.9, 0.8, 18); entra(su, t, 8.4);
  };
}

// =====================================================================
// 2. ACERVO (montagem do original + grade das 20)
// =====================================================================
{
  const c = cena('acervo', LT.cenas.acervo);
  const partA = el(`<div class="parte">
      <div class="cab" style="position:absolute;left:48px;top:58px;width:360px">
        <div class="kicker">O acervo</div>
        <div class="titulo cromo">As vinhetas<br>de 2004</div>
        <div class="sub" style="font-size:14px">Gravação original em 480p (4:3) com as 20 vinhetas: ${Math.floor(R.duracaoTotal / 60)}min${String(Math.round(R.duracaoTotal % 60)).padStart(2, '0')}s de abertura, programas e encerramento.</div>
      </div>
      <div class="tv" style="left:452px;top:86px;width:460px;height:345px"><img id="clip" alt=""><div class="linhas"></div><div class="reflexo"></div></div>
      <div class="tv-rotulo" style="left:452px;top:446px;width:460px"><span class="nome" id="clip-nome"></span><span class="tag"><span class="ao-vivo"></span>ORIGINAL · 2004 · 480p</span></div>
    </div>`);
  const partB = el(`<div class="parte">
      <div class="cab" style="position:absolute;left:48px;top:58px;width:230px">
        <div class="kicker">O acervo</div>
        <div class="titulo cromo" style="font-size:34px">20 vinhetas para recriar</div>
        <div class="numeros" style="position:static;flex-direction:column;gap:16px;margin-top:26px">
          <div class="stat"><div class="v">20</div><div class="r">vinhetas no total</div></div>
          <div class="stat"><div class="v">${Math.floor(R.duracaoTotal / 60)}min${String(Math.round(R.duracaoTotal % 60)).padStart(2, '0')}s</div><div class="r">de animação somadas</div></div>
          <div class="stat"><div class="v">480p → HD</div><div class="r">do 4:3 analógico ao Full HD 16:9</div></div>
        </div>
      </div>
      <div class="grade" style="left:300px;top:64px;width:612px;gap:8px 8px"></div>
    </div>`);
  const grade = $('.grade', partB);
  for (const v of VINHETAS) {
    grade.append(el(`<div class="mini"><img src="assets/ref/thumbs/v${String(v.n).padStart(2, '0')}.jpg" style="height:85px" alt=""><div class="leg"><b>${String(v.n).padStart(2, '0')}</b>${v.nome}<i>${fmtDur(duracao(v))}</i></div></div>`));
  }
  c.base.append(partA, partB);
  const clip = $('#clip', partA), clipNome = $('#clip-nome', partA);
  const cabA = $$('.cab > *', partA), tv = $('.tv', partA), rot = $('.tv-rotulo', partA);
  const cabB = $$('.cab > *', partB), minis = $$('.mini', partB);
  c.atualizar = (t) => {
    const fimA = LT.montagem.at(-1).ini + LT.montagem.at(-1).dur;
    partA.style.display = t < fimA ? '' : 'none';
    partB.style.display = t >= fimA - 0.4 ? '' : 'none';
    partA.style.opacity = 1 - prog(t, fimA - 0.4, fimA);
    cabA.forEach((e, i) => entra(e, t, 13.3 + i * 0.25));
    entra(tv, t, 13.2, 0.5, 0); entra(rot, t, 13.5);
    const m = LT.montagem.find((x) => t >= x.ini && t < x.ini + x.dur) || (t < LT.montagem[0].ini ? LT.montagem[0] : LT.montagem.at(-1));
    const f = clamp(Math.floor((t - m.ini) * 30) + 1, 1, Math.round(m.dur * 30));
    const src = `assets/ref/clips/${m.nome}/f_${String(f).padStart(4, '0')}.jpg`;
    if (!clip.src.endsWith(src)) clip.src = src;
    const v = VINHETAS[m.n - 1];
    clipNome.textContent = `${String(v.n).padStart(2, '0')} · ${v.nome}`;
    // parte B
    partB.style.opacity = prog(t, fimA - 0.4, fimA + 0.1);
    cabB.forEach((e, i) => entra(e, t, fimA + 0.1 + i * 0.2));
    minis.forEach((e, i) => {
      const p = eOut(prog(t, fimA + 0.3 + i * 0.07, fimA + 0.75 + i * 0.07));
      e.style.opacity = p; e.style.transform = `scale(${0.9 + 0.1 * p})`;
    });
  };
  c.imagens = () => [clip];
}

// =====================================================================
// 3. A IDEIA
// =====================================================================
const RECT_DEPOIS = { x: 532, y: 290, w: 380, h: 186 };
{
  const c = cena('ideia', LT.cenas.ideia);
  c.base.append(el(`<div class="cab">
      <div class="kicker">A ideia</div>
      <div class="titulo cromo" style="font-size:32px">Recriação fiel,<br>quadro a quadro</div>
      <div class="sub" style="font-size:14px;max-width:440px">Refazer cada vinheta do zero, seguindo o original quadro a quadro: mesmos movimentos, cortes e duração.</div>
    </div>`));
  c.base.append(el(`<div class="pilares">
      <div class="pilar cartao"><div class="ic">${IC.cubo}</div><div><h3>Animação 3D + render</h3><p>Modelagem, materiais cromados, luz e câmera fiéis: motion 3D ultra-realista.</p></div></div>
      <div class="pilar cartao"><div class="ic">${IC.nota}</div><div><h3>Trilhas fielmente recriadas</h3><p>Melodia, timbres e efeitos refeitos nota por nota, no tempo exato da imagem.</p></div></div>
      <div class="pilar cartao"><div class="ic">${IC.filme}</div><div><h3>Acabamento quase cinematográfico</h3><p>Full HD 16:9 com área segura 4:3, motion blur e profundidade de campo.</p></div></div>
    </div>`));
  c.base.append(el(`<div class="antes-depois">
      <div class="quadro antes"><img src="assets/ref/thumbs/v07.jpg" alt=""></div>
      <div class="seta">${IC.seta}</div>
      <div class="quadro depois"></div>
    </div>`));
  c.sobre.append(el(`<div style="position:absolute;left:542px;top:80px" class="rot-a"><span class="rot" style="position:static;display:inline-block;font-family:AGB;font-size:10px;letter-spacing:.16em;padding:5px 8px;border-radius:4px;background:rgba(0,0,0,.65)">2004 · ORIGINAL 480p</span></div>`));
  c.sobre.append(el(`<div style="position:absolute;left:542px;top:300px" class="rot-d"><span style="display:inline-block;font-family:AGB;font-size:10px;letter-spacing:.16em;padding:5px 8px;border-radius:4px;background:rgba(0,0,0,.65)">RECRIAÇÃO 3D · CONCEITO</span></div>`));
  const cab = $$('.cab > *', c.base), pil = $$('.pilar', c.base);
  const [qa, seta, qd] = $$('.antes-depois > *', c.base);
  const ra = $('.rot-a', c.sobre), rd = $('.rot-d', c.sobre);
  c.atualizar = (t) => {
    cab.forEach((e, i) => entra(e, t, 33.3 + i * 0.25));
    pil.forEach((e, i) => entra(e, t, 34.3 + i * 0.45, 0.6, 0, -18));
    entra(qa, t, 35.0, 0.6, 10); entra(ra, t, 35.3, 0.4, 6);
    entra(seta, t, 35.7, 0.5, -8);
    entra(qd, t, 36.0, 0.6, 10); entra(rd, t, 36.6, 0.4, 6);
    modo3D.tipo = t >= 36.0 ? 'letras' : null;
    modo3D.t = t - LT.letras_montam[1];
    modo3D.opts = { variante: 'empilhado', rect: RECT_DEPOIS, alvoY: 0, dist: 5.9, alpha: +qd.style.opacity };
  };
}

// =====================================================================
// 4. COMO CONTRATAR: 99FREELAS
// =====================================================================
{
  const c = cena('freelas', LT.cenas.freelas, { capitulo: 'CONTRATAÇÃO' });
  c.base.append(el(`<div class="cab">
      <div class="kicker">Contratação</div>
      <div class="titulo cromo">Como contratar pelo 99Freelas</div>
      <div class="sub" style="font-size:14px">Dois projetos na plataforma: um para a animação 3D e outro para as trilhas sonoras.</div>
    </div>`));
  const passos = [
    ['Publicar o projeto', 'Briefing, vídeo de referência e a decupagem das 20 vinhetas.'],
    ['Receber propostas', 'Comparar portfólio de 3D cromado, prazo e avaliações.'],
    ['Contratar com segurança', 'O pagamento fica retido no 99Freelas até a entrega.'],
    ['Entregas e revisões', 'Prévias por etapa, com rodadas de ajuste combinadas.'],
    ['Aprovar e liberar', 'Até 5 dias úteis para liberar o valor ou pedir ajustes.'],
  ];
  c.base.append(el('<div class="trilho"></div>'));
  const box = el('<div class="passos"></div>');
  passos.forEach(([h, p], i) => box.append(el(`<div class="passo cartao"><div class="num cromo">${i + 1}</div><h3>${h}</h3><p>${p}</p></div>`)));
  c.base.append(box);
  c.base.append(el(`<div class="rodape-taxa cartao"><div class="v cromo">Taxa: 5% a 20%</div>
      <p>O 99Freelas soma uma taxa de 5% a 20% (mínimo R$ 10) à oferta do freelancer, conforme o plano dele.
      <b class="esp" style="font-weight:normal;color:#fff">Este orçamento usa o pior caso, 20%, em todos os valores.</b></p></div>`));
  const cab = $$('.cab > *', c.base), ps = $$('.passo', c.base), tr = $('.trilho', c.base), rod = $('.rodape-taxa', c.base);
  c.atualizar = (t) => {
    cab.forEach((e, i) => entra(e, t, 50.3 + i * 0.25));
    tr.style.width = `${864 * eInOut(prog(t, 51.0, 54.0))}px`;
    ps.forEach((e, i) => entra(e, t, 51.2 + i * 0.55, 0.6, 16));
    entra(rod, t, 54.6);
  };
}

// =====================================================================
// 5. O TETO
// =====================================================================
{
  const c = cena('teto', LT.cenas.teto, { capitulo: 'O TETO' });
  c.base.append(el(`<div class="centro">
      <div class="kicker">O limite do projeto</div>
      <div class="heroi cromo"><small>R$</small><span id="heroi-v">0</span></div>
      <div class="sub">Prêmio Empreenda Senac: é o teto de tudo, já com as taxas do 99Freelas.</div>
    </div>`));
  c.base.append(el(`<div class="regua"><div class="trilho-teto"><div class="enche"></div></div><div class="marcas"><span>R$ 0</span><span>R$ 2.000</span><span>R$ 4.000</span><span>R$ 6.000</span><span>R$ 8.750 · 100%</span></div></div>`));
  const [k, hv, sub] = $$('.centro > *', c.base), heroiV = $('#heroi-v', c.base), reg = $('.regua', c.base), enche = $('.enche', c.base);
  c.atualizar = (t) => {
    entra(k, t, 66.3); entra(hv, t, 66.5, 0.5, 10); entra(sub, t, 68.0);
    heroiV.textContent = num(TETO * eOut(prog(t, 66.5, 68.3)));
    entra(reg, t, 68.3);
    enche.style.width = `${100 * eInOut(prog(t, 68.6, 70.4))}%`;
  };
}

// =====================================================================
// 6. OPÇÃO A — PACOTE
// =====================================================================
{
  const c = cena('opcaoA', LT.cenas.opcaoA, { capitulo: 'OPÇÃO A' });
  const A = R.a;
  c.base.append(el(`<div class="cab-opcao">
      <div class="kicker">Opção A</div>
      <div class="titulo"><span class="letra-opcao">A</span><span class="cromo">Pacote completo</span></div>
      <div class="sub" style="font-size:14px">As 20 vinhetas de uma vez, com a mesma equipe e o mesmo kit de assets 3D.</div>
    </div>`));
  const segs = [
    { v: A.anim3d, cor: 'var(--s1)', nome: 'Animação 3D + render das 20' },
    { v: A.trilha, cor: 'var(--s2)', nome: 'Trilhas recriadas + mixagem' },
    { v: A.reserva, cor: 'var(--s3)', nome: 'Reserva técnica (revisões e imprevistos)' },
  ];
  const wrap = el(`<div class="segbar-wrap"><div class="segbar-tit"><span class="t">Como o prêmio se divide</span><span class="s">largura total = ${brl(TETO)} (100%)</span></div><div class="segbar"></div><div class="legenda"></div></div>`);
  const sb = $('.segbar', wrap), lg = $('.legenda', wrap);
  segs.forEach((s) => {
    sb.append(el(`<div class="seg" style="background:${s.cor}"><span>${brl(s.v)}</span></div>`));
    lg.append(el(`<div class="it"><span class="sw" style="background:${s.cor}"></span>${s.nome}</div>`));
  });
  c.base.append(wrap);
  c.base.append(el(`<div class="tiles">
      <div class="tile cartao"><div class="r">Custo médio por vinheta</div><div class="v">${brl(A.porVinheta)}</div><div class="d">${brl(A.subtotal)} ÷ 20 vinhetas</div></div>
      <div class="tile cartao"><div class="r">Vinhetas dentro do prêmio</div><div class="v">20 de 20</div><div class="d">sobram ${brl(A.reserva)} de reserva</div></div>
      <div class="tile cartao"><div class="r">Prazo estimado</div><div class="v">10 semanas</div><div class="d">pago em 3 etapas</div></div>
    </div>`));
  const et = el('<div class="etapas"></div>');
  A.etapas.forEach((e) => et.append(el(`<div class="etapa cartao"><div class="l1"><b>${e.nome.toUpperCase()}</b><span class="v">${brl(e.valor)}</span></div><span class="e">${e.escopo}</span></div>`)));
  c.base.append(et);
  c.base.append(el(`<div class="rodape">Valores finais com a taxa de 20% do 99Freelas: 3D = R$ 5.000 + R$ 1.000 de taxa · trilhas = R$ 1.500 + R$ 300 de taxa.</div>`));
  const cab = $$('.cab-opcao > *', c.base), segEls = $$('.seg', c.base), legIt = $$('.legenda .it', c.base);
  const tit = $('.segbar-tit', c.base), tiles = $$('.tile', c.base), etapas = $$('.etapa', c.base), rod = $('.rodape', c.base);
  const larg = 760 - 2 * (segs.length - 1);
  c.atualizar = (t) => {
    cab.forEach((e, i) => entra(e, t, 74.3 + i * 0.25));
    entra(tit, t, 75.1);
    let t0 = 75.5;
    segs.forEach((s, i) => {
      const d = 0.4 + 0.9 * (s.v / TETO);
      const p = eInOut(prog(t, t0, t0 + d));
      segEls[i].style.width = `${larg * (s.v / TETO) * p}px`;
      segEls[i].firstElementChild.style.opacity = prog(t, t0 + d - 0.1, t0 + d + 0.25);
      entra(legIt[i], t, t0 + 0.2, 0.5, 6);
      t0 += d;
    });
    tiles.forEach((e, i) => entra(e, t, 78.6 + i * 0.3));
    etapas.forEach((e, i) => entra(e, t, 80.2 + i * 0.3));
    entra(rod, t, 81.4, 0.6, 4);
  };
}

// =====================================================================
// 7. OPÇÃO B — UMA POR VEZ (1 ATÉ 20)
// =====================================================================
{
  const c = cena('opcaoB', LT.cenas.opcaoB, { capitulo: 'OPÇÃO B' });
  const B = R.b;
  c.base.append(el(`<div class="cab-opcao">
      <div class="kicker">Opção B</div>
      <div class="titulo"><span class="letra-opcao">B</span><span class="cromo">Uma por vez, de 1 até 20</span></div>
      <div class="sub" style="font-size:14px" id="subB">Cada vinheta vira um projeto avulso no 99Freelas: contrata quando quiser, quantas couberem.</div>
    </div>`));
  // parte 1: níveis
  const exemplos = {
    simples: 'Assinatura VAN GUAR DA (1,6 s)',
    media: 'News, Serviço, Comunidade, Verão, Inverno, Espaço…',
    complexa: 'Abertura, Bom Dia, Esporte, Especial, Motor, Aventura, Viola',
  };
  const niv = el('<div class="niveis"></div>');
  for (const k of ['simples', 'media', 'complexa']) {
    const p = precoNivel(k);
    const q = B.contagem[k];
    niv.append(el(`<div class="nivel cartao"><div class="r">${p.rotulo}</div><div class="v">${brl(p.final)}</div>
      <div class="q">por vinheta · ${q} das 20</div>
      <div class="conta"><span>Animação 3D</span><span>${brl(p.anim3d)}</span><span>Trilha recriada</span><span>${brl(p.trilha)}</span>
      <span>Taxa 99Freelas (20%)</span><span>${brl(p.taxa)}</span><span class="tot">Total</span><span class="tot">${brl(p.final)}</span></div>
      <div class="ex">${exemplos[k]}</div></div>`));
  }
  c.base.append(niv);
  // parte 2: tabela das 20
  const tab = el('<div class="tabela-wrap"></div>');
  for (const metade of [B.avulsas.slice(0, 10), B.avulsas.slice(10)]) {
    const tb = el('<table class="lista"><thead><tr><th>Nº</th><th>Vinheta</th><th class="dur">Duração</th><th>Nível</th><th class="val">Valor</th></tr></thead><tbody></tbody></table>');
    metade.forEach((v) => $('tbody', tb).append(el(`<tr><td class="n">${String(v.n).padStart(2, '0')}</td><td>${v.nome}</td><td class="dur">${fmtDur(duracao(v))}</td><td><span class="pill ${v.nivel}">${NIVEIS[v.nivel].rotulo}</span></td><td class="val">${brl(v.preco)}</td></tr>`)));
    tab.append(tb);
  }
  tab.append(el(`<div class="nota" style="grid-column:1/3;margin-top:-10px;font-size:12px;color:#d5d9e0">Somando as 20 avulsas: <b class="esp" style="font-weight:normal;color:#fff">${brl(B.total)}</b> · ${brl(B.acimaDoTeto)} acima do teto do prêmio.</div>`));
  c.base.append(tab);
  // parte 3: gráfico acumulado
  const W = 864, H = 320, x0 = 66, x1 = W - 12, yT = 50, yB = 258, ymax = 13000;
  const yv = (v) => yB - (yB - yT) * (v / ymax);
  const slot = (x1 - x0) / 20, bw = 24;
  const xb = (i) => x0 + i * slot + (slot - bw) / 2;
  let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  svg += `<text x="0" y="14" style="font-family:AGB;font-size:15px;fill:#efefef">Custo acumulado, vinheta a vinheta (ordem original)</text>`;
  svg += `<text x="0" y="32" style="font-size:11.5px">Cada coluna soma o valor de todas as vinhetas até ela, já com a taxa de 20%</text>`;
  for (const g of [0, 4000, 8000, 12000]) {
    svg += `<line x1="${x0}" x2="${x1}" y1="${yv(g)}" y2="${yv(g)}" stroke="${g ? '#2a2d35' : '#474747'}" stroke-width="1"/>`;
    svg += `<text x="${x0 - 10}" y="${yv(g) + 4}" text-anchor="end" style="font-size:11px;font-variant-numeric:tabular-nums">${g ? 'R$ ' + g / 1000 + ' mil' : 'R$ 0'}</text>`;
  }
  B.avulsas.forEach((v, i) => {
    svg += `<path class="bar" fill="${v.cabe ? '#338ced' : '#dc3c3d'}" d=""/>`;
    svg += `<text x="${xb(i) + bw / 2}" y="${yB + 15}" text-anchor="middle" style="font-size:11px;font-variant-numeric:tabular-nums">${v.n}</text>`;
  });
  svg += `<g id="teto-l"><line x1="${x0}" x2="${x1}" y1="${yv(TETO)}" y2="${yv(TETO)}" stroke="#efefef" stroke-width="1.5"/>`;
  svg += `<text x="${x0 + 4}" y="${yv(TETO) - 7}" style="font-family:AGB;font-size:12px;fill:#efefef">Teto do prêmio · ${brl(TETO)}</text></g>`;
  const chave = (i0, i1, y) => `<path d="M${xb(i0)},${y - 5} V${y} H${xb(i1) + bw} V${y - 5}" fill="none" stroke="#9c9c9c" stroke-width="1"/>`;
  const nOk = B.cabemOrdem, yc = yB + 27;
  svg += `<g id="call14">${chave(0, nOk - 1, yc)}<text x="${(xb(0) + xb(nOk - 1) + bw) / 2}" y="${yc + 17}" text-anchor="middle" style="font-family:AGB;font-size:12.5px;fill:#efefef">${nOk} vinhetas cabem no prêmio · ${brl(B.gastoOrdem)}</text></g>`;
  svg += `<g id="acima">${chave(nOk, 19, yc)}<g transform="translate(${(xb(nOk) + xb(19) + bw) / 2 - 50},${yc + 5})">${IC.alerta}<text x="19" y="11.5" style="font-family:AGB;font-size:12.5px;fill:#efefef">Acima do teto</text></g></g>`;
  svg += `<text id="v20" x="${xb(19) + bw}" y="${yv(B.total) - 8}" text-anchor="end" style="font-family:AGB;font-size:12px;fill:#efefef">${brl(B.total)}</text>`;
  svg += '</svg>';
  const graf = el(`<div class="grafico">${svg}</div>`);
  c.base.append(graf);
  const bars = $$('.bar', graf);
  const barPath = (i, h) => {
    const x = xb(i), r = Math.min(4, h), yTop = yB - h;
    return `M${x},${yB} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + bw - r} Q${x + bw},${yTop} ${x + bw},${yTop + r} V${yB} Z`;
  };
  const cab = $$('.cab-opcao > *', c.base), nivs = $$('.nivel', c.base), linhas = $$('tbody tr', tab), notaT = $('.nota', tab);
  const tetoL = $('#teto-l', graf), call = $('#call14', graf), acima = $('#acima', graf), v20 = $('#v20', graf);
  const sub = $('#subB', c.base);
  const P1 = [98.0, 108.0], P2 = [108.0, 119.2], P3 = [119.2, 134];
  c.atualizar = (t) => {
    cab.forEach((e, i) => entra(e, t, 98.3 + i * 0.25));
    if (t >= P3[0]) sub.textContent = `Na ordem original cabem ${B.cabemOrdem}; escolhendo as mais baratas primeiro, cabem até ${B.maxEscolhendo}.`;
    else if (t >= P2[0]) sub.textContent = 'Preço de cada uma das 20, contratadas separadamente (valores finais com a taxa).';
    else sub.textContent = 'Cada vinheta vira um projeto avulso no 99Freelas: contrata quando quiser, quantas couberem.';
    // parte 1
    niv.style.display = t < P1[1] ? '' : 'none';
    nivs.forEach((e, i) => { entra(e, t, 99.0 + i * 0.35, 0.6, 16); sai(e, t, P1[1] - 0.45); });
    // parte 2
    tab.style.display = t >= P2[0] - 0.05 && t < P2[1] ? '' : 'none';
    linhas.forEach((e, i) => { const j = i % 10; entra(e, t, P2[0] + 0.1 + j * 0.05 + (i >= 10 ? 0.25 : 0), 0.35, 6); sai(e, t, P2[1] - 0.45); });
    entra(notaT, t, P2[0] + 1.2, 0.5, 4); sai(notaT, t, P2[1] - 0.45);
    $$('thead', tab).forEach((e) => { e.style.opacity = Math.min(prog(t, P2[0], P2[0] + 0.3), 1 - prog(t, P2[1] - 0.45, P2[1] - 0.05)); });
    // parte 3
    graf.style.display = t >= P3[0] ? '' : 'none';
    graf.style.opacity = prog(t, P3[0], P3[0] + 0.4);
    const tb0 = P3[0] + 0.8;
    bars.forEach((b, i) => {
      const p = eOut(prog(t, tb0 + i * 0.3, tb0 + i * 0.3 + 0.45));
      const h = (yB - yv(B.avulsas[i].acumulado)) * p;
      b.setAttribute('d', h > 0.2 ? barPath(i, h) : '');
    });
    tetoL.style.opacity = prog(t, P3[0] + 0.3, P3[0] + 0.8);
    const tFim = tb0 + 20 * 0.3;
    call.style.opacity = prog(t, tb0 + B.cabemOrdem * 0.3 + 0.3, tb0 + B.cabemOrdem * 0.3 + 0.8);
    acima.style.opacity = prog(t, tb0 + (B.cabemOrdem + 1) * 0.3 + 0.2, tb0 + (B.cabemOrdem + 1) * 0.3 + 0.7);
    v20.style.opacity = prog(t, tFim + 0.2, tFim + 0.7);
  };
}

// =====================================================================
// 8. COMPARATIVO
// =====================================================================
{
  const c = cena('comparativo', LT.cenas.comparativo, { capitulo: 'COMPARATIVO' });
  const A = R.a, B = R.b;
  c.base.append(el(`<div class="cab"><div class="kicker">Comparativo</div><div class="titulo cromo">Opção A × Opção B</div></div>`));
  const linhas = [
    ['Vinhetas dentro do prêmio', '20 de 20', `${B.cabemOrdem} na ordem original (até ${B.maxEscolhendo})`, 'a'],
    ['Custo das 20 vinhetas', `${brl(A.subtotal)} + ${brl(A.reserva)} de reserva`, `${brl(B.total)} (${brl(B.acimaDoTeto)} acima)`, 'a'],
    ['Custo médio por vinheta', brl(A.porVinheta), brl(B.porVinheta), 'a'],
    ['Prazo estimado', '10 semanas', '1 a 2 semanas por vinheta', 'a'],
    ['Padrão visual e sonoro', 'único: mesma equipe e kit 3D', 'pode variar entre freelancers', 'a'],
    ['Risco e flexibilidade', 'contrato maior (mitigado em 3 etapas)', 'aprova uma antes de seguir', 'b'],
  ];
  const comp = el(`<div class="comp"><div class="linha cab-l"><div></div>
      <div class="col-t"><span class="letra-opcao">A</span><span>Pacote completo<br><small>as 20 de uma vez</small></span></div>
      <div class="col-t"><span class="letra-opcao">B</span><span>Uma por vez<br><small>de 1 até 20</small></span></div></div></div>`);
  linhas.forEach(([cr, a, b, melhor]) => comp.append(el(`<div class="linha"><div class="crit">${cr}</div>
      <div class="cel">${melhor === 'a' ? IC.ok : '<span style="width:18px;flex:0 0 18px"></span>'}<span>${a}</span></div>
      <div class="cel">${melhor === 'b' ? IC.ok : '<span style="width:18px;flex:0 0 18px"></span>'}<span>${b}</span></div></div>`)));
  comp.append(el(`<div class="chave">${IC.ok.replace('class="chk"', 'width="14" height="14"')}<span>melhor opção naquele critério</span></div>`));
  c.base.append(comp);
  const cab = $$('.cab > *', c.base), ls = $$('.comp .linha', c.base), chks = $$('.comp .chk', c.base), chave = $('.chave', c.base);
  c.atualizar = (t) => {
    cab.forEach((e, i) => entra(e, t, 134.3 + i * 0.25));
    ls.forEach((e, i) => entra(e, t, 134.8 + i * 0.4, 0.5, 8));
    chks.forEach((e, i) => { const p = eOut(prog(t, 138.2 + i * 0.18, 138.6 + i * 0.18)); e.style.opacity = p; e.style.transform = `scale(${0.4 + 0.6 * p})`; });
    entra(chave, t, 139.6, 0.5, 4);
  };
}

// =====================================================================
// 9. CRONOGRAMA (opção A)
// =====================================================================
{
  const c = cena('cronograma', LT.cenas.cronograma, { capitulo: 'CRONOGRAMA' });
  const A = R.a;
  c.base.append(el(`<div class="cab"><div class="kicker">Cronograma</div><div class="titulo cromo">Opção A em 10 semanas</div></div>`));
  const filas = [
    ['Seleção no 99Freelas', 'publicar, comparar propostas, contratar', 1, 1, null],
    ['Etapa 1 · kit 3D + piloto', 'decupagem, letras cromadas, 1ª vinheta e trilha', 2, 3, A.etapas[0].valor],
    ['Etapa 2 · vinhetas 2 a 10', '3D e trilhas em paralelo', 4, 6, A.etapas[1].valor],
    ['Etapa 3 · vinhetas 11 a 20', '3D, trilhas e mixagem final', 7, 9, A.etapas[2].valor],
    ['Revisões e entrega', 'masters Full HD + prestação de contas', 10, 10, null],
  ];
  const g = el(`<div class="gantt"><div class="semanas"><div style="text-align:left">SEMANA</div>${Array.from({ length: 10 }, (_, i) => `<div>${i + 1}</div>`).join('')}</div></div>`);
  const pistaW = 864 - 250, sw = pistaW / 10;
  filas.forEach(([n, s, a, b, pag]) => {
    const f = el(`<div class="fila"><div class="nome">${n}<small>${s}</small></div><div class="pista"></div></div>`);
    const p = $('.pista', f);
    for (let i = 1; i < 10; i++) p.append(el(`<div class="grade-v" style="left:${i * sw}px"></div>`));
    p.append(el(`<div class="bar" style="left:${(a - 1) * sw + 3}px;width:0" data-w="${(b - a + 1) * sw - 6}"></div>`));
    if (pag) {
      p.append(el(`<div class="marco" style="left:${b * sw - 10}px"></div>`));
      p.append(el(`<div class="marco-l" style="left:${b * sw + 9}px">${brl(pag)}</div>`));
    }
    g.append(f);
  });
  c.base.append(g);
  c.base.append(el(`<div class="gantt-b cartao" style="display:flex;gap:22px;align-items:center">
      <span style="display:flex;gap:7px;align-items:center;white-space:nowrap"><span style="width:18px;height:10px;border-radius:3px;background:var(--s1)"></span>produção</span>
      <span style="display:flex;gap:7px;align-items:center;white-space:nowrap"><span style="width:10px;height:10px;border-radius:50%;background:#efefef"></span>pagamento liberado</span>
      <span style="color:#c9ced6">Na opção B, cada vinheta leva de 1 a 2 semanas: ${R.b.cabemOrdem} vinhetas somam de ${R.b.cabemOrdem} a ${2 * R.b.cabemOrdem} semanas.</span></div>`));
  const cab = $$('.cab > *', c.base), sem = $('.semanas', c.base), fs = $$('.fila', c.base), bs = $$('.gantt .bar', c.base);
  const ms = $$('.marco', c.base), ml = $$('.marco-l', c.base), nota = $('.gantt-b', c.base);
  c.atualizar = (t) => {
    cab.forEach((e, i) => entra(e, t, 150.3 + i * 0.25));
    entra(sem, t, 150.8, 0.5, 6);
    fs.forEach((e, i) => entra(e, t, 151.0 + i * 0.2, 0.5, 6));
    bs.forEach((e, i) => { e.style.width = `${(+e.dataset.w) * eInOut(prog(t, 151.8 + i * 0.45, 152.5 + i * 0.45))}px`; });
    ms.forEach((e, i) => { const p = eOut(prog(t, 153.6 + i * 0.45, 154.0 + i * 0.45)); e.style.opacity = p; e.style.transform = `scale(${0.3 + 0.7 * p})`; });
    ml.forEach((e, i) => entra(e, t, 153.8 + i * 0.45, 0.4, 0, -6));
    entra(nota, t, 155.6);
  };
}

// =====================================================================
// 10. RECOMENDAÇÃO + PRÓXIMOS PASSOS
// =====================================================================
{
  const c = cena('recomendacao', LT.cenas.recomendacao, { capitulo: 'RECOMENDAÇÃO' });
  const A = R.a;
  c.base.append(el(`<div class="cab"><div class="kicker">Recomendação</div><div class="titulo cromo">O melhor uso do prêmio</div></div>`));
  c.base.append(el(`<div class="reco cartao"><div class="selo-reco">RECOMENDADO</div>
      <h3><span class="cromo">Opção A, em 3 etapas</span></h3>
      <ul>
        <li>Cabe inteira no prêmio: as 20 vinhetas por ${brl(A.subtotal)}, com ${brl(A.reserva)} de reserva.</li>
        <li>Sai ${brl(R.economia)} mais barato que fazer as 20 avulsas (${Math.round(R.economiaPct * 100)}% a menos).</li>
        <li>Começa pela vinheta piloto: se a qualidade não convencer, o risco fica em ${brl(A.etapas[0].valor)} e dá para seguir pela opção B.</li>
      </ul></div>`));
  const passos = ['Aprovar este orçamento', 'Decupar as 20 vinhetas quadro a quadro', 'Publicar os projetos de 3D e trilhas no 99Freelas', 'Escolher os freelancers e iniciar a Etapa 1', 'Prestar contas ao Empreenda Senac'];
  const prox = el(`<div class="proximos"><h4>PRÓXIMOS PASSOS</h4><ol>${passos.map((p, i) => `<li class="cartao"><b>${i + 1}</b><span>${p}</span></li>`).join('')}</ol></div>`);
  c.base.append(prox);
  const cab = $$('.cab > *', c.base), card = $('.reco', c.base), lis = $$('.reco li', c.base), h4 = $('.proximos h4', c.base), its = $$('.proximos li', c.base);
  const tit = $$('.reco .selo-reco, .reco h3', c.base);
  c.atualizar = (t) => {
    cab.forEach((e, i) => entra(e, t, 164.3 + i * 0.25));
    entra(card, t, 164.8, 0.6, 12);
    tit.forEach((e, i) => entra(e, t, 165.0 + i * 0.2, 0.5, 6));
    lis.forEach((e, i) => entra(e, t, 165.6 + i * 0.55, 0.5, 6));
    entra(h4, t, 167.2, 0.5, 6);
    its.forEach((e, i) => entra(e, t, 167.4 + i * 0.3, 0.5, 0, 14));
  };
}

// =====================================================================
// 11. ENCERRAMENTO (3D: VANGUARDA em linha)
// =====================================================================
{
  const c = cena('fim', LT.cenas.fim, { fadeIn: 0.6, fadeOut: 1.4 });
  c.sobre.append(el(`<div class="bloco">
      <div class="kicker">Recriação 3D · Vinhetas 2004</div>
      <div class="sub">Orçamento total: até <b class="esp" style="font-weight:normal;color:#fff">${brl(TETO)}</b> · Prêmio Empreenda Senac · produção via 99Freelas</div>
    </div>`));
  c.sobre.append(el(`<div class="nota">Projeto de fã para preservar a memória da TV: as vinhetas e marcas originais pertencem à Rede ${'<span class="esp">' + VANGUARDA + '</span>'}. Valores estimados; as propostas reais podem variar.</div>`));
  const [k, su] = $$('.bloco > *', c.sobre), nota = $('.nota', c.sobre);
  c.atualizar = (t) => {
    modo3D.tipo = 'letras';
    modo3D.t = t - LT.letras_montam[2];
    modo3D.opts = { variante: 'linha', alvoY: 0.42, dist: 6.4 };
    entra(k, t, 182.3); entra(su, t, 182.7); entra(nota, t, 183.4, 0.6, 4);
  };
}

// capítulos para a moldura
CENAS.filter((c) => c.capitulo || ['acervo', 'ideia'].includes(c.id)).forEach((c, i) =>
  CAPS.push({ n: i + 1, ini: c.ini, fim: c.fim, nome: c.capitulo || { acervo: 'O ACERVO', ideia: 'A IDEIA' }[c.id] }));
CAPS.sort((a, b) => a.ini - b.ini).forEach((c, i) => { c.n = i + 1; });

// ---------- quadro a quadro ----------
function atualizar(t) {
  modo3D.tipo = null;
  atualizarFundo(t);
  atualizarMoldura(t);
  flash.style.opacity = 0;
  for (const c of CENAS) {
    const vis = t >= c.ini && t < c.fim;
    c.base.style.visibility = c.sobre.style.visibility = vis ? 'visible' : 'hidden';
    if (!vis) continue;
    const a = clamp(Math.min(prog(t, c.ini, c.ini + c.fadeIn), 1 - prog(t, c.fim - c.fadeOut, c.fim)));
    c.base.style.opacity = c.sobre.style.opacity = a;
    c.atualizar(t);
    c.alpha = a;
  }
  const ativa = CENAS.find((c) => t >= c.ini && t < c.fim);
  if (modo3D.tipo && cena3d) {
    gl.style.visibility = 'visible';
    const o = modo3D.opts || {};
    gl.style.opacity = (ativa ? ativa.alpha : 1) * (o.alpha ?? 1);
    if (modo3D.tipo === 'paredao') cena3d.renderParedao(modo3D.t);
    else cena3d.renderLetras(modo3D.t, o);
  } else {
    gl.style.visibility = 'hidden';
  }
}

async function esperarImagens() {
  const imgs = CENAS.flatMap((c) => (c.imagens ? c.imagens() : []));
  await Promise.all(imgs.map((i) => (i.src ? i.decode().catch(() => {}) : null)));
}

window.seek = async (t) => { atualizar(t); await esperarImagens(); };
window.__setAj = (aj) => { if (cena3d) cena3d.ajustes = aj; };

window.pronto = (async () => {
  await Promise.all([document.fonts.load('40px AGB', VANGUARDA + 'Ç'), document.fonts.load('16px AGD', 'Çã')]);
  await document.fonts.ready;
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = '1000px AGB';
  const w = (s) => ctx.measureText(s).width;
  const kern = (a, b) => (w(a + b) - w(a) - w(b)) / 1000;
  cena3d = new Cena3D(gl);
  await cena3d.iniciar(kern);
  await Promise.all($$('img').filter((i) => i.src).map((i) => i.decode().catch(() => {})));
  atualizar(0);
  return { duracao: LT.duracao, fps: LT.fps };
})();
