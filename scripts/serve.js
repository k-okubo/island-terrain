// 開発用の静的サーバー。自分のパソコンからだけ開ける。PORT で番号を変えられる。
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), PORT = Number(process.env.PORT) || 5173;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = normalize(join(ROOT, path === '/' ? 'index.html' : path)), type = TYPES[extname(file)];
    if (!type || !file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) throw Error('not served');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT} で開けます (終了は Ctrl+C)`))
  .on('error', e => { console.error(e.code === 'EADDRINUSE' ? `ポート ${PORT} は使用中です。PORT=8080 npm start のように変えてください。` : e.message); process.exit(1); });
