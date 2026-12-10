// Renderiza um intervalo de quadros do vídeo em paralelo (vários Chromium) e grava
// um .mp4 por trabalhador em saida/partes/. O montar.sh junta as partes e o áudio.
//
// Uso: node render.mjs --de=0 --ate=600 [--trab=4] [--saida=saida]
//   --de/--ate: quadros (30 qps), --ate exclusivo. Sem --ate vai até o fim do vídeo.
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { servir } from './tools/servidor.mjs';

const RAIZ = path.dirname(new URL(import.meta.url).pathname);
const LT = JSON.parse(fs.readFileSync(path.join(RAIZ, 'src/linha_do_tempo.json'), 'utf-8'));
const arg = (n, pad) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.split('=')[1] : pad; };
const total = Math.round(LT.duracao * LT.fps);
const de = +arg('de', 0), ate = Math.min(+arg('ate', total), total), ntrab = +arg('trab', 4);
const saida = path.resolve(RAIZ, arg('saida', 'saida'));
const partes = path.join(saida, 'partes');
fs.mkdirSync(partes, { recursive: true });

const srv = await servir(RAIZ);
const faixas = [];
const passo = Math.ceil((ate - de) / ntrab);
for (let a = de; a < ate; a += passo) faixas.push([a, Math.min(ate, a + passo)]);

const inicio = Date.now();
let feitos = 0;
const relatar = () => {
  const s = (Date.now() - inicio) / 1000;
  process.stdout.write(`\r  ${feitos}/${ate - de} quadros deste bloco · ${(feitos / s).toFixed(1)} q/s   `);
};

async function trabalhar([a, b]) {
  const nome = path.join(partes, `parte_${String(a).padStart(5, '0')}_${String(b).padStart(5, '0')}.mp4`);
  const tmp = nome + '.tmp.mp4';
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(LT.fps), '-c:v', 'png', '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=bicubic,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-tune', 'animation', '-crf', '16', '-g', '60',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', tmp],
  { stdio: ['pipe', 'inherit', 'inherit'] });
  const fim = new Promise((ok, erro) => ff.on('close', (c) => (c === 0 ? ok() : erro(new Error('ffmpeg saiu com ' + c)))));
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pag = await nav.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  pag.on('pageerror', (e) => console.error('\nERRO NA PÁGINA:', e.message));
  await pag.goto(srv.url + 'index.html');
  await pag.evaluate(() => window.pronto);
  const cdp = await pag.context().newCDPSession(pag);
  for (let q = a; q < b; q++) {
    await pag.evaluate((t) => window.seek(t), q / LT.fps);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, clip: { x: 0, y: 0, width: 960, height: 540, scale: 2 } });
    const buf = Buffer.from(data, 'base64');
    if (!ff.stdin.write(buf)) await new Promise((ok) => ff.stdin.once('drain', ok));
    feitos++;
    if (feitos % 10 === 0) relatar();
  }
  ff.stdin.end();
  await fim;
  await nav.close();
  fs.renameSync(tmp, nome);
}

await Promise.all(faixas.map(trabalhar));
relatar();
const s = (Date.now() - inicio) / 1000;
console.log(`\nBloco ${de}-${ate} pronto em ${s.toFixed(0)} s (${((ate - de) / s).toFixed(1)} quadros/s).`);
await srv.fechar();
