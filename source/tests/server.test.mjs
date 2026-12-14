// Server tests: updater installs dist/app.json into a fake D1, loader serves it.
import fs from 'node:fs';
import assert from 'node:assert';
import { fakeD1 } from './fakeD1.mjs';
const dist = new URL('../../dist/', import.meta.url);
const appText = fs.readFileSync(new URL('app.json', dist), 'utf8');
const buildTxt = fs.readFileSync(new URL('build.txt', dist), 'utf8');
globalThis.fetch = async url => {
  const u = String(url);
  if (u.includes('/test/build.txt')) return new Response(buildTxt);
  if (u.includes('/test/app.json')) return new Response(appText);
  return new Response('nf', { status: 404 });
};
const updater = (await import('../workers/updater.js')).default;
const loader = (await import('../workers/loader.js')).default;
const db = fakeD1(), env = { TEST_DB: db, DB: db };
let r = await loader.fetch(new Request('https://x/'), env); assert.match(await r.text(), /Almost ready/);
const tasks = []; await updater.scheduled({}, env, { waitUntil: p => tasks.push(p) }); await Promise.all(tasks);
assert.equal((await db.prepare("SELECT v FROM appmeta WHERE k='ghbuild'").first()).v, buildTxt.trim());
tasks.length = 0; await updater.scheduled({}, env, { waitUntil: p => tasks.push(p) }); await Promise.all(tasks);
assert.match((await db.prepare("SELECT v FROM appmeta WHERE k='ghlast'").first()).v, /up_to_date/);
await new Promise(r => setTimeout(r, 10));
const app = JSON.parse(appText);
for (const [p, type] of [['/', 'text/html'], ['/sw.js', 'javascript'], ['/manifest.webmanifest', 'manifest'], ['/icon.svg', 'svg'], ['/icon-192.png', 'png'], ['/icon-512.png', 'png'], ['/apple-touch-icon.png', 'png']]) {
  r = await loader.fetch(new Request('https://x' + p), env); assert.equal(r.status, 200, p); assert.ok(r.headers.get('content-type').includes(type), p);
}
r = await loader.fetch(new Request('https://x/'), env); const html = await r.text();
assert.ok(html.includes('v' + app.label) && html.includes(app.build), 'version shown');
assert.equal(r.headers.get('X-Frame-Options'), 'DENY');
const tag = r.headers.get('ETag'); assert.ok(tag);
r = await loader.fetch(new Request('https://x/', { headers: { 'If-None-Match': tag } }), env); assert.equal(r.status, 304);
r = await loader.fetch(new Request('https://x/api/health'), env); const h = await r.json(); assert.equal(h.build, app.build); assert.equal(h.ok, true); assert.equal(h.app, 'stackpulse');
// webhook signature
env.HOOK_SECRET = 'abc123';
r = await updater.fetch(new Request('https://u/hook', { method: 'POST', body: '{}', headers: { 'X-GitHub-Event': 'ping', 'X-Hub-Signature-256': 'sha256=00' } }), env, { waitUntil() {} });
assert.equal(r.status, 401);
const body = '{"zen":"x"}'; const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('abc123'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
const sig = 'sha256=' + Buffer.from(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))).toString('hex');
r = await updater.fetch(new Request('https://u/hook', { method: 'POST', body, headers: { 'X-GitHub-Event': 'ping', 'X-Hub-Signature-256': sig } }), env, { waitUntil() {} });
assert.equal(await r.text(), 'pong');
// admin: no password set refuses; lockout after 5 wrong tries
const tryPw = async pw => { const fd = new FormData(); fd.append('pw', pw); fd.append('f', new Blob([appText]), 'app.json'); return (await loader.fetch(new Request('https://x/admin', { method: 'POST', body: fd, headers: { 'CF-Connecting-IP': '1.2.3.4' } }), env)).text(); };
assert.match(await tryPw('x'), /Wrong password/);
env.ADMIN_PASSWORD = 'right';
for (let i = 0; i < 4; i++) await tryPw('nope');
assert.match(await tryPw('right'), /Too many/);
const fd = new FormData(); fd.append('pw', 'right'); fd.append('f', new Blob([appText]), 'app.json');
assert.match(await (await loader.fetch(new Request('https://x/admin', { method: 'POST', body: fd, headers: { 'CF-Connecting-IP': '5.6.7.8' } }), env)).text(), /Installed/);
// wrong app refused
const fd2 = new FormData(); fd2.append('pw', 'right'); fd2.append('f', new Blob([JSON.stringify({ app: 'other', html: 'x', build: 'b' })]), 'a.json');
assert.match(await (await loader.fetch(new Request('https://x/admin', { method: 'POST', body: fd2, headers: { 'CF-Connecting-IP': '5.6.7.9' } }), env)).text(), /not a StackPulse/);
console.log('server tests: all passed');
