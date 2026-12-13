import { renderGeorge } from './render-george.mjs';
// Tiny static server for local use and the end-to-end test. No dependencies.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const checkout = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
  '.mp3': 'audio/mpeg', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ogg': 'audio/ogg',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain',
};

export function serve(port = Number(process.env.PORT) || 8080, root = checkout) {
  const server = http.createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p === '/api/george') {
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
        if (!local || req.method !== 'POST' || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host) ||
            req.headers.origin !== 'http://' + req.headers.host ||
            req.headers['content-type'] !== 'application/json' ||
            !(Number(req.headers['content-length']) <= 30000)) {
          res.writeHead(403).end();
          return;
        }
        let body = '';
        req.setEncoding('utf8');
        for await (const chunk of req) body += chunk;
        const {text} = JSON.parse(body);
        if (typeof text !== 'string' || !text.trim() || text.length > 2500) {
          res.writeHead(400).end();
          return;
        }
        try {
          const audio = await renderGeorge(text);
          res.writeHead(200, {'Content-Type':'audio/mpeg', 'Cache-Control':'no-store'}).end(audio);
        } catch {
          // Local generation is optional. An empty response selects device speech.
          res.writeHead(204, {'Cache-Control':'no-store'}).end();
        }
        return;
      }
      if (p.endsWith('/')) p += 'index.html';
      const file = path.join(root, p);
      if (!file.startsWith(root + path.sep)) throw new Error('outside root');
      const body = await fs.readFile(file);
      if (file.endsWith('.mp3')) res.setHeader('Vary', 'Accept-Encoding, Range');
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
    }
  });
  return new Promise((resolve) => server.listen(port, process.env.MEMORY_HOST, () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await serve();
  console.log(`Keep in Mind running at http://localhost:${s.address().port}`);
}
