"""Confere o vídeo final: duração, fluxos, cortes de imagem e impactos da trilha contra o roteiro.

uso: python conferir.py VIDEO.mp4 [folha.jpg] [trilha.wav]

- cortes: diferença entre quadros consecutivos (imagem reduzida) perto de cada corte previsto
- impactos: ataque do áudio (fluxo espectral) perto de cada impacto previsto em roteiro.eventos()
- defasagem: correlação cruzada do áudio do MP4 com a trilha original em vários trechos
  (a trilha foi gerada na mesma linha do tempo das imagens, então defasagem 0 = sincronia)
- folha de contato com um quadro do meio de cada seção
"""
import json
import subprocess
import sys

import numpy as np

import roteiro as RT

FPS = 30
SR = 48000
PW, PH = 192, 108


def sonda(video):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries',
                        'stream=index,codec_type,codec_name,width,height,r_frame_rate,nb_frames,duration,'
                        'sample_rate,channels,bit_rate,color_space,color_primaries,color_transfer,pix_fmt',
                        '-show_entries', 'format=duration,size,bit_rate', '-of', 'json', video],
                       capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def quadros_reduzidos(video):
    cmd = ['ffmpeg', '-v', 'error', '-i', video, '-vf', f'scale={PW}:{PH}:flags=area,format=gray',
           '-f', 'rawvideo', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, PH, PW).astype(np.float32)


def audio_estereo(video):
    """Decodifica sem remixar (o -ac 1 do ffmpeg soma os canais a -3 dB e infla o pico)."""
    cmd = ['ffmpeg', '-v', 'error', '-i', video, '-map', '0:a:0', '-ar', str(SR), '-f', 'f32le', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)


def fluxo_espectral(x, hop=240, n=1024):
    """Força de ataque a cada 5 ms (fluxo espectral positivo, log-magnitude)."""
    jan = np.hanning(n).astype(np.float32)
    nq = 1 + (len(x) - n) // hop
    idx = np.arange(n)[None, :] + hop * np.arange(nq)[:, None]
    mag = np.log1p(30 * np.abs(np.fft.rfft(x[idx] * jan, axis=1)))
    fl = np.maximum(np.diff(mag, axis=0), 0).sum(axis=1)
    return np.concatenate([[0], fl]), hop / SR


def pico_perto(serie, passo, t, raio, inicio=False):
    """Tempo do maior valor a ±raio de t; com inicio=True, o primeiro que chega a 60% dele
    (o começo do ataque, sem ser puxado por um som mais forte logo depois)."""
    i0, i1 = max(0, int((t - raio) / passo)), min(len(serie), int((t + raio) / passo) + 1)
    if i1 <= i0:
        return None
    trecho = serie[i0:i1]
    j = int(np.argmax(trecho))
    if inicio:
        j = int(np.argmax(trecho >= 0.6 * trecho[j]))
    return (i0 + j) * passo


def defasagem(a, ref, centros, jan=4.0, raio=0.2):
    """Atraso (ms) do áudio decodificado em relação à referência, por trecho."""
    import scipy.signal as sg
    out = []
    r = int(raio * SR)
    for c in centros:
        i0, i1 = int((c - jan / 2) * SR), int((c + jan / 2) * SR)
        x = a[i0 - r:i1 + r]
        y = ref[i0:i1]
        cc = sg.correlate(x, y, mode='valid', method='fft')
        out.append((c, (int(np.argmax(cc)) - r) / SR * 1000))
    return out


def main():
    args = sys.argv[1:]
    video = args[0]
    folha = next((x for x in args[1:] if x.endswith(('.jpg', '.png'))), None)
    trilha = next((x for x in args[1:] if x.endswith(('.wav', '.flac'))), None)
    info = sonda(video)
    fmt = info['format']
    print(f"arquivo: {int(fmt['size']) / 1e6:.1f} MB | {float(fmt['duration']):.3f} s | "
          f"{int(fmt['bit_rate']) / 1e6:.1f} Mb/s")
    for s in info['streams']:
        if s['codec_type'] == 'video':
            print(f"vídeo: {s['codec_name']} {s['width']}x{s['height']} {s['r_frame_rate']} "
                  f"{s.get('nb_frames')} quadros {s.get('pix_fmt')} "
                  f"{s.get('color_space')}/{s.get('color_primaries')}/{s.get('color_transfer')}")
        else:
            print(f"áudio: {s['codec_name']} {s['sample_rate']} Hz {s['channels']} canais "
                  f"{int(s.get('bit_rate', 0)) / 1000:.0f} kb/s {float(s['duration']):.3f} s")

    # cortes de imagem
    q = quadros_reduzidos(video)
    print(f'quadros decodificados: {len(q)} (esperado {int(RT.DURACAO * FPS)})')
    dif = np.concatenate([[0], np.abs(np.diff(q, axis=0)).mean(axis=(1, 2))])
    cortes = [s[1] for s in RT.SECOES if s[3] == 'corte' and s[1] > 0]
    print('\ncortes previstos (s) -> maior salto de imagem a ±0,2 s:')
    erros = []
    for t in cortes:
        tp = pico_perto(dif, 1 / FPS, t, 0.2)
        salto = dif[int(round(tp * FPS))]
        if salto < 6:
            print(f'  {t:7.2f} -> sem salto de imagem (máx {salto:.1f})')
            continue
        d = (tp - t) * 1000
        erros.append(d)
        print(f'  {t:7.2f} -> {tp:7.3f}  ({d:+.0f} ms, salto {salto:.0f})')

    # impactos da trilha
    a2 = audio_estereo(video)
    pk = 20 * np.log10(np.abs(a2).max(axis=0) + 1e-9)
    print(f'\náudio decodificado: {len(a2) / SR:.3f} s | pico L {pk[0]:.1f} / R {pk[1]:.1f} dBFS | '
          f'amostras acima de 0 dBFS: {int((np.abs(a2) > 1).sum())}')
    fl, passo = fluxo_espectral(a2.mean(axis=1))
    imp = [t for t, tipo, v in RT.eventos() if tipo == 'impacto' and v >= 0.7]
    print('impactos previstos (s) -> ataque do áudio a ±0,1 s:')
    da = []
    for t in imp:
        tp = pico_perto(fl, passo, t, 0.1)
        if tp is None:
            continue
        d = (tp - t) * 1000
        da.append(d)
        print(f'  {t:7.2f} -> {tp:7.3f}  ({d:+.0f} ms)')
    if da:
        print(f'\nimpactos: desvio mediano {np.median(da):+.0f} ms, máximo {np.max(np.abs(da)):.0f} ms '
              f'(abaixo de 45 ms não se percebe)')
    if erros:
        print(f'cortes: desvio máximo {np.max(np.abs(erros)):.0f} ms')
    if trilha:
        import soundfile as sf
        ref, sr = sf.read(trilha, dtype='float32')
        assert sr == SR
        dd = defasagem(a2.mean(axis=1), ref.mean(axis=1), [6, 30, 58, 88, 112, 132, 145])
        print('defasagem do áudio do MP4 contra a trilha: ' +
              ', '.join(f'{c:.0f}s {d:+.1f} ms' for c, d in dd))

    if folha:
        meios = [int(round((s[1] + s[2]) / 2 * FPS)) for s in RT.SECOES]
        sel = '+'.join(f'eq(n\\,{n})' for n in meios)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', video, '-vf',
                        f"select='{sel}',scale=480:-2,tile=4x4:padding=6:color=black", '-frames:v', '1',
                        '-q:v', '3', folha], check=True)
        print('folha de contato:', folha)


if __name__ == '__main__':
    main()
