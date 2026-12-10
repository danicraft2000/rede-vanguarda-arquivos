// Fonte única dos números do orçamento. O vídeo, o roteiro e a conferência
// (tools/conferir_orcamento.mjs) leem tudo daqui.

export const TETO = 8750; // Prêmio Empreenda Senac (R$)
export const TAXA_99 = 0.20; // pior caso da taxa do 99Freelas (5% a 20% sobre a oferta)

// As 20 vinhetas do vídeo original (2004), na ordem em que aparecem.
// ini/fim = tempo no arquivo original (s); nivel = complexidade estimada.
export const VINHETAS = [
  { n: 1, nome: 'Abertura', detalhe: 'contagem + logo V', ini: 0.60, fim: 17.95, nivel: 'complexa', thumb: 15.5 },
  { n: 2, nome: 'Bom Dia', detalhe: 'cubos prismáticos', ini: 18.35, fim: 27.33, nivel: 'complexa', thumb: 26.0 },
  { n: 3, nome: 'News', detalhe: 'linhas neon', ini: 27.33, fim: 34.00, nivel: 'media', thumb: 32.0 },
  { n: 4, nome: 'Esporte', detalhe: 'bolas 3D', ini: 34.47, fim: 46.15, nivel: 'complexa', thumb: 44.6 },
  { n: 5, nome: 'Serviço', detalhe: 'barras azuis', ini: 46.31, fim: 54.22, nivel: 'media', thumb: 51.5 },
  { n: 6, nome: 'Comunidade', detalhe: 'letras voando', ini: 54.75, fim: 62.64, nivel: 'media', thumb: 62.0 },
  { n: 7, nome: 'Especial', detalhe: 'raios arco-íris', ini: 62.91, fim: 74.84, nivel: 'complexa', thumb: 73.0 },
  { n: 8, nome: 'Verão', detalhe: 'textura pôr do sol', ini: 74.84, fim: 86.55, nivel: 'media', thumb: 85.8 },
  { n: 9, nome: 'Inverno', detalhe: 'gelo e neve', ini: 86.55, fim: 93.76, nivel: 'media', thumb: 91.0 },
  { n: 10, nome: 'Espaço', detalhe: 'túnel de luz', ini: 94.89, fim: 105.67, nivel: 'media', thumb: 104.0 },
  { n: 11, nome: 'Agenda', detalhe: 'letras coloridas', ini: 105.74, fim: 112.38, nivel: 'media', thumb: 110.0 },
  { n: 12, nome: 'Vídeo', detalhe: 'neon em túnel', ini: 112.61, fim: 122.82, nivel: 'media', thumb: 121.4 },
  { n: 13, nome: 'Papo', detalhe: 'letras de vidro', ini: 122.96, fim: 133.00, nivel: 'media', thumb: 130.6 },
  { n: 14, nome: 'Gente', detalhe: 'letras coloridas', ini: 134.03, fim: 142.34, nivel: 'media', thumb: 140.4 },
  { n: 15, nome: 'Motor', detalhe: 'pistão e fogo', ini: 142.48, fim: 152.49, nivel: 'complexa', thumb: 150.4 },
  { n: 16, nome: 'Mix', detalhe: 'letras girando', ini: 152.85, fim: 160.16, nivel: 'media', thumb: 158.6 },
  { n: 17, nome: 'Aventura', detalhe: 'extrusão arco-íris', ini: 160.29, fim: 169.74, nivel: 'complexa', thumb: 167.0 },
  { n: 18, nome: 'Viola Turbinada', detalhe: 'viola 3D', ini: 169.80, fim: 176.81, nivel: 'complexa', thumb: 175.6 },
  { n: 19, nome: 'Assinatura', detalhe: 'VAN GUAR DA', ini: 177.21, fim: 178.78, nivel: 'simples', thumb: 178.0 },
  { n: 20, nome: 'Encerramento', detalhe: 'pirâmides + logo V', ini: 178.91, fim: 193.29, nivel: 'media', thumb: 190.0 },
];

// Opção B: cada vinheta é um projeto avulso (oferta líquida ao freelancer + taxa).
export const NIVEIS = {
  simples: { rotulo: 'Simples', anim3d: 200, trilha: 70 },
  media: { rotulo: 'Média', anim3d: 340, trilha: 110 },
  complexa: { rotulo: 'Complexa', anim3d: 480, trilha: 150 },
};

// Opção A: pacote único com reaproveitamento do kit de assets 3D e dos timbres.
export const PACOTE = {
  anim3d: 5000, // líquido: kit de assets + animação e render das 20
  trilha: 1500, // líquido: 20 trilhas recriadas + mixagem/master
  etapas: [
    { nome: 'Etapa 1', escopo: 'kit 3D + vinheta piloto', fatia: 0.25 },
    { nome: 'Etapa 2', escopo: 'vinhetas 2 a 10', fatia: 0.40 },
    { nome: 'Etapa 3', escopo: 'vinhetas 11 a 20 + mix final', fatia: 0.35 },
  ],
};

export const comTaxa = (v) => Math.round(v * (1 + TAXA_99));
export const duracao = (v) => v.fim - v.ini;

export function precoNivel(nivel) {
  const p = NIVEIS[nivel];
  const liquido = p.anim3d + p.trilha;
  return { ...p, liquido, taxa: comTaxa(liquido) - liquido, final: comTaxa(liquido) };
}

export function calcular() {
  const a3d = comTaxa(PACOTE.anim3d);
  const atr = comTaxa(PACOTE.trilha);
  const subtotalA = a3d + atr;
  const reserva = TETO - subtotalA;
  const etapas = PACOTE.etapas.map((e) => ({ ...e, valor: Math.round(subtotalA * e.fatia) }));

  let acum = 0;
  const avulsas = VINHETAS.map((v) => {
    const preco = precoNivel(v.nivel).final;
    acum += preco;
    return { ...v, preco, acumulado: acum, cabe: acum <= TETO };
  });
  const totalB = acum;
  const cabemOrdem = avulsas.filter((v) => v.cabe).length;
  const gastoOrdem = cabemOrdem ? avulsas[cabemOrdem - 1].acumulado : 0;

  // Máximo de vinhetas no teto escolhendo as mais baratas primeiro.
  let soma = 0, maxEscolhendo = 0;
  for (const p of avulsas.map((v) => v.preco).sort((x, y) => x - y)) {
    if (soma + p > TETO) break;
    soma += p; maxEscolhendo++;
  }
  const contagem = { simples: 0, media: 0, complexa: 0 };
  VINHETAS.forEach((v) => contagem[v.nivel]++);

  return {
    a: { anim3d: a3d, trilha: atr, subtotal: subtotalA, reserva, porVinheta: Math.round(subtotalA / VINHETAS.length), etapas },
    b: { avulsas, total: totalB, acimaDoTeto: totalB - TETO, cabemOrdem, gastoOrdem, sobraOrdem: TETO - gastoOrdem,
         maxEscolhendo, gastoEscolhendo: soma, porVinheta: Math.round(totalB / VINHETAS.length), contagem },
    economia: totalB - subtotalA,
    economiaPct: (totalB - subtotalA) / totalB,
    duracaoTotal: VINHETAS.reduce((s, v) => s + duracao(v), 0),
  };
}

export const brl = (v) => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
