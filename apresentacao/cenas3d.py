"""Define e renderiza as cenas 3D do vídeo de apresentação (chama o Blender sem tela).

uso:
  python cenas3d.py lista                       # mostra as cenas e quantos quadros cada uma tem
  python cenas3d.py teste NOME [quadro]         # um quadro de prévia em 50% (build/testes/)
  python cenas3d.py render NOME [NOME...]       # renderiza (retomável), com log de progresso
  python cenas3d.py render todas
"""
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from layout import shape, vg  # noqa: E402

ASSETS = Path(os.environ.get('VSA_ASSETS', AQUI / 'assets'))
FB = str(ASSETS / 'AvantGardeBold.ttf')
BUILD = AQUI / 'build'
RENDER = BUILD / 'render'


def linha(texto, especial=True):
    g, w = shape(vg(texto) if especial else texto, FB)
    return {'glyphs': g, 'width': w}


def palavra(texto, s=0.58, big=None, big_s=1.45):
    g, w = shape(texto, FB)
    xs = [x for _, x in g] + [w]
    out, x = [], 0.0
    for i, (ch, _) in enumerate(g):
        si = s * (big_s if i == big else 1.0)
        out.append([ch, x, si])
        x += (xs[i + 1] - xs[i]) * si
    return {'glyphs': out, 'width': x, 'absolute': True}


def logo_lines():
    return [linha(w) for w in ['VAN', 'GUAR', 'DA']]


BASE = {
    'assets': str(ASSETS), 'lib_dir': str(AQUI / 'blender'), 'res': [1920, 1080], 'fps': 30,
    'samples': 16, 'lens': 50, 'cam_loc': [-0.12, -8.3, 0.1], 'cam_rot': [90, 0, 0],
    'exposure': -0.5, 'env_strength': 1.2, 'glow_strength': 0.8,
    'word_rot': 5, 'word_pos': [0.55, -0.06], 'word_z': 0.42, 'word_emit': 0.25,
}

# palavras dos módulos, nas cores das vinhetas de programa de 2004
MODULOS = {
    'criacao':  dict(texto='CRIAÇÃO', big=3, cor=[1.0, 0.78, 0.05], glow=[1.0, 0.18, 0.02],
                     root_rot=[-12, 0, 24], tilt=18, off=[2.0, 2.4, 1.0], rot=[6, -10, 12]),
    'analise':  dict(texto='ANÁLISE', big=2, cor=[0.05, 0.25, 0.95], glow=[0.15, 0.75, 1.0],
                     root_rot=[-8, 0, -16], tilt=22, off=[-2.0, 2.2, -0.6], rot=[-4, 8, -10]),
    'restaura': dict(texto='RESTAURA', big=0, cor=[1.0, 0.50, 0.04], glow=[1.0, 0.85, 0.30],
                     root_rot=[-16, 0, 28], tilt=12, off=[0.0, 3.6, 1.4], rot=[8, 0, 0]),
    'remake':   dict(texto='REMAKE', big=2, cor=[0.52, 0.20, 1.0], glow=[0.95, 0.45, 1.0],
                     root_rot=[-10, 0, 16], tilt=26, off=[2.6, 1.0, 0.6], rot=[2, -12, 10]),
    'audio':    dict(texto='ÁUDIO', big=0, cor=[1.0, 0.05, 0.07], glow=[1.0, 0.45, 0.20],
                     root_rot=[-14, 0, -22], tilt=14, off=[-1.6, 3.0, -1.0], rot=[-6, 12, -8]),
    'stems':    dict(texto='STEMS', big=None, cor=[[1.0, 0.22, 0.45], [1.0, 0.75, 0.10], [0.15, 0.75, 0.95],
                                                    [0.30, 0.85, 0.25], [0.62, 0.35, 0.95]], glow=None,
                     root_rot=[-12, 0, 20], tilt=20, off=[1.0, 3.4, 1.2], rot=[6, -14, 6]),
}


def cenas():
    c = {}
    # 1) abertura: montagem do logotipo com "STUDIO AI"
    s1, s2, gap = 0.56, 0.82, 0.10
    g1, w1 = shape('STUDIO', FB)
    g2, w2 = shape('AI', FB)
    glifos = [[ch, x * s1, s1] for ch, x in g1] + [[ch, w1 * s1 + gap + x * s2, s2] for ch, x in g2]
    c['abertura_logo'] = dict(BASE, tipo='logo', frames=180, lines=logo_lines(),
                              word={'glyphs': glifos, 'width': w1 * s1 + gap + w2 * s2, 'absolute': True},
                              big_threshold=0.7, word_f=[54, 82], cam_f=100, glint_f=[92, 128],
                              cam_start_off=[2.4, 3.6, 1.2], cam_start_rot=[8, -16, 14],
                              drift=[0.12, 0.45, 0.02], drift_rot=[0, 0, -1.2])
    # 2) vinhetas-título dos módulos
    for nome, m in MODULOS.items():
        s = 0.58
        c[f'titulo_{nome}'] = dict(BASE, tipo='titulo', frames=60, lines=logo_lines(),
                                   word=palavra(m['texto'], s, m['big']), big_threshold=s * 1.2,
                                   word_color=m['cor'], glow_color=m['glow'], glow_power=2.2,
                                   root_rot=m['root_rot'], tilt=m['tilt'],
                                   cam_start_off=m['off'], cam_start_rot=m['rot'], cam_f=44,
                                   word_f=[2, 24], glint_f=[22, 52], drift=[0.05, 0.25, 0.0])
    # 3) remake da vinheta ESPORTE (4:3, para comparar lado a lado com o original)
    c['remake_esporte'] = dict(BASE, tipo='titulo', frames=120, res=[1080, 810], lines=logo_lines(),
                               word=palavra('ESPORTE', 0.6, 4), big_threshold=0.7,
                               word_color=[0.10, 0.85, 0.12], glow_color=[1.0, 0.18, 0.05], glow_power=2.4,
                               root_rot=[-14, 0, 22], tilt=24, word_pos=[0.45, -0.02], word_rot=9,
                               cam_loc=[0.05, -6.7, 0.1], cam_start_off=[1.0, -1.5, 0.4], cam_start_rot=[2, -6, 4],
                               cam_f=100, word_f=[14, 40], glint_f=[46, 86], settle=10, drift=[0.0, 0.2, 0.0])
    # 4) texto em aramado que vira cromo (cena de Criação)
    c['aramado'] = dict(BASE, tipo='aramado', frames=120, res=[1280, 720], line=linha('VANGUARDA'),
                        size=1.0, cam_loc=[0, -8.2, 0.6], cam_rot=[86, 0, 0], cam_start_off=[0, 0.8, 0.2],
                        reveal_f=[22, 86], glint_f=[86, 116], turn0=-30, turn1=16)
    # 5) parede de telas da abertura
    c['parede'] = dict(BASE, tipo='parede', frames=150, atlas=str(BUILD / 'dados' / 'atlas.mp4'),
                       atlas_grid=[4, 2], atlas_frames=240, raio=9.0, linhas=5, colunas=11,
                       cam_from=[-2.5, -15.0, -1.0], cam_to=[0.0, -2.2, 0.0],
                       rot_from=[93, 0, -10], rot_to=[90, 0, 0], lens0=20, lens1=36,
                       glow_bg_color=[0.04, 0.08, 0.25], tela_brilho=1.5, motion_blur=True)
    # 6) encerramento: V arco-íris + VANGUARDA STUDIO AI
    c['final'] = dict(BASE, tipo='final', frames=180, line=linha('VANGUARDA'), line2=linha('STUDIO AI', False),
                      cam_loc=[0, -11.2, -0.42], cam_rot=[90, 0, 0], cam_start_off=[3.0, -2.0, 1.0],
                      cam_start_rot=[4, -8, 18], cam_f=110, glint_f=[100, 140], dobra=-110, escala_v=0.6, v_z=0.62,
                      drift=[0.0, 0.35, 0.0], drift_rot=[0, 0, 0])
    return c


def blender_cmd(spec_path, extra=()):
    cmd = ['blender', '-b', '--factory-startup', '-P', str(AQUI / 'blender' / 'cena.py'), '--', str(spec_path), *extra]
    if shutil.which('xvfb-run') and not os.environ.get('DISPLAY'):
        cmd = ['xvfb-run', '-a', '-s', '-screen 0 1280x720x24'] + cmd
    return cmd


def escrever_spec(nome, spec):
    d = BUILD / 'specs'
    d.mkdir(parents=True, exist_ok=True)
    p = d / f'{nome}.json'
    p.write_text(json.dumps(spec, ensure_ascii=False))
    return p


def teste(nome, quadro=None, pct=50, samples=8):
    spec = dict(cenas()[nome], pct=pct, samples=samples)
    q = spec['frames'] - 1 if quadro is None else int(quadro)
    p = escrever_spec(f'{nome}_teste', spec)
    out = BUILD / 'testes' / f'{nome}_{q:04d}.png'
    out.parent.mkdir(parents=True, exist_ok=True)
    r = subprocess.run(blender_cmd(p, ['--still', str(q), str(out)]), capture_output=True, text=True)
    if not out.exists():
        print((r.stdout + r.stderr)[-3000:])
        sys.exit('falhou')
    print(out)


def render(nomes):
    todas = cenas()
    if nomes == ['todas']:
        nomes = list(todas)
    for nome in nomes:
        spec = dict(todas[nome], out_dir=str(RENDER / nome))
        p = escrever_spec(nome, spec)
        log = RENDER / f'{nome}.log'
        log.parent.mkdir(parents=True, exist_ok=True)
        t0 = time.time()
        with open(log, 'w') as f:
            r = subprocess.run(blender_cmd(p), stdout=f, stderr=subprocess.STDOUT)
        feitos = len(list((RENDER / nome).glob('f_*.png')))
        print(f'CENA {nome}: {feitos}/{spec["frames"]} quadros em {time.time() - t0:.0f}s (código {r.returncode})',
              flush=True)
        if r.returncode != 0 or feitos < spec['frames']:
            print(open(log).read()[-3000:])
            sys.exit(1)


if __name__ == '__main__':
    acao = sys.argv[1] if len(sys.argv) > 1 else 'lista'
    if acao == 'lista':
        for k, v in cenas().items():
            print(f'{k:18s} {v["tipo"]:8s} {v["frames"]:4d} quadros {v["res"][0]}x{v["res"][1]}')
    elif acao == 'teste':
        teste(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
    elif acao == 'render':
        render(sys.argv[2:])
