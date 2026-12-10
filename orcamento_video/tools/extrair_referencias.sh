#!/usr/bin/env bash
# Extrai do vídeo original (2004, 480p) o material de referência usado no vídeo de orçamento:
#   - uma miniatura por vinheta (20), sem a borda escura analógica
#   - os quadros dos 4 trechos da montagem "acervo" (30 qps) e o áudio desses trechos
# Uso: tools/extrair_referencias.sh ORIGINAL.mp4 [pasta_saida=assets/ref]
set -euo pipefail
SRC="$1"; OUT="${2:-assets/ref}"
CROP="crop=620:466:13:6"   # mesmo corte da remasterização (remove a borda de apagamento)
mkdir -p "$OUT/thumbs" "$OUT/clips"
# miniaturas: tempos definidos em src/data.js (campo thumb)
node --input-type=module -e "import { VINHETAS } from './src/data.js'; for (const v of VINHETAS) console.log(v.n, v.thumb)" |
while read -r n t; do
  ffmpeg -nostdin -v error -y -ss "$t" -i "$SRC" -frames:v 1 -vf "$CROP,scale=400:300:flags=lanczos,unsharp=5:5:0.6" -q:v 2 "$OUT/thumbs/v$(printf %02d "$n").jpg"
done
# trechos da montagem: nome início duração
while read -r nome ini dur; do
  mkdir -p "$OUT/clips/$nome"
  ffmpeg -nostdin -v error -y -ss "$ini" -t "$dur" -i "$SRC" -vf "$CROP,fps=30,scale=960:720:flags=lanczos,unsharp=5:5:0.5" -q:v 2 "$OUT/clips/$nome/f_%04d.jpg"
  ffmpeg -nostdin -v error -y -ss "$ini" -t "$dur" -i "$SRC" -vn -ac 2 -ar 48000 -c:a pcm_s16le "$OUT/clips/$nome.wav"
done <<LISTA
abertura 12.40 3.20
esporte 43.00 3.00
especial 70.40 3.20
aventura 165.00 3.20
LISTA
ls "$OUT/thumbs" | wc -l; for d in "$OUT"/clips/*/; do echo "$d $(ls "$d" | wc -l) quadros"; done
