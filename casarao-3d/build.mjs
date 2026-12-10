// Gera dist/index.html com todo o código embutido (abre direto do arquivo e como link).
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const dev = process.argv.includes('--dev');
const r = await esbuild.build({
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: !dev, write: false,
  target: ['es2020', 'safari15'], legalComments: 'none', charset: 'utf8', logLevel: 'warning',
});
const js = r.outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1');
const html = readFileSync('src/index.html', 'utf8');
const i = html.indexOf('/*__BUNDLE__*/');
if (i < 0) throw new Error('marcador do bundle não encontrado');
const out = html.slice(0, i) + js + html.slice(i + '/*__BUNDLE__*/'.length);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', out);
console.log(`dist/index.html: ${(out.length / 1024).toFixed(0)} KB`);
