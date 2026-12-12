# Vídeo de apresentação – VANGUARDA STUDIO AI

Vídeo que apresenta o projeto **VANGUARDA STUDIO AI**, uma plataforma de criação, restauração
e recriação de vídeos e músicas dedicada à memória da Rede Vanguarda. A plataforma será
desenvolvida no GPT-6.3 Codex. Este diretório guarda a produção do vídeo.

Projeto de fã: o material original e a marca pertencem à Rede Vanguarda.

## Status
- [x] Quadro de referência da abertura: `preview/quadro_referencia_abertura.png`
- [x] Roteiro aprovado: [`ROTEIRO.md`](ROTEIRO.md)
- [x] Dados reais, telas da interface, compositor e trilha original
- [x] Render 3D completo (1110 quadros) e render final (2min30s, 1080p)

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

## Produção do vídeo completo
Tudo roda em CPU com ferramentas livres (Blender, Python, FFmpeg, Playwright).
Ambiente Python: `numpy scipy opencv-python pillow uharfbuzz soundfile pyloudnorm onnxruntime`
(o Pillow precisa do libraqm para o kerning do V e do A especiais).
O vídeo original vai em `assets/original_2004.mp4` e o modelo Real-ESRGAN é gerado como em
[`../remaster`](../remaster/README.md).

```bash
# 1. dados reais do vídeo de 2004
python dados/analise.py assets/original_2004.mp4 build/dados
python dados/dados_telas.py assets/original_2004.mp4 realesr-animevideov3.onnx build/ui_dados
ffmpeg -ss 86.4 -t 7.3 -i assets/original_2004.mp4 -c:v libx264 -crf 8 -c:a aac build/restauro/inverno_original.mp4
python ../remaster/upscale_chunks.py realesr-animevideov3.onnx build/restauro/inverno_original.mp4 build/restauro/blocos 300

# 2. telas-conceito da interface (HTML -> PNG + posição dos elementos)
python ui/telas.py build/ui
cd ui && node capturar.js ../build/ui && cd ..

# 3. cenas 3D (retomável; ~8,5 s por quadro em 4 núcleos, 1110 quadros)
python cenas3d.py lista
python cenas3d.py render todas
python progresso.py                        # % pronto, quadros feitos/faltando e previsão

# 4. trilha original (48 kHz/24 bits, -14 LUFS)
python trilha/compor.py                    # build/trilha/trilha.wav

# 5. montagem: prévias e vídeo final
cd montagem
python montar.py preparar                  # clipes reais e registro do terminal
python montar.py quadros 3 30 75 101       # quadros soltos em build/montagem/previa
python montar.py final 4 ../build/trilha/trilha.wav
```

O vídeo sai em `build/montagem/VANGUARDA_STUDIO_AI_apresentacao.mp4` (1920x1080, 30 qps,
H.264 BT.709, AAC 320 kbps). `montar.py final` recusa rodar enquanto faltar quadro 3D.

## Arquivos
- `layout.py`: posicionamento das letras com HarfBuzz e troca do V e do A pelos caracteres especiais
- `blender/logo_scene.py`: cena do Blender com o cromo em faixas, a palavra arco-íris, o fundo,
  as luzes e a câmera
- `quadro_referencia.py`: monta os parâmetros e chama o Blender sem tela
- `blender/vsa_lib.py`, `blender/cena.py`: materiais, luzes, letreiros e animação das cenas 3D
- `cenas3d.py`: lista das cenas 3D (abertura, parede de vinhetas, títulos dos módulos,
  recriação 3D da ESPORTE, aramado, V final) e render retomável
- `progresso.py`: progresso do render 3D
- `dados/`: análise real do vídeo de 2004 (cortes, forma de onda, espectrograma, cores, OCR)
- `ui/`: telas-conceito da interface em HTML e captura com Playwright
- `trilha/compor.py`: trilha original sintetizada em numpy/scipy, sincronizada ao roteiro
- `montagem/roteiro.py`: linha do tempo única (seções, títulos e eventos de áudio e imagem)
- `montagem/comp.py`: compositor 2D (camadas, texto com kerning, painéis, brilhos, easing)
- `montagem/cenas.py`: as 13 cenas do vídeo
- `montagem/montar.py`: prévias, render em partes paralelas e junção com a trilha
