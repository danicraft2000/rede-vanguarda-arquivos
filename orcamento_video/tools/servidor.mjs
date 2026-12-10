// Servidor estático mínimo (os módulos ES do three.js não carregam via file://).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.wav': 'audio/wav',
};

export function servir(raiz) {
  const base = path.resolve(raiz);
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const arq = path.resolve(base, '.' + rel);
    if (!arq.startsWith(base)) { res.writeHead(403); return res.end(); }
    fs.readFile(arq, (err, dados) => {
      if (err) { res.writeHead(404); return res.end('não encontrado'); }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'max-age=3600' });
      res.end(dados);
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({
    url: `http://127.0.0.1:${server.address().port}/`,
    fechar: () => new Promise((f) => server.close(f)),
  })));
}
