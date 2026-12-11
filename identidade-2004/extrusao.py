"""Texto 3D extrudado (com chanfro arredondado) renderizado em perspectiva por fatias.
Para cada pixel acha a primeira fatia (mais proxima) que o cobre, refina a profundidade
por interpolacao do campo de distancia e sombreia com reflexo de ambiente cromado."""
import numpy as np
import cv2
from scipy import ndimage
from texto import bbox_contornos, rasterizar


def rot(pitch=0.0, yaw=0.0, roll=0.0):
    """pitch>0: topo se afasta; yaw>0: lado esquerdo se aproxima; roll>0: linha sobe para a direita."""
    t, p, s = np.radians(-pitch), np.radians(-yaw), np.radians(-roll)
    Rx = np.array([[1, 0, 0], [0, np.cos(t), -np.sin(t)], [0, np.sin(t), np.cos(t)]])
    Ry = np.array([[np.cos(p), 0, np.sin(p)], [0, 1, 0], [-np.sin(p), 0, np.cos(p)]])
    Rz = np.array([[np.cos(s), -np.sin(s), 0], [np.sin(s), np.cos(s), 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _lobo(el, az, az0, el0, larg):
    c = np.cos(el) * np.cos(np.radians(el0)) * np.cos(az - np.radians(az0)) + np.sin(el) * np.sin(np.radians(el0))
    return np.exp(-(np.arccos(np.clip(c, -1, 1)) / np.radians(larg)) ** 2)


LUZES_ACO = [  # (azimute, elevacao, largura, intensidade); azimute 0 = atras da camera, + = direita
    (-60, 20, 14, 0.55),    # faixa atras/esquerda: brilho nos chanfros
    (110, 25, 20, 0.35),    # recorte pela direita
    (-135, 2, 30, 0.20),    # brilho baixo a frente/esquerda: laterais
]
FAIXA_ACO = (56.0, 7.5, 0.90)   # faixa clara horizontal no ambiente: elevacao, meia-largura, intensidade


def ambiente_estudio(r, luzes=LUZES_ACO, faixa=FAIXA_ACO):
    """Ambiente de estudio para cromado/aco. r: (...,3) em coords de camera (x dir, y baixo, z frente)."""
    sel = np.clip(-r[..., 1], -1, 1)
    el = np.arcsin(sel)
    az = np.arctan2(r[..., 0], -r[..., 2])
    eld = np.degrees(el)
    v = np.where(sel > 0, 0.14 + 0.12 * smoothstep(0.0, 1.0, sel), 0.05 + 0.03 * smoothstep(0, -1, sel))
    v = v + 0.16 * np.exp(-(sel / 0.12) ** 2)                 # brilho do horizonte
    v = v + 0.38 * smoothstep(60, 76, eld)                     # luz larga no alto
    e0, w0, k0 = faixa
    v = v + k0 * np.exp(-((eld - e0) / w0) ** 2) * smoothstep(-40, 10, np.degrees(az))
    v = v + 0.32 * np.exp(-((eld - (e0 - 14)) / 6.0) ** 2) * smoothstep(-40, 10, np.degrees(az))
    for az0, el0, larg, k in luzes:
        v = v + k * _lobo(el, az, az0, el0, larg)
    claro = np.array([0.93, 0.97, 1.0])
    escuro = np.array([0.46, 0.52, 0.56])
    t = np.clip(v / 0.6, 0, 1)[..., None]
    return v[..., None] * (claro * t + escuro * (1 - t))


def _amostrar(campo, u, v, larg=4096, interp=cv2.INTER_LINEAR):
    """Amostragem de um campo 2D em pontos soltos (cv2.remap aceita no maximo 32767 linhas)."""
    n = u.size
    m = -(-n // larg) * larg
    uu = np.full(m, -1e4, np.float32); vv = np.full(m, -1e4, np.float32)
    uu[:n] = u; vv[:n] = v
    out = cv2.remap(campo, uu.reshape(-1, larg), vv.reshape(-1, larg), interp,
                    borderMode=cv2.BORDER_REPLICATE)
    return out.reshape(-1)[:n]


def _segmentos(contornos, e, desloc, mascara, ang_suave=35.0, seg_max=2.0):
    """Segmentos dos contornos em coords de pixel do plano do objeto, com normais externas
    nas duas pontas (suavizadas entre segmentos quase colineares, cantos vivos preservados)."""
    A, B, N0, N1 = [], [], [], []
    H, W = mascara.shape
    cos_lim = np.cos(np.radians(ang_suave))
    for c in contornos:
        p = np.empty_like(c)
        p[:, 0] = c[:, 0] * e + desloc[0]
        p[:, 1] = -c[:, 1] * e + desloc[1]
        if np.allclose(p[0], p[-1]):
            p = p[:-1]
        q = np.roll(p, -1, axis=0)
        d = q - p
        L = np.hypot(d[:, 0], d[:, 1])
        ok = L > 1e-6
        p, q, d, L = p[ok], q[ok], d[ok], L[ok]
        n = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]
        # orienta para fora: amostra a mascara um pouco alem do meio do segmento
        mid = (p + q) / 2
        teste = mid + n * 2.0
        tx = np.clip(np.round(teste[:, 0]).astype(int), 0, W - 1)
        ty = np.clip(np.round(teste[:, 1]).astype(int), 0, H - 1)
        voto = np.mean(mascara[ty, tx] < 0.5)
        if voto < 0.5:
            n = -n
        prev = np.roll(n, 1, axis=0)
        nxt = np.roll(n, -1, axis=0)
        suave_ini = (n * prev).sum(1) > cos_lim
        suave_fim = (n * nxt).sum(1) > cos_lim
        n0 = np.where(suave_ini[:, None], n + prev, n)
        n1 = np.where(suave_fim[:, None], n + nxt, n)
        n0 /= np.linalg.norm(n0, axis=1, keepdims=True)
        n1 /= np.linalg.norm(n1, axis=1, keepdims=True)
        # subdivide segmentos longos (a busca do mais proximo usa os pontos medios)
        L = np.hypot(*(q - p).T)
        nsub = np.maximum(1, np.ceil(L / seg_max).astype(int))
        rep = np.repeat(np.arange(len(p)), nsub)
        k = np.concatenate([np.arange(n) for n in nsub])
        t0 = (k / nsub[rep])[:, None]
        t1 = ((k + 1) / nsub[rep])[:, None]
        pp = p[rep] + (q - p)[rep] * t0
        qq = p[rep] + (q - p)[rep] * t1
        m0 = n0[rep] * (1 - t0) + n1[rep] * t0
        m1 = n0[rep] * (1 - t1) + n1[rep] * t1
        m0 /= np.linalg.norm(m0, axis=1, keepdims=True)
        m1 /= np.linalg.norm(m1, axis=1, keepdims=True)
        A.append(pp); B.append(qq); N0.append(m0); N1.append(m1)
    return np.concatenate(A), np.concatenate(B), np.concatenate(N0), np.concatenate(N1)


def _dist_segmentos(x, y, A, B, N0, N1, k=8, bloco=400000):
    from scipy.spatial import cKDTree
    mid = (A + B) / 2
    arv = cKDTree(mid)
    AB = B - A
    L2 = (AB ** 2).sum(1)
    dist = np.empty(x.size); nu = np.empty(x.size); nv = np.empty(x.size)
    for i in range(0, x.size, bloco):
        px, py = x[i:i + bloco], y[i:i + bloco]
        _, idx = arv.query(np.stack([px, py], 1), k=k)
        ax, ay = A[idx, 0], A[idx, 1]
        bx, by = AB[idx, 0], AB[idx, 1]
        t = np.clip(((px[:, None] - ax) * bx + (py[:, None] - ay) * by) / L2[idx], 0, 1)
        cx_, cy_ = ax + t * bx, ay + t * by
        d2 = (px[:, None] - cx_) ** 2 + (py[:, None] - cy_) ** 2
        j = np.argmin(d2, 1)
        r = np.arange(px.size)
        sel = idx[r, j]
        tt = t[r, j]
        n = N0[sel] * (1 - tt)[:, None] + N1[sel] * tt[:, None]
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        dist[i:i + bloco] = np.sqrt(d2[r, j])
        nu[i:i + bloco] = n[:, 0]
        nv[i:i + bloco] = n[:, 1]
    return dist, nu, nv


class Extrusao:
    def __init__(self, contornos, op_por_unidade, profundidade, chanfro, pad=None, grupos=None):
        """contornos em unidades da fonte (y para cima). profundidade/chanfro em unidades da fonte.
        grupos: lista opcional de listas de contornos (um material por grupo); o indice do grupo
        vira o mapa de material (self.ids), lido em cada acerto."""
        X0, Y0, X1, Y1 = bbox_contornos(contornos)
        e = op_por_unidade
        pad = pad if pad is not None else int(0.06 * (Y1 - Y0) * e) + 8
        W = int(np.ceil((X1 - X0) * e)) + 2 * pad
        H = int(np.ceil((Y1 - Y0) * e)) + 2 * pad
        desloc = (pad - X0 * e, pad + Y1 * e)
        m = rasterizar(contornos, e, desloc, (H, W))
        dentro = m >= 0.5
        s = np.where(dentro, ndimage.distance_transform_edt(dentro) - 0.5,
                     -(ndimage.distance_transform_edt(~dentro) - 0.5)).astype(np.float32)
        nu = np.zeros_like(s)
        nv = np.zeros_like(s)
        # faixa junto ao contorno: distancia exata ate os segmentos e normal suavizada por vertice
        b_op = chanfro * e
        faixa = (s > -4) & (s < b_op + 4)
        segs_a, segs_b, ns0, ns1 = _segmentos(contornos, e, desloc, m)
        yy, xx = np.nonzero(faixa)
        dist, n_u, n_v = _dist_segmentos(xx.astype(np.float64), yy.astype(np.float64), segs_a, segs_b, ns0, ns1)
        sinal = np.where(dentro[yy, xx], 1.0, -1.0)
        s[yy, xx] = sinal * dist
        nu[yy, xx] = n_u
        nv[yy, xx] = n_v
        self.s = s
        self.nu = nu.astype(np.float32)
        self.nv = nv.astype(np.float32)
        self.W, self.H = W, H
        self.uc, self.vc = W / 2, H / 2
        self.prof = profundidade * e
        self.b = chanfro * e
        self.e = e
        self.origem_fonte = desloc
        self.ids = None
        if grupos is not None:
            # material de cada pixel: grupo de maior cobertura; fora dos glifos, o do pixel de dentro mais proximo
            melhor = np.zeros((H, W), np.float32)
            idm = np.zeros((H, W), np.int16)
            for k, g in enumerate(grupos):
                c = rasterizar(g, e, desloc, (H, W))
                maior = c > melhor
                idm[maior] = k
                melhor = np.maximum(melhor, c)
            _, (iy, ix) = ndimage.distance_transform_edt(melhor < 0.5, return_indices=True)
            self.ids = idm[iy, ix].astype(np.float32)

    def centro_fonte(self):
        """Centro do objeto (origem da pose) em unidades da fonte, y para cima."""
        return ((self.uc - self.origem_fonte[0]) / self.e, -(self.vc - self.origem_fonte[1]) / self.e)

    def _inset(self, w):
        b = self.b
        w = np.minimum(w, b)
        return b - np.sqrt(np.maximum(b * b - (b - w) ** 2, 0))

    def projetar(self, K, R, T, pts):
        P = (R @ pts.T).T + T
        return np.stack([K[0, 0] * P[:, 0] / P[:, 2] + K[0, 2], K[1, 1] * P[:, 1] / P[:, 2] + K[1, 2]], 1)

    def tracar(self, W, H, f, cx, cy, R, T, ss=2, n_chanfro=40, passo_lado=None, escala=1.0, progresso=None):
        """Lanca os raios em superamostragem ss e devolve os acertos.
        Pose: ponto do objeto p = (u-uc, v-vc, w) em px do plano do objeto -> camera: R @ (p*escala) + T.
        escala = unidades do mundo por px do objeto (1.0: mundo em px do objeto; 1/e: unidades da fonte).
        Retorna dict: caixa (x0, y0, x1, y1) em px ss, ok (mascara da caixa) e, por acerto,
        z (profundidade na camera), n (normal), d (direcao do raio), r (reflexo), u, v, w, k (fatia), id."""
        Wss, Hss = W * ss, H * ss
        # centros de pixel: pixel final x (centro x+0.5) <-> indice ss*(x+0.5)-0.5
        K = np.array([[f * ss, 0, cx * ss - 0.5], [0, f * ss, cy * ss - 0.5], [0, 0, 1.0]])
        T = np.asarray(T, np.float64)
        Re = R * escala
        # caixa da projecao
        cs = []
        for u in (0, self.W):
            for v in (0, self.H):
                for w in (0, self.prof):
                    cs.append([u - self.uc, v - self.vc, w])
        pr = self.projetar(K, Re, T, np.array(cs, float))
        x0 = int(max(0, np.floor(pr[:, 0].min()) - 2)); x1 = int(min(Wss, np.ceil(pr[:, 0].max()) + 2))
        y0 = int(max(0, np.floor(pr[:, 1].min()) - 2)); y1 = int(min(Hss, np.ceil(pr[:, 1].max()) + 2))
        x1 = max(x1, x0); y1 = max(y1, y0)
        cw, ch = x1 - x0, y1 - y0
        Kc = K.copy(); Kc[0, 2] -= x0; Kc[1, 2] -= y0
        r0, r1, r2 = Re[:, 0], Re[:, 1], Re[:, 2]
        # profundidades das fatias: densas no chanfro (uniformes no angulo), depois passo constante
        alf = np.linspace(0, np.pi / 2, n_chanfro + 1)
        ws = list(self.b * (1 - np.cos(alf)))
        passo = passo_lado or max(self.prof / 160, 1.0)
        w = self.b
        while w < self.prof - 1e-6:
            w = min(w + passo, self.prof)
            ws.append(w)
        ws = np.array(ws)
        k_hit = np.full((ch, cw), -1, np.int32)
        f_prev_hit = np.zeros((ch, cw), np.float32)
        f_hit = np.zeros((ch, cw), np.float32)
        f_prev = np.full((ch, cw), -1e4, np.float32)
        livre = np.ones((ch, cw), bool)
        for k, w in enumerate(ws if cw > 0 and ch > 0 else []):
            Hk = Kc @ np.stack([r0, r1, r2 * w + T - r0 * self.uc - r1 * self.vc], 1)
            Sk = cv2.warpPerspective(self.s, Hk, (cw, ch), flags=cv2.INTER_LINEAR,
                                     borderMode=cv2.BORDER_CONSTANT, borderValue=-1e4)
            fk = Sk - np.float32(self._inset(w))
            novo = livre & (fk >= 0)
            k_hit[novo] = k
            f_hit[novo] = fk[novo]
            f_prev_hit[novo] = f_prev[novo]
            livre &= ~novo
            f_prev = fk
            if progresso and (k % 20 == 0 or k == len(ws) - 1):
                progresso(k + 1, len(ws))
        ok = k_hit >= 0
        kk = k_hit[ok]
        fp, fh = f_prev_hit[ok], f_hit[ok]
        frac = np.clip(np.where(kk > 0, -fp / np.maximum(fh - fp, 1e-6), 1.0), 0, 1)
        wprev = ws[np.maximum(kk - 1, 0)]
        whit = np.where(kk > 0, wprev + frac * (ws[kk] - wprev), 0.0)
        yy, xx = np.nonzero(ok)
        d = np.stack([(xx - Kc[0, 2]) / Kc[0, 0], (yy - Kc[1, 2]) / Kc[1, 1], np.ones_like(xx, float)], 1)
        npl = R[:, 2]
        t = ((npl[None] * (whit * escala)[:, None] + T[None]) @ npl) / (d @ npl)
        P = d * t[:, None]
        p = ((P - T[None]) @ R) / escala    # = R^T (P - T) / escala
        u = (p[:, 0] + self.uc).astype(np.float32)
        v = (p[:, 1] + self.vc).astype(np.float32)
        nu = _amostrar(self.nu, u, v)
        nv = _amostrar(self.nv, u, v)
        alfa = np.where(whit <= self.b, np.arccos(np.clip(1 - whit / max(self.b, 1e-6), -1, 1)), np.pi / 2)
        alfa = np.where(kk == 0, 0.0, alfa)
        nl = np.stack([np.sin(alfa) * nu, np.sin(alfa) * nv, -np.cos(alfa)], 1)
        nl /= np.linalg.norm(nl, axis=1, keepdims=True)
        nc = nl @ R.T
        dn = d / np.linalg.norm(d, axis=1, keepdims=True)
        rr = dn - 2 * (dn * nc).sum(1, keepdims=True) * nc
        out = dict(caixa=(x0, y0, x1, y1), ok=ok, z=P[:, 2], n=nc, d=dn, r=rr, u=u, v=v, w=whit, k=kk)
        if self.ids is not None:
            out["id"] = np.round(_amostrar(self.ids, u, v, interp=cv2.INTER_NEAREST)).astype(np.int32)
        return out

    def fonte_uv(self, u, v):
        """Converte (u, v) do plano do objeto para unidades da fonte (y para cima)."""
        return (u - self.origem_fonte[0]) / self.e, -(v - self.origem_fonte[1]) / self.e

    def render(self, W, H, f, cx, cy, R, T, ss=2, n_chanfro=40, passo_lado=None, ambiente=ambiente_estudio,
               tinta=(0.86, 0.92, 0.95), progresso=None):
        tr = self.tracar(W, H, f, cx, cy, R, T, ss=ss, n_chanfro=n_chanfro, passo_lado=passo_lado,
                         progresso=progresso)
        x0, y0, x1, y1 = tr["caixa"]
        ok, whit = tr["ok"], tr["w"]
        cor = ambiente(tr["r"]) * np.array(tinta)[None]
        lado = whit > self.b
        cor *= (1 - 0.30 * np.clip((whit - self.b) / max(self.prof - self.b, 1e-6), 0, 1) * lado)[:, None]
        img = np.zeros(ok.shape + (3,), np.float32)
        img[ok] = cor
        a = ok.astype(np.float32)
        # superamostragem -> resolucao final
        Wss, Hss = W * ss, H * ss
        out = np.zeros((Hss, Wss, 3), np.float32)
        al = np.zeros((Hss, Wss), np.float32)
        out[y0:y1, x0:x1] = img * a[..., None]
        al[y0:y1, x0:x1] = a
        pm = cv2.resize(out, (W, H), interpolation=cv2.INTER_AREA)
        af = cv2.resize(al, (W, H), interpolation=cv2.INTER_AREA)
        return pm, af   # cor pre-multiplicada e alfa
