const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.gif': 'image/gif', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  if (req.url === '/') { res.writeHead(302, { Location: '/app/index.html' }).end(); return; }
  let file;
  try { const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); file = path.resolve(root, '.' + (pathname === '/' ? '/app/index.html' : pathname)); } catch { res.writeHead(400).end(); return; }
  const relative = path.relative(root, file);
  if (relative.startsWith('..') || !['app', 'assets'].includes(relative.split(path.sep)[0])) { res.writeHead(403).end(); return; }
  fs.readFile(file, (error, data) => { if (error) { res.writeHead(404).end('Not found'); return; } res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream'); res.end(data); });
});
server.listen(4173, '127.0.0.1', () => console.log('看山预览：http://127.0.0.1:4173'));
server.on('error', error => { console.error(error.message); process.exitCode = 1; });
