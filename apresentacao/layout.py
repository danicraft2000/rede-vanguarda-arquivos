"""Posiciona glifos com HarfBuzz (kerning GPOS real da ITC Avant Garde)."""
import uharfbuzz as hb

V, A = '', ''
BLENDER_K = 0.5657 / 740.0   # unidades Blender por unidade da fonte (tamanho 1)
_cache = {}


def vg(s):
    return s.replace('V', V).replace('A', A)


def shape(text, font_path, tracking=0):
    """Retorna [(caractere, x_em_blender)], largura_total (unidades Blender, tamanho 1)."""
    if font_path not in _cache:
        face = hb.Face(hb.Blob.from_file_path(font_path))
        _cache[font_path] = hb.Font(face)
    font = _cache[font_path]
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf, {'kern': True, 'liga': False})
    x, out = 0, []
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        ch = text[info.cluster]
        out.append([ch, round((x + pos.x_offset) * BLENDER_K, 5)])
        x += pos.x_advance + tracking
    return out, round((x - tracking) * BLENDER_K, 5)
