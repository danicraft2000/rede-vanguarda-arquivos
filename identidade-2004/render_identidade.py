#!/usr/bin/env python3
"""Recriacao da identidade visual da Rede Vanguarda (2004) em PNG 4K UHD (3840x2160).

Pecas:
  1. logo: cilindro prateado com o V de arco-iris + letreiro VANGUARDA, fundo preto
  2. a mesma logo com fundo transparente
  3. VAN / GUAR / DA cromado em 3D, fundo preto (como nas vinhetas dos programas)
  4. so o letreiro VANGUARDA prateado, fundo transparente

Fonte: ITC Avant Garde Gothic Std Bold, com os glifos especiais (area de uso privado):
  V -> U+E04F (V.alt02)   A -> U+E000 (A.alt01)

Uso:
  python3 render_identidade.py                 # todas as pecas, em png/
  python3 render_identidade.py --pecas 3       # so a peca 3
  python3 render_identidade.py --fonte /caminho/ITCAvantGardeStd-Bold.ttf
Requer: numpy, scipy, opencv-python-headless, fonttools, pillow.
"""
import argparse
import os
import sys
import time

import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from texto import Fonte, com_especiais, contornos_texto, bbox_contornos  # noqa: E402
from logo_v import CenaV  # noqa: E402
from letreiro import letreiro  # noqa: E402
from extrusao import Extrusao, rot  # noqa: E402

W, H = 3840, 2160
NOMES = {
    1: "rede_vanguarda_2004_logo_4k.png",
    2: "rede_vanguarda_2004_logo_4k_transparente.png",
    3: "rede_vanguarda_2004_van_guar_da_cromado_4k.png",
    4: "rede_vanguarda_2004_letreiro_4k_transparente.png",
}


def salvar(caminho, cor_pm, alfa=None):
    """Salva PNG 8 bits. cor_pm: cor pre-multiplicada (float 0-1). Com alfa: RGBA (cor des-multiplicada).
    Um pontilhado leve (+-0,5 nivel, semente fixa) evita faixas nos degrades em 8 bits."""
    rng = np.random.default_rng(2004)
    if alfa is None:
        img = cor_pm
        tem = img.max(-1, keepdims=True) > 0
    else:
        a = alfa[..., None]
        img = np.where(a > 1e-4, cor_pm / np.maximum(a, 1e-4), 0)
        tem = a > 1e-4
    ruido = (rng.random(img.shape[:2], dtype=np.float32)[..., None] - 0.5) * tem
    q = np.clip(np.round(np.clip(img, 0, 1) * 255 + ruido), 0, 255).astype(np.uint8)
    if alfa is None:
        Image.fromarray(q, "RGB").save(caminho, optimize=True)
    else:
        aq = np.clip(np.round(alfa * 255), 0, 255).astype(np.uint8)
        Image.fromarray(np.dstack([q, aq]), "RGBA").save(caminho, optimize=True)


def peca_logo(fonte, ss=3, log=print):
    """Logo V + letreiro. Proporcoes medidas no quadro da vinheta (em alturas de caixa-alta C)."""
    C = 226.0                              # caixa-alta do letreiro
    topo = 410.0                           # topo do cilindro (frente, no centro)
    cena = CenaV(W / 2, topo, 7.66 * C, 4.52 * C)
    x0, y0, x1, y1 = cena.bbox()
    acc = np.zeros((y1 - y0, x1 - x0, 3))
    acca = np.zeros((y1 - y0, x1 - x0))
    n = 0
    for i in range(ss):
        for j in range(ss):
            ys = np.arange(y0, y1) + (i + 0.5) / ss
            xs = np.arange(x0, x1) + (j + 0.5) / ss
            X, Y = np.meshgrid(xs, ys)
            c, a = cena.render(X, Y)
            acc += c * a[..., None]
            acca += a
            n += 1
            log(f"    cilindro: amostra {n}/{ss * ss}")
    cor = np.zeros((H, W, 3), np.float32)
    alfa = np.zeros((H, W), np.float32)
    cor[y0:y1, x0:x1] = acc / (ss * ss)
    alfa[y0:y1, x0:x1] = acca / (ss * ss)
    log("    letreiro VANGUARDA")
    lr, la, org, larg = letreiro(fonte, com_especiais("VANGUARDA"), C, ss=ss + 1)
    topo_cap = topo + 4.52 * C + 0.41 * C
    ox = int(round(W / 2 - larg / 2 - org[0]))
    oy = int(round(topo_cap - org[1]))
    h, w = la.shape
    a = la[..., None]
    cor[oy:oy + h, ox:ox + w] = cor[oy:oy + h, ox:ox + w] * (1 - a) + lr * a
    alfa[oy:oy + h, ox:ox + w] = alfa[oy:oy + h, ox:ox + w] * (1 - la) + la
    return cor, alfa


def peca_empilhado(fonte, ss=2, log=print):
    """VAN / GUAR / DA extrudado e cromado, em perspectiva (enquadramento da vinheta)."""
    cap = fonte.cap
    trk = -40

    def linha(txt):
        cs, _ = contornos_texto(fonte, com_especiais(txt), trk, seg_max=1.5)
        return cs

    def mover(cs, dx, dy):
        return [c + np.array([dx, dy]) for c in cs]

    L1, L2, L3 = linha("VAN"), linha("GUAR"), linha("DA")
    g0, _, g1, _ = bbox_contornos(L2)
    v0 = bbox_contornos(L1)[0]
    d1 = bbox_contornos(L3)[2]
    passo = 1.08 * cap
    L2 = mover(L2, -g0, -passo)
    L1 = mover(L1, -v0 + 0.25 * cap, 0)                 # VAN um pouco recuado para a direita
    L3 = mover(L3, (g1 - g0) - d1, -2 * passo)          # DA alinhado a direita com GUAR
    op = (1100 * ss / 2) / cap                          # resolucao do plano do objeto
    log("    campo de distancia e normais dos contornos")
    obj = Extrusao(L1 + L2 + L3, op, 0.30 * cap, 0.045 * cap)
    capop = cap * op
    Z0 = 8.0 * capop
    f = 0.25 * H * Z0 / capop
    T = np.array([0.0, -0.09 * capop, Z0])
    R = rot(pitch=25, yaw=32, roll=16)
    pm, a = obj.render(W, H, f, W / 2, H / 2, R, T, ss=ss,
                       progresso=lambda k, n: log(f"    fatias 3D: {k}/{n} ({100 * k // n}%)") if k % 40 == 1 or k == n else None)
    return pm, a


def peca_letreiro(fonte, ss=3, log=print):
    C = 400.0
    lr, la, org, larg = letreiro(fonte, com_especiais("VANGUARDA"), C, ss=ss)
    cor = np.zeros((H, W, 3), np.float32)
    alfa = np.zeros((H, W), np.float32)
    ox = int(round(W / 2 - larg / 2 - org[0]))
    oy = int(round(H / 2 - C / 2 - org[1]))
    h, w = la.shape
    cor[oy:oy + h, ox:ox + w] = lr * la[..., None]
    alfa[oy:oy + h, ox:ox + w] = la
    return cor, alfa


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fonte", default=os.path.join(AQUI, "fontes", "ITCAvantGardeStd-Bold.ttf"))
    ap.add_argument("--saida", default=os.path.join(AQUI, "png"))
    ap.add_argument("--pecas", default="1,2,3,4", help="lista, ex.: 1,3")
    args = ap.parse_args()
    if not os.path.exists(args.fonte):
        sys.exit(f"Fonte nao encontrada: {args.fonte}\nColoque ITCAvantGardeStd-Bold.ttf em fontes/ ou use --fonte.")
    os.makedirs(args.saida, exist_ok=True)
    pecas = sorted({int(p) for p in args.pecas.split(",")})
    fonte = Fonte(args.fonte)
    t0 = time.time()

    def log(msg):
        print(f"[{time.time() - t0:6.1f}s] {msg}", flush=True)

    feitas = 0
    if 1 in pecas or 2 in pecas:
        log("Peca 1/2: logo V arco-iris + VANGUARDA")
        cor, alfa = peca_logo(fonte, log=log)
        for p in (1, 2):
            if p in pecas:
                salvar(os.path.join(args.saida, NOMES[p]), cor, None if p == 1 else alfa)
                feitas += 1
                log(f"  salvo {NOMES[p]}  ({100 * feitas // len(pecas)}% pronto)")
    if 3 in pecas:
        log("Peca 3: VAN / GUAR / DA cromado")
        cor, alfa = peca_empilhado(fonte, log=log)
        salvar(os.path.join(args.saida, NOMES[3]), cor)
        feitas += 1
        log(f"  salvo {NOMES[3]}  ({100 * feitas // len(pecas)}% pronto)")
    if 4 in pecas:
        log("Peca 4: letreiro VANGUARDA transparente")
        cor, alfa = peca_letreiro(fonte, log=log)
        salvar(os.path.join(args.saida, NOMES[4]), cor, alfa)
        feitas += 1
        log(f"  salvo {NOMES[4]}  ({100 * feitas // len(pecas)}% pronto)")


if __name__ == "__main__":
    main()
