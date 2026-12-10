// Planta de implantação do Casarão da Rede Vanguarda de Fãs.
// Tudo em metros. x: oeste (-) → leste (+). z: norte (-) → sul (+).
// A entrada (portal) fica ao sul. Este arquivo é a fonte única do plano 2D e do site 3D.

export const SITE = { minX: -320, maxX: 320, minZ: -280, maxZ: 280 };

// Áreas numeradas na ordem do passeio (entrada → fundos).
export const AREAS = [
  { id: 'portal', n: 1, nome: 'Portal Monumental + Guarita 24h', curto: 'Portal + Guarita', x: 0, z: 271, w: 46, d: 10 },
  { id: 'estacionamento', n: 2, nome: 'Estacionamento Exclusivo', curto: 'Estacionamento', x: -85, z: 215, w: 86, d: 56 },
  { id: 'galeria', n: 3, nome: 'Galeria dos Carros (9 carros)', curto: 'Galeria dos Carros', x: 85, z: 215, w: 64, d: 32 },
  { id: 'capela', n: 4, nome: 'Capela Nossa Senhora Aparecida', curto: 'Capela', x: -80, z: 128, w: 32, d: 14 },
  { id: 'fontes', n: 5, nome: 'Praça das Fontes', curto: 'Praça das Fontes', x: 80, z: 128, w: 52, d: 40 },
  { id: 'fonte', n: 6, nome: 'Fonte Monumental', curto: 'Fonte Monumental', x: 0, z: 70, r: 12 },
  { id: 'mansao', n: 7, nome: 'Mansão: 4 andares + 2 subsolos', curto: 'Mansão', x: 0, z: 0, w: 72, d: 36 },
  { id: 'piscinas', n: 8, nome: '3 Piscinas', curto: 'Piscinas', x: 0, z: -66, w: 124, d: 60 },
  { id: 'churrasqueira', n: 9, nome: 'Churrasqueira Moderna', curto: 'Churrasqueira', x: -92, z: -62, w: 26, d: 16 },
  { id: 'playground', n: 10, nome: 'Playground', curto: 'Playground', x: 92, z: -66, w: 30, d: 26 },
  { id: 'aquatico', n: 11, nome: 'Parque Aquático Coberto (Galpão)', curto: 'Parque Aquático', x: -218, z: -40, w: 96, d: 58 },
  { id: 'festas', n: 12, nome: 'Salão de Festas Francês', curto: 'Salão Francês', x: 220, z: 18, w: 64, d: 30 },
  { id: 'esportes', n: 13, nome: 'Área de Esportes: 16 quadras', curto: 'Esportes', x: 227, z: -161, w: 170, d: 210 },
  { id: 'fortnite', n: 14, nome: 'Área de Treino temática Fortnite', curto: 'Treino Fortnite', x: -215, z: -128, w: 84, d: 52 },
  { id: 'mirante', n: 15, nome: 'Mirante', curto: 'Mirante', x: 0, z: -228, r: 44 },
  { id: 'tv-taubate', n: 16, nome: 'Emissora TV Vanguarda Taubaté', curto: 'TV Taubaté', x: -100, z: -225, w: 46, d: 26 },
  { id: 'tv-sjc', n: 17, nome: 'Emissora TV Vanguarda São José dos Campos', curto: 'TV São José', x: -215, z: -222, w: 52, d: 28 },
  { id: 'plantacao', n: 18, nome: 'Plantação + Casa do Chocolate', curto: 'Plantação', x: -240, z: 147, w: 130, d: 215 },
];

// Vias: segmentos retos com largura (m). Pedestre = calçamento de pedra.
export const ROADS = [
  { x1: 0, z1: 278, x2: 0, z2: 94, w: 18, tipo: 'avenida' },
  { x1: -26, z1: 70, x2: -130, z2: 70, w: 9 },
  { x1: 26, z1: 70, x2: 130, z2: 70, w: 9 },
  { x1: -130, z1: 70, x2: -130, z2: -150, w: 9 },
  { x1: -130, z1: -150, x2: 130, z2: -150, w: 9 },
  { x1: 130, z1: -150, x2: 130, z2: 70, w: 9 },
  { x1: -9, z1: 215, x2: -42, z2: 215, w: 8 },
  { x1: 9, z1: 215, x2: 53, z2: 215, w: 8 },
  { x1: -130, z1: -40, x2: -170, z2: -40, w: 8 },
  { x1: -100, z1: -150, x2: -100, z2: -212, w: 8 },
  { x1: -100, z1: -196, x2: -215, z2: -196, w: 8 },
  { x1: -215, z1: -196, x2: -215, z2: -208, w: 8 },
  { x1: 130, z1: -90, x2: 224, z2: -90, w: 8 },
  { x1: -130, z1: -128, x2: -173, z2: -128, w: 8 },
  { x1: 130, z1: 40, x2: 184, z2: 40, w: 9 },
  { x1: -130, z1: 30, x2: -305, z2: 30, w: 7, tipo: 'terra' },
  { x1: -240, z1: 30, x2: -240, z2: 255, w: 6, tipo: 'terra' },
  { x1: -9, z1: 128, x2: -64, z2: 128, w: 6, tipo: 'pedra' },
  { x1: 9, z1: 128, x2: 54, z2: 128, w: 6, tipo: 'pedra' },
  { x1: 0, z1: -150, x2: 0, z2: -188, w: 5, tipo: 'pedra' },
  { x1: 227, z1: -262, x2: 227, z2: -62, w: 6, tipo: 'pedra' },
];

export const RING = { x: 0, z: 70, rOut: 26, rIn: 14 }; // rotatória da Fonte Monumental

// Pisos de pedra (pátios, decks e calçadas largas).
export const PLAZAS = [
  { x: 0, z: 35, w: 64, d: 18, tipo: 'pedra' }, // pátio de chegada da mansão
  { x: 0, z: -66, w: 124, d: 60, tipo: 'deck' }, // deck das piscinas
  { x: -36, z: 128, w: 54, d: 22, tipo: 'pedra' }, // adro da capela
  { x: 80, z: 128, w: 52, d: 40, tipo: 'pedra' }, // praça das fontes
  { x: 220, z: 40, w: 72, d: 8, tipo: 'pedra' }, // embarque do salão francês
];

export const POOLS = [
  { nome: 'Piscina Principal (borda infinita)', x: 0, z: -58, w: 44, d: 14 },
  { nome: 'Piscina de Raia (25 m)', x: -40, z: -82, w: 25, d: 8 },
  { nome: 'Piscina Infantil', x: 40, z: -82, r: 7 },
];

// Quadras: 4 de cada esporte (tamanho com recuos, eixo longo leste-oeste).
// Coluna oeste do caminho central (x≈183): 4 de futebol society e 4 de vôlei de praia.
// Coluna leste (x≈271): 4 de tênis e 4 de basquete, mais o vestiário.
const quad = (nome, tipo, pos, w, d) => pos.map(([x, z], i) => ({ nome: `${nome} ${i + 1}`, tipo, x, z, w, d }));
export const COURTS = [
  ...quad('Futebol Society', 'futebol', [[183, -249], [183, -220], [183, -191], [183, -162]], 44, 26),
  ...quad('Vôlei de Praia', 'volei', [[168.5, -133.5], [197.5, -133.5], [168.5, -112.5], [197.5, -112.5]], 26, 18),
  ...quad('Tênis', 'tenis', [[252, -253.5], [290, -253.5], [252, -233.5], [290, -233.5]], 35, 17),
  ...quad('Basquete', 'basquete', [[253.5, -209.5], [288.5, -209.5], [253.5, -187.5], [288.5, -187.5]], 32, 19),
];
export const VESTIARIO = { x: 271, z: -152, w: 40, d: 16 };

// Talhões da plantação (2 colunas × 4 linhas).
export const PLOTS = [
  { nome: 'Amoras', x: -274, z: 65, w: 62, d: 50, cor: '#4a2346' },
  { nome: 'Cacau (estufa)', x: -206, z: 65, w: 62, d: 50, cor: '#8a5a2b', estufa: true },
  { nome: 'Milho', x: -274, z: 120, w: 62, d: 50, cor: '#c9a83a' },
  { nome: 'Pimenta', x: -206, z: 120, w: 62, d: 50, cor: '#b3261e' },
  { nome: 'Cenoura', x: -274, z: 175, w: 62, d: 50, cor: '#e07b24' },
  { nome: 'Abacate', x: -206, z: 175, w: 62, d: 50, cor: '#3e6b2a' },
  { nome: 'Banana', x: -274, z: 230, w: 62, d: 46, cor: '#d9c23a' },
  { nome: 'Casa do Chocolate + lago', x: -206, z: 230, w: 62, d: 46, cor: '#6f8f9e', apoio: true },
];

// Torres de transmissão das emissoras.
export const TOWERS = [
  { emissora: 'tv-taubate', x: -66, z: -240, h: 75 },
  { emissora: 'tv-sjc', x: -255, z: -244, h: 80 },
];

// Níveis da mansão (de baixo para cima). Planta em duas faixas (sul = frente, norte = fundos)
// separadas por um corredor; cada cômodo é [nome, tipo, largura em metros no eixo x].
// O núcleo de escadas e elevadores fica sempre em x de -4 a 4 (faixa norte), alinhado em todos os níveis.
export const LEVELS = [
  { id: 'b2', nome: '2º Subsolo', tema: 'Praças de Alimentação e Jogos', y: -11, h: 5.5, x0: -40, x1: 40, z0: -22, z1: 22, corr: [-2, 2],
    sul: [['Praça de Alimentação 1', 'praca', 30], ["McDonald's (visual retrô)", 'mcdonalds', 20], ['Praça de Alimentação 2', 'praca', 30]],
    norte: [['Salão de Jogos 2: boliche, sinuca e pebolim', 'jogos2', 36], ['Escadas e elevadores', 'core', 8], ['Cozinha 6 (industrial)', 'cozinhaind', 14], ['Depósito e área técnica', 'deposito', 22]] },
  { id: 'b1', nome: '1º Subsolo', tema: 'Cinema e Cultura', y: -5.5, h: 5.5, x0: -40, x1: 40, z0: -22, z1: 22, corr: [-2, 2],
    sul: [['Entrada do Cinema: pipoca, sucos e refrigerantes', 'bomboniere', 12], ['Cinema Grande', 'cinema', 30], ['Doceria (saída do cinema)', 'doceria', 12], ['Cafeteria', 'cafeteria', 26]],
    norte: [['Museu da Rede Vanguarda', 'museu', 36], ['Escadas e elevadores', 'core', 8], ['Salão de Jogos 1: consoles e arcades', 'jogos1', 36]] },
  { id: 't', nome: 'Térreo', tema: 'Social', y: 0, h: 5.5, x0: -36, x1: 36, z0: -18, z1: 18, corr: [-2, 2],
    sul: [['Sala de Estar 1', 'estar', 16], ['Sala de Antiguidades', 'antiguidades', 10], ['Hall de Entrada', 'hall', 20], ['Escritório', 'escritorio', 8], ['Sala de Estar 2', 'estar', 18]],
    norte: [['Sala de Jantar 1', 'jantar', 20], ['Cozinha 1 (principal)', 'cozinha', 12], ['Escadas e elevadores', 'core', 8], ['Banheiro 1', 'banheiro', 6], ['Cozinha 2 (gourmet)', 'cozinha', 12], ['Sala de Jantar 2', 'jantar', 14]] },
  { id: 'a2', nome: '2º andar', tema: 'Bem-estar e Leitura', y: 5.5, h: 4.2, x0: -42, x1: 36, z0: -19, z1: 15, corr: [-4, 0],
    sul: [['Academia', 'academia', 22], ['Salão de Beleza', 'beleza', 14], ['Sala de Estar 3', 'estar', 20], ['Biblioteca 1', 'biblioteca', 22]],
    norte: [['Sala do Descanso 1', 'descanso', 16], ['Sala de Jantar 3', 'jantar', 14], ['Cozinha 3', 'cozinha', 8], ['Escadas e elevadores', 'core', 8], ['Banheiro 2', 'banheiro', 6], ['Biblioteca 2', 'biblioteca', 26]] },
  { id: 'a3', nome: '3º andar', tema: 'Família', y: 9.7, h: 4.2, x0: -24, x1: 42, z0: -16, z1: 16, corr: [-2, 2],
    sul: [['Quarto 1', 'quarto', 13], ['Quarto 2', 'quarto', 13], ['Quarto 3', 'quarto', 13], ['Quarto 4', 'quarto', 13], ['Quarto 5', 'quarto', 14]],
    norte: [['Sala de Estar 4', 'estar', 12], ['Cozinha 4', 'cozinha', 8], ['Escadas e elevadores', 'core', 8], ['Sala de Jantar 4', 'jantar', 10], ['Banheiro 3', 'banheiro', 6], ['Banheiro 4', 'banheiro', 6], ['Sala do Descanso 2', 'descanso', 16]] },
  { id: 'a4', nome: '4º andar', tema: 'Suítes', y: 13.9, h: 4.2, x0: -30, x1: 18, z0: -14, z1: 12, corr: [-3, 1],
    sul: [['Suíte Master do Dono', 'suite', 16], ['Suíte da Mãe e do Pai', 'suite', 16], ['Quarto 8', 'quarto', 8], ['Quarto 9', 'quarto', 8]],
    norte: [['Quarto 10', 'quarto', 9], ['Banheiro 5', 'banheiro', 6], ['Banheiro 6', 'banheiro', 6], ['Cozinha 5', 'cozinha', 5], ['Escadas e elevadores', 'core', 8], ['Sala de Jantar 5', 'jantar', 8], ['Banheiro 7', 'banheiro', 6]] },
];

// Cômodos com posição calculada (x0..x1, z0..z1) a partir das faixas de cada nível.
export function roomsOf(lv) {
  const out = [];
  for (const [faixa, list] of [['sul', lv.sul], ['norte', lv.norte]]) {
    let x = lv.x0;
    const z0 = faixa === 'sul' ? lv.corr[1] : lv.z0, z1 = faixa === 'sul' ? lv.z1 : lv.corr[0];
    for (const [nome, tipo, w] of list) { out.push({ nome, tipo, faixa, x0: x, x1: x + w, z0, z1 }); x += w; }
  }
  return out;
}

// Orçamento ilustrativo (R$ milhões). Soma = 350.
export const BUDGET = [
  { item: 'Terreno (~36 ha em Taubaté)', v: 30 },
  { item: 'Portal, guarita 24h, muros e segurança', v: 8 },
  { item: 'Mansão moderna estilo Califórnia (~16,5 mil m²)', v: 145 },
  { item: 'Equipamentos de lazer interno (cinema, boliche, arcades, praças, museu)', v: 26 },
  { item: '2 Emissoras TV Vanguarda (estúdios + torres)', v: 28 },
  { item: 'Parque aquático coberto + 3 piscinas', v: 32 },
  { item: 'Salão de Festas Francês + jardim', v: 16 },
  { item: 'Capela Nossa Senhora Aparecida', v: 5 },
  { item: 'Esportes (16 quadras + vestiário) + Treino Fortnite', v: 12 },
  { item: 'Churrasqueira, mirante, playground e fontes', v: 9 },
  { item: 'Galeria dos carros + estacionamento', v: 9 },
  { item: 'Plantação, Casa do Chocolate e paisagismo', v: 8 },
  { item: 'Infraestrutura (vias, energia solar, água, internet)', v: 12 },
  { item: 'Projetos, licenças e reserva para imprevistos', v: 10 },
];

// Coleção de carros: preços de fábrica divulgados pela imprensa (US$ milhões, aproximados).
export const CARS = [
  { nome: 'Rolls-Royce La Rose Noire Droptail', usd: 30, cor: '#5b0f1a' },
  { nome: 'Rolls-Royce Boat Tail', usd: 28, cor: '#2f5d8a' },
  { nome: 'Bugatti La Voiture Noire', usd: 18.7, cor: '#0d0d0f' },
  { nome: 'Pagani Zonda HP Barchetta', usd: 17, cor: '#8f9399' },
  { nome: 'Bugatti Centodieci', usd: 9, cor: '#f2f2ee' },
  { nome: 'Mercedes-Maybach Exelero', usd: 8, cor: '#1c1c1e' },
  { nome: 'Pagani Huayra Codalunga', usd: 7.4, cor: '#9fb7c4' },
  { nome: 'Bugatti Divo', usd: 5.8, cor: '#6d7b86' },
  { nome: 'Koenigsegg CCXR Trevita', usd: 4.8, cor: '#dcdfe3' },
];

export const CAMBIO = 5.68; // R$ por US$ (fechamento de 07/12/2026)
