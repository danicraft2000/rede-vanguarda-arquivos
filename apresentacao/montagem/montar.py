"""Monta o vídeo de apresentação: renders 3D + telas + dados reais + transições.

uso:
  python montar.py preparar                 extrai os clipes reais e o registro do terminal
  python montar.py quadros T1 T2 ...        salva quadros de prévia (segundos) em build/montagem/previa
  python montar.py trecho T0 T1 [passo]     prévia em vídeo de um trecho (sem áudio)
  python montar.py final [partes] [audio]   vídeo completo (partes em paralelo) + trilha
                                            (recusa se faltar quadro 3D; --forcar ignora)
"""
import os
import re
import subprocess
import sys
import time
from multiprocessing import Process

import numpy as np

import comp as C
import roteiro as RT
import cenas as S
from comp import W, H, FPS, prog, eo3, eio

B = C.BUILD
OUT = os.path.join(B, 'montagem')
D_EMPURRA = 0.3
N_QUADROS = int(RT.DURACAO * FPS)

_ruido = None


def pontilhar(q):
    """Converte para 8 bits com ruído de ±1 nível (evita faixas nos degradês escuros)."""
    global _ruido
    if _ruido is None:
        rng = np.random.default_rng(3)
        _ruido = (rng.random((H + 64, W + 64, 1), np.float32) + rng.random((H + 64, W + 64, 1), np.float32) - 1.0)
    o = np.random.randint(0, 64, 2)
    r = _ruido[o[0]:o[0] + H, o[1]:o[1] + W]
    return np.clip(q * 255 + 0.5 + r * 0.9, 0, 255).astype(np.uint8)


def indice(t):
    for i, s in enumerate(RT.SECOES):
        if s[1] <= t < s[2]:
            return i
    return len(RT.SECOES) - 1


def render_cena(i_sec, tl):
    nome, t0, t1, ent, sai = RT.SECOES[i_sec]
    q = C.novo_quadro()
    S.CENAS[nome](q, tl)
    return q


def quadro(n):
    t = n / FPS
    S.ESTADO['t'] = t
    i = indice(t)
    nome, t0, t1, ent, sai = RT.SECOES[i]
    par = None
    if sai == 'empurra' and t >= t1 - D_EMPURRA and i + 1 < len(RT.SECOES):
        par, T = (i, i + 1), t1
    elif ent == 'empurra' and t < t0 + D_EMPURRA and i > 0:
        par, T = (i - 1, i), t0
    if par:
        a, b = par
        sa, sb = RT.SECOES[a], RT.SECOES[b]
        p = eio(prog(t, T - D_EMPURRA, 2 * D_EMPURRA))
        qa = render_cena(a, min(t - sa[1], sa[2] - sa[1] - 1 / FPS))
        qb = render_cena(b, max(t - sb[1], 0.0))
        off = int(round(p * W))
        q = np.empty_like(qa)
        q[:, :W - off] = qa[:, off:]
        q[:, W - off:] = qb[:, :off]
        return q
    q = render_cena(i, t - t0)
    if ent == 'preto':
        q *= eo3(prog(t - t0, 0, 0.4))
    if sai == 'preto':
        q *= 1 - prog(t, t1 - 0.35, 0.35)
    return q


def ffmpeg_saida(caminho, fps=FPS):
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
           '-r', str(fps), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
           '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-g', '60',
           '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', caminho]
    return subprocess.Popen(cmd, stdin=subprocess.PIPE)


def render_parte(n0, n1, caminho, passo=1, log=None):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    pr = ffmpeg_saida(caminho, FPS / passo)
    t_ini = time.time()
    for k, n in enumerate(range(n0, n1, passo)):
        pr.stdin.write(pontilhar(quadro(n)).tobytes())
        if log and k % 30 == 0:
            with open(log, 'a') as f:
                f.write(f'{n} {n1} {time.time() - t_ini:.1f}\n')
    pr.stdin.close()
    pr.wait()
    if log:
        with open(log, 'a') as f:
            f.write(f'FIM {n1}\n')


# ------------------------------------------------------------------ preparação
def preparar():
    cl = os.path.join(OUT, 'clipes')
    orig = os.path.join(C.RAIZ, 'assets', 'original_2004.mp4')
    jobs = [
        ('inverno_antes', ['-i', os.path.join(B, 'restauro', 'inverno_original.mp4'), '-vf', 'crop=620:466:13:6', '-frames:v', '220']),
        ('inverno_depois', ['-i', os.path.join(B, 'restauro', 'blocos', 'bloco_000.mkv'), '-frames:v', '220']),
        ('esporte_original', ['-ss', '42.71', '-i', orig, '-t', '3.44', '-vf', 'crop=620:466:13:6']),
    ]
    for nome, args in jobs:
        d = os.path.join(cl, nome)
        os.makedirs(d, exist_ok=True)
        if len(os.listdir(d)) > 50:
            print('já existe', nome, len(os.listdir(d)))
            continue
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *args, '-start_number', '0',
                        os.path.join(d, 'f_%04d.png')], check=True)
        print('ok', nome, len(os.listdir(d)))
    preparar_terminal()


def preparar_terminal():
    import json
    log = os.path.join(B, 'render', 'titulo_criacao.log')
    nome = 'titulo_criacao'
    if not os.path.exists(log) or os.path.getsize(log) < 1000:
        log, nome = os.path.join(B, 'render', 'abertura_logo.log'), 'abertura_logo'
    linhas = [f'$ python cenas3d.py render {nome}',
              f'$ blender -b --factory-startup -P blender/cena.py -- build/specs/{nome}.json']
    n_q = 0
    for ln in open(log, errors='ignore'):
        ln = ln.rstrip()
        if ln.startswith('Blender '):
            linhas.append(ln)
        elif 'Rendering 16 / 16 samples' in ln:
            linhas.append(re.sub(r'Mem:\S+ \(Peak \S+\) \| ', '', ln))
        elif ln.startswith('Saved:'):
            linhas.append("Saved: '" + ln.split('/apresentacao/')[-1])
        elif ln.startswith('QUADRO'):
            linhas.append(ln)
            n_q += 1
            if n_q >= 9:
                break
    linhas += ['…', '$ python montagem/montar.py final',
               'ffmpeg -f rawvideo -s 1920x1080 -r 30 -i - -c:v libx264 -crf 15 apresentacao.mp4']
    os.makedirs(OUT, exist_ok=True)
    json.dump(linhas, open(os.path.join(OUT, 'terminal.json'), 'w'), ensure_ascii=False, indent=0)
    print('terminal:', len(linhas), 'linhas de', os.path.basename(log))


# ------------------------------------------------------------------ comandos
def cmd_quadros(tempos):
    import cv2
    d = os.path.join(OUT, 'previa')
    os.makedirs(d, exist_ok=True)
    for ts in tempos:
        t = float(ts)
        t0 = time.time()
        q = quadro(int(round(t * FPS)))
        cv2.imwrite(os.path.join(d, f'q_{t:07.2f}.jpg'), cv2.cvtColor(pontilhar(q), cv2.COLOR_RGB2BGR),
                    [cv2.IMWRITE_JPEG_QUALITY, 90])
        print(f'{t:7.2f}s  {time.time() - t0:.2f}s')


def conferir_renders():
    """Quadros 3D que ainda não existem (o compositor os trocaria por vizinhos ou testes)."""
    sys.path.insert(0, C.RAIZ)
    from cenas3d import cenas
    faltam = {}
    for nome, spec in cenas().items():
        n = C.Seq(os.path.join(B, 'render', nome), spec['frames']).faltando()
        if n:
            faltam[nome] = n
    return faltam


def cmd_final(partes=4, audio=None, forcar=False):
    faltam = conferir_renders()
    if faltam and not forcar:
        print('render 3D incompleto, quadros faltando:', faltam)
        print('rode de novo quando o Blender terminar (ou use --forcar para uma prévia)')
        sys.exit(1)
    n_por = int(np.ceil(N_QUADROS / partes))
    procs, arquivos = [], []
    logs = os.path.join(OUT, 'logs')
    os.makedirs(logs, exist_ok=True)
    for k in range(partes):
        n0, n1 = k * n_por, min(N_QUADROS, (k + 1) * n_por)
        arq = os.path.join(OUT, 'partes', f'parte_{k}.mp4')
        lg = os.path.join(logs, f'parte_{k}.log')
        open(lg, 'w').close()
        p = Process(target=render_parte, args=(n0, n1, arq, 1, lg))
        p.start()
        procs.append(p)
        arquivos.append(arq)
    for p in procs:
        p.join()
    lista = os.path.join(OUT, 'partes', 'lista.txt')
    with open(lista, 'w') as f:
        for a in arquivos:
            f.write(f"file '{a}'\n")
    video = os.path.join(OUT, 'video_sem_audio.mp4')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lista,
                    '-c', 'copy', video], check=True)
    if audio:
        juntar_audio(video, audio)


def juntar_audio(video, audio, saida=None):
    saida = saida or os.path.join(OUT, 'VANGUARDA_STUDIO_AI_apresentacao.mp4')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', video, '-i', audio, '-map', '0:v', '-map', '1:a',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest',
                    '-movflags', '+faststart', saida], check=True)
    print('ok', saida)


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if x != '--forcar']
    forcar = '--forcar' in sys.argv
    if not a:
        print(__doc__)
    elif a[0] == 'preparar':
        preparar()
    elif a[0] == 'quadros':
        cmd_quadros(a[1:])
    elif a[0] == 'trecho':
        t0, t1 = float(a[1]), float(a[2])
        passo = int(a[3]) if len(a) > 3 else 1
        render_parte(int(t0 * FPS), int(t1 * FPS), os.path.join(OUT, f'trecho_{t0:g}_{t1:g}.mp4'), passo)
    elif a[0] == 'final':
        cmd_final(int(a[1]) if len(a) > 1 else 4, a[2] if len(a) > 2 else None, forcar)
    elif a[0] == 'audio':
        juntar_audio(a[1], a[2])
