// Confere as contas do orçamento e falha se algo passar do teto.
// Uso: node tools/conferir_orcamento.mjs
import { TETO, TAXA_99, NIVEIS, VINHETAS, calcular, precoNivel, brl, duracao } from '../src/data.js';

const r = calcular();
const ok = (cond, msg) => { if (!cond) { console.error('ERRO:', msg); process.exit(1); } };

console.log(`Teto: ${brl(TETO)} | taxa 99Freelas considerada: ${TAXA_99 * 100}%`);
console.log(`Duração total das 20 vinhetas: ${r.duracaoTotal.toFixed(1)} s`);
console.log('\nOpção A (pacote):');
console.log(`  3D ${brl(r.a.anim3d)} + trilhas ${brl(r.a.trilha)} = ${brl(r.a.subtotal)} | reserva ${brl(r.a.reserva)} | por vinheta ${brl(r.a.porVinheta)}`);
r.a.etapas.forEach((e) => console.log(`  ${e.nome} (${e.escopo}): ${brl(e.valor)}`));
console.log('\nOpção B (avulsa) – preços por nível:');
for (const k of Object.keys(NIVEIS)) { const p = precoNivel(k); console.log(`  ${p.rotulo}: 3D ${brl(p.anim3d)} + trilha ${brl(p.trilha)} + taxa ${brl(p.taxa)} = ${brl(p.final)} (x${r.b.contagem[k]})`); }
r.b.avulsas.forEach((v) => console.log(`  ${String(v.n).padStart(2)} ${v.nome.padEnd(16)} ${duracao(v).toFixed(1).padStart(5)} s  ${v.nivel.padEnd(9)} ${brl(v.preco).padStart(9)}  acum ${brl(v.acumulado).padStart(10)} ${v.cabe ? '' : '<- acima do teto'}`));
console.log(`  Total das 20: ${brl(r.b.total)} (acima do teto em ${brl(r.b.acimaDoTeto)}) | média ${brl(r.b.porVinheta)}`);
console.log(`  Cabem na ordem original: ${r.b.cabemOrdem} (${brl(r.b.gastoOrdem)}, sobra ${brl(r.b.sobraOrdem)}) | escolhendo as mais baratas: ${r.b.maxEscolhendo} (${brl(r.b.gastoEscolhendo)})`);
console.log(`\nEconomia do pacote vs 20 avulsas: ${brl(r.economia)} (${(r.economiaPct * 100).toFixed(1)}%)`);

ok(r.a.subtotal + r.a.reserva === TETO, 'opção A não fecha no teto');
ok(r.a.reserva >= 0, 'opção A estoura o teto');
ok(r.a.etapas.reduce((s, e) => s + e.valor, 0) === r.a.subtotal, 'etapas não somam o subtotal');
ok(r.b.gastoOrdem <= TETO && r.b.gastoEscolhendo <= TETO, 'opção B passou do teto');
ok(VINHETAS.length === 20, 'são 20 vinhetas');
console.log('\nConferência OK.');
