// Textos de cada área (cartão de informações e tour) e pontos de vista da câmera.
export const INFO = {
  portal: {
    desc: 'A chegada: portal de pedra e madeira com 14 m de altura, cancelas e guarita com vigilância 24 horas. Duas fontes de jatos recebem quem entra.',
    dest: ['Guarita 24h com câmeras e controle de acesso', 'Duas fontes laterais', 'Visitas só com reserva e orçamento de autorização'],
    custo: 'R$ 8 mi (portal, guarita, muros e segurança)',
    view: { pos: [38, 22, 318], target: [0, 6, 268] },
  },
  estacionamento: {
    desc: 'Estacionamento exclusivo com 60 vagas cobertas por painéis solares, carregadores para carro elétrico e vagas para vans de visitantes.',
    dest: ['60 vagas cobertas', 'Cobertura que gera energia solar', 'Carregadores para elétricos'],
    custo: 'Parte dos R$ 9 mi (galeria + estacionamento)',
    view: { pos: [-30, 45, 275], target: [-85, 0, 215] },
  },
  galeria: {
    desc: 'Galeria de vidro com 9 plataformas giratórias para a coleção dos sonhos: 9 dos carros mais caros do mundo. A coleção é uma meta separada do orçamento da obra.',
    dest: ['9 plataformas giratórias iluminadas', 'Preço de cada carro no painel do orçamento', 'Vidro do chão ao teto'],
    custo: 'Prédio: parte dos R$ 9 mi · Carros: ~US$ 129 mi (meta à parte)',
    view: { pos: [128, 24, 262], target: [85, 2, 215] },
  },
  capela: {
    desc: 'Capela Nossa Senhora Aparecida no estilo colonial paulista: paredes brancas, barrado azul, telhado de barro e torre com sino. A Basílica de Aparecida fica a uns 45 km de Taubaté.',
    dest: ['Nicho com a imagem da santa', 'Adro de pedra para celebrações', '60 lugares'],
    custo: 'R$ 5 mi',
    view: { pos: [-48, 16, 168], target: [-80, 5, 128] },
  },
  fontes: {
    desc: 'Praça das Fontes com jatos dançantes que sobem e descem no ritmo. À noite eles mudam de cor.',
    dest: ['Fontes dançantes', 'Luzes coloridas à noite', 'Bancos à sombra'],
    custo: 'Parte dos R$ 9 mi (lazer externo e fontes)',
    view: { pos: [118, 20, 170], target: [80, 2, 128] },
  },
  fonte: {
    desc: 'Fonte Monumental no meio da rotatória, logo na chegada à mansão: anel de jatos e uma coluna d’água central de 9 m.',
    dest: ['Coluna d’água de 9 m', 'Anel com 24 jatos', 'Iluminada à noite'],
    custo: 'Parte dos R$ 9 mi (lazer externo e fontes)',
    view: { pos: [30, 18, 112], target: [0, 4, 70] },
  },
  mansao: {
    desc: 'Mansão moderna no estilo da Califórnia: 4 andares e 2 subsolos, vidro do chão ao teto, pedra, madeira e terraços. Toque em "Andares" para ver cada cômodo.',
    dest: ['~16,5 mil m² em 6 níveis', 'Piscina na cobertura do 3º andar', 'Energia solar no telhado', '10 quartos, 7 banheiros, 6 cozinhas, cinema e boliche'],
    custo: 'R$ 145 mi (obra) + R$ 26 mi (lazer interno)',
    view: { pos: [62, 34, 104], target: [0, 8, 0] },
    andares: true,
  },
  piscinas: {
    desc: 'Três piscinas no deck dos fundos: a principal de borda infinita (44 × 14 m), uma de raia com 25 m e uma infantil redonda.',
    dest: ['Borda infinita', 'Raia de 25 m para nadar', 'Piscina infantil rasa', 'Espreguiçadeiras e guarda-sóis'],
    custo: 'Parte dos R$ 32 mi (parque aquático + piscinas)',
    view: { pos: [46, 30, -142], target: [0, 2, -62] },
  },
  churrasqueira: {
    desc: 'Churrasqueira moderna coberta: churrasqueira, forno de pizza, bancada de pedra e mesas para 40 pessoas.',
    dest: ['Forno de pizza', 'Mesas para 40 pessoas', 'Pertinho das piscinas'],
    custo: 'Parte dos R$ 9 mi (lazer externo)',
    view: { pos: [-70, 16, -32], target: [-92, 2, -62] },
  },
  playground: {
    desc: 'Playground com torre de escorregadores, balanços, gangorra e piso emborrachado colorido.',
    dest: ['Piso emborrachado', 'Torre com dois escorregadores', 'Sombra de árvores'],
    custo: 'Parte dos R$ 9 mi (lazer externo)',
    view: { pos: [116, 16, -38], target: [92, 1, -66] },
  },
  aquatico: {
    desc: 'Parque aquático coberto num galpão climatizado: toboáguas, piscina de ondas, rio lento e balde gigante. Dá para usar o ano todo.',
    dest: ['3 toboáguas', 'Piscina de ondas', 'Rio lento', 'Teto translúcido'],
    custo: 'Parte dos R$ 32 mi (parque aquático + piscinas)',
    view: { pos: [-150, 42, 22], target: [-218, 6, -40] },
  },
  festas: {
    desc: 'Salão de Festas no estilo francês: telhado de ardósia, janelas altas, lustres de cristal e jardim à francesa com fonte.',
    dest: ['Salão para 300 convidados', 'Jardim com desenho de buxinhos', 'Detalhes dourados'],
    custo: 'R$ 16 mi (salão + jardim)',
    view: { pos: [262, 26, 76], target: [220, 6, 18] },
  },
  esportes: {
    desc: 'Área de esportes com 16 quadras, 4 de cada: futebol society, tênis, basquete e vôlei de praia. Tem refletores, vestiário, bebedouros e bancos de descanso no caminho.',
    dest: ['4 futebol society · 4 tênis', '4 basquete · 4 vôlei de praia', 'Bebedouros e bancos de descanso', 'Jogos à noite com refletores'],
    custo: 'Parte dos R$ 12 mi (quadras + vestiário + treino)',
    view: { pos: [150, 95, -40], target: [227, 0, -165] },
  },
  fortnite: {
    desc: 'Área de treino com tema inspirado no jogo Fortnite: paredes e rampas de madeira, tijolo e metal para treinar, alvos e um anel de luz roxa que imita a tempestade. Sem logos nem personagens oficiais.',
    dest: ['Rampas e paredes para treinar', 'Alvos e laser tag', 'Torre de observação', 'Anel de luz à noite'],
    custo: 'Parte dos R$ 12 mi (quadras + treino)',
    view: { pos: [-160, 38, -76], target: [-215, 3, -128] },
  },
  mirante: {
    desc: 'Mirante no alto de um morro, com torre de madeira e aço. Lá de cima dá para ver a Serra da Mantiqueira e o Vale do Paraíba.',
    dest: ['Torre de 18 m', 'Vista para a Mantiqueira', 'Pôr do sol bonito'],
    custo: 'Parte dos R$ 9 mi (lazer externo)',
    view: { pos: [40, 34, -170], target: [0, 12, -228] },
  },
  'tv-taubate': {
    desc: 'Emissora TV Vanguarda Taubaté, uma homenagem de fã: estúdio, redação, unidade móvel, antenas parabólicas e torre de transmissão de 75 m.',
    dest: ['Estúdio e redação', 'Torre de 75 m com luz de aviso', 'Antenas parabólicas'],
    custo: 'Parte dos R$ 28 mi (2 emissoras)',
    view: { pos: [-48, 40, -170], target: [-90, 10, -232] },
  },
  'tv-sjc': {
    desc: 'Emissora TV Vanguarda São José dos Campos, uma homenagem de fã: estúdio maior, cabine de controle e torre de 80 m.',
    dest: ['Estúdio principal', 'Torre de 80 m', 'Unidade móvel de jornalismo'],
    custo: 'Parte dos R$ 28 mi (2 emissoras)',
    view: { pos: [-160, 44, -168], target: [-225, 10, -228] },
  },
  plantacao: {
    desc: 'Plantação de amoras, cacau, milho, pimenta, cenoura, abacate e banana. O cacau cresce numa estufa quente e vira chocolate do zero na Casa do Chocolate, ao lado do lago.',
    dest: ['Cacau na estufa (precisa de calor)', 'Casa do Chocolate: fermenta, seca, torra e mói', 'Lago com deck', '7 culturas'],
    custo: 'R$ 8 mi (plantação, Casa do Chocolate e paisagismo)',
    view: { pos: [-150, 70, 250], target: [-240, 0, 150] },
  },
};

// Roteiro do tour (ordem do passeio, da entrada aos fundos).
export const TOUR = ['portal', 'estacionamento', 'galeria', 'capela', 'fontes', 'fonte', 'mansao', 'piscinas', 'churrasqueira', 'playground',
  'aquatico', 'festas', 'esportes', 'fortnite', 'mirante', 'tv-taubate', 'tv-sjc', 'plantacao'];

export const ABOUT = {
  titulo: 'Sobre este projeto',
  texto: [
    'Casarão da Rede Vanguarda de Fãs é um projeto dos sonhos: um complexo residencial temático e privativo, para a família.',
    'Tudo aqui é uma maquete 3D feita no navegador. Valores são estimativas para ilustrar o sonho, não um orçamento de obra.',
    'Projeto de fã, sem ligação oficial com a Rede Vanguarda, TV Globo, McDonald’s, Epic Games (Fortnite) ou as marcas de carros. Os nomes aparecem só como homenagem ou descrição, sem logotipos oficiais.',
  ],
};
