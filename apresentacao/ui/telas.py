"""Gera as telas-conceito da interface do VANGUARDA STUDIO AI (HTML) para capturar com Playwright.

uso: python telas.py PASTA_SAIDA
Lê dados reais de build/ui_dados (esporte.json) e build/dados (segmentos, miniaturas).
"""
import json
import shutil
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
BUILD = RAIZ / 'build'
ASSETS = RAIZ / 'assets'
NPM = Path('/tmp/claude-0/s/893653188038/scratchpad/npm/node_modules/@fontsource')
V, A = '', ''

ICONES = {
    'Dashboard': '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/>'
                 '<rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    'Video Studio': '<rect x="2.5" y="5" width="14" height="14" rx="2"/><path d="M16.5 10l5-3v10l-5-3z"/>'
                    '<path d="M7 9.5l4 2.5-4 2.5z" fill="currentColor"/>',
    'Video Restore': '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>',
    'Video Remake': '<path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><path d="M12 12l8-4.6M12 12v9.2M12 12L4 7.4"/>',
    'Audio Studio': '<path d="M3 12h2M7 8v8M11 4v16M15 7v10M19 10v4M21 12h0"/>',
    'Vanguarda Stems': '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="currentColor"/>'
                       '<circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
    'Biblioteca de vinhetas': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 15h18M8 4v16M16 4v16"/>',
    'Histórico de projetos': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    'Configurações': '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1'
                     'M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
}
MENU = list(ICONES)


def icone(nome, tam=20):
    return (f'<svg width="{tam}" height="{tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{ICONES[nome]}</svg>')


CSS = r"""
@font-face{font-family:AG;src:url(fonts/AvantGardeBold.ttf)}
@font-face{font-family:AGD;src:url(fonts/AvantGardeDemi.ttf)}
@font-face{font-family:Inter;font-weight:400;src:url(fonts/inter-latin-400-normal.woff2)}
@font-face{font-family:Inter;font-weight:500;src:url(fonts/inter-latin-500-normal.woff2)}
@font-face{font-family:Inter;font-weight:600;src:url(fonts/inter-latin-600-normal.woff2)}
@font-face{font-family:Inter;font-weight:700;src:url(fonts/inter-latin-700-normal.woff2)}
@font-face{font-family:Mono;src:url(fonts/jetbrains-mono-latin-500-normal.woff2)}
:root{--bg:#0a0c11;--p1:#11141b;--p2:#171b24;--p3:#1e2330;--ln:#262c3a;--tx:#e8ebf2;--mu:#8b94a8;--mu2:#5d6577;
--cy:#22b8ff;--ye:#ffd23f;--gr:#2fd16b;--rd:#ff4d5e;--pu:#9b6bff;--or:#ff8a1f;
--rb:linear-gradient(90deg,#ff2a3a,#ff8a00,#ffd400,#22c55e,#00b7ff,#3b5bff,#c026d3)}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--tx);font:500 15px/1.4 Inter,sans-serif;width:1920px;overflow:hidden}
.app{display:grid;grid-template-columns:264px 1fr;min-height:1080px}
.side{background:linear-gradient(180deg,#0e1118,#0b0d13);border-right:1px solid var(--ln);padding:26px 16px;display:flex;flex-direction:column;gap:6px}
.logo{padding:4px 10px 26px}
.logo .vg{font-family:AG;font-size:31px;letter-spacing:.5px;background:linear-gradient(180deg,#fff 0%,#c9d2e3 45%,#56607a 52%,#aab4c8 70%,#fff 100%);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 2px 0 #000)}
.logo .st{font-family:AG;font-size:13px;letter-spacing:5px;background:var(--rb);-webkit-background-clip:text;color:transparent;margin-top:2px}
.mi{display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:10px;color:var(--mu);font-weight:500;font-size:15px}
.mi.on{background:linear-gradient(90deg,rgba(34,184,255,.16),rgba(34,184,255,.02));color:#fff;box-shadow:inset 3px 0 0 var(--cy)}
.mi .bd{margin-left:auto;font-size:11px;background:var(--p3);color:var(--mu);padding:2px 7px;border-radius:20px}
.sep{height:1px;background:var(--ln);margin:12px 6px}
.side .foot{margin-top:auto;padding:14px 12px;border:1px solid var(--ln);border-radius:12px;background:var(--p1);font-size:12.5px;color:var(--mu)}
.side .foot b{color:var(--tx);display:block;font-size:13.5px;margin-bottom:6px}
.bar{height:6px;background:var(--p3);border-radius:6px;overflow:hidden}.bar i{display:block;height:100%;border-radius:6px;background:var(--cy)}
.main{padding:28px 36px;display:flex;flex-direction:column;gap:22px;position:relative}
.top{display:flex;align-items:center;gap:16px}
.top h1{font:700 27px Inter;letter-spacing:-.4px}.top .sub{color:var(--mu);font-size:14px;margin-top:3px}
.search{margin-left:auto;width:360px;background:var(--p1);border:1px solid var(--ln);border-radius:10px;padding:11px 14px;color:var(--mu2);font-size:14px}
.btn{padding:11px 18px;border-radius:10px;font-weight:600;font-size:14px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);white-space:nowrap}
.btn.pr{background:linear-gradient(135deg,#22b8ff,#3b5bff);border:0;color:#fff;box-shadow:0 6px 22px rgba(34,120,255,.35)}
.badge{position:absolute;top:36px;left:50%;transform:translateX(-50%);font:700 11px Inter;letter-spacing:2px;color:#ffd23f;border:1px solid rgba(255,210,63,.5);background:rgba(255,210,63,.08);padding:6px 12px;border-radius:30px;z-index:5}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
.card{background:var(--p1);border:1px solid var(--ln);border-radius:16px;padding:18px 20px}
.card .k{color:var(--mu);font-size:13px;display:flex;align-items:center;gap:8px}.card .v{font:700 30px Inter;margin-top:8px;letter-spacing:-.5px}
.card .d{font-size:12.5px;color:var(--gr);margin-top:4px}
.grid2{display:grid;grid-template-columns:1fr 470px;gap:22px}
.pane{background:var(--p1);border:1px solid var(--ln);border-radius:16px;padding:20px}
.pane h2{font:600 16px Inter;display:flex;align-items:center;gap:10px;margin-bottom:16px}.pane h2 .r{margin-left:auto;color:var(--mu);font-weight:500;font-size:13px}
.vgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
.vc{background:var(--p2);border:1px solid var(--ln);border-radius:12px;overflow:hidden}
.vc .th{aspect-ratio:4/3;background:#000 center/cover;position:relative}.vc .th .tm{position:absolute;right:8px;bottom:8px;font:500 11.5px Mono;background:rgba(0,0,0,.75);padding:2px 6px;border-radius:5px}
.vc .bd2{padding:10px 12px}.vc .t{font-weight:600;font-size:14px}.vc .m{color:var(--mu);font-size:12px;margin-top:2px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.chip{font-size:11px;font-weight:600;padding:3px 8px;border-radius:20px;background:var(--p3);color:var(--mu)}
.chip.c{color:#7fd6ff;background:rgba(34,184,255,.12)}.chip.g{color:#6fe39b;background:rgba(47,209,107,.12)}.chip.y{color:#ffe07a;background:rgba(255,210,63,.12)}.chip.p{color:#c3a6ff;background:rgba(155,107,255,.14)}.chip.r{color:#ff98a2;background:rgba(255,77,94,.13)}
.job{padding:13px 0;border-bottom:1px solid var(--ln)}.job:last-child{border:0}
.job .t{display:flex;justify-content:space-between;font-size:14px;font-weight:600}.job .t span{color:var(--mu);font-weight:500;font-size:13px}
.job .m{color:var(--mu);font-size:12.5px;margin:3px 0 8px}
.mono{font-family:Mono}
"""


def preparar(out):
    out.mkdir(parents=True, exist_ok=True)
    f = out / 'fonts'
    f.mkdir(exist_ok=True)
    for n in ['AvantGardeBold.ttf', 'AvantGardeDemi.ttf']:
        shutil.copy(ASSETS / n, f / n)
    for w in [400, 500, 600, 700]:
        shutil.copy(NPM / 'inter' / 'files' / f'inter-latin-{w}-normal.woff2', f)
    shutil.copy(NPM / 'jetbrains-mono' / 'files' / 'jetbrains-mono-latin-500-normal.woff2', f)
    img = out / 'img'
    img.mkdir(exist_ok=True)
    for p in (BUILD / 'dados' / 'miniaturas').glob('*.jpg'):
        shutil.copy(p, img / p.name)
    for p in (BUILD / 'ui_dados').glob('*.*'):
        if p.suffix in ('.jpg', '.png'):
            shutil.copy(p, img / p.name)
    for nome in ['remake_esporte_0119.png', 'titulo_criacao_0059.png', 'titulo_analise_0059.png',
                 'titulo_restaura_0059.png', 'titulo_remake_0059.png', 'titulo_audio_0059.png', 'titulo_stems_0059.png']:
        # quadro do render final quando já existe; senão, a prévia de teste
        cena, quadro = nome[:-9], nome[-8:-4]
        final = BUILD / 'render' / cena / f'f_{quadro}.png'
        src = final if final.exists() and final.stat().st_size > 1000 else BUILD / 'testes' / nome
        if not src.exists():
            continue
        if cena == 'remake_esporte':
            # mesmo enquadramento do vídeo: recorte central de 1/1,3 (a câmera deixa margem)
            from PIL import Image
            im = Image.open(src).convert('RGB')
            w, h = im.size
            cw, ch = round(w / 1.3), round(h / 1.3)
            im.crop(((w - cw) // 2, (h - ch) // 2, (w - cw) // 2 + cw, (h - ch) // 2 + ch)).save(img / nome)
        else:
            shutil.copy(src, img / nome)
    (out / 'ui.css').write_text(CSS)


def lateral(ativo):
    itens = []
    for i, nome in enumerate(MENU):
        if i in (1, 6, 8):
            itens.append('<div class="sep"></div>')
        bd = {'Biblioteca de vinhetas': '<span class="bd">19</span>', 'Histórico de projetos': '<span class="bd">42</span>'}.get(nome, '')
        itens.append(f'<div class="mi{" on" if nome == ativo else ""}">{icone(nome)}<span>{nome}</span>{bd}</div>')
    return (f'<aside class="side"><div class="logo"><div class="vg">{V}{A}NGU{A}RD{A}</div><div class="st">STUDIO AI</div></div>'
            + ''.join(itens) +
            '<div class="foot"><b>Processamento local</b>CPU 4 núcleos · Blender · FFmpeg · ONNX'
            '<div class="bar" style="margin-top:10px"><i style="width:64%"></i></div></div></aside>')


def pagina(titulo, corpo, extra_css='', altura=1080):
    return (f'<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>{titulo}</title>'
            f'<link rel="stylesheet" href="ui.css"><style>body{{height:{altura}px}}.app{{min-height:{altura}px}}{extra_css}</style>'
            f'</head><body>{corpo}</body></html>')


def svg_onda(vals, w, h, cor, espelho=True, op=1.0):
    n = len(vals)
    m = max(vals) or 1
    pts_top, pts_bot = [], []
    for i, v in enumerate(vals):
        x = w * i / (n - 1)
        a = (v / m) * (h / 2 - 1)
        pts_top.append(f'{x:.1f},{h / 2 - a:.1f}')
        pts_bot.append(f'{x:.1f},{h / 2 + a:.1f}')
    d = 'M' + ' L'.join(pts_top) + ' L' + ' L'.join(reversed(pts_bot)) + 'Z'
    return f'<svg width="{w}" height="{h}" viewBox="0 0 {w} {h}"><path d="{d}" fill="{cor}" opacity="{op}"/></svg>'


# ------------------------------------------------------------------ Dashboard
def dashboard(seg, esp):
    vinhetas = [('Vanguarda News', 1, 'c', 'Analisada'), ('Vanguarda Esporte', 3, 'p', 'Remake 3D'),
                ('Vanguarda Serviço', 4, 'g', 'Restaurada 1080p'), ('Comunidade · Especial', 5, 'c', 'Analisada'),
                ('Verão · Inverno', 6, 'y', 'Restaurada 4K'), ('Vanguarda Vídeo', 10, 'g', 'Restaurada 1080p'),
                ('Vanguarda Mix', 14, 'r', 'Stems'), ('Vanguarda Aventura', 15, 'c', 'Analisada')]
    cards = []
    for nome, k, c, st in vinhetas:
        v = seg['vinhetas'][k]
        tm = f"{int(v['duracao'] // 60)}:{v['duracao'] % 60:05.2f}"
        cards.append(f'<div class="vc"><div class="th" style="background-image:url(img/seg_{k:02d}.jpg)"><span class="tm">{tm}</span></div>'
                     f'<div class="bd2"><div class="t">{nome}</div><div class="m">2004 · 640×480 · 29,97 qps</div>'
                     f'<div class="chips"><span class="chip {c}">{st}</span></div></div></div>')
    jobs = [('Remake 3D · Vanguarda Esporte', 'Blender · Eevee · 1920×1080 · quadro 74/120', 62, 'var(--pu)'),
            ('Restauração 4K · Inverno 2004', 'Real-ESRGAN · 3840×2160 · bloco 2/5', 38, 'var(--ye)'),
            ('Separação de faixas · Trilha Verão', 'MDX-Net · 4 faixas · WAV/FLAC', 85, 'var(--gr)'),
            ('Interpolação 60 qps · Vanguarda Mix', 'Interpolação de quadros · 3,4 s', 21, 'var(--cy)')]
    jl = ''.join(f'<div class="job"><div class="t">{t}<span>{p}%</span></div><div class="m">{m}</div>'
                 f'<div class="bar"><i style="width:{p}%;background:{c}"></i></div></div>' for t, m, p, c in jobs)
    corpo = f'''<div class="app">{lateral("Dashboard")}<main class="main"><div class="badge">CONCEITO DA INTERFACE</div>
<div class="top"><div><h1>Painel</h1><div class="sub">Acervo de vinhetas da Rede Vanguarda · sexta, 12 de dezembro</div></div>
<div class="search">Buscar vinhetas, projetos, efeitos…</div><div class="btn">Novo projeto</div><div class="btn pr">↑ Enviar vinheta</div></div>
<div class="cards">
<div class="card"><div class="k">{icone("Biblioteca de vinhetas",16)} Vinhetas no acervo</div><div class="v">{len(seg["vinhetas"])}</div><div class="d">segmentos detectados na compilação 2004</div></div>
<div class="card"><div class="k">{icone("Histórico de projetos",16)} Duração analisada</div><div class="v">{int(seg["duracao"]//60)}min{int(seg["duracao"]%60):02d}s</div><div class="d">{seg["total_cortes"]} cortes de cena identificados</div></div>
<div class="card"><div class="k">{icone("Video Remake",16)} Renders em andamento</div><div class="v">4</div><div class="d" style="color:var(--cy)">tempo restante estimado: 38 min</div></div>
<div class="card"><div class="k">{icone("Video Restore",16)} Versões geradas</div><div class="v">27</div><div class="d">1080p · 2K · 4K · 60 qps</div></div></div>
<div class="grid2"><div class="pane"><h2>Vinhetas recentes<span class="r">Ver biblioteca →</span></h2><div class="vgrid">{"".join(cards)}</div></div>
<div class="pane"><h2>Fila de processamento<span class="r">4 tarefas</span></h2>{jl}
<h2 style="margin-top:22px">Atividade</h2>
<div class="job"><div class="m" style="margin:0">✔ Relatório de análise gerado · <b style="color:var(--tx)">Vanguarda Esporte</b> · há 3 min</div></div>
<div class="job"><div class="m" style="margin:0">✔ Áudio restaurado (WAV 48 kHz) · <b style="color:var(--tx)">Trilha Verão</b> · há 12 min</div></div>
<div class="job"><div class="m" style="margin:0">✔ Vinheta enviada · <b style="color:var(--tx)">Vinhetas_2004.mp4</b> · {len(seg["vinhetas"])} projetos criados</div></div>
</div></div></main></div>'''
    return pagina('Dashboard', corpo)


# ------------------------------------------------------------------ Stems
def stems(esp):
    cores = {'Bateria': '#ff4d5e', 'Baixo': '#ffd23f', 'Sintetizadores': '#22b8ff', 'Orquestra / Metais': '#9b6bff',
             'Efeitos': '#2fd16b'}
    W = 1180
    trilhas = []
    for i, (nome, vals) in enumerate(esp['faixas'].items()):
        c = cores[nome]
        mute = ' on' if nome == 'Efeitos' else ''
        solo = ' on' if nome == 'Sintetizadores' else ''
        vol = [82, 70, 90, 64, 40][i]
        op = 0.35 if nome == 'Efeitos' else 1.0
        trilhas.append(f'''<div class="tr"><div class="hd"><div class="nm"><i style="background:{c}"></i>{nome}</div>
<div class="ctl"><span class="ms{mute}">M</span><span class="ms s{solo}">S</span>
<div class="vol"><div class="vb"><i style="width:{vol}%;background:{c}"></i></div><span class="mono">{vol - 100 if vol < 100 else 0} dB</span></div>
<span class="dl">↓</span></div></div>
<div class="wv">{svg_onda(vals, W, 110, c, op=op)}</div></div>''')
    css = '''.tp{display:flex;align-items:center;gap:18px;background:var(--p1);border:1px solid var(--ln);border-radius:16px;padding:16px 20px}
.tp .play{width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#22b8ff,#3b5bff);display:grid;place-items:center;font-size:20px;color:#fff;box-shadow:0 6px 20px rgba(34,120,255,.4)}
.tp .tm{font:500 22px Mono}.tp .tm span{color:var(--mu);font-size:16px}
.tp .info{margin-left:12px}.tp .info b{display:block;font-size:16px}.tp .info span{color:var(--mu);font-size:13px}
.tp .r{margin-left:auto;display:flex;gap:10px}
.mix{background:var(--p1);border:1px solid var(--ln);border-radius:16px;padding:8px 0;position:relative}
.ruler{display:flex;justify-content:space-between;margin:0 24px 0 404px;padding:8px 0;color:var(--mu2);font:500 11px Mono;border-bottom:1px solid var(--ln)}
.tr{display:grid;grid-template-columns:380px 1fr;align-items:center;border-bottom:1px solid var(--ln);height:136px}.tr:last-child{border:0}
.tr .hd{padding:0 22px;display:flex;flex-direction:column;gap:12px}.tr .nm{font-weight:600;font-size:16px;display:flex;align-items:center;gap:10px}.tr .nm i{width:12px;height:12px;border-radius:3px}
.ctl{display:flex;align-items:center;gap:8px}.ms{width:30px;height:28px;border-radius:7px;background:var(--p3);display:grid;place-items:center;font-weight:700;font-size:12.5px;color:var(--mu)}
.ms.on{background:#ff4d5e;color:#fff}.ms.s.on{background:#ffd23f;color:#111}
.vol{display:flex;align-items:center;gap:8px;margin-left:6px}.vb{width:150px;height:6px;border-radius:6px;background:var(--p3);overflow:hidden}.vb i{display:block;height:100%}
.vol span{font-size:12px;color:var(--mu);width:46px}.dl{margin-left:auto;width:30px;height:28px;border-radius:7px;background:var(--p3);display:grid;place-items:center;color:var(--tx)}
.wv{padding:0 24px 0 4px}.ph{position:absolute;top:0;bottom:0;left:calc(404px + 1180px * .43);width:2px;background:#fff;box-shadow:0 0 12px #fff}
.ph:before{content:"";position:absolute;top:0;left:-6px;border:7px solid transparent;border-top-color:#fff}'''
    regua = ''.join(f'<span>0:{s:02d}</span>' for s in range(0, 22, 3))
    corpo = f'''<div class="app">{lateral("Vanguarda Stems")}<main class="main"><div class="badge">CONCEITO DA INTERFACE</div>
<div class="top"><div><h1>Vanguarda Stems</h1><div class="sub">Separação de instrumentos · cada elemento sonoro em uma faixa independente</div></div>
<div class="btn" style="margin-left:auto">Exportar WAV</div><div class="btn">Exportar FLAC</div><div class="btn pr">↓ Baixar todas as faixas</div></div>
<div class="tp"><div class="play">❚❚</div><div class="tm">0:09.24 <span>/ 0:21.52</span></div>
<div class="info"><b>Trilha · Vanguarda (abertura 2004)</b><span>44,1 kHz · estéreo · 5 faixas separadas · modelo: MDX-Net</span></div>
<div class="r"><div class="btn">↺ Loop</div><div class="btn">Tom: original</div><div class="btn">Velocidade: 1,0×</div></div></div>
<div class="mix"><div class="ruler">{regua}</div>{"".join(trilhas)}<div class="ph"></div></div>
</main></div>'''
    return pagina('Vanguarda Stems', corpo, css)


# ------------------------------------------------------------------ Página da vinheta
def pagina_vinheta(esp, seg):
    tira = ''.join(f'<div class="fr" style="background-image:url(img/tira_{i:02d}.jpg)"></div>' for i in range(8))
    cores = ''.join(f'<div class="sw"><i style="background:{c["hex"]}"></i><span class="mono">{c["hex"]}</span><em>{c["pct"]}%</em></div>'
                    for c in esp['cores'])
    onda = svg_onda(esp['onda_vinheta'], 1440, 70, '#22b8ff')
    css = '''.hdr{display:flex;gap:26px;align-items:flex-end}.crumb{color:var(--mu);font-size:13px;margin-bottom:6px}
.tabs{display:flex;gap:6px;border-bottom:1px solid var(--ln)}.tab{padding:12px 16px;color:var(--mu);font-weight:600;font-size:14px}.tab.on{color:#fff;box-shadow:inset 0 -2px 0 var(--cy)}
.row{display:grid;gap:22px}.r2{grid-template-columns:1.25fr 1fr}.r3{grid-template-columns:repeat(3,1fr)}
.player{border-radius:14px;overflow:hidden;background:#000;position:relative;aspect-ratio:4/3}.player img{width:100%;height:100%;object-fit:cover;display:block}
.player .ctrl{position:absolute;left:0;right:0;bottom:0;padding:14px 16px;background:linear-gradient(transparent,rgba(0,0,0,.85));display:flex;align-items:center;gap:12px;font:500 13px Mono}
.player .ctrl .bar{flex:1}.lab{position:absolute;top:12px;left:12px;font:700 11px Inter;letter-spacing:1.5px;background:rgba(0,0,0,.7);padding:5px 9px;border-radius:6px}
.kv{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.kv div{background:var(--p2);border:1px solid var(--ln);border-radius:12px;padding:12px 14px}
.kv span{color:var(--mu);font-size:12px;display:block}.kv b{font-size:19px;font-weight:700}
.sw{display:flex;align-items:center;gap:10px;padding:6px 0}.sw i{width:26px;height:26px;border-radius:7px;border:1px solid var(--ln)}.sw span{font-size:13px}.sw em{margin-left:auto;color:var(--mu);font-style:normal;font-size:13px}
.film{display:flex;gap:4px;overflow:hidden;border-radius:10px}.fr{flex:1;aspect-ratio:4/3;background:#000 center/cover}
.tl{position:relative;margin-top:10px}.mk{position:absolute;top:-6px;bottom:-6px;width:2px;background:var(--ye)}
.ba{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ba div{border-radius:10px;overflow:hidden;position:relative;aspect-ratio:4/3;background:#000 center/cover}
.ver{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--ln);font-size:14px}.ver:last-child{border:0}.ver b{width:42px}.ver span{color:var(--mu);font-size:12.5px;margin-left:auto}
.dls{display:flex;flex-wrap:wrap;gap:10px}.prompt{background:var(--p2);border:1px solid var(--ln);border-radius:12px;padding:14px;font-size:14px;line-height:1.5;color:#cfd6e4}'''
    corpo = f'''<div class="app">{lateral("Biblioteca de vinhetas")}<main class="main"><div class="badge">CONCEITO DA INTERFACE</div>
<div class="hdr"><div><div class="crumb">Biblioteca › 2004 › Projeto #04</div><h1 style="font:700 30px Inter">Vanguarda Esporte <span style="color:var(--mu);font-weight:500">· 2004</span></h1></div>
<div class="btn" style="margin-left:auto">Duplicar projeto</div><div class="btn pr">Recriar em 3D</div></div>
<div class="tabs"><div class="tab on">Visão geral</div><div class="tab">Análise</div><div class="tab">Restauração</div><div class="tab">Modificações</div><div class="tab">Áudio</div><div class="tab">Faixas</div><div class="tab">Versões</div></div>
<div class="row r2"><div class="pane"><h2>Vídeo original<span class="r">640×480 · 29,97 qps · {esp["duracao"]:.2f} s</span></h2>
<div class="player"><img src="img/esporte_quadro.png"><span class="lab">ORIGINAL 2004</span><div class="ctrl">▶ 0:02.80<div class="bar"><i style="width:81%"></i></div>0:03.44</div></div></div>
<div class="pane"><h2>Análise completa<span class="r">relatório gerado</span></h2>
<div class="kv"><div><span>Duração</span><b>{esp["duracao"]:.2f} s</b></div><div><span>Cortes de cena</span><b>0</b></div><div><span>Loudness</span><b>{esp["lufs"]} LUFS</b></div>
<div><span>Resolução</span><b>640×480</b></div><div><span>Pico de áudio</span><b>{esp["pico_db"]} dB</b></div><div><span>Borda analógica</span><b>13 px</b></div></div>
<h2 style="margin:18px 0 8px">Cores dominantes</h2>{cores}
<h2 style="margin:16px 0 10px">Efeitos identificados</h2><div class="chips"><span class="chip c">Texto metálico 3D</span><span class="chip g">Palavra atravessada</span><span class="chip r">Halo de brilho</span><span class="chip y">Rotação de câmera</span><span class="chip p">Letra destacada</span><span class="chip">Fundo preto</span></div></div></div>
<div class="pane"><h2>Linha do tempo<span class="r">quadros · eventos-chave · trilha</span></h2><div class="film">{tira}</div>
<div class="tl">{onda}<div class="mk" style="left:12%"></div><div class="mk" style="left:58%"></div></div></div>
<div class="row r3"><div class="pane"><h2>Restauração<span class="r">Real-ESRGAN · 4×</span></h2><div class="ba"><div style="background-image:url(img/esporte_antes.png)"><span class="lab">ANTES</span></div><div style="background-image:url(img/esporte_depois.png)"><span class="lab">DEPOIS</span></div></div>
<div class="chips" style="margin-top:12px"><span class="chip c">Ruído −62%</span><span class="chip c">Nitidez</span><span class="chip c">Cor</span><span class="chip c">1440×1080</span></div>
<div class="ver"><b style="width:auto">Corte</b><span style="margin-left:auto">borda analógica 13 px</span></div><div class="ver"><b style="width:auto">Modelo</b><span style="margin-left:auto">realesr-animevideov3 · ONNX</span></div><div class="ver"><b style="width:auto">Saída</b><span style="margin-left:auto">1080p · 2K · 4K · 60 qps</span></div></div>
<div class="pane"><h2>Modificações</h2><div class="prompt">“Recrie esta vinheta em animação 3D, mantendo a identidade visual original, melhorando os reflexos, iluminação, materiais e movimentos.”</div>
<div class="chips" style="margin-top:12px"><span class="chip p">Blender · Eevee</span><span class="chip p">1080p</span><span class="chip g">Concluído</span></div>
<div class="ver"><b style="width:auto">Reflexos</b><span style="margin-left:auto">cromo PBR · mundo de estúdio</span></div><div class="ver"><b style="width:auto">Iluminação</b><span style="margin-left:auto">3 luzes de área + varredura</span></div><div class="ver"><b style="width:auto">Movimentos</b><span style="margin-left:auto">câmera suavizada · desfoque de movimento</span></div><div class="ver"><b style="width:auto">Fonte</b><span style="margin-left:auto">ITC Avant Garde · V e A especiais</span></div></div>
<div class="pane"><h2>Vídeo recriado<span class="r">v3</span></h2><div class="player" style="aspect-ratio:4/3"><img src="img/remake_esporte_0119.png"><span class="lab">RECRIAÇÃO 3D</span></div></div></div>
<div class="row r3"><div class="pane"><h2>Áudio restaurado<span class="r">WAV · FLAC</span></h2>{svg_onda(esp["onda_vinheta"], 470, 64, "#2fd16b")}
<div class="chips" style="margin-top:10px"><span class="chip g">Ruído removido</span><span class="chip g">Loudness −14 LUFS</span></div></div>
<div class="pane"><h2>Faixas separadas</h2>{"".join(f'<div class="sw"><i style="background:{c}"></i><span>{n}</span><em>↓ WAV</em></div>' for n, c in [("Bateria", "#ff4d5e"), ("Baixo", "#ffd23f"), ("Sintetizadores", "#22b8ff"), ("Orquestra / Metais", "#9b6bff")])}</div>
<div class="pane"><h2>Histórico de versões</h2><div class="ver"><b>v3</b>Recriação 3D · reflexos aprimorados<span>hoje 16:42</span></div><div class="ver"><b>v2</b>Restauração 1080p<span>hoje 15:10</span></div><div class="ver"><b>v1</b>Original importado<span>hoje 14:58</span></div></div></div>
<div class="pane"><h2>Downloads</h2><div class="dls"><div class="btn">↓ Original.mp4</div><div class="btn">↓ Restaurado_1080p.mp4</div><div class="btn">↓ Restaurado_4K.mp4</div><div class="btn">↓ Recriacao_3D.mp4</div><div class="btn">↓ Audio_restaurado.wav</div><div class="btn">↓ Audio_restaurado.flac</div><div class="btn">↓ Faixas.zip</div><div class="btn pr">↓ Relatório completo (PDF)</div></div></div>
</main></div>'''
    return pagina('Vanguarda Esporte', corpo, css, altura=2160)


# ------------------------------------------------------------------ Geração (Video Studio)
def geracao():
    nomes = [('titulo_analise_0059.png', 'ANÁLISE · 1080p'), ('titulo_restaura_0059.png', 'RESTAURA · 1080p'),
             ('titulo_remake_0059.png', 'REMAKE · 1080p'), ('titulo_audio_0059.png', 'ÁUDIO · 1080p'),
             ('titulo_stems_0059.png', 'STEMS · 1080p')]
    recentes = ''.join(f'<div class="rc"><div class="im" style="background-image:url(img/{n})"></div><span>{t}</span></div>' for n, t in nomes)
    css = '''.rec{display:grid;grid-template-columns:repeat(5,1fr);gap:14px}.rc .im{aspect-ratio:16/9;border-radius:10px;background:#000 center/cover;border:1px solid var(--ln)}.rc span{display:block;margin-top:8px;font-size:12.5px;color:var(--mu);font-weight:600}
.vs{display:grid;grid-template-columns:1fr 520px;gap:22px}.pv{border-radius:14px;overflow:hidden;position:relative;background:#000;aspect-ratio:16/9}
.pv img{width:100%;height:100%;object-fit:cover}.pv .lab{position:absolute;top:14px;left:14px;font:700 11px Inter;letter-spacing:1.5px;background:rgba(0,0,0,.7);padding:6px 10px;border-radius:6px}
.prompt{background:var(--p2);border:1px solid var(--ln);border-radius:12px;padding:16px;font-size:15px;line-height:1.55;color:#dfe5f0;min-height:120px}
.opt{display:grid;grid-template-columns:130px 1fr;align-items:center;gap:10px;margin-top:14px}.opt>span{color:var(--mu);font-size:13.5px}
.seg{display:flex;background:var(--p2);border:1px solid var(--ln);border-radius:10px;padding:3px}.seg b{flex:1;text-align:center;padding:8px 0;border-radius:8px;font-size:13.5px;color:var(--mu);font-weight:600}.seg b.on{background:var(--p3);color:#fff;box-shadow:inset 0 0 0 1px #3a4357}
.eng{display:flex;gap:10px;margin-top:16px}.eng div{flex:1;background:var(--p2);border:1px solid var(--ln);border-radius:12px;padding:12px;text-align:center;font-weight:600}.eng div span{display:block;color:var(--mu);font-size:12px;font-weight:500;margin-top:2px}
.rend{margin-top:16px;background:var(--p2);border:1px solid var(--ln);border-radius:12px;padding:14px}.rend .t{display:flex;justify-content:space-between;font-weight:600;margin-bottom:10px}.rend .t span{color:var(--cy)}'''
    corpo = f'''<div class="app">{lateral("Video Studio")}<main class="main"><div class="badge">CONCEITO DA INTERFACE</div>
<div class="top"><div><h1>Video Studio</h1><div class="sub">Criação de vídeos a partir de descrições · animações 2D e 3D</div></div><div class="btn" style="margin-left:auto">Usar referência</div><div class="btn pr">✦ Gerar vídeo</div></div>
<div class="vs"><div class="pane"><div class="pv"><img src="img/titulo_criacao_0059.png"><span class="lab">PRÉVIA · QUADRO 59/60</span></div>
<div class="rend"><div class="t">Renderizando no Blender (Eevee)<span>72% · quadro 43/60 · faltam ~2 min</span></div><div class="bar"><i style="width:72%"></i></div></div></div>
<div class="pane"><h2>Descrição</h2><div class="prompt">Texto metálico 3D “VANGUARDA” em cromo, com a palavra CRIAÇÃO em amarelo atravessando o logotipo, halo vermelho, fundo preto, câmera girando suavemente e um brilho de luz passando pelas letras.</div>
<div class="opt"><span>Resolução</span><div class="seg"><b>720p</b><b class="on">1080p</b><b>2K</b><b>4K</b></div></div>
<div class="opt"><span>Proporção</span><div class="seg"><b class="on">16:9</b><b>4:3</b><b>9:16</b><b>1:1</b></div></div>
<div class="opt"><span>Duração</span><div class="seg"><b>2 s</b><b class="on">5 s</b><b>10 s</b><b>30 s</b></div></div>
<div class="opt"><span>Qualidade</span><div class="seg"><b>Rascunho</b><b class="on">Padrão</b><b>Alta</b></div></div>
<div class="opt"><span>Formato</span><div class="seg"><b class="on">MP4</b><b>MOV</b><b>WebM</b><b>PNG</b></div></div>
<div class="eng"><div>Blender<span>3D · Eevee/Cycles</span></div><div>Python<span>cenas e animação</span></div><div>FFmpeg<span>codificação</span></div></div></div></div>
<div class="pane"><h2>Gerações recentes<span class="r">todas renderizadas no Blender</span></h2><div class="rec">{recentes}</div></div>
</main></div>'''
    return pagina('Video Studio', corpo, css)


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else BUILD / 'ui'
    preparar(out)
    seg = json.loads((BUILD / 'dados' / 'segmentos.json').read_text())
    esp = json.loads((BUILD / 'ui_dados' / 'esporte.json').read_text())
    (out / 'dashboard.html').write_text(dashboard(seg, esp))
    (out / 'stems.html').write_text(stems(esp))
    (out / 'pagina.html').write_text(pagina_vinheta(esp, seg))
    (out / 'geracao.html').write_text(geracao())
    print('ok', out)


if __name__ == '__main__':
    main()
