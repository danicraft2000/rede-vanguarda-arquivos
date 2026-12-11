# Identidade visual da Rede Vanguarda (2004) — recriação em 4K UHD

Acervo de fã: recriação da logo e dos letreiros das vinhetas de 2004 da Rede Vanguarda,
redesenhados do zero em PNG 3840x2160 a partir dos quadros das vinhetas.
A marca e o material original pertencem à Rede Vanguarda; aqui é só preservação de memória da TV,
sem fins comerciais.

## Peças (`png/`, todas 3840x2160)
| Arquivo | O que é |
|---|---|
| `rede_vanguarda_2004_logo_4k.png` | Cilindro prateado com o V de arco-íris e o letreiro VANGUARDA, fundo preto |
| `rede_vanguarda_2004_logo_4k_transparente.png` | A mesma logo com fundo transparente (RGBA) |
| `rede_vanguarda_2004_van_guar_da_cromado_4k.png` | VAN / GUAR / DA cromado em 3D, como nas vinhetas dos programas |
| `rede_vanguarda_2004_letreiro_4k_transparente.png` | Só o letreiro VANGUARDA prateado, fundo transparente (RGBA) |

## Fonte e caracteres especiais
- **ITC Avant Garde Gothic Std Bold**. A Bold ficou mais parecida com o letreiro da vinheta do que a Demi
  (correlação 0,89 contra 0,83 no quadro da logo), com tracking de −40 unidades.
- O V e o A da marca são glifos alternativos da área de uso privado da fonte:
  - V → `U+E04F` (`V.alt02`): haste esquerda vertical e diagonal à direita;
  - A → `U+E000` (`A.alt01`): diagonal à esquerda e haste direita vertical.
- O kerning do par V/A vem da tabela GPOS da fonte (−275 unidades na Bold).
- **As fontes são comerciais (licença Adobe/ITC) e não estão no repositório**: `fontes/`, `*.ttf` e `*.otf`
  estão no `.gitignore`.

## Como renderizar
```
pip install numpy scipy opencv-python-headless fonttools pillow
# copie a fonte para identidade-2004/fontes/ITCAvantGardeStd-Bold.ttf (ou use --fonte)
python3 render_identidade.py              # as 4 peças em png/
python3 render_identidade.py --pecas 3    # só uma peça (1 e 2 saem do mesmo render)
```
Leva cerca de 1 minuto no total num processador de 4 núcleos.

## Como foi feito
- `texto.py`: layout com kerning GPOS, troca do V e do A pelos glifos especiais e contornos da fonte.
- `logo_v.py`: o cilindro é traçado analiticamente (ray-casting em numpy, superamostragem 3x3).
  O corte do V tem um chanfro de arco-íris voltado para a câmera; por ele se vê a parede interna do fundo.
  Cores medidas nos quadros da vinheta: arco-íris do violeta (topo) ao magenta (base),
  face esquerda lavanda, face direita azulada, parede do fundo escurecendo para o alto.
- `letreiro.py`: letreiro com chanfro reto de 45° e luz vindo da direita (chanfros da esquerda escuros, como na vinheta),
  com o degradê horizontal medido no letreiro original. O chanfro usa a distância exata até os contornos da fonte.
- `extrusao.py`: texto extrudado com chanfro arredondado, renderizado por fatias de profundidade em perspectiva,
  com normais exatas a partir dos contornos e reflexo de um ambiente de estúdio para o cromado.
  O traçado dos raios (`tracar`) fica separado do sombreamento.
- `bloco.py`: posição das linhas VAN / GUAR / DA (entrelinha, recuo do VAN, DA alinhado à direita).
- `cena3d.py`: cena com vários objetos 3D num mesmo z-buffer, material por letra (cromado, plástico,
  metal colorido, degradê) e camadas por grupo para efeitos 2D como brilho.
