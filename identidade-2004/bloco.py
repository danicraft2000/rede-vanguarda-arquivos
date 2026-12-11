"""Bloco VAN / GUAR / DA: o mesmo modelo 3D aparece em todas as vinhetas de 2004, so muda a camera.
Medidas em alturas de caixa-alta (cap), tiradas do quadro VAN/GUAR/DA cromado."""
import numpy as np
from texto import com_especiais, glifos_texto, bbox_contornos

TRACKING = -40          # unidades da fonte
LINHA = 1.08            # distancia entre linhas de base
RECUO_VAN = 0.25        # VAN comeca um pouco a direita do G
PROF = 0.30             # profundidade da extrusao
CHANFRO = 0.045         # chanfro arredondado da frente


def letras_bloco(fonte, linhas=("VAN", "GUAR", "DA"), linha=LINHA, recuo=RECUO_VAN, seg_max=1.5):
    """Letras do bloco ja posicionadas (unidades da fonte, y para cima, linha de base de GUAR em y=-linha*cap).
    Retorna [(linha, indice, caractere, [contornos])]: GUAR alinhado a esquerda em x=0, VAN recuado,
    DA alinhado a direita com GUAR."""
    cap = fonte.cap
    gl = [glifos_texto(fonte, com_especiais(t), TRACKING, seg_max=seg_max)[0] for t in linhas]

    def bb(g):
        return bbox_contornos([c for _, _, cs in g for c in cs])

    g0, _, g1, _ = bb(gl[1])
    dx = [-bb(gl[0])[0] + recuo * cap, -g0, (g1 - g0) - bb(gl[2])[2]]
    out = []
    for i, g in enumerate(gl):
        desl = np.array([dx[i], -i * linha * cap])
        for j, (ch, _, cs) in enumerate(g):
            orig = linhas[i][j]
            out.append((i, j, orig, [c + desl for c in cs]))
    return out


def contornos_bloco(fonte, **kw):
    return [c for _, _, _, cs in letras_bloco(fonte, **kw) for c in cs]
