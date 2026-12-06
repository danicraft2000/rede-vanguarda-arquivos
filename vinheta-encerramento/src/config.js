// Vinheta de encerramento — 4 Anos RVA (versão longa, 20 s)
// Todos os tempos em segundos. Os tempos do áudio estão em audio/montar_audio.py.

export const W = 1920;
export const H = 1080;
export const FPS = 30;
export const DURACAO = 20;

// Textos (fonte Poppins ExtraBold Itálico, igual à referência)
export const TEXTO_1 = 'OFICIAL PRODUÇÕES';
export const FRASES = [
  { t: 0, txt: 'Se Inscreva!' },
  { t: 8.0, txt: 'Obrigado por assistir!' },
  { t: 11.0, txt: '4 Anos de RVA!', festa: true }, // triângulo ganha as cores oficiais
  { t: 14.0, txt: 'Se Inscreva!' },
];

// Batidas da trilha (onde o glitch "salta")
export const BATIDAS_INTRO = [0.21, 0.33, 0.65, 0.68, 0.82, 0.90, 1.01, 1.08, 1.11,
  1.33, 1.65, 1.68, 1.82, 1.90, 2.01, 2.08, 2.11, 2.35];
export const BATIDAS_TEXTO = [3.57, 3.85, 4.22];
export const MICRO_GLITCH = [5.4, 6.7, 9.6, 12.6, 15.3];
export const GAGUEJO = [16.6, 16.76, 16.92, 17.04, 17.16, 17.24, 17.32];
export const BATIDAS_FINAL = [17.4, 17.57, 17.85];

export const TL = {
  move: 3.40,        // logo sobe e diminui
  moveDur: 0.40,
  texto: 3.45,       // textos entram com glitch
  textoFim: 4.30,
  desliga: 18.22,    // efeito "TV desligando"
};

// Layout final (medido na referência)
export const LOGO = {
  glitch: { cx: 960, cy: 540, larg: 806 },
  final: { cx: 960, cy: 428, larg: 605 },
};
export const TEXTO = { tam: 68, base1: 796, base2: 897 };
