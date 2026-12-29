// NOEON Words — automatic checks before a release.
// Runs the app in a headless phone browser with the network switched off and a fake server,
// and walks through the main scenarios. Exit code 0 = everything passed.
// Local:  node tests/run.mjs        (serves the folder itself)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let pw;
for (const spec of [process.env.PLAYWRIGHT_MODULE || 'playwright', '/opt/npm-tools/node_modules/playwright/index.mjs', path.join(process.env.HOME || '', '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs')]) { try { pw = await import(spec); break; } catch (e) {} }
if (!pw) throw Error('Install Playwright or set PLAYWRIGHT_MODULE.');
const { chromium, devices } = pw;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.css': 'text/css', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html';
  const p = path.join(ROOT, f);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((resolve,reject)=>{srv.once('listening',resolve);srv.once('error',reject);});
const PORT = srv.address().port;

const exe = process.env.CHROME || (fs.existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const results = []; let failed = 0;

/* the three layouts (v209) */
const SCREENS = { phone: devices['iPhone 13'], phoneland: devices['iPhone 13 landscape'], tabport: { viewport: { width: 820, height: 1180 }, screen: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }, tabland: { viewport: { width: 1180, height: 820 }, screen: { width: 1180, height: 820 }, isMobile: true, hasTouch: true }, pc: { viewport: { width: 1440, height: 900 } }, pcsmall: { viewport: { width: 1024, height: 700 } } };
async function page(dev = 'phone') {
  const ctx = await browser.newContext({ ...SCREENS[dev], serviceWorkers: 'block' });
  const pg = await ctx.newPage();
  pg.errs = [];
  pg.on('pageerror', e => pg.errs.push(e.message));
  await pg.route(u => !u.href.startsWith('http://127.0.0.1:' + PORT), r => r.abort());
  await pg.goto(`http://127.0.0.1:${PORT}/index.html`);
  await pg.waitForFunction(() => typeof go === 'function' && typeof S === 'object');
  await pg.evaluate(() => { window.confirm = () => true; window.alert = () => {}; S.settings.lang = 'ru'; S.settings.theme = 'light'; });
  return pg;
}
async function check(name, fn, dev) {
  const pg = await page(dev);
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

/* ------------------------------ scenarios ------------------------------ */
await check('запуск: все главные экраны открываются', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  for (const [n, p] of [['today', {}], ['vocab', {}], ['set', { id: 's1' }], ['archive', {}], ['me', {}], ['text', {}], ['library', {}], ['wf', {}], ['progress', { tab: 'cal' }], ['progress', { tab: 'words' }], ['progress', { tab: 'week' }], ['progress', { tab: 'vt' }]]) {
    go(n, p); await sleep(60); assert(txt().length > 20, 'пустой экран ' + n);
  }
}, SEED.toString()));

await check('слово: добавить, найти, удалить', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  const s = S.sets[0], n0 = s.words.length;
  s.words.unshift(newWord('apple', 'яблоко')); save(); go('set', { id: 's1' }); await sleep(60);
  assert(txt().includes('apple'), 'новое слово не видно');
  s.words = s.words.filter(w => w.en !== 'apple'); save(); go('set', { id: 's1' }); await sleep(60);
  assert(!txt().includes('apple') && s.words.length === n0, 'слово не удалилось');
}, SEED.toString()));

for (const m of ['cards', 'learn', 'test', 'match', 'sent', 'dict']) {
  await check('режим «' + m + '» запускается и принимает ответ', async pg => pg.evaluate(async ([seed, m]) => {
    eval('(' + seed + ')()');
    go('set', { id: 's1' }); await sleep(50); launchMode('set', 's1', m); await sleep(400);
    const start = [...document.querySelectorAll('#app .btn.pri')].find(b => /Начать|Start/.test(b.textContent)); if (start) { start.click(); await sleep(300); }
    const opt = document.querySelector('#qb .opt, .sxo .opt'); const ta = document.querySelector('#ta');
    if (opt) opt.click(); else if (ta) { ta.value = 'xxx'; (document.querySelector('#tsub') || {}).click?.(); }
    else if (m === 'cards' || m === 'match') { assert(document.querySelector('#app .card, #app .mt, #app .match, #app button'), 'нет карточек'); }
    await sleep(200); assert(txt().length > 10, 'экран режима пустой');
  }, [SEED.toString(), m]));
}

await check('«Учить»: если часть слов усвоена, можно выбрать все слова', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  go('set', { id: 's1' }); await sleep(50); launchMode('set', 's1', 'learn'); await sleep(300);
  const bs = [...document.querySelectorAll('.sheet button, #sheet button, button')];
  const all = bs.find(b => /\(8\)/.test(b.textContent)), only = bs.find(b => /\(7\)/.test(b.textContent));
  assert(all && only, 'нет выбора «все / только неусвоенные»');
  all.click(); await sleep(300);
  assert(/\/8/.test(txt()), 'в занятии не все 8 слов: ' + txt().slice(0, 80));
}, SEED.toString()));
await check('«Учить»: слово проверяется и выбором, и письмом; выучено после обоих', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  go('set', { id: 's1' }); await sleep(50); launchMode('set', 's1', 'learn'); await sleep(300);
  [...document.querySelectorAll('button')].find(b => /\(8\)/.test(b.textContent)).click(); await sleep(300);
  const seen = {}; let guard = 0;
  while (!/Great job|Отлично|mastered\s*8\/8/i.test(txt()) && !document.querySelector('.celhero,.cel') && guard++ < 60) {
    const q = document.querySelector('#ta') ? 'type' : (document.querySelector('.opt') ? 'mc' : null);
    if (!q) break;
    const word = document.querySelector('.card .word').textContent;
    (seen[word] = seen[word] || []).push(q);
    if (q === 'mc') { const o = [...document.querySelectorAll('.opt')]; o.forEach(x => x.click()); /* any click answers */ }
    else { document.querySelector('#ta').value = 'zzz'; document.querySelector('#tsub').click(); }
    await sleep(60);
    const nx = document.querySelector('#nx'); if (nx) nx.click(); await sleep(60);
  }
  const first = Object.values(seen)[0] || [];
  assert(first[0] === 'mc', 'сначала должен быть выбор из вариантов: ' + JSON.stringify(seen).slice(0, 200));
}, SEED.toString()));

await check('«Учить»: каждое слово проходит и выбор, и письмо, затем засчитывается', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  go('set', { id: 's1' }); await sleep(50); launchMode('set', 's1', 'learn'); await sleep(300);
  [...document.querySelectorAll('button')].find(b => /\(8\)/.test(b.textContent)).click(); await sleep(300);
  const W = S.sets.find(x => x.id === 's1').words, seq = {}; let guard = 0;
  while (guard++ < 80) {
    const ta = document.querySelector('#ta'), opts = [...document.querySelectorAll('.opt')];
    if (!ta && !opts.length) break;
    const p = document.querySelector('.card .word').textContent, w = W.find(x => x.en === p || x.ru === p);
    (seq[w.en] = seq[w.en] || []).push(ta ? 'type' : 'mc');
    if (ta) { ta.value = w.en; document.querySelector('#tsub').click(); }
    else { const ans = p === w.en ? w.ru : w.en; opts.find(o => o.textContent === ans).click(); }
    await sleep(900);
  }
  const bad = Object.entries(seq).filter(([k, v]) => v.join() !== 'mc,type');
  assert(!bad.length && Object.keys(seq).length === 8, 'не по одному разу выбор+письмо: ' + JSON.stringify(seq).slice(0, 300));
  assert(W.every(w => (w.box || 0) >= 3), 'не все слова выучены');
}, SEED.toString()));

await check('выделение: номера по одному, диапазон по двум номерам, «Заниматься выбранными»', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  go('set', { id: 's1' }); await sleep(100);
  const num = n => document.querySelector('.numx[data-rn="' + n + '"]');
  num(2).click(); await sleep(150);
  assert(selMode && selRng && selIds.size === 1 && selAnchor === 2, 'первый тап по номеру: выделение + начало диапазона');
  num(5).click(); await sleep(150);
  assert(selIds.size === 4 && selAnchor == null, 'тап по концу диапазона 2–5 должен дать 4 слова, а дал ' + selIds.size);
  selSetRng(false); await sleep(100);
  num(8).click(); await sleep(150);
  assert(selIds.size === 5, 'в режиме «По одному» номер добавляет слово');
  num(8).click(); await sleep(150);
  assert(selIds.size === 4, 'повторный тап снимает слово');
  selPractice(); await sleep(200);
  assert(!selMode && setRange && setRange.ids && setRange.ids.size === 4 && viewPool().length === 4, 'занятие по выбранным не задалось');
  rangeEnter(); await sleep(150);
  assert(selMode && selIds.size === 4, 'полоса диапазона открывает то же выделение');
}, SEED.toString()));
await check('дубликаты: можно выбрать, какой экземпляр оставить', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  const d = newWord('reliable', 'надёжный друг', ''); S.sets[0].words.push(d); save();
  go('set', { id: 's1' }); await sleep(100);
  dupSheet(null, 's1'); await sleep(150);
  assert(document.querySelectorAll('#dg0 .item').length === 2, 'нет выбора копий');
  dupPick(0, 1); await sleep(50);
  assert(document.querySelector('#dg0 .item.pick .en').textContent.includes('надёжный друг'), 'выбор не переключился');
  dupDelete(); await sleep(150);
  const left = S.sets[0].words.filter(w => w.en === 'reliable');
  assert(left.length === 1 && left[0].id === d.id, 'остался не выбранный экземпляр');
}, SEED.toString()));
await check('дубликаты: «to recognise» и «recognize» — одно слово', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  S.sets[0].words.push(newWord('to recognise', 'распознавать', ''), newWord('recognize', 'признать', ''), newWord('colour', 'цвет', ''), newWord('color', 'цвет', ''), newWord('four', 'четыре', ''), newWord('for', 'для', '')); save();
  go('set', { id: 's1' }); await sleep(100);
  const gs = dupGroups('s1');
  assert(gs.length === 2, 'ожидались 2 группы дубликатов (recognise, colour), а ' + gs.length);
  assert(!gs.some(g => g[0].w.en === 'four' || g[0].w.en === 'for'), 'four и for — разные слова');
  assert(dkey('analyse') === dkey('to Analyze'), 'analyse и analyze должны совпадать');
}, SEED.toString()));
await check('после теста по заданию слова можно добавить в свой список', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  const a = { id: 'a1', title: 'Task 1', lang: 'en', pct: 80, words: [{ en: 'reliable', ru: 'надёжный' }, { en: 'to recognise', ru: 'узнавать' }, { en: 'steady', ru: 'устойчивый' }] };
  window._asgAdd = { lang: 'en', title: 'Task 1', all: a.words, wrong: [{ en: 'steady', ru: 'устойчивый' }] };
  asgAddSheet(); await sleep(100);
  assert(document.querySelector('input[name="asgsc"][value="wrong"]'), 'нет выбора «только ошибки»');
  const n0 = S.sets.length;
  document.querySelector('input[name="asgsc"][value="all"]').checked = true;
  document.getElementById('mvNm').value = 'Мои из задания';
  asgAddNew(); await sleep(100);
  const d = S.sets.find(x => x.name === 'Мои из задания');
  assert(S.sets.length === n0 + 1 && d && d.words.length === 3, 'новый список с 3 словами не создался');
  window._asgAdd.all = [{ en: 'recognize', ru: 'узнавать' }, { en: 'new', ru: 'новый' }];
  asgAddSheet(); await sleep(50);
  document.querySelector('input[name="asgsc"][value="all"]').checked = true;
  asgAddDo(d.id); await sleep(50);
  assert(d.words.length === 4, 'дубликат recognize не должен добавляться: ' + d.words.length);
}, SEED.toString()));
await check('кнопка идей: появляется для вошедшего, форма проверяет текст', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  AUTH.user = { id: 'u1', email: 'a@b.c' }; render(); await sleep(100);
  const b = document.getElementById('fbBtn');
  assert(b && !b.classList.contains('off'), 'нет кнопки идей для вошедшего');
  AUTH.user = null; render(); await sleep(50);
  assert(document.getElementById('fbBtn').classList.contains('off'), 'кнопка должна скрываться без входа');
  AUTH.user = { id: 'u1', email: 'a@b.c' }; fbOpen(); await sleep(100);
  assert(document.getElementById('fbText'), 'форма не открылась');
  fbKind('problem'); assert(FB.kind === 'problem' && document.querySelector('#fbKind .on').textContent.length, 'тип не переключился');
  await fbSend(); assert(document.getElementById('fbErr').textContent.length, 'пустой текст должен давать подсказку');
}, SEED.toString()));
await check('ученики: поиск, ↓ и Enter открывают ученика', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  TC.students = { students: [{ id: 'u1', display_name: 'Екатерина' }, { id: 'u2', display_name: 'Евгений' }, { id: 'u3', display_name: 'Антон' }], info: {} };
  AUTH.profile = { role: 'teacher' }; AUTH.students = TC.students.students; AUTH.user = { id: 't1' };
  window._stDraw = null; go('students'); await sleep(300);
  const inp = document.querySelector('.search input'); inp.focus();
  inp.value = 'е'; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(100);
  inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await sleep(50);
  inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await sleep(50);
  const kb = document.querySelectorAll('#rl .roster.kb');
  assert(kb.length === 1, 'должна подсвечиваться одна строка, а ' + kb.length);
}, SEED.toString()));
await check('тренировка трудных слов: заголовок не подсказывает ответ', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  const w = S.sets[0].words[0]; w.ok = 0; w.bad = 6; save();
  const f = String(bossRun);
  assert(!/studyTop\(w\.en/.test(f), 'в заголовке тренировки снова стоит слово w.en');
}, SEED.toString()));
await check('«В предложении»: первый вопрос сразу, даже если сеть молчит', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  /* words without their own example: only the built-in bank can help; the network never answers */
  S.sets[0].words.push(newWord('steady', 'устойчивый'), newWord('to abandon', 'покидать'), newWord('bite bit bitten', 'кусать'));
  S.sets[0].words.forEach(w => { if (!['steady', 'to abandon', 'bite bit bitten'].includes(w.en)) w.ex = ''; }); save();
  await sxBank([{ en: 'steady' }, { en: 'abandon' }, { en: 'bite' }]); assert(SXB.steady && SXB.abandon, 'встроенный банк предложений не загрузился');
  SXB = null; for (const k in SXL) delete SXL[k];          /* the mode must load what it needs itself */
  const real = window.fetch; window.fetch = (u, o) => String(u).includes('lib/') ? real(u, o) : new Promise(() => {});          /* a network that hangs */
  go('set', { id: 's1' }); await sleep(50);
  const t0 = performance.now(); launchMode('set', 's1', 'sent');
  for (let k = 0; k < 40 && !document.querySelector('.sxs'); k++) await sleep(25);
  const ms = Math.round(performance.now() - t0);
  assert(document.querySelector('.sxs'), 'вопрос не появился');
  assert(ms < 800, 'слишком долго: ' + ms + ' мс');
  return ms + ' мс';
}, SEED.toString()));

await check('«В предложении»: после ответа не выкидывает в список', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  S.sets[0].words.push(newWord('steady', 'устойчивый'), newWord('to abandon', 'покидать'), newWord('reluctant', 'неохотный'), newWord('acquaintance', 'знакомство')); save();
  go('set', { id: 's1' }); await sleep(50);
  launchMode('set', 's1', 'sent');
  for (let k = 0; k < 40 && !document.querySelector('.sxs'); k++) await sleep(25);
  for (let q = 0; q < 3; q++) {
    const o = document.querySelector('.sxo .opt');
    if (o) o.click(); else { const ta = document.querySelector('#ta'); ta.value = 'xyz'; document.querySelector('#tsub').click(); }
    await sleep(60);
    softRender(); liveCheck && await Promise.resolve(); await sleep(1500);          /* what a sync or a list update does in the background */
    assert(document.querySelector('#nx'), 'после ответа ' + (q + 1) + ' экран сбросился');
    document.querySelector('#nx').click(); await sleep(150);
    assert(document.querySelector('.sxs') || document.querySelector('#chero, .cel-hero, .chero'), 'после «Дальше» выкинуло из режима');
  }
  return 'ok';
}, SEED.toString()));

await check('примеры при добавлении: банк и запасной вариант', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  const real = window.fetch;
  window.fetch = (u, o) => String(u).includes('lib/') ? real(u, o) : Promise.reject(new Error('offline'));
  const a = await fetchExamples('reluctant', 'en', null, 'неохотный');
  assert(a.list.length && /reluctant/i.test(a.list[0].en), 'нет примера из банка для reluctant');
  /* only short dictionary phrases are found: show them instead of “no examples” */
  const ex0 = exWiki; exWiki = async () => [{ en: 'a gripping action film', ru: '', s: 50 }];
  const b = await fetchExamples('gripping', 'en', null, 'захватывающий');
  exWiki = ex0; window.fetch = real;
  assert(b.list.length && /gripping/i.test(b.list[0].en), 'для gripping ничего не показано');
  return a.list.length + ' / ' + b.list[0].en;
}, SEED.toString()));

await check('пример всегда с переводом: запасные пути и дозаполнение старых слов', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  const real = window.fetch; const hits = [];
  /* Google answers nothing (rate-limited), the app's server answers */
  window.fetch = (u, o) => { u = String(u); hits.push(u.slice(0, 40));
    if (u.includes('/functions/v1/tr')) return Promise.resolve(new Response(JSON.stringify([[['Держите лестницу ровно.', 'x']]]), { status: 200 }));
    if (u.includes('lib/')) return real(u, o);
    return Promise.reject(new Error('429')); };
  const w = newWord('steady', 'устойчивый', 'Hold the ladder steady.'); S.sets[0].words.push(w); save();
  await exFixAll();
  window.fetch = real;
  assert(exParse(w.ex).ru === 'Держите лестницу ровно.', 'старый пример не получил перевод: ' + w.ex);
  assert(trsCache()['Hold the ladder steady.'], 'перевод не запомнен');
  return w.ex;
}, SEED.toString()));

await check('обновление: применяется само только в безопасный момент', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  let applied = 0; const real = updApply; updApply = () => { applied++; return true; };
  go('today'); await sleep(50);
  assert(updSafe(), 'главный экран должен считаться безопасным');
  UPD_SHOWN = Date.now(); UPD_LAST = 0; updNow();
  assert(applied === 0, 'на глазах у ученика (сразу после открытия) приложение не должно перезагружаться');
  /* in the middle of an exercise: never */
  go('set', { id: 's1' }); await sleep(50); launchMode('set', 's1', 'learn'); await sleep(200);
  assert(!updSafe(), 'упражнение считается безопасным');
  applied = 0; UPD_SHOWN = Date.now(); UPD_LAST = 0; updNow();
  assert(applied === 0, 'обновление применилось посреди упражнения');
  /* an open form with something typed: never */
  render(); go('today'); await sleep(50);
  wordForm(); await sleep(150);
  const inp = document.querySelector('#scrim input');
  if (inp) { inp.value = 'stea'; inp.focus(); assert(!updSafe(), 'открытая форма считается безопасной'); closeSheet(); await sleep(250); }
  /* touched recently, normal screen: no reload, the banner instead */
  applied = 0; UPD_SHOWN = Date.now() - 60000; UPD_LAST = Date.now(); updNow();
  assert(applied === 0, 'перезагрузка, когда ученик пользуется приложением');
  /* v221: the saved page is not newer than the open one — not a release, whatever the server stamps say */
  const rv = updSavedVer; UPD_READY = false; updSavedVer = async () => APP_VER;
  assert(await updNow() === false && !UPD_READY, 'та же версия принята за новую');
  updSavedVer = async () => APP_VER + 1; await updNow();
  assert(UPD_READY, 'новая версия не замечена');
  UPD_AT = Date.now(); UPD_LAST = Date.now(); updTick();
  assert(!document.getElementById('updb') && applied === 0, 'плашка появилась сразу');
  UPD_AT = Date.now() - 11 * 60000; updTick();
  assert(document.getElementById('updb'), 'плашка не появилась через 10 минут');
  document.querySelector('#updb .x').click(); updTick();
  assert(!document.getElementById('updb'), 'после крестика плашка вернулась');
  UPD_LAST = UPD_SHOWN = Date.now() - 6 * 60000; updTick();
  assert(applied === 1, 'нетронутая вкладка не обновилась сама');
  updSavedVer = rv; localStorage.removeItem('noeon.updskip');
  updApply = real; UPD_READY = false; const b = document.getElementById('updb'); if (b) b.remove();
  return 'ok';
}, SEED.toString()));

await check('задания по словообразованию: назначить, пройти тексты, сдать', async pg => pg.evaluate(async () => {

  const sleep=ms=>new Promise(r=>setTimeout(r,ms));const log=[];
  AUTH.user={id:'11111111-1111-1111-1111-111111111111'};AUTH.profile={id:AUTH.user.id,role:'teacher',display_name:'T'};
  const SID='22222222-2222-2222-2222-222222222222';
  AUTH.students=[{id:SID,display_name:'Ученик',stats:{wf:{d:{b2:{0:5,1:5,2:5}}}}}];
  let rows=null;window.ensureAuth=async()=>true;
  sb={from:()=>({insert:async r=>{rows=r;return{error:null}},select(){return this},eq(){return this},order(){return Promise.resolve({data:[],error:null})}})};
  await asgSheet(SID);await sleep(100);
  asgKind('wf');await sleep(50);
  log.push('title='+$('#asgT').value, 'pct='+$('#asgP').value);
  $('#asgN').value=3;asgWfTitle();$('#asgD').value=asgYMD(Date.now()+3*DAY);
  await asgCreate(SID);await sleep(300);
  if(!rows)throw new Error('задание не создалось');
  const r0=rows[0];log.push(JSON.stringify({kind:r0.kind,meta:r0.meta,pct:r0.pct,title:r0.title,n:rows.length}));
  if(r0.meta.texts.some(i=>[0,1,2].includes(i)))log.push('BAD: picked done text');
  // student
  AUTH.profile={id:SID,role:'student',display_name:'S'};AUTH.user={id:SID};
  const a=asgNorm(Object.assign({id:'33333333-3333-3333-3333-333333333333',created_at:new Date().toISOString()},r0));
  if(!a)throw new Error('задание не прочиталось');
  ASG.list=[a];ASG.uid=SID;
  go('asg',{id:a.id});await sleep(300);
  log.push('view:'+document.querySelector('#app').innerText.replace(/\n+/g,' | ').slice(0,300));
  for(const i of a.meta.texts){
    await asgWfOpen(a.id,i);await sleep(200);
    const x=WF.packs[a.meta.lv][i];
    x.g.forEach((g,k)=>{WFT.ans[k]=(k===0&&i===a.meta.texts[0])?'zzzz':g[1][0];});
    wfCheck();await sleep(200);
    log.push('res '+i+' '+JSON.stringify(WFT.ar));
    go('asg',{id:a.id});await sleep(150);
  }
  const R=asgRes()[a.id];log.push('rec='+JSON.stringify(R));
  log.push('line='+asgStuLine(a,R).tx);
  log.push('view2:'+document.querySelector('#app').innerText.replace(/\n+/g,' | ').slice(0,260));
  if (log.some(l => /^BAD/.test(l))) throw new Error('выбран уже пройденный текст');
  if (!asgRes()[a.id].d) throw new Error('задание не засчитано как сданное');
  if (!/Сдано 9\d%/.test(asgStuLine(a, R).tx)) throw new Error('учитель не видит результат: ' + asgStuLine(a, R).tx);
  return log[2];
}));

await check('задания Multiple choice (ЕГЭ): назначить, пройти тексты, сдать', async pg => pg.evaluate(async () => {
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));const log=[];
  AUTH.user={id:'11111111-1111-1111-1111-111111111111'};AUTH.profile={id:AUTH.user.id,role:'teacher',display_name:'T'};
  const SID='22222222-2222-2222-2222-222222222222';
  const doneT={};[1,2,3].forEach(i=>{doneT[i]={ts:1000+i,id:'x'+i,a:[0,0,0,0,0,0,0],mask:0};});
  AUTH.students=[{id:SID,display_name:'Ученик',stats:{lc:{v:2,t:doneT}}}];
  let rows=null;window.ensureAuth=async()=>true;
  sb={from:()=>({insert:async r=>{rows=r;return{error:null}},select(){return this},eq(){return this},order(){return Promise.resolve({data:[],error:null})}})};
  await asgSheet(SID);await sleep(100);
  asgKind('lc');await sleep(50);
  if($('#asgLvW').style.display!=='none')throw new Error('выбор уровня виден у Multiple choice');
  log.push('title='+$('#asgT').value,'pct='+$('#asgP').value);
  $('#asgN').value=3;asgWfTitle();$('#asgD').value=asgYMD(Date.now()+3*DAY);
  await asgCreate(SID);await sleep(500);
  if(!rows)throw new Error('задание не создалось');
  const r0=rows[0];
  if(r0.kind!=='lc'||r0.meta.texts.length!==3)throw new Error('не то задание: '+JSON.stringify(r0));
  if(r0.meta.texts.some(i=>[1,2,3].includes(i)))throw new Error('выбран уже пройденный текст');
  AUTH.profile={id:SID,role:'student',display_name:'S'};AUTH.user={id:SID};
  const a=asgNorm(Object.assign({id:'44444444-4444-4444-4444-444444444444',created_at:new Date().toISOString()},r0));
  if(!a||a.kind!=='lc')throw new Error('задание не прочиталось');
  ASG.list=[a];ASG.uid=SID;
  go('asg',{id:a.id});await sleep(500);
  if(!/Текст 1/.test(document.querySelector('#app').innerText))throw new Error('в задании нет списка текстов: '+document.querySelector('#app').innerText.slice(0,200));
  const D=await LC.load();
  for(const [k,i] of a.meta.texts.entries()){
    await asgLcOpen(a.id,i);await sleep(250);
    if(view.name!=='lctask'||view.asg!==a.id)throw new Error('текст не открылся из задания');
    const x=D.texts.find(z=>+z.id===i);
    x.gaps.forEach((g,j)=>LC.choose(j,(k===0&&j===0)?(g.a+1)%4:g.a));
    LC.submit();await sleep(250);
    if(view.name!=='lcreview'||view.asg!==a.id)throw new Error('после проверки нет возврата к заданию');
    if(!/К заданию/.test(document.querySelector('#app').innerText))throw new Error('нет кнопки «К заданию»');
    go('asg',{id:a.id});await sleep(150);
  }
  const R=asgRes()[a.id];
  if(!R||!R.d)throw new Error('задание не засчитано: '+JSON.stringify(R));
  if(Object.keys(R.t).length!==3)throw new Error('результаты по текстам: '+JSON.stringify(R.t));
  if(!/Сдано 9\d%/.test(asgStuLine(a,R).tx))throw new Error('учитель не видит результат: '+asgStuLine(a,R).tx);
  return log[0];
}));

await check('выполненные задания: список, разбор текста, возврат', async pg => pg.evaluate(async () => {
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const SID='22222222-2222-2222-2222-222222222222';
  AUTH.profile={id:SID,role:'student',display_name:'S'};AUTH.user={id:SID};
  const D=await LC.load();const tid=+D.texts[0].id;
  const a=asgNorm({id:'55555555-5555-5555-5555-555555555555',created_at:new Date().toISOString(),teacher_id:'1',student_id:SID,title:'MC test',lang:'en',words:[],due:new Date(Date.now()+DAY).toISOString(),pct:70,kind:'lc',meta:{texts:[tid]}});
  ASG.list=[a];ASG.uid=SID;
  S.stats.lc={v:2,t:{[tid]:{ts:Date.now()-9*DAY,id:'x',a:D.texts[0].gaps.map(g=>g.a),mask:127}}};
  asgRes()[a.id]={b:100,n:1,d:Date.now()-9*DAY,u:Date.now()-9*DAY,t:{[tid]:100}};
  go('today');await sleep(200);
  if(!/Выполненные задания/.test(document.querySelector('#app').innerText))throw new Error('нет ссылки на выполненные задания');
  go('asgdone');await sleep(150);
  if(!/MC test/.test(document.querySelector('#app').innerText))throw new Error('в списке нет выполненного задания');
  go('asg',{id:a.id});await sleep(400);
  if(!/Смотреть ответы/.test(document.querySelector('#app').innerText))throw new Error('нет «Смотреть ответы»');
  LC.review(tid,a.id);await sleep(300);
  if(view.name!=='lcreview'||!/К заданию/.test(document.querySelector('#app').innerText))throw new Error('разбор не открылся или нет возврата');
}));

await check('уведомление открывает нужное задание (ученик и учитель)', async pg => pg.evaluate(async () => {
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const TID='11111111-1111-1111-1111-111111111111',SID='22222222-2222-2222-2222-222222222222',AID='33333333-3333-3333-3333-333333333333';
  const row={id:AID,created_at:new Date().toISOString(),teacher_id:TID,student_id:SID,title:'Ссылка из пуша',lang:'en',words:[{en:'cat',ru:'кот'}],due:new Date(Date.now()+DAY).toISOString(),pct:80,kind:'words',meta:{}};
  window.asgLoad=async()=>false;
  // student
  AUTH.profile={id:SID,role:'student',display_name:'S'};AUTH.user={id:SID};
  ASG.list=[asgNorm(row)];ASG.uid=SID;
  deepGo('a:'+AID);await sleep(300);
  if(view.name!=='asg'||view.id!==AID)throw new Error('ученик: задание не открылось, view='+view.name);
  // teacher
  AUTH.profile={id:TID,role:'teacher',display_name:'T'};AUTH.user={id:TID};
  AUTH.students=[{id:SID,display_name:'Ученик',stats:{asg:{[AID]:{b:90,n:1,d:Date.now(),u:Date.now()}}}}];
  ASG.list=[asgNorm(row)];ASG.uid=TID;
  deepGo('as:'+SID+':'+AID);await sleep(1200);
  if(view.name!=='tsets'||view.sid!==SID)throw new Error('учитель: не открылась страница ученика, view='+view.name);
  if(!/Ссылка из пуша/.test(document.body.innerText)||!/Сдано/.test(document.body.innerText))throw new Error('учитель: не открылось окно задания с результатом');
}));

await check('реакции на новый стрик: все виды рисуются без ошибок', async pg => pg.evaluate(async () => {
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const errs=[];window.addEventListener('error',e=>errs.push(String(e.message)));
  for(const k of ['sparks','rain','comets','fountain','halo','fireworks','cannons','meteors','lanterns','twinkle','spiral','ripples','salute']){
    const fx=mkFx(5);celReact(fx,k,()=>({x:200,y:200}),false,x=>0);await sleep(250);fx.stop();
  }
  const seen=new Set();for(let i=0;i<400;i++){seen.add(celTexts(5,{streak:5,best:9,goal:10}).react);}
  if(errs.length)throw new Error('ошибки: '+errs.join('; '));
  if(seen.size<8)throw new Error('мало разных реакций: '+[...seen]);
}));

await check('дизайны: шесть тем в «Персонализации», старые падают на классику', async pg => pg.evaluate(async () => {
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const pri=()=>getComputedStyle(document.documentElement).getPropertyValue('--pri').trim();
  setTheme('light');const seen={};
  for(const p of ['classic','glass','blocks','bento','pixel','comic']){
    setPal(p);await sleep(30);
    if(document.documentElement.getAttribute('data-pal')!==p)throw new Error('data-pal не поставился: '+p);
    seen[p]=pri()+'|'+getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  }
  if(new Set(Object.values(seen)).size<6)throw new Error('цвета не различаются: '+JSON.stringify(seen));
  setPal('cobalt');await sleep(30);
  if(document.documentElement.getAttribute('data-pal')!=='classic')throw new Error('удалённая тема не упала на классику');
  if(document.documentElement.getAttribute('data-theme')!=='light')throw new Error('удалённая тема включила тёмный режим');
  settingsSheet();await sleep(200);
  if(document.querySelector('#scrim .palsw'))throw new Error('темы всё ещё в основных настройках');
  if(!document.querySelector('#scrim .stg .seg3 button[onclick="setTheme(\'dark\')"]'))throw new Error('в настройках нет переключателя день/ночь');
  document.querySelector('#scrim .stg-cust').click();await sleep(200);
  if(document.querySelectorAll('#scrim .stgc .palsw button').length!==6)throw new Error('в персонализации не шесть дизайнов');
  if(document.querySelectorAll('#scrim .stgc .bgsw').length!==2)throw new Error('в персонализации нет фонов дня и ночи');
  document.querySelector('#scrim .stgc .palsw button:nth-child(5)').click();await sleep(100);
  if(document.documentElement.getAttribute('data-pal')!=='pixel')throw new Error('выбор дизайна не сработал');
  if(!document.querySelector('#scrim .stgc .palsw button:nth-child(5).on'))throw new Error('выбранный дизайн не подсветился');
  document.querySelector('#scrim h2 button').click();await sleep(200);
  if(!document.querySelector('#scrim .stg'))throw new Error('кнопка «назад» не вернула к настройкам');
  setPal('classic');
}));

await check('синхронизация серии: устройство после перерыва не обнуляет серию другого', async pg => pg.evaluate(async () => {
  const D=86400000,k0=dayKey(),k1=dayKey(new Date(Date.now()-D)),k3=dayKey(new Date(Date.now()-3*D));
  const set=o=>{S.stats=Object.assign({},DEF_STATS,{goal:10},o);};
  const ids=n=>Array.from({length:n},(_,i)=>'x'+i);
  // 1) этот телефон открыли после перерыва: сам обнулил серию и уже выполнил цель сегодня; другой телефон вчера дошёл до 29
  set({day:k0,ids:ids(10),met:true,streak:1,best:5});
  mergeStats({day:k1,ids:ids(12),met:true,streak:29,best:29});
  if(S.stats.streak!==30)throw new Error('1: ожидали 30, вышло '+S.stats.streak);
  // 2) наоборот: у нас вчерашние 29, другой телефон прислал «сегодня, обнулено, цель выполнена»
  set({day:k1,ids:ids(12),met:true,streak:29,best:29});
  mergeStats({day:k0,ids:ids(10).map(x=>'y'+x),met:true,streak:1,best:5});
  if(S.stats.streak!==30||S.stats.day!==k0)throw new Error('2: ожидали 30 сегодня, вышло '+S.stats.streak+' '+S.stats.day);
  // 3) другой телефон обнулил серию сегодня, но ещё не занимался — серия 29 остаётся, день не засчитан
  set({day:k1,ids:ids(12),met:true,streak:29,best:29});
  mergeStats({day:k0,ids:[],met:false,streak:0,best:5});
  if(S.stats.streak!==29||S.stats.met)throw new Error('3: ожидали 29 без засчитанного дня, вышло '+S.stats.streak+' met='+S.stats.met);
  // 4) один и тот же день: прогресс складывается, цель выполняется по сумме слов
  set({day:k0,ids:ids(6),met:false,streak:29,best:29});
  mergeStats({day:k0,ids:ids(10).slice(4).map(x=>'z'+x),met:false,streak:29,best:29});
  if(!S.stats.met||S.stats.streak!==30)throw new Error('4: сумма слов должна выполнить цель: '+S.stats.streak+' met='+S.stats.met);
  // 5) настоящий пропуск (3 дня назад) не воскрешает серию
  set({day:k0,ids:[],met:false,streak:0,best:10});
  mergeStats({day:k3,ids:ids(10),met:true,streak:10,best:10});
  if(S.stats.streak!==0)throw new Error('5: старая серия не должна воскреснуть: '+S.stats.streak);
  // 6) повтор того же слияния ничего не меняет
  set({day:k0,ids:ids(10),met:true,streak:30,best:30});
  if(mergeStats({day:k0,ids:ids(10),met:true,streak:30,best:30}))throw new Error('6: одинаковые данные отмечены как изменение');
}));

await check('синхронизация: удалённое слово не возвращается из облака, пока сервер не подтвердил', async pg => pg.evaluate(async () => {
  const now=new Date().toISOString();
  S.sets=[{id:'tset1',name:'T',lang:'en',words:[{id:'tw1',en:'a',ru:'а',synced:true,upd:1},{id:'tw2',en:'b',ru:'б',synced:true,upd:1}],upd:1,synced:true}];
  localStorage.removeItem('vocab-tomb');
  tombAdd('w','tw1');S.sets[0].words=S.sets[0].words.filter(w=>w.id!=='tw1');
  const row=(id,en)=>({id,set_id:'tset1',owner_id:'me',en,ru:'',ex:'',ipa:'',due:0,rep:0,box:0,arch:false,position:0,updated_at:now});
  mergeCloud([{id:'tset1',name:'T',lang:'en',updated_at:new Date(1).toISOString()}],[row('tw1','a'),row('tw2','b')],true);
  const ids=S.sets[0].words.map(w=>w.id);
  if(ids.indexOf('tw1')>=0)throw new Error('удалённое слово вернулось: '+ids);
  if(ids.indexOf('tw2')<0)throw new Error('пропало живое слово');
  tombDel('w','tw1');
  if(Object.keys(tombs().w).length)throw new Error('отметка не снялась');
}));

await check('синхронизация: отправка во время загрузки не теряется', async pg => pg.evaluate(async () => {
  const saved=window.cloudEnabled;
  PUSHAGAIN=false;syncing=true;SYNC_T=Date.now();
  window.cloudEnabled=()=>true;
  const realEns=window.ensureAuth;window.ensureAuth=async()=>true;
  try{await cloudPush();}finally{syncing=false;window.ensureAuth=realEns;window.cloudEnabled=saved;}
  if(!PUSHAGAIN)throw new Error('отправка, пришедшая во время загрузки, не запомнена');
  PUSHAGAIN=false;
}));

await check('посредник базы: при недоступности уходит на прямой адрес', async pg => pg.evaluate(async () => {
  const real=window.fetch;const seen=[];
  window.fetch=(u,i)=>{seen.push(String(u));if(String(u).indexOf('https://relay.example')===0)return Promise.reject(new TypeError('Failed to fetch'));return Promise.resolve(new Response('ok'));};
  try{
    localStorage.removeItem(RELAY_DOWN_K);SB_RELAY='https://relay.example';
    const r=await sbFetch('https://relay.example/rest/v1/words?x=1',{});
    if(await r.text()!=='ok')throw new Error('нет ответа после отката');
    if(seen[1]!==SB_DIRECT+'/rest/v1/words?x=1')throw new Error('не ушло на прямой адрес: '+seen.join(' | '));
    if(!relayDown())throw new Error('посредник не отмечен недоступным');
    seen.length=0;await sbFetch('https://relay.example/auth/v1/health',{});
    if(seen[0]!==SB_DIRECT+'/auth/v1/health')throw new Error('второй запрос снова пошёл к недоступному посреднику');
    seen.length=0;await sbFetch('https://other.example/x',{});
    if(seen[0]!=='https://other.example/x')throw new Error('чужой адрес переписан');
  }finally{window.fetch=real;SB_RELAY='';localStorage.removeItem(RELAY_DOWN_K);}
  if(!sb||!sb.auth)throw new Error('клиент базы не создан');
}));

await check('зависший запрос к базе прерывается и не держит синхронизацию', async pg => pg.evaluate(async () => {
  const real=window.fetch;const keep=SB_DEADLINE;
  window.fetch=(u,i)=>new Promise((res,rej)=>{i&&i.signal&&i.signal.addEventListener('abort',()=>rej(new DOMException('aborted','AbortError')));});
  SB_DEADLINE=300;
  try{
    const t0=Date.now();let err=null;
    try{await sbFetch(SB_DIRECT+'/rest/v1/words',{});}catch(e){err=e;}
    if(!err||!err.timeout)throw new Error('нет ошибки по таймауту: '+(err&&err.message));
    if(Date.now()-t0>3000)throw new Error('ждали слишком долго');
  }finally{window.fetch=real;SB_DEADLINE=keep;}
  syncing=true;SYNC_T=Date.now()-130000;
  if(syncBusy())throw new Error('давно зависшая синхронизация не сброшена');
  syncing=false;
}));

await check('дубликаты: глагол и существительное одной формы — разные слова', async pg => pg.evaluate(async () => {
  const eq=(a,b)=>dkey(a[0],a[1])===dkey(b[0],b[1]);
  if(eq(['to suspect','подозревать'],['suspect','подозреваемый']))throw new Error('to suspect = suspect');
  if(!eq(['to recognise','узнавать'],['recognize','узнавать, распознавать']))throw new Error('to recognise ≠ recognize (узнавать)');
  if(!eq(['suspect','подозреваемый'],['Suspect','подозреваемый (о человеке)']))throw new Error('два существительных suspect не совпали');
  if(eq(['suspect','подозреваемый'],['suspect','подозревать']))throw new Error('глагол без to и существительное совпали');
  if(!eq(['colour','цвет'],['color','цвет']))throw new Error('colour ≠ color');
  S.sets=[{id:'d1',name:'L',lang:'en',words:[newWord('to suspect','подозревать')],upd:1}];
  if(findDup('en','suspect','подозреваемый'))throw new Error('findDup нашёл глагол для существительного');
  if(!findDup('en','suspect','подозревать'))throw new Error('findDup не нашёл тот же глагол');
}));

await check('транскрипция: на карточке, у слов с to и у выражений', async pg => pg.evaluate(async () => {
  await ipaLoad();
  const a=ipaGuess('to suspect'),b=ipaGuess('look after'),c=ipaGuess('suspect');
  if(!c)throw new Error('нет транскрипции suspect');
  if(a!=='səˈspekt')throw new Error('у глагола to suspect не глагольное ударение: '+a);
  if(ipaGuess('suspect','подозреваемый')===a)throw new Error('у существительного suspect глагольное ударение');
  if(ipaGuess('recognize','узнавать')!==ipaGuess('to recognize'))throw new Error('recognize: разная транскрипция с to и без');
  if(!b||!/\s/.test(ipaParts(b).uk))throw new Error('нет транскрипции выражения: '+b);
  const w=newWord('resilient','стойкий');w.lg='en';
  const h=ipaLine(w);if(!/cipa/.test(h)||!/rɪ/.test(h))throw new Error('нет строки транскрипции на карточке: '+h);
  if(t('Select all')!=='Выбрать все'&&S.settings.lang==='ru')throw new Error('перевод «Выбрать все»: '+t('Select all'));
  if(S.settings.lang==='ru'&&t('Select all students')!=='Выбрать все')throw new Error('у учеников не «Выбрать все»: '+t('Select all students'));
}));

await check('серия: нет предложения спасти серию, если вчера занимались', async pg => pg.evaluate(async () => {
  const D=86400000,k0=dayKey(),k1=dayKey(new Date(Date.now()-D)),k2=dayKey(new Date(Date.now()-2*D));
  const ids=n=>Array.from({length:n},(_,i)=>'q'+i);
  // 1) в профиле застряло предложение от старого устройства
  S.stats=Object.assign({},DEF_STATS,{goal:15,day:k0,ids:ids(23),met:true,streak:70,best:70,rs:{n:68,day:k0,done:false}});
  if(rsOpen())throw new Error('предложение показано при серии 70');
  if(S.stats.rs)throw new Error('застрявшее предложение не убрано');
  // 2) это устройство давно не открывали: свернуло серию само, а облако знает, что вчера занимались
  S.stats=Object.assign({},DEF_STATS,{goal:15,day:k2,ids:ids(15),met:true,streak:68,best:68});
  rollDay();
  if(!rsOpen())throw new Error('само по себе устройство должно предложить спасение');
  mergeStats({day:k1,ids:ids(17),met:true,streak:69,best:69,goal:15});
  if(rsOpen()||S.stats.rs)throw new Error('после синхронизации предложение осталось');
  if(S.stats.streak!==69)throw new Error('серия после синхронизации '+S.stats.streak);
  // 3) настоящий пропуск: предложение есть, спасение не уменьшает серию
  S.stats=Object.assign({},DEF_STATS,{goal:10,day:k2,ids:ids(10),met:true,streak:40,best:40});
  rollDay();
  if(!rsOpen())throw new Error('при настоящем пропуске нет предложения');
  S.stats.ids=ids(20);rsCheck();
  if(S.stats.streak!==42)throw new Error('спасение дало '+S.stats.streak);
}));

await check('синхронизация: загружается только изменённое, удаления доходят', async pg => pg.evaluate(async () => {
  const keep={sb:sb,ce:window.cloudEnabled,ea:window.ensureAuth,pp:window.pullPrefs,user:AUTH.user};
  const db={sets:[{id:'s1',owner_id:'me',name:'L',lang:'en',updated_at:'2026-12-23T10:00:00.000Z',srv_at:'2026-12-23T10:00:00.000Z',deleted:false}],
    words:[{id:'w1',set_id:'s1',owner_id:'me',en:'one',ru:'один',updated_at:'2026-12-23T10:00:00.000Z',srv_at:'2026-12-23T10:00:01.000Z',deleted:false},
           {id:'w2',set_id:'s1',owner_id:'me',en:'two',ru:'два',updated_at:'2026-12-23T10:00:00.000Z',srv_at:'2026-12-23T10:00:02.000Z',deleted:false}]};
  let calls={full:0,delta:0},noCol=false;
  const qb=tb=>{let r=db[tb].slice(),isDelta=false,isFull=false,head=false;const api={
    select(c,o){if(o&&o.head)head=true;return api;},
    then(res,rej){return Promise.resolve(head?{count:r.length,error:null,data:null}:{data:r,error:null}).then(res,rej);},order(){return api;},in(){return api;},limit(){return api;},
    eq(k,v){if(k==='deleted')isFull=true;r=r.filter(x=>x[k]===v);return api;},
    gt(k,v){isDelta=true;r=r.filter(x=>x[k]>v);return api;},
    range(a,b){if(isDelta){calls.delta++;if(noCol)return Promise.resolve({data:null,error:{message:'column words.srv_at does not exist'}});}if(isFull)calls.full++;return Promise.resolve({data:JSON.parse(JSON.stringify(r.slice(a,b+1))),error:null});}};return api;};
  sb={from:qb,channel:null};window.cloudEnabled=()=>true;window.ensureAuth=async()=>true;window.pullPrefs=async()=>{};
  AUTH.user={id:'me'};S.sets=[];
  try{
    localStorage.removeItem(syncKey());noSrvAt=false;SYNC_FULL_NEXT=false;syncing=false;
    await cloudPull();
    if(calls.full<2)throw new Error('первый раз должна быть полная загрузка');
    const s1=S.sets.find(x=>x.id==='s1');if(!s1||s1.words.length!==2)throw new Error('полная загрузка не дала 2 слова');
    if(syncMeta().since!=='2026-12-23T10:00:02.000Z')throw new Error('не запомнена отметка: '+syncMeta().since);
    // на другом устройстве: w2 исправили, w1 удалили
    Object.assign(db.words[1],{ru:'двойка',updated_at:'2026-12-23T11:00:00.000Z',srv_at:'2026-12-23T11:00:00.000Z'});
    Object.assign(db.words[0],{deleted:true,updated_at:'2026-12-23T11:00:01.000Z',srv_at:'2026-12-23T11:00:01.000Z'});
    calls={full:0,delta:0};
    await cloudPull();
    if(calls.full)throw new Error('вторая загрузка снова полная');
    if(calls.delta<2)throw new Error('нет загрузки изменений');
    const ws=S.sets.find(x=>x.id==='s1').words;
    if(ws.find(w=>w.id==='w1'))throw new Error('удалённое на другом устройстве слово осталось');
    if((ws.find(w=>w.id==='w2')||{}).ru!=='двойка')throw new Error('изменение не пришло');
    // ничего не изменилось — снова только маленький запрос
    calls={full:0,delta:0};await cloudPull();
    if(calls.full||!calls.delta)throw new Error('пустая проверка повела себя неверно');
    // все строки с одной отметкой (как после миграции): повторная проверка не возвращает их снова
    let got=0;const keepFrom=sb.from;sb.from=tb=>{const b=keepFrom(tb);const r0=b.range;b.range=(x,y)=>r0(x,y).then(res=>{got+=(res.data||[]).length;return res;});return b;};
    await cloudPull();sb.from=keepFrom;
    if(got)throw new Error('без изменений вернулось строк: '+got);
    // вышел и снова вошёл: слова на устройстве стёрты, а отметка осталась — всё равно должна прийти полная загрузка
    S.sets=[];calls={full:0,delta:0};await cloudPull();
    if(calls.full<2)throw new Error('после повторного входа не было полной загрузки');
    if(!S.sets.find(x=>x.id==='s1')||!S.sets.find(x=>x.id==='s1').words.length)throw new Error('после повторного входа списки не вернулись');
    syncMetaClear();if(syncMeta().since)throw new Error('выход не стёр отметку синхронизации');
    await cloudPull();
    // самопроверка: числа совпадают — ничего не делает; на устройстве не хватает списка — полная загрузка
    VERIFY.last=0;VERIFY.miss=0;calls={full:0,delta:0};
    if(await syncVerify(true)!==true)throw new Error('самопроверка не увидела совпадения: '+JSON.stringify(localCounts()));
    if(calls.full)throw new Error('самопроверка без расхождения сделала полную загрузку');
    S.sets=S.sets.filter(x=>x.id!=='s1');S.sets.push({id:'x0',name:'local',lang:'en',words:[],upd:1,synced:true});
    calls={full:0,delta:0};
    if(await syncVerify(true)!==false)throw new Error('самопроверка не заметила потерю списка');
    if(calls.full<2||!S.sets.find(x=>x.id==='s1'))throw new Error('после самопроверки список не вернулся');
    // «Синхронизировать сейчас» — полная
    calls={full:0,delta:0};await cloudPull({full:true});
    if(calls.full<2)throw new Error('ручная синхронизация не полная');
    // база без отметок: откат на полную загрузку
    noCol=true;calls={full:0,delta:0};await cloudPull();
    if(!noSrvAt||calls.full<2)throw new Error('без колонки srv_at нет отката на полную загрузку');
  }finally{noSrvAt=false;syncing=false;sb=keep.sb;window.cloudEnabled=keep.ce;window.ensureAuth=keep.ea;window.pullPrefs=keep.pp;AUTH.user=keep.user;localStorage.removeItem('vocab-sync2-me');}
  if(Math.abs(nowS()-Date.now())>11000)throw new Error('часы сервера применены неверно');
}));

await check('версия страницы совпадает с версией service worker', async pg => {
  const a = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/name="app-ver" content="(\d+)"/)[1], b = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/vocab-v(\d+)/)[1];
  if (a !== b) throw new Error(`index.html: ${a}, sw.js: ${b}`);
  return a;
});

await check('синхронизация: отметки с микросекундами и тихое обновление экрана ученика', async pg => pg.evaluate(async () => {
  const x='2026-12-27T07:53:35.501234+00:00',y='2026-12-27T07:53:35.501235+00:00',z='2026-12-27T07:53:35.5+00:00';
  if(maxSrv('',[{srv_at:x},{srv_at:y},{srv_at:z}])!==y)throw new Error('выбрана не последняя отметка');
  if(srvGt(z,x)||!srvGt(x,z))throw new Error('короткая дробь сравнивается неверно');
  const SID='22222222-2222-2222-2222-222222222222';let n=0;const keep=fetchOwner;
  fetchOwner=async()=>{n++;return {ok:true,sets:[{id:'a',name:'L',lang:'en',owner_id:SID,position:0}],words:[{id:'b',set_id:'a',owner_id:SID,en:'one',ru:'один',updated_at:'2026-12-01T00:00:00Z'}]};};
  const w=ms=>new Promise(r=>setTimeout(r,ms));
  AUTH.user={id:'11111111-1111-1111-1111-111111111111'};AUTH.profile={id:AUTH.user.id,role:'teacher'};AUTH.students=[{id:SID,display_name:'S',stats:{}}];
  go('tsets',{sid:SID,sname:'S'});await w(80);const first=n;
  if(first<1)throw new Error('списки ученика не загрузились');
  softRender();softRender();await w(80);
  if(n!==first)throw new Error('тихое обновление снова скачало слова ученика');
  liveRefresh(SID,true);await w(450);
  if(n!==first+1)throw new Error('после занятия ученика экран не обновился: '+n);
  go('today');go('tsets',{sid:SID,sname:'S'});await w(80);
  if(n!==first+2)throw new Error('открытие экрана не загрузило свежие данные');
  fetchOwner=keep;
}));

await check('восстановление пароля по коду из письма', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  const calls = []; const auth0 = sb && sb.auth;
  sb = { auth: Object.assign(Object.create(auth0 || {}), {
    resetPasswordForEmail: async (e, o) => { calls.push(['reset', e]); return { error: null }; },
    verifyOtp: async o => { calls.push(['verify', o.email, o.token, o.type]); return o.token === '123456' ? { data: { session: null }, error: null } : { data: {}, error: { message: 'Token has expired or is invalid' } }; },
    updateUser: async o => { calls.push(['pass', o.password.length]); return { error: null }; } }) };
  forgotSheet(); await sleep(80);
  document.querySelector('#fEmail').value = 'stud@example.com'; await sendReset(); await sleep(80);
  assert(document.querySelector('#cdCode'), 'после отправки нет поля для кода');
  document.querySelector('#cdCode').value = '111111'; document.querySelector('#npA').value = 'newpass123'; document.querySelector('#npB').value = 'newpass123';
  await codeSave(); await sleep(50);
  assert(/устарел|expired/i.test(document.querySelector('#npErr').textContent), 'нет понятной ошибки для неверного кода');
  document.querySelector('#cdCode').value = '123 456'; await codeSave(); await sleep(300);
  assert(calls.some(c => c[0] === 'pass'), 'пароль не сменился: ' + JSON.stringify(calls));
  assert(!document.querySelector('#cdCode'), 'окно не закрылось');
  return JSON.stringify(calls);
}, SEED.toString()));

await check('смена пароля в аккаунте', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  const calls = [];
  AUTH = { user: { id: 'u1', email: 'me@example.com' }, profile: { id: 'u1', role: 'student', display_name: 'Me' }, ready: true, students: [] };
  sb = { auth: { signInWithPassword: async o => { calls.push(['check', o.password]); return o.password === 'oldpass12' ? { error: null } : { error: { message: 'Invalid login credentials' } }; },
    updateUser: async o => { calls.push(['set', o.password]); return { error: null }; },
    resetPasswordForEmail: async e => { calls.push(['reset', e]); return { error: null }; } } };
  acctSheet(); await sleep(60);
  assert([...document.querySelectorAll('#scrim button')].some(b => /Сменить пароль|Change password/.test(b.textContent)), 'нет кнопки «Сменить пароль»');
  passSheet(); await sleep(60);
  const fill = (o, a, b) => { document.querySelector('#cpOld').value = o; document.querySelector('#npA').value = a; document.querySelector('#npB').value = b; };
  fill('wrong', 'newpass123', 'newpass123'); await passSave(); await sleep(30);
  assert(/неверный|wrong/i.test(document.querySelector('#npErr').textContent), 'нет ошибки для неверного текущего пароля');
  assert(!calls.some(c => c[0] === 'set'), 'пароль сменился при неверном текущем');
  fill('oldpass12', 'newpass123', 'newpass123'); await passSave(); await sleep(300);
  assert(calls.some(c => c[0] === 'set' && c[1] === 'newpass123'), 'пароль не сменился');
  passSheet(); await sleep(60); await passForgot(); await sleep(60);
  assert(document.querySelector('#cdCode') && calls.some(c => c[0] === 'reset' && c[1] === 'me@example.com'), '«Не помню пароль» не отправил код');
  closeSheet();
  return JSON.stringify(calls);
}, SEED.toString()));

await check('серия: разные тексты и реакции', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  const heads = new Set(), reacts = new Set();
  for (let k = 0; k < 30; k++) { const r = celTexts(5, { best: 9, goal: 10 }); heads.add(r.head); reacts.add(r.react); assert(r.sub && !/\{/.test(r.sub), 'плохой подзаголовок ' + r.sub); }
  assert(heads.size >= 8, 'мало разных заголовков: ' + heads.size);
  assert(reacts.size >= 4, 'мало реакций: ' + reacts.size);
  localStorage.setItem('noeon_cel_best', '6');
  assert(['fireworks', 'salute'].includes(celTexts(7, { best: 7, goal: 10 }).react), 'рубеж 7 дней без салюта');
  const b = celTexts(9, { best: 9, goal: 10 }); assert(['fountain', 'cannons', 'salute'].includes(b.react), 'рекорд без фонтана');
  S.stats.streak = 12; S.stats.best = 20; S.stats.met = true; celShow(); await sleep(100);
  assert(document.querySelector('#celeb #chl') && document.querySelector('#csub').textContent.length > 5, 'нет экрана серии');
  document.querySelector('#cgo').click(); await sleep(400);
  return heads.size + ' заголовков, ' + reacts.size + ' реакций';
}, SEED.toString()));

await check('тест словарного запаса: адаптивный, честный и «угадывающий» получают близкий результат', async pg => pg.evaluate(async (seed) => {
  // Reproducible learner/question sampling; all assertions below are unchanged.
  const originalRandom=Math.random; let sampleSeed=12345;
  Math.random=()=>{sampleSeed=(1664525*sampleSeed+1013904223)>>>0;return sampleSeed/4294967296;};
  try {
  eval('(' + seed + ')()');
  assert(await vt3Load(), 'банк слов не загрузился');
  const run = async guess => {
    const N = 3500;   /* this learner knows words up to rank ~3500 */
    VTR = null; vtBegin(); await sleep(30);
    document.querySelectorAll('.vtck .chip').forEach((b, i) => { const it = VTR.screen[i]; if (it.rank && it.rank < N) b.click(); else if (guess && Math.random() < .35) b.click(); });
    document.querySelector('#vtgo').click(); await sleep(30);
    let g = 0;
    while (VTR && g < 80) {
      const it = VTR.cur, kn = it.rank && it.rank < N * (0.6 + Math.random() * 0.8);
      if (it.kind === 'mc') {
        if (kn) document.querySelector('.vto .opt[data-ok="1"]').click();
        else if (guess) { const o = [...document.querySelectorAll('.vto .opt')]; (Math.random() < .4 && o.find(x => x.dataset.ok) || o[0]).click(); }
        else document.querySelector('#vtdk').click();
        await sleep(160);
      } else { (kn || (guess && Math.random() < .3) ? document.querySelector('#vtyes') : document.querySelector('#vtno')).click(); await sleep(5); }
      g++;
    }
    await sleep(80);
    return S.stats.vt.h.slice(-1)[0];
  };
  const a = await run(false), b = await run(true);
  assert(a && a.m === 3 && a.n > 2000 && a.n < 5500, 'честный: странный результат ' + (a && a.n));
  assert(b.n < a.n * 1.7, 'угадывание сильно завышает: ' + a.n + ' → ' + b.n);
  assert(a.lo <= a.n && a.hi >= a.n, 'нет диапазона');
  assert(txt().includes('Ваш словарный запас'), 'нет экрана результата');
  assert(Array.isArray(S.stats.vt.u3) && S.stats.vt.u3.length >= a.q, 'не запомнились заданные слова');
  return 'честный ' + a.n + ' (' + a.lo + '–' + a.hi + ', ' + a.q + ' вопр.), угадывающий ' + b.n;
  } finally { Math.random=originalRandom; }
}, SEED.toString()));

await check('боссы: карточка на «Сегодня» и разбор', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  AUTH.profile = { id: 'u1', role: 'student' }; AUTH.user = { id: 'u1' };
  go('today'); await sleep(80);
  assert(document.querySelector('.bossc'), 'нет карточки босса'); assert(txt().includes('thorough'), 'не тот босс');
  document.querySelector('.bossc .btn').click(); await sleep(200);
  assert(document.querySelector('#bgo'), 'нет экрана разбора');
}, SEED.toString()));

await check('профиль: настройки сразу меняются на экране', async pg => pg.evaluate(async (seed) => {
  eval('(' + seed + ')()');
  go('me'); await sleep(80);
  setTheme('dark'); await sleep(50); assert(document.documentElement.dataset.theme === 'dark' || document.documentElement.classList.contains('dark') || resolveDark(), 'тема не сменилась');
  setFx('off'); assert(S.settings.fx === 'off', 'звук не выключился'); setFx('on'); assert(S.settings.fx === 'on', 'звук не включился');
  setLang('en'); await sleep(50); assert(/Profile|Settings/.test(txt()), 'язык не сменился'); setLang('ru');
}, SEED.toString()));

await check('аккаунты: чужие слова не достаются следующему', async pg => pg.evaluate(async ([seed, fake]) => {
  eval('(' + seed + ')()'); eval('(' + fake + ')({})');
  S.sets.forEach(x => { x.synced = false; }); save();   /* words made on this phone before signing in */
  await onSignedIn({ id: 'A' }); assert(S.uid === 'A' && S.sets.length, 'первый аккаунт потерял слова');
  S.sets.push({ id: 'x', name: 'A secret', lang: 'en', upd: 1, synced: false, words: [] });
  window.SENT = [];
  await onSignedIn({ id: 'B' });
  assert(!S.sets.some(s => s.name === 'A secret'), 'аккаунт B видит слова A');
  assert(!JSON.stringify(window.SENT).includes('A secret'), 'слова A ушли в аккаунт B');
  await doSignOut(); assert(!S.sets.length, 'после выхода слова остались на устройстве');
}, [SEED.toString(), FAKE.toString()]));

await check('учитель: экраны ученика, вредный текст не выполняется', async pg => pg.evaluate(async ([seed, fake]) => {
  eval('(' + seed + ')()');
  const P = `"><img src=x onerror="window.__x=1">'+(window.__x=1)+'`;
  const now = new Date().toISOString();
  const rows = {
    profiles: [{ id: 'st1', display_name: P, role: 'student', stats: { vt: { h: [{ t: 1, n: 3000, b: [90,80,70,60,50,40,30,20,10,5], q: 30 }], k: [[P, P]] }, boss: {}, act: {}, asg: {} } }],
    links: [{ teacher_id: 't1', student_id: 'st1', created_at: now }],
    sets: [{ id: 'a', owner_id: 'st1', name: P, lang: 'en', position: 0, deleted: false, updated_at: now }],
    words: [0, 1].map(i => ({ id: 'w' + i, set_id: 'a', owner_id: 'st1', en: P + i, ru: P, ex: P, box: 0, arch: false, ok: 0, bad: 5, position: i, deleted: false, updated_at: now })),
    library_sets: [{ id: 'l1', teacher_id: 't1', title: P, descr: P, lang: 'en', words: [{ en: P, ru: P }], status: 'students', folder: P, version: 1, deleted: false, updated_at: now }],
    rpc: { is_owner: true, owner_list_teachers: [{ id: 'a1', name: P, email: P, joined: now, teacher_code: P, students: 1, active7: 0, words: 1 }], owner_list_invites: [] },
  };
  eval('(' + fake + ')')(rows);
  AUTH.user = { id: 't1' }; AUTH.profile = { id: 't1', role: 'teacher', display_name: P }; AUTH.isOwner = true; AUTH.students = rows.profiles;
  TC.owner.st1 = { sets: rows.sets, words: rows.words };
  for (const [n, p] of [['students', {}], ['tsets', { sid: 'st1', sname: P }], ['twords', { sid: 'st1', sname: P, setId: 'a', setName: P }], ['tprog', { sid: 'st1', tab: 'vt' }], ['tan', {}], ['library', {}], ['owner', {}], ['me', {}]]) {
    go(n, p); await sleep(150);
  }
  await tVtAddSheet('st1'); await sleep(100);
  assert(!window.__x && !document.querySelector('img[src="x"]'), 'вредный текст выполнился (XSS)');
}, [SEED.toString(), FAKE.toString()]));

await check('слова без списка при возврате из Архива не пропадают — список выбирается', async pg => pg.evaluate(async seed => {
  eval('(' + seed + ')()');
  const h = holderFor('en');
  const a = Object.assign(newWord('orphan', 'сирота', ''), { arch: true, box: 3 }), b = Object.assign(newWord('stray', 'бродячий', ''), { arch: true, box: 3 });
  h.words.push(a, b); save();
  /* several words at once */
  selIds.clear(); selIds.add(a.id); selIds.add(b.id);
  bulkArch(false);
  assert(document.querySelector('#scrim'), 'список для возврата не предложен');
  assert(h.words.length === 2 && h.words.every(w => w.arch), 'слова тронуты до выбора');
  rbDo('s1');
  const u1 = S.sets.find(x => x.id === 's1');
  assert(!h.words.length, 'слова остались в скрытом хранилище');
  assert(['orphan', 'stray'].every(en => u1.words.some(w => w.en === en && !w.arch)), 'слова не оказались в выбранном списке');
  /* one word, into a brand-new list */
  const c = Object.assign(newWord('lone', 'одинокий', ''), { arch: true, box: 3 });
  holderFor('en').words.push(c); save();
  toggleArch(c.id);
  assert(document.querySelector('#scrim'), 'для одного слова список не предложен');
  document.querySelector('#mvNm').value = 'Новый'; rbNew();
  const nl = S.sets.find(x => x.name === 'Новый');
  assert(nl && nl.words.some(w => w.en === 'lone' && !w.arch), 'слово не попало в новый список');
  /* a word that still has its list simply goes back there, no question asked */
  const d = u1.words.find(w => w.en === 'orphan'); d.arch = true; save();
  toggleArch(d.id);
  assert(!d.arch && u1.words.includes(d), 'слово со своим списком вернулось не туда');
  return 'ok';
}, SEED.toString()));

await check('тема «Система» следует настройке устройства', async pg => {
  await pg.emulateMedia({ colorScheme: 'dark' });
  await pg.evaluate(() => { setTheme('system'); });
  const d1 = await pg.evaluate(() => document.documentElement.getAttribute('data-theme'));
  await pg.emulateMedia({ colorScheme: 'light' }); await pg.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'light', null, { timeout: 3000 }).catch(() => {});
  /* the headless browser sometimes delivers the media-change event late: the mode itself must still read the device setting */
  const d2 = await pg.evaluate(() => { if (document.documentElement.getAttribute('data-theme') !== 'light') applyTheme(); return document.documentElement.getAttribute('data-theme'); });
  await pg.evaluate(() => setTheme('dark'));
  await pg.emulateMedia({ colorScheme: 'light' }); await pg.waitForTimeout(100);
  const d3 = await pg.evaluate(() => document.documentElement.getAttribute('data-theme'));
  if (d1 !== 'dark' || d2 !== 'light' || d3 !== 'dark') throw new Error(`ожидалось dark/light/dark, получено ${d1}/${d2}/${d3}`);
  return 'ok';
});

await check('ошибка в тесте снимает одно деление у выученного слова', async pg => pg.evaluate(async seed => {
  eval('(' + seed + ')()');
  const L = S.sets[0].words, a = L[0], b = L[1];
  a.arch = true; a.box = 3; a.rep = 3; a.due = Date.now() + 9 * 864e5;
  b.arch = true; b.box = 3; b.rep = 3; b.due = Date.now() + 9 * 864e5;
  S.settings.sr = Object.assign({}, S.settings.sr, { algo: 'plan', on: true, onFail: 'relearn' });
  awardTest(a, false);
  assert(a.arch && a.rep === 2, 'после ошибки шаг не снят или слово ушло из Архива: ' + a.rep + ' ' + a.arch);
  assert(a.due <= Date.now() + 864e5 + 1000, 'повторение не стало завтрашним');
  awardTest(b, true);
  assert(b.rep === 3 && b.arch, 'верный ответ в тесте не должен менять шаг');
  const c = L[2]; c.box = 1; awardTest(c, false);
  assert(!c.arch && (c.rep || 0) === 0, 'слово из списка не должно получать шаг Архива');
  S.settings.sr = Object.assign({}, S.settings.sr, { algo: 'fsrs' });
  const f = L[3]; f.arch = true; f.box = 3; srStart(f); f.rep = 4; const s0 = f.fs;
  awardTest(f, false);
  assert(f.arch && f.rep === 3 && f.fs <= s0, 'FSRS: шаг не снят');
  return 'ok';
}, SEED.toString()));

await check('венгерский: слово с окончанием находится в предложении, производные — нет', async pg => pg.evaluate(() => {
  const assert = (c, m) => { if (!c) throw new Error(m); };
  const ok = [['A család egy gyönyörű házban lakik.', 'ház', 'házban'], ['Segítettem az anyukámnak.', 'segíteni', 'Segítettem'], ['Aggódom a fiamért.', 'aggódni', 'Aggódom'],
    ['Mindig így végződik.', 'végződni ( ik )', 'végződik'], ['Tegnap ettem egy almát.', 'alma', 'almát'], ['Nem érkezett meg a levél.', 'megérkezni', 'érkezett'],
    ['Két madarat láttam.', 'madár', 'madarat'], ['Tegnap nem ettem semmit.', 'enni', 'ettem'], ['A házzal mi lesz?', 'ház', 'házzal'], ['Fáj a torkom nagyon.', 'fáj a torkom', 'Fáj a torkom']];
  ok.forEach(([s, w, f]) => { const g = gapFind(s, { en: w, lg: 'hu' }); assert(g && g.form === f, w + ': ждали ' + f + ', получили ' + (g && g.form)); });
  const no = [['Házas vagyok.', 'ház'], ['A házi feladat nehéz.', 'ház'], ['Ez egy mondat.', 'mondani'], ['Nem kell a segítséged.', 'segíteni'], ['Ma még nem reggeliztem.', 'reggeli'], ['Egy kutya.', 'enni']];
  no.forEach(([s, w]) => { const g = gapFind(s, { en: w, lg: 'hu' }); assert(!g, w + ': не должно находиться в «' + s + '», нашлось ' + (g && g.form)); });
  assert(HU.verb3('segíteni')[0] === 'segít' && HU.verb3('lenni')[0] === 'van' && HU.inf('aggódik')[0] === 'aggódni', 'словарная форма глагола');
  return ok.length + no.length + ' предложений';
}));

await check('венгерский перевод: Викисловарь, английский и прямой путь вместе', async pg => pg.evaluate(async () => {
  const assert = (c, m) => { if (!c) throw new Error(m); };
  const J = (main, bd) => [[[main, '']], bd || null];
  const GT = { 'hu|ellenállás': J('резистор'), 'hu|szekrény': J('кабинет'), 'hu|segíteni': J('помочь'),
    'en|resistance (act of resisting)': J('сопротивление (акт сопротивления)'), 'en|electrical resistance': J('электрическое сопротивление'),
    'en|wardrobe, cupboard, cabinet, closet (furniture used for storage)': J('гардероб, шкаф, шкаф, чулан (мебель для хранения)'),
    'en|resistor': J('резистор'), 'en|cabinet': J('кабинет'), 'en|to help': J('помогать'), 'en|help': J('помощь') };
  const EN = { 'ellenállás': J('resistor', [['noun', ['resistor', 'resistance'], [['resistor', [], null, .3], ['resistance', [], null, .2]]]]),
    'szekrény': J('cabinet', [['noun', ['cabinet'], [['cabinet', [], null, .4]]]]), 'segít': J('help', [['verb', ['help'], [['help', [], null, .5]]]]) };
  const WK = { 'ellenállás': { hu: [{ partOfSpeech: 'Noun', definitions: [{ definition: 'verbal noun of ellenáll: resistance (act of resisting)' }, { definition: ' electrical resistance' }] }] },
    'szekrény': { hu: [{ partOfSpeech: 'Noun', definitions: [{ definition: 'wardrobe, cupboard, cabinet, closet (furniture used for storage)' }] }] },
    'segít': { hu: [{ partOfSpeech: 'Verb', definitions: [{ definition: ' to help' }] }] } };
  window.gtxJson = async (src, q) => GT[src + '|' + q] || null;
  window.getJson = async u => { const m = /definition\/([^?]+)/.exec(u); return m ? WK[decodeURIComponent(m[1])] || null : null; };
  window.fetchT = async u => { const m = /sl=hu&tl=en.*?&q=([^&]+)/.exec(u); const j = m && EN[decodeURIComponent(m[1])]; return { ok: !!j, json: async () => j }; };
  const a = await translate('ellenállás', 'hu'); assert(a && a.main === 'сопротивление', 'ellenállás: ' + (a && a.main));
  const b = await translate('szekrény', 'hu'); assert(b && b.main === 'шкаф', 'szekrény: ' + (b && b.main));
  const c = await translate('segíteni', 'hu'); assert(c && c.main === 'помогать' && c.hu.v3 === 'segít', 'segíteni: ' + JSON.stringify(c && [c.main, c.hu]));
  assert(!JSON.stringify([a, b, c]).match(/"v":"[^"а-яё]*"/i), 'вариант без кириллицы');
  return [a.main, b.main, c.main].join(', ');
}));

await check('венгерский перевод: быстрый ответ сразу, уточнение на месте, выбор человека не меняется', async pg => pg.evaluate(async () => {
  const assert = (c, m) => { if (!c) throw new Error(m); };
  const wait = ms => new Promise(z => setTimeout(z, ms));
  S.settings.lang = 'ru'; S.settings.lastLang = 'hu'; S.sets = [{ id: 'h1', name: 'HU', lang: 'hu', upd: 1, synced: true, words: [] }];
  const J = m => [[[m, '']], null], RU = { 'hu|ellenállás': J('резистор'), 'en|resistance': J('сопротивление'), 'en|resistor': J('резистор') };
  let wk = 0;
  window.gtxJson = async (s, q) => RU[s + '|' + q] || null;
  window.fetchT = async () => ({ ok: true, json: async () => J('resistor') });
  window.getJson = async (u, ms, st) => { if (!/definition/.test(u)) return null; wk++; await wait(700); return { hu: [{ partOfSpeech: 'Noun', definitions: [{ definition: 'resistance' }] }] }; };
  window.showExamples = async () => {}; window.tmSync = () => new Promise(() => {});          /* the database is silent */
  wordForm('h1', {}); await wait(150);
  TR.lang = 'hu'; const en = document.querySelector('#fEn'), ru = document.querySelector('#fRu');
  en.value = 'ellenállás'; const p = doTr(false); await wait(250);
  assert(ru.value === 'резистор', 'быстрый ответ не показан: «' + ru.value + '»');
  await p; assert(ru.value === 'сопротивление', 'уточнение не подставилось: «' + ru.value + '»');
  const n = wk; ru.value = ''; ruTouched = false; const t0 = performance.now(); await doTr(false);
  assert(wk === n && performance.now() - t0 < 200 && ru.value === 'сопротивление', 'повтор слова должен быть мгновенным');
  localStorage.removeItem('noeon.hut.v1'); await HU.forget();
  ru.value = ''; ruTouched = false; const p2 = doTr(false); await wait(250); ru.value = 'мой вариант'; ruTouched = true; ru.dataset.auto = '0'; await p2;
  assert(ru.value === 'мой вариант', 'свой вариант перезаписан');
  return 'ok';
}));

await check('переводчик: молчащий адрес не задерживает, второй подключается через секунду', async pg => pg.evaluate(async () => {
  window.fetchT = (u, ms) => u === 'a' ? new Promise((_, no) => setTimeout(() => no(new Error('t')), 4000)) : Promise.resolve({ ok: true, json: async () => [['ok']] });
  const t0 = performance.now(), j = await firstJson(['a', 'b'], gtxOk, 900), ms = performance.now() - t0;
  if (!j || ms > 1500) throw new Error('ждали ' + Math.round(ms) + ' мс');
  return Math.round(ms) + ' мс';
}));

await check('венгерский: частотность, голос и распознавание текста', async pg => pg.evaluate(async () => {
  const assert = (c, m) => { if (!c) throw new Error(m); };
  await HU.fqLoad();
  assert(fqBand('ház', 'hu') === 1 && fqBand('segíteni', 'hu') === 1, 'частые слова: ' + fqBand('ház', 'hu') + ' ' + fqBand('segíteni', 'hu'));
  assert(fqBand('útlevél', 'hu') >= 3 && fqBand('útlevél', 'hu') <= 4, 'útlevél: ' + fqBand('útlevél', 'hu'));
  assert(fqBand('fáj a torkom', 'hu') === 0, 'фраза без метки');
  S.settings.v_hu = 'online'; assert(chosenVoice('hu-HU') === 'online', 'выбранный голос не учитывается');
  const r = await fetch('lib/ocr/hun.traineddata.gz', { method: 'HEAD' }); assert(r.ok, 'нет модели распознавания венгерского');
  return 'ok';
}));

await check('венгерский: долгота и надстрочные знаки — «почти», формы в карточке слова', async pg => pg.evaluate(async seed => {
  eval('(' + seed + ')')();
  assert(checkAns('hazban', 'házban', false) === 'near' && checkAns('szep', 'szép', false) === 'near', 'без знаков должно быть «почти»');
  assert(checkAns('házban', 'házban', false) === 'ok' && checkAns('kertben', 'házban', false) === 'no', 'верный и чужой ответ');
  assert(accDiff('hazban', 'házban').includes('<b class="accb">á</b>'), 'буква без знака не выделена');
  assert(checkAns('сем', 'семь', true) !== 'ok', 'русский ответ не должен упроститься');
  S.sets = [{ id: 'h1', name: 'HU', lang: 'hu', upd: 1, synced: true, words: [newWord('aggódni', 'беспокоиться', '')] }];
  HU.forms = async () => ({ kind: 'v', head: 'aggódik', rows: [['наст. (я, ты, он)', 'aggódom, aggódsz, aggódik'], ['прош. (я, он)', 'aggódtam, aggódott']] });
  render(); wordView(S.sets[0].words[0].id); await sleep(300);
  const d = document.querySelector('.hufm'); assert(d && /aggódik/.test(d.textContent) && /aggódtam/.test(d.textContent), 'нет блока «Формы»');
  return 'ok';
}, SEED.toString()));

await check('венгерский: встроенный банк предложений находит слово с переводом', async pg => pg.evaluate(async () => {
  const assert = (c, m) => { if (!c) throw new Error(m); };
  const r = await HU.bankFor('segíteni'); assert(r.length >= 5, 'segíteni: ' + r.length);
  assert(r.every(x => /[а-яё]/i.test(x.ru) && HU.find(x.hu, 'segíteni')), 'предложение без перевода или без слова');
  const w = { en: 'ház', lg: 'hu' }; S.sets = [{ id: 'h1', name: 'HU', lang: 'hu', upd: 1, synced: true, words: [] }];
  const g = sxFromBank(Object.assign(newWord('ház', 'дом', ''), { lg: 'hu' })); 
  return r.length + ' предложений для segíteni';
}));

await check('венгерский: заметки в скобках, «/», заглушки valami, короткие слова', async pg => pg.evaluate(() => {
  const assert = (c, m) => { if (!c) throw new Error(m); };
  assert(okAns('végződni', 'végződni ( ik )', false) && okAns('lélegezni', 'lélegezni (ik)', false), 'заметка в скобках должна быть необязательной');
  assert(okAns('tanár tanárnő', 'tanár / tanárnő', false) && okAns('tanár, tanárnő', 'tanár / tanárnő', false) && okAns('tanár / tanárnő', 'tanár / tanárnő', false), 'варианты через «/»');
  assert(!okAns('tanárnő', 'tanár', false) && !okAns('végződik', 'végződni ( ik )', false), 'лишнее не засчитывается');
  assert(HU.head('félni valamitől') === 'félni' && HU.head('tanár / tanárnő') === 'tanár' && HU.head('… vége / végén') === 'vége' && HU.head('másolat (fénymásolat') === 'másolat', 'head');
  const f = (s, w) => !!HU.find(s, w);
  assert(f('Fél másoktól.', 'félni valamitől') && !f('Félbe kellett hagynunk.', 'félni valamitől'), 'fél / félbe');
  assert(f('Esik a hó.', 'hó') && f('Sok havat láttam.', 'hó') && !f('Honnan jött és hová tart?', 'hó'), 'hó / havat / hová');
  assert(f('Tanár vagyok.', 'tanár / tanárnő'), 'слово с «/» в предложении');
  assert(HU.strips('útlevelemet').includes('útlevél') && HU.strips('kutyáktól').includes('kutya') && HU.strips('barátommal').includes('barát'), 'снятие окончаний');
  return 'ok';
}));

await check('офлайн-файлы приложения на месте', async pg => pg.evaluate(async () => {
  const assert = (c, m) => { if (!c) throw new Error(m); };
  const r = await fetch('sw.js').then(r => r.text());
  const files = [...r.matchAll(/'(\.\/[^']+)'/g)].map(m => m[1]).filter(f => !f.endsWith('/'));
  const bad = [];
  for (const f of files) { const x = await fetch(f, { method: 'HEAD' }).catch(() => null); if (!x || !x.ok) bad.push(f); }
  assert(!bad.length, 'нет файлов: ' + bad.join(', '));
  return files.length + ' файлов';
}));

/* ------------------------------ v209: phone / tablet / computer ------------------------------ */
for (const [dev, kind, pane] of [['phone', 'phone', false], ['phoneland', 'phone', false], ['tabport', 'tab', false], ['tabland', 'tab', true], ['pc', 'pc', true], ['pcsmall', 'pc', true]]) {
  await check('раскладка ' + dev + ': меню, колонка списков, ничего не вылезает за экран', async pg => pg.evaluate(async ([seed, kind, pane]) => {
    eval('(' + seed + ')()');
    const de = document.documentElement, big = kind !== 'phone', nav = () => !document.querySelector('#tabs').classList.contains('hide');
    assert(de.dataset.dev === kind, 'определилось как ' + de.dataset.dev);
    for (const [n, p] of [['today', {}], ['vocab', {}], ['set', { id: 's1' }], ['archive', {}], ['hard', {}], ['me', {}], ['library', {}], ['text', {}]]) {
      go(n, p); await sleep(80);
      assert(de.scrollWidth <= innerWidth, n + ': шире экрана на ' + (de.scrollWidth - innerWidth));
      if (big) assert(nav(), n + ': нет бокового меню');
      assert(!!document.querySelector('#lpane') === (pane && ['set', 'archive', 'hard'].includes(n)), n + ': колонка списков');
    }
    go('set', { id: 's1' }); await sleep(60);
    if (pane) assert(document.querySelector('#lpane .lp-i.on b').textContent === 'Unit 1', 'открытый список не подсвечен');
    const vis = q => { const e = document.querySelector(q); return !!e && getComputedStyle(e).display !== 'none'; };
    assert(vis('.fab') === !big && vis('.addw') === big, 'кнопка добавления слова');
    launchMode('set', 's1', 'cards'); await sleep(200);
    assert(!nav() && !document.querySelector('#lpane'), 'в упражнении видно меню');
    render(); await sleep(60); assert(!!document.querySelector('#lpane') === pane, 'после упражнения колонка не вернулась');
  }, [SEED.toString(), kind, pane]), dev);
}
await check('компьютер: колонка списков ученика у преподавателя', async pg => pg.evaluate(async ([seed, fake]) => {
  eval('(' + seed + ')()');
  const now = new Date().toISOString(), sets = ['A', 'B'].map((n, i) => ({ id: 'l' + i, owner_id: 'st1', name: 'List ' + n, lang: 'en', position: i, deleted: false, updated_at: now }));
  const words = [0, 1, 2].map(i => ({ id: 'w' + i, set_id: 'l' + (i % 2), owner_id: 'st1', en: 'word' + i, ru: 'слово', ex: '', box: 0, arch: false, ok: 0, bad: 0, position: i, deleted: false, updated_at: now }));
  const rows = { profiles: [{ id: 'st1', display_name: 'Анна', role: 'student', stats: {} }], links: [{ teacher_id: 't1', student_id: 'st1' }], sets, words };
  eval('(' + fake + ')')(rows);
  AUTH.user = { id: 't1' }; AUTH.profile = { id: 't1', role: 'teacher', display_name: 'T' }; AUTH.students = rows.profiles;
  go('twords', { sid: 'st1', sname: 'Анна', setId: 'l0', setName: 'List A' }); await sleep(300);
  const it = [...document.querySelectorAll('#lpane .lp-i')]; assert(it.length === 3, 'в колонке ' + it.length);
  it[1].click(); await sleep(300);
  assert(view.setId === 'l1' && document.querySelector('#lpane .on b').textContent === 'List B', 'не перешли в список B');
  assert(document.querySelector('.addw'), 'нет кнопки «Слово»');
}, [SEED.toString(), FAKE.toString()]), 'pc');
await check('компьютер: упражнения с клавиатуры', async pg => {
  await pg.evaluate(async seed => { eval('(' + seed + ')()'); go('set', { id: 's1' }); launchMode('set', 's1', 'cards'); await sleep(200); }, SEED.toString());
  const st = () => pg.evaluate(() => document.querySelector('.stat').textContent + '|' + !!document.querySelector('#cd .tip'));
  const want = async (w, m) => { const g = await st(); if (g !== w) throw new Error(m + ': ' + g); };
  await want('1/8|true', 'начало'); await pg.keyboard.press(' '); await pg.waitForTimeout(400); await want('1/8|false', 'пробел');
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(100); await want('2/8|true', 'стрелка вправо');
  await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(100); await want('3/8|true', 'стрелка влево');
  await pg.evaluate(() => { render(); startLearn(false, true); }); await pg.waitForTimeout(200);
  await pg.keyboard.press('1'); await pg.waitForTimeout(100);
  if (!await pg.evaluate(() => document.querySelector('.opt').matches('.ok,.bad'))) throw new Error('цифра 1 не выбрала ответ');
  await pg.evaluate(() => { render(); wordForm(S.sets[0].words[0].id); }); await pg.waitForTimeout(200);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  if (await pg.evaluate(() => !!document.querySelector('#scrim'))) throw new Error('Esc не закрыл окно');
}, 'pc');
await check('поворот планшета: раскладка меняется без потери экрана', async pg => {
  await pg.evaluate(seed => { eval('(' + seed + ')()'); go('set', { id: 's1' }); }, SEED.toString());
  await pg.setViewportSize({ width: 1180, height: 820 }); await pg.waitForTimeout(200);
  if (!await pg.evaluate(() => !!document.querySelector('#lpane') && view.name === 'set')) throw new Error('после поворота нет колонки');
  await pg.setViewportSize({ width: 820, height: 1180 }); await pg.waitForTimeout(200);
  if (await pg.evaluate(() => !!document.querySelector('#lpane'))) throw new Error('колонка осталась');
}, 'tabport');

srv.close(); await browser.close();
for (const [s, n, r] of results) console.log((s === 'ok' ? '✓ ' : '✗ ') + n + (r ? ' — ' + r : ''));
console.log(failed ? `\nНЕ ПРОЙДЕНО: ${failed} из ${results.length}` : `\nВсё пройдено: ${results.length} проверок`);
process.exit(failed ? 1 : 0);
