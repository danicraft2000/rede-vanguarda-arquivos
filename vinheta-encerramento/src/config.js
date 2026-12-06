// Vinheta de encerramento — 4 Anos RVA (emblema prateado, 12 s)
// Todos os tempos em segundos. Os tempos do áudio estão em audio/montar_audio.py.

export const W = 1920;
export const H = 1080;
export const FPS = 30;
export const DURACAO = 12;

// Textos (fonte Poppins ExtraBold Itálico, igual à referência)
export const TEXTO_1 = 'OFICIAL PRODUÇÕES';
export const FRASES = [
  { t: 0, txt: 'Se Inscreva!' },
  { t: 7.0, txt: 'Obrigado por assistir!' },
];

// Batidas da trilha (onde o glitch "salta")
export const BATIDAS_INTRO = [0.21, 0.33, 0.65, 0.68, 0.82, 0.90, 1.01, 1.08, 1.11,
  1.33, 1.65, 1.68, 1.82, 1.90, 2.01, 2.08, 2.11, 2.35];
export const BATIDAS_TEXTO = [3.57, 3.85, 4.22];
export const MICRO_GLITCH = [5.6, 8.6];
export const BRILHO = [4.5, 7.9];      // reflexo de luz passando no disco
export const GAGUEJO = [9.2, 9.36, 9.52, 9.64, 9.76, 9.84, 9.92];
export const BATIDAS_FINAL = [10.0, 10.17, 10.45];

export const TL = {
  claro: 0.27,       // o fundo claro "liga"
  move: 3.40,        // emblema sobe e diminui
  moveDur: 0.40,
  texto: 3.45,       // textos entram com glitch
  textoFim: 4.30,
  desliga: 10.82,    // efeito "TV desligando"
};

// Emblema: disco prateado com o "4" (imagem assets/emblema-4anos.jpg) + logo vetorial.
// Medidas da imagem em unidades do logo (1 unidade = 1,6595 px na imagem original).
export const EMBLEMA_IMG = {
  src: 'assets/emblema-4anos.jpg',
  x: -157.8, y: -158.2, lado: 805.1,     // retângulo da imagem
  disco: { x: 244.6, y: 244.4, r: 321.2 },
};
export const EMBLEMA = {
  glitch: { cx: 960, cy: 540, diam: 860 },
  final: { cx: 960, cy: 410, diam: 620 },
};
export const TEXTO = { tam: 62, base1: 822, base2: 905, cor: '#1e2027' };
export const FUNDO = { centro: '#ffffff', borda: '#c9ccd3' };
