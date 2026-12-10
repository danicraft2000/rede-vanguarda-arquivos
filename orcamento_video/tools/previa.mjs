// Gera quadros de prévia (storyboard) em instantes escolhidos.
// Uso: node tools/previa.mjs PASTA_SAIDA t1 t2 ...
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
import path from 'node:path';
import fs from 'node:fs';

const [saida, ...tempos] = process.argv.slice(2);
fs.mkdirSync(saida, { recursive: true });
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const srv = await servir(raiz);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console:', m.text()); });
p.on('pageerror', (e) => console.log('ERRO NA PÁGINA:', e.message));
await p.goto(srv.url + 'index.html');
await p.evaluate(() => window.pronto);
for (const t of tempos.map(Number)) {
  await p.evaluate((t) => window.seek(t), t);
  const nome = path.join(saida, `t_${t.toFixed(2).padStart(7, '0')}.jpg`);
  await p.screenshot({ path: nome, type: 'jpeg', quality: 88 });
  console.log(nome);
}
await b.close(); await srv.fechar();
