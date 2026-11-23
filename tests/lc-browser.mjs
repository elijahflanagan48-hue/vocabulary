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
const srv = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html';
  const p = path.join(ROOT, f);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
}).listen(0,'127.0.0.1');
await new Promise((resolve,reject)=>{srv.once('listening',resolve);srv.once('error',reject);});
const PORT = srv.address().port;

const exe = process.env.CHROME || (fs.existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const results = []; let failed = 0;

async function page() {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const pg = await ctx.newPage();
  pg.errs = [];
  pg.on('pageerror', e => pg.errs.push(e.message));
  await pg.route(u => !u.href.startsWith('http://127.0.0.1:' + PORT), r => r.abort());
  await pg.goto(`http://127.0.0.1:${PORT}/index.html`);
  await pg.waitForFunction(() => typeof go === 'function' && typeof S === 'object');
  await pg.evaluate(() => { window.confirm = () => true; window.alert = () => {}; S.settings.lang = 'ru'; S.settings.theme = 'light'; });
  return pg;
}
async function check(name, fn) {
  const pg = await page();
  await pg.evaluate(SEED);
  try {
    const r = await fn(pg);
    if (pg.errs.length) throw new Error('ошибка на странице: ' + pg.errs[0]);
    results.push(['ok', name, r || '']);
  } catch (e) { failed++; results.push(['FAIL', name, String(e.message || e).split('\n')[0].slice(0, 300)]); }
  await pg.context().close();
}

/* shared helpers injected into the page */
const SEED = () => {
  window.sleep = ms => new Promise(r => setTimeout(r, ms));
  window.assert = (c, m) => { if (!c) throw new Error(m); };
  window.txt = () => document.querySelector('#app').innerText;
  const W = (en, ru, ex, ok, bad, box) => Object.assign(newWord(en, ru, ex || ''), { ok: ok || 0, bad: bad || 0, box: box || 0 });
  S.sets = [{ id: 's1', name: 'Unit 1', lang: 'en', upd: 1, synced: true, words: [
    W('thorough', 'тщательный', 'The police carried out a thorough search of the house.', 1, 6),
    W('reluctant', 'неохотный', 'She was reluctant to admit that she had made a mistake.', 2, 5),
    W('reliable', 'надёжный', 'He is a reliable friend.', 3, 1, 1),
    W('relevant', 'актуальный', 'This question is not relevant to the topic.', 2, 0, 2),
    W('remarkable', 'замечательный', 'It was a remarkable achievement.'),
    W('receive', 'получать', 'Did you receive my letter?'),
    W('whereas', 'тогда как', '', 0, 4),
    W('go', 'идти', 'Yesterday we went to the park.', 0, 0, 3)]}];
  save();
};
/* a fake server: answers every request with the given rows */
const FAKE = (rows) => {
  const res = tb => ({ data: rows[tb] || [], error: null, count: (rows[tb] || []).length });
  const mk = tb => { const c = new Proxy(function () {}, { get: (_, k) => k === 'then' ? (f, g) => Promise.resolve(res(tb)).then(f, g)
    : (k === 'maybeSingle' || k === 'single') ? () => Promise.resolve({ data: (rows[tb] || [])[0] || null, error: null })
    : (k === 'insert' || k === 'upsert' || k === 'update' || k === 'delete') ? (x) => { (window.SENT = window.SENT || []).push([tb, k, x]); return mk(tb); }
    : () => c }); return c; };
  sb = { from: mk, rpc: (n) => Promise.resolve({ data: (rows.rpc || {})[n] ?? null, error: null }),
    channel: () => ({ on() { return this; }, subscribe() { return this; }, unsubscribe() {} }), removeChannel() {},
    auth: { signOut: () => Promise.resolve({}), getSession: () => Promise.resolve({ data: { session: null } }) },
    functions: { invoke: () => Promise.resolve({ data: {}, error: null }) } };
};

await check('вход из библиотеки, 50 текстов, 221 drill',async pg=>{
 await pg.evaluate(()=>go('library'));await pg.getByText('Multiple choice (ЕГЭ)',{exact:true}).click();await pg.waitForSelector('.lc-grid');
 return await pg.evaluate(()=>{assert(txt().includes('50 текстов'),'нет текстов');assert(txt().includes('221 коротких'),'нет drill');assert(!studyBusy,'загрузка не закончена');return txt().slice(-100);});
});
await check('текст ЕГЭ: разбор после семи ответов, без переключателя режимов',async pg=>pg.evaluate(async()=>{
 await LC.load();const ts=await fetch('lc/ege-1.json').then(r=>r.json());const x=ts[0];go('lctexts');assert(!txt().includes('Экзамен')&&!txt().includes('Тренировка'),'остался переключатель режимов');LC.openText(x.id);assert(studyBusy,'нет защиты занятия');LC.submit();assert(!S.stats.lc?.t?.[x.id],'принят пустой ответ');
 LC.choose(0,x.gaps[0].a);softRender();assert(document.querySelectorAll('.lc-feedback').length===0,'ранний разбор');assert(!txt().includes(x.gaps[0].expl),'показано пояснение');
 x.gaps.forEach((g,i)=>LC.choose(i,g.a));LC.submit();const a=S.stats.lc.t[x.id];assert(a.a.length===7&&a.mask===127&&a.mode==='practice','потеряны ответы');assert(document.querySelectorAll('.lc-feedback').length===7,'нет полного разбора');assert(statsBlob().lc.t[x.id].ts===a.ts,'не попало в синхронизацию');return a.a.join(',');
}));
await check('черновик переживает перезагрузку и не считается попыткой',async pg=>{
 await pg.evaluate(async()=>{await LC.load();LC.openText(3);LC.choose(2,1);writeNow();});await pg.reload();await pg.waitForSelector('.lc-questions');await pg.evaluate(()=>{window.assert=(c,m)=>{if(!c)throw Error(m);};});
 return await pg.evaluate(()=>{assert(document.querySelectorAll('fieldset')[2].querySelectorAll('[aria-pressed=true]').length===1,'потерян черновик');assert(!S.stats.lc?.t?.[3],'черновик засчитан');return 'ok';});
});
await check('старый экзаменационный черновик восстанавливается в едином режиме',async pg=>pg.evaluate(async()=>{
 const data=await LC.load();localStorage.setItem('noeon.lc.draft.local',JSON.stringify({id:9,ver:data.manifest.version,a:[null,2,null,null,null,null,null],mode:'exam',attempt:'old-exam',ts:Date.now()}));LC.openText(9);assert(document.querySelectorAll('fieldset')[1].querySelector('[aria-pressed=true]').innerText.includes('3'),'старый черновик потерян');assert(!txt().includes('Экзамен'),'старый режим показан');return 'ok';
}));
await check('drill: ошибка в ловушках, повторный клик не увеличивает счётчик',async pg=>pg.evaluate(async()=>{
 await LC.load();go('lcquick');LC.startDrill(false);const all=await fetch('lc/drill.json').then(r=>r.json()),prompt=document.querySelector('.lc-prompt').innerText;const g=all.find(d=>d.body.replace('{{gap}}','…')===prompt);assert(g,'не нашли вопрос');LC.drillAnswer((g.a+1)%4);const n=S.stats.lc.r[g.bank[0]].errors;LC.drillAnswer(g.a);assert(S.stats.lc.r[g.bank[0]].errors===n,'двойной учёт');assert(txt().includes(g.expl),'нет пояснения');go('lctraps');assert(txt().includes(g.pattern),'нет ловушки');return 'ok';
}));
await check('учитель: выбранный ответ, ключ, пояснение; свои stats не меняются',async pg=>pg.evaluate(async()=>{
 await LC.load();const all=await fetch('lc/ege-1.json').then(r=>r.json()),x=all.find(t=>t.id===42),answers=x.gaps.map(g=>(g.a+1)%4);S.stats.lc={v:1,t:{},r:{}};AUTH={user:{id:'teacher1'},profile:{role:'teacher'},ready:true,students:[{id:'student1',display_name:'<img src=x onerror=alert(1)>',stats:{lc:{t:{42:{ts:1234567,id:'attempt',a:answers,mask:0,mode:'exam',ver:'v1'}},r:{}}}}]};
 const own=JSON.stringify(S.stats);go('lc',{sid:'student1'});assert(txt().includes('1 / 50'),'читает не прогресс ученика');LC.review(42);assert(txt().includes(x.gaps[0].opts[answers[0]])&&txt().includes(x.gaps[0].expl),'нет выбора и пояснения');assert(!document.querySelector('#app img'),'HTML в имени');assert(!txt().includes('Следующий текст'),'разрешена запись');LC.openText(42);assert(JSON.stringify(S.stats)===own,'запись в свои stats');go('lcquick',{sid:'student1'});LC.startDrill(false);LC.drillAnswer(0);assert(JSON.stringify(S.stats)===own,'учительская тренировка меняет stats');return 'ok';
}));
await check('словарь: поиск, списки, добавление без дублей и четыре общих режима',async pg=>pg.evaluate(async()=>{
 await LC.load();go('lcbank',{q:'look after'});assert(txt().includes('look after'),'поиск');LC.addList();const n=S.sets.flatMap(s=>s.words).length;LC.addList();assert(S.sets.flatMap(s=>s.words).length===n,'дубли');
 for(const mode of ['cards','learn','test','match']){go('lcbank',{type:'choice'});LC.study(mode);assert(studyBusy,'фон сбрасывает '+mode);if(mode==='test'){assert(document.querySelector('#tn'),'не открылась настройка');closeSheet();}else assert(document.querySelector('#app').innerText.length>30,'пустой '+mode);}
 return 'ok';
}));
await check('завершение загрузки не уводит с другого экрана',async pg=>{
 await pg.route('**/lc/ege-1.json*',async route=>{await new Promise(r=>setTimeout(r,500));await route.continue();});
 await pg.evaluate(()=>{go('lc');if(!studyBusy)throw Error('загрузка не защищена');go('me');});await pg.waitForTimeout(900);
 return await pg.evaluate(()=>{assert(view.name==='me','поздняя перерисовка');return 'ok';});
});
await check('другой аккаунт не получает черновик и не завершает старую попытку',async pg=>pg.evaluate(async()=>{
 await LC.load();AUTH.user={id:'first'};LC.openText(8);LC.choose(0,1);AUTH.user={id:'second'};S.stats={};LC.submit();assert(!S.stats.lc?.t?.[8],'чужая попытка');render();assert(document.querySelectorAll('[aria-pressed=true]').length===0,'чужой черновик');return 'ok';
}));
await check('готовый текст после перезагрузки открывается с разбором',async pg=>{
 await pg.evaluate(async()=>{const d=await LC.load(),x=d.texts[0];LC.openText(x.id);x.gaps.forEach((g,i)=>LC.choose(i,g.a));LC.submit();writeNow();});await pg.reload();await pg.waitForSelector('.lc-feedback');return await pg.evaluate(()=>{if(view.name!=='lcreview'||document.querySelectorAll('.lc-feedback').length!==7)throw Error('результат не восстановлен');return 'ok';});
});
await check('синхронизация: после чтения более поздняя попытка отправляется целиком',async pg=>pg.evaluate(async(fake)=>{
 const record=(ts,id,mask)=>({ts,id,a:[1,2,3,0,1,2,3],mask,mode:'exam',ver:'v1'});S.stats.lc={t:{42:record(20,'local',1)},r:{}};S.stats.upd=Date.now();const wfBefore=JSON.stringify(S.stats.wf||{});eval('('+fake+')({profiles:[{id:"student",stats:{lc:{t:{42:record(30,"remote",2)},r:{}}}}]})');await pushPrefs('student');const patch=SENT.find(x=>x[0]==='profiles'&&x[1]==='update')[2];assert(patch.stats.lc.t[42].ts===30&&patch.stats.lc.t[42].mask===2,'смешались попытки');assert(patch.stats.lc.t[42].a.length===7,'потерян выбор');assert(JSON.stringify(S.stats.wf||{})===wfBefore,'изменена wf');return 'ok';
},FAKE.toString()));
await check('первый верный drill сохраняется, повтор клика не создаёт второе событие',async pg=>{
 const q=await pg.evaluate(async()=>{const d=await LC.load();S.stats.lc={v:2,t:{},r:{},u:{},future:{keep:'yes'}};go('lcquick');LC.startDrill(false);const body=document.querySelector('.lc-prompt').innerText,g=d.drills.find(x=>x.body.replace('{{gap}}','…')===body);LC.drillAnswer(g.a);const u=S.stats.lc.u[g.bank[0]];assert(u&&u.last_ok&&u.ok_ctx[0].q===g.id,'первый верный ответ потерян');assert(!S.stats.lc.r[g.bank[0]],'первый успех стал ловушкой');assert(statsBlob().lc.future.keep==='yes','потеряно неизвестное поле');const saved=JSON.stringify(u);LC.drillAnswer((g.a+1)%4);assert(JSON.stringify(S.stats.lc.u[g.bank[0]])===saved,'повторный клик записан');writeNow();return g.bank[0];});
 await pg.reload();await pg.waitForFunction(()=>typeof LC==='object');return pg.evaluate(async q=>{await LC.load();assert= (x,m)=>{if(!x)throw Error(m);};assert(S.stats.lc.u[q]?.last_ok,'успех потерян после reload');return 'ok';},q);
});
await check('прогресс ученика: два дня, разные ID, ошибка возвращает в ловушки',async pg=>pg.evaluate(async()=>{
 const d=await LC.load(),b=d.bank.find(b=>b.st==='attested'&&b.mc==='ok'),day=Date.UTC(2026,10,20);let u=LCCore.unitEvent(null,true,day,'a','q-one');u=LCCore.unitEvent(u,true,day+86400000,'b','q-two');S.stats.lc={u:{[b.id]:u},t:{},r:{}};go('lcprogress');assert(txt().includes('закреплено 1'),'не закреплена');assert(txt().includes('549 связок')&&txt().includes('Без упражнений: 262'),'неверные знаменатель/доступность');assert(txt().includes('По частоте'),'нет разбивки n');for(const row of document.querySelectorAll('.lc-statrow'))assert(row.querySelector('progress').getBoundingClientRect().top>=row.querySelector('span').getBoundingClientRect().bottom,'полоса перекрыла подпись');u=LCCore.unitEvent(u,false,day+2*86400000,'c','q-three');S.stats.lc.u[b.id]=u;go('lcprogress');assert(txt().includes('закреплено 0 · начато 1'),'ошибка не сняла закрепление');go('lctraps');assert(txt().includes(b.study_pattern||b.pattern),'нет ловушки из u');return 'ok';
}));
await check('учитель видит u ученика без записи в собственный профиль',async pg=>pg.evaluate(async()=>{
 const d=await LC.load(),b=d.bank.find(b=>b.st==='attested'&&b.mc==='ok'),day=Date.UTC(2026,10,20);let u=LCCore.unitEvent(null,true,day,'a','q-one');u=LCCore.unitEvent(u,true,day+86400000,'b','q-two');S.stats.lc={u:{},t:{},r:{}};const own=JSON.stringify(S.stats);AUTH={user:{id:'teacher1'},profile:{role:'teacher'},ready:true,students:[{id:'student1',display_name:'Ученик',stats:{lc:{u:{[b.id]:u}}}}]};go('lcprogress',{sid:'student1'});assert(txt().includes('закреплено 1'),'подставлены свои u');assert(JSON.stringify(S.stats)===own,'просмотр записал stats');return 'ok';
}));
await check('слияние u до отправки: первый успех, поздняя ошибка, неизвестные поля',async pg=>pg.evaluate(async fake=>{
 const day=Date.UTC(2026,10,20),first=LCCore.unitEvent(null,true,day,'local','q-one'),later=LCCore.unitEvent(null,false,day+1,'remote','q-two');S.stats.lc={u:{unit:first},future:{left:1}};S.stats.upd=Date.now();eval('('+fake+')({profiles:[{id:"student",stats:{lc:{u:{unit:later},future:{right:2}}}}]})');await pushPrefs('student');const patch=SENT.find(x=>x[0]==='profiles'&&x[1]==='update')[2],u=patch.stats.lc.u.unit;assert(!u.last_ok&&u.last_wrong===day+1&&u.ok_ctx[0].q==='q-one','слияние u неверно');assert(patch.stats.lc.future.left===1&&patch.stats.lc.future.right===2,'потеря расширения');return 'ok';
},FAKE.toString()));
await check('черновик предыдущего пакета сохраняется при обновлении метаданных',async pg=>pg.evaluate(async()=>{
 const d=await LC.load(),old=d.manifest.compatible_draft_versions?.find(v=>v!==d.manifest.version);assert(old,'нет совместимого предыдущего пакета');localStorage.setItem('noeon.lc.draft.local',JSON.stringify({id:9,ver:old,a:[null,2,null,null,null,null,null],mode:'exam',attempt:'before-metadata',ts:Date.now()}));LC.openText(9);assert(document.querySelectorAll('fieldset')[1].querySelector('[aria-pressed=true]'),'старый черновик сброшен');return 'ok';
}));
await check('узкий экран и тёмная тема: без горизонтальной прокрутки',async pg=>{
 await pg.setViewportSize({width:320,height:740});await pg.evaluate(async()=>{await LC.load();S.settings.theme='dark';applyTheme();LC.openText(10);});await pg.waitForTimeout(1100);await pg.screenshot({path:path.join(ARTIFACTS,'lc-phone.png'),fullPage:false});return await pg.evaluate(()=>{assert(document.documentElement.scrollWidth<=innerWidth,'вылезает за экран');return '320 px';});
});
await browser.close();srv.close();for(const [status,name,note]of results)console.log((status==='ok'?'✓ ':'✗ ')+name+' — '+note);console.log('LC: '+(results.length-failed)+'/'+results.length);process.exitCode=failed?1:0;
