# Casarão da Rede Vanguarda de Fãs: maquete 3D

Site 3D que roda no navegador e mostra o complexo residencial dos sonhos em Taubaté (SP), com orçamento de R$ 350 milhões. Foi feito para funcionar bem no tablet, com toque.

Projeto de fã, sem ligação oficial com a Rede Vanguarda, TV Globo, McDonald's, Epic Games (Fortnite) ou as marcas de carros. Não usa logotipos oficiais.

## Como abrir

Abra `dist/index.html` no navegador. A página é um arquivo só, com tudo dentro; só as fontes vêm do Google Fonts.

## O que dá para fazer

- **Aérea**: gire, aproxime e toque nos números para ver cada uma das 18 áreas.
- **Tour**: a câmera passa por todas as áreas, com legenda.
- **A pé**: ande pelo complexo com o joystick, na altura dos olhos.
- **Andares**: a mansão separada em camadas, do 2º subsolo ao 4º andar, com os móveis de cada cômodo e o nome dos ambientes.
- **Hora do dia**: do amanhecer à noite, com as luzes acesas.
- **Orçamento**: a divisão dos R$ 350 milhões.
- **Reservar visita**: simulação do pedido de autorização. Fica salvo só no aparelho e nada é enviado.

## Como gerar de novo

```
npm install
node build.mjs          # versão final, compacta (dist/index.html)
node build.mjs --dev    # versão de teste, sem compactar
```

O código fica em `src/`: `main.js` monta a cena, `ui.js` cuida dos painéis, `layout.js` tem a planta do complexo e dos andares, e cada área tem o seu arquivo em `src/areas/`. Os móveis dos andares estão em `src/areas/interiores.js`. A planta de implantação está em `plano/`.
