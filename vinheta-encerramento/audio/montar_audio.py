"""Monta a trilha da versão longa (20 s) da vinheta de encerramento.

Usa só o áudio da referência curta (5 s) que o canal já usa:
  - abertura glitch: referência 0–2,40 s, com um trecho de glitch repetido (+1,00 s)
  - batida do texto: referência 2,40–3,40 s
  - cauda / reverb:  referência 3,40–5,04 s
  - cama ambiente:   "paulstretch" (esticamento espectral) da batida do texto,
                     filtrado em graves/médios, por baixo da parte parada
  - blips glitch nas trocas de frase (8 s, 11 s e 14 s)
  - gaguejo (stutter) crescente e batida final, para o desligamento

Uso:  python3 audio/montar_audio.py assets/referencia-encerramento.wav assets/audio-encerramento-longa.wav
Os tempos aqui são os mesmos de src/config.js (TL).
"""
import sys
import wave

import numpy as np

SR = 48000
DUR = 20.0
REPEAT_AT = 1.32          # ponto da referência onde entra a repetição do glitch
REPEAT_FROM = 0.32        # trecho repetido: 0,32–1,32 s (1,00 s)
SHIFT = REPEAT_AT - REPEAT_FROM  # tudo depois do corte anda +1,00 s
BLIPS = [(8.0, 0.86, 1.06, 0.62), (11.0, 1.30, 1.78, 0.85), (14.0, 0.30, 0.50, 0.62)]
STUTTER_START, OUTRO_HIT = 16.6, 17.4


def ler(caminho):
    w = wave.open(caminho)
    assert w.getframerate() == SR and w.getnchannels() == 2, 'precisa ser WAV 48 kHz estéreo'
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, 2)
    return x.astype(np.float32) / 32768.0


def gravar(caminho, x):
    y = np.clip(x, -1, 1)
    w = wave.open(caminho, 'wb')
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((y * 32767).astype('<i2').tobytes())
    w.close()


def s(t):
    return int(round(t * SR))


def fade(seg, fin=0.006, fout=0.006):
    seg = seg.copy()
    a, b = s(fin), s(fout)
    if a:
        seg[:a] *= np.linspace(0, 1, a)[:, None]
    if b:
        seg[-b:] *= np.linspace(1, 0, b)[:, None]
    return seg


def colar(dst, seg, t, ganho=1.0):
    i = s(t)
    n = min(len(seg), len(dst) - i)
    if n > 0:
        dst[i:i + n] += seg[:n] * ganho


def paulstretch(x, fator, janela=0.30, seed=7):
    """Esticamento espectral clássico (fases aleatórias) — vira um 'pad' contínuo."""
    rng = np.random.default_rng(seed)
    n = s(janela) // 2 * 2
    hop = n // 4
    win = np.hanning(n).astype(np.float32)
    n_out = int(len(x) * fator)
    out = np.zeros((n_out + n, 2), np.float32)
    pos_in, pos_out = 0.0, 0
    while pos_out < n_out:
        i = int(pos_in)
        bloco = x[i:i + n]
        if len(bloco) < n:
            bloco = np.pad(bloco, ((0, n - len(bloco)), (0, 0)))
        for c in range(2):
            mag = np.abs(np.fft.rfft(bloco[:, c] * win))
            fase = rng.uniform(0, 2 * np.pi, len(mag))
            out[pos_out:pos_out + n, c] += np.fft.irfft(mag * np.exp(1j * fase), n) * win
        pos_out += hop
        pos_in = min(pos_in + hop / fator, len(x) - n)
    return out[:n_out]


def passa_baixa(x, fc):
    """Passa-baixa de 2ª ordem (resposta de Butterworth) aplicado no domínio da frequência."""
    X = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= (1 / np.sqrt(1 + (f / fc) ** 4))[:, None]
    return np.fft.irfft(X, len(x), axis=0).astype(np.float32)


def main(ref_path, out_path):
    ref = ler(ref_path)
    R = lambda a, b: ref[s(a):s(b)]
    mix = np.zeros((s(DUR), 2), np.float32)

    # 1) abertura glitch estendida (cortes secos com micro-fades, estética de glitch)
    colar(mix, fade(R(0.00, REPEAT_AT), 0), 0.0)
    colar(mix, fade(R(REPEAT_FROM, REPEAT_AT)), REPEAT_AT)
    colar(mix, fade(R(REPEAT_AT, 2.40), 0.006, 0.004), REPEAT_AT + SHIFT)
    # 2) batida do texto + cauda original
    colar(mix, fade(R(2.40, 3.40), 0.004, 0.004), 2.40 + SHIFT)
    colar(mix, fade(R(3.40, 5.03), 0.004, 0.05), 3.40 + SHIFT)

    # 3) cama ambiente: esticar a batida do texto (tem a harmonia final)
    pad = paulstretch(R(2.45, 3.45), 13.5)
    pad = passa_baixa(pad, 1400.0)
    pad *= 10 ** (-27 / 20) / (np.sqrt((pad ** 2).mean()) + 1e-9)  # ~ -27 dBFS RMS
    t0, t1 = 4.1, OUTRO_HIT + 0.05
    pad = pad[:s(t1 - t0)]
    env = np.ones(len(pad), np.float32)
    env[:s(1.8)] = np.linspace(0, 1, s(1.8)) ** 2
    env[-s(0.8):] *= np.linspace(1, 0.35, s(0.8))
    colar(mix, pad * env[:, None], t0)

    # 4) blips de glitch nas trocas de frase
    for t, a, b, g in BLIPS:
        colar(mix, fade(R(a, b), 0.003, 0.06), t - 0.012, g)

    # 5) gaguejo crescente antes da batida final
    durs = [0.16, 0.16, 0.12, 0.12, 0.08, 0.08, 0.06, 0.06, 0.05, 0.04, 0.04, 0.03]
    t = STUTTER_START
    stutter_times = []
    k = 0
    while t < OUTRO_HIT - 0.02:
        d = durs[min(k, len(durs) - 1)]
        d = min(d, OUTRO_HIT - t)
        g = 0.32 + 0.6 * (t - STUTTER_START) / (OUTRO_HIT - STUTTER_START)
        colar(mix, fade(R(1.30, 1.30 + d), 0.002, 0.012), t, g)
        stutter_times.append(round(t, 3))
        t += d
        k += 1

    # 6) batida final + cauda (termina em 20 s)
    colar(mix, fade(R(2.40, 3.40), 0.004, 0.004), OUTRO_HIT)
    colar(mix, fade(R(3.40, 5.03), 0.004, 0.05), OUTRO_HIT + 1.0)
    mix[-s(0.25):] *= np.linspace(1, 0, s(0.25))[:, None]

    pk = np.abs(mix).max()
    if pk > 10 ** (-1 / 20):
        mix *= 10 ** (-1 / 20) / pk
    gravar(out_path, mix)
    print('stutter', stutter_times)
    print('pico %.2f dBFS' % (20 * np.log10(np.abs(mix).max())))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
