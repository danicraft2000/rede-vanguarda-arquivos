"""Cena 3D com varios objetos extrudados: z-buffer em superamostragem, material por letra e camadas
por grupo (para aplicar efeitos 2D como brilho e neon so em parte da cena).

Mundo em unidades da fonte (x para a direita, y para baixo, z para dentro da tela). Cada objeto
tem pose propria (R, T): ponto do objeto (relativo ao centro dele) -> camera = R @ p + T."""
import numpy as np
import cv2
from extrusao import Extrusao, ambiente_estudio, rot, smoothstep  # noqa: F401


def camera_parametros(p, H, cap):
    """(pitch, yaw, roll, dist, alt, tx, ty) -> R, T, f.
    dist: distancia da camera em alturas de caixa-alta; alt: altura da caixa-alta na tela (fracao de H)
    a essa distancia; tx, ty: deslocamento do centro do objeto, em caixas-altas."""
    pitch, yaw, roll, dist, alt, tx, ty = p
    R = rot(pitch=pitch, yaw=yaw, roll=roll)
    Z0 = dist * cap
    f = alt * H * Z0 / cap
    T = np.array([tx * cap, ty * cap, Z0], float)
    return R, T, f


def pose_relativa(R, T, R_local=np.eye(3), t_local=(0, 0, 0)):
    """Compoe uma pose local (no referencial de outro objeto) com a pose desse objeto."""
    return R @ R_local, R @ np.asarray(t_local, float) + T


def projetar(R, T, f, cx, cy, pts):
    """pts (N,3) no referencial do objeto (unidades da fonte, y para baixo) -> px na tela."""
    P = pts @ R.T + T
    return np.stack([f * P[:, 0] / P[:, 2] + cx, f * P[:, 1] / P[:, 2] + cy], 1)


def pontos_objeto(obj, xy_fonte, w=0.0):
    """Pontos em unidades da fonte (y para cima) do desenho do objeto -> referencial do objeto (y para baixo)."""
    xc, yc = obj.centro_fonte()
    xy = np.asarray(xy_fonte, float)
    return np.stack([xy[:, 0] - xc, -(xy[:, 1] - yc), np.full(len(xy), w)], 1)


class Cena:
    def __init__(self, W, H, f, ss=2, cx=None, cy=None):
        self.W, self.H, self.f, self.ss = W, H, f, ss
        self.cx = W / 2 if cx is None else cx
        self.cy = H / 2 if cy is None else cy
        self.objetos = []

    def adicionar(self, obj, R, T, material, grupo="bloco", opacidade=1.0, n_chanfro=40, passo_lado=None):
        """material: funcao ctx -> rgb (N,3), ou dict {id do grupo de contornos: funcao}."""
        self.objetos.append(dict(obj=obj, R=np.asarray(R, float), T=np.asarray(T, float), material=material,
                                 grupo=grupo, opacidade=opacidade, n_chanfro=n_chanfro, passo_lado=passo_lado))

    def _sombrear(self, o, tr):
        obj = o["obj"]
        x, y = obj.fonte_uv(tr["u"], tr["v"])
        ctx = dict(n=tr["n"], d=tr["d"], r=tr["r"], z=tr["z"], x=x, y=y, w=tr["w"] / obj.e, b=obj.b / obj.e,
                   prof=obj.prof / obj.e, lado=tr["w"] > obj.b, id=tr.get("id"))
        mat = o["material"]
        if callable(mat):
            return mat(ctx)
        cor = np.zeros((len(x), 3), np.float32)
        ids = ctx["id"]
        for k, fn in mat.items():
            sel = ids == k
            if sel.any():
                sub = {c: (v[sel] if isinstance(v, np.ndarray) and len(v) == len(x) else v) for c, v in ctx.items()}
                cor[sel] = fn(sub)
        return cor

    def render(self, progresso=None):
        """Retorna dict grupo -> (cor pre-multiplicada, alfa) na resolucao final, so com as partes visiveis.
        Objetos com opacidade < 1 ficam no grupo deles, compostos por cima do que estiver atras."""
        W, H, ss = self.W, self.H, self.ss
        Wss, Hss = W * ss, H * ss
        zbuf = np.full((Hss, Wss), np.inf, np.float32)
        cor = np.zeros((Hss, Wss, 3), np.float32)
        gid = np.full((Hss, Wss), -1, np.int16)
        grupos = []
        opacos = [o for o in self.objetos if o["opacidade"] >= 1]
        transl = [o for o in self.objetos if o["opacidade"] < 1]
        tr_cache = []
        for i, o in enumerate(opacos + transl):
            obj = o["obj"]
            tr = obj.tracar(W, H, self.f, self.cx, self.cy, o["R"], o["T"], ss=ss, n_chanfro=o["n_chanfro"],
                            passo_lado=o["passo_lado"], escala=1.0 / obj.e)
            c = self._sombrear(o, tr).astype(np.float32)
            tr_cache.append((o, tr, c))
            if progresso:
                progresso(i + 1, len(self.objetos))
        for o, tr, c in tr_cache:
            if o["opacidade"] < 1:
                continue
            if o["grupo"] not in grupos:
                grupos.append(o["grupo"])
            g = grupos.index(o["grupo"])
            x0, y0, x1, y1 = tr["caixa"]
            yy, xx = np.nonzero(tr["ok"])
            yy += y0
            xx += x0
            z = tr["z"].astype(np.float32)
            perto = z < zbuf[yy, xx]
            yy, xx, z, c = yy[perto], xx[perto], z[perto], c[perto]
            zbuf[yy, xx] = z
            cor[yy, xx] = c
            gid[yy, xx] = g
        out = {}
        for g, nome in enumerate(grupos):
            m = (gid == g).astype(np.float32)
            pm = cv2.resize(cor * m[..., None], (W, H), interpolation=cv2.INTER_AREA)
            a = cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA)
            out[nome] = (pm, a)
        # translucidos: do mais longe para o mais perto, so onde estao na frente do que e opaco
        tr_t = sorted([t for t in tr_cache if t[0]["opacidade"] < 1], key=lambda t: -float(np.median(t[1]["z"])))
        for o, tr, c in tr_t:
            x0, y0, x1, y1 = tr["caixa"]
            yy, xx = np.nonzero(tr["ok"])
            yy += y0
            xx += x0
            frente = tr["z"] < zbuf[yy, xx]
            pm = np.zeros((Hss, Wss, 3), np.float32)
            al = np.zeros((Hss, Wss), np.float32)
            al[yy[frente], xx[frente]] = o["opacidade"]
            pm[yy[frente], xx[frente]] = c[frente] * o["opacidade"]
            pmf = cv2.resize(pm, (W, H), interpolation=cv2.INTER_AREA)
            af = cv2.resize(al, (W, H), interpolation=cv2.INTER_AREA)
            if o["grupo"] in out:      # varios translucidos no mesmo grupo: compoe por cima
                pm0, a0 = out[o["grupo"]]
                pmf = pmf + pm0 * (1 - af[..., None])
                af = af + a0 * (1 - af)
            out[o["grupo"]] = (pmf, af)
        self.zbuf = zbuf
        return out


# ---------------- materiais (ctx -> rgb) ----------------

def cromo(tinta=(0.86, 0.92, 0.95), ambiente=ambiente_estudio, escurece_lado=0.30, ganho=1.0):
    """O mesmo cromado do VAN/GUAR/DA da identidade."""
    tinta = np.array(tinta, np.float32)

    def f(ctx):
        c = ambiente(ctx["r"]) * tinta[None] * ganho
        t = np.clip((ctx["w"] - ctx["b"]) / max(ctx["prof"] - ctx["b"], 1e-6), 0, 1) * ctx["lado"]
        return c * (1 - escurece_lado * t)[:, None]
    return f


def _base(cor, ctx):
    if callable(cor):
        return np.asarray(cor(ctx), np.float32)
    return np.broadcast_to(np.array(cor, np.float32), (len(ctx["x"]), 3))


LUZ_PADRAO = (-0.45, -0.65, -0.62)   # de cima, da esquerda e da frente (camera: y para baixo, z para dentro)


def plastico(cor, cor_lado=None, luz=LUZ_PADRAO, amb=0.38, dif=0.75, reflexo=0.35, ambiente=ambiente_estudio,
             escurece_lado=0.35, esp=0.0, exp_esp=30):
    """Cor chapada com luz difusa e um reflexo do ambiente por cima (laca/plastico brilhante)."""
    L = np.array(luz, float)
    L /= np.linalg.norm(L)

    def f(ctx):
        base = _base(cor, ctx)
        if cor_lado is not None:
            base = np.where(ctx["lado"][:, None], _base(cor_lado, ctx), base)
        nl = np.clip(ctx["n"] @ L, 0, 1)
        c = base * (amb + dif * nl)[:, None]
        if reflexo:
            env = ambiente(ctx["r"]).mean(-1, keepdims=True)
            c = c + reflexo * env * (0.6 + 0.4 * base)
        if esp:
            h = L - ctx["d"]
            h /= np.linalg.norm(h, axis=1, keepdims=True)
            c = c + esp * np.clip((ctx["n"] * h).sum(1), 0, 1)[:, None] ** exp_esp
        t = np.clip((ctx["w"] - ctx["b"]) / max(ctx["prof"] - ctx["b"], 1e-6), 0, 1) * ctx["lado"]
        return c * (1 - escurece_lado * t)[:, None]
    return f


def metal(cor, ambiente=ambiente_estudio, minimo=0.25, ganho=1.25, escurece_lado=0.30, cor_lado=None):
    """Metal colorido (ouro, cobre, azul anodizado): o reflexo do ambiente tingido pela cor."""
    def f(ctx):
        base = _base(cor, ctx)
        if cor_lado is not None:
            base = np.where(ctx["lado"][:, None], _base(cor_lado, ctx), base)
        env = ambiente(ctx["r"]).mean(-1, keepdims=True)
        c = base * (minimo + ganho * env)
        t = np.clip((ctx["w"] - ctx["b"]) / max(ctx["prof"] - ctx["b"], 1e-6), 0, 1) * ctx["lado"]
        return c * (1 - escurece_lado * t)[:, None]
    return f


def gradiente(paradas, eixo=(1.0, 0.0), x0=0.0, comprimento=1.0):
    """Cor que varia ao longo de um eixo do desenho (unidades da fonte, y para cima)."""
    ts = np.array([p[0] for p in paradas], float)
    cs = np.array([p[1] for p in paradas], float)
    ex = np.array(eixo, float)
    ex /= np.linalg.norm(ex)

    def f(ctx):
        t = ((ctx["x"] * ex[0] + ctx["y"] * ex[1]) - x0) / comprimento
        t = np.clip(t, 0, 1)
        return np.stack([np.interp(t, ts, cs[:, k]) for k in range(3)], 1)
    return f


# ---------------- composicao 2D ----------------

def sobre(fundo, pm, a):
    """'over' de uma camada pre-multiplicada sobre um fundo RGB (ou outra camada pre-multiplicada)."""
    return pm + fundo * (1 - a[..., None])


def brilho(a, raio, cor, ganho=1.0, potencia=1.0):
    """Halo a partir de uma mascara (alfa) desfocada: devolve camada pre-multiplicada (cor, alfa)."""
    g = cv2.GaussianBlur(a.astype(np.float32), (0, 0), raio)
    g = np.clip(g * ganho, 0, 1) ** potencia
    return g[..., None] * np.array(cor, np.float32)[None, None], g
