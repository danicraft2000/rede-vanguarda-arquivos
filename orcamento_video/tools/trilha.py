#!/usr/bin/env python3
"""Trilha do vídeo de orçamento.

Música de fundo sintetizada (pad, arpejo, baixo e bateria leve a 100 bpm), efeitos de
transição (whoosh, riser, impacto, blips do gráfico) e o áudio original das vinhetas
nos trechos de referência da montagem. Tudo sincronizado com src/linha_do_tempo.json.

Uso: python3 -I tools/trilha.py SAIDA.wav
"""
import json
import os
import sys

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LT = json.load(open(os.path.join(RAIZ, 'src', 'linha_do_tempo.json'), encoding='utf-8'))
DUR = LT['duracao']
N = int(DUR * SR)
CENAS = LT['cenas']
rng = np.random.default_rng(2004)

BPM = 100
BATIDA = 60 / BPM          # 0,6 s
COMPASSO = 4 * BATIDA      # 2,4 s
T_GROOVE = LT['flash']     # a música "entra" no flash da abertura (5,0 s)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def amostra(seg):
    return int(round(seg * SR))


# ---------------------------------------------------------------- osciladores
_tabelas = {}


def tabela_serra(nharm, tam=4096):
    if nharm not in _tabelas:
        ph = np.arange(tam) / tam
        w = np.zeros(tam)
        for k in range(1, nharm + 1):
            w += np.sin(2 * np.pi * k * ph) / k * np.cos(0.5 * np.pi * (k - 1) / nharm) ** 2
        _tabelas[nharm] = w / np.max(np.abs(w))
    return _tabelas[nharm]


def serra(freq, n, fase=0.0):
    tab = tabela_serra(max(1, min(40, int(14000 / freq))))
    ph = (fase + np.arange(n) * (freq / SR)) % 1.0
    idx = ph * len(tab)
    i0 = idx.astype(np.int64)
    fr = idx - i0
    return tab[i0] * (1 - fr) + tab[(i0 + 1) % len(tab)] * fr


def seno(freq, n, fase=0.0):
    return np.sin(2 * np.pi * (fase + np.arange(n) * freq / SR))


def envelope(n, ataque, soltura, total_sust=None):
    """Envelope trapezoidal suave (cos²) em amostras."""
    e = np.ones(n)
    a = min(n, amostra(ataque))
    r = min(n, amostra(soltura))
    if a:
        e[:a] = np.sin(0.5 * np.pi * np.arange(a) / a) ** 2
    if r:
        e[n - r:] *= np.cos(0.5 * np.pi * np.arange(r) / r) ** 2
    return e


def somar(dest, sinal, ini_s, pan=0.0, ganho=1.0):
    """Soma um sinal mono (ou estéreo Nx2) em dest a partir de ini_s segundos, com pan."""
    i = amostra(ini_s)
    if i >= len(dest):
        return
    if sinal.ndim == 1:
        l = np.cos((pan + 1) * np.pi / 4)
        r = np.sin((pan + 1) * np.pi / 4)
        sinal = np.stack([sinal * l, sinal * r], axis=1) * np.sqrt(2)
    j = min(len(dest), i + len(sinal))
    if i < 0:
        sinal = sinal[-i:]
        i = 0
    dest[i:j] += sinal[: j - i] * ganho


def passa_baixa(x, fc, ordem=2):
    sos = signal.butter(ordem, fc, 'low', fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def passa_alta(x, fc, ordem=2):
    sos = signal.butter(ordem, fc, 'high', fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def passa_banda(x, f1, f2, ordem=2):
    sos = signal.butter(ordem, [f1, f2], 'band', fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def reverb_ir(seg=2.4):
    n = amostra(seg)
    t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-t / (seg / 6.9))[:, None]
    ir = passa_baixa(ir, 5500)
    ir[: amostra(0.018)] = 0
    return ir / np.sqrt(np.sum(ir ** 2, axis=0, keepdims=True))


IR = reverb_ir()


def reverb(x, mistura):
    mol = np.stack([signal.fftconvolve(x[:, c], IR[:, c])[: len(x)] for c in range(2)], axis=1)
    return x + mol * mistura


# ---------------------------------------------------------------- harmonia
# Lá maior: Amaj9 · F#m9 · Dmaj9 · E6sus4 (2 compassos cada)
ACORDES = [
    (45, [57, 61, 64, 68, 71]),   # A  : A C# E G# B
    (42, [54, 57, 61, 64, 68]),   # F#m: F# A C# E G#
    (38, [57, 62, 66, 69, 76]),   # D  : A D F# A E
    (40, [59, 64, 66, 69, 71]),   # E  : B E F# A B (sus)
]
ARPEJO = [0, 2, 4, 2, 1, 3, 4, 3]


def acorde_em(t):
    k = int(np.floor((t - T_GROOVE) / (2 * COMPASSO))) % len(ACORDES)
    return ACORDES[k]


# ---------------------------------------------------------------- seções
def secoes():
    """Liga/desliga camadas por tempo: devolve funções de ganho (0..1) para bateria, baixo e música."""
    c = CENAS
    pausas = [(c['teto'][0], c['opcaoA'][0]), (c['recomendacao'][0] + 0.0, c['fim'][0] + 1.6)]

    def bateria(t):
        if t < T_GROOVE or t >= c['fim'][0] + 1.6:
            return 0.0
        for a, b in pausas:
            if a <= t < b:
                return 0.0
        return 1.0

    def musica(t):
        g = 1.0
        mont = LT['montagem']
        a, b = mont[0]['ini'] - 0.5, mont[-1]['ini'] + mont[-1]['dur']
        if a <= t < b + 0.5:
            g = 10 ** (-17 / 20)   # baixa a música durante os trechos originais
        return g

    return bateria, musica


def gerar_musica():
    pad = np.zeros((N, 2))
    arp = np.zeros((N, 2))
    baixo = np.zeros((N, 2))
    bat = np.zeros((N, 2))
    ganho_bat, _ = secoes()

    # pad: começa no 0 s (introdução) e segue em blocos de 2 compassos
    t = T_GROOVE - 2 * COMPASSO * 3
    while t < DUR:
        if t + 2 * COMPASSO <= 0:
            t += 2 * COMPASSO
            continue
        raiz, notas = acorde_em(t + 0.01)
        ini = max(0.0, t)
        dur = (t + 2 * COMPASSO) - ini + 1.2
        n = amostra(dur)
        env = envelope(n, 0.9 if t > 0 else 1.5, 1.4)
        for v, m in enumerate(notas):
            f = hz(m)
            s = (serra(f * 2 ** (6 / 1200), n, rng.random()) + serra(f * 2 ** (-6 / 1200), n, rng.random())) * 0.5
            somar(pad, s * env * 0.075, ini, pan=-0.6 + 1.2 * v / (len(notas) - 1))
        somar(pad, seno(hz(raiz + 12), n) * env * 0.05, ini)
        t += 2 * COMPASSO
    pad = passa_baixa(pad, 4200)

    # arpejo em colcheias (a partir do groove)
    t, k = T_GROOVE, 0
    while t < DUR - 1:
        raiz, notas = acorde_em(t + 0.01)
        m = notas[ARPEJO[k % len(ARPEJO)]] + 12
        n = amostra(0.5)
        tt = np.arange(n) / SR
        f = hz(m)
        s = (np.sin(2 * np.pi * f * tt) + 0.45 * np.sin(4 * np.pi * f * tt) + 0.15 * np.sin(6 * np.pi * f * tt)) * np.exp(-tt / 0.16)
        s[: amostra(0.003)] *= np.linspace(0, 1, amostra(0.003))
        somar(arp, s * 0.08, t, pan=0.45 if k % 2 else -0.45)
        t += BATIDA / 2
        k += 1
    # eco pingue-pongue (colcheia pontuada)
    atraso = amostra(BATIDA * 0.75)
    eco = np.zeros_like(arp)
    fonte = arp.copy()
    for rep in range(4):
        desl = np.zeros_like(fonte)
        desl[atraso:] = fonte[:-atraso][:, ::-1] * 0.42
        eco += desl
        fonte = desl
    arp = arp + passa_baixa(eco, 3500)

    # baixo em colcheias com "respiro" (sidechain) no tempo forte
    t, k = T_GROOVE, 0
    while t < DUR - 1:
        raiz, _ = acorde_em(t + 0.01)
        n = amostra(BATIDA / 2)
        tt = np.arange(n) / SR
        f = hz(raiz)
        s = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(6 * np.pi * f * tt)) * (0.35 + 0.65 * np.exp(-tt / 0.12)) * envelope(n, 0.006, 0.03)
        acento = 0.55 if k % 2 == 0 else 1.0
        g = ganho_bat(t + 0.01)
        if g:
            somar(baixo, s * 0.1 * acento, t)
        t += BATIDA / 2
        k += 1
    baixo = passa_baixa(baixo, 420)

    # bateria leve
    t, k = T_GROOVE, 0
    while t < DUR - 1:
        g = ganho_bat(t + 0.01)
        if g:
            pos = k % 8   # colcheias do compasso
            if pos in (0, 4) or (pos == 7 and (k // 8) % 2 == 1):
                n = amostra(0.4)
                tt = np.arange(n) / SR
                f = 48 + 100 * np.exp(-tt / 0.035)
                kick = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.17)
                kick[:amostra(0.003)] += rng.standard_normal(amostra(0.003)) * 0.3
                somar(bat, kick * 0.26, t)
            if pos in (2, 6):
                n = amostra(0.3)
                tt = np.arange(n) / SR
                ruido = passa_banda(rng.standard_normal(n), 1300, 6500) * np.exp(-tt / 0.09)
                corpo = np.sin(2 * np.pi * 185 * tt) * np.exp(-tt / 0.05)
                somar(bat, (ruido * 0.5 + corpo * 0.35) * 0.22, t)
            if pos % 2 == 1:
                n = amostra(0.06)
                tt = np.arange(n) / SR
                hat = passa_alta(rng.standard_normal(n), 7500) * np.exp(-tt / 0.018)
                somar(bat, hat * 0.1, t, pan=0.3)
        t += BATIDA / 2
        k += 1

    # sidechain: o pad "respira" no bumbo
    resp = np.ones(N)
    t = T_GROOVE
    while t < DUR:
        if ganho_bat(t + 0.01):
            for b in (0, 2):
                i = amostra(t + b * BATIDA)
                n = amostra(0.35)
                j = min(N, i + n)
                resp[i:j] = np.minimum(resp[i:j], 1 - 0.35 * np.exp(-np.arange(j - i) / SR / 0.12))
        t += COMPASSO
    pad *= resp[:, None]

    mus = reverb(pad, 0.35) + reverb(arp, 0.3) + baixo + reverb(bat, 0.12)
    # abertura: pad abrindo o filtro de 0 a 5 s
    intro = amostra(T_GROOVE)
    pad_intro = passa_baixa(mus[:intro], 900)
    mistura = np.linspace(0, 1, intro)[:, None] ** 2
    mus[:intro] = pad_intro * (1 - mistura) + mus[:intro] * mistura
    mus[:intro] *= np.linspace(0, 1, intro)[:, None] ** 0.6
    return mus


# ---------------------------------------------------------------- efeitos
def whoosh(dur=0.7, f1=400, f2=5000, pico=0.55):
    n = amostra(dur)
    x = rng.standard_normal(n)
    tt = np.arange(n) / n
    env = np.where(tt < pico, (tt / pico) ** 2, ((1 - tt) / (1 - pico)) ** 1.5)
    fc = f1 * (f2 / f1) ** np.sin(np.pi * np.clip(tt / pico, 0, 1) / 2)
    y = np.zeros(n)
    s = 0.0
    a_s = np.exp(-2 * np.pi * fc / SR)
    for i in range(n):          # passa-baixa de 1 polo com corte variável
        s = (1 - a_s[i]) * x[i] + a_s[i] * s
        y[i] = s
    y = passa_alta(y, 150) * env
    return y / (np.max(np.abs(y)) + 1e-9)


def riser(dur):
    n = amostra(dur)
    tt = np.arange(n) / SR
    p = tt / dur
    ruido = passa_banda(rng.standard_normal(n), 800, 9000) * p ** 2.2
    f = 220 * 2 ** (2.5 * p)
    tom = np.sin(2 * np.pi * np.cumsum(f) / SR) * p ** 3 * 0.4
    y = (ruido * 0.6 + tom) * envelope(n, 0.05, 0.02)
    return y / np.max(np.abs(y))


def impacto(dur=2.6):
    n = amostra(dur)
    tt = np.arange(n) / SR
    f = 34 + 70 * np.exp(-tt / 0.08)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.55)
    ruido = passa_baixa(rng.standard_normal(n), 2500) * np.exp(-tt / 0.12)
    metal = passa_banda(rng.standard_normal(n), 2500, 9000) * np.exp(-tt / 0.35) * 0.25
    y = boom * 0.9 + ruido * 0.5 + metal
    return y / np.max(np.abs(y))


def blip(f, dur=0.22, ruim=False):
    n = amostra(dur)
    tt = np.arange(n) / SR
    if ruim:
        y = (np.sin(2 * np.pi * f * tt) + 0.6 * np.sin(2 * np.pi * f * 1.06 * tt)) * np.exp(-tt / 0.07)
    else:
        y = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt / 0.08)
    y[: amostra(0.002)] *= np.linspace(0, 1, amostra(0.002))
    return y


def brilho(dur=3.0):
    """Cascata de notas agudas (shimmer) para o logotipo final."""
    y = np.zeros(amostra(dur) + amostra(1.5))
    for i, m in enumerate([81, 85, 88, 92, 93, 97]):
        n = amostra(1.4)
        tt = np.arange(n) / SR
        s = np.sin(2 * np.pi * hz(m) * tt) * np.exp(-tt / 0.5)
        i0 = amostra(i * 0.11)
        y[i0:i0 + n] += s * 0.3
    return y


def gerar_efeitos():
    fx = np.zeros((N, 2))
    c = CENAS
    # whooshes nas trocas de cena e de parte
    trocas = [c[k][0] for k in ('acervo', 'ideia', 'freelas', 'teto', 'opcaoA', 'opcaoB', 'comparativo', 'cronograma', 'recomendacao')]
    mont = LT['montagem']
    trocas += [mont[-1]['ini'] + mont[-1]['dur'], 108.0, 119.2]
    for i, t in enumerate(sorted(trocas)):
        w = whoosh(0.75 + 0.1 * (i % 3), 300 + 80 * (i % 4), 4200 + 600 * (i % 3))
        somar(fx, w * 0.16, t - 0.5, pan=-0.35 if i % 2 else 0.35)
    # abertura: riser até o flash + impacto; trava das letras
    somar(fx, riser(3.2) * 0.2, LT['flash'] - 3.2)
    somar(fx, impacto() * 0.55, LT['flash'])
    somar(fx, whoosh(0.9, 500, 7000, 0.7) * 0.18, LT['letras_montam'][0] + 0.2)
    # teto: riser antes da opção A
    somar(fx, riser(2.2) * 0.14, c['opcaoA'][0] - 2.2)
    somar(fx, impacto(1.8) * 0.3, c['opcaoA'][0])
    # gráfico da opção B: um blip por coluna (azul sobe, vermelha "erra")
    tb0 = 119.2 + 0.8
    escala = [69, 71, 73, 76, 78, 81, 83, 85, 88, 90, 93, 95, 97, 100]
    for i in range(20):
        ruim = i >= 14
        f = hz(escala[min(i, 13)] - (12 if ruim else 0))
        somar(fx, blip(f, ruim=ruim) * (0.07 if not ruim else 0.09), tb0 + i * 0.3, pan=-0.5 + i / 19)
    # encerramento: riser + impacto quando as letras assentam + brilho
    somar(fx, riser(1.8) * 0.12, c['fim'][0] - 1.6)
    somar(fx, impacto(3.0) * 0.5, LT['letras_montam'][2] + 1.25)
    somar(fx, brilho() * 0.5, LT['letras_montam'][2] + 1.35)
    return reverb(fx, 0.28)


def trechos_originais():
    """Áudio original das vinhetas nos trechos da montagem, nivelado e com fades curtos."""
    orig = np.zeros((N, 2))
    for m in LT['montagem']:
        caminho = os.path.join(RAIZ, 'assets', 'ref', 'clips', m['nome'] + '.wav')
        sr, x = wavfile.read(caminho)
        assert sr == SR, caminho
        x = x.astype(np.float64) / 32768.0
        x = x[: amostra(m['dur'])]
        rms = np.sqrt(np.mean(x ** 2)) + 1e-9
        x = x * (10 ** (-17 / 20) / rms)
        x = np.tanh(x * 1.2) / 1.2
        x *= envelope(len(x), 0.02, 0.06)[:, None]
        somar(orig, x, m['ini'])
    return orig


def main(saida):
    _, ganho_mus = secoes()
    mus = gerar_musica()
    g = np.array([ganho_mus(i / SR) for i in range(0, N, 480)])
    g = np.repeat(g, 480)[:N]
    g = signal.savgol_filter(g, 4801, 2)        # suaviza o abaixamento (≈0,1 s)
    mus *= g[:, None]
    fx = gerar_efeitos()
    orig = trechos_originais()
    mus = passa_alta(mus, 38)
    mix = mus * 0.9 + fx + orig
    # final: fade-out do vídeo e limitador suave
    fim = amostra(3.5)
    mix[-fim:] *= np.linspace(1, 0, fim)[:, None] ** 1.5
    pico = np.max(np.abs(mix))
    mix = np.tanh(mix / pico * 1.4) / np.tanh(1.4) * 0.89
    wavfile.write(saida, SR, (mix * 32767).astype(np.int16))
    print(f'{saida}: {DUR} s, pico antes do limitador {20 * np.log10(pico):.1f} dBFS')


if __name__ == '__main__':
    main(sys.argv[1])
