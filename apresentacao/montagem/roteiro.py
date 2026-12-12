"""Linha do tempo do vídeo, compartilhada pelo compositor e pela trilha.

Andamento de 120 bpm: 1 tempo = 0,5 s = 15 quadros; 1 compasso = 2 s.
Todas as seções começam em início de compasso."""

BPM = 120
TEMPO = 60 / BPM
COMPASSO = 4 * TEMPO
DURACAO = 150.0

# (nome, início, fim, entrada, saída) — entrada/saída: 'corte', 'preto' ou 'empurra'
SECOES = [
    ('abertura', 0, 12, 'corte', 'preto'),
    ('projeto', 12, 22, 'preto', 'preto'),
    ('criacao', 22, 36, 'corte', 'preto'),
    ('analise', 36, 50, 'corte', 'preto'),
    ('restaura', 50, 64, 'corte', 'preto'),
    ('remake', 64, 80, 'corte', 'preto'),
    ('audio', 80, 92, 'corte', 'preto'),
    ('stems', 92, 104, 'corte', 'empurra'),
    ('pagina', 104, 114, 'empurra', 'empurra'),
    ('geracao', 114, 124, 'empurra', 'empurra'),
    ('interface', 124, 136, 'empurra', 'preto'),
    ('objetivo', 136, 142, 'preto', 'preto'),
    ('final', 142, 150, 'corte', 'preto'),
]

# módulos com vinheta-título (2 s) no começo da seção
TITULOS = {'criacao': 22, 'analise': 36, 'restaura': 50, 'remake': 64, 'audio': 80, 'stems': 92}
DUR_TITULO = 2.0

# momentos da animação 3D (em segundos a partir do início de cada render)
LOGO_INICIO = 5.0          # abertura_logo começa no flash
LOGO_LINHAS = [0, 8, 16]   # quadros em que cada linha do logotipo entra
LOGO_PALAVRA = (54, 82)    # STUDIO AI voa de 54 a 82; "AI" termina o salto em 90
TITULO_PALAVRA = (2, 24)   # palavra do módulo voa de 2 a 24; letra maior salta até 32
FINAL_TEXTO = (48, 80)


def eventos():
    """Pontos de sincronia para os efeitos sonoros: (tempo, tipo, intensidade)."""
    ev = []
    ev.append((LOGO_INICIO - 2.0, 'subida', 2.0))      # sobe até o flash
    ev.append((LOGO_INICIO, 'impacto', 1.0))
    for f in LOGO_LINHAS:
        ev.append((LOGO_INICIO + f / 30, 'passagem', 0.55))
    ev.append((LOGO_INICIO + LOGO_PALAVRA[0] / 30, 'passagem', 0.8))
    ev.append((LOGO_INICIO + 90 / 30, 'impacto', 0.75))   # "AI" assenta
    ev.append((LOGO_INICIO + 92 / 30, 'brilho', 0.6))
    for nome, t0 in TITULOS.items():
        ev.append((t0 - 1.0, 'subida', 1.0))
        ev.append((t0, 'impacto', 0.9))
        ev.append((t0 + TITULO_PALAVRA[0] / 30, 'passagem', 0.7))
        ev.append((t0 + 1.0, 'impacto', 0.55))
        ev.append((t0 + 0.75, 'brilho', 0.45))
        ev.append((t0 + DUR_TITULO, 'passagem', 0.35))   # entrada do conteúdo
    for t in (104, 114, 124):
        ev.append((t - 0.3, 'passagem', 0.6))
    ev.append((12.0, 'impacto', 0.7))
    ev.append((136.0, 'passagem', 0.5))
    ev.append((142.0 - 1.5, 'subida', 1.5))
    ev.append((142.0, 'impacto', 1.0))
    ev.append((142.0 + FINAL_TEXTO[0] / 30, 'passagem', 0.6))
    ev.append((142.0 + 96 / 30, 'brilho', 0.6))
    return sorted(ev)


def secao(t):
    for s in SECOES:
        if s[1] <= t < s[2]:
            return s
    return SECOES[-1]
