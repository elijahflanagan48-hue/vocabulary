/* Original EGE material and account-scoped practice. */
const LC=(()=>{
 'use strict';
 let data=null,loading=null,error='',task=null,drill=null;
 const labels={syn:'Близкие слова',coll:'Сочетаемость',prep:'Предлоги и управление',phr:'Фразовые глаголы',idiom:'Устойчивые выражения',lexgram:'Конструкции',choice:'Смысловой выбор'};
 const owner=()=>AUTH.user&&AUTH.user.id||'local';
 const h=esc;
 const ctx=()=>{
  if(view.sid){const student=AUTH.profile&&AUTH.profile.role==='teacher'&&(AUTH.students||[]).find(x=>x.id===view.sid);return student?{ownerId:student.id,stats:student.stats||{},words:(TC.owner[student.id]||{}).words||[],readOnly:true,name:student.display_name||'Ученик'}:null;}
  return {ownerId:owner(),stats:S.stats,words:S.sets.flatMap(s=>s.words),readOnly:false,name:''};
 };
 const st=c=>LCCore.migrate(c.stats.lc,data?.texts||[]);
 const pattern=b=>b.study_pattern||b.pattern,translation=b=>b.study_ru||b.ru,typeOf=b=>b.study_type||b.type;
 const unitState=(state,b)=>state.u[b.id];
 const statusFor=(state,b)=>b.mc==='needs_teacher'&&unitState(state,b)?'started':LCCore.status(unitState(state,b));
 const statusLabel={available:'Доступна',started:'Начата',mastered:'Закреплена'};
 function counts(state){const out={available:0,started:0,mastered:0,none:0};for(const b of data.bank.filter(b=>b.st==='attested')){out[statusFor(state,b)]++;if(b.cov==='none')out.none++;}return out;}
 function overview(state){const n=counts(state);return `<p class="lc-context">549 связок: закреплено ${n.mastered} · начато ${n.started} · ещё не начато ${n.available}</p><p class="hint">Без упражнений: ${n.none}. Это доступность материала, а не результат ученика. Закреплено — два разных упражнения в разные дни и верный последний ответ.</p>`;}
 function inTrap(state,id){const u=state.u[id],b=data.bank.find(b=>b.id===id);return u?u.wrong>0&&(b?statusFor(state,b):LCCore.status(u))!=='mastered':!!state.r[id];}
 function trapDue(state,id){return inTrap(state,id)&&(!state.r[id]||LCCore.due(state.r[id],Date.now()));}
 const stamp=()=>Date.now().toString(36)+'-'+uid();
 const nav=(name,p={})=>go(name,Object.assign(view.sid?{sid:view.sid}:{},p));
 const header=(title,back='lc')=>hdr(title,back==='library'?"go('library')":/^go\(/.test(back)?back:`LC.nav('${back}')`);
 /* an assignment (kind 'lc') the student is doing right now: its texts are opened from the assignment and come back to it */
 const asgOf=id=>{try{return id&&typeof asgMine==='function'?asgMine().find(x=>x.id===id&&x.kind==='lc'):null;}catch(e){return null;}};
 const asgBack=id=>"go('asg',{id:'"+String(id).replace(/[^a-zA-Z0-9-]/g,'')+"'})";
 const button=(label,action,kind='ghost',disabled=false)=>`<button class="btn ${kind}" ${disabled?'disabled':''} onclick="${action}">${h(label)}</button>`;
 const empty=msg=>`<p class="hint lc-empty">${h(msg)}</p>`;
 const when=ts=>new Date(ts).toLocaleString(S.settings.lang==='en'?'en-GB':'ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const sentence=(t,g)=>wfSplit(t.body).find(s=>s.includes('{{'+g.n+'}}'))?.trim()||'';
 function fill(text,fn){return text.split(/(\{\{(?:gap|\d+)\}\})/).map(p=>/^\{\{/.test(p)?fn(p.slice(2,-2)):h(p)).join('').replace(/\n/g,'<br>');}
 function commit(c,value){if(c.readOnly||c.ownerId!==owner()||c.stats!==S.stats)return false;S.stats.lc=LCCore.clean(value);S.stats.upd=Date.now();save();return true;}
 async function json(url,expectedHash){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);try{const r=await fetch(url,{cache:'no-cache',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);const raw=await r.text();if(expectedHash&&LCCore.sha256(raw)!==expectedHash)throw Error('Content version mismatch');return JSON.parse(raw);}finally{clearTimeout(timer);}}
 async function load(){
  if(data)return data;if(loading)return loading;
  loading=(async()=>{
   let manifest,previous;try{previous=JSON.parse(localStorage.getItem('noeon.lc.manifest')||'null');}catch(e){}
   try{manifest=await json('lc/index.json');}catch(e){manifest=previous;}
   async function pack(m){
    if(!m||m.schema!==1||!m.files||!m.version)throw Error('manifest');
    const names=['ege-1.json','drill.json','bank.json','clusters.json','lists.json'];
    const rows=await Promise.all(names.map(async name=>{if(!/^[a-f0-9]{64}$/.test(m.files[name]?.hash||''))throw Error('hash');const r=await json('lc/'+name+'?v='+m.files[name].hash,m.files[name].hash);if(!Array.isArray(r)||r.length!==m.files[name].count)throw Error('count');return r;}));
    const [texts,drills,bank,clusters,lists]=rows,ids=new Set(texts.map(x=>String(x.id)));
    if(texts.length!==ids.size||texts.some(t=>t.gaps.length!==7))throw Error('IDs');
    const b=new Set(bank.map(x=>x.id)),all=[...texts.flatMap(t=>t.gaps),...drills];
    if(all.some(g=>!Array.isArray(g.opts)||g.opts.length!==4||!Number.isInteger(g.a)||g.a<0||g.a>3||g.bank.some(id=>!b.has(id))))throw Error('questions');
    return {manifest:m,texts,drills,bank,clusters,lists};
   }
   try{data=await pack(manifest);}catch(e){if(!previous||previous.version===manifest?.version)throw e;data=await pack(previous);}
   try{localStorage.setItem('noeon.lc.manifest',JSON.stringify(data.manifest));}catch(e){}
   error='';return data;
  })().finally(()=>{loading=null;});return loading;
 }
 function gate(app,draw){
  const c=ctx();if(!c){app.innerHTML=hdr('Multiple choice (ЕГЭ)',"go('students')")+empty('Данные ученика недоступны. Откройте его профиль ещё раз.');return;}
  if(data)return draw(app,c);
  studyBusy=true;app.innerHTML=header('Multiple choice (ЕГЭ)','library')+empty(error||'Загружаем задания…')+(error?button('Повторить','LC.retry()'): '');
  if(error)return;
  const route=JSON.stringify(view),account=owner();load().then(()=>{if(JSON.stringify(view)===route&&owner()===account)render();}).catch(()=>{error='Не удалось загрузить задания. Проверьте соединение и попробуйте ещё раз.';if(JSON.stringify(view)===route&&owner()===account)render();});
 }
 function retry(){error='';render();}
 function hub(app,c){
  const state=st(c),done=Object.keys(state.t).filter(id=>data.texts.some(t=>String(t.id)===id)),traps=data.bank.filter(b=>trapDue(state,b.id)).length;
  app.innerHTML=hdr(c.readOnly?c.name:'Multiple choice (ЕГЭ)',c.readOnly?`go('tprog',{sid:'${q1(c.ownerId)}'})`:"go('library')")+
   `<div class="lc-wrap"><h2>Multiple choice (ЕГЭ)</h2><p class="hint">Лексика в контексте · задания 30–36</p>${c.readOnly?'<p class="lc-context">Прогресс ученика · просмотр</p>':''}
   <div class="lc-grid">${[['Тексты ЕГЭ',done.length+' / '+data.texts.length+' текстов','lctexts'],['Быстрая тренировка',data.drills.length+' коротких заданий','lcquick'],['Банк слов и связок','549 основных + 35 дополнительных','lcbank'],['Мои ловушки',traps+' к повторению','lctraps']].map(([title,sub,v])=>`<button class="lc-tile" onclick="LC.nav('${v}')"><b>${h(title)}</b><span>${h(sub)}</span><i aria-hidden="true">›</i></button>`).join('')}</div>
   ${overview(state)}${button('Прогресс по связкам',"LC.nav('lcprogress')")}</div>`+tabBar();
 }
 function textList(app,c){
  const state=st(c);
  app.innerHTML=header('Тексты ЕГЭ')+`<div class="lc-wrap">${c.readOnly?`<p class="lc-context">${h(c.name)} · последние попытки</p>`:'<p class="hint">Выберите варианты во всех семи пропусках. Ответы и пояснения появятся после завершения текста.</p>'}
   ${data.texts.map((t,i)=>{const a=state.t[t.id];return `<div class="lc-listrow"><div><b>${i+1}. ${h(t.title)}</b><small>${a?LCCore.score(a.mask)+'/7 · '+h(when(a.ts)):'Ещё не пройден'}</small></div>${a?button('Разбор',`LC.review('${t.id}')`):''}${!c.readOnly?button(a?'Ещё раз':'Начать',`LC.openText('${t.id}')`,a?'ghost':'pri'):''}</div>`;}).join('')}</div>`;
 }

 const draftKey=c=>'noeon.lc.draft.'+c.ownerId;
 function saveDraft(){if(!task||task.c.readOnly||task.c.ownerId!==owner())return;try{localStorage.setItem(draftKey(task.c),JSON.stringify({id:task.t.id,ver:data.manifest.version,a:task.a,mode:'practice',attempt:task.id,ts:task.ts,signature:LCCore.sha256(JSON.stringify(task.t))}));}catch(e){}}
 function openText(id,asg){
  const c=ctx(),t=data?.texts.find(x=>String(x.id)===String(id));if(!c||c.readOnly||!t)return;
  let saved=null;try{saved=JSON.parse(localStorage.getItem(draftKey(c))||'null');}catch(e){}
  const valid=saved&&String(saved.id)===String(t.id)&&(saved.ver===data.manifest.version||saved.signature===LCCore.sha256(JSON.stringify(t))||data.manifest.compatible_draft_versions?.includes(saved.ver))&&Array.isArray(saved.a)&&saved.a.length===7&&saved.a.every(v=>v===null||Number.isInteger(v)&&v>=0&&v<4);
  task={c,t,a:valid?saved.a:Array(7).fill(null),id:valid?saved.attempt:stamp(),ts:valid?saved.ts:Date.now(),result:null,asg:asg||null};nav('lctask',asg?{id:t.id,asg}:{id:t.id});saveDraft();
 }
 function taskDraw(app,c){
  if(!task||task.c.ownerId!==c.ownerId||task.c.readOnly!==c.readOnly||task.c.stats!==c.stats||String(task.t.id)!==String(view.id)||(task.asg||null)!==(view.asg||null)){if(c.readOnly)return nav('lctexts');return openText(view.id,view.asg);}
  if(task.result)return resultDraw(app,c,task.t,task.result,false);
  studyBusy=true;const x=task.t;
  app.innerHTML=header('Текст ЕГЭ',task.asg?asgBack(task.asg):'lctexts')+`<div class="lc-wrap"><p class="lc-context">Текст ЕГЭ · ${task.a.filter(a=>a!==null).length}/7</p><article class="lc-article"><h2>${h(x.title)}</h2><p>${h(x.intro)}</p><div>${fill(x.body,n=>{const i=+n-30,a=task.a[i];return `<button class="lc-gap" onclick="LC.focus(${n})" aria-label="Пропуск ${n}"><b>${n}</b> ${a===null?'…':h(x.gaps[i].opts[a])}</button>`;})}</div></article>
   <div class="lc-questions">${x.gaps.map((g,i)=>`<fieldset id="lc-q${g.n}"><legend>Пропуск ${g.n}</legend><div class="lc-options">${g.opts.map((o,j)=>`<button type="button" class="${task.a[i]===j?'chosen':''}" aria-pressed="${task.a[i]===j}" onclick="LC.choose(${i},${j})"><span>${j+1}</span>${h(o)}</button>`).join('')}</div></fieldset>`).join('')}</div>
   ${button('Завершить и проверить','LC.submit()','pri',task.a.includes(null))}<p class="hint">Выбор сохраняется на этом устройстве. Можно вернуться к незавершённому тексту.</p></div>`;
 }
 function focus(n){document.getElementById('lc-q'+n)?.scrollIntoView({behavior:'smooth',block:'center'});}
 function choose(i,j){if(!task||task.result||task.c.ownerId!==owner()||task.c.readOnly)return;task.a[i]=j;saveDraft();const y=scrollY;render();scrollTo(0,y);}
 function submit(){
  if(!task||task.result||task.a.includes(null)||task.c.ownerId!==owner()||task.c.readOnly)return;
  const c=task.c,state=st(c),ts=Date.now(),rec={ts,id:task.id,a:task.a.slice(),mask:LCCore.mask(task.a,task.t.gaps),mode:'practice',ver:data.manifest.version};
  state.t[task.t.id]=rec;
  task.t.gaps.forEach((g,i)=>{for(const id of g.bank){const eventId=task.id+'-'+g.n,ok=task.a[i]===g.a,r=LCCore.event(state.r[id],ok,ts,eventId);if(r)state.r[id]=r;state.u[id]=LCCore.unitEvent(state.u[id],ok,ts,eventId,'t'+task.t.id+':'+g.n);}});
  if(!commit(c,state))return;task.result=rec;try{localStorage.removeItem(draftKey(c));}catch(e){}
  const A=asgOf(task.asg);if(A&&A.meta.texts.indexOf(+task.t.id)>=0)asgWfRecord(A,+task.t.id,Math.round(LCCore.score(rec.mask)/7*100));
  nav('lcreview',A?{id:task.t.id,asg:A.id}:{id:task.t.id});
 }
 function card(g,a,s){const ok=a===g.a;return `<section class="lc-feedback ${ok?'correct':'wrong'}"><h3>${g.n?'Пропуск '+g.n:h(g.pattern)} · ${ok?'Верно':'Ошибка'}</h3>${s?`<p class="lc-sentence">${h(s)}</p>`:''}<p>Выбран: <b>${h(g.opts[a]||'—')}</b> · Правильный: <b>${h(g.opts[g.a])}</b></p><p>${h(g.expl)}</p><details><summary>Почему другие варианты не подходят</summary>${g.opts.map((o,i)=>`<p><b>${i+1}. ${h(o)}</b> — ${h((g.why_opts||[])[i]||'')}</p>`).join('')}</details></section>`;}
 function resultDraw(app,c,t,a,review){
  const A=c.readOnly?null:asgOf(view.asg);
  app.innerHTML=header(c.readOnly?c.name:'Разбор текста',A?asgBack(A.id):'lctexts')+`<div class="lc-wrap"><div class="lc-score">${LCCore.score(a.mask)} / 7</div><p class="hint">${h(when(a.ts))}</p><article class="lc-article"><h2>${h(t.title)}</h2><p>${h(t.intro)}</p><div>${fill(t.body,n=>{const i=+n-30,g=t.gaps[i],ok=a.a[i]===g.a;return `<span class="lc-filled ${ok?'correct':'wrong'}"><sup>${n}</sup>${!ok?'<s>'+h(g.opts[a.a[i]])+'</s> ':''}<b>${h(g.opts[g.a])}</b></span>`;})}</div></article>${t.gaps.map((g,i)=>card(g,a.a[i],sentence(t,g).replace('{{'+g.n+'}}',g.opts[g.a]))).join('')}${A?asgLcBanner(A)+button('К заданию',asgBack(A.id),'pri'):(!c.readOnly?button('Следующий текст','LC.nextText()','pri'):'')+button('К списку текстов',"LC.nav('lctexts')")}</div>`;
 }
 function review(id,asg){nav('lcreview',asg?{id,asg}:{id});}
 function reviewDraw(app,c){const t=data.texts.find(t=>String(t.id)===String(view.id)),a=st(c).t[view.id];if(!t||!a){app.innerHTML=header('Разбор','lctexts')+empty('Попытка не найдена.');return;}resultDraw(app,c,t,a,true);}
 function nextText(){const c=ctx();if(!c||c.readOnly)return;const done=st(c).t,t=data.texts.find(t=>!done[t.id])||data.texts.slice().sort((a,b)=>(done[a.id]?.ts||0)-(done[b.id]?.ts||0))[0];openText(t.id);}
 function quickDraw(app,c){app.innerHTML=header('Быстрая тренировка')+`<div class="lc-wrap"><p>Одно предложение · четыре варианта · сразу разбор.</p>${c.readOnly?'<p class="lc-context">Просмотр заданий. Прогресс ученика не меняется.</p>':''}<label for="lc-kind">Тип задания</label><select class="inp" id="lc-kind" onchange="view.kind=this.value;viewSave()"><option value="">Все типы</option>${Object.entries(labels).map(([k,l])=>`<option value="${k}" ${view.kind===k?'selected':''}>${h(l)}</option>`).join('')}</select>${button('Начать — 10 предложений','LC.startDrill(false)','pri')}</div>`;}
 function startDrill(traps){const c=ctx();if(!c)return;let pool=data.drills.filter(d=>!view.kind||traps||typeOf(data.bank.find(b=>b.id===d.bank[0])||d)===view.kind);if(traps){const state=st(c);pool=pool.filter(d=>trapDue(state,d.bank[0]));}if(!pool.length)return toast(traps?'Для этих связок пока нет коротких заданий. Повторите их в банке.':'Нет заданий этого типа.');drill={c,rows:shuffle(pool).slice(0,10),i:0,got:null,correct:0,id:stamp(),traps:!!traps,history:[]};nav('lcdrill');}
 function drillDraw(app,c){
  if(!drill||drill.c.ownerId!==c.ownerId||drill.c.readOnly!==c.readOnly){app.innerHTML=header('Быстрая тренировка','lcquick')+button('Новая тренировка','LC.startDrill(false)','pri');return;}
  if(drill.i>=drill.rows.length){app.innerHTML=header('Тренировка завершена',drill.traps?'lctraps':'lcquick')+`<div class="lc-wrap"><div class="lc-score">${drill.correct} / ${drill.rows.length}</div>${drill.history.map(r=>card(r.g,r.a,r.g.body.replace('{{gap}}',r.g.opts[r.g.a]))).join('')}${button('Ещё 10 предложений',`LC.startDrill(${drill.traps})`,'pri')}</div>`;return;}
  studyBusy=true;const g=drill.rows[drill.i];app.innerHTML=header('Быстрая тренировка',drill.traps?'lctraps':'lcquick')+`<div class="lc-wrap"><p class="lc-context">${drill.i+1} / ${drill.rows.length}${c.readOnly?' · просмотр':''}</p><p class="lc-prompt">${fill(g.body,()=>'<b>…</b>')}</p><div class="lc-options">${g.opts.map((o,j)=>`<button ${drill.got!==null?'disabled':''} class="${drill.got===j?'chosen':''}" onclick="LC.drillAnswer(${j})"><span>${j+1}</span>${h(o)}</button>`).join('')}</div>${drill.got!==null?card(g,drill.got,'')+button('Дальше','LC.drillNext()','pri'):''}</div>`;
 }
 function drillAnswer(a){if(!drill||drill.got!==null)return;const c=ctx();if(!c||c.ownerId!==drill.c.ownerId||c.readOnly!==drill.c.readOnly)return;const g=drill.rows[drill.i],ok=a===g.a;drill.got=a;if(ok)drill.correct++;drill.history.push({g,a});if(!c.readOnly){const state=st(c),ts=Date.now(),eventId=drill.id+'-'+drill.i;for(const key of g.bank){const r=LCCore.event(state.r[key],ok,ts,eventId);if(r)state.r[key]=r;state.u[key]=LCCore.unitEvent(state.u[key],ok,ts,eventId,g.id);}commit(c,state);}render();}
 function drillNext(){if(!drill||drill.got===null)return;drill.i++;drill.got=null;render();scrollTo(0,0);}
 function bankRows(){const ids=view.list?new Set(data.lists.find(x=>x.id===view.list)?.ids||[]):null,q=fold(view.q||'');return data.bank.filter(b=>(!ids||ids.has(b.id))&&(!view.type||typeOf(b)===view.type)&&(!q||fold(pattern(b)+' '+translation(b)+' '+b.pattern).includes(q)));}
 function bankDraw(app,c){app.innerHTML=header('Банк слов и связок')+`<div class="lc-wrap"><input class="inp" id="lc-search" aria-label="Поиск связки" placeholder="Связка или перевод" value="${h(view.q||'')}" oninput="LC.search(this.value)"><div class="lc-filter"><select class="inp" aria-label="Список" onchange="view.list=this.value;viewSave();render()"><option value="">Все списки</option>${data.lists.map(l=>`<option value="${h(l.id)}" ${view.list===l.id?'selected':''}>${h(l.title)}</option>`).join('')}</select><select class="inp" aria-label="Тип" onchange="view.type=this.value;viewSave();render()"><option value="">Все типы</option>${Object.entries(labels).map(([k,l])=>`<option value="${k}" ${view.type===k?'selected':''}>${h(l)}</option>`).join('')}</select></div><div id="lc-bank-rows"></div></div>`;bankUpdate(c);}
 function bankUpdate(c){const rows=bankRows(),state=st(c),box=$('#lc-bank-rows');if(!box)return;box.innerHTML=`<p class="hint">${rows.length} связок</p>${!c.readOnly&&rows.length?button('Добавить список в словарь','LC.addList()')+`<p class="hint">Учебные режимы добавят связки в ваш словарь и сохранят прогресс.</p><div class="lc-modegrid">${[['cards','Карточки'],['learn','Учить'],['test','Тест'],['match','Пары']].map(([m,l])=>button(l,`LC.study('${m}')`)).join('')}</div>`:''}${rows.slice(0,view.all?1000:80).map(b=>`<button class="lc-bankrow" onclick="LC.detail('${b.id}')"><b>${h(pattern(b))}</b><span>${h(translation(b))}</span><small>${h(labels[typeOf(b)]||typeOf(b))}${b.lvl?' · '+h(b.lvl):''}${b.st==='potential'?' · дополнительно':' · '+(b.cov==='none'?'Упражнений пока нет':statusLabel[statusFor(state,b)]+(b.mc==='needs_teacher'?' · уточняем значения':''))}</small></button>`).join('')}${rows.length>80&&!view.all?button('Показать все',"view.all=1;viewSave();render()") :''}${!rows.length?empty('Ничего не найдено.'):''}`;}
 function search(q){view.q=String(q).slice(0,120);view.all=0;viewSave();bankUpdate(ctx());}
 function detail(id){const b=data.bank.find(b=>b.id===id),c=ctx();if(!b||!c)return;const examples=data.clusters.filter(cl=>b.cl.includes(cl.id)).flatMap(cl=>cl.examples||[]),unique=[...new Map(examples.map(e=>[e.en,e])).values()].slice(0,8);sheet(`<h2>${h(pattern(b))}</h2><p>${h(translation(b))}</p><p class="hint">${h(labels[typeOf(b)]||typeOf(b))}${b.lvl?' · '+h(b.lvl):''}</p>${b.lvl_src?`<p class="hint">Уровень по ${h(b.lvl_src.list||'Oxford')}, для слова в целом.</p>`:''}${b.audit_note?`<p class="hint">${h(b.audit_note)}</p>`:''}${b.coverage_counts?`<p class="hint">Упражнения: ${b.coverage_counts.texts} текстов · ${b.coverage_counts.drill} коротких заданий</p>`:''}${b.ex?`<p class="lc-sentence">${h(b.ex)}</p>`:''}${!c.readOnly?button('Добавить в словарь',`LC.addUnit('${id}')`,'pri'):''}${unique.length?`<h3>Слова в контексте</h3>${unique.map(e=>`<p><b>${h(e.word)}</b>: ${h(e.en)}<small class="lc-note">${h(e.why_ru)}</small></p>`).join('')}`:''}`);}
 function addRows(rows){const c=ctx();if(!c||c.readOnly||!rows.length)return;let set=S.sets.find(s=>s.name==='Multiple choice (ЕГЭ)'&&setLangOf(s)==='en');if(!set){set={id:uid(),name:'Multiple choice (ЕГЭ)',lang:'en',words:[],upd:nowS(),synced:false};S.sets.push(set);}let n=0;for(const b of rows){if(findDup('en',pattern(b),translation(b)))continue;const w=newWord(pattern(b),translation(b),b.ex||'');set.words.unshift(w);n++;}set.upd=nowS();set.synced=false;save();toast('Добавлено: '+n);return set;}
 function addList(){return addRows(bankRows());}
 function addUnit(id){addRows(data.bank.filter(b=>b.id===id));}
 function study(mode){const c=ctx();if(!c||c.readOnly||!['cards','learn','test','match'].includes(mode))return;const rows=bankRows();if(!rows.length)return;addRows(rows);PRACTICE={words:rows.map(b=>findDup('en',pattern(b),translation(b))?.w).filter(Boolean)};setScope('prac');modeStart(mode,false);studyBusy=true;}
 function trapDraw(app,c){
  const state=st(c),rows=data.bank.filter(b=>inTrap(state,b.id)).map(b=>({b,u:state.u[b.id],r:state.r[b.id]})).sort((a,b)=>Number(trapDue(state,b.b.id))-Number(trapDue(state,a.b.id))||(b.u?.last_wrong||b.r?.last_error||0)-(a.u?.last_wrong||a.r?.last_error||0));
  app.innerHTML=header('Мои ловушки')+`<div class="lc-wrap">${c.readOnly?`<p class="lc-context">${h(c.name)}</p>`:''}<p class="hint">Связки после ошибки остаются здесь до закрепления: два разных упражнения в разные дни и верный последний ответ. Интервал повторения после верного ответа — 1, 3, 7, 14, 30 или 60 дней.</p>${rows.length?button(c.readOnly?'Посмотреть тренировку':'Повторить — до 10 вопросов','LC.startDrill(true)','pri'):empty('Здесь появятся связки, в которых вы ошиблись.')} ${rows.map(({b,u,r})=>`<div class="lc-trap"><b>${h(pattern(b))}</b><p>${h(translation(b))}</p><small>${trapDue(state,b.id)?'Пора повторить':'Повторение позже'} · ошибок: ${u?.wrong||r?.errors||0}<br>Последняя ошибка: ${h(when(u?.last_wrong||r?.last_error))}${u?.last_correct||r?.last_correct?'<br>Последний верный ответ: '+h(when(u?.last_correct||r?.last_correct)):''}</small>${button('Разобрать',`LC.detail('${b.id}')`)}${!c.readOnly?button('Повторить в контексте',`LC.repeat('${b.id}')`):''}</div>`).join('')}</div>`;
 }
 function repeat(id){const c=ctx();if(!c||c.readOnly)return;const rows=data.drills.filter(d=>d.bank.includes(id));if(rows.length){drill={c,rows:shuffle(rows),i:0,got:null,correct:0,id:stamp(),traps:true,history:[]};return nav('lcdrill');}const t=data.texts.find(t=>t.gaps.some(g=>g.bank.includes(id)));if(t)openText(t.id);else detail(id);}
 function progressDraw(app,c){
  const state=st(c),units=data.bank.filter(b=>b.st==='attested');
  function table(key,title){const groups={};for(const b of units){const k=key(b),n=groups[k]||(groups[k]={available:0,started:0,mastered:0});n[statusFor(state,b)]++;}return `<h3>${title}</h3>`+Object.entries(groups).map(([label,n])=>`<div class="lc-statrow"><b>${h(label)}</b><span>закреплено ${n.mastered} · начато ${n.started} · ещё не начато ${n.available}</span><progress max="${n.available+n.started+n.mastered}" value="${n.mastered}"></progress></div>`).join('');}
  app.innerHTML=header('Прогресс связок')+`<div class="lc-wrap">${c.readOnly?`<p class="lc-context">${h(c.name)} · прогресс ученика</p>`:''}${overview(state)}${table(b=>labels[typeOf(b)]||typeOf(b),'По типам')}${table(b=>b.n>=5?'n ≥ 5':b.n>=2?'n = 2–4':'n = 1','По частоте в корпусе')}<p class="hint">Дни считаются по UTC одинаково на всех устройствах. Старые результаты текстов и ловушки сохранены; история верных ответов в старом drill ранее не записывалась.</p>${button('Тексты и разборы',"LC.nav('lctexts')")}</div>`;
 }
 for(const [name,draw] of Object.entries({lc:hub,lctexts:textList,lctask:taskDraw,lcreview:reviewDraw,lcquick:quickDraw,lcdrill:drillDraw,lcbank:bankDraw,lctraps:trapDraw,lcprogress:progressDraw}))VIEWS[name]=app=>gate(app,draw);
 return {nav,retry,load,openText,choose,focus,submit,review,nextText,startDrill,drillAnswer,drillNext,search,detail,addList,addUnit,study,repeat,context:ctx};
})();
