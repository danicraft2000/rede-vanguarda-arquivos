// Renderiza a vinheta quadro a quadro (Chromium headless) e monta o MP4.
//
//   node render/render.mjs                       → todos os quadros (JPEG) em out/quadros
//   node render/render.mjs --de 0 --ate 149      → só um trecho (para acompanhar o progresso)
//   node render/render.mjs --fotos 1.4,3.9,12    → PNGs de conferência em out/fotos
//   node render/render.mjs --mp4                 → junta quadros + trilha em out/*.mp4
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'out');
const QUADROS = path.join(OUT, 'quadros');

const args = process.argv.slice(2);
const opt = (nome, padrao) => {
  const i = args.indexOf(`--${nome}`);
  return i >= 0 ? args[i + 1] : padrao;
};
const tem = (nome) => args.includes(`--${nome}`);

async function abrir() {
  const { chromium } = require('playwright');
  const srv = await startServer(0);
  const port = srv.address().port;
  const browser = await chromium.launch({ args: ['--disable-gpu-vsync', '--force-color-profile=srgb'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('console', (m) => { if (m.type() !== 'log') console.log('[página]', m.text()); });
  page.on('pageerror', (e) => console.error('[erro na página]', e.message));
  await page.goto(`http://127.0.0.1:${port}/index.html?render=1`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  const info = await page.evaluate(() => ({ dur: window.__duration, fps: window.__fps }));
  return { srv, browser, page, ...info };
}

async function salvar(page, t, arquivo, tipo) {
  const url = await page.evaluate(([tt, tp]) => window.__frame(tt, tp, 0.95), [t, tipo]);
  fs.writeFileSync(arquivo, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
}

async function fotos(lista) {
  const { srv, browser, page } = await abrir();
  const dir = path.join(OUT, 'fotos');
  fs.mkdirSync(dir, { recursive: true });
  for (const t of lista) {
    const arq = path.join(dir, `t${t.toFixed(2)}.png`);
    await salvar(page, t, arq, 'image/png');
    console.log('foto', path.relative(ROOT, arq));
  }
  await browser.close();
  srv.close();
}

async function quadros() {
  const { srv, browser, page, dur, fps } = await abrir();
  const total = Math.round(dur * fps);
  const de = Number(opt('de', 0));
  const ate = Math.min(Number(opt('ate', total - 1)), total - 1);
  fs.mkdirSync(QUADROS, { recursive: true });
  const t0 = Date.now();
  for (let q = de; q <= ate; q++) {
    await salvar(page, q / fps, path.join(QUADROS, `q_${String(q).padStart(5, '0')}.jpg`), 'image/jpeg');
    const feitos = q + 1;
    if (feitos % 30 === 0 || q === ate) {
      const s = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`quadro ${feitos}/${total} renderizado (${(100 * feitos / total).toFixed(0)}%) — ${s} s neste trecho`);
    }
  }
  await browser.close();
  srv.close();
}

function mp4() {
  const fps = 30;
  const audio = path.join(ROOT, opt('audio', 'assets/audio-encerramento-longa.wav'));
  const saida = path.join(OUT, opt('saida', 'RVA_4anos_encerramento_longa_1080p.mp4'));
  const n = fs.readdirSync(QUADROS).filter((f) => f.endsWith('.jpg')).length;
  console.log(`montando MP4 com ${n} quadros + ${path.relative(ROOT, audio)}`);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y',
    '-framerate', String(fps), '-i', path.join(QUADROS, 'q_%05d.jpg'), '-i', audio,
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16',
    '-pix_fmt', 'yuv420p', '-r', String(fps), '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
    '-movflags', '+faststart', '-shortest', saida], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status || 1);
  console.log('pronto:', path.relative(ROOT, saida));
}

if (tem('mp4')) mp4();
else if (tem('fotos')) await fotos(opt('fotos', '').split(',').map(Number));
else await quadros();
