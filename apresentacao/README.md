# Vídeo de apresentação – VANGUARDA STUDIO AI

Vídeo que apresenta o projeto **VANGUARDA STUDIO AI**, uma plataforma de criação, restauração
e recriação de vídeos e músicas dedicada à memória da Rede Vanguarda. A plataforma será
desenvolvida no GPT-6.3 Codex. Este diretório guarda a produção do vídeo.

Projeto de fã: o material original e a marca pertencem à Rede Vanguarda.

## Status
- [x] Quadro de referência da abertura: `preview/quadro_referencia_abertura.png`
- [x] Roteiro proposto: [`ROTEIRO.md`](ROTEIRO.md) (aguardando aprovação)
- [ ] Produção das cenas e render final

## Identidade visual
- **Fonte:** ITC Avant Garde Gothic Std (Bold e Demi).
- **Caracteres especiais do logotipo:**
  - **V:** `U+E04F` (glifo `V.alt02`)
  - **A:** `U+E000` (glifo `A.alt01`)
- **Encaixe V-A:** a fonte pede -275 unidades de kerning entre V.alt02 e A.alt01 (tabela GPOS).
  O Blender não aplica esse kerning, então `layout.py` posiciona cada letra com o HarfBuzz.

## Como renderizar o quadro de referência
```bash
sudo apt-get install blender xvfb        # Blender 4.0+; o Eevee precisa de OpenGL (xvfb + Mesa)
pip install uharfbuzz
# copie as fontes para apresentacao/assets/ com estes nomes:
#   AvantGardeBold.ttf  (ITCAvantGardeStd-Bold)
#   AvantGardeDemi.ttf  (ITCAvantGardeStd-Demi)
python quadro_referencia.py build/quadro.png                   # 1080p, 64 amostras, ~30 s em 4 núcleos
python quadro_referencia.py build/rapido.png '{"pct": 50, "samples": 16}'   # prévia rápida
```

As fontes ficam fora do Git (`.gitignore`): são comerciais e o repositório é público.

## Arquivos
- `layout.py`: posicionamento das letras com HarfBuzz e troca do V e do A pelos caracteres especiais
- `blender/logo_scene.py`: cena do Blender com o cromo em faixas, a palavra arco-íris, o fundo,
  as luzes e a câmera
- `quadro_referencia.py`: monta os parâmetros e chama o Blender sem tela
