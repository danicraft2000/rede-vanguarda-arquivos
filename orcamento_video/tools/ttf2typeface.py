#!/usr/bin/env python3
"""Converte uma fonte TTF para o formato JSON "typeface" que o FontLoader do three.js lê.

Uso: python3 -I ttf2typeface.py FONTE.ttf SAIDA.json

Inclui os caracteres latinos básicos/Latin-1 e os glifos especiais da Vanguarda:
U+E04F (V.alt02) e U+E000 (A.alt01). O JSON gerado é derivado da fonte comercial,
por isso fica fora do git (ver .gitignore).
"""
import json
import sys

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont


class TypefacePen(BasePen):
    """Gera os comandos m/l/q/b do formato typeface.js (y para cima, unidades da fonte)."""

    def __init__(self, glyphset):
        super().__init__(glyphset)
        self.cmds = []

    def _moveTo(self, p):
        self.cmds += ['m', p[0], p[1]]

    def _lineTo(self, p):
        self.cmds += ['l', p[0], p[1]]

    def _qCurveToOne(self, p1, p2):
        # typeface.js: q <fim x> <fim y> <controle x> <controle y>
        self.cmds += ['q', p2[0], p2[1], p1[0], p1[1]]

    def _curveToOne(self, p1, p2, p3):
        # typeface.js: b <fim> <controle1> <controle2>
        self.cmds += ['b', p3[0], p3[1], p1[0], p1[1], p2[0], p2[1]]


def fmt(v):
    if isinstance(v, str):
        return v
    r = round(v, 2)
    return str(int(r)) if r == int(r) else str(r)


def main(src, dst):
    font = TTFont(src)
    cmap = font.getBestCmap()
    gs = font.getGlyphSet()
    hmtx = font['hmtx']
    wanted = set(range(0x20, 0x7F)) | set(range(0xA0, 0x100)) | {0xE04F, 0xE000}
    glyphs = {}
    for cp in sorted(wanted):
        name = cmap.get(cp)
        if not name:
            continue
        pen = TypefacePen(gs)
        gs[name].draw(pen)
        xs = [c for i, c in enumerate(pen.cmds) if not isinstance(c, str)][0::2]
        glyphs[chr(cp)] = {
            'ha': hmtx[name][0],
            'x_min': min(xs) if xs else 0,
            'x_max': max(xs) if xs else 0,
            'o': ' '.join(fmt(c) for c in pen.cmds),
        }
    head, hhea, post = font['head'], font['hhea'], font['post']
    out = {
        'glyphs': glyphs,
        'familyName': font['name'].getDebugName(1),
        'ascender': hhea.ascent,
        'descender': hhea.descent,
        'underlinePosition': post.underlinePosition,
        'underlineThickness': post.underlineThickness,
        'boundingBox': {'xMin': head.xMin, 'yMin': head.yMin, 'xMax': head.xMax, 'yMax': head.yMax},
        'resolution': head.unitsPerEm,
        'original_font_information': {'format': 0, 'fontFamily': font['name'].getDebugName(1)},
        'cssFontWeight': 'bold',
        'cssFontStyle': 'normal',
    }
    with open(dst, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{dst}: {len(glyphs)} glifos')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
