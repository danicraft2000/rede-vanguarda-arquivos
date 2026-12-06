// Logo RVA em vetor (espaço de 500 px do logo original, y para baixo).
// Variantes: 'mono' (branco + triângulo prateado, como na referência),
// 'cor' (triângulo com as faixas oficiais), 'contorno' (só traço branco), 'amarelo'.

export const STRIPES = ['#6b0efd', '#006cfd', '#01bedc', '#03e080', '#62ef02',
  '#f4e100', '#fea106', '#fe5400', '#ff0016', '#fa057a'];
const TRI_TOP = 124;
const STRIPE_H = 25.4;

export const REG = { x: 10, y: 90, w: 480, h: 310 }; // área desenhada nos canvases
export const CENTRO = { x: 246, y: 244.5 };          // centro visual do logo
export const LARG_VIS = 438;                          // largura visível (unidades)
export const PR = 2.2;                                // resolução de pré-render
export const VARIANTES = ['mono', 'cor', 'contorno', 'amarelo'];

function pathR() {
  const p = new Path2D();
  p.moveTo(32, 112); p.lineTo(128, 112);
  p.ellipse(128, 200, 88, 88, 0, -Math.PI / 2, 1.197);
  p.lineTo(216, 372); p.lineTo(147, 372); p.lineTo(96, 291); p.lineTo(93, 291);
  p.lineTo(93, 372); p.lineTo(32, 372); p.closePath();
  p.moveTo(93, 171); p.lineTo(120, 171);
  p.ellipse(120, 204, 34, 33, 0, -Math.PI / 2, Math.PI / 2);
  p.lineTo(93, 237); p.closePath();
  return p;
}

function pathA() {
  const p = new Path2D();
  [[379, 130], [460, 130], [460, 372], [399, 372], [399, 339], [321, 339], [302, 372], [238, 372]]
    .forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  p.moveTo(399, 214); p.lineTo(399, 291); p.lineTo(351, 291); p.closePath();
  return p;
}

function pathTri() {
  const p = new Path2D();
  p.moveTo(130, 124); p.lineTo(366, 124);
  p.arcTo(374, 124, 370, 131, 7);
  p.lineTo(222, 377); p.lineTo(140, 291); p.lineTo(150, 240); p.lineTo(158, 200);
  p.closePath();
  return p;
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (h, k) => `rgb(${hex(h).map((c) => Math.round(c + (255 - c) * k)).join(',')})`;
const shade = (h, k) => `rgb(${hex(h).map((c) => Math.round(c * k)).join(',')})`;

function novo() {
  const c = document.createElement('canvas');
  c.width = Math.round(REG.w * PR);
  c.height = Math.round(REG.h * PR);
  const g = c.getContext('2d');
  g.setTransform(PR, 0, 0, PR, -REG.x * PR, -REG.y * PR);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  return [c, g];
}

function letra(g, path, v) {
  if (v === 'contorno') {
    g.fillStyle = '#000';
    g.fill(path, 'evenodd');
    g.strokeStyle = '#fff';
    g.lineWidth = 3.4;
    g.stroke(path);
    return;
  }
  g.strokeStyle = '#05050a';
  g.lineWidth = 10;
  g.stroke(path);
  const gr = g.createLinearGradient(0, 112, 0, 372);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.6, '#fbfbfb');
  gr.addColorStop(1, '#ededed');
  g.fillStyle = gr;
  g.fill(path, 'evenodd');
}

const PARADAS = {
  mono: () => ['#ffffff', '#efefef', '#c9c9cb', '#8b8b8f'],
  amarelo: () => ['#fffbd2', '#ffec4d', '#e6c600', '#9a8500'],
  cor: (c) => [mix(c, 0.7), mix(c, 0.15), c, shade(c, 0.8)],
};

function triangulo(g, v) {
  const p = pathTri();
  g.strokeStyle = '#05050a';
  g.lineWidth = 9;
  g.stroke(p);
  g.save();
  g.clip(p);
  for (let i = 0; i < 10; i++) {
    const y0 = TRI_TOP + i * STRIPE_H;
    if (v === 'contorno') {
      g.fillStyle = '#000';
    } else {
      const stops = PARADAS[v](STRIPES[i]);
      const gr = g.createLinearGradient(0, y0, 0, y0 + STRIPE_H);
      [0, 0.35, 0.75, 1].forEach((k, j) => gr.addColorStop(k, stops[j]));
      g.fillStyle = gr;
    }
    g.fillRect(120, y0, 262, STRIPE_H + 0.6);
  }
  for (let i = 1; i < 10; i++) {
    const y = TRI_TOP + i * STRIPE_H;
    if (v === 'cor') {
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.fillRect(120, y - 1.2, 262, 2.4);
    } else if (v === 'contorno') {
      g.fillStyle = '#fff';
      g.fillRect(120, y - 1.5, 262, 3);
    } else {
      g.fillStyle = 'rgba(28,28,32,0.85)';
      g.fillRect(120, y - 1.1, 262, 2.2);
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillRect(120, y + 1.1, 262, 1.2);
    }
  }
  if (v !== 'contorno') {
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 5;
    g.stroke(p);
  }
  g.restore();
  if (v === 'contorno') {
    g.strokeStyle = '#fff';
    g.lineWidth = 3.4;
    g.stroke(p);
  }
}

// Pré-renderiza R, triângulo e A de cada variante (mesmo quadro de referência).
export function criarArte() {
  const arte = {};
  for (const v of VARIANTES) {
    const [r, gr] = novo(); letra(gr, pathR(), v);
    const [t, gt] = novo(); triangulo(gt, v);
    const [a, ga] = novo(); letra(ga, pathA(), v);
    arte[v] = { R: r, T: t, A: a };
  }
  return arte;
}
