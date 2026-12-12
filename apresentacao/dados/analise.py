"""Análise real da compilação de 2004 usada nas cenas do vídeo de apresentação.

uso: python analise.py ORIGINAL.mp4 PASTA_SAIDA

Gera:
- segmentos.json: vinhetas separadas por pretos e cortes de cena, com tempos reais
- miniaturas/seg_XX.jpg: um quadro representativo de cada vinheta
- forma_onda.npy: picos do áudio (2 por quadro de vídeo)
- espectrograma.png: espectrograma mel da trilha inteira (para a cena do Audio Studio)
"""
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np


def ler_quadros(src, w=160, h=120):
    cmd = ['ffmpeg', '-v', 'error', '-i', src, '-map', '0:v:0', '-vf', f'scale={w}:{h}',
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)


def segmentar(q, fps):
    # área útil: descarta a borda escura analógica
    util = q[:, 4:-4, 6:-6].astype(np.float32)
    luma = util.mean(axis=(1, 2, 3))
    preto = luma < 14
    hsv = [cv2.cvtColor(f, cv2.COLOR_RGB2HSV) for f in q]
    hist = np.array([cv2.calcHist([x], [0, 1], None, [24, 16], [0, 180, 0, 256]).ravel() for x in hsv])
    hist /= hist.sum(axis=1, keepdims=True) + 1e-9
    dif = np.r_[0, 0.5 * np.abs(np.diff(hist, axis=0)).sum(axis=1)]
    cortes = [i for i in range(1, len(q)) if dif[i] > 0.45 and not preto[i] and not preto[i - 1]]
    # vinhetas = trechos não pretos separados por >= 3 quadros pretos
    segs, ini, run = [], None, 0
    for i, p in enumerate(preto):
        if not p:
            if ini is None:
                ini = i
            run = 0
        else:
            run += 1
            if ini is not None and run >= 3:
                segs.append([ini, i - run + 1])
                ini = None
    if ini is not None:
        segs.append([ini, len(q)])
    # junta pedaços muito curtos (flashes) ao vizinho
    juntos = []
    for a, b in segs:
        if juntos and (b - a < 1.2 * fps or a - juntos[-1][1] < 6 and juntos[-1][1] - juntos[-1][0] < 1.2 * fps):
            juntos[-1][1] = b
        else:
            juntos.append([a, b])
    return juntos, cortes, luma, dif


def forma_onda(src, fps, n_quadros):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-map', '0:a:0', '-ac', '1', '-ar', '44100',
                          '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32)
    passo = 44100 / fps / 2
    n = n_quadros * 2
    picos = np.array([np.abs(a[int(i * passo):int((i + 1) * passo)]).max(initial=0) for i in range(n)])
    return a, picos


def espectrograma(a, saida):
    import librosa
    S = librosa.feature.melspectrogram(y=a, sr=44100, n_fft=2048, hop_length=512, n_mels=160, fmax=16000)
    db = librosa.power_to_db(S, ref=np.max)
    img = np.clip((db + 80) / 80, 0, 1)[::-1]
    # paleta "magma" simplificada (azul escuro → roxo → laranja → amarelo)
    cmap = cv2.applyColorMap((img * 255).astype(np.uint8), cv2.COLORMAP_MAGMA)
    cv2.imwrite(str(saida), cmap)
    return db.shape


def main():
    src, out = sys.argv[1], Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    (out / 'miniaturas').mkdir(exist_ok=True)
    fps = 30000 / 1001
    q = ler_quadros(src)
    segs, cortes, luma, dif = segmentar(q, fps)
    a, picos = forma_onda(src, fps, len(q))
    np.save(out / 'forma_onda.npy', picos.astype(np.float32))
    shape = espectrograma(a, out / 'espectrograma.png')
    info = []
    for k, (s, e) in enumerate(segs):
        meio = s + int((e - s) * 0.62)
        t = meio / fps
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.3f}', '-i', src, '-frames:v', '1',
                        '-vf', 'crop=620:466:13:6,scale=480:360', str(out / 'miniaturas' / f'seg_{k:02d}.jpg')], check=True)
        n_cortes = sum(1 for c in cortes if s < c < e)
        info.append({'n': k, 'inicio': round(s / fps, 3), 'fim': round(e / fps, 3),
                     'duracao': round((e - s) / fps, 3), 'cortes_internos': n_cortes,
                     'luma_media': round(float(luma[s:e].mean()), 1)})
    resumo = {'quadros': int(len(q)), 'fps': fps, 'duracao': round(len(q) / fps, 3),
              'vinhetas': info, 'cortes_de_cena': [round(c / fps, 3) for c in cortes],
              'total_cortes': len(cortes), 'espectrograma_bins': shape}
    (out / 'segmentos.json').write_text(json.dumps(resumo, indent=1, ensure_ascii=False))
    print(f'{len(info)} vinhetas, {len(cortes)} cortes de cena')
    for v in info:
        print(f"  #{v['n']:02d} {v['inicio']:7.2f}-{v['fim']:7.2f} ({v['duracao']:5.2f}s) cortes={v['cortes_internos']}")


if __name__ == '__main__':
    main()
