// The "Update" banner with a real service worker: it may appear only for a real release (a higher version number).
// Local: node tests/update.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
let pw; for (const s of [process.env.PLAYWRIGHT_MODULE || 'playwright', '/opt/npm-tools/node_modules/playwright/index.mjs']) { try { pw = await import(s); pw = pw.default || pw; break; } catch (e) {} }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
let ver = 1000, stamp = 0;
const srv = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const p = path.join(ROOT, f);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  let b = fs.readFileSync(p);
  if (f === '/sw.js') b = Buffer.from(String(b).replace(/vocab-v\d+/, 'vocab-v' + ver));
  if (f === '/index.html') b = Buffer.from(String(b).replace(/(name="app-ver" content=")\d+/, '$1' + ver));
  /* like GitHub Pages: another stamp from another server for the same file */
  r.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream', etag: `W/"${++stamp}"`, 'cache-control': 'max-age=0' }); r.end(b);
}).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r)); const U = `http://127.0.0.1:${srv.address().port}/`;
const exe = process.env.CHROME || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const br = await pw.chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const pg = await (await br.newContext()).newPage();
await pg.route(u => !u.href.startsWith(U), r => r.abort());
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const st = () => pg.evaluate(() => ({ ready: UPD_READY, v: APP_VER, banner: !!document.getElementById('updb') }));
await pg.goto(U); await pg.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
let any = false; for (let i = 0; i < 5; i++) { await pg.reload(); await pg.waitForTimeout(1800); const s = await st(); any = any || s.ready || s.banner; }
ok(!any, 'пять открытий с разными метками сервера, выпуска нет — плашки нет');
ver = 1001; await pg.evaluate(() => updCheck());
await pg.waitForFunction(() => UPD_READY, null, { timeout: 20000 }).catch(() => {});
ok((await st()).ready, 'настоящий выпуск замечен');
await pg.evaluate(() => { UPD_AT = Date.now() - 11 * 60000; UPD_LAST = Date.now(); updTick(); });
ok((await st()).banner, 'плашка для настоящего выпуска показана');
await Promise.all([pg.waitForNavigation(), pg.click('#updb .go')]); await pg.waitForTimeout(2500);
let s = await st(); ok(s.v === 1001 && !s.ready && !s.banner, 'после «Обновить» открыта новая версия, второй плашки нет');
ver = 1000; await pg.reload(); await pg.waitForTimeout(2500); await pg.reload(); await pg.waitForTimeout(2000);
s = await st(); ok(s.v === 1001 && !s.ready, 'сервер со старой копией не откатывает приложение и не вызывает плашку');
await br.close(); srv.close(); process.exit(bad ? 1 : 0);
