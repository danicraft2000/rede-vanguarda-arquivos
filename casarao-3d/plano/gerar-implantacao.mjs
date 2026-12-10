// Gera o plano de implantação (vista de cima) a partir de src/layout.js.
// Uso: node plano/gerar-implantacao.mjs   → plano/implantacao.svg e plano/implantacao.jpg
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SITE, AREAS, ROADS, RING, PLAZAS, POOLS, COURTS, PLOTS, TOWERS, LEVELS, VESTIARIO } from '../src/layout.js';

const here = dirname(fileURLToPath(import.meta.url));
const S = 2, M = 40;                       // 2 px por metro, margem de 40 px
const X = x => +(M + (x - SITE.minX) * S).toFixed(1);
const Y = z => +(M + (z - SITE.minZ) * S).toFixed(1);
const L = m => +(m * S).toFixed(1);
const MAPW = (SITE.maxX - SITE.minX) * S + 2 * M;
const PW = 470;                            // painel da legenda
const W = MAPW + PW, H = (SITE.maxZ - SITE.minZ) * S + 2 * M;

let seed = 20261209;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const R = (x, z, w, d, a = '') => `<rect x="${X(x - w / 2)}" y="${Y(z - d / 2)}" width="${L(w)}" height="${L(d)}" ${a}/>`;
const C = (x, z, r, a = '') => `<circle cx="${X(x)}" cy="${Y(z)}" r="${L(r)}" ${a}/>`;
const line = (x1, z1, x2, z2, a = '') => `<line x1="${X(x1)}" y1="${Y(z1)}" x2="${X(x2)}" y2="${Y(z2)}" ${a}/>`;
const label = (x, z, t, size = 11, a = '') =>
  `<text x="${X(x)}" y="${Y(z)}" font-size="${size}" text-anchor="middle" dominant-baseline="middle" class="lbl" ${a}>${esc(t)}</text>`;

const out = [];
const add = s => out.push(s);

// ---------- fundo, entorno e gramado ----------
add(`<rect width="${W}" height="${H}" fill="#f7f5ef"/>`);
add(`<rect width="${MAPW}" height="${H}" fill="#dfe5d3"/>`);
add(`<rect x="0" y="${Y(283)}" width="${MAPW}" height="${L(10)}" fill="#8a8d8b"/>`);
add(`<line x1="0" y1="${Y(288)}" x2="${MAPW - 140}" y2="${Y(288)}" stroke="#f4f1e6" stroke-width="1.2" stroke-dasharray="10 10"/>`);
add(`<text x="${MAPW - 16}" y="${Y(288) + 4}" font-size="11" text-anchor="end" fill="#f4f1e6">estrada de acesso</text>`);
add(R(0, 0, SITE.maxX - SITE.minX, SITE.maxZ - SITE.minZ, 'fill="url(#grama)"'));
add(R(0, 0, SITE.maxX - SITE.minX, SITE.maxZ - SITE.minZ, 'fill="#3d5c26" filter="url(#ruido)" opacity="0.22"'));

// morro do mirante (curvas de nível)
const mir = AREAS.find(a => a.id === 'mirante');
[44, 36, 28, 20, 13].forEach((r, i) =>
  add(C(mir.x, mir.z, r, `fill="${['#86b064', '#8fb86b', '#98c073', '#a2c87b', '#acd084'][i]}" stroke="#6f9650" stroke-width="0.8" stroke-opacity="0.5"`)));

// ---------- vias ----------
for (const r of ROADS) {
  const attrs = (c, w, extra = '') => `stroke="${c}" stroke-width="${w}" stroke-linecap="${r.tipo === 'avenida' ? 'butt' : 'round'}" ${extra}`;
  if (r.tipo === 'terra') { add(line(r.x1, r.z1, r.x2, r.z2, attrs('#bfa27a', L(r.w)))); continue; }
  if (r.tipo === 'pedra') { add(line(r.x1, r.z1, r.x2, r.z2, attrs('#e2d6bf', L(r.w)))); continue; }
  add(line(r.x1, r.z1, r.x2, r.z2, attrs('#d6cfbd', L(r.w) + 4)));
}
add(C(RING.x, RING.z, (RING.rOut + RING.rIn) / 2, `fill="none" stroke="#d6cfbd" stroke-width="${L(RING.rOut - RING.rIn) + 4}"`));
for (const r of ROADS) {
  if (r.tipo === 'terra' || r.tipo === 'pedra') continue;
  add(line(r.x1, r.z1, r.x2, r.z2, `stroke="#858987" stroke-width="${L(r.w)}" stroke-linecap="${r.tipo === 'avenida' ? 'butt' : 'round'}"`));
}
add(C(RING.x, RING.z, (RING.rOut + RING.rIn) / 2, `fill="none" stroke="#858987" stroke-width="${L(RING.rOut - RING.rIn)}"`));
for (const r of ROADS) {
  if (r.tipo === 'terra' || r.tipo === 'pedra') continue;
  if (r.tipo === 'avenida') {
    add(line(r.x1, r.z1, r.x2, r.z2, `stroke="#5f8f45" stroke-width="${L(4)}"`));
    for (const s of [-5.5, 5.5]) add(line(s, r.z1, s, r.z2, 'stroke="#f2efe6" stroke-width="1.2" stroke-dasharray="9 9"'));
  } else add(line(r.x1, r.z1, r.x2, r.z2, 'stroke="#f2efe6" stroke-width="1.1" stroke-dasharray="8 9"'));
}
add(C(RING.x, RING.z, (RING.rOut + RING.rIn) / 2, 'fill="none" stroke="#f2efe6" stroke-width="1.1" stroke-dasharray="8 9"'));

// ---------- pisos ----------
for (const p of PLAZAS) add(R(p.x, p.z, p.w, p.d, `fill="${p.tipo === 'deck' ? 'url(#travertino)' : 'url(#pedra)'}" rx="${L(1.5)}"`));
add(C(RING.x, RING.z, RING.rIn, 'fill="#e2d6bf"'));

// ---------- água ----------
const pool = (p) => p.r
  ? C(p.x, p.z, p.r, 'fill="url(#agua)" stroke="#f6f1e6" stroke-width="3"')
  : R(p.x, p.z, p.w, p.d, `fill="url(#agua)" stroke="#f6f1e6" stroke-width="3" rx="${L(1)}"`);
POOLS.forEach(p => add(pool(p)));
add(line(-22, -65, 22, -65, 'stroke="#1f7fa3" stroke-width="2.5"')); // borda infinita
for (let i = 1; i < 4; i++) add(line(-52, -84 + i * 2, -28, -84 + i * 2, 'stroke="#1f6f99" stroke-width="1" opacity="0.7"'));
// fonte monumental
add(C(RING.x, RING.z, 11, 'fill="url(#agua)" stroke="#efe6d4" stroke-width="3"'));
add(C(RING.x, RING.z, 6, 'fill="#e9dfcb" stroke="#c9bb9e" stroke-width="1.5"'));
add(C(RING.x, RING.z, 4.6, 'fill="url(#agua)"'));
add(C(RING.x, RING.z, 1.6, 'fill="#efe6d4"'));
for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; add(C(RING.x + Math.cos(a) * 8.5, RING.z + Math.sin(a) * 8.5, 0.6, 'fill="#ffffff" opacity="0.9"')); }
// praça das fontes
const pf = AREAS.find(a => a.id === 'fontes');
[-15, 0, 15].forEach((dx, i) => {
  add(C(pf.x + dx, pf.z, i === 1 ? 6 : 4.2, 'fill="url(#agua)" stroke="#f3ead8" stroke-width="2.5"'));
  add(C(pf.x + dx, pf.z, 1, 'fill="#ffffff"'));
});
[-1, 1].forEach(s => add(R(pf.x, pf.z + s * 14, 40, 3.5, 'fill="#c2557a" opacity="0.85" rx="3"')));

// ---------- quadras ----------
for (const c of COURTS) {
  const g = [];
  if (c.tipo === 'futebol') {
    g.push(R(c.x, c.z, c.w, c.d, 'fill="url(#sintetico)"'));
    g.push(R(c.x, c.z, c.w - 4, c.d - 4, 'fill="none" stroke="#fff" stroke-width="1.4"'));
    g.push(line(c.x, c.z - c.d / 2 + 2, c.x, c.z + c.d / 2 - 2, 'stroke="#fff" stroke-width="1.4"'));
    g.push(C(c.x, c.z, 3, 'fill="none" stroke="#fff" stroke-width="1.4"'));
    [-1, 1].forEach(s => g.push(R(c.x + s * (c.w / 2 - 5), c.z, 6, 10, 'fill="none" stroke="#fff" stroke-width="1.4"')));
  } else if (c.tipo === 'tenis') {
    g.push(R(c.x, c.z, c.w, c.d, 'fill="#3d7a5a"'));
    g.push(R(c.x, c.z, 23.77, 10.97, 'fill="#2f5f96" stroke="#fff" stroke-width="1.3"'));
    [-1, 1].forEach(s => g.push(line(c.x - 11.885, c.z + s * 4.115, c.x + 11.885, c.z + s * 4.115, 'stroke="#fff" stroke-width="1"')));
    [-1, 1].forEach(s => g.push(line(c.x + s * 6.4, c.z - 4.115, c.x + s * 6.4, c.z + 4.115, 'stroke="#fff" stroke-width="1"')));
    g.push(line(c.x - 6.4, c.z, c.x + 6.4, c.z, 'stroke="#fff" stroke-width="1"'));
    g.push(line(c.x, c.z - 6.4, c.x, c.z + 6.4, 'stroke="#1b1b1b" stroke-width="1.6"'));
  } else if (c.tipo === 'basquete') {
    g.push(R(c.x, c.z, c.w, c.d, 'fill="#2f6f8f"'));
    g.push(R(c.x, c.z, 28, 15, 'fill="#d48a45" stroke="#fff" stroke-width="1.3"'));
    g.push(line(c.x, c.z - 7.5, c.x, c.z + 7.5, 'stroke="#fff" stroke-width="1.2"'));
    g.push(C(c.x, c.z, 1.8, 'fill="none" stroke="#fff" stroke-width="1.2"'));
    [-1, 1].forEach(s => {
      g.push(R(c.x + s * (14 - 2.9), c.z, 5.8, 4.9, 'fill="#2f6f8f" stroke="#fff" stroke-width="1.2"'));
      g.push(`<path d="M ${X(c.x + s * 14)} ${Y(c.z - 6.6)} A ${L(6.75)} ${L(6.75)} 0 0 ${s > 0 ? 0 : 1} ${X(c.x + s * 14)} ${Y(c.z + 6.6)}" fill="none" stroke="#fff" stroke-width="1.2"/>`);
    });
  } else {
    g.push(R(c.x, c.z, c.w, c.d, 'fill="url(#areia)"'));
    g.push(R(c.x, c.z, 16, 8, 'fill="none" stroke="#2c5aa0" stroke-width="1.6"'));
    g.push(line(c.x, c.z - 5, c.x, c.z + 5, 'stroke="#1b1b1b" stroke-width="1.6"'));
  }
  g.push(R(c.x, c.z, c.w, c.d, 'fill="none" stroke="#2b3a2b" stroke-width="1.2" stroke-opacity="0.65"'));
  add(g.join(''));
  if (c.nome.endsWith(' 1')) add(label(c.x, c.z - c.d / 2 - 3.2, c.nome.replace(/ 1$/, ' ×4'), 11));
}
// bebedouros e bancos ao longo do caminho da área de esportes
for (let z = -256; z <= -70; z += 12) {
  add(R(224.2, z, 1.2, 4, 'fill="#8a5a33"'));
  if ((z + 256) % 24 === 0) add(R(229.8, z + 6, 1.4, 1.4, 'fill="#3aa0d8" stroke="#fff" stroke-width="0.8"'));
}

// ---------- plantação ----------
for (const p of PLOTS) {
  const g = [];
  if (p.apoio) {
    g.push(R(p.x, p.z, p.w, p.d, 'fill="#86ad62"'));
    g.push(`<ellipse cx="${X(p.x + 8)}" cy="${Y(p.z + 4)}" rx="${L(17)}" ry="${L(10)}" fill="url(#agua)" stroke="#6f8f5a" stroke-width="1.5"/>`);
    g.push(`<g filter="url(#sombra)">${R(p.x - 18, p.z - 12, 16, 10, 'fill="#a8452f"')}${line(p.x - 26, p.z - 12, p.x - 10, p.z - 12, 'stroke="#7d2f1f" stroke-width="1.2"')}${C(p.x - 22, p.z + 8, 2.2, 'fill="#c9ced2" stroke="#8d969b"')}</g>`);
  } else if (p.estufa) {
    g.push(R(p.x, p.z, p.w, p.d, 'fill="#7c9d5c"'));
    g.push(`<g filter="url(#sombra)">${R(p.x, p.z, p.w - 8, p.d - 10, 'fill="#e9f1ef" stroke="#b8c8c4" stroke-width="1"')}</g>`);
    for (let i = -24; i <= 24; i += 4) g.push(line(p.x + i, p.z - 20, p.x + i, p.z + 20, 'stroke="#b8c8c4" stroke-width="0.8"'));
    for (let i = -16; i <= 16; i += 8) for (let j = -22; j <= 22; j += 6) g.push(C(p.x + j, p.z + i, 1.7, 'fill="#6b8f4e" opacity="0.55"'));
  } else {
    const tree = ['Abacate', 'Banana'].includes(p.nome);
    g.push(R(p.x, p.z, p.w, p.d, `fill="${tree ? '#7fa65a' : '#8b6a48'}"`));
    if (tree) {
      for (let i = -p.d / 2 + 5; i <= p.d / 2 - 4; i += 7) for (let j = -p.w / 2 + 5; j <= p.w / 2 - 4; j += 7)
        g.push(C(p.x + j + (rnd() - 0.5), p.z + i + (rnd() - 0.5), p.nome === 'Banana' ? 2.3 : 3, `fill="${p.nome === 'Banana' ? '#a7c94f' : '#3f6b2c'}" filter="url(#sombraLeve)"`));
    } else {
      const rowColor = { Amoras: '#3e5b2c', Milho: '#a9a64a', Pimenta: '#4c7a32', Cenoura: '#7fae4f' }[p.nome] || '#4c7a32';
      const sp = p.nome === 'Milho' ? 2.2 : 3;
      for (let i = -p.d / 2 + 2; i <= p.d / 2 - 2; i += sp) g.push(line(p.x - p.w / 2 + 2, p.z + i, p.x + p.w / 2 - 2, p.z + i, `stroke="${rowColor}" stroke-width="${L(sp * 0.55)}"`));
      if (p.nome === 'Pimenta' || p.nome === 'Amoras')
        for (let k = 0; k < 260; k++) g.push(C(p.x + (rnd() - 0.5) * (p.w - 4), p.z + Math.round((rnd() - 0.5) * (p.d - 4) / sp) * sp, 0.45, `fill="${p.cor}"`));
    }
  }
  g.push(R(p.x, p.z, p.w, p.d, 'fill="none" stroke="#5a4a32" stroke-width="1" stroke-opacity="0.5"'));
  add(g.join(''));
  add(label(p.x, p.z - p.d / 2 + 4, p.nome, 11));
}

// ---------- edifícios (com sombra) ----------
const B = [];
// muro com abertura do portal
const mx0 = X(SITE.minX), my0 = Y(SITE.minZ), mx1 = X(SITE.maxX), my1 = Y(SITE.maxZ);
add(`<path d="M ${X(-11)} ${my1} L ${mx0} ${my1} L ${mx0} ${my0} L ${mx1} ${my0} L ${mx1} ${my1} L ${X(11)} ${my1}" fill="none" stroke="#6d5c48" stroke-width="3.5"/>`);
// portal + guarita
B.push(R(-15, 271, 8, 8, 'fill="#cdb58c" stroke="#a88f63" stroke-width="1"'), R(15, 271, 8, 8, 'fill="#cdb58c" stroke="#a88f63" stroke-width="1"'));
B.push(R(0, 271, 22, 3, 'fill="#bfa478"'), R(-23, 272, 8, 3, 'fill="#d5c09a"'), R(23, 272, 8, 3, 'fill="#d5c09a"'));
B.push(R(23, 258.5, 10, 7, 'fill="#f1ece2" stroke="#9fb8c4" stroke-width="2"'));
// estacionamento coberto com placas solares
const est = AREAS.find(a => a.id === 'estacionamento');
add(R(est.x, est.z, est.w, est.d, 'fill="#7b7f7d" rx="3"'));
for (let i = 0; i < 30; i++) {
  const x = est.x - est.w / 2 + 4 + i * 2.8;
  add(line(x, est.z + 9, x, est.z + 26, 'stroke="#e9e6dc" stroke-width="1"'));
  add(line(x, est.z - 26, x, est.z - 9, 'stroke="#e9e6dc" stroke-width="1"'));
  if (rnd() > 0.45) add(R(x + 1.4, est.z + 17.5, 1.9, 4.6, `fill="${['#c0392b', '#ecf0f1', '#2c3e50', '#7f8c8d', '#1f3a93', '#d4ac0d'][Math.floor(rnd() * 6)]}" rx="0.8"`));
}
B.push(R(est.x, est.z - 17.5, est.w - 6, 16, 'fill="url(#solar)" stroke="#9aa6b2" stroke-width="1" opacity="0.96"'));
// galeria dos carros (cobertura de vidro, carros aparecendo)
const gal = AREAS.find(a => a.id === 'galeria');
add(R(gal.x, gal.z, gal.w, gal.d, 'fill="#e9e4da"'));
for (let i = 0; i < 9; i++) {
  const cx = gal.x - 20 + (i % 3) * 20, cz = gal.z - 9 + Math.floor(i / 3) * 9;
  add(C(cx, cz, 4, 'fill="#d9d2c4" stroke="#bfb6a5"'));
  add(R(cx, cz, 4.6, 2, `fill="${['#5b0f1a', '#2f5d8a', '#0d0d0f', '#8f9399', '#f2f2ee', '#1c1c1e', '#9fb7c4', '#6d7b86', '#dcdfe3'][i]}" rx="0.9"`));
}
B.push(R(gal.x, gal.z, gal.w, gal.d, 'fill="#bcd6e0" fill-opacity="0.38" stroke="#4f6470" stroke-width="2"'));
for (let i = 1; i < 8; i++) add(line(gal.x - gal.w / 2 + i * 8, gal.z - gal.d / 2, gal.x - gal.w / 2 + i * 8, gal.z + gal.d / 2, 'stroke="#4f6470" stroke-width="0.8" opacity="0.6"'));
// capela (telhado colonial + torre do sino a leste)
const cap = AREAS.find(a => a.id === 'capela');
B.push(`<g>${R(cap.x, cap.z - 3.5, cap.w, 7, 'fill="#b9583a"')}${R(cap.x, cap.z + 3.5, cap.w, 7, 'fill="#9c4529"')}${line(cap.x - 16, cap.z, cap.x + 16, cap.z, 'stroke="#7d3520" stroke-width="1.4"')}</g>`);
B.push(`<g>${R(cap.x + 13, cap.z, 7, 7, 'fill="#f3f1ea" stroke="#2f6db3" stroke-width="1.5"')}${line(cap.x + 9.5, cap.z - 3.5, cap.x + 16.5, cap.z + 3.5, 'stroke="#2f6db3" stroke-width="1"')}${line(cap.x + 16.5, cap.z - 3.5, cap.x + 9.5, cap.z + 3.5, 'stroke="#2f6db3" stroke-width="1"')}</g>`);
// mansão moderna estilo Califórnia: volumes empilhados e deslocados, lajes brancas com beiral
const man = AREAS.find(a => a.id === 'mansao');
add(R(man.x, man.z, 80, 44, 'fill="none" stroke="#6d5c48" stroke-width="1.2" stroke-dasharray="6 5"'));
const vol = id => LEVELS.find(l => l.id === id);
const slab = (l, o, a) => R((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, l.x1 - l.x0 + 2 * o, l.z1 - l.z0 + 2 * o, a);
B.push(`<g>${slab(vol('t'), 1.5, 'fill="#f3f2ee" stroke="#9a9a94" stroke-width="1"')}${slab(vol('t'), -1, 'fill="#86a95f"')}</g>`);
B.push(`<g>${slab(vol('a2'), 1.5, 'fill="#f5f4f0" stroke="#9a9a94" stroke-width="1"')}${slab(vol('a2'), -1, 'fill="url(#madeira)"')}</g>`);
B.push(`<g>${slab(vol('a3'), 1.5, 'fill="#f7f6f2" stroke="#8f8f8a" stroke-width="1.1"')}${slab(vol('a3'), -1, 'fill="url(#madeira)"')}</g>`);
B.push(`<g>${slab(vol('a4'), 3, 'fill="#fbfaf7" stroke="#8a8a85" stroke-width="1.2"')}${R(-6, -1, 40, 18, 'fill="url(#solar)" stroke="#9aa6b2" stroke-width="0.8"')}</g>`);
B.push(R(32, 6, 9, 5, 'fill="url(#agua)" stroke="#f6f1e6" stroke-width="2"')); // piscina do terraço
B.push(R(0, 25, 22, 12, 'fill="#fbfaf7" stroke="#8a8a85" stroke-width="1"')); // marquise de entrada
add(R(-22, 22.5, 14, 3, 'fill="url(#agua)"'), R(22, 22.5, 14, 3, 'fill="url(#agua)"'));
// vestiário da área de esportes
B.push(R(VESTIARIO.x, VESTIARIO.z, VESTIARIO.w, VESTIARIO.d, 'fill="#f3f2ee" stroke="#8f8f8a" stroke-width="1"'), R(VESTIARIO.x, VESTIARIO.z, VESTIARIO.w - 6, VESTIARIO.d - 6, 'fill="#86a95f"'));
// churrasqueira
const ch = AREAS.find(a => a.id === 'churrasqueira');
add(R(ch.x, ch.z, ch.w, ch.d, 'fill="#d9cbb1" rx="2"'));
B.push(R(ch.x - 6, ch.z, 12, ch.d - 2, 'fill="#3a3d40"'));
for (let i = 0; i < 9; i++) add(line(ch.x + 1 + i * 1.3, ch.z - 7, ch.x + 1 + i * 1.3, ch.z + 7, 'stroke="#7a5432" stroke-width="2"'));
// playground
const pg = AREAS.find(a => a.id === 'playground');
add(R(pg.x, pg.z, pg.w, pg.d, 'fill="#e98b5d" rx="6"'));
add(C(pg.x + 8, pg.z + 6, 5, 'fill="url(#areia)"'));
B.push(R(pg.x - 7, pg.z - 5, 6, 6, 'fill="#d63b3b"'), R(pg.x - 1, pg.z - 5, 8, 2, 'fill="#f2c230"'), R(pg.x + 8, pg.z - 7, 9, 3, 'fill="#2f6db3"'));
// parque aquático (galpão abobadado translúcido + toboáguas externos)
const aq = AREAS.find(a => a.id === 'aquatico');
add(`<path d="M ${X(aq.x - aq.w / 2)} ${Y(aq.z + 6)} C ${X(aq.x - aq.w / 2 - 22)} ${Y(aq.z + 20)}, ${X(aq.x - aq.w / 2 - 26)} ${Y(aq.z - 20)}, ${X(aq.x - aq.w / 2 - 6)} ${Y(aq.z - 18)}" fill="none" stroke="#e0472f" stroke-width="${L(2.2)}" stroke-linecap="round" filter="url(#sombra)"/>`);
add(`<path d="M ${X(aq.x - aq.w / 2)} ${Y(aq.z - 12)} C ${X(aq.x - aq.w / 2 - 16)} ${Y(aq.z - 30)}, ${X(aq.x - aq.w / 2 - 30)} ${Y(aq.z + 2)}, ${X(aq.x - aq.w / 2 - 4)} ${Y(aq.z + 20)}" fill="none" stroke="#f2b632" stroke-width="${L(2.2)}" stroke-linecap="round" filter="url(#sombra)"/>`);
add(R(aq.x, aq.z, aq.w, aq.d, 'fill="#9edbe9"'));
add(R(aq.x + 10, aq.z, 50, 30, 'fill="url(#agua)"'));
B.push(R(aq.x, aq.z, aq.w, aq.d, 'fill="url(#abobada)" fill-opacity="0.82" stroke="#7d97a3" stroke-width="2"'));
// salão de festas francês + jardim francês
const fe = AREAS.find(a => a.id === 'festas');
add(R(fe.x, 80, 72, 72, 'fill="#e8dfc9"'));
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const cx = fe.x + sx * 17, cz = 80 + sz * 17;
  add(R(cx, cz, 28, 28, 'fill="#3f6e35" rx="3"'));
  add(`<path d="M ${X(cx - 10)} ${Y(cz)} Q ${X(cx)} ${Y(cz - 12)} ${X(cx + 10)} ${Y(cz)} Q ${X(cx)} ${Y(cz + 12)} ${X(cx - 10)} ${Y(cz)} Z" fill="none" stroke="#e8dfc9" stroke-width="2.2"/>`);
  add(C(cx, cz, 2.6, 'fill="#c45a7c"'));
}
add(C(fe.x, 80, 6, 'fill="url(#agua)" stroke="#f3ead8" stroke-width="2.5"'));
B.push(R(fe.x, fe.z, fe.w, fe.d, 'fill="#5b636d" stroke="#3f454c" stroke-width="1.2"'));
B.push(R(fe.x, fe.z, fe.w - 10, fe.d - 10, 'fill="#8b939c" stroke="#c9a54a" stroke-width="1.6"'));
B.push(`<ellipse cx="${X(fe.x)}" cy="${Y(fe.z + 4)}" rx="${L(9)}" ry="${L(7)}" fill="#6f7882" stroke="#c9a54a" stroke-width="1.6"/>`);
// área de treino Fortnite
const fo = AREAS.find(a => a.id === 'fortnite');
add(R(fo.x, fo.z, fo.w, fo.d, 'fill="#a49478" rx="4"'));
add(C(fo.x, fo.z, 24, 'fill="none" stroke="#8a4fd8" stroke-width="2.5" stroke-dasharray="10 6"'));
[[-30, -14, 10, 6, '#b07a42'], [-14, 10, 8, 8, '#a14a3a'], [8, -12, 12, 5, '#8d99a6'], [26, 8, 8, 12, '#b07a42'], [0, 4, 6, 6, '#5b6cff'], [-30, 14, 6, 10, '#8d99a6']]
  .forEach(([dx, dz, w, d, c]) => B.push(R(fo.x + dx, fo.z + dz, w, d, `fill="${c}" stroke="#2b2b2b" stroke-width="0.8"`)));
// mirante
B.push(C(mir.x, mir.z, 6, 'fill="#7b6a58" stroke="#4d4136" stroke-width="1.2"'), C(mir.x, mir.z, 3, 'fill="#c9b79c"'));
add(`<path d="M ${X(0)} ${Y(-188)} C ${X(16)} ${Y(-196)}, ${X(18)} ${Y(-214)}, ${X(7)} ${Y(-222)}" fill="none" stroke="#e2d6bf" stroke-width="${L(3)}" stroke-linecap="round"/>`);
// emissoras
for (const id of ['tv-taubate', 'tv-sjc']) {
  const tv = AREAS.find(a => a.id === id);
  add(R(tv.x, tv.z + tv.d / 2 + 5, tv.w, 8, 'fill="#8a8d8b"'));
  B.push(R(tv.x, tv.z, tv.w, tv.d, 'fill="#f1f2f3" stroke="#a9b0b6" stroke-width="1.2"'));
  B.push(R(tv.x - tv.w / 4, tv.z, tv.w / 2 - 4, tv.d - 6, 'fill="#c9ced3" stroke="#a9b0b6" stroke-width="1"'));
  B.push(R(tv.x + tv.w / 4, tv.z - tv.d / 2 + 2.5, tv.w / 2 - 2, 2.6, `fill="${id === 'tv-sjc' ? '#1f5fbf' : '#c8102e'}"`));
  for (let i = 0; i < 3; i++) B.push(C(tv.x + 4 + i * 6, tv.z + 4, 2.2, 'fill="#ffffff" stroke="#8d969b" stroke-width="0.8"'));
}
for (const t of TOWERS) {
  for (const a of [0, 2.1, 4.2]) add(line(t.x, t.z, t.x + Math.cos(a) * 14, t.z + Math.sin(a) * 14, 'stroke="#55606a" stroke-width="0.6"'));
  B.push(R(t.x, t.z, 4, 4, 'fill="#ffffff" stroke="#c8102e" stroke-width="2"'));
}
add(`<g filter="url(#sombra)">${B.join('')}</g>`);

// ---------- árvores ----------
const blocked = [];
const block = (x, z, w, d, m = 6) => blocked.push([x - w / 2 - m, z - d / 2 - m, x + w / 2 + m, z + d / 2 + m]);
AREAS.forEach(a => a.r ? block(a.x, a.z, a.r * 2, a.r * 2, a.id === 'mirante' ? -16 : 4) : block(a.x, a.z, a.w, a.d));
ROADS.forEach(r => block((r.x1 + r.x2) / 2, (r.z1 + r.z2) / 2, Math.abs(r.x2 - r.x1) + r.w, Math.abs(r.z2 - r.z1) + r.w, 4));
PLAZAS.forEach(p => block(p.x, p.z, p.w, p.d, 3));
COURTS.forEach(c => block(c.x, c.z, c.w, c.d, 4));
PLOTS.forEach(p => block(p.x, p.z, p.w, p.d, 3));
block(RING.x, RING.z, RING.rOut * 2, RING.rOut * 2, 4);
block(220, 80, 72, 72, 3);
block(0, 2, 80, 44, 4);
block(VESTIARIO.x, VESTIARIO.z, VESTIARIO.w, VESTIARIO.d, 4);
TOWERS.forEach(t => block(t.x, t.z, 30, 30, 0));
const free = (x, z) => !blocked.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
const trees = [];
const near = (x, z, m) => trees.some(t => (t[0] - x) ** 2 + (t[1] - z) ** 2 < m * m);
for (let x = SITE.minX + 7; x <= SITE.maxX - 7; x += 12) for (const z of [SITE.minZ + 7, SITE.maxZ - 7]) if (Math.abs(x) > 30 && free(x, z)) trees.push([x, z, 4 + rnd() * 1.5]);
for (let z = SITE.minZ + 19; z <= SITE.maxZ - 19; z += 12) for (const x of [SITE.minX + 7, SITE.maxX - 7]) if (free(x, z)) trees.push([x, z, 4 + rnd() * 1.5]);
for (let k = 0; k < 9000 && trees.length < 640; k++) {
  const x = SITE.minX + 12 + rnd() * (SITE.maxX - SITE.minX - 24), z = SITE.minZ + 12 + rnd() * (SITE.maxZ - SITE.minZ - 24);
  if (free(x, z) && !near(x, z, 8.5)) trees.push([x, z, 2.8 + rnd() * 2.6]);
}
const palms = [];
for (let z = 100; z <= 262; z += 11) if (Math.abs(z - 215) > 7 && Math.abs(z - 128) > 6) palms.push([-12, z], [12, z]);
for (const [x, z, r] of trees) add(C(x, z, r, `fill="url(#copa${Math.floor(rnd() * 3)})" filter="url(#sombraLeve)"`));
for (const [x, z] of palms) {
  const g = [];
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + rnd(); g.push(line(x, z, x + Math.cos(a) * 3.6, z + Math.sin(a) * 3.6, 'stroke="#4f8a34" stroke-width="2.6" stroke-linecap="round"')); }
  add(`<g filter="url(#sombraLeve)">${g.join('')}${C(x, z, 0.9, 'fill="#7a5a36"')}</g>`);
}
add(label(-0.2, 160, 'Avenida das Palmeiras', 11, `transform="rotate(-90 ${X(-0.2)} ${Y(160)})" fill="#f4f1e6" class="lblc"`));

// ---------- marcadores numerados ----------
const pos = { mansao: [0, -4], piscinas: [0, -92], fonte: [0, 70], plantacao: [-240, 147], esportes: [227, -172], mirante: [0, -246],
  aquatico: [-218, -40], portal: [0, 266], estacionamento: [-85, 236], galeria: [85, 236] };
for (const a of AREAS) {
  const [x, z] = pos[a.id] || [a.x, a.z];
  add(`<g filter="url(#sombraLeve)"><circle cx="${X(x)}" cy="${Y(z)}" r="13" fill="#b4122b" stroke="#fff" stroke-width="2.5"/><text x="${X(x)}" y="${Y(z) + 0.5}" font-size="13" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="middle">${a.n}</text></g>`);
}

// ---------- painel da legenda ----------
const px = MAPW + 30;
let py = 64;
const P = [];
P.push(`<text x="${px}" y="${py}" font-size="30" font-weight="700" fill="#1d2a1f" font-family="Inter Display, Inter">Casarão da Rede</text>`);
P.push(`<text x="${px}" y="${py += 36}" font-size="30" font-weight="700" fill="#1d2a1f" font-family="Inter Display, Inter">Vanguarda de Fãs</text>`);
P.push(`<text x="${px}" y="${py += 30}" font-size="16" fill="#55605a">Plano de implantação · proposta para aprovação</text>`);
P.push(`<text x="${px}" y="${py += 24}" font-size="16" fill="#1d2a1f">Taubaté (SP) · ~36 ha · Orçamento R$ 350 milhões</text>`);
py += 34;
// norte e escala
P.push(`<g transform="translate(${px + 14} ${py + 6})"><path d="M 0 -16 L 9 12 L 0 6 L -9 12 Z" fill="#1d2a1f"/><text x="0" y="-22" font-size="13" font-weight="700" text-anchor="middle" fill="#1d2a1f">N</text></g>`);
const sx = px + 60;
P.push(`<rect x="${sx}" y="${py}" width="${L(50)}" height="8" fill="#1d2a1f"/><rect x="${sx + L(50)}" y="${py}" width="${L(50)}" height="8" fill="#fff" stroke="#1d2a1f"/>`);
P.push(`<text x="${sx}" y="${py + 24}" font-size="12" fill="#1d2a1f">0</text><text x="${sx + L(50)}" y="${py + 24}" font-size="12" text-anchor="middle" fill="#1d2a1f">50</text><text x="${sx + L(100)}" y="${py + 24}" font-size="12" text-anchor="middle" fill="#1d2a1f">100 m</text>`);
py += 52;
for (const a of AREAS) {
  P.push(`<circle cx="${px + 12}" cy="${py}" r="11" fill="#b4122b"/><text x="${px + 12}" y="${py + 0.5}" font-size="11.5" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="middle">${a.n}</text>`);
  P.push(`<text x="${px + 32}" y="${py + 0.5}" font-size="15" fill="#1d2a1f" dominant-baseline="middle">${esc(a.nome)}</text>`);
  py += 27;
}
py += 18;
P.push(`<text x="${px}" y="${py}" font-size="17" font-weight="700" fill="#1d2a1f">Mansão: corte dos 6 níveis</text>`);
py += 14;
const lv = [...LEVELS].reverse();
lv.forEach((l, i) => {
  const under = l.id.startsWith('b');
  const yy = py + i * 31 + (under ? 22 : 0);
  P.push(`<rect x="${px}" y="${yy}" width="${PW - 60}" height="26" rx="3" fill="${under ? '#d9cdb8' : '#efe6d4'}" stroke="${under ? '#a89778' : '#c7b694'}"/>`);
  P.push(`<text x="${px + 10}" y="${yy + 13.5}" font-size="13.5" font-weight="700" fill="#1d2a1f" dominant-baseline="middle">${esc(l.nome)}</text>`);
  P.push(`<text x="${px + 104}" y="${yy + 13.5}" font-size="13.5" fill="#33403a" dominant-baseline="middle">${esc(l.tema)}</text>`);
});
const gy = py + 4 * 31 + 4;
P.push(`<line x1="${px - 8}" y1="${gy}" x2="${px + PW - 52}" y2="${gy}" stroke="#5a7a3a" stroke-width="3"/><text x="${px + PW - 60}" y="${gy + 12}" font-size="11" text-anchor="end" fill="#5a7a3a">nível do jardim</text>`);
py += 6 * 31 + 44;
P.push(`<text x="${px}" y="${py}" font-size="12" fill="#6a736d">Projeto pessoal de fã, sem fins comerciais.</text>`);
P.push(`<text x="${px}" y="${py + 17}" font-size="12" fill="#6a736d">Nenhum logotipo oficial reproduzido.</text>`);

const defs = `<defs>
<pattern id="grama" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#8db766"/><rect width="20" height="40" fill="#87b061"/></pattern>
<filter id="ruido" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0.2  0 0 0 0 0.3  0 0 0 0 0.1  0 0 0 1.6 -0.55"/></filter>
<pattern id="pedra" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#e6dac4"/><path d="M0 0H8M0 0V8" stroke="#d2c3a6" stroke-width="0.8"/></pattern>
<pattern id="travertino" width="12" height="6" patternUnits="userSpaceOnUse"><rect width="12" height="6" fill="#ece3d2"/><path d="M0 0H12M0 0V6" stroke="#dacdb4" stroke-width="0.7"/></pattern>
<pattern id="sintetico" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#4c9a3d"/><rect width="8" height="16" fill="#47923a"/></pattern>
<pattern id="areia" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#ead9ad"/><circle cx="2" cy="3" r="0.6" fill="#d8c48f"/></pattern>
<pattern id="madeira" width="6" height="40" patternUnits="userSpaceOnUse"><rect width="6" height="40" fill="#b9845a"/><path d="M0 0V40" stroke="#9c6b45" stroke-width="0.8"/></pattern>
<pattern id="solar" width="10" height="6" patternUnits="userSpaceOnUse"><rect width="10" height="6" fill="#26405f"/><path d="M0 0H10M0 0V6" stroke="#6f87a3" stroke-width="0.7"/></pattern>
<linearGradient id="agua" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fdcec"/><stop offset="1" stop-color="#2a9cc4"/></linearGradient>
<linearGradient id="abobada" x1="0" y1="0" x2="1" y2="0" spreadMethod="repeat" gradientTransform="scale(0.0625 1)"><stop offset="0" stop-color="#c9dde5"/><stop offset="0.5" stop-color="#f2f8fa"/><stop offset="1" stop-color="#c9dde5"/></linearGradient>
<radialGradient id="cupula" cx="0.38" cy="0.35" r="0.7"><stop offset="0" stop-color="#f6e9b8"/><stop offset="1" stop-color="#b8923e"/></radialGradient>
<radialGradient id="copa0" cx="0.35" cy="0.35" r="0.75"><stop offset="0" stop-color="#6fa24a"/><stop offset="1" stop-color="#2f5a22"/></radialGradient>
<radialGradient id="copa1" cx="0.35" cy="0.35" r="0.75"><stop offset="0" stop-color="#7cab4f"/><stop offset="1" stop-color="#386a27"/></radialGradient>
<radialGradient id="copa2" cx="0.35" cy="0.35" r="0.75"><stop offset="0" stop-color="#5e9443"/><stop offset="1" stop-color="#26501d"/></radialGradient>
<filter id="sombra" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="4" dy="5" stdDeviation="2.2" flood-color="#1b2a14" flood-opacity="0.42"/></filter>
<filter id="sombraLeve" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="2.5" dy="3" stdDeviation="1.4" flood-color="#1b2a14" flood-opacity="0.38"/></filter>
</defs>`;
const style = `<style>text{font-family:Inter,'DejaVu Sans',sans-serif}.lbl{fill:#1d2a1f;font-weight:600;paint-order:stroke;stroke:#f7f5ef;stroke-width:3px;stroke-linejoin:round}.lblc{fill:#f4f1e6;stroke:none;font-weight:600;letter-spacing:.04em}</style>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${style}${defs}${out.join('\n')}${P.join('\n')}</svg>`;
writeFileSync(join(here, 'implantacao.svg'), svg);
console.log('SVG', W, 'x', H, (svg.length / 1024).toFixed(0), 'KB;', trees.length, 'árvores,', palms.length, 'palmeiras');

if (!process.argv.includes('--sem-png')) {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(here, 'implantacao.jpg'), type: 'jpeg', quality: 88, clip: { x: 0, y: 0, width: W, height: H } });
  await browser.close();
  console.log('JPG ok');
}
