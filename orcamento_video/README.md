# Vídeo de orçamento: vinhetas da Rede Vanguarda (2004) em 3D

Vídeo de 3min10s (1920×1080, 30 qps) que apresenta o plano e o orçamento para recriar as
20 vinhetas de 2004 em animação 3D com trilhas recriadas, contratando pelo 99Freelas, dentro do
teto de R$ 8.750 do Prêmio Empreenda Senac. O roteiro, as tabelas e as premissas estão em
[ROTEIRO.md](ROTEIRO.md).

A animação é uma página HTML com linha do tempo determinística: `window.seek(t)` desenha o
quadro do instante `t`. O 3D (paredão de pirâmides e letras VAN GUAR DA cromadas) é feito em
three.js. O Chromium sem interface do Playwright tira um print por quadro e o ffmpeg codifica.

## Estrutura

| Arquivo | Função |
|---|---|
| `src/data.js` | Fonte única dos números: vinhetas, níveis, taxa, teto e cálculo das opções A e B |
| `src/linha_do_tempo.json` | Tempos das cenas, da montagem e dos eventos do 3D (lido também pela trilha) |
| `src/main.js`, `src/style.css`, `index.html` | As 11 cenas |
| `src/three3d.js` | Cenas 3D (three.js) |
| `tools/conferir_orcamento.mjs` | Imprime o orçamento e confere se tudo cabe no teto |
| `tools/trilha.py` | Gera a trilha (música + efeitos + trechos originais) |
| `tools/extrair_referencias.sh` | Extrai do vídeo original as miniaturas e os trechos da montagem |
| `tools/ttf2typeface.py` | Converte a fonte TTF para o formato de fonte do three.js |
| `tools/previa.mjs` | Salva quadros de prévia em instantes escolhidos |
| `render.mjs` | Render em paralelo, em partes MP4 |
| `montar.sh` | Junta as partes e mixa a trilha (loudnorm em 2 passagens) |

## Como gerar o vídeo

Os arquivos abaixo **não estão no repositório**: as fontes ITC Avant Garde são comerciais e o
vídeo original pertence à Rede Vanguarda.

1. Coloque as fontes em `assets/fonts/ITCAvantGardeStd-Bold.ttf` e `assets/fonts/ITCAvantGardeStd-Demi.ttf`.
2. Instale as dependências e prepare os recursos (Node 20+, Python 3 com numpy, scipy e fontTools, ffmpeg):

   ```bash
   npm install
   python3 -I tools/ttf2typeface.py assets/fonts/ITCAvantGardeStd-Bold.ttf assets/fonts/avantgarde_bold.typeface.json
   tools/extrair_referencias.sh /caminho/Vinhetas_da_Rede_Vanguarda_-_2004.mp4
   npm run conferir
   python3 -I tools/trilha.py saida/trilha.wav
   ```

3. Renderize e monte (o Chromium precisa de WebGL; sem GPU, o SwiftShader já é usado):

   ```bash
   node render.mjs --de=0 --ate=5700 --trab=4 --saida=saida
   ./montar.sh saida
   ```

   O resultado sai em `saida/Orcamento_Recriacao_Vinhetas_Vanguarda_2004.mp4`. O render pode ser
   feito em blocos (`--de`/`--ate`); o `montar.sh` confere se as partes cobrem o vídeo inteiro.

Prévia de quadros soltos: `node tools/previa.mjs pasta 10.5 44 132`.
