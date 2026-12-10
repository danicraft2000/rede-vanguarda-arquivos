// Interface (HTML por cima do 3D): marca, ferramentas, modos, áreas, cartão, pinos, andares,
// joystick, tour, orçamento (barras), reserva simulada e sobre.
import { AREAS, BUDGET, CARS, CAMBIO, LEVELS } from './layout.js';
import { INFO, ABOUT } from './content.js';
import { PRESETS, ORDER } from './quality.js';

const I = {
  casa: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"><path d="M3 20h18M5 20v-8h7v8M12 20V6h7v14M3 12h10M10 6h11"/></svg>',
  sol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  ajustes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  tela: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  aerea: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 8l9-4 9 4-9 4-9-4z"/><path d="M3 12l9 4 9-4M3 16l9 4 9-4"/></svg>',
  tour: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10l5-3v10l-5-3z"/></svg>',
  pe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4.5" r="2"/><path d="M10 21l2-6 3 3v3M8 12l2-4h4l2 4M12 8l-1 7"/></svg>',
  andares: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 20h16M6 20V9h12v11M4 9h16M8 9V4h8v5"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  pausa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  prox: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5v14l9-7zM16 5h2.5v14H16z"/></svg>',
  ant: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 5v14L9 12zM5.5 5H8v14H5.5z"/></svg>',
  olho: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
};

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids) if (k != null) e.append(k);
  return e;
};
const fmt = (v, d = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? d : 0, maximumFractionDigits: d });
const hhmm = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`.replace(/:60$/, ':00');

export class UI {
  constructor(app) {
    this.app = app; this.root = document.getElementById('ui'); this.pinsLayer = document.getElementById('pinos');
    this.labelsLayer = el('div', { style: 'position:fixed;inset:0;pointer-events:none;overflow:hidden', 'aria-hidden': 'true' });
    this.pinsLayer.before(this.labelsLayer);
    this.sel = null; this.mode = 'aerea'; this.pins = []; this.labels = [];
    this._build();
  }

  // ---------- carregamento ----------
  static progress(p, msg) {
    const v = Math.max(0, Math.min(100, Math.round(p)));
    document.getElementById('barra').style.width = v + '%';
    document.getElementById('pct').textContent = `${v}% pronto`;
    if (msg) document.getElementById('etapa').textContent = msg;
  }
  static ready(onEnter) {
    UI.progress(100, 'Tudo pronto. Bem-vindo ao Casarão!');
    const b = document.getElementById('entrar');
    b.classList.remove('hidden'); b.focus();
    b.addEventListener('click', () => { document.getElementById('loader').classList.add('sai'); setTimeout(() => document.getElementById('loader').remove(), 700); onEnter(); }, { once: true });
  }
  static fail(err) {
    const e = document.getElementById('erro');
    e.classList.remove('hidden');
    e.textContent = 'Não deu para abrir o 3D neste aparelho. ' + (err?.message || err || '');
  }

  _build() {
    const a = this.app, R = this.root;
    // marca e ferramentas
    R.append(el('header', { class: 'marca glass' },
      el('div', { class: 'selo', html: I.casa }),
      el('div', {}, el('h1', { text: 'Casarão da Rede Vanguarda de Fãs' }), el('p', { text: 'Taubaté (SP) · R$ 350 milhões · projeto dos sonhos' }))));
    this.bHora = el('button', { class: 'ico', 'aria-label': 'Hora do dia', 'aria-expanded': 'false', html: I.sol, onclick: () => this.toggle('hora') });
    this.bQual = el('button', { class: 'ico opc', 'aria-label': 'Qualidade gráfica', 'aria-expanded': 'false', html: I.ajustes, onclick: () => this.toggle('qual') });
    const bOrc = el('button', { class: 'ico', 'aria-label': 'Orçamento', html: '<span class="rs">R$</span>', onclick: () => this.sheet('orcamento') });
    const bSobre = el('button', { class: 'ico opc', 'aria-label': 'Sobre o projeto', html: I.info, onclick: () => this.sheet('sobre') });
    const bTela = el('button', { class: 'ico opc', 'aria-label': 'Tela cheia', html: I.tela, onclick: () => this.fullscreen() });
    const bRes = el('button', { class: 'btn-reserva', html: `${I.cal}<span>Reservar visita</span>`, onclick: () => this.sheet('reserva') });
    R.append(el('nav', { class: 'ferramentas glass', 'aria-label': 'Ferramentas' }, this.bHora, this.bQual, bOrc, bSobre, bTela, bRes));

    // popover da hora
    this.hora = el('input', { type: 'range', min: '5.5', max: '22', step: '0.05', value: '16.5', 'aria-label': 'Hora do dia' });
    this.horaTxt = el('span', { class: 'hora', text: '16:30' });
    this.horaSub = el('span', { class: 'sub' });
    const presets = [['Manhã', 8.5], ['Tarde', 16.5], ['Pôr do sol', 18.45], ['Noite', 20.75]];
    this.presetBtns = presets.map(([n, h]) => el('button', { class: 'chip', 'aria-pressed': 'false', text: n, onclick: () => this.setHour(h, true) }));
    this.hora.addEventListener('input', () => this.setHour(parseFloat(this.hora.value), false));
    this.popHora = el('div', { class: 'pop glass hidden', role: 'dialog', 'aria-label': 'Hora do dia' },
      el('h2', { text: 'Hora do dia em Taubaté · 9 de dezembro' }), el('div', { class: 'linha' }, this.horaTxt, this.horaSub), this.hora, el('div', { class: 'presets' }, ...this.presetBtns));
    // popover de qualidade
    this.qualBtns = {};
    const auto = el('button', { class: 'opcao', 'aria-pressed': 'true', onclick: () => a.setQuality('auto') }, el('span', { text: 'Automática' }), el('small', { text: 'ajusta pelo aparelho' }));
    this.qualBtns.auto = auto;
    const opts = [auto, ...ORDER.map(k => (this.qualBtns[k] = el('button', { class: 'opcao', 'aria-pressed': 'false', onclick: () => a.setQuality(k) }, el('span', { text: PRESETS[k].nome }), el('small', { text: { eco: 'mais leve', med: 'tablets', high: 'sombras e brilho', ultra: 'aparelhos fortes' }[k] }))))];
    this.fps = el('div', { class: 'fps', text: '' });
    this.popQual = el('div', { class: 'pop glass hidden', role: 'dialog', 'aria-label': 'Qualidade gráfica' }, el('h2', { text: 'Qualidade gráfica' }), el('div', { class: 'opcoes' }, ...opts), this.fps);
    R.append(this.popHora, this.popQual);

    // cartão
    this.card = el('section', { class: 'cartao glass hidden', 'aria-live': 'polite' });
    R.append(this.card);

    // andares
    this.niveis = el('div', { class: 'niveis glass hidden', role: 'group', 'aria-label': 'Andares da mansão' }, el('h2', { text: 'Andares' }));
    this.nivelBtns = {};
    const lvls = [{ id: 'todos', nome: 'Todos os níveis', tema: 'vista em camadas' }, ...[...LEVELS].reverse()];
    for (const lv of lvls) {
      const b = el('button', { class: 'nivel', 'aria-pressed': 'false', onclick: () => a.showLevel(lv.id) }, el('b', { text: lv.nome }), el('small', { text: lv.tema }));
      this.nivelBtns[lv.id] = b; this.niveis.append(b);
    }
    R.append(this.niveis);

    // passeio a pé
    this.joy = el('div', { class: 'joystick hidden', 'aria-label': 'Joystick: arraste para andar' }, el('div', { class: 'bola' }));
    this.run = el('button', { class: 'correr glass hidden', 'aria-pressed': 'false', text: 'Correr', onclick: () => { const on = this.run.getAttribute('aria-pressed') !== 'true'; this.run.setAttribute('aria-pressed', String(on)); a.rig.walk.run = on; this.run.style.background = on ? 'var(--ink)' : ''; this.run.style.color = on ? '#fff' : ''; } });
    this.walkHint = el('div', { class: 'dica glass hidden', text: 'Use o joystick para andar e arraste a tela para olhar em volta.' });
    R.append(this.joy, this.run, this.walkHint);
    this._joystick();

    // baixo: tour, áreas e modos
    this.tourBox = el('div', { class: 'tour glass hidden' });
    this.areasRow = el('div', { class: 'areas glass', role: 'group', 'aria-label': 'Áreas do complexo' });
    this.chips = {};
    for (const ar of AREAS) {
      const c = el('button', { class: 'area-chip', 'aria-pressed': 'false', onclick: () => a.selectArea(ar.id) }, el('span', { class: 'n', text: String(ar.n) }), el('span', { text: ar.curto }));
      this.chips[ar.id] = c; this.areasRow.append(c);
    }
    this.modeBtns = {};
    const modos = [['aerea', 'Aérea', I.aerea], ['tour', 'Tour', I.tour], ['pe', 'A pé', I.pe], ['andares', 'Andares', I.andares]];
    const modosEl = el('div', { class: 'modos glass', role: 'group', 'aria-label': 'Modo de visualização' });
    for (const [id, nome, ic] of modos) {
      const b = el('button', { class: 'modo', 'aria-pressed': String(id === 'aerea'), html: `${ic}<span>${nome}</span>`, onclick: () => a.setMode(id) });
      this.modeBtns[id] = b; modosEl.append(b);
    }
    R.append(el('div', { class: 'baixo' }, this.tourBox, this.areasRow, modosEl));

    // pinos
    for (const ar of AREAS) {
      const p = el('button', { class: 'pino', 'aria-label': `${ar.n}. ${ar.nome}`, onclick: () => a.selectArea(ar.id) }, el('span', { class: 'n', text: String(ar.n) }), el('span', { class: 't', text: ar.curto }));
      this.pinsLayer.append(p);
      this.pins.push({ id: ar.id, el: p, x: ar.x, z: ar.z, y: a.pinHeight(ar.id), vis: true });
    }
    // fecha popovers ao tocar fora
    addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.pop') && !e.target.closest('.ferramentas')) this.toggle(null);
    });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') { this.toggle(null); this.closeSheet(); } });
  }

  toggle(which) {
    for (const [k, pop, b] of [['hora', this.popHora, this.bHora], ['qual', this.popQual, this.bQual]]) {
      const open = which === k && pop.classList.contains('hidden');
      pop.classList.toggle('hidden', !open); b.setAttribute('aria-expanded', String(open));
    }
  }
  setHour(h, fromPreset) {
    this.hora.value = String(h);
    this.horaTxt.textContent = hhmm(h);
    const sub = h < 6.2 ? 'amanhecendo' : h < 11 ? 'manhã' : h < 15.5 ? 'sol alto' : h < 18 ? 'tarde' : h < 18.9 ? 'pôr do sol' : h < 19.4 ? 'anoitecendo' : 'noite com luzes acesas';
    this.horaSub.textContent = sub;
    this.presetBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(Math.abs([8.5, 16.5, 18.45, 20.75][i] - h) < 0.05)));
    this.app.setHour(h, fromPreset);
  }
  setQualityUI(level, auto, fps) {
    for (const [k, b] of Object.entries(this.qualBtns)) b.setAttribute('aria-pressed', String(auto ? k === 'auto' : k === level));
    if (fps != null) this.fps.textContent = `Agora: ${PRESETS[level].nome}${auto ? ' (automática)' : ''} · ${Math.round(fps)} quadros por segundo`;
  }

  setMode(mode) {
    this.mode = mode;
    for (const [k, b] of Object.entries(this.modeBtns)) b.setAttribute('aria-pressed', String(k === mode));
    const pe = mode === 'pe';
    this.joy.classList.toggle('hidden', !pe); this.run.classList.toggle('hidden', !pe);
    this.walkHint.classList.toggle('hidden', !pe);
    if (pe) { clearTimeout(this._hintT); this._hintT = setTimeout(() => this.walkHint.classList.add('hidden'), 6000); }
    this.areasRow.classList.toggle('hidden', mode !== 'aerea');
    this.tourBox.classList.toggle('hidden', mode !== 'tour');
    this.niveis.classList.toggle('hidden', mode !== 'andares');
    this.pinsLayer.classList.toggle('hidden', mode !== 'aerea');
    if (mode !== 'aerea' && mode !== 'andares') this.hideCard();
    this.clearLabels();
  }

  // ---------- cartão da área ----------
  showArea(id) {
    const ar = AREAS.find(x => x.id === id), inf = INFO[id]; if (!ar || !inf) return;
    this.sel = id;
    for (const [k, c] of Object.entries(this.chips)) c.setAttribute('aria-pressed', String(k === id));
    this.chips[id].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    for (const p of this.pins) p.el.classList.toggle('sel', p.id === id);
    const c = this.card; c.replaceChildren();
    c.append(el('div', { class: 'topo' }, el('div', { class: 'n', text: String(ar.n) }), el('h2', { text: ar.nome }),
      el('button', { class: 'ico fechar', 'aria-label': 'Fechar', html: I.x, onclick: () => this.app.selectArea(null) })));
    c.append(el('p', { text: inf.desc }));
    c.append(el('ul', {}, ...inf.dest.map(d => el('li', { text: d }))));
    c.classList.remove('andar');
    c.append(el('div', { class: 'custo', text: inf.custo }));
    const acoes = el('div', { class: 'acoes' });
    acoes.append(el('button', { class: 'acao forte', html: `${I.pe}Andar por aqui`, onclick: () => this.app.walkAt(id) }));
    if (inf.andares) acoes.append(el('button', { class: 'acao', html: `${I.andares}Ver andares`, onclick: () => this.app.setMode('andares') }));
    else acoes.append(el('button', { class: 'acao', html: `${I.olho}Ver de novo`, onclick: () => this.app.selectArea(id) }));
    c.append(acoes);
    c.classList.remove('hidden'); c.scrollTop = 0;
  }
  showLevelCard(lv, rooms) {
    const c = this.card; c.replaceChildren();
    for (const [k, b] of Object.entries(this.nivelBtns)) {
      const on = k === (lv?.id ?? 'todos'); b.setAttribute('aria-pressed', String(on));
      if (on && this.niveis.scrollWidth > this.niveis.clientWidth) this.niveis.scrollTo({ left: b.offsetLeft - (this.niveis.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
    }
    if (!lv) {
      c.append(el('div', { class: 'topo' }, el('div', { class: 'n', html: I.andares.replace('currentColor', '#fff') }), el('h2', { text: 'Mansão: 6 níveis' })),
        el('p', { text: 'A mansão separada em camadas, do 2º subsolo ao 4º andar, com os móveis de cada cômodo. Toque num nível na lista para ver os nomes dos ambientes.' }));
    } else {
      const named = rooms.filter(r => r.tipo !== 'core');
      c.append(el('div', { class: 'topo' }, el('div', { class: 'n', html: I.andares.replace('currentColor', '#fff') }), el('h2', { text: `${lv.nome}: ${lv.tema}` })),
        el('p', { text: `${named.length} ambientes, mais escadas e elevadores. Arraste para girar e use dois dedos para chegar perto.` }),
        el('details', { class: 'lista' }, el('summary', { text: `Lista dos ${named.length} ambientes` }),
          el('ul', {}, ...named.map(r => el('li', { text: r.nome })))));
    }
    c.classList.add('andar');
    c.classList.remove('hidden'); c.scrollTop = 0;
  }
  // área da tela que os painéis não cobrem (para enquadrar a câmera)
  safeRect() {
    const W = innerWidth, H = innerHeight, M = 10;
    let l = M, t = M, r = W - M, b = H - M;
    const rect = (e) => (e && !e.classList.contains('hidden') && e.getClientRects().length ? e.getBoundingClientRect() : null);
    for (const e of document.querySelectorAll('.marca, .ferramentas')) { const q = rect(e); if (q && q.bottom < H * 0.3) t = Math.max(t, q.bottom + M); }
    for (const e of [document.querySelector('.modos'), this.tourBox, this.areasRow]) { const q = rect(e); if (q && q.top > H * 0.5) b = Math.min(b, q.top - M); }
    const n = rect(this.niveis);
    if (n) { if (n.left > W * 0.5) r = Math.min(r, n.left - M); else if (n.top > H * 0.5) b = Math.min(b, n.top - M); }
    // o cartão do andar fica no canto de baixo à esquerda, que a vista em diagonal deixa vazio
    if (r - l < W * 0.4) { l = M; r = W - M; }
    if (b - t < H * 0.35) { t = M; b = H - M; }
    return { l, t, r, b, W, H };
  }
  hideCard() {
    this.sel = null; this.card.classList.add('hidden');
    for (const c of Object.values(this.chips)) c.setAttribute('aria-pressed', 'false');
    for (const p of this.pins) p.el.classList.remove('sel');
  }

  // ---------- pinos e rótulos que seguem o 3D ----------
  updatePins(camera, w, h, v) {
    if (this.mode === 'aerea') {
      const camPos = camera.position;
      for (const p of this.pins) {
        v.set(p.x, p.y, p.z).project(camera);
        const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
        if (vis !== p.vis) { p.el.style.display = vis ? '' : 'none'; p.vis = vis; }
        if (!vis) continue;
        const d = Math.hypot(camPos.x - p.x, camPos.y - p.y, camPos.z - p.z);
        p.el.style.transform = `translate(${((v.x + 1) / 2) * w - 22}px, ${((1 - v.y) / 2) * h}px) translateY(-50%)`;
        p.el.classList.toggle('nome', d < 150);
        p.el.style.zIndex = String(10000 - Math.round(d));
      }
    }
    const showFixed = this.mode === 'aerea' || this.mode === 'pe';
    for (const l of this.fixed || []) {
      if (!showFixed) { l.el.style.display = 'none'; continue; }
      v.set(l.x, l.y, l.z).project(camera);
      const cp = camera.position, d = Math.hypot(cp.x - l.x, cp.y - l.y, cp.z - l.z);
      const vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && d < l.maxDist;
      l.el.style.display = vis ? '' : 'none';
      if (vis) { l.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`; l.el.style.opacity = String(Math.min(1, (l.maxDist - d) / 15)); }
    }
    for (const l of this.labels) {
      v.set(l.x, l.y, l.z).project(camera);
      const cp = camera.position;
      const vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && (!l.maxDist || Math.hypot(cp.x - l.x, cp.y - l.y, cp.z - l.z) < l.maxDist);
      l.el.style.display = vis ? '' : 'none';
      if (vis) l.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`;
    }
  }
  addLabel(x, y, z, text, o = {}) {
    const e = el('div', { class: 'rotulo' + (o.cls ? ' ' + o.cls : '') });
    if (o.sub) e.append(el('b', { text }), el('span', { text: o.sub })); else e.textContent = text;
    this.labelsLayer.append(e);
    const l = { x, y, z, el: e, maxDist: o.maxDist };
    this.labels.push(l);
    return l;
  }
  clearLabels() { for (const l of this.labels) l.el.remove(); this.labels = []; }
  // rótulos fixos (não somem ao trocar de modo; aparecem só de perto)
  setFixedLabels(list) {
    this.fixed = list.map(o => {
      const e = el('div', { class: 'rotulo carro' }, el('b', { text: o.text }), o.sub ? el('span', { text: o.sub }) : null);
      e.style.display = 'none'; this.labelsLayer.append(e);
      return { ...o, el: e };
    });
  }

  // ---------- tour ----------
  tourCaption(id, i, n, playing) {
    const ar = AREAS.find(x => x.id === id), inf = INFO[id];
    const b = this.tourBox; b.replaceChildren();
    const play = el('button', { class: 'ico', 'aria-label': playing ? 'Pausar' : 'Continuar', html: playing ? I.pausa : I.play, onclick: () => this.app.tourPause() });
    b.append(el('div', { class: 'txt' }, el('div', { class: 'k', text: `Parada ${i + 1} de ${n}` }), el('h3', { text: `${ar.n}. ${ar.nome}` }), el('p', { text: inf.desc })),
      el('div', { class: 'ctl' },
        el('button', { class: 'ico', 'aria-label': 'Parada anterior', html: I.ant, onclick: () => this.app.tourStep(-1) }), play,
        el('button', { class: 'ico', 'aria-label': 'Próxima parada', html: I.prox, onclick: () => this.app.tourStep(1) })));
  }

  // ---------- joystick ----------
  _joystick() {
    const J = this.joy, ball = J.firstChild; let id = null, cx = 0, cy = 0;
    const set = (x, y) => { this.app.rig.walk.joy.x = x; this.app.rig.walk.joy.y = y; ball.style.transform = `translate(${x * 46}px, ${-y * 46}px)`; };
    J.addEventListener('pointerdown', (e) => { id = e.pointerId; J.setPointerCapture(id); const r = J.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e); e.preventDefault(); });
    const move = (e) => {
      if (e.pointerId !== id) return;
      let dx = (e.clientX - cx) / 56, dy = -(e.clientY - cy) / 56; const L = Math.hypot(dx, dy);
      if (L > 1) { dx /= L; dy /= L; }
      set(dx, dy);
    };
    J.addEventListener('pointermove', move);
    const end = (e) => { if (e.pointerId === id) { id = null; set(0, 0); } };
    J.addEventListener('pointerup', end); J.addEventListener('pointercancel', end);
  }

  // ---------- folhas ----------
  sheet(which) {
    this.closeSheet(); this.toggle(null);
    const titulo = { orcamento: 'Orçamento do sonho', reserva: 'Reservar visita', sobre: ABOUT.titulo }[which];
    const body = el('div', { class: 'sheet-body' });
    const close = el('button', { class: 'ico', 'aria-label': 'Fechar', html: I.x, onclick: () => this.closeSheet() });
    const sh = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo }, el('div', { class: 'sheet-head' }, el('h2', { text: titulo }), close), body);
    const veu = el('div', { class: 'veu', onclick: (e) => { if (e.target === veu) this.closeSheet(); } }, sh);
    if (which === 'orcamento') this._budget(body);
    if (which === 'reserva') this._reserva(body);
    if (which === 'sobre') {
      for (const t of ABOUT.texto) body.append(el('p', { text: t }));
      body.append(el('h3', { text: 'Como usar' }),
        el('ul', {}, ...['Aérea: arraste com um dedo para girar, dois dedos para aproximar e mover.', 'Tour: um passeio automático pelas 18 áreas.', 'A pé: joystick para andar, arraste a tela para olhar.', 'Andares: a mansão em camadas, com o nome de cada cômodo.', 'Toque no sol para mudar a hora; à noite as luzes acendem.'].map(t => el('li', { text: t }))));
    }
    document.body.append(veu); this.veu = veu; close.focus();
  }
  closeSheet() { if (this.veu) { this.veu.remove(); this.veu = null; } }

  // barras ordenadas (uma cor, valor na ponta, dica ao tocar/passar e tabela alternativa)
  _bars(parent, { title, rows, unit, tip, cols }) {
    const box = el('div', { class: 'viz' });
    const table = el('table', { class: 'tabela hidden' },
      el('thead', {}, el('tr', {}, ...cols.map((c, i) => el('th', { class: i ? 'num' : null, text: c })))),
      el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.cells.map((c, i) => el('td', { class: i ? 'num' : null, text: c }))))));
    const list = el('ul', { class: 'barras' });
    const max = Math.max(...rows.map(r => r.v));
    const dica = el('div', { class: 'dica-viz hidden', role: 'tooltip' });
    const show = (r, li) => {
      dica.replaceChildren(el('b', { text: tip(r).v }), el('span', { text: tip(r).l }));
      dica.classList.remove('hidden');
      const bb = box.getBoundingClientRect(), lb = li.getBoundingClientRect();
      dica.style.left = Math.min(bb.width - 170, Math.max(0, lb.left - bb.left + lb.width * 0.42)) + 'px';
      dica.style.top = (lb.bottom - bb.top + 4) + 'px';
    };
    for (const r of rows) {
      const li = el('li', { class: 'barra', tabindex: '0', 'aria-label': `${r.nome}: ${tip(r).v}, ${tip(r).l}` },
        el('span', { class: 'nome', text: r.nome }),
        el('span', { class: 'trilho' }, el('span', { class: 'fill', style: `width: calc((100% - 74px) * ${r.v / max})` }), el('span', { class: 'valor', text: unit(r.v) })));
      li.addEventListener('pointerenter', () => show(r, li));
      li.addEventListener('pointerdown', () => show(r, li));
      li.addEventListener('focus', () => show(r, li));
      li.addEventListener('pointerleave', () => dica.classList.add('hidden'));
      li.addEventListener('blur', () => dica.classList.add('hidden'));
      list.append(li);
    }
    const alt = el('button', { class: 'alternar', text: 'Ver tabela', onclick: () => {
      const t = table.classList.toggle('hidden'); list.classList.toggle('hidden', !t); alt.textContent = t ? 'Ver tabela' : 'Ver barras';
    } });
    box.append(el('div', { class: 'viz-topo' }, el('h3', { text: title }), alt), list, table, dica);
    parent.append(box);
  }

  _budget(b) {
    const total = BUDGET.reduce((s, x) => s + x.v, 0);
    b.append(el('div', { class: 'hero' }, el('span', { class: 'v', text: `R$ ${total} milhões` }), el('span', { class: 'l', text: 'orçamento total estimado' })));
    b.append(el('p', { class: 'nota', text: 'Valores ilustrativos para o sonho, não um orçamento de obra. A mansão é o maior item.' }));
    const rows = [...BUDGET].sort((x, y) => y.v - x.v).map(x => ({ nome: x.item, v: x.v, cells: [x.item, fmt(x.v), fmt((x.v / total) * 100) + '%'] }));
    this._bars(b, { title: 'Orçamento por item (R$ milhões)', rows, unit: (v) => fmt(v), cols: ['Item', 'R$ mi', '% do total'],
      tip: (r) => ({ v: `R$ ${fmt(r.v)} mi`, l: `${fmt((r.v / total) * 100)}% do total` }) });

    const usd = CARS.reduce((s, c) => s + c.usd, 0);
    b.append(el('h3', { text: 'Coleção dos sonhos: 9 carros (fora do orçamento)' }));
    b.append(el('p', { class: 'nota', text: 'Os 9 carros somam mais que a obra inteira. Por isso o prédio da galeria está no orçamento e a coleção é uma meta separada. Alguns são peças únicas, feitas sob encomenda.' }));
    b.append(el('div', { class: 'stat' },
      el('div', {}, el('b', { text: `US$ ${fmt(usd)} mi` }), el('span', { text: 'total da coleção' })),
      el('div', {}, el('b', { text: `≈ R$ ${fmt(Math.round(usd * CAMBIO))} mi` }), el('span', { text: `câmbio R$ ${fmt(CAMBIO, 2)} (07/12/2026)` }))));
    const cr = [...CARS].sort((x, y) => y.usd - x.usd).map(c => ({ nome: c.nome, v: c.usd, cells: [c.nome, fmt(c.usd), fmt(c.usd * CAMBIO)] }));
    this._bars(b, { title: 'Preço de cada carro (US$ milhões)', rows: cr, unit: (v) => fmt(v), cols: ['Carro', 'US$ mi', 'R$ mi'],
      tip: (r) => ({ v: `US$ ${fmt(r.v)} mi`, l: `≈ R$ ${fmt(r.v * CAMBIO)} mi` }) });
    b.append(el('p', { class: 'nota', text: 'Preços de fábrica divulgados pela imprensa, aproximados. Modelos 3D genéricos, sem logotipos das marcas.' }));
  }

  _reserva(b) {
    const PRECO = 100, GUIA = 250;
    let saved = []; try { saved = JSON.parse(localStorage.getItem('casarao-reservas') || '[]'); } catch (e) { saved = []; }
    const okBox = el('div', { class: 'ok hidden', role: 'status' });
    b.append(el('p', { class: 'nota', text: 'Simulação: o pedido fica salvo só neste aparelho e nada é enviado. O complexo é privativo da família; visitas dependem de autorização.' }));
    if (saved.length) b.append(el('p', { class: 'nota', text: `Pedidos já feitos neste aparelho: ${saved.length}.` }));
    b.append(okBox);
    const hoje = new Date(); const min = new Date(hoje.getTime() + 86400000).toISOString().slice(0, 10);
    const f = el('form', { class: 'form', novalidate: true });
    const campo = (lab, input, largo) => el('div', { class: 'campo' + (largo ? ' largo' : '') }, el('label', { for: input.id, text: lab }), input);
    const nome = el('input', { id: 'r-nome', name: 'nome', autocomplete: 'name', required: true, placeholder: 'Seu nome' });
    const data = el('input', { id: 'r-data', name: 'data', type: 'date', min, required: true });
    const adultos = el('input', { id: 'r-ad', name: 'adultos', type: 'number', min: '1', max: '40', value: '2', inputmode: 'numeric' });
    const criancas = el('input', { id: 'r-cr', name: 'criancas', type: 'number', min: '0', max: '40', value: '0', inputmode: 'numeric' });
    const area = el('select', { id: 'r-area', name: 'area' }, el('option', { text: 'Passeio completo' }), ...AREAS.map(a => el('option', { text: a.curto })));
    const msg = el('textarea', { id: 'r-msg', name: 'msg', placeholder: 'Conte o motivo da visita' });
    const guia = el('input', { type: 'checkbox', id: 'r-guia', name: 'guia' });
    const aceite = el('input', { type: 'checkbox', id: 'r-ok', name: 'aceite', required: true });
    const orc = el('div', { class: 'orc', 'aria-live': 'polite' });
    const calc = () => {
      const ad = Math.max(1, parseInt(adultos.value || '1', 10)), cr = Math.max(0, parseInt(criancas.value || '0', 10));
      const tot = ad * PRECO + (guia.checked ? GUIA : 0);
      orc.replaceChildren(
        el('div', { class: 'l' }, el('span', { text: `Autorização: ${ad} adulto(s) × R$ ${PRECO}` }), el('span', { text: `R$ ${ad * PRECO}` })),
        el('div', { class: 'l' }, el('span', { text: `Crianças até 12 anos: ${cr}` }), el('span', { text: 'grátis' })),
        el('div', { class: 'l' }, el('span', { text: 'Guia do passeio' }), el('span', { text: guia.checked ? `R$ ${GUIA}` : 'não' })),
        el('div', { class: 'l total' }, el('span', { text: 'Orçamento de autorização' }), el('span', { text: `R$ ${tot}` })));
      return tot;
    };
    for (const i of [adultos, criancas, guia]) i.addEventListener('input', calc);
    calc();
    f.append(campo('Nome', nome), campo('Data desejada', data), campo('Adultos', adultos), campo('Crianças (até 12 anos)', criancas),
      campo('O que quer conhecer?', area, true), campo('Mensagem', msg, true),
      el('label', { class: 'check largo', style: 'grid-column: 1 / -1', for: 'r-guia' }, guia, el('span', { text: 'Quero um guia para o passeio' })),
      orc,
      el('label', { class: 'check', style: 'grid-column: 1 / -1', for: 'r-ok' }, aceite, el('span', { text: 'Concordo com o orçamento de autorização e com as regras da casa.' })),
      el('button', { class: 'enviar', type: 'submit', text: 'Pedir autorização' }));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const faltando = [!nome.value.trim() && nome, !data.value && data, !aceite.checked && aceite].filter(Boolean);
      if (faltando.length) { faltando[0].focus(); okBox.className = 'ok'; okBox.style.background = '#fdeceb'; okBox.style.color = '#8a1f11'; okBox.textContent = 'Preencha o nome, a data e marque o aceite.'; return; }
      const prot = 'CV-' + Math.random().toString(36).slice(2, 7).toUpperCase();
      const pedido = { prot, nome: nome.value.trim(), data: data.value, adultos: adultos.value, criancas: criancas.value, area: area.value, guia: guia.checked, total: calc(), quando: new Date().toISOString() };
      try { saved.push(pedido); localStorage.setItem('casarao-reservas', JSON.stringify(saved)); } catch (err) { /* armazenamento indisponível */ }
      okBox.className = 'ok'; okBox.style.background = ''; okBox.style.color = '';
      const [y, m, d] = data.value.split('-');
      okBox.replaceChildren(el('b', { text: `Pedido ${prot} registrado (simulação)` }), document.createTextNode(`${pedido.nome}, visita em ${d}/${m}/${y}. Orçamento de autorização: R$ ${pedido.total}. Situação: aguardando autorização da família.`));
      okBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      f.reset(); calc();
    });
    b.append(f);
  }

  fullscreen() {
    const nope = () => this.toast('A tela cheia não está disponível aqui. No tablet, use o menu do navegador.');
    try {
      const d = document.documentElement, req = d.requestFullscreen || d.webkitRequestFullscreen;
      const p = document.fullscreenElement ? document.exitFullscreen?.() : req ? req.call(d) : (nope(), null);
      p?.catch?.(nope);
    } catch (e) { nope(); }
  }
  toast(text) {
    const t = el('div', { class: 'aviso glass', role: 'status', text });
    document.body.append(t); setTimeout(() => t.remove(), 2600);
  }
}
