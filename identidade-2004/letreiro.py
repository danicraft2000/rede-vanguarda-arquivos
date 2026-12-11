"""Letreiro VANGUARDA prateado (frente chapada com chanfro), a partir dos contornos da fonte."""
import numpy as np
import cv2
from scipy import ndimage
from texto import contornos_texto, bbox_contornos, rasterizar
from extrusao import _segmentos, _dist_segmentos

# gradiente horizontal medido no letreiro da vinheta (esq -> dir), levemente clareado
GRAD_LETREIRO = [
    (0.00, (124, 130, 150)),
    (0.16, (112, 117, 138)),
    (0.30, (108, 113, 134)),
    (0.42, (140, 146, 166)),
    (0.54, (192, 196, 206)),
    (0.64, (184, 189, 202)),
    (0.76, (142, 151, 178)),
    (0.88, (128, 139, 170)),
    (1.00, (126, 137, 168)),
]


def _rampa(t, paradas):
    ts = np.array([p[0] for p in paradas])
    cs = np.array([p[1] for p in paradas], np.float64) / 255
    return np.stack([np.interp(np.clip(t, 0, 1), ts, cs[:, k]) for k in range(3)], -1)


def letreiro(fonte, texto, cap_px, ss=3, tracking=-40.0, chanfro=0.075, luz=(0.80, -0.18, 0.57),
             gradiente=GRAD_LETREIRO, ganho=1.0):
    """Retorna (rgb, alfa) na resolucao final e a origem (x da tinta esquerda, y do topo da caixa-alta)
    dentro da imagem devolvida."""
    esc = cap_px * ss / fonte.cap
    # curvas achatadas em cordas de ~1 px (supersamplado): o chanfro nao mostra facetas
    cs, _ = contornos_texto(fonte, texto, tracking, seg_max=max(0.5, 1.2 / esc))
    X0, Y0, X1, Y1 = bbox_contornos(cs)
    pad = int(np.ceil(0.25 * cap_px)) * ss
    W = int(np.ceil((X1 - X0) * esc)) + 2 * pad
    H = int(np.ceil((Y1 - Y0) * esc)) + 2 * pad
    W += (-W) % ss
    H += (-H) % ss
    desloc = (pad - X0 * esc, pad + Y1 * esc)
    m = rasterizar(cs, esc, desloc, (H, W))

    dentro = m >= 0.5
    d = ndimage.distance_transform_edt(dentro).astype(np.float32)
    wb = chanfro * cap_px * ss
    # na faixa do chanfro, distancia exata ate os contornos (o EDT da mascara em degraus deixa estrias)
    yy, xx = np.nonzero(dentro & (d < wb + 3))
    segs = _segmentos(cs, esc, desloc, m)
    d[yy, xx] = _dist_segmentos(xx.astype(np.float64), yy.astype(np.float64), *segs)[0]
    t = np.clip(d / wb, 0, 1)
    h = t * wb                      # chanfro reto (45 graus)
    h = cv2.GaussianBlur(h, (0, 0), 0.6 * ss)
    gy, gx = np.gradient(h)
    n = np.stack([-gx, -gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    L = np.array(luz, np.float32)
    L /= np.linalg.norm(L)
    ndl = (n * L).sum(-1)
    face = L[2]
    # cor de base: gradiente horizontal pela largura da tinta
    xs = (np.arange(W) - (X0 * esc + desloc[0])) / ((X1 - X0) * esc)
    ys = (np.arange(H) - (desloc[1] - fonte.cap * esc)) / (fonte.cap * esc)  # 0 topo cap, 1 base
    base = _rampa(xs, gradiente)[None, :, :] * np.ones((H, 1, 1))
    base *= (1.06 - 0.10 * np.clip(ys, 0, 1))[:, None, None]
    sombra = 1 + 0.85 * (ndl - face)
    # especular estreito no chanfro voltado para a luz
    hv = L + np.array([0, 0, 1.0])
    hv /= np.linalg.norm(hv)
    spec = np.clip((n * hv).sum(-1), 0, 1) ** 40 * (t < 0.999)
    rgb = base * sombra[..., None] * ganho + 0.18 * spec[..., None]
    rgb = np.clip(rgb, 0, 1)
    # reduz para a resolucao final
    Wf, Hf = W // ss, H // ss
    a_f = cv2.resize(m, (Wf, Hf), interpolation=cv2.INTER_AREA)
    pm = cv2.resize((rgb * m[..., None]).astype(np.float32), (Wf, Hf), interpolation=cv2.INTER_AREA)
    rgb_f = np.where(a_f[..., None] > 1e-4, pm / np.maximum(a_f[..., None], 1e-4), 0)
    origem = ((X0 * esc + desloc[0]) / ss, (desloc[1] - fonte.cap * esc) / ss)
    return rgb_f, a_f, origem, (X1 - X0) * esc / ss
