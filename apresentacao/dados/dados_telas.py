"""Dados reais da vinheta ESPORTE (2004) para as telas-conceito da interface.

uso: python dados_telas.py ORIGINAL.mp4 MODELO_REALESRGAN.onnx PASTA_SAIDA

Gera em PASTA_SAIDA:
- esporte.json: duração, cores dominantes (k-means), loudness, texto lido por OCR,
  formas de onda (original e faixas separadas por DSP) e tempos da tira de quadros
- tira_XX.jpg: 8 quadros da vinheta; esporte_antes.png / esporte_depois.png (Real-ESRGAN)
"""
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

INI, FIM = 42.71, 46.15            # vinheta ESPORTE (detectada pela análise de segmentos)
TRILHA = (18.35, 39.87)            # trecho musical mais longo usado na tela de stems


def audio(src, ini, dur, ch=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(ini), '-t', str(dur), '-i', src, '-map', '0:a:0',
                          '-ac', str(ch), '-ar', '44100', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch)


def picos(x, n):
    x = np.abs(x)
    idx = np.linspace(0, len(x), n + 1).astype(int)
    return [round(float(x[a:b].max(initial=0)), 4) for a, b in zip(idx[:-1], idx[1:])]


def faixas_dsp(st):
    """Separação ilustrativa por DSP (HPSS + filtros) só para desenhar as formas de onda da tela."""
    import librosa
    from scipy.signal import butter, sosfilt
    mono = st.mean(axis=1)
    side = (st[:, 0] - st[:, 1]) / 2
    H, Pc = librosa.effects.hpss(mono, margin=2.0)

    def bp(x, lo, hi):
        sos = butter(4, [lo, hi], btype='band', fs=44100, output='sos') if lo else \
            butter(4, hi, btype='low', fs=44100, output='sos')
        return sosfilt(sos, x)
    return {
        'Bateria': Pc,
        'Baixo': bp(H, None, 180),
        'Sintetizadores': bp(H, 400, 6000),
        'Orquestra / Metais': bp(H, 180, 1800),
        'Efeitos': bp(side, 2000, 12000) * 2.0,
    }


def ocr(img_path):
    try:
        out = subprocess.run(['tesseract', str(img_path), '-', '-l', 'por', '--psm', '11'],
                             capture_output=True, text=True, timeout=60).stdout
        return [w for w in out.split() if len(w) >= 3]
    except Exception as e:  # noqa: BLE001
        return [f'(ocr indisponível: {e})']


def main():
    src, modelo, out = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    dur = FIM - INI
    # tira de quadros
    tempos = [round(INI + dur * (i + 0.5) / 8, 3) for i in range(8)]
    for i, t in enumerate(tempos):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(t), '-i', src, '-frames:v', '1',
                        '-vf', 'crop=620:466:13:6,scale=320:240', str(out / f'tira_{i:02d}.jpg')], check=True)
    # quadro principal + Real-ESRGAN de um quadro (antes/depois real)
    t_q = INI + dur * 0.8
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t_q), '-i', src, '-frames:v', '1', '-vf',
                          'scale=in_color_matrix=bt709:in_range=tv,format=rgb24,crop=620:466:13:6',
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    q = np.frombuffer(raw, np.uint8).reshape(466, 620, 3)
    cv2.imwrite(str(out / 'esporte_quadro.png'), q[:, :, ::-1])
    import onnxruntime as ort
    so = ort.SessionOptions()
    so.intra_op_num_threads = 2
    sess = ort.InferenceSession(modelo, so, providers=['CPUExecutionProvider'])
    y = sess.run(None, {'input': (q.astype(np.float32) / 255).transpose(2, 0, 1)[None]})[0][0]
    up = (np.clip(y.transpose(1, 2, 0), 0, 1) * 255 + .5).astype(np.uint8)
    antes = cv2.resize(q, (up.shape[1], up.shape[0]), interpolation=cv2.INTER_CUBIC)
    cv2.imwrite(str(out / 'esporte_antes.png'), antes[:, :, ::-1])
    cv2.imwrite(str(out / 'esporte_depois.png'), up[:, :, ::-1])
    # cores dominantes (k-means sobre a vinheta inteira em baixa resolução)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(INI), '-t', str(dur), '-i', src, '-vf',
                          'crop=620:466:13:6,scale=80:60,fps=6', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                         capture_output=True, check=True).stdout
    px = np.frombuffer(raw, np.uint8).reshape(-1, 3).astype(np.float32)
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5)
    _, lab, cen = cv2.kmeans(px, 6, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    cont = np.bincount(lab.ravel(), minlength=6)
    ordem = np.argsort(-cont)
    cores = [{'hex': '#%02x%02x%02x' % tuple(int(v) for v in cen[i]), 'pct': round(100 * cont[i] / cont.sum(), 1)}
             for i in ordem]
    # áudio da vinheta: loudness e forma de onda
    st = audio(src, INI, dur)
    import pyloudnorm as pyln
    lufs = pyln.Meter(44100).integrated_loudness(st.astype(np.float64)) if len(st) > 44100 * 0.5 else None
    pico = float(20 * np.log10(np.abs(st).max() + 1e-9))
    # trilha mais longa para a tela de stems
    st2 = audio(src, TRILHA[0], TRILHA[1] - TRILHA[0])
    faixas = {k: picos(v, 600) for k, v in faixas_dsp(st2).items()}
    info = {
        'vinheta': 'Vanguarda Esporte', 'ano': 2004, 'inicio': INI, 'fim': FIM, 'duracao': round(dur, 2),
        'resolucao': '640x480', 'fps': 29.97, 'cores': cores,
        'lufs': round(lufs, 1) if lufs is not None else None, 'pico_db': round(pico, 1),
        'ocr': ocr(out / 'esporte_quadro.png'), 'tira_tempos': tempos,
        'onda_vinheta': picos(st.mean(axis=1), 400), 'trilha_trecho': TRILHA,
        'onda_trilha': picos(st2.mean(axis=1), 600), 'faixas': faixas,
    }
    (out / 'esporte.json').write_text(json.dumps(info, ensure_ascii=False))
    print(json.dumps({k: info[k] for k in ['duracao', 'cores', 'lufs', 'pico_db', 'ocr']}, ensure_ascii=False))


if __name__ == '__main__':
    main()
