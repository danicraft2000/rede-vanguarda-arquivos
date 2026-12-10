#!/usr/bin/env bash
# Junta as partes renderizadas (render.mjs) com a trilha (tools/trilha.py) num MP4 final.
# Uso: ./montar.sh [pasta=saida] [arquivo_final]
set -euo pipefail
cd "$(dirname "$0")"
OUT="${1:-saida}"
FINAL="${2:-$OUT/Orcamento_Recriacao_Vinhetas_Vanguarda_2004.mp4}"
LISTA="$OUT/partes/lista.txt"
: > "$LISTA"
esperado=0
for f in $(ls "$OUT"/partes/parte_*.mp4 | sort); do
  b=$(basename "$f" .mp4); de=$((10#$(echo "$b" | cut -d_ -f2))); ate=$((10#$(echo "$b" | cut -d_ -f3)))
  if [ "$de" -ne "$esperado" ]; then echo "faltam quadros entre $esperado e $de" >&2; exit 1; fi
  esperado=$ate
  echo "file '$(basename "$f")'" >> "$LISTA"
done
echo "quadros: $esperado"
# loudness em duas passadas (linear): -16 LUFS integrado, pico real -1,5 dBTP
MED=$(ffmpeg -hide_banner -nostdin -i "$OUT/trilha.wav" -af loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
v() { echo "$MED" | python3 -I -c "import json,sys; print(json.load(sys.stdin)['$1'])"; }
AF="loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=$(v input_i):measured_TP=$(v input_tp):measured_LRA=$(v input_lra):measured_thresh=$(v input_thresh):offset=$(v target_offset):linear=true"
ffmpeg -v error -nostdin -y -f concat -safe 0 -i "$LISTA" -i "$OUT/trilha.wav" -map 0:v -map 1:a -c:v copy \
  -af "$AF" -ar 48000 -c:a aac -b:a 256k -shortest -movflags +faststart "$FINAL"
ffprobe -v error -show_entries format=duration,size -of compact "$FINAL"
