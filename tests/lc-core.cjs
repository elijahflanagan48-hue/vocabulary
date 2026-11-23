const test=require('node:test'),assert=require('node:assert/strict'),C=require('../lib/lc-core.js');
const a=(ts,id,mask=1)=>({ts,id,a:[0,1,2,3,0,1,2],mask,mode:'exam',ver:'v1'});
test('whole attempt wins by actual time: masks and choices never OR',()=>{
 const x=a(10,'a',127),y={...a(11,'b',0),a:[3,3,3,3,3,3,3]};assert.deepEqual(C.merge({t:{42:x}},{t:{42:y}}).t[42],y);
});
test('same timestamp deterministic, commutative, idempotent and IDs survive reordering',()=>{
 const x={t:{42:a(10,'a'),7:a(9,'c')}},y={t:{42:a(10,'b',2)}};const z=C.merge(x,y);assert.deepEqual(z,C.merge(y,x));assert.deepEqual(z,C.merge(z,z));assert.equal(z.t[42].id,'b');assert.equal(z.t[7].id,'c');
});
test('trap latest event chooses level; error counts use maximum, individual dates kept',()=>{
 const x={last_error:100,last_correct:90,level:0,errors:5,ts:100,id:'a'},y={last_error:80,last_correct:110,level:3,errors:2,ts:110,id:'b'};
 const z=C.merge({r:{u:x}},{r:{u:y}});assert.equal(z.r.u.level,3);assert.equal(z.r.u.last_error,100);assert.equal(z.r.u.last_correct,110);assert.equal(z.r.u.errors,5);assert.deepEqual(z,C.merge({r:{u:y}},{r:{u:x}}));
});
test('events do not create traps for never-missed words; duplicate submit does not count twice',()=>{
 assert.equal(C.event(null,true,100,'1'),null);const x=C.event(null,false,100,'1');assert.deepEqual(C.event(x,false,100,'1'),x);const y=C.event(x,true,110,'2');assert.equal(y.errors,1);assert.equal(y.level,1);assert.equal(C.due(y,111),false);assert.equal(C.due(y,110+86400000),true);
});
test('invalid blobs and prototype keys are rejected; input never mutated',()=>{
 const x=JSON.parse('{"t":{"__proto__":{"ts":99},"bad":{"ts":1,"a":[8]}},"r":[]}');assert.deepEqual(C.clean(x),{v:2,t:{},r:{},u:{}});const good={t:{id:a(10,'x')}};const before=JSON.stringify(good);C.merge(good,{});assert.equal(JSON.stringify(good),before);assert.equal({}.ts,undefined);
});
test('merges are associative across competing events and attempts',()=>{
 const xs=[{t:{x:a(10,'x')},r:{x:C.event(null,false,10,'a')}},{t:{x:a(20,'y',2)},r:{x:{last_error:10,last_correct:20,level:2,errors:1,ts:20,id:'b'}}},{t:{x:a(20,'z',4)},r:{x:{last_error:25,last_correct:0,level:0,errors:2,ts:25,id:'c'}}}];assert.deepEqual(C.merge(C.merge(xs[0],xs[1]),xs[2]),C.merge(xs[0],C.merge(xs[1],xs[2])));
});

test('pack hash equals SHA-256 for UTF-8 payloads, also without secure browser context',()=>{const crypto=require('node:crypto');for(const text of ['', 'abc','Проверка текста 🎓', '1234567890'.repeat(1000)])assert.equal(C.sha256(text),crypto.createHash('sha256').update(text).digest('hex'));});
const DAY=86400000,at=Date.UTC(2026,10,20,12);
test('first correct answer is saved, and one repeated question never proves mastery',()=>{let u=C.unitEvent(null,true,at,'e1','q1');assert.equal(C.status(u),'started');u=C.unitEvent(u,true,at+DAY,'e2','q1');assert.equal(C.status(u),'started');assert.equal(u.ok_ctx.length,1);});
test('two contexts on different days prove mastery; later error revokes it',()=>{let u=C.unitEvent(null,true,at,'e1','q1');u=C.unitEvent(u,true,at+DAY,'e2','q2');assert.equal(C.status(u),'mastered');u=C.unitEvent(u,false,at+DAY+1,'e3','q3');assert.equal(C.status(u),'started');assert.equal(u.wrong,1);});
test('two different contexts in a single day do not prove mastery',()=>{let u=C.unitEvent(null,true,at,'e1','q1');u=C.unitEvent(u,true,at+1000,'e2','q2');assert.equal(C.status(u),'started');});
test('successful practice does not erase proof when recent contexts rotate',()=>{let u=C.unitEvent(null,true,at,'e1','q1');for(let n=2;n<=12;n++)u=C.unitEvent(u,true,at+DAY+n,'e'+n,'q'+n);assert.equal(u.ok_ctx.length,3);assert.equal(C.status(u),'mastered');});
test('simultaneous correct and wrong events merge deterministically in either order',()=>{const a=C.unitEvent(null,true,at,'a','q1'),b=C.unitEvent(null,false,at,'b','q2');assert.deepEqual(C.mergeUnit(a,b),C.mergeUnit(b,a));assert.equal(C.mergeUnit(a,b).last_ok,false);assert.equal(C.mergeUnit(a,b).last_correct,at);assert.equal(C.mergeUnit(a,b).last_wrong,at);});
test('one event from two devices is deduplicated; distinct exercise/day evidence merges',()=>{const a=C.unitEvent(null,false,at,'same','q1'),merged=C.mergeUnit(a,a);assert.equal(merged.wrong,1);assert.equal(C.unitEvent(merged,false,at,'same','q1').wrong,1);assert.equal(C.status(C.mergeUnit(C.unitEvent(null,true,at,'a','q1'),C.unitEvent(null,true,at+DAY,'b','q2'))),'mastered');});
test('unit merge is associative/idempotent and does not mutate inputs',()=>{const a=C.unitEvent(null,true,at,'e1','q1'),b=C.unitEvent(null,false,at,'e2','q2'),c=C.unitEvent(null,true,at+DAY,'e3','q3'),before=JSON.stringify(a);assert.deepEqual(C.mergeUnit(C.mergeUnit(a,b),c),C.mergeUnit(a,C.mergeUnit(b,c)));assert.deepEqual(C.mergeUnit(a,a),a);assert.equal(JSON.stringify(a),before);});
test('old latest text attempts seed known contexts without inventing drill history',()=>{const old={t:{1:{...a(at,'old',127),a:[0,0,0,0,0,0,0]}}},text={id:1,gaps:Array.from({length:7},(_,i)=>({n:30+i,a:0,bank:['u'+i]}))};const m=C.migrate(old,[text]);assert.equal(m.u.u0.last_ok,true);assert.equal(m.u.u0.ok_ctx[0].q,'t1:30');assert.equal(C.status(m.u.u0),'started');assert.deepEqual(C.migrate(m,[text]),m);});
test('legacy traps remain intact and unknown fields survive current serializers',()=>{const old={future:{tag:'v3'},r:{unit:{last_error:at,last_correct:0,level:0,errors:4,ts:at,id:'legacy'}},t:{}};const x=C.migrate(old);assert.deepEqual(x.r.unit,C.clean(old).r.unit);assert.equal(x.u.unit.wrong,4);assert.equal(x.u.unit.ok_ctx.length,0);assert.deepEqual(C.merge(x,{}).future,old.future);});
test('old errors replayed after recent events cannot grow on every render',()=>{let u=C.unitEvent(null,false,at,'old','q1');for(let i=0;i<12;i++)u=C.unitEvent(u,true,at+i+1,'n'+i,'x'+i);const before=u.wrong;for(let i=0;i<10;i++)u=C.unitEvent(u,false,at,'old','q1');assert.equal(u.wrong,before);});

test('unknown JSON fields merge deterministically, including false, zero and changed shapes',()=>{const xs=[{future:{flag:false,n:0,shape:{a:1}}},{future:{flag:0,n:null,shape:[1,2]}},{future:{flag:true,n:2,shape:{b:2}}}];for(const x of xs)for(const y of xs)assert.deepEqual(C.merge(x,y),C.merge(y,x));assert.deepEqual(C.merge(C.merge(xs[0],xs[1]),xs[2]),C.merge(xs[0],C.merge(xs[1],xs[2])));assert.deepEqual(C.merge(C.merge(xs[0],xs[1]),xs[2]).future.shape,{a:1,b:2});});

test('legacy redundant event lists are compacted while extension fields and results remain',()=>{let u=C.unitEvent(null,false,at,'a','q1');u=C.unitEvent(u,true,at+864e5,'b','q2');const old={...u,seen:[{ts:at,id:'a'},{ts:at+864e5,id:'b'}],future:{keep:true}};const z=C.unit(old);assert.equal(z.seen,undefined);assert.equal(z.last_correct,u.last_correct);assert.deepEqual(z.future,{keep:true});assert.deepEqual(C.unitEvent(z,false,at,'a','q1'),z);assert.deepEqual(C.unitEvent(z,true,at+864e5,'b','q2'),z);});
