// Lista das áreas que entram na barra de carregamento (cada uma é uma etapa).
import { buildMansao } from './mansao.js';
import { buildEntrada } from './entrada.js';
import { buildCapela } from './capela.js';
import { buildLazer } from './lazer.js';
import { buildFestas } from './festas.js';
import { buildEsportes } from './esportes.js';
import { buildFortnite } from './fortnite.js';
import { buildTV } from './tv.js';
import { buildPlantacao } from './plantacao.js';
import { setupInteriores } from './interiores.js';
export { world } from './world.js';
export const AREA_BUILDERS = [
  { w: 4, msg: 'Erguendo o portal e a guarita 24h…', build: (scene) => buildEntrada(scene) },
  { w: 6, msg: 'Levantando a mansão estilo Califórnia…', build: (scene) => { const g = buildMansao(scene); setupInteriores(scene); return g; } },
  { w: 3, msg: 'Benzendo a Capela Nossa Senhora Aparecida…', build: (scene) => buildCapela(scene) },
  { w: 4, msg: 'Enchendo o parque aquático e acendendo a churrasqueira…', build: (scene) => buildLazer(scene) },
  { w: 4, msg: 'Dourando o Salão de Festas Francês…', build: (scene) => buildFestas(scene) },
  { w: 4, msg: 'Pintando as 16 quadras e ligando os refletores…', build: (scene) => buildEsportes(scene) },
  { w: 3, msg: 'Montando a Área de Treino (rampas, torre e a tempestade roxa)…', build: (scene) => buildFortnite(scene) },
  { w: 3, msg: 'Ligando as emissoras de TV e as torres de transmissão…', build: (scene) => buildTV(scene) },
  { w: 4, msg: 'Plantando cacau, milho, amoras, pimenta, cenoura, abacate e banana…', build: (scene) => buildPlantacao(scene) },
];
