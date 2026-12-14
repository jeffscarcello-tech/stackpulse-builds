// Local copy of the site for browser tests: http://127.0.0.1:8787/ (loader + fake D1 with dist/app.json installed).
import http from 'node:http';
import fs from 'node:fs';
import { fakeD1 } from './fakeD1.mjs';
const appText = fs.readFileSync(new URL('../../dist/app.json', import.meta.url), 'utf8');
const loader = (await import('../workers/loader.js')).default;
const db = fakeD1(), env = { DB: db };
await db.prepare('CREATE TABLE IF NOT EXISTS appmeta (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run();
await db.prepare('CREATE TABLE IF NOT EXISTS apppart (ver TEXT NOT NULL, i INTEGER NOT NULL, d TEXT NOT NULL, PRIMARY KEY (ver, i))').run();
await db.prepare('INSERT INTO apppart VALUES (?1, 0, ?2)').bind('v1', appText).run();
await db.prepare("INSERT INTO appmeta VALUES ('cur', ?1)").bind(JSON.stringify({ ver: 'v1', n: 1 })).run();
const port = +(process.env.PORT || 8787);
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const r = await loader.fetch(new Request('http://127.0.0.1:' + port + req.url, { method: req.method, headers: req.headers, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks) }), env, { waitUntil() {} });
  res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, '127.0.0.1', () => console.log('dev server on', port));
