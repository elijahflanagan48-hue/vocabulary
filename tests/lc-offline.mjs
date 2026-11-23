// NOEON Words — automatic checks before a release.
// Runs the app in a headless phone browser with the network switched off and a fake server,
// and walks through the main scenarios. Exit code 0 = everything passed.
// Local:  node tests/run.mjs        (serves the folder itself)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let pw;
for(const spec of [process.env.PLAYWRIGHT_MODULE || 'playwright', '/opt/npm-tools/node_modules/playwright/index.mjs', path.join(process.env.HOME||'', '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs')]){try{pw=await import(spec);break;}catch(e){}}
if(!pw)throw Error('Install Playwright or set PLAYWRIGHT_MODULE.');
const { chromium, devices } = pw;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACTS=process.env.LC_ARTIFACT_DIR || path.join(process.env.TMPDIR||'/tmp','noeon-lc-checks');fs.mkdirSync(ARTIFACTS,{recursive:true});
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.css': 'text/css', '.svg': 'image/svg+xml' };
let overrideManifest=null;
const srv = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html';
  if(f==='/lc/index.json'&&overrideManifest){r.writeHead(200,{'Content-Type':'application/json'});return r.end(JSON.stringify(overrideManifest));}
  const p = path.join(ROOT, f);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
}).listen(0,'127.0.0.1');
await new Promise((resolve,reject)=>{srv.once('listening',resolve);srv.once('error',reject);});
const PORT = srv.address().port;

const exe = process.env.CHROME || (fs.existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const ctx=await browser.newContext({...devices['iPhone 13']}),pg=await ctx.newPage(),errors=[];pg.on('pageerror',e=>errors.push(e.message));await pg.route(u=>!u.href.startsWith('http://127.0.0.1:'+PORT),r=>r.abort());
const assert=(c,m)=>{if(!c)throw Error(m);};
try{
 await pg.goto('http://127.0.0.1:'+PORT+'/');await pg.waitForFunction(()=>typeof LC==='object');await pg.evaluate(()=>{window.confirm=()=>true;S.settings.lang='ru';S.settings.theme='light';applyTheme();});
 await pg.evaluate(()=>navigator.serviceWorker.ready);await pg.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const version=await pg.evaluate(async()=>{const d=await LC.load();go('lc');return d.manifest.version;});
 await pg.waitForFunction(async()=>{const c=await caches.open('noeon-lc-v1');return (await c.keys()).length>=6;});
 await pg.waitForTimeout(1000);await pg.screenshot({path:path.join(ARTIFACTS,'lc-hub-light.png')});
 await pg.evaluate(()=>LC.openText(10));await pg.waitForTimeout(1000);await pg.screenshot({path:path.join(ARTIFACTS,'lc-text-light.png')});
 await pg.evaluate(()=>{S.settings.theme='dark';applyTheme();});await pg.waitForTimeout(1000);await pg.screenshot({path:path.join(ARTIFACTS,'lc-text-dark.png')});
 const entries=await pg.evaluate(async()=>{const c=await caches.open('noeon-lc-v1');return (await c.keys()).map(r=>r.url);});assert(entries.filter(x=>/[?&]v=[a-f0-9]{64}/.test(x)).length===5,'packs not versioned');console.log('✓ real SW: six LC cache entries, five versioned packs');
 await ctx.setOffline(true);await pg.reload();await pg.waitForFunction(()=>typeof LC==='object');
 const offline=await pg.evaluate(async()=>{const d=await LC.load();go('lcbank');const n=document.querySelector('#app').innerText.includes('584');LC.openText(12);const t=d.texts.find(t=>t.id===12);t.gaps.forEach((g,i)=>LC.choose(i,g.a));LC.submit();writeNow();return {version:d.manifest.version,mask:S.stats.lc.t[12].mask,n};});assert(offline.version===version&&offline.mask===127&&offline.n,'offline data failed');
 await pg.reload();await pg.waitForFunction(()=>typeof LC==='object');const persisted=await pg.evaluate(async()=>{await LC.load();LC.review(12);return S.stats.lc.t[12]?.mask;});assert(persisted===127,'offline completed answer lost after reload');console.log('✓ offline: bank, text, grading and completed attempt survive reload');
 await ctx.setOffline(false);overrideManifest=JSON.parse(fs.readFileSync(path.join(ROOT,'lc/index.json')));overrideManifest.version='incomplete-update';overrideManifest.files['ege-1.json'].hash='0'.repeat(64);
 await pg.reload();await pg.waitForFunction(()=>typeof LC==='object');const fallback=await pg.evaluate(async()=>{const d=await LC.load();return {version:d.manifest.version,saved:JSON.parse(localStorage.getItem('noeon.lc.manifest')).version};});assert(fallback.version===version&&fallback.saved===version,'partial update replaced a complete corpus');console.log('✓ incomplete update: exact hash checked; previous complete version restored');
 assert(errors.length===0,errors.join('\n'));console.log('OFFLINE: 3/3');
}catch(e){console.error(e);process.exitCode=1;}finally{await browser.close();srv.close();}
