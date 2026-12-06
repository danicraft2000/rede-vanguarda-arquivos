# Vinheta de encerramento — 4 Anos RVA (emblema prateado, 12 s)

Vinheta de encerramento glitch do Grupo RVA de Produções com o **emblema dos 4 anos**
(disco prateado cortado pelo "4" + logo RVA colorido), para usar no fim dos vídeos
com a **tela final do YouTube** (5 a 20 s).

- 1920×1080, 30 fps, 360 quadros (12 s), H.264 + AAC
- Disco prateado: `assets/emblema-4anos.jpg` (recorte da imagem do emblema)
- Logo RVA redesenhado em vetor por cima do disco (nítido e com variantes para o glitch)
- Fonte dos textos: Poppins ExtraBold Itálico (SIL OFL, `assets/fonts/OFL-Poppins.txt`)

A versão anterior (20 s, fundo preto, logo branco/prateado) está no commit `322d49c`.

## Roteiro

| Tempo | O que acontece |
|---|---|
| 0,0–0,27 s | Preto, logo minúsculo azul |
| 0,27–3,4 s | O fundo claro liga e o emblema surge entre falhas digitais: RGB separado, blocos de ruído (azuis e nas cores oficiais), negativo, contorno, fatias, ondas, borrões, disco desalinhado |
| 3,1–3,4 s | Emblema assenta |
| 3,4–4,3 s | Emblema sobe e diminui; "OFICIAL PRODUÇÕES" e "Se Inscreva!" entram com glitch |
| 4,3–9,2 s | Parte parada: reflexo de luz passando no disco (4,5 s e 7,9 s), micro-glitches e troca para "Obrigado por assistir!" aos 7 s |
| 9,2–10,8 s | Gaguejo crescente e glitch pesado na batida final |
| 10,8–11,6 s | "TV desligando" (linha → ponto) |
| 11,6–12 s | Preto com a cauda do som |

O emblema e os textos ficam no centro; as laterais ficam livres para os quadros de
vídeo da tela final.

## Como gerar

Precisa de Node 18+, Python 3 com numpy, ffmpeg e Playwright (Chromium).

```bash
# 1) trilha (12 s) a partir do áudio da referência curta (WAV 48 kHz estéreo)
ffmpeg -i referencia.mp4 -vn -ac 2 -ar 48000 assets/referencia-encerramento.wav
npm run audio

# 2) prévia no navegador (com som e barra de tempo): http://localhost:5173/
npm run previa

# 3) quadros + MP4  (pode renderizar por partes: --de 0 --ate 89)
npm run quadros
npm run mp4          # → out/RVA_4anos_encerramento_emblema_1080p.mp4
```

Fotos de conferência: `node render/render.mjs --fotos 1.4,6,9`.

## Arquivos

- `src/config.js` — duração, textos, frases, tempos e posições (fácil de trocar)
- `src/logo.js` — logo RVA em vetor e suas variantes (cor, mono, contorno, amarelo)
- `src/main.js` — cena e efeitos de glitch (Canvas 2D, determinístico por quadro)
- `audio/montar_audio.py` — monta a trilha com cortes da referência
- `render/` — servidor local e renderizador (Playwright → JPEG → ffmpeg)

Os áudios (`assets/*.wav`) e o vídeo final (`out/`) não vão para o git.
