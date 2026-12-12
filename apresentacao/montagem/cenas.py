"""Cenas do vídeo de apresentação do VANGUARDA STUDIO AI.

Cada cena recebe o quadro (float32 H×W×3) e o tempo local em segundos, contado a partir
do início da sua seção em roteiro.SECOES."""
import functools
import json
import math
import os

import cv2
import numpy as np

import comp as C
import roteiro as RT
from comp import W, H, FPS, prog, eo3, eio, eoback, entra_sai

B = C.BUILD
TESTES = os.path.join(B, 'testes')
CLIPES = os.path.join(B, 'montagem', 'clipes')
UI = os.path.join(B, 'ui')

BRANCO = (0.93, 0.95, 0.98)
TX = C.cor('#e8ebf2')
MU = C.cor('#8b94a8')
CY = C.cor('#22b8ff')
BG = C.cor('#07090d')
VERDE = (0.30, 0.86, 0.48)
ESTADO = {'t': 0.0}   # tempo global do quadro (para pulsar no ritmo da música)


def seq3d(nome, n, tam=(W, H)):
    return C.Seq(os.path.join(B, 'render', nome), n, tam, teste=(TESTES, nome))


def clipe(nome, n, tam=None):
    return C.Seq(os.path.join(CLIPES, nome), n, tam)


MOD = {
    'criacao': dict(n='01', titulo='CRIAÇÃO DE VÍDEOS POR IA', c=(1.0, 0.78, 0.05), g=(1.0, 0.25, 0.03)),
    'analise': dict(n='02', titulo='UPLOAD E ANÁLISE AUTOMÁTICA', c=(0.32, 0.62, 1.0), g=(0.15, 0.75, 1.0)),
    'restaura': dict(n='03', titulo='RESTAURAÇÃO DE VÍDEOS', c=(1.0, 0.56, 0.10), g=(1.0, 0.85, 0.30)),
    'remake': dict(n='04', titulo='MODIFICAÇÃO E RECRIAÇÃO', c=(0.70, 0.46, 1.0), g=(0.95, 0.45, 1.0)),
    'audio': dict(n='05', titulo='AUDIO STUDIO', c=(1.0, 0.28, 0.28), g=(1.0, 0.45, 0.20)),
    'stems': dict(n='06', titulo='VANGUARDA STEMS', c=(0.15, 0.75, 0.95), g=(0.62, 0.35, 0.95), arco=True),
}
NAV = [('criacao', 'CRIAÇÃO'), ('analise', 'ANÁLISE'), ('restaura', 'RESTAURA'),
       ('remake', 'REMAKE'), ('audio', 'ÁUDIO'), ('stems', 'STEMS')]

TIT = {k: seq3d(f'titulo_{k}', 60) for k in MOD}
PAREDE = seq3d('parede', 150)
LOGO = seq3d('abertura_logo', 180)
FINAL = seq3d('final', 180)
ARAMADO = seq3d('aramado', 120, (1024, 576))
REMAKE = seq3d('remake_esporte', 120, (1061, 796))   # 1,3× o player, para o recorte central


def remake_quadro(i):
    """Recriação 3D enquadrada como o original (a câmera do render deixa margem em volta)."""
    return REMAKE.quadro(i)[92:92 + 612, 122:122 + 816]


# ------------------------------------------------------------------ utilidades
def zoom(img, esc, cx=None, cy=None):
    h, w = img.shape[:2]
    cx = w / 2 if cx is None else cx
    cy = h / 2 if cy is None else cy
    M = np.float32([[esc, 0, (1 - esc) * cx], [0, esc, (1 - esc) * cy]])
    return cv2.warpAffine(img, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def pulso():
    """0..1 no início de cada tempo da música, decaindo rápido."""
    return math.exp(-(ESTADO['t'] % RT.TEMPO) / 0.13)


def barra_arco(w, h=2):
    w = max(1, int(w))
    return C.sprite(C.gradiente_h(w, h), np.ones((h, w), np.float32))


def chave_keys(t, keys):
    """Interpolação suave entre (tempo, valor)."""
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            return v0 + (v1 - v0) * eio((t - t0) / (t1 - t0))
    return keys[-1][1]


def check(q, x, y, c, op, tam=36, feito=True):
    """Ícone quadrado com sinal de visto."""
    C.colar(q, C.ret(tam, tam, tam // 4, (*c, 0.16 if feito else 0.05), (*c, 0.45 if feito else 0.18)), x, y, op)
    if feito:
        s = tam / 36
        C.linha(q, (x + 10 * s, y + 19 * s), (x + 16 * s, y + 25 * s), c, 2.6 * s, op)
        C.linha(q, (x + 16 * s, y + 25 * s), (x + 27 * s, y + 12 * s), c, 2.6 * s, op)


def item(q, x, y, txt, c, t, t0, tam=23, larg=None):
    k = eo3(prog(t, t0, 0.4))
    if k <= 0:
        return
    dx = (1 - k) * 26
    check(q, x + dx, y, c, k)
    C.escrever(q, txt, x + 54 + dx, y + 4, 'inter-m', tam, TX, k)


def pilula(q, x, y, txt, c, op, tam=16, nome='inter-sb', alinhar='esq', preench=None, borda=True):
    w = int(C.largura(txt, nome, tam)) + 2 * int(tam * 0.9)
    h = int(tam * 2.1)
    if alinhar == 'centro':
        x -= w / 2
    elif alinhar == 'dir':
        x -= w
    pf = preench or (*c, 0.14)
    C.colar(q, C.ret(w, h, h // 2, pf, (*c, 0.5) if borda else None), int(x), int(y), op)
    C.escrever(q, txt, int(x) + int(tam * 0.9), int(y) + (h - C.altura_linha(nome, tam)) // 2, nome, tam, TX, op)
    return w


# ------------------------------------------------------------------ fundos
@functools.lru_cache(maxsize=8)
def base_titulo(mod):
    img = TIT[mod].quadro(59).copy()
    return img, C.desfocar(img, 40)


def fundo_modulo(q, mod, tc, dur):
    """Fundo do conteúdo de um módulo: a vinheta-título desfoca e escurece."""
    img, borr = base_titulo(mod)
    k = eo3(prog(tc, 0, 0.7))
    esc = 1.0 + 0.06 * k + 0.035 * prog(tc, 0, dur)
    src = borr if k >= 1 else img * (1 - k) + borr * k
    M = np.float32([[esc, 0, (1 - esc) * W / 2], [0, esc, (1 - esc) * H / 2]])
    cv2.warpAffine(src, M, (W, H), dst=q, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    q *= 1 - 0.76 * k
    m = MOD[mod]
    p = pulso() * k
    g = C.brilho_radial(1300, 1300, tuple(m['g']))
    C.colar(q, g, -420, 280, 0.09 + 0.05 * p, 'add')
    g2 = C.brilho_radial(1100, 1100, tuple(m['c']))
    C.colar(q, g2, 1250, -520, 0.07 + 0.04 * p, 'add')
    q *= C.vinheta()


def fundo_escuro(q, t, cores=((0.13, 0.45, 1.0), (0.62, 0.25, 1.0)), forca=0.11):
    q[:] = BG
    for i, c in enumerate(cores):
        a = t * 0.22 + i * math.pi
        x = W / 2 + math.cos(a) * 560
        y = H / 2 + math.sin(a * 0.8) * 250
        C.colar(q, C.brilho_radial(1200, 1200, tuple(c)), int(x - 600), int(y - 600), forca * (1 + 0.25 * pulso()), 'add')
    q *= C.vinheta()


def hud(q, mod, op):
    if op <= 0:
        return
    m = MOD[mod]
    arco = m.get('arco', False)
    C.escrever(q, f'MÓDULO {m["n"]}', 96, 58, 'mono-b', 16, m['c'], op, track=5, arco=arco)
    C.escrever(q, m['titulo'], 96, 84, 'ag', 32, BRANCO, op)
    x = 1824
    for chave, rot in reversed(NAV):
        w = C.largura(rot, 'ag', 15, 3)
        ativo = chave == mod
        mc = MOD[chave]
        C.escrever(q, rot, x - w, 70, 'ag', 15, mc['c'] if ativo else (1, 1, 1), op * (1 if ativo else 0.30),
                   track=3, arco=ativo and mc.get('arco', False))
        if ativo:
            spr = barra_arco(w, 3) if mc.get('arco') else C.ret(int(w), 3, 1, (*mc['c'], 1))
            C.colar(q, spr, int(x - w), 96, op)
        x -= w + 30


def titulo_ou_none(q, mod, t):
    """Vinheta-título nos 2 primeiros segundos da seção."""
    if t < RT.DUR_TITULO:
        q[:] = TIT[mod].quadro(t * FPS)
        return True
    return False


def saida(t, dur, d=0.35):
    return 1 - prog(t, dur - d, d)


# ------------------------------------------------------------------ 0:00 abertura
SUBTITULO = 'Plataforma inteligente de criação, restauração e recriação de vídeos e músicas'


@functools.lru_cache(maxsize=1)
def mascara_clarao():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    sig = 0.28 * W
    return np.exp(-((xx - W / 2) ** 2 + (yy - H / 2) ** 2) / (2 * sig * sig)).astype(np.float32)


def cena_abertura(q, t):
    if t < RT.LOGO_INICIO:
        q[:] = PAREDE.quadro(t * FPS)
        q *= eo3(prog(t, 0, 1.2))
        k = prog(t, 4.45, 0.55)
        if k > 0:
            q += (1 - q) * (k ** 2.2) * 0.92
        return
    tl = t - RT.LOGO_INICIO
    f = tl * FPS
    img = LOGO.quadro(min(f, 179))
    if f > 179:
        img = zoom(img, 1 + 0.012 * (tl - 179 / FPS))
    q[:] = img
    if tl < 0.65:
        # o render do logo começa preto (as letras vêm de fora do quadro): o branco total some
        # depressa e fica um brilho radial no centro, que se apaga enquanto as letras entram
        g = np.exp(-tl / 0.06)
        b = 0.55 * np.exp(-tl / 0.16) * (1 - prog(tl, 0.35, 0.3))
        q += (1 - q) * np.minimum(1.0, g + b * mascara_clarao())[..., None]
    op = entra_sai(t, 8.5, 12.0, 0.8, 0.5)
    k = eo3(prog(t, 8.5, 0.8))
    C.escrever(q, SUBTITULO, W / 2, 948 + (1 - k) * 16, 'inter-m', 32, (0.86, 0.89, 0.95), op, 'centro')
    lw = 600 * eo3(prog(t, 8.3, 1.0))
    if lw > 2:
        C.colar(q, barra_arco(lw, 2), int(W / 2 - lw / 2), 930, entra_sai(t, 8.3, 12.0, 0.3, 0.5))


# ------------------------------------------------------------------ 0:12 o projeto
CARDS = [
    dict(n='01', verbo='CRIAR', desc='Vídeos e animações 2D e 3D a partir de descrições em texto', mod='criacao'),
    dict(n='02', verbo='ANALISAR', desc='Cada vinheta enviada vira um projeto com relatório completo', mod='analise'),
    dict(n='03', verbo='RESTAURAR', desc='Imagem e som de materiais antigos, com upscale até 4K', mod='restaura'),
    dict(n='04', verbo='RECRIAR', desc='Novas versões em vídeo que mantêm a identidade original', mod='remake'),
]
CW, CH, CI = 380, 446, 214


@functools.lru_cache(maxsize=8)
def imagem_card(i):
    if i == 0:
        img = ARAMADO.quadro(62)
        img = cv2.resize(img, (CW, CI), interpolation=cv2.INTER_AREA)
    elif i == 1:
        img = np.zeros((CI, CW, 3), np.float32)
        img[:] = (0.03, 0.04, 0.06)
        for j, s in enumerate((3, 6, 10)):
            th = C.imagem(os.path.join(B, 'dados', 'miniaturas', f'seg_{s:02d}.jpg'), (124, 93))
            img[8:101, 4 + j * 126:128 + j * 126] = th
        onda = np.load(os.path.join(B, 'dados', 'forma_onda.npy'))
        vals = onda[: len(onda) // 3]
        xs = np.linspace(0, len(vals) - 1, CW).astype(int)
        v = vals[xs] / max(1e-6, vals.max())
        q = img
        for x in range(CW):
            a = int(v[x] * 46)
            q[160 - a:160 + a + 1, x] = q[160 - a:160 + a + 1, x] * 0.2 + np.array(CY) * 0.8
        for x in (128, 254):
            q[4:206, x - 1:x + 1] = CY
    elif i == 2:
        a = C.imagem(os.path.join(B, 'ui_dados', 'esporte_antes.png'), (CW, 285))
        d = C.imagem(os.path.join(B, 'ui_dados', 'esporte_depois.png'), (CW, 285))
        img = a.copy()
        img[:, CW // 2:] = d[:, CW // 2:]
        img[:, CW // 2 - 1:CW // 2 + 1] = 1.0
        img = img[35:35 + CI]
    else:
        img = remake_quadro(119)
        h = int(img.shape[1] * CI / CW)
        y0 = (img.shape[0] - h) // 2
        img = cv2.resize(img[y0:y0 + h], (CW, CI), interpolation=cv2.INTER_AREA)
    m = C.mascara_ret(CW, CI + 18, 18)[:CI]
    return C.sprite(np.clip(img, 0, 1), m)


def card(q, x, y, i, op):
    cd = CARDS[i]
    m = MOD[cd['mod']]
    C.painel(q, x, y, CW, CH, op, r=18)
    C.colar(q, imagem_card(i), x, y, op)
    C.escrever(q, cd['n'], x + 26, y + CI + 22, 'mono-b', 15, m['c'], op, track=3)
    C.escrever(q, cd['verbo'], x + 24, y + CI + 46, 'agb', 44, m['c'], op, brilho=0.5, brilho_c=m['g'], sigma=12)
    for j, ln in enumerate(C.quebrar(cd['desc'], 'inter', 21, CW - 52)):
        C.escrever(q, ln, x + 26, y + CI + 112 + j * 30, 'inter', 21, (0.74, 0.78, 0.86), op)


def cena_projeto(q, t):
    fundo_escuro(q, t)
    k1 = eo3(prog(t, 0.25, 0.6))
    C.escrever(q, 'O PROJETO', W / 2, 136 + (1 - k1) * 14, 'mono-b', 17, CY, k1, 'centro', track=6)
    k2 = eo3(prog(t, 0.45, 0.7))
    C.escrever(q, 'Uma plataforma audiovisual inteligente', W / 2, 170 + (1 - k2) * 18, 'ag', 60, BRANCO, k2, 'centro')
    k3 = eo3(prog(t, 0.85, 0.7))
    for i, ln in enumerate(['para vídeos, animações 2D e 3D, restauração de materiais antigos',
                            'e recriação das vinhetas da Rede Vanguarda']):
        C.escrever(q, ln, W / 2, 262 + i * 40 + (1 - k3) * 14, 'inter', 27, (0.72, 0.77, 0.86), k3, 'centro')
    total = 4 * CW + 3 * 32
    for i in range(4):
        t0 = 2.0 + 0.5 * i
        k = prog(t, t0, 0.6)
        if k <= 0:
            continue
        e = eoback(k, 1.2)
        op = eo3(prog(t, t0, 0.35))
        x = (W - total) // 2 + i * (CW + 32)
        card(q, x, int(410 + (1 - e) * 70), i, op)
    # frase de fechamento da cena
    k4 = eo3(prog(t, 5.0, 0.7))
    C.escrever(q, 'vídeos  •  animações  •  trilhas  •  acervo', W / 2, 908 + (1 - k4) * 10, 'mono', 17, MU, k4, 'centro', track=4)


# ------------------------------------------------------------------ 0:22 criação
PROMPT_CRIACAO = ('Texto 3D cromado “VANGUARDA” que surge em aramado neon e vira metal, '
                  'com a câmera girando e um brilho passando pelas letras')
RECURSOS_CRIACAO = ['Vídeos a partir de descrições em texto', 'Animações 2D e 3D', 'Recriação com referências enviadas',
                    'Movimentos de câmera', 'Iluminação e reflexos', 'Textos metálicos 3D', 'Cenários e ambientes',
                    'Transições cinematográficas', 'Diferentes resoluções', 'Exportação em MP4']


def digitar(q, txt, x, y, larg, nome, tam, c, t, t0, dur, op, entrelinha=1.35, cursor=True):
    """Digita o texto já quebrado em linhas fixas (as palavras não pulam de linha)."""
    linhas = C.quebrar(txt, nome, tam, larg)
    n = int(len(txt) * prog(t, t0, dur))
    lh = int(tam * entrelinha)
    cont = 0
    cx, cy = x, y
    for i, ln in enumerate(linhas):
        vis = ln[:max(0, n - cont)]
        cont += len(ln) + 1
        if vis:
            C.escrever(q, vis, x, y + i * lh, nome, tam, c, op)
            cx, cy = x + C.largura(vis, nome, tam), y + i * lh
        if n < cont:
            break
    if cursor and t >= t0 - 0.3 and (n < len(txt) or (t * 2.2) % 1 < 0.6):
        C.colar(q, C.ret(2, int(tam * 1.15), 1, (*CY, 1)), int(cx + 3), int(cy + tam * 0.12), op)
    return len(linhas) * lh


def botao(q, x, y, w, h, txt, c, op, t_press=None, t=0.0):
    s = 1.0
    gl = 0.0
    if t_press is not None:
        d = t - t_press
        if 0 <= d < 0.35:
            s = 1 - 0.06 * math.sin(math.pi * d / 0.35)
            gl = math.sin(math.pi * d / 0.35)
    spr = C.ret(w, h, 10, (*c, 1.0))
    if gl > 0:
        C.pôr(q, C.brilho_radial(w * 2, h * 4, tuple(c)), x + w / 2, y + h / 2, op * gl * 0.8, ancora=(0.5, 0.5), modo='add')
    C.pôr(q, spr, x + w / 2, y + h / 2, op, s, 0, (0.5, 0.5))
    C.escrever(q, txt, x + w / 2, y + (h - C.altura_linha('inter-sb', 18)) / 2, 'inter-sb', 18, (1, 1, 1), op, 'centro', escala=s)


def grade(w, h, passo=48, c=(1, 1, 1), a=0.05):
    img = np.zeros((h, w), np.float32)
    img[::passo, :] = a
    img[:, ::passo] = a
    return C.sprite(c, img)


@functools.lru_cache(maxsize=4)
def grade_cache(w, h):
    return grade(w, h)


def cena_criacao(q, t):
    if titulo_ou_none(q, 'criacao', t):
        return
    tc, dur = t - RT.DUR_TITULO, 12.0
    m = MOD['criacao']
    fundo_modulo(q, 'criacao', tc, dur)
    hud(q, 'criacao', eo3(prog(tc, 0.3, 0.5)))
    kp = eo3(prog(tc, 0.45, 0.6))
    px, py, pw, ph = int(96 - (1 - kp) * 50), 150, 1080, 860
    C.painel(q, px, py, pw, ph, kp)
    C.escrever(q, 'Video Studio', px + 28, py + 22, 'inter-sb', 20, TX, kp)
    C.escrever(q, 'CONCEITO DA INTERFACE', px + pw - 28, py + 27, 'mono', 12, MU, kp, 'dir', track=3)
    bx, by, bw, bh = px + 28, py + 64, pw - 56, 120
    C.colar(q, C.ret(bw, bh, 12, (0.105, 0.125, 0.17, 1), (1, 1, 1, 0.10)), bx, by, kp)
    C.escrever(q, 'Descrição', bx + 18, by + 14, 'inter-m', 15, MU, kp)
    digitar(q, PROMPT_CRIACAO, bx + 18, by + 42, bw - 40, 'inter', 23, TX, tc, 1.0, 3.0, kp)
    C.escrever(q, '1280×720  ·  4 s  ·  30 qps  ·  Blender (Eevee)  ·  MP4', px + 30, py + 206, 'mono', 15, MU, kp)
    botao(q, px + pw - 28 - 190, py + 196, 190, 46, 'Gerar vídeo', (0.13, 0.62, 1.0), kp, 4.2, tc)
    vx, vy, vw, vh = px + 28, py + 258, 1024, 576
    t_ini, t_fim = 4.45, 4.45 + 120 / FPS
    if tc < t_ini:
        fundo_v = C.ret(vw, vh, 12, (0.035, 0.045, 0.065, 1), (1, 1, 1, 0.08))
        C.colar(q, fundo_v, vx, vy, kp)
        C.colar(q, grade_cache(vw, vh), vx, vy, kp)
        if tc < 4.2:
            C.escrever(q, 'a prévia do vídeo aparece aqui', vx + vw / 2, vy + vh / 2 - 14, 'inter-m', 20, MU, kp * 0.8, 'centro')
        else:
            C.escrever(q, 'iniciando o Blender…', vx + vw / 2, vy + vh / 2 - 14, 'inter-m', 20, CY, kp, 'centro')
    else:
        f = min((tc - t_ini) * FPS, 119)
        img = ARAMADO.quadro(f)
        C.colar(q, C.arredondar(img, 12), vx, vy, kp)
        # barra de progresso sobre a prévia
        faixa = np.zeros((70, vw), np.float32)
        faixa[:] = np.linspace(0, 0.75, 70)[:, None]
        C.colar(q, C.sprite((0, 0, 0), faixa), vx, vy + vh - 70, kp)
        if tc < t_fim:
            n = int(f) + 1
            C.escrever(q, 'Renderizando no Blender (Eevee)', vx + 20, vy + vh - 46, 'inter-sb', 17, TX, kp)
            C.escrever(q, f'quadro {n}/120', vx + vw - 20, vy + vh - 46, 'mono', 15, CY, kp, 'dir')
            pw2 = int((vw - 40) * n / 120)
            C.colar(q, C.ret(vw - 40, 4, 2, (1, 1, 1, 0.15)), vx + 20, vy + vh - 18, kp)
            C.colar(q, C.ret(max(4, pw2), 4, 2, (*CY, 1)), vx + 20, vy + vh - 18, kp)
        else:
            C.escrever(q, '✓  Concluído  ·  1280×720  ·  120 quadros renderizados', vx + 20, vy + vh - 46, 'inter-sb', 17, VERDE, kp)
    # recursos
    C.escrever(q, 'RECURSOS', 1232, 168, 'mono-b', 15, m['c'], eo3(prog(tc, 0.5, 0.4)), track=5)
    for i, txt in enumerate(RECURSOS_CRIACAO):
        item(q, 1232, 206 + i * 76, txt, m['c'], tc, 0.7 + 0.25 * i)


# ------------------------------------------------------------------ 0:36 análise
@functools.lru_cache(maxsize=1)
def dados_analise():
    return json.load(open(os.path.join(B, 'dados', 'segmentos.json')))


RELATORIO = [('Vídeo completo analisado', '3min14s · 5.830 quadros'),
             ('Cenas e quadros', '19 segmentos · 28 cortes'),
             ('Elementos gráficos', 'letras cromadas, palavra atravessada'),
             ('Animações', 'giros, entradas e saltos de escala'),
             ('Efeitos visuais', 'reflexos, halos e brilho'),
             ('Movimentos de câmera', 'giro e aproximação'),
             ('Trilha sonora', 'forma de onda e espectrograma'),
             ('Ruídos e qualidade', 'ruído analógico · borda de 13 px'),
             ('Relatório individual', 'um projeto por vinheta')]
TL_X, TL_W = 96 + 28, 1728 - 56


@functools.lru_cache(maxsize=1)
def tira_filme():
    d = dados_analise()
    dur = d['duracao']
    h = 124
    img = np.zeros((h, TL_W, 3), np.float32)
    img[:] = (0.03, 0.035, 0.05)
    for s in d['vinhetas']:
        x0 = int(s['inicio'] / dur * TL_W)
        x1 = int(s['fim'] / dur * TL_W)
        if x1 - x0 < 3:
            continue
        th = C.imagem(os.path.join(B, 'dados', 'miniaturas', f'seg_{s["n"]:02d}.jpg'))
        tw = int(th.shape[1] * h / th.shape[0])
        th = cv2.resize(th, (tw, h), interpolation=cv2.INTER_AREA)
        larg = x1 - x0 - 2
        if tw >= larg:
            o = (tw - larg) // 2
            img[:, x0 + 1:x1 - 1] = th[:, o:o + larg]
        else:
            for xx in range(x0 + 1, x1 - 1, tw):
                ww = min(tw, x1 - 1 - xx)
                img[:, xx:xx + ww] = th[:, :ww]
    return img


@functools.lru_cache(maxsize=16)
def onda_spr(w, h, c, trecho=(0.0, 1.0)):
    onda = np.load(os.path.join(B, 'dados', 'forma_onda.npy'))
    onda = onda[int(trecho[0] * len(onda)):int(trecho[1] * len(onda))]
    xs = np.linspace(0, len(onda) - 1, w * 2)
    v = np.interp(xs, np.arange(len(onda)), onda)
    v = v.reshape(w, 2).max(1)
    v = v / max(1e-6, np.percentile(v, 99.5))
    m = np.zeros((h, w), np.float32)
    meio = h / 2
    for x in range(w):
        a = min(1.0, v[x]) * (h / 2 - 2)
        y0, y1 = meio - a, meio + a
        iy0, iy1 = int(math.floor(y0)), int(math.ceil(y1))
        m[iy0:iy1 + 1, x] = 1.0
        m[iy0, x] = 1 - (y0 - iy0)
        m[iy1, x] = 1 - (iy1 - y1)
    return C.sprite(c, m)


def cena_analise(q, t):
    if titulo_ou_none(q, 'analise', t):
        return
    tc, dur = t - RT.DUR_TITULO, 12.0
    m = MOD['analise']
    d = dados_analise()
    fundo_modulo(q, 'analise', tc, dur)
    hud(q, 'analise', eo3(prog(tc, 0.3, 0.5)))
    # envio
    kp = eo3(prog(tc, 0.4, 0.5))
    ux, uy, uw, uh = 96, 146, 1728, 104
    C.painel(q, ux, uy, uw, uh, kp)
    C.colar(q, C.ret(58, 66, 10, (*CY, 0.14), (*CY, 0.6)), ux + 26, uy + 19, kp)
    C.escrever(q, 'MP4', ux + 55, uy + 41, 'mono-b', 14, CY, kp, 'centro')
    C.escrever(q, 'Vinhetas_da_Rede_Vanguarda_2004.mp4', ux + 106, uy + 20, 'inter-sb', 22, TX, kp)
    C.escrever(q, '640×480  ·  29,97 qps  ·  3min14s  ·  5.830 quadros', ux + 106, uy + 56, 'mono', 15, MU, kp)
    up = prog(tc, 0.6, 1.0)
    scan = eio(prog(tc, 1.7, 5.2))
    if up < 1:
        st, sc = f'Enviando…  {int(up * 100)}%', TX
    elif scan < 1:
        st, sc = 'Analisando o vídeo completo…', CY
    else:
        st, sc = '✓  Análise concluída', VERDE
    C.escrever(q, st, ux + uw - 28, uy + 24, 'inter-sb', 19, sc, kp, 'dir')
    bw = uw - 106 - 28
    C.colar(q, C.ret(bw, 4, 2, (1, 1, 1, 0.12)), ux + 106, uy + 88, kp)
    fill = up if up < 1 else scan
    C.colar(q, C.ret(max(4, int(bw * fill)), 4, 2, (*(TX if up < 1 else CY), 1)), ux + 106, uy + 88, kp)
    # linha do tempo
    kt = eo3(prog(tc, 0.7, 0.5))
    tx, ty, tw, th = 96, 274, 1728, 384
    C.painel(q, tx, ty, tw, th, kt)
    C.escrever(q, 'Cenas e quadros', tx + 28, ty + 20, 'inter-sb', 20, TX, kt)
    dur_v = d['duracao']
    t_play = scan * dur_v
    n_seg = sum(1 for s in d['vinhetas'] if s['inicio'] <= t_play)
    n_cor = sum(1 for c in d['cortes_de_cena'] if c <= t_play)
    C.escrever(q, f'{n_seg} segmentos  ·  {n_cor} cortes de cena', tx + tw - 28, ty + 23, 'mono', 16, CY if scan > 0 else MU, kt, 'dir')
    for s in range(0, 200, 20):
        x = TL_X + s / dur_v * TL_W
        C.escrever(q, f'{s // 60}:{s % 60:02d}', x + 4, ty + 60, 'mono', 12, MU, kt)
        C.colar(q, C.ret(1, 10, 0, (1, 1, 1, 0.25)), int(x), ty + 62, kt)
    xp = int(TL_X + scan * TL_W)
    fy = ty + 88
    tira = tira_filme()
    C.colar(q, C.ret(TL_W, 124, 6, (0.03, 0.035, 0.05, 1)), TL_X, fy, kt)
    if xp > TL_X:
        vis = tira[:, :xp - TL_X]
        C.colar(q, C.opaco(vis), TL_X, fy, kt)
    oy = fy + 140
    C.colar(q, onda_spr(TL_W, 100, (0.30, 0.42, 0.62)), TL_X, oy, kt * 0.35)
    if xp > TL_X:
        ws = onda_spr(TL_W, 100, CY)[:, :xp - TL_X]
        C.colar(q, ws, TL_X, oy, kt)
    for c in d['cortes_de_cena']:
        if c > t_play:
            break
        x = int(TL_X + c / dur_v * TL_W)
        idade = (t_play - c) / dur_v * 5.2
        flash = math.exp(-idade / 0.12)
        C.colar(q, C.ret(2, 140, 1, (*mistura_c(CY, (1, 1, 1), flash), 1)), x - 1, fy - 8, kt * (0.75 + 0.25 * flash))
    if 0 < scan < 1:
        C.pôr(q, C.brilho_radial(60, 300, (1, 1, 1)), xp, fy + 120, 0.35, ancora=(0.5, 0.5), modo='add')
        C.colar(q, C.ret(3, 268, 1, (1, 1, 1, 1)), xp - 1, fy - 14, 1)
    # relatório
    kr = eo3(prog(tc, 1.0, 0.5))
    rx, ry, rw, rh = 96, 682, 1728, 304
    C.painel(q, rx, ry, rw, rh, kr)
    C.escrever(q, 'Relatório automático', rx + 28, ry + 20, 'inter-sb', 20, TX, kr)
    C.escrever(q, 'gerado para cada vinheta enviada', rx + rw - 28, ry + 23, 'mono', 15, MU, kr, 'dir')
    cw = (rw - 56) // 3
    for i, (tit, det) in enumerate(RELATORIO):
        cx = rx + 28 + (i % 3) * cw
        cy = ry + 68 + (i // 3) * 76
        feito = tc >= 2.3 + 0.6 * i
        ki = eo3(prog(tc, 1.1 + 0.06 * i, 0.4)) * kr
        check(q, cx, cy, m['c'] if feito else (0.6, 0.65, 0.75), ki * (1 if feito else 0.6), 34, feito)
        C.escrever(q, tit, cx + 50, cy - 1, 'inter-sb', 19, TX, ki * (1 if feito else 0.5))
        kd = eo3(prog(tc, 2.3 + 0.6 * i, 0.35)) * ki
        C.escrever(q, det, cx + 50, cy + 25, 'inter', 16, MU, kd)
    C.escrever(q, 'cortes, quadros e forma de onda: dados reais extraídos do vídeo de 2004', 96, 1000, 'mono', 13,
               MU, eo3(prog(tc, 2.0, 0.6)) * 0.85)


def mistura_c(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


# ------------------------------------------------------------------ 0:50 restauração
RECURSOS_RESTAURA = ['Remoção de ruídos visuais', 'Redução de granulação', 'Recuperação de detalhes',
                     'Correção de cores', 'Melhoria de nitidez', 'Estabilização', 'Melhoria de iluminação',
                     'Upscale para 720p, 1080p, 2K e 4K', 'Interpolação de quadros', 'Restauração de vídeos VHS']
PW, PH = 1040, 780
ANTES = clipe('inverno_antes', 220, (PW, PH))
DEPOIS = clipe('inverno_depois', 220, (PW, PH))
ESCADA = [('480p', '640×480'), ('720p', '1280×720'), ('1080p', '1920×1080'), ('2K', '2560×1440'), ('4K', '3840×2160')]


def cena_restaura(q, t):
    if titulo_ou_none(q, 'restaura', t):
        return
    tc, dur = t - RT.DUR_TITULO, 12.0
    m = MOD['restaura']
    fundo_modulo(q, 'restaura', tc, dur)
    hud(q, 'restaura', eo3(prog(tc, 0.3, 0.5)))
    kp = eo3(prog(tc, 0.45, 0.6))
    px, py = int(96 - (1 - kp) * 50), 150
    C.painel(q, px - 14, py - 14, PW + 28, PH + 72, kp)
    t_ini = 0.8
    f = min(max(0.0, (tc - t_ini) * 29.97), 219)
    a = ANTES.quadro(f)
    dd = DEPOIS.quadro(f)
    z = 1 + 1.1 * eio(prog(tc, 8.3, 2.6))
    if z > 1.001:
        a = zoom(a, z, PW * 0.50, PH * 0.42)
        dd = zoom(dd, z, PW * 0.50, PH * 0.42)
    div = chave_keys(tc, [(0.8, 0.5), (2.6, 0.24), (4.6, 0.76), (6.6, 0.34), (8.3, 0.5), (9.8, 0.30), (11.3, 0.62)])
    xs = int(div * PW)
    img = a.copy()
    img[:, xs:] = dd[:, xs:]
    C.colar(q, C.arredondar(img, 12), px, py, kp)
    C.pôr(q, C.brilho_radial(40, PH, (1, 1, 1)), px + xs, py + PH / 2, 0.35 * kp, ancora=(0.5, 0.5), modo='add')
    C.colar(q, C.ret(3, PH, 1, (1, 1, 1, 1)), px + xs - 1, py, kp)
    C.circulo(q, px + xs, py + PH / 2, 24, (1, 1, 1), kp)
    C.escrever(q, '‹ ›', px + xs, py + PH / 2 - 17, 'inter-b', 22, (0.1, 0.1, 0.12), kp, 'centro')
    pilula(q, px + 18, py + 18, 'ANTES  ·  2004', (1, 1, 1), kp, 15, preench=(0, 0, 0, 0.6))
    pilula(q, px + PW - 18, py + 18, 'DEPOIS  ·  RESTAURADO', m['c'], kp, 15, alinhar='dir', preench=(0, 0, 0, 0.6))
    if z > 1.001:
        pilula(q, px + PW / 2, py + PH - 56, f'detalhe  {z:.1f}×', (1, 1, 1), kp * eo3(prog(tc, 8.4, 0.4)), 14,
               alinhar='centro', preench=(0, 0, 0, 0.6))
    C.escrever(q, 'exemplo real  ·  640×480 → 1440×1080  ·  Real-ESRGAN (realesr-animevideov3)', px, py + PH + 22,
               'mono', 14, MU, kp)
    # recursos
    rx = 1200
    C.escrever(q, 'RECURSOS', rx, 168, 'mono-b', 15, m['c'], eo3(prog(tc, 0.5, 0.4)), track=5)
    for i, txt in enumerate(RECURSOS_RESTAURA):
        item(q, rx, 204 + i * 62, txt, m['c'], tc, 0.7 + 0.25 * i, tam=22)
    # escada de resolução
    ke = eo3(prog(tc, 3.6, 0.5))
    C.escrever(q, 'UPSCALE', rx, 846, 'mono-b', 15, m['c'], ke, track=5)
    bw, gap = 108, 14
    for i, (r, px_) in enumerate(ESCADA):
        x = rx + i * (bw + gap)
        on = tc >= 4.4 + 0.5 * i
        kb = eo3(prog(tc, 3.7 + 0.08 * i, 0.4))
        c = m['c'] if (on and i > 0) else (0.55, 0.6, 0.7)
        C.colar(q, C.ret(bw, 92, 12, (*c, 0.20 if on else 0.06), (*c, 0.75 if on else 0.25)), x, 880, kb)
        C.escrever(q, r, x + bw / 2, 892, 'ag', 30, c if on else MU, kb, 'centro')
        C.escrever(q, px_, x + bw / 2, 940, 'mono', 12, TX if on else MU, kb * 0.9, 'centro')


# ------------------------------------------------------------------ 1:04 recriação
COMANDO = ('Recrie esta vinheta em animação 3D, mantendo a identidade visual original, '
           'melhorando os reflexos, iluminação, materiais e movimentos.')
ORIG_ESP = clipe('esporte_original', 103, (816, 612))


def cena_remake(q, t):
    if titulo_ou_none(q, 'remake', t):
        return
    tc, dur = t - RT.DUR_TITULO, 14.0
    m = MOD['remake']
    fundo_modulo(q, 'remake', tc, dur)
    hud(q, 'remake', eo3(prog(tc, 0.3, 0.5)))
    # fase 1: o comando é digitado
    k_in = eo3(prog(tc, 0.4, 0.6))
    k_out = eo3(prog(tc, 4.5, 0.5))
    if k_out < 1:
        op = k_in * (1 - k_out)
        cx, cy, cw, ch = 260, int(300 - k_out * 60), 1400, 330
        C.painel(q, cx, cy, cw, ch, op)
        th = C.imagem(os.path.join(B, 'ui_dados', 'esporte_quadro.png'), (96, 72))
        C.colar(q, C.arredondar(th, 8), cx + 30, cy + 28, op)
        C.escrever(q, 'Vanguarda_Esporte_2004.mp4', cx + 144, cy + 36, 'inter-sb', 20, TX, op)
        C.escrever(q, '640×480  ·  3,44 s  ·  enviado', cx + 144, cy + 68, 'mono', 14, MU, op)
        C.colar(q, C.ret(cw - 60, 1, 0, (1, 1, 1, 0.08)), cx + 30, cy + 122, op)
        digitar(q, COMANDO, cx + 30, cy + 146, cw - 70, 'inter', 30, TX, tc, 0.9, 3.0, op)
        botao(q, cx + cw - 30 - 210, cy + ch - 30 - 48, 210, 48, 'Recriar em 3D', (0.52, 0.28, 1.0), op, 4.15, tc)
    # fase 2: original ao lado da recriação
    kb = eo3(prog(tc, 4.7, 0.6))
    if kb > 0:
        C.painel(q, 96, 154, 1728, 80, kb)
        C.escrever(q, '“' + COMANDO + '”', 96 + 28, 154 + 26, 'inter', 20, TX, kb)
        lx, rx_, y, w, h = 96, 1008, 290, 816, 612
        dy = (1 - kb) * 40
        t_play = tc - 5.3
        if t_play >= 0:
            t_loop = t_play % 4.4
        else:
            t_loop = 0
        fo = min(t_loop * 29.97, 102)
        fr = min(t_loop * FPS, 119)
        for x, img, rot, det, c in ((lx, ORIG_ESP.quadro(fo), 'ORIGINAL  ·  2004', '640×480  ·  3,44 s', (1, 1, 1)),
                                    (rx_, remake_quadro(fr), 'RECRIAÇÃO 3D  ·  BLENDER', '1080×810  ·  Eevee  ·  120 quadros', m['c'])):
            C.painel(q, x - 12, int(y - 12 + dy), w + 24, h + 70, kb)
            C.colar(q, C.arredondar(img, 12), x, int(y + dy), kb)
            pilula(q, x + 16, y + 16 + dy, rot, c, kb, 15, preench=(0, 0, 0, 0.6))
            C.escrever(q, det, x, y + h + 20 + dy, 'mono', 14, MU, kb)
        # seta entre os dois
        ax = (lx + w + rx_) / 2
        C.pôr(q, C.brilho_radial(120, 120, m['g']), ax, y + h / 2 + dy, kb * (0.5 + 0.3 * pulso()), ancora=(0.5, 0.5), modo='add')
        C.escrever(q, '→', ax, y + h / 2 - 30 + dy, 'inter-b', 46, m['c'], kb, 'centro')
        kc = eo3(prog(tc, 7.0, 0.6))
        C.escrever(q, 'O resultado é uma nova versão em vídeo, não apenas uma descrição ou análise.', W / 2, 990,
                   'inter-m', 24, TX, kc, 'centro')


# ------------------------------------------------------------------ 1:20 audio studio
RECURSOS_AUDIO = [('Restaurar trilhas sonoras', 'Restaura o áudio das vinhetas'),
                  ('Remover ruídos', 'chiado, estalos e zumbidos'),
                  ('Melhorar músicas antigas', 'equalização e dinâmica'),
                  ('Separar instrumentos', 'faixas independentes'),
                  ('Recriar trilhas musicais', 'novas versões das trilhas'),
                  ('Exportar WAV e FLAC', 'sem perda de qualidade')]


@functools.lru_cache(maxsize=1)
def espectro():
    return C.imagem(os.path.join(B, 'dados', 'espectrograma.png'), (1680, 300))


def cena_audio(q, t):
    if titulo_ou_none(q, 'audio', t):
        return
    tc, dur = t - RT.DUR_TITULO, 10.0
    m = MOD['audio']
    d = dados_analise()
    fundo_modulo(q, 'audio', tc, dur)
    hud(q, 'audio', eo3(prog(tc, 0.3, 0.5)))
    kp = eo3(prog(tc, 0.45, 0.6))
    px, py, pw, ph = 96, 150, 1728, 494
    C.painel(q, px, int(py + (1 - kp) * 30), pw, ph, kp)
    py = int(py + (1 - kp) * 30)
    C.escrever(q, 'Trilha sonora  ·  compilação de 2004', px + 24, py + 20, 'inter-sb', 20, TX, kp)
    C.escrever(q, 'forma de onda e espectrograma reais', px + pw - 24, py + 23, 'mono', 15, MU, kp, 'dir')
    sx, sw = px + 24, 1680
    scan = eio(prog(tc, 0.8, 5.0))
    xs = int(sw * scan)
    C.colar(q, onda_spr(sw, 96, (0.45, 0.3, 0.32)), sx, py + 66, kp * 0.35)
    if xs > 0:
        C.colar(q, onda_spr(sw, 96, (1.0, 0.42, 0.40))[:, :xs], sx, py + 66, kp)
    esp = espectro()
    C.colar(q, C.ret(sw, 300, 8, (0.02, 0.02, 0.03, 1)), sx, py + 176, kp)
    if xs > 0:
        C.colar(q, C.opaco(esp[:, :xs]), sx, py + 176, kp)
    if 0 < scan < 1:
        C.colar(q, C.ret(3, 420, 1, (1, 1, 1, 1)), sx + xs - 1, py + 60, kp)
        C.pôr(q, C.brilho_radial(60, 420, (1, 1, 1)), sx + xs, py + 270, 0.3, ancora=(0.5, 0.5), modo='add')
    for s in range(0, 200, 20):
        x = sx + s / d['duracao'] * sw
        C.escrever(q, f'{s // 60}:{s % 60:02d}', x + 4, py + 480 - 2, 'mono', 12, MU, kp * 0.9)
    # recursos em cartões
    cw, gap = (1728 - 5 * 24) // 6, 24
    for i, (tit, sub) in enumerate(RECURSOS_AUDIO):
        t0 = 1.2 + 0.5 * i
        k = eo3(prog(tc, t0, 0.5))
        if k <= 0:
            continue
        x = 96 + i * (cw + gap)
        y = int(690 + (1 - k) * 40)
        C.painel(q, x, y, cw, 270, k)
        C.colar(q, C.ret(cw - 48, 3, 1, (*m['c'], 1)), x + 24, y + 22, k)
        C.escrever(q, f'{i + 1:02d}', x + 24, y + 40, 'mono-b', 15, m['c'], k, track=3)
        for j, ln in enumerate(C.quebrar(tit, 'inter-sb', 24, cw - 48)):
            C.escrever(q, ln, x + 24, y + 74 + j * 32, 'inter-sb', 24, TX, k)
        C.escrever(q, sub, x + 24, y + 150, 'inter', 16, MU, k)
        if i == 5:
            pilula(q, x + 24, y + 200, 'WAV', m['c'], k, 15, 'mono-b')
            pilula(q, x + 112, y + 200, 'FLAC', m['c'], k, 15, 'mono-b')
        else:
            mini = onda_spr(cw - 48, 44, m['c'], (0.04 + 0.15 * i, 0.10 + 0.15 * i))
            C.colar(q, mini, x + 24, y + 200, k * 0.85)


# ------------------------------------------------------------------ 1:32 stems
ES = 0.86
SX, SY = int((W - 1920 * ES) / 2), 122


@functools.lru_cache(maxsize=1)
def layout_ui():
    return json.load(open(os.path.join(UI, 'layout.json')))


def para_tela(x, y, ox=SX, oy=SY, esc=ES):
    return ox + x * esc, oy + y * esc


def chamada(q, txt, alvo, pos, c, op):
    """Etiqueta com linha até um ponto da interface."""
    if op <= 0:
        return
    w = int(C.largura(txt, 'inter-sb', 17)) + 30
    x, y = pos
    C.linha(q, (x + w, y + 18), alvo, c, 2, op)
    C.circulo(q, alvo[0], alvo[1], 5, c, op)
    C.colar(q, C.ret(w, 36, 18, (0.05, 0.06, 0.09, 0.96), (*c, 0.9)), int(x), int(y), op)
    C.escrever(q, txt, x + 15, y + 6, 'inter-sb', 17, TX, op)


def cena_stems(q, t):
    if titulo_ou_none(q, 'stems', t):
        return
    tc, dur = t - RT.DUR_TITULO, 10.0
    fundo_escuro(q, tc, ((0.15, 0.75, 0.95), (0.62, 0.35, 0.95)), 0.10)
    k = eo3(prog(tc, 0.2, 0.8))
    C.escrever(q, 'MÓDULO 06', SX, 44, 'mono-b', 16, CY, k, track=5, arco=True)
    C.escrever(q, 'Cada instrumento em uma faixa independente, com reprodução, volume, mute, solo e download',
               SX, 70, 'inter-m', 22, TX, k)
    img = C.imagem(os.path.join(UI, 'stems_limpo.png'), (int(1920 * ES), int(1080 * ES)))
    esc = 0.94 + 0.06 * k
    spr = C.arredondar(img, 14)
    s, pad = C.sombra(img.shape[1], img.shape[0], 14, 30, 0.6)
    C.pôr(q, s, SX - pad + img.shape[1] / 2 * (1 - esc), SY - pad + 20, k)
    C.pôr(q, spr, SX + img.shape[1] / 2, SY + img.shape[0] / 2 + (1 - k) * 60, k, esc, 0, (0.5, 0.5))
    if k < 0.999:
        return
    L = layout_ui()['stems']
    # cursor de reprodução e tempo
    ta = 4.0 + max(0.0, tc - 0.9) * 1.0
    x0, y0 = para_tela(704 + 1180 * ta / 21.52, 215)
    _, y1 = para_tela(0, 942)
    C.pôr(q, C.brilho_radial(40, int(y1 - y0), (1, 1, 1)), x0, (y0 + y1) / 2, 0.25, ancora=(0.5, 0.5), modo='add')
    C.colar(q, C.ret(2, int(y1 - y0), 1, (1, 1, 1, 1)), int(x0 - 1), int(y0), 1)
    tm = L['.tm'][0]
    xt, yt = para_tela(tm['x'], tm['y'])
    s_ = f'{int(ta // 60)}:{ta % 60:05.2f}'
    w1 = C.escrever(q, s_, xt, yt, 'mono-m', int(22 * ES), TX)
    C.escrever(q, ' / 0:21.52', xt + w1, yt + 4, 'mono-m', int(16 * ES), MU)
    # destaque de cada controle, com etiqueta logo abaixo dele
    alvos = [('Reprodução', L['.play'][0], 'esq'), ('Volume', L['.vol'][0], 'esq'), ('Solo', L['.ms'][5], 'esq'),
             ('Download', L['.dl'][3], 'dir'), ('Mute', L['.ms'][8], 'esq')]
    cores = [(0.15, 0.75, 0.95), (1.0, 0.78, 0.10), (1.0, 0.82, 0.25), (0.30, 0.86, 0.48), (1.0, 0.30, 0.37)]
    for i, (txt, bx, al) in enumerate(alvos):
        op = eo3(prog(tc, 2.6 + 0.55 * i, 0.4)) * (1 - eo3(prog(tc, 9.2, 0.4)))
        etiqueta(q, txt, bx, cores[i], op, al)


def etiqueta(q, txt, box, c, op, alinhar='esq'):
    if op <= 0:
        return
    x0, y0 = para_tela(box['x'] - 4, box['y'] - 4)
    w, h = (box['w'] + 8) * ES, (box['h'] + 8) * ES
    C.pôr(q, C.brilho_radial(int(w * 2 + 40), int(h * 3), tuple(c)), x0 + w / 2, y0 + h / 2, 0.30 * op,
          ancora=(0.5, 0.5), modo='add')
    C.colar(q, C.ret(int(w), int(h), 7, None, (*c, 1.0), 2), int(x0), int(y0), op)
    tam = 15
    pw = int(C.largura(txt, 'inter-sb', tam)) + 24
    ph = 30
    py = int(y0 + h + 6)
    px = int(x0) if alinhar == 'esq' else int(x0 + w - pw)
    C.colar(q, C.ret(pw, ph, 15, (0.05, 0.06, 0.09, 0.96), (*c, 0.95)), px, py, op)
    C.escrever(q, txt, px + 12, py + (ph - C.altura_linha('inter-sb', tam)) / 2, 'inter-sb', tam, TX, op)


# ------------------------------------------------------------------ 1:44 página da vinheta
ITENS_PAGINA = [('Vídeo original', 177), ('Análise completa', 177), ('Efeitos identificados', 640),
                ('Linha do tempo', 896), ('Restauração', 1223), ('Modificações', 1223), ('Vídeo recriado', 1223),
                ('Áudio restaurado', 1677), ('Faixas separadas', 1677), ('Histórico de versões', 1677),
                ('Download dos resultados', 1929)]
PG_X, PG_Y, PG_W, PG_H = 500, 64, 1324, 952
PG_ESC = PG_W / 1920


def cena_pagina(q, t):
    fundo_escuro(q, t, ((0.13, 0.55, 1.0), (0.2, 0.3, 0.9)), 0.10)
    k = 1.0                     # entra pelo deslize lateral: o conteúdo já chega pronto
    C.escrever(q, 'PÁGINA INDIVIDUAL', 96, 150, 'mono-b', 16, CY, k, track=5)
    C.escrever(q, 'Cada vinheta,', 96, 180, 'ag', 40, BRANCO, k)
    C.escrever(q, 'um projeto', 96, 228, 'ag', 40, BRANCO, k)
    page = C.imagem(os.path.join(UI, 'pagina.png'), (PG_W, int(2160 * PG_ESC)))
    barra = 40
    vis_h = PG_H - barra
    rolagem_max = page.shape[0] - vis_h
    rol = rolagem_max * eio(prog(t, 2.2, 6.0))
    kp = 1.0
    x = PG_X
    s, pad = C.sombra(PG_W, PG_H, 14, 30, 0.6)
    C.colar(q, s, int(x - pad), PG_Y - pad + 18, kp)
    jan = np.zeros((PG_H, PG_W, 3), np.float32)
    jan[:barra] = (0.09, 0.10, 0.13)
    r0 = int(rol)
    jan[barra:] = page[r0:r0 + vis_h]
    spr = C.arredondar(jan, 14)
    C.pôr(q, spr, x, PG_Y, kp)
    for i, c in enumerate(((1, 0.37, 0.34), (1, 0.75, 0.2), (0.25, 0.8, 0.35))):
        C.circulo(q, x + 22 + i * 20, PG_Y + 20, 6, c, kp)
    C.colar(q, C.ret(520, 24, 12, (0.05, 0.06, 0.08, 1)), int(x + 90), PG_Y + 8, kp)
    C.escrever(q, 'localhost:8000/biblioteca/2004/vanguarda-esporte', x + 104, PG_Y + 11, 'mono', 13, MU, kp)
    # lista sincronizada com a rolagem
    topo = rol / PG_ESC
    fundo_vis = topo + vis_h / PG_ESC
    for i, (nome, ypag) in enumerate(ITENS_PAGINA):
        ki = eo3(prog(t, 0.3 + 0.06 * i, 0.35))
        visivel = topo - 40 <= ypag + 60 <= fundo_vis - 120
        y = 320 + i * 54
        c = CY if visivel else (0.45, 0.5, 0.6)
        C.circulo(q, 104, y + 14, 6 if visivel else 4, c, ki)
        C.escrever(q, nome, 126, y, 'inter-m', 21, TX if visivel else MU, ki)


# ------------------------------------------------------------------ 1:54 geração real
@functools.lru_cache(maxsize=1)
def linhas_terminal():
    p = os.path.join(B, 'montagem', 'terminal.json')
    if os.path.exists(p):
        return json.load(open(p))
    return ['$ python cenas3d.py render todas']


GE_ESC = 0.6


def cena_geracao(q, t):
    fundo_escuro(q, t, ((0.13, 0.62, 1.0), (0.3, 0.86, 0.48)), 0.09)
    img = C.imagem(os.path.join(UI, 'geracao.png'))
    km = eo3(prog(t, 2.6, 1.0))
    esc = 0.90 + 0.02 * prog(t, 0, 2.6)
    esc = esc + (GE_ESC - esc) * km
    cx = W / 2 + (1296 - W / 2) * km
    cy = H / 2 + (472 - H / 2) * km
    w, h = 1920 * esc, 1080 * esc
    s, pad = C.sombra(int(w), int(h), 14, 30, 0.6)
    C.colar(q, s, int(cx - w / 2 - pad), int(cy - h / 2 - pad + 18), 1)
    spr = C.arredondar(cv2.resize(img, (int(w), int(h)), interpolation=cv2.INTER_AREA), 14)
    C.pôr(q, spr, cx, cy, 1, ancora=(0.5, 0.5))
    kt = eo3(prog(t, 3.2, 0.7))
    if kt <= 0:
        return
    x = 96
    C.escrever(q, 'GERAÇÃO REAL DE VÍDEOS', x, 150, 'mono-b', 16, CY, kt, track=5)
    for i, (nome, det) in enumerate([('Blender', '3D · Eevee e Cycles'), ('Python', 'cenas e automação'),
                                      ('FFmpeg', 'codificação de vídeo')]):
        ki = eo3(prog(t, 3.3 + 0.15 * i, 0.5))
        C.escrever(q, nome, x, 184 + i * 56 + (1 - ki) * 12, 'ag', 44, BRANCO, ki)
        C.escrever(q, det, x + 250, 200 + i * 56 + (1 - ki) * 12, 'mono', 15, MU, ki)
    for i, ln in enumerate(C.quebrar('Integração com ferramentas e modelos de geração de vídeo. '
                                     'A plataforma nunca finge que uma geração aconteceu.', 'inter', 22, 540)):
        C.escrever(q, ln, x, 372 + i * 32, 'inter', 22, (0.74, 0.78, 0.86), kt)
    k2 = eo3(prog(t, 3.8, 0.5))
    C.escrever(q, 'CONFIGURÁVEL', x, 484, 'mono-b', 14, MU, k2, track=4)
    yy = 514
    xx = x
    for i, ch in enumerate(['Resolução', 'Duração', 'Proporção', 'Qualidade', 'Formato']):
        ki = eo3(prog(t, 3.9 + 0.12 * i, 0.4))
        wch = int(C.largura(ch, 'inter-sb', 16)) + 30
        if xx + wch > 620:
            xx = x
            yy += 50
        pilula(q, xx, yy, ch, CY, ki, 16)
        xx += wch + 10
    k3 = eo3(prog(t, 4.6, 0.5))
    C.painel(q, x, 660, 540, 120, k3, preench=(0.06, 0.16, 0.10, 0.9), borda=(*VERDE, 0.5))
    check(q, x + 24, 684, VERDE, k3, 40)
    C.escrever(q, 'Sem geração simulada', x + 82, 684, 'inter-b', 24, VERDE, k3)
    for i, ln in enumerate(['só aparece como pronto o que foi', 'realmente renderizado']):
        C.escrever(q, ln, x + 82, 718 + i * 24, 'inter', 18, (0.80, 0.88, 0.84), k3)
    # terminal com o registro real do render deste vídeo
    k4 = eo3(prog(t, 4.0, 0.5))
    tx, ty, tw, th = 720, 820, 1152, 196
    C.painel(q, tx, ty, tw, th, k4, preench=(0.02, 0.025, 0.035, 0.95))
    C.escrever(q, 'registro real do render deste vídeo', tx + tw - 18, ty + 12, 'mono', 12, MU, k4, 'dir')
    linhas = linhas_terminal()
    n = int(max(0.0, t - 4.2) / 0.16)
    vis = linhas[max(0, n - 6):n]
    for i, ln in enumerate(vis):
        c = (0.45, 0.9, 0.6) if ln.startswith('$') else ((0.55, 0.78, 1.0) if ln.startswith('QUADRO') else (0.62, 0.66, 0.74))
        C.escrever(q, ln[:118], tx + 20, ty + 38 + i * 25, 'mono', 15, c, k4)


# ------------------------------------------------------------------ 2:04 interface
MENU_DESC = ['visão geral do acervo e da fila de processamento', 'criação de vídeos por IA, 2D e 3D',
             'restauração e upscale até 4K', 'recriação e modificação de vinhetas', 'restauração e recriação de trilhas',
             'separação de instrumentos em faixas', 'uma página para cada vinheta', 'versões e resultados de cada projeto',
             'resolução, formatos e integrações']


@functools.lru_cache(maxsize=1)
def seta_cursor():
    from PIL import Image, ImageDraw
    ss = 4
    pts = [(2, 2), (2, 30), (9, 23), (14, 34), (19, 32), (14, 21), (24, 21)]
    img = Image.new('RGBA', (30 * ss, 40 * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.polygon([(x * ss, y * ss) for x, y in pts], fill=(255, 255, 255, 255), outline=(10, 10, 14, 255), width=int(1.6 * ss))
    a = np.asarray(img.resize((30, 40), Image.LANCZOS), np.float32) / 255
    return C.sprite(a[..., :3], a[..., 3])


def cena_interface(q, t):
    fundo_escuro(q, t, ((0.13, 0.62, 1.0), (0.62, 0.35, 0.95)), 0.10)
    k = 1.0                     # entra pelo deslize lateral: o painel já chega pronto
    C.escrever(q, 'INTERFACE', SX, 44, 'mono-b', 16, CY, k, track=5)
    C.escrever(q, 'Um software profissional de produção audiovisual, com 9 módulos', SX, 70, 'inter-m', 22, TX, k)
    img = C.imagem(os.path.join(UI, 'dashboard_limpo.png'), (int(1920 * ES), int(1080 * ES)))
    s, pad = C.sombra(img.shape[1], img.shape[0], 14, 30, 0.6)
    C.colar(q, s, SX - pad, SY - pad + 20, k)
    C.pôr(q, C.arredondar(img, 14), SX, SY + (1 - k) * 50, k)
    L = layout_ui()['dashboard']['.mi']
    t0, passo = 1.3, 1.05
    i_at = int((t - t0) // passo)
    for i in range(9):
        a = eo3(prog(t, t0 + i * passo - 0.1, 0.25)) * (1 - eo3(prog(t, t0 + (i + 1) * passo - 0.1, 0.25)))
        if a <= 0:
            continue
        # menu lateral capturado no navegador com o módulo i ativo
        menu = C.imagem(os.path.join(UI, f'menu_{i}.png'), (int(264 * ES), int(1080 * ES)))
        topo = int((1 - k) * 50)
        C.colar(q, C.sprite(menu, C.mascara_ret(menu.shape[1] + 14, menu.shape[0], 14)[:, :menu.shape[1]]),
                SX, SY + topo, a * k)
    # cursor
    def alvo(i):
        mi = L[min(max(i, 0), 8)]
        return para_tela(mi['x'] + 150, mi['y'] + mi['h'] / 2)
    if t < t0:
        p0 = (1100, 700)
        p1 = alvo(0)
        u = eio(prog(t, 0.5, t0 - 0.5))
        cx, cy = p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u
    else:
        i = min(i_at, 8)
        u = eio(prog(t - t0 - i * passo, passo - 0.38, 0.38)) if i < 8 else 0
        a0, a1 = alvo(i), alvo(i + 1)
        cx, cy = a0[0] + (a1[0] - a0[0]) * u, a0[1] + (a1[1] - a0[1]) * u
        if 0 <= i_at <= 8:
            ka = eo3(prog(t - t0 - i * passo, 0.1, 0.25)) * (1 - prog(t - t0 - i * passo, passo - 0.4, 0.2))
            if ka > 0:
                pilula(q, cx + 34, cy - 4, MENU_DESC[i], CY, ka * k, 16, 'inter-m', preench=(0.04, 0.05, 0.08, 0.95))
    C.pôr(q, seta_cursor(), cx, cy, k)


# ------------------------------------------------------------------ 2:16 objetivo
OBJ_LINHAS = [['Transformar', 'o', '#VG', '#SA', 'em', 'um', 'estúdio'],
              ['inteligente', 'de', 'criação,', 'recriação,', 'modificação'],
              ['e', 'restauração', 'de', 'vídeos', 'e', 'músicas.']]


@functools.lru_cache(maxsize=1)
def bokeh():
    rng = np.random.default_rng(7)
    return [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(30, 140), rng.uniform(0.02, 0.07),
             C.ARCO_IRIS[rng.integers(0, 7)][1], rng.uniform(8, 26)) for _ in range(38)]


def cena_objetivo(q, t):
    fundo_escuro(q, t, ((0.62, 0.35, 0.95), (0.13, 0.55, 1.0)), 0.09)
    for (x, y, r, a, c, v) in bokeh():
        yy = (y - t * v) % (H + 300) - 150
        C.colar(q, C.brilho_radial(int(r * 2), int(r * 2), tuple(c)), int(x - r), int(yy - r), a, 'add')
    k = eo3(prog(t, 0.2, 0.6))
    C.escrever(q, 'OBJETIVO', W / 2, 352, 'mono-b', 17, CY, k, 'centro', track=7)
    tam, lh = 58, 84
    n = 0
    for li, palavras in enumerate(OBJ_LINHAS):
        txts = [vg_palavra(p) for p in palavras]
        larg = sum(C.largura(s, 'ag', tam) for s, _ in txts) + C.largura(' ', 'ag', tam) * (len(txts) - 1)
        x = W / 2 - larg / 2
        y = 412 + li * lh
        for (s, arco) in txts:
            kw = eo3(prog(t, 0.45 + n * 0.07, 0.45))
            C.escrever(q, s, x, y + (1 - kw) * 16, 'ag', tam, BRANCO, kw, arco=arco,
                       brilho=0.35 if arco else 0, sigma=12)
            x += C.largura(s, 'ag', tam) + C.largura(' ', 'ag', tam)
            n += 1
    k2 = eo3(prog(t, 2.9, 0.6))
    C.escrever(q, 'tecnologias gratuitas e de código aberto  •  construído por etapas  •  cada módulo testado e documentado',
               W / 2, 732, 'inter', 22, MU, k2, 'centro')


def vg_palavra(p):
    if p == '#VG':
        return C.vg('VANGUARDA'), False
    if p == '#SA':
        return 'STUDIO AI', True
    return p, False


# ------------------------------------------------------------------ 2:22 final
FRASE_FINAL = 'Projeto a ser desenvolvido no GPT-6.3 Codex'


def cena_final(q, t):
    f = t * FPS
    img = FINAL.quadro(min(f, 179))
    if f > 179:
        img = zoom(img, 1 + 0.01 * (t - 179 / FPS))
    q[:] = img
    k = eo3(prog(t, 3.5, 0.9))
    lw = 260 * eo3(prog(t, 3.3, 0.9))
    if lw > 2:
        C.colar(q, barra_arco(lw, 2), int(W / 2 - lw / 2), 948, k)
    C.escrever(q, FRASE_FINAL, W / 2, 966 + (1 - k) * 12, 'inter-m', 30, (0.82, 0.86, 0.93), k, 'centro', track=1)


CENAS = {'abertura': cena_abertura, 'projeto': cena_projeto, 'criacao': cena_criacao, 'analise': cena_analise,
         'restaura': cena_restaura, 'remake': cena_remake, 'audio': cena_audio, 'stems': cena_stems,
         'pagina': cena_pagina, 'geracao': cena_geracao, 'interface': cena_interface, 'objetivo': cena_objetivo,
         'final': cena_final}
