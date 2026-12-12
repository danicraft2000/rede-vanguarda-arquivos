"""Biblioteca de composição 2D do vídeo de apresentação (numpy + OpenCV + Pillow).

Convenções:
- quadro: float32 (H, W, 3), valores 0..1 (sRGB)
- sprite: float32 (h, w, 4) com alfa pré-multiplicado
"""
import functools
import math
import os

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1920, 1080, 30
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
BUILD = os.path.join(RAIZ, 'build')

FONTES = {
    'ag': os.path.join(RAIZ, 'assets', 'AvantGardeDemi.ttf'),
    'agb': os.path.join(RAIZ, 'assets', 'AvantGardeBold.ttf'),
    'inter': '/usr/share/fonts/opentype/inter/Inter-Regular.otf',
    'inter-m': '/usr/share/fonts/opentype/inter/Inter-Medium.otf',
    'inter-sb': '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf',
    'inter-b': '/usr/share/fonts/opentype/inter/Inter-Bold.otf',
    'mono': '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf',
    'mono-m': '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Medium.ttf',
    'mono-b': '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf',
}

# caracteres especiais da fonte: V (V.alt02) e A (A.alt01) do logotipo
V_ESP, A_ESP = '', ''


def vg(txt):
    return txt.replace('V', V_ESP).replace('A', A_ESP)


ARCO_IRIS = [(0.00, (1.00, 0.10, 0.18)), (0.17, (1.00, 0.48, 0.05)), (0.33, (1.00, 0.86, 0.05)),
             (0.50, (0.18, 0.86, 0.25)), (0.67, (0.10, 0.72, 1.00)), (0.83, (0.36, 0.40, 1.00)),
             (1.00, (0.78, 0.30, 1.00))]


def cor(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def mistura(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


# ------------------------------------------------------------------ easing
def c01(x):
    return 0.0 if x <= 0 else 1.0 if x >= 1 else x


def prog(t, t0, dur):
    if dur <= 0:
        return 1.0 if t >= t0 else 0.0
    return c01((t - t0) / dur)


def eo3(x):
    return 1 - (1 - x) ** 3


def ei3(x):
    return x ** 3


def eio(x):
    return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def eoexpo(x):
    return 1.0 if x >= 1 else 1 - 2 ** (-10 * x)


def eoback(x, s=1.70158):
    x -= 1
    return x * x * ((s + 1) * x + s) + 1


def entra_sai(t, t0, t1, d_in=0.4, d_out=0.35):
    """Opacidade de um elemento visível de t0 a t1, com fade de entrada e saída."""
    return eo3(prog(t, t0, d_in)) * (1 - prog(t, t1 - d_out, d_out))


# ------------------------------------------------------------------ quadro e sprites
def novo_quadro(c=(0, 0, 0)):
    q = np.empty((H, W, 3), np.float32)
    q[:] = c
    return q


def sprite(rgb, alfa):
    """rgb (h,w,3) ou tupla; alfa (h,w) 0..1 → sprite pré-multiplicado."""
    a = alfa.astype(np.float32)[..., None]
    if isinstance(rgb, np.ndarray):
        col = rgb.astype(np.float32) * a
    else:
        col = np.empty(a.shape[:2] + (3,), np.float32)
        col[:] = rgb
        col *= a
    return np.concatenate([col, a], axis=2)


def opaco(rgb):
    a = np.ones(rgb.shape[:2] + (1,), np.float32)
    return np.concatenate([rgb.astype(np.float32), a], axis=2)


def colar(dst, spr, x, y, op=1.0, modo='over'):
    """Cola o sprite com canto superior esquerdo em (x, y) inteiros."""
    if op <= 0.002:
        return
    h, w = spr.shape[:2]
    x, y = int(x), int(y)
    x0, y0 = max(x, 0), max(y, 0)
    x1, y1 = min(x + w, dst.shape[1]), min(y + h, dst.shape[0])
    if x1 <= x0 or y1 <= y0:
        return
    s = spr[y0 - y:y1 - y, x0 - x:x1 - x]
    d = dst[y0:y1, x0:x1]
    if modo == 'add':
        d += s[..., :3] * op
    elif modo == 'screen':
        c = s[..., :3] * op
        d[:] = 1 - (1 - d) * (1 - c)
    else:
        a = s[..., 3:4] * op
        d *= (1 - a)
        d += s[..., :3] * op


def pôr(dst, spr, x, y, op=1.0, escala=1.0, rot=0.0, ancora=(0.0, 0.0), modo='over'):
    """Cola com posição subpixel, escala e rotação (graus) em torno da âncora (fração do tamanho)."""
    if op <= 0.002 or escala <= 0.002:
        return
    h, w = spr.shape[:2]
    if escala < 0.75:
        spr = cv2.resize(spr, (max(1, round(w * escala)), max(1, round(h * escala))), interpolation=cv2.INTER_AREA)
        h, w = spr.shape[:2]
        escala = 1.0
    ax, ay = ancora[0] * w, ancora[1] * h
    if abs(escala - 1) < 1e-4 and abs(rot) < 1e-3:
        fx, fy = x - ax, y - ay
        ix, iy = math.floor(fx), math.floor(fy)
        sx, sy = fx - ix, fy - iy
        if (sx < 0.03 or sx > 0.97) and (sy < 0.03 or sy > 0.97):
            colar(dst, spr, round(fx), round(fy), op, modo)
            return
        M = np.float32([[1, 0, sx], [0, 1, sy]])
        out = cv2.warpAffine(spr, M, (w + 1, h + 1), flags=cv2.INTER_LINEAR,
                             borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        colar(dst, out, ix, iy, op, modo)
        return
    c = math.cos(math.radians(rot)) * escala
    s = math.sin(math.radians(rot)) * escala
    R = np.array([[c, -s], [s, c]], np.float32)
    cantos = (np.array([[0, 0], [w, 0], [0, h], [w, h]], np.float32) - [ax, ay]) @ R.T + [x, y]
    bx0, by0 = np.floor(cantos.min(0)).astype(int)
    bx1, by1 = np.ceil(cantos.max(0)).astype(int)
    bx0, by0 = max(bx0, 0), max(by0, 0)
    bx1, by1 = min(bx1, dst.shape[1]), min(by1, dst.shape[0])
    if bx1 <= bx0 or by1 <= by0:
        return
    M = np.zeros((2, 3), np.float32)
    M[:, :2] = R
    M[:, 2] = np.array([x, y], np.float32) - R @ np.array([ax, ay], np.float32) - [bx0, by0]
    out = cv2.warpAffine(spr, M, (bx1 - bx0, by1 - by0), flags=cv2.INTER_LINEAR,
                         borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    colar(dst, out, bx0, by0, op, modo)


def escurecer(q, k):
    q *= k


def desfocar(img, sigma):
    """Desfoque gaussiano rápido (reduz, desfoca, amplia)."""
    if sigma < 0.5:
        return img
    f = max(1, int(sigma / 3))
    h, w = img.shape[:2]
    if f > 1:
        p = cv2.resize(img, (max(1, w // f), max(1, h // f)), interpolation=cv2.INTER_AREA)
        p = cv2.GaussianBlur(p, (0, 0), sigma / f)
        return cv2.resize(p, (w, h), interpolation=cv2.INTER_LINEAR)
    return cv2.GaussianBlur(img, (0, 0), sigma)


@functools.lru_cache(maxsize=4)
def vinheta(forca=0.55):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.sqrt(((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H / 2) / (H * 0.70)) ** 2)
    return (1 - forca * np.clip(d - 0.35, 0, 1) ** 1.6)[..., None].astype(np.float32)


@functools.lru_cache(maxsize=16)
def brilho_radial(w, h, c, forca=1.0):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    a = np.clip(1 - d, 0, 1) ** 2 * forca
    return sprite(c, a)


# ------------------------------------------------------------------ imagens
@functools.lru_cache(maxsize=96)
def imagem(caminho, tam=None, interp='area'):
    """Carrega imagem (cache) → float32 RGB 0..1, opcionalmente redimensionada para tam=(w, h)."""
    b = cv2.imread(caminho, cv2.IMREAD_COLOR)
    if b is None:
        raise FileNotFoundError(caminho)
    rgb = cv2.cvtColor(b, cv2.COLOR_BGR2RGB).astype(np.float32) / 255
    if tam is not None and (rgb.shape[1], rgb.shape[0]) != tuple(tam):
        modo = cv2.INTER_AREA if (tam[0] < rgb.shape[1]) else (cv2.INTER_CUBIC if interp == 'cubic' else cv2.INTER_LANCZOS4)
        rgb = np.clip(cv2.resize(rgb, tuple(tam), interpolation=modo), 0, 1)
    rgb.setflags(write=False)
    return rgb


def ler(caminho, tam=None):
    """Leitura sem cache (quadros de sequência)."""
    b = cv2.imread(caminho, cv2.IMREAD_COLOR)
    if b is None:
        return None
    rgb = cv2.cvtColor(b, cv2.COLOR_BGR2RGB).astype(np.float32) / 255
    if tam is not None and (rgb.shape[1], rgb.shape[0]) != tuple(tam):
        modo = cv2.INTER_AREA if tam[0] < rgb.shape[1] else cv2.INTER_CUBIC
        rgb = np.clip(cv2.resize(rgb, tuple(tam), interpolation=modo), 0, 1)
    return rgb


class Seq:
    """Sequência de quadros PNG (render 3D ou clipe extraído).

    Quadros que ainda não existem caem no quadro pronto mais próximo ou, na falta dele,
    no quadro de teste mais próximo (prévia enquanto o Blender renderiza)."""

    def __init__(self, pasta, n, tam=None, padrao='f_{:04d}.png', teste=None):
        self.pasta, self.n, self.tam, self.padrao, self.teste = pasta, n, tam, padrao, teste
        self._cache = {}

    def _arquivo(self, i):
        p = os.path.join(self.pasta, self.padrao.format(i))
        return p if os.path.exists(p) and os.path.getsize(p) > 1000 else None

    def quadro(self, i):
        i = int(min(max(round(i), 0), self.n - 1))
        if i in self._cache:
            return self._cache[i]
        img = None
        p = self._arquivo(i)
        if p:
            img = ler(p, self.tam)
        if img is None:
            img = self._substituto(i)
        if len(self._cache) > 6:
            self._cache.pop(next(iter(self._cache)))
        self._cache[i] = img
        return img

    def _substituto(self, i):
        for d in range(1, self.n):
            for j in (i - d, i + d):
                if 0 <= j < self.n:
                    p = self._arquivo(j)
                    if p:
                        img = ler(p, self.tam)
                        if img is not None:
                            return img
        if self.teste:
            pasta, nome = self.teste
            cands = sorted(f for f in os.listdir(pasta) if f.startswith(nome + '_') and f.endswith('.png'))
            if cands:
                melhor = min(cands, key=lambda f: abs(int(f[len(nome) + 1:-4]) - i))
                return ler(os.path.join(pasta, melhor), self.tam)
        return np.zeros(((self.tam or (W, H))[1], (self.tam or (W, H))[0], 3), np.float32)

    def faltando(self):
        return sum(1 for i in range(self.n) if not self._arquivo(i))


# ------------------------------------------------------------------ formas
def _mascara_ret(w, h, r, ss=3):
    img = Image.new('L', (w * ss, h * ss), 0)
    ImageDraw.Draw(img).rounded_rectangle([0, 0, w * ss - 1, h * ss - 1], radius=r * ss, fill=255)
    return np.asarray(img.resize((w, h), Image.LANCZOS), np.float32) / 255


@functools.lru_cache(maxsize=512)
def mascara_ret(w, h, r):
    m = _mascara_ret(int(w), int(h), int(r))
    m.setflags(write=False)
    return m


@functools.lru_cache(maxsize=512)
def ret(w, h, r=0, preench=None, borda=None, esp=1):
    """Retângulo arredondado. preench/borda = (r, g, b, a)."""
    w, h = int(w), int(h)
    m = mascara_ret(w, h, r)
    out = np.zeros((h, w, 4), np.float32)
    if preench:
        a = m * preench[3]
        out[..., :3] = np.array(preench[:3], np.float32) * a[..., None]
        out[..., 3] = a
    if borda:
        dentro = np.zeros_like(m)
        e = int(esp)
        if w > 2 * e and h > 2 * e:
            dentro[e:h - e, e:w - e] = mascara_ret(w - 2 * e, h - 2 * e, max(0, r - e))
        b = np.clip(m - dentro, 0, 1) * borda[3]
        out *= (1 - b[..., None])
        out[..., :3] += np.array(borda[:3], np.float32) * b[..., None]
        out[..., 3] += b
    out.setflags(write=False)
    return out


@functools.lru_cache(maxsize=128)
def sombra(w, h, r, sigma=24, op=0.55):
    pad = int(sigma * 2.5)
    m = np.zeros((h + 2 * pad, w + 2 * pad), np.float32)
    m[pad:pad + h, pad:pad + w] = mascara_ret(w, h, r)
    m = cv2.GaussianBlur(m, (0, 0), sigma) * op
    s = sprite((0, 0, 0), m)
    s.setflags(write=False)
    return s, pad


def painel(q, x, y, w, h, op=1.0, r=18, preench=(0.075, 0.09, 0.125, 0.86), borda=(1, 1, 1, 0.09), sombra_op=0.5):
    if op <= 0.002:
        return
    s, pad = sombra(int(w), int(h), r, 26, sombra_op)
    colar(q, s, x - pad, y - pad + 14, op)
    colar(q, ret(int(w), int(h), r, preench, borda), x, y, op)


def arredondar(rgb, r):
    """Imagem RGB → sprite com cantos arredondados."""
    h, w = rgb.shape[:2]
    return sprite(rgb, mascara_ret(w, h, r))


def linha(q, p0, p1, c, esp=2.0, op=1.0):
    x0, y0 = p0
    x1, y1 = p1
    pad = int(esp * 2 + 3)
    bx, by = int(min(x0, x1)) - pad, int(min(y0, y1)) - pad
    w, h = int(abs(x1 - x0)) + 2 * pad, int(abs(y1 - y0)) + 2 * pad
    m = np.zeros((h, w), np.uint8)
    sh = 4
    f = 1 << sh
    cv2.line(m, (int((x0 - bx) * f), int((y0 - by) * f)), (int((x1 - bx) * f), int((y1 - by) * f)),
             255, max(1, int(round(esp))), cv2.LINE_AA, sh)
    colar(q, sprite(c, m.astype(np.float32) / 255), bx, by, op)


def circulo(q, cx, cy, r, c, op=1.0, borda=0):
    pad = 3
    w = int(2 * r) + 2 * pad
    ss = 4
    img = Image.new('L', (w * ss, w * ss), 0)
    d = ImageDraw.Draw(img)
    if borda:
        d.ellipse([pad * ss, pad * ss, (w - pad) * ss, (w - pad) * ss], outline=255, width=int(borda * ss))
    else:
        d.ellipse([pad * ss, pad * ss, (w - pad) * ss, (w - pad) * ss], fill=255)
    m = np.asarray(img.resize((w, w), Image.LANCZOS), np.float32) / 255
    colar(q, sprite(c, m), int(cx - w / 2), int(cy - w / 2), op)


def gradiente_h(w, h, paradas=ARCO_IRIS, x0=0, x1=None):
    x1 = w if x1 is None else x1
    xs = np.clip((np.arange(w, dtype=np.float32) - x0) / max(1, (x1 - x0)), 0, 1)
    pos = [p for p, _ in paradas]
    cols = np.array([c for _, c in paradas], np.float32)
    linha_c = np.stack([np.interp(xs, pos, cols[:, k]) for k in range(3)], axis=1)
    return np.broadcast_to(linha_c[None], (h, w, 3)).astype(np.float32)


# ------------------------------------------------------------------ texto
@functools.lru_cache(maxsize=64)
def fonte(nome, tam):
    return ImageFont.truetype(FONTES[nome], int(tam), layout_engine=ImageFont.Layout.RAQM)


def largura(txt, nome='inter', tam=32, track=0):
    f = fonte(nome, tam)
    if not track:
        return f.getlength(txt)
    return sum(f.getlength(ch) for ch in txt) + track * max(0, len(txt) - 1)


@functools.lru_cache(maxsize=4096)
def _mascara_texto(txt, nome, tam, track):
    f = fonte(nome, tam)
    asc, desc = f.getmetrics()
    pad = int(tam * 0.35) + 4
    lw = int(math.ceil(largura(txt, nome, tam, track))) + 2
    img = Image.new('L', (lw + 2 * pad, asc + desc + 2 * pad), 0)
    d = ImageDraw.Draw(img)
    if not track:
        d.text((pad, pad), txt, font=f, fill=255)
    else:
        x = pad
        for ch in txt:
            d.text((x, pad), ch, font=f, fill=255)
            x += f.getlength(ch) + track
    m = np.asarray(img, np.float32) / 255
    m.setflags(write=False)
    return m, pad, asc + desc


@functools.lru_cache(maxsize=4096)
def texto_spr(txt, nome='inter', tam=32, c=(1, 1, 1), track=0, arco=False):
    """Sprite do texto e (pad, altura da linha, largura)."""
    m, pad, lh = _mascara_texto(txt, nome, int(tam), track)
    rgb = gradiente_h(m.shape[1], m.shape[0], ARCO_IRIS, pad, m.shape[1] - pad) if arco else c
    s = sprite(rgb, m)
    s.setflags(write=False)
    return s, pad, lh, largura(txt, nome, tam, track)


@functools.lru_cache(maxsize=512)
def brilho_texto(txt, nome, tam, c, track=0, sigma=10.0, forca=1.0, arco=False):
    s, pad, lh, lw = texto_spr(txt, nome, tam, c, track, arco)
    extra = int(sigma * 2.5)
    a = np.pad(s[..., 3], extra)
    a = cv2.GaussianBlur(a, (0, 0), sigma) * forca
    if arco:
        rgb = gradiente_h(a.shape[1], a.shape[0], ARCO_IRIS, pad + extra, a.shape[1] - pad - extra)
    else:
        rgb = c
    g = sprite(rgb, a)
    g.setflags(write=False)
    return g, pad + extra


def escrever(q, txt, x, y, nome='inter', tam=32, c=(1, 1, 1), op=1.0, alinhar='esq', track=0,
             arco=False, brilho=0.0, brilho_c=None, sigma=10.0, escala=1.0, dx=0.0, dy=0.0):
    """Escreve uma linha com o topo da caixa da linha em y. Retorna a largura."""
    if not txt:
        return 0
    s, pad, lh, lw = texto_spr(txt, nome, int(tam), tuple(c), track, arco)
    ox = {'esq': 0, 'centro': lw / 2, 'dir': lw}[alinhar]
    if brilho > 0:
        g, gp = brilho_texto(txt, nome, int(tam), tuple(brilho_c or c), track, sigma, 1.0, arco)
        if escala == 1.0:
            pôr(q, g, x - ox - gp + dx, y - gp + dy, op * brilho, modo='add')
        else:
            pôr(q, g, x + dx, y + lh / 2 + dy, op * brilho, escala, 0, ((ox + gp) / g.shape[1], (lh / 2 + gp) / g.shape[0]), 'add')
    if escala == 1.0:
        pôr(q, s, x - ox - pad + dx, y - pad + dy, op)
    else:
        pôr(q, s, x + dx, y + lh / 2 + dy, op, escala, 0, ((ox + pad) / s.shape[1], (lh / 2 + pad) / s.shape[0]))
    return lw


def quebrar(txt, nome, tam, larg_max, track=0):
    linhas, atual = [], ''
    for p in txt.split(' '):
        tent = (atual + ' ' + p).strip()
        if largura(tent, nome, tam, track) <= larg_max or not atual:
            atual = tent
        else:
            linhas.append(atual)
            atual = p
    if atual:
        linhas.append(atual)
    return linhas


def altura_linha(nome, tam):
    asc, desc = fonte(nome, tam).getmetrics()
    return asc + desc
