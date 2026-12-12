"""Renderiza o quadro de referência da abertura (VAN/GUAR/DA cromado + "STUDIO AI").

uso: python quadro_referencia.py [SAIDA.png] ['{"samples": 64, ...}']

Precisa de: Blender 4.0+ no PATH, xvfb-run (o Eevee precisa de OpenGL),
o pacote uharfbuzz e as fontes ITC Avant Garde Std Bold/Demi em assets/
(não vão para o Git: são fontes comerciais).
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from layout import shape, vg  # noqa: E402

ASSETS = Path(os.environ.get('VSA_ASSETS', AQUI / 'assets'))
FB = ASSETS / 'AvantGardeBold.ttf'

# Parâmetros aprovados no quadro de referência (preview/quadro_referencia_abertura.png)
PADRAO = {
    'lens': 50, 'cam_loc': [-0.12, -8.3, 0.1], 'samples': 64, 'pct': 100,
    'word_rot': 5, 'word_pos': [0.55, -0.06], 'word_z': 0.42, 'word_emit': 0.25,
    'exposure': -0.5, 'env_strength': 1.2, 'glow_strength': 0.8,
}


def montar_spec(over):
    if not FB.exists():
        sys.exit(f'Fonte não encontrada: {FB}\nCopie ITCAvantGardeStd-Bold/Demi para {ASSETS} '
                 '(AvantGardeBold.ttf e AvantGardeDemi.ttf).')
    linhas = []
    for palavra in ['VAN', 'GUAR', 'DA']:
        g, w = shape(vg(palavra), str(FB))         # V e A trocados pelos caracteres especiais
        linhas.append({'glyphs': g, 'width': w})
    # palavra atravessada: "STUDIO" + "AI" maior (como o R grande de ESPORTE em 2004)
    s1, s2, gap = over.pop('s1', 0.56), over.pop('s2', 0.82), 0.10
    g1, w1 = shape('STUDIO', str(FB))
    g2, w2 = shape('AI', str(FB))
    glifos = [[c, x * s1, s1] for c, x in g1] + [[c, w1 * s1 + gap + x * s2, s2] for c, x in g2]
    spec = dict(PADRAO, lines=linhas, assets=str(ASSETS),
                word={'glyphs': glifos, 'width': w1 * s1 + gap + w2 * s2, 'absolute': True})
    spec.update(over)
    return spec


def main():
    saida = Path(sys.argv[1] if len(sys.argv) > 1 else AQUI / 'build' / 'quadro_referencia.png').resolve()
    over = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
    saida.parent.mkdir(parents=True, exist_ok=True)
    spec = montar_spec(over)
    spec['out'] = str(saida)
    cmd = ['blender', '-b', '--factory-startup', '-P', str(AQUI / 'blender' / 'logo_scene.py'), '--', json.dumps(spec)]
    if shutil.which('xvfb-run') and not os.environ.get('DISPLAY'):
        cmd = ['xvfb-run', '-a', '-s', '-screen 0 1280x720x24'] + cmd
    r = subprocess.run(cmd, capture_output=True, text=True)
    log = r.stdout + r.stderr
    if r.returncode != 0 or not saida.exists():
        print(log[-4000:])
        sys.exit(f'Falha no render (código {r.returncode})')
    print('Quadro salvo em', saida)


if __name__ == '__main__':
    main()
