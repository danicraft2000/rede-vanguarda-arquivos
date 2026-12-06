# Vinheta de encerramento — 4 Anos RVA (versão longa)

Recriação, em versão longa (20 s), da vinheta curta de encerramento (5 s) do
Grupo RVA de Produções, para usar no fim dos vídeos do canal com a **tela final
do YouTube** (que dura de 5 a 20 s).

- 1920×1080, 30 fps, 600 quadros, H.264 + AAC
- Logo RVA redesenhado em vetor (branco + triângulo prateado, como na referência)
- Fonte dos textos: Poppins ExtraBold Itálico (SIL OFL, `assets/fonts/OFL-Poppins.txt`)

## Roteiro

| Tempo | O que acontece |
|---|---|
| 0,0–3,4 s | Abertura glitch: logo surge minúsculo e azul, cresce entre RGB separado, blocos de ruído, contorno, ondas, borrões e fatias (a trilha repete o trecho de glitch da referência para estender) |
| 3,1–3,4 s | Logo assenta (franja laranja/azul) |
| 3,4–4,3 s | Logo sobe e diminui; "OFICIAL PRODUÇÕES" e "Se Inscreva!" entram com glitch |
| 4,3–16,6 s | Parte parada (cama sonora em C#), micro-glitches e trocas de frase com glitch:<br>8 s "Obrigado por assistir!" · 11 s **"4 Anos de RVA!"** (o triângulo ganha as cores oficiais e fica assim até o fim) · 14 s "Se Inscreva!" |
| 16,6–18,2 s | Gaguejo crescente e glitch pesado na batida final |
| 18,2–19 s | "TV desligando" (linha → ponto) |
| 19–20 s | Preto com a cauda do som |

Logo e textos ficam no centro; as laterais (≈ 0–620 px e 1300–1920 px) ficam livres
para os quadros de vídeo da tela final, e o botão de inscrição cabe abaixo do texto.

## Como gerar

Precisa de Node 18+, Python 3 com numpy, ffmpeg e Playwright (Chromium).

```bash
# 1) trilha longa a partir do áudio da referência (WAV 48 kHz estéreo)
ffmpeg -i referencia.mp4 -vn -ac 2 -ar 48000 assets/referencia-encerramento.wav
npm run audio

# 2) prévia no navegador (com som e barra de tempo): http://localhost:5173/
npm run previa

# 3) quadros + MP4  (pode renderizar por partes: --de 0 --ate 149)
npm run quadros
npm run mp4          # → out/RVA_4anos_encerramento_longa_1080p.mp4
```

Fotos de conferência: `node render/render.mjs --fotos 1.4,6,12`.

## Arquivos

- `src/config.js` — textos, frases e tempos (fácil de trocar, ex.: "GRUPO RVA DE PRODUÇÕES")
- `src/logo.js` — logo RVA em vetor e suas variantes (mono, cor, contorno, amarelo)
- `src/main.js` — cena e efeitos de glitch (Canvas 2D, determinístico por quadro)
- `audio/montar_audio.py` — monta a trilha de 20 s com cortes da referência
- `render/` — servidor local e renderizador (Playwright → JPEG → ffmpeg)

Os áudios (`assets/*.wav`) e o vídeo final (`out/`) não vão para o git.
