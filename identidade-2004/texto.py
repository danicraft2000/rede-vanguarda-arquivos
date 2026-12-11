"""Layout de texto com a ITC Avant Garde Std (kerning GPOS) e rasterizacao dos contornos."""
import numpy as np
import cv2
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

# caracteres especiais do TXT do usuario (area de uso privado da fonte)
V_ESPECIAL = "\ue04f"   # V.alt02
A_ESPECIAL = "\ue000"   # A.alt01


def com_especiais(texto):
    return texto.replace("V", V_ESPECIAL).replace("A", A_ESPECIAL)


class _PolyPen(BasePen):
    def __init__(self, glyphset, passos=24, seg_max=None):
        super().__init__(glyphset)
        self.contornos, self.atual, self.passos, self.seg_max = [], [], passos, seg_max

    def _n(self, *pts):
        if not self.seg_max:
            return self.passos
        comp = sum(np.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1))
        return int(min(600, max(self.passos, np.ceil(comp / self.seg_max))))

    def _moveTo(self, p):
        self.atual = [p]

    def _lineTo(self, p):
        self.atual.append(p)

    def _curveToOne(self, p1, p2, p3):
        p0 = self.atual[-1]
        n = self._n(p0, p1, p2, p3)
        for i in range(1, n + 1):
            t = i / n
            m = 1 - t
            self.atual.append((m**3 * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t**3 * p3[0],
                               m**3 * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t**3 * p3[1]))

    def _qCurveToOne(self, p1, p2):
        p0 = self.atual[-1]
        n = self._n(p0, p1, p2)
        for i in range(1, n + 1):
            t = i / n
            m = 1 - t
            self.atual.append((m * m * p0[0] + 2 * m * t * p1[0] + t * t * p2[0],
                               m * m * p0[1] + 2 * m * t * p1[1] + t * t * p2[1]))

    def _closePath(self):
        if len(self.atual) > 2:
            self.contornos.append(np.array(self.atual, dtype=np.float64))
        self.atual = []

    _endPath = _closePath


class Fonte:
    def __init__(self, caminho):
        self.tt = TTFont(caminho)
        self.gs = self.tt.getGlyphSet()
        self.cmap = self.tt.getBestCmap()
        self.upm = self.tt["head"].unitsPerEm
        self.cap = getattr(self.tt["OS/2"], "sCapHeight", 0) or 740
        self._kern = self._lookups_kern()

    def glifo(self, ch):
        return self.cmap[ord(ch)]

    def avanco(self, g):
        return self.tt["hmtx"][g][0]

    def contornos(self, g, seg_max=None):
        pen = _PolyPen(self.gs, seg_max=seg_max)
        self.gs[g].draw(pen)
        return pen.contornos

    def _lookups_kern(self):
        gpos = self.tt["GPOS"].table
        idx = set()
        for fr in gpos.FeatureList.FeatureRecord:
            if fr.FeatureTag == "kern":
                idx.update(fr.Feature.LookupListIndex)
        return [gpos.LookupList.Lookup[i] for i in sorted(idx)]

    def kern(self, a, b):
        """Ajuste de avanco (GPOS PairPos, feature kern) entre os glifos a e b."""
        for lk in self._kern:
            for st in lk.SubTable:
                if lk.LookupType == 9:                       # lookup de extensao
                    if st.ExtensionLookupType != 2:
                        continue
                    st = st.ExtSubTable
                elif lk.LookupType != 2:
                    continue
                if a not in st.Coverage.glyphs:
                    continue
                if st.Format == 1:
                    ps = st.PairSet[st.Coverage.glyphs.index(a)]
                    for r in ps.PairValueRecord:
                        if r.SecondGlyph == b:
                            return getattr(r.Value1, "XAdvance", 0) or 0
                elif st.Format == 2:
                    c1 = st.ClassDef1.classDefs.get(a, 0)
                    c2 = st.ClassDef2.classDefs.get(b, 0)
                    v = st.Class1Record[c1].Class2Record[c2].Value1
                    return (getattr(v, "XAdvance", 0) or 0) if v else 0
        return 0


def layout(fonte, texto, tracking=0.0):
    """Retorna [(nome_glifo, x)] em unidades da fonte, com kerning GPOS + tracking."""
    gl = [fonte.glifo(c) for c in texto]
    out, x = [], 0.0
    for i, g in enumerate(gl):
        out.append((g, x))
        x += fonte.avanco(g) + tracking
        if i + 1 < len(gl):
            x += fonte.kern(g, gl[i + 1])
    return out, x - tracking


def glifos_texto(fonte, texto, tracking=0.0, x0=0.0, y0=0.0, seg_max=None):
    """Como contornos_texto, mas separado por letra: [(caractere, nome_glifo, [contornos])], largura."""
    lay, largura = layout(fonte, texto, tracking)
    out = []
    for ch, (g, x) in zip(texto, lay):
        out.append((ch, g, [c + np.array([x + x0, y0]) for c in fonte.contornos(g, seg_max=seg_max)]))
    return out, largura


def contornos_texto(fonte, texto, tracking=0.0, x0=0.0, y0=0.0, seg_max=None):
    """Contornos (unidades da fonte, y para cima) do texto com origem da linha de base em (x0,y0).
    seg_max: comprimento maximo de segmento nas curvas (unidades), para geometria 3D lisa."""
    gl, largura = glifos_texto(fonte, texto, tracking, x0, y0, seg_max)
    return [c for _, _, cs in gl for c in cs], largura


def bbox_contornos(cs):
    p = np.concatenate(cs)
    return p[:, 0].min(), p[:, 1].min(), p[:, 0].max(), p[:, 1].max()


def rasterizar(cs, escala, desloc, forma):
    """Contornos (unidades, y p/ cima) -> mascara float32 [0,1].
    pixel = (x*escala + desloc[0], -y*escala + desloc[1])."""
    h, w = forma
    img = np.zeros((h, w), np.uint8)
    pts = []
    for c in cs:
        p = np.empty_like(c)
        p[:, 0] = c[:, 0] * escala + desloc[0]
        p[:, 1] = -c[:, 1] * escala + desloc[1]
        pts.append(np.round(p * 16).astype(np.int32))
    cv2.fillPoly(img, pts, 255, lineType=cv2.LINE_AA, shift=4)
    return img.astype(np.float32) / 255.0
