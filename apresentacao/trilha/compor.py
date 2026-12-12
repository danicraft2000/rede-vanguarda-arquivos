"""Trilha original do vídeo de apresentação, sintetizada do zero com numpy/scipy.

120 bpm, ré maior. Os impactos, passagens e subidas seguem roteiro.eventos(), que vem
da mesma linha do tempo usada pelo compositor de imagem.

uso: python compor.py [saida.wav]
"""
import os
import sys

import numpy as np
from scipy import signal

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(AQUI), 'montagem'))
import roteiro as RT  # noqa: E402

SR = 48000
DUR = RT.DURACAO
N = int((DUR + 4) * SR)
T = RT.TEMPO            # 0,5 s
rng = np.random.default_rng(2004)

PISTAS = {}


def pista(nome):
    if nome not in PISTAS:
        PISTAS[nome] = np.zeros((2, N), np.float32)
    return PISTAS[nome]


def somar(nome, t, sig, ganho=1.0, pan=0.0):
    """Soma um sinal mono (n,) ou estéreo (2, n) na pista, a partir de t segundos."""
    i0 = int(round(t * SR))
    if sig.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        sig = np.stack([sig * l * 1.414, sig * r * 1.414])
    n = sig.shape[1]
    if i0 < 0:
        sig = sig[:, -i0:]
        n += i0
        i0 = 0
    n = min(n, N - i0)
    if n > 0:
        pista(nome)[:, i0:i0 + n] += sig[:, :n] * ganho


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def tempo_amostras(d):
    return np.arange(int(d * SR)) / SR


# ------------------------------------------------------------------ osciladores
def saw(f, n, fase=0.0):
    """Dente de serra com PolyBLEP (sem serrilhado audível)."""
    dt = f / SR
    p = (fase + np.arange(n) * dt) % 1.0
    y = 2 * p - 1
    m = p < dt
    x = p[m] / dt
    y[m] -= x + x - x * x - 1
    m = p > 1 - dt
    x = (p[m] - 1) / dt
    y[m] -= x * x + x + x + 1
    return y


def quadrada(f, n, fase=0.0):
    return 0.5 * (saw(f, n, fase) - saw(f, n, (fase + 0.5) % 1.0))


def seno(f, n, fase=0.0):
    return np.sin(2 * np.pi * (fase + np.arange(n) * f / SR))


def env_adsr(n, a=0.005, d=0.1, s=0.7, r=0.2, dur=None):
    """Envelope ADSR; dur = tempo até o release (s)."""
    dur = n / SR - r if dur is None else dur
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    rel = t > dur
    if rel.any():
        nivel = e[np.argmax(rel) - 1] if np.argmax(rel) > 0 else e[0]
        e[rel] = nivel * np.exp(-(t[rel] - dur) / max(r / 4, 1e-4))
    return e


def lp(x, fc, ordem=2):
    fc = min(fc, SR * 0.45)
    return signal.sosfilt(signal.butter(ordem, fc, 'low', fs=SR, output='sos'), x)


def hp(x, fc, ordem=2):
    return signal.sosfilt(signal.butter(ordem, fc, 'high', fs=SR, output='sos'), x)


def bp(x, f1, f2, ordem=2):
    return signal.sosfilt(signal.butter(ordem, [f1, min(f2, SR * 0.45)], 'band', fs=SR, output='sos'), x)


def varredura(x, f0, f1, tipo='band', q=0.7, bloco=256):
    """Filtro com frequência variando (exponencial) de f0 a f1 ao longo do sinal."""
    n = len(x)
    y = np.zeros_like(x)
    zi = None
    for i in range(0, n, bloco):
        u = i / max(1, n - 1)
        fc = f0 * (f1 / f0) ** u
        if tipo == 'band':
            lo, hi = fc / (1 + q), fc * (1 + q)
            sos = signal.butter(2, [max(20, lo), min(hi, SR * 0.45)], 'band', fs=SR, output='sos')
        else:
            sos = signal.butter(2, min(fc, SR * 0.45), tipo, fs=SR, output='sos')
        if zi is None:
            zi = np.zeros((sos.shape[0], 2))
        y[i:i + bloco], zi = signal.sosfilt(sos, x[i:i + bloco], zi=zi)
    return y


def ruido(n):
    return rng.standard_normal(n).astype(np.float64)


# ------------------------------------------------------------------ bateria
import functools  # noqa: E402


@functools.lru_cache(maxsize=64)
def bumbo(vel=1.0):
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    f = 52 + 120 * np.exp(-t / 0.03)
    fase = np.cumsum(f) / SR
    corpo = np.sin(2 * np.pi * fase) * np.exp(-t / 0.16)
    soco = np.sin(2 * np.pi * 115 * t) * np.exp(-t / 0.025) * 0.35
    clique = bp(ruido(n), 2500, 9000) * np.exp(-t / 0.005) * 0.5
    return np.tanh(1.5 * (corpo + soco + clique)) * vel


@functools.lru_cache(maxsize=64)
def palma(vel=1.0):
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    nz = bp(ruido(n), 900, 5200)
    for k, atraso in enumerate((0.0, 0.009, 0.018)):
        i = int(atraso * SR)
        x[i:] += nz[: n - i] * np.exp(-(t[: n - i]) / 0.006) * (0.8 if k < 2 else 1.0)
    i = int(0.018 * SR)
    x[i:] += nz[: n - i] * np.exp(-t[: n - i] / 0.09) * 0.55
    corpo = np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.05) * 0.35
    return (x + corpo) * vel * 0.9


@functools.lru_cache(maxsize=64)
def chimbal(aberto=False, vel=1.0):
    d = 0.32 if aberto else 0.06
    n = int(d * SR)
    t = np.arange(n) / SR
    base = sum(quadrada(f, n) for f in (205.3 * 2, 304.4 * 2, 369.6 * 2, 522.7 * 2, 540.0 * 2, 800.0 * 2))
    x = hp(base * 0.3 + ruido(n) * 0.6, 7200)
    return x * np.exp(-t / (0.09 if aberto else 0.016)) * vel * 0.5


@functools.lru_cache(maxsize=64)
def prato(vel=1.0, d=2.6):
    n = int(d * SR)
    t = np.arange(n) / SR
    base = sum(quadrada(f * k, n) for f in (205.3, 304.4, 369.6, 522.7, 540.0, 800.0) for k in (1.0, 2.03))
    x = hp(base * 0.15 + ruido(n) * 0.9, 3800)
    e = np.exp(-t / 0.75) * (1 - np.exp(-t / 0.002))
    return np.stack([x * e, np.roll(x, 37) * e]) * vel * 0.35


@functools.lru_cache(maxsize=64)
def caixa(vel=1.0):
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    corpo = np.sin(2 * np.pi * 200 * t) * np.exp(-t / 0.045)
    esteira = bp(ruido(n), 1800, 9000) * np.exp(-t / 0.07)
    return (corpo * 0.6 + esteira * 0.8) * vel * 0.8


# ------------------------------------------------------------------ instrumentos
def supersaw(m, d, vozes=5, desafino=0.16, brilho=2400.0, a=0.35, r=0.9, s=1.0):
    n = int((d + r) * SR)
    l = np.zeros(n)
    rr = np.zeros(n)
    for k in range(vozes):
        dv = (k - (vozes - 1) / 2) / ((vozes - 1) / 2) * desafino
        v = saw(hz(m + dv), n, rng.random())
        if k % 2:
            l += v * 0.8
            rr += v * 1.0
        else:
            l += v * 1.0
            rr += v * 0.8
    e = env_adsr(n, a, 0.6, s, r, dur=d)
    return np.stack([lp(l, brilho), lp(rr, brilho)]) * e / vozes


def pluck(m, d=0.16, brilho=5200.0, escuro=900.0, decai=0.16):
    n = int((d + 0.25) * SR)
    t = np.arange(n) / SR
    x = saw(hz(m), n) * 0.7 + quadrada(hz(m) * 1.003, n) * 0.4
    ef = np.exp(-t / 0.05)
    y = lp(x, escuro) * (1 - ef) + lp(x, brilho) * ef
    return y * np.exp(-t / decai) * (1 - np.exp(-t / 0.002))


def sino(m, d=2.0, indice=3.0, razao=3.5):
    n = int(d * SR)
    t = np.arange(n) / SR
    f = hz(m)
    mod = np.sin(2 * np.pi * f * razao * t) * indice * np.exp(-t / 0.35)
    return np.sin(2 * np.pi * f * t + mod) * np.exp(-t / (d / 3.2)) * (1 - np.exp(-t / 0.001))


def baixo(m, d, vel=1.0):
    n = int((d + 0.06) * SR)
    t = np.arange(n) / SR
    x = saw(hz(m), n) * 0.55 + seno(hz(m), n) * 0.9 + seno(hz(m) / 2, n) * 0.25
    ef = np.exp(-t / 0.07)
    y = lp(x, 260) * (1 - ef) + lp(x, 1500) * ef
    e = env_adsr(n, 0.004, 0.18, 0.75, 0.05, dur=d)
    return np.tanh(1.3 * y * e) * vel


def metais(m, d, brilho=3000.0):
    n = int((d + 0.3) * SR)
    t = np.arange(n) / SR
    x = sum(saw(hz(m + dv), n, rng.random()) for dv in (-0.08, 0.0, 0.08)) / 3
    ef = 1 - np.exp(-t / 0.08)
    y = lp(x, 700) * (1 - ef) + lp(x, brilho) * ef
    return y * env_adsr(n, 0.05, 0.3, 0.8, 0.3, dur=d)


# ------------------------------------------------------------------ efeitos
def impacto(f=1.0, d=3.0):
    n = int(d * SR)
    t = np.arange(n) / SR
    fq = 30 + 38 * np.exp(-t / 0.35)
    sub = np.sin(2 * np.pi * np.cumsum(fq) / SR) * np.exp(-t / 0.9)
    golpe = lp(ruido(n), 2600) * np.exp(-t / 0.18)
    corpo = lp(ruido(n), 180) * np.exp(-t / 0.5) * 2.0
    x = np.tanh(1.4 * (sub * 1.1 + golpe * 0.6 + corpo * 0.4)) * f
    return np.stack([x, x])


def passagem(f=1.0, d=0.9, f0=300, f1=4500):
    n = int(d * SR)
    t = np.linspace(0, 1, n)
    x = varredura(ruido(n), f0, f1, 'band', 0.6)
    e = np.sin(np.pi * np.clip(t, 0, 1)) ** 2
    pan = np.linspace(-0.8, 0.8, n)
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    return np.stack([x * e * l, x * e * r]) * f * 0.55


def subida(d=2.0, f=1.0):
    n = int(d * SR)
    t = np.linspace(0, 1, n)
    x = varredura(ruido(n), 250, 7000, 'band', 0.5) * 0.7
    fq = 180 * (8 ** t)
    tom = lp(np.sign(np.sin(2 * np.pi * np.cumsum(fq) / SR)) * 0.15, 5000)
    e = t ** 2.2
    y = (x + tom) * e * f
    return np.stack([y, np.roll(y, 53)])


def reverso(d=1.5, f=1.0):
    p = prato(1.0, d)
    return p[:, ::-1] * np.linspace(0, 1, p.shape[1]) ** 2 * f


def brilho_fx(f=1.0, nota=86):
    sig = np.zeros(int(1.6 * SR))
    for k, m in enumerate([nota, nota + 4, nota + 7, nota + 12, nota + 16, nota + 19, nota + 24]):
        i = int(k * 0.055 * SR)
        s = sino(m, 0.9, 1.2, 2.0) * (0.9 ** k)
        sig[i:i + len(s)] += s[: len(sig) - i]
    return sig * f * 0.25


def clique_tecla(vel=1.0):
    n = int(0.03 * SR)
    t = np.arange(n) / SR
    x = bp(ruido(n), 1800, 7000) * np.exp(-t / 0.004) + np.sin(2 * np.pi * 620 * t) * np.exp(-t / 0.006) * 0.3
    return x * vel


# ------------------------------------------------------------------ harmonia e arranjo
ACORDES = {   # notas do pad, nota do baixo
    'D': ([50, 57, 62, 66, 69], 38), 'A': ([52, 57, 61, 64, 69], 33), 'Bm': ([50, 54, 59, 62, 66], 35),
    'G': ([50, 55, 59, 62, 67], 31), 'Bm9': ([47, 54, 57, 61, 62], 35), 'Gmaj7': ([43, 50, 54, 59, 62], 31),
    'Dadd9': ([50, 57, 62, 64, 66, 69], 38),
}
CICLO = ['D', 'A', 'Bm', 'G']
TEMAS = {'D': [69, 66, 74, None], 'A': [76, 73, 69, None], 'Bm': [66, 74, 71, None], 'G': [67, 69, 71, 74]}


def plano():
    """Lista de compassos: (início, fim, acorde, papel)."""
    c = []
    c += [(0.0, 2.5, 'Bm9', 'intro'), (2.5, 5.0, 'Gmaj7', 'intro'), (5.0, 8.0, 'D', 'logo'),
          (8.0, 10.0, 'Dadd9', 'logo2'), (10.0, 11.0, 'G', 'logo2'), (11.0, 12.0, 'A', 'logo2')]
    secoes = [(12, 22, 'groove_tema')]
    for nome, t0 in RT.TITULOS.items():
        fim = [s[2] for s in RT.SECOES if s[0] == nome][0]
        secoes.append((t0, t0 + 2, 'titulo'))
        secoes.append((t0 + 2, fim, 'stems' if nome == 'stems' else 'groove'))
    secoes += [(104, 114, 'groove_leve'), (114, 124, 'groove_tema'), (124, 136, 'groove_max')]
    for t0, t1, papel in secoes:
        if papel == 'titulo':
            c += [(t0, t0 + 1, 'G', 'titulo'), (t0 + 1, t0 + 2, 'A', 'titulo')]
            continue
        k = 0
        t = t0
        while t < t1 - 1e-6:
            c.append((t, min(t + 2, t1), CICLO[k % 4], papel))
            t += 2
            k += 1
    c += [(136, 138, 'Bm', 'quebra'), (138, 140, 'G', 'quebra'), (140, 142, 'A', 'quebra'),
          (142, 150, 'Dadd9', 'final')]
    return sorted(c)


def compor():
    comp = plano()
    batidas = []
    for (t0, t1, ac, papel) in comp:
        notas, nb = ACORDES[ac]
        d = t1 - t0
        # ---------- pad
        if papel in ('intro',):
            for m in notas:
                somar('pad', t0, supersaw(m, d, brilho=1300 + 600 * (t0 / 5), a=1.2, r=1.4), 0.16)
        elif papel in ('logo', 'logo2', 'quebra', 'final'):
            brilho = {'logo': 1800, 'logo2': 2600, 'quebra': 1600, 'final': 3000}[papel]
            rel = 3.0 if papel == 'final' else 0.9
            for m in notas:
                somar('pad', t0, supersaw(m, d, brilho=brilho, a=0.04 if papel == 'final' else 0.25, r=rel), 0.18)
        elif papel == 'titulo':
            for m in notas:
                somar('pad', t0, supersaw(m, d, brilho=3600, a=0.01, r=0.6, s=0.55), 0.17)
        elif papel == 'stems':
            pass
        else:
            for m in notas:
                somar('pad', t0, supersaw(m, d, brilho=2300, a=0.08, r=0.5), 0.13)
        # ---------- grooves
        if papel.startswith('groove') or papel == 'stems':
            entra = {'bat': 0, 'baixo': 2, 'sint': 4, 'orq': 6, 'fx': 8} if papel == 'stems' else None
            rel_stems = t0 - 94 if papel == 'stems' else 99
            sem_bumbo = papel == 'groove_leve' and t0 < 108
            for b in range(int(round(d / T))):
                tb = t0 + b * T
                if not sem_bumbo:
                    batidas.append(tb)
                    somar('bumbo', tb, bumbo(1.0), 0.42)
                if b % 2 == 1:
                    somar('palma', tb, palma(1.0), 0.62, 0.05)
                somar('chimbal', tb + T / 2, chimbal(b % 4 == 3 or papel == 'groove_max', 0.9), 0.55, 0.25)
                somar('chimbal', tb + T / 4, chimbal(False, 0.35), 0.36, -0.2)
                somar('chimbal', tb + 3 * T / 4, chimbal(False, 0.45), 0.36, 0.3)
            if papel == 'groove_max':
                for b in range(int(round(d / T))):
                    for k, m in enumerate(notas[1:4]):
                        somar('metais', t0 + b * T + T / 2, metais(m + 12, T * 0.35, 3800), 0.05, (-0.4, 0, 0.4)[k])
            if papel != 'stems' or rel_stems >= entra['baixo']:
                for k in range(int(round(d / (T / 2)))):
                    tb = t0 + k * T / 2
                    m = nb + (12 if k % 4 == 3 else 0)
                    somar('baixo', tb, baixo(m, T / 2 * 0.85, 0.9 if k % 2 == 0 else 0.75), 0.36)
            if papel == 'stems' and rel_stems >= entra['sint']:
                for m in notas:
                    somar('pad', t0, supersaw(m, d, brilho=2300, a=0.08, r=0.5), 0.13)
            if papel != 'stems' or rel_stems >= entra['sint']:
                arp = [notas[0] + 12, notas[2] + 12, notas[3] + 12, notas[1] + 24, notas[3] + 12, notas[2] + 12,
                       notas[4] + 12, notas[2] + 12]
                for k in range(int(round(d / (T / 4)))):
                    m = arp[k % len(arp)]
                    somar('arp', t0 + k * T / 4, pluck(m, 0.11, 4800 if k % 4 == 0 else 3400), 0.12,
                          -0.35 if k % 2 else 0.35)
            if papel == 'stems' and rel_stems >= entra['orq']:
                for k, m in enumerate(notas[1:4]):
                    somar('metais', t0, metais(m + 12, d * 0.95), 0.06, (-0.4, 0, 0.4)[k])
            if papel == 'stems' and rel_stems >= entra['fx']:
                somar('fx', t0, brilho_fx(0.6, 86), 0.5)
            if papel == 'groove_tema':
                for k, m in enumerate(TEMAS[ac]):
                    if m is not None:
                        dur = T * (2 if k == 2 else 1)
                        somar('tema', t0 + k * T, sino(m, 1.6, 2.2, 2.0), 0.13)
                        somar('tema', t0 + k * T, pluck(m, 0.3, 6000, 1500, 0.35), 0.11)
        # ---------- logo: arpejo que cresce
        if papel == 'logo2':
            arp = [notas[0] + 12, notas[2] + 12, notas[3] + 12, notas[1] + 24]
            for k in range(int(round(d / (T / 4)))):
                somar('arp', t0 + k * T / 4, pluck(arp[k % 4], 0.11, 2000 + 2500 * (t0 - 8) / 4), 0.07,
                      -0.35 if k % 2 else 0.35)
            if ac == 'A':
                for k in range(8):
                    somar('caixa', t0 + k * T / 4, caixa(0.3 + 0.7 * k / 7), 0.32)
                for k in range(8):
                    somar('caixa', t0 + 0.5 + k * T / 8, caixa(0.5 + 0.5 * k / 7), 0.30)
        if papel == 'intro':
            for k in range(int(round(d / (T / 2)))):
                m = notas[(k * 2) % len(notas)] + 24
                somar('arp', t0 + k * T / 2, pluck(m, 0.2, 1600, 700, 0.3), 0.05, -0.5 if k % 2 else 0.5)
        if papel == 'quebra':
            for k, m in enumerate(notas):
                somar('tema', t0 + k * 0.06, sino(m + 12, 2.2, 1.5, 2.0), 0.07, -0.3 + 0.15 * k)
        # ---------- virada antes de cada vinheta-título
    for t0 in RT.TITULOS.values():
        for k in range(4):
            somar('caixa', t0 - T + k * T / 4, caixa(0.4 + 0.2 * k), 0.30)
    # ---------- assinatura (sino) no logotipo e no final
    for ta in (RT.LOGO_INICIO + 90 / 30, 142 + RT.FINAL_TEXTO[1] / 30):
        for k, m in enumerate([74, 78, 81, 86]):
            somar('tema', ta + k * T / 4 - 0.06, sino(m, 2.6, 2.5, 3.5), 0.16, -0.3 + 0.2 * k)
    # ---------- teclas digitadas e botões
    for (a, b) in ((25.0, 28.0), (66.9, 69.9)):
        t = a
        while t < b:
            somar('ui', t, clique_tecla(rng.uniform(0.5, 1.0)), 0.10, rng.uniform(-0.3, 0.3))
            t += rng.uniform(0.055, 0.12)
    for tb in (28.2, 70.15):
        somar('ui', tb, clique_tecla(1.0), 0.22)
        somar('ui', tb, sino(93, 0.4, 1.0, 2.0), 0.06)
    # ---------- efeitos sincronizados com a imagem
    for (t, tipo, v) in RT.eventos():
        if tipo == 'impacto':
            somar('impacto', t, impacto(v), 0.55)
            if v >= 0.7:
                somar('prato', t, prato(v * 0.9), 0.5)
        elif tipo == 'passagem':
            somar('passagem', t - 0.25, passagem(v), 0.45)
        elif tipo == 'subida':
            somar('subida', t, subida(v), 0.18)
            somar('prato', t + v - 1.2 if v >= 1.2 else t, reverso(min(1.2, v)), 0.30)
        elif tipo == 'brilho':
            somar('fx', t, brilho_fx(v), 0.6, 0.2)
    return comp, sorted(set(round(b, 4) for b in batidas))


# ------------------------------------------------------------------ mixagem
def reverb_ir(d=2.8, pre=0.02):
    n = int(d * SR)
    t = np.arange(n) / SR
    ir = np.zeros((2, n + int(pre * SR)))
    for c in range(2):
        nz = ruido(n) * np.exp(-t / (d / 6.5))
        nz = lp(nz, 6500) * 0.6 + lp(nz, 2200) * 0.4
        ir[c, int(pre * SR):] = nz
    return ir / np.sqrt((ir ** 2).sum() / 2)


def atraso(x, tempo=0.375, fb=0.38, n_ecos=5):
    y = np.zeros_like(x)
    d = int(tempo * SR)
    for k in range(1, n_ecos + 1):
        g = fb ** k
        canal = (k % 2)
        y[canal, d * k:] += x[1 - canal if k % 2 else canal, : x.shape[1] - d * k] * g
    return y


def envelope_lateral(batidas, profundidade=0.5, tau=0.13):
    g = np.ones(N, np.float32)
    t_rel = np.arange(int(0.45 * SR)) / SR
    curva = 1 - profundidade * np.exp(-t_rel / tau) * np.minimum(1, t_rel / 0.004 + 0.4)
    for b in batidas:
        i = int(b * SR)
        n = min(len(curva), N - i)
        g[i:i + n] = np.minimum(g[i:i + n], curva[:n])
    return g


def limitar(x, teto=0.89, liberacao=0.08, olhar=0.003):
    a = np.abs(x).max(0)
    nl = int(olhar * SR)
    from scipy.ndimage import maximum_filter1d
    pico = maximum_filter1d(a, size=2 * nl + 1)
    ganho = np.minimum(1.0, teto / np.maximum(pico, 1e-9))
    coef = np.exp(-1 / (liberacao * SR))
    suave = signal.lfilter([1 - coef], [1, -coef], ganho)
    suave = np.minimum(suave, ganho)
    suave = -maximum_filter1d(-suave, size=2 * nl + 1)
    return x * suave


def mixar(batidas):
    lat = envelope_lateral(batidas, 0.55)
    lat_suave = envelope_lateral(batidas, 0.3)
    niveis = {'bumbo': 0.8, 'palma': 0.9, 'chimbal': 0.8, 'caixa': 0.9, 'prato': 0.55, 'baixo': 0.95,
              'pad': 0.85, 'arp': 0.9, 'tema': 0.9, 'metais': 0.8, 'impacto': 1.0, 'passagem': 0.8,
              'subida': 0.8, 'fx': 0.8, 'ui': 0.8}
    envio = {'palma': 0.25, 'caixa': 0.2, 'pad': 0.35, 'arp': 0.35, 'tema': 0.45, 'metais': 0.3,
             'impacto': 0.5, 'passagem': 0.3, 'subida': 0.3, 'fx': 0.6, 'prato': 0.2, 'ui': 0.1}
    seco = np.zeros((2, N))
    rev = np.zeros((2, N))
    for nome, x in PISTAS.items():
        x = x.astype(np.float64) * niveis.get(nome, 1.0)
        if nome in ('baixo', 'pad'):
            x = x * (lat if nome == 'baixo' else lat_suave)
        if nome in ('arp', 'tema'):
            x = x + atraso(x) * 0.5
        if nome == 'baixo':
            x = hp(x, 30)
        if nome in ('pad', 'arp', 'metais', 'tema'):
            x = hp(x, 140)
        seco += x
        rev += x * envio.get(nome, 0.0)
    ir = reverb_ir()
    molhado = np.stack([signal.fftconvolve(rev[c], ir[c])[:N] for c in range(2)])
    mix = seco + molhado * 0.32
    mix = hp(mix, 25)
    # leve compressão de barramento + saturação suave
    mix = np.tanh(mix * 1.1) / 1.1
    return mix


def normalizar(mix, alvo=-14.0):
    import pyloudnorm as pyln
    med = pyln.Meter(SR)
    ini = int(0.5 * SR)
    lufs = med.integrated_loudness(mix[:, ini:int(DUR * SR)].T)
    mix = mix * 10 ** ((alvo - lufs) / 20)
    mix = limitar(mix, 10 ** (-1.2 / 20))
    lufs2 = med.integrated_loudness(mix[:, ini:int(DUR * SR)].T)
    return mix, lufs, lufs2


def main():
    saida = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(AQUI), 'build', 'trilha', 'trilha.wav')
    os.makedirs(os.path.dirname(saida), exist_ok=True)
    comp, batidas = compor()
    mix = mixar(batidas)
    # fim: o último acorde se apaga junto com a imagem
    n_fim = int(DUR * SR)
    f0 = int((DUR - 3.0) * SR)
    mix[:, f0:n_fim] *= np.linspace(1, 0, n_fim - f0) ** 1.5
    mix = mix[:, :n_fim]
    mix[:, :int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
    mix, l0, l1 = normalizar(mix)
    import soundfile as sf
    sf.write(saida, mix.T.astype(np.float32), SR, subtype='PCM_24')
    sf.write(saida.replace('.wav', '.flac'), mix.T.astype(np.float32), SR, subtype='PCM_24')
    pico = 20 * np.log10(np.abs(mix).max())
    print(f'ok {saida}  {mix.shape[1] / SR:.1f}s  loudness {l0:.1f} → {l1:.1f} LUFS  pico {pico:.1f} dBFS  '
          f'{len(comp)} compassos, {len(batidas)} tempos com bumbo')


if __name__ == '__main__':
    main()
