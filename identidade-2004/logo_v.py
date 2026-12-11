"""Logo V da Rede Vanguarda (2004): cilindro solido com cunha em V.
As faces de arco-iris sao chanfros voltados para a camera; atras deles o corte segue
em planos que passam pelo centro da camera (ficam de perfil, invisiveis), ate a parede do fundo.
Ray-casting analitico em numpy."""
import numpy as np

# paradas do arco-iris medidas na referencia (topo -> base), sRGB 0-255, com brilho levemente ajustado
ARCO_IRIS = [
    (0.00, (112, 44, 214)),
    (0.09, (78, 84, 236)),
    (0.18, (44, 124, 240)),
    (0.26, (22, 164, 236)),
    (0.34, (20, 196, 146)),
    (0.42, (42, 206, 32)),
    (0.50, (178, 210, 40)),
    (0.58, (240, 180, 30)),
    (0.67, (240, 112, 24)),
    (0.75, (232, 22, 20)),
    (0.84, (226, 14, 82)),
    (0.92, (224, 16, 134)),
    (1.00, (218, 22, 180)),
]


def rampa(t, paradas):
    t = np.clip(t, 0.0, 1.0)
    ts = np.array([p[0] for p in paradas])
    cs = np.array([p[1] for p in paradas], dtype=np.float64) / 255.0
    return np.stack([np.interp(t, ts, cs[:, k]) for k in range(3)], -1)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


class CenaV:
    """Unidades: raio externo R=1. Camera na origem olhando +z, y para baixo."""

    def __init__(self, cx, cy_topo, largura_px, altura_px, D=8.0, olho=0.64, r_int=0.97,
                 s_ext=(0.706, 0.23), s_int=(0.468, 0.06), chanfro=0.25):
        self.D, self.R, self.r = D, 1.0, r_int
        self.f = (largura_px / 2) * np.sqrt(D * D - 1)
        H = altura_px * (D - 1) / self.f
        self.a, self.b = olho * H, (1 - olho) * H
        self.cx = cx
        self.cy = cy_topo + self.f * self.a / (D - 1)
        self.hw = largura_px / 2
        y_topo = self.cy - self.f * self.a / (D - 1)
        y_base = self.cy + self.f * self.b / (D - 1)
        # plano profundo (passa pela camera): definido por duas direcoes de tela
        d1 = self._dir(self.cx - s_int[0] * self.hw, y_topo)
        d2 = self._dir(self.cx - s_int[1] * self.hw, y_base)
        nd = np.cross(d1, d2)
        if nd[0] < 0:
            nd = -nd                      # positivo = lado de dentro do V (direita)
        self.ndL = nd / np.linalg.norm(nd)
        # chanfro: borda externa (no cilindro) topo/base + ponto do plano profundo no topo, mais fundo
        pA = self._ponto_frente(-s_ext[0], -self.a)
        pB = self._ponto_frente(-s_ext[1], +self.b)
        zE = pA[2] + chanfro
        n = self.ndL
        xE = -(n[1] * (-self.a) + n[2] * zE) / n[0]
        pE = np.array([xE, -self.a, zE])
        nc = np.cross(pB - pA, pE - pA)
        nc /= np.linalg.norm(nc)
        if nc[0] < 0:
            nc = -nc
        self.ncL, self.pcL = nc, pA
        esp = np.array([-1.0, 1.0, 1.0])
        self.ndR = self.ndL * esp
        self.ncR, self.pcR = self.ncL * esp, self.pcL * esp
        # larguras do chanfro (distancia ao plano profundo) no topo e na base, p/ sombreamento
        self.larg_topo = abs(self.ndL @ pA)
        self.larg_base = abs(self.ndL @ pB)

    def _dir(self, X, Y):
        return np.array([(X - self.cx) / self.f, (Y - self.cy) / self.f, 1.0])

    def _ponto_frente(self, s, y):
        Xs = s * self.hw / self.f
        lo, hi = -1.0, 1.0
        for _ in range(80):
            x = (lo + hi) / 2
            z = self.D - np.sqrt(max(1 - x * x, 0))
            if x / z < Xs:
                lo = x
            else:
                hi = x
        return np.array([x, y, z])

    def bbox(self):
        y0 = self.cy - self.f * self.a / (self.D - 1) - 4
        y1 = self.cy + self.f * self.b / (self.D - 1) + 4
        return (int(np.floor(self.cx - self.hw - 4)), int(np.floor(y0)),
                int(np.ceil(self.cx + self.hw + 4)), int(np.ceil(y1)))

    def render(self, X, Y):
        D, r, a, b = self.D, self.r, self.a, self.b
        dx = (X - self.cx) / self.f
        dy = (Y - self.cy) / self.f
        A = dx * dx + 1.0
        disc = 4 * D * D - 4 * A * (D * D - 1)
        sq = np.sqrt(np.maximum(disc, 0))
        t1 = (2 * D - sq) / (2 * A)
        x1, y1, z1 = t1 * dx, t1 * dy, t1
        acerta = (disc > 0) & (y1 >= -a) & (y1 <= b)

        sL = self.ndL[0] * dx + self.ndL[1] * dy + self.ndL[2]
        sR = self.ndR[0] * dx + self.ndR[1] * dy + self.ndR[2]
        entalhe = (sL > 0) & (sR > 0)
        rgb = np.zeros(X.shape + (3,))
        alfa = np.zeros(X.shape)

        # ---------------- lados (fora do entalhe): prata ou chanfro ----------------
        for lado, s_lado, nc, pc in (("L", sL, self.ncL, self.pcL), ("R", sR, self.ncR, self.pcR)):
            reg = acerta & (s_lado <= 0)
            if not reg.any():
                continue
            vc = nc[0] * (x1 - pc[0]) + nc[1] * (y1 - pc[1]) + nc[2] * (z1 - pc[2])
            prata = reg & (vc <= 0)
            cham = reg & (vc > 0)
            if prata.any():
                rgb[prata] = self._prata(x1[prata], y1[prata])
                alfa[prata] = 1
            if cham.any():
                ddx, ddy = dx[cham], dy[cham]
                den = nc[0] * ddx + nc[1] * ddy + nc[2]
                tc = (nc @ pc) / den
                px, py, pz = tc * ddx, tc * ddy, tc
                ok = (py >= -a) & (py <= b) & (tc > t1[cham])
                q = (py + a) / (a + b)
                cor = rampa(q, ARCO_IRIS)
                nd = self.ndL if lado == "L" else self.ndR
                dist = np.abs(nd[0] * px + nd[1] * py + nd[2] * pz)
                larg = self.larg_topo + (self.larg_base - self.larg_topo) * np.clip(q, 0, 1)
                w = np.clip(dist / larg, 0, 1)          # 1 = borda externa, 0 = borda interna
                br = 0.80 + 0.22 * w ** 0.7
                br *= 1.0 if lado == "L" else 1.03
                # brilho fino na quina com o cilindro
                rho = np.sqrt(px * px + (pz - D) ** 2)
                quina = np.exp(-((1 - rho) / 0.008) ** 2)
                c = cor * br[:, None] + 0.30 * quina[:, None]
                sub = np.zeros(ddx.shape + (3,))
                sub[ok] = c[ok]
                rgb[cham] = sub
                alfa[cham] = ok.astype(float)

        # ---------------- entalhe: parede interna do fundo ----------------
        reg = entalhe
        if reg.any():
            ddx, ddy = dx[reg], dy[reg]
            A2 = ddx * ddx + 1.0
            disc2 = 4 * D * D - 4 * A2 * (D * D - r * r)
            tb = (2 * D + np.sqrt(np.maximum(disc2, 0))) / (2 * A2)
            px, py, pz = tb * ddx, tb * ddy, tb
            ok = (disc2 > 0) & (py >= -a) & (py <= b)
            q = np.clip((py + a) / (a + b), 0, 1)
            topo = np.array([66, 78, 102]) / 255
            base = np.array([136, 136, 164]) / 255
            qq = q ** 1.15
            cor = topo[None] * (1 - qq[:, None]) + base[None] * qq[:, None]
            cor *= (1 - 0.06 * np.abs(px) / r)[:, None]
            # oclusao junto aos cortes (distancia angular aos planos profundos)
            ang = np.minimum(sL[reg], sR[reg]) * 60.0
            ao = 1 - 0.20 * np.exp(-ang / 0.9)
            ao *= 1 - 0.20 * smoothstep(0.12, 0.0, q)
            faixa = 0.10 * smoothstep(0.80, 0.965, q) * smoothstep(1.0, 0.975, q)
            c = cor * ao[:, None] + faixa[:, None] * np.array([0.9, 0.9, 1.0])
            sub = np.zeros(ddx.shape + (3,))
            sub[ok] = c[ok]
            rgb[reg] = sub
            alfa[reg] = ok.astype(float)
        return rgb, alfa

    def _prata(self, xs, ys):
        a, b = self.a, self.b
        sphi = np.clip(xs, -1, 1)
        cphi = np.sqrt(1 - sphi ** 2)
        q = (ys + a) / (a + b)
        nucleo = smoothstep(0.55, 0.80, cphi)
        brilho = 0.20 + 0.13 * cphi + 0.72 * nucleo
        brilho += 0.08 * np.exp(-((np.abs(sphi) - 0.52) / 0.10) ** 2)
        brilho *= 1 - 0.30 * smoothstep(0.07, 0.0, q) - 0.18 * smoothstep(0.94, 1.0, q)
        brilho *= 1.0 - 0.06 * q
        brilho += 0.12 * smoothstep(0.90, 0.955, q) * smoothstep(1.0, 0.985, q) * (0.4 + 0.6 * cphi)
        t = smoothstep(-0.35, 0.35, sphi)
        lavanda = np.array([0.92, 0.87, 1.0])
        azul = np.array([0.72, 0.84, 1.0])
        neutro = np.array([0.84, 0.88, 1.0])
        tint = lavanda[None] * (1 - t)[:, None] + azul[None] * t[:, None]
        k = smoothstep(0.75, 0.45, cphi)[:, None]
        tint = tint * (1 - k) + neutro[None] * k
        c = brilho[:, None] * tint * (182 / 255)
        # filete claro na quina de baixo
        filete = 0.16 * np.exp(-((1 - q) / 0.010) ** 2) * (0.3 + 0.7 * cphi)
        return c + filete[:, None] * np.array([0.92, 0.92, 1.0])
