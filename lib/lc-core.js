/* Account-independent LC progress, with deterministic event merges. */
(function(root){
 'use strict';
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x),num=x=>Number.isFinite(+x)&&+x>=0?Math.floor(+x):0,str=(x,n=120)=>String(x||'').slice(0,n);
 const safe=k=>/^[a-zA-Z0-9_-]{1,100}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k);
 function copy(x){if(Array.isArray(x))return x.map(copy);if(obj(x)){const a={};Object.keys(x).sort().forEach(k=>{if(!['__proto__','constructor','prototype'].includes(k))a[k]=copy(x[k]);});return a;}return x;}
 function extensions(a,b){if(!obj(a)||!obj(b)){const rank=x=>obj(x)?2:Array.isArray(x)?1:0,ar=rank(a),br=rank(b);return copy(ar!==br?(ar>br?a:b):JSON.stringify(a)>=JSON.stringify(b)?a:b);}const out=copy(a);Object.keys(b).sort().forEach(k=>{if(!['__proto__','constructor','prototype'].includes(k))out[k]=k in out?extensions(out[k],b[k]):copy(b[k]);});return out;}
 const cmp=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]>b[i]?1:-1;return 0;};
 const newer=(a,b)=>cmp([a.ts,a.id,JSON.stringify(a)],[b.ts,b.id,JSON.stringify(b)])>=0?a:b;
 const minPositive=(a,b)=>!a?b:!b?a:Math.min(a,b);
 function attempt(x){if(!obj(x)||!num(x.ts)||!Array.isArray(x.a)||x.a.length!==7||x.a.some(v=>!Number.isInteger(v)||v<0||v>3))return null;return {...copy(x),ts:num(x.ts),id:str(x.id),a:x.a.slice(),mask:num(x.mask)&127,mode:x.mode==='exam'?'exam':'practice',ver:str(x.ver,64)};}
 function trap(x){if(!obj(x)||!num(x.last_error))return null;return {...copy(x),last_error:num(x.last_error),last_correct:num(x.last_correct),level:Math.min(6,num(x.level)),errors:num(x.errors),ts:Math.max(num(x.ts),num(x.last_error),num(x.last_correct)),id:str(x.id)};}
 function topEvents(rows,limit,by){const out=new Map();(rows||[]).forEach(x=>{if(!obj(x)||!str(x.id)||!num(x.ts))return;const y={ts:num(x.ts),id:str(x.id)};if(by==='q'){if(!str(x.q))return;y.q=str(x.q);}const k=by==='q'?y.q:y.id,old=out.get(k);if(!old||cmp([y.ts,y.id],[old.ts,old.id])>0)out.set(k,y);});return [...out.values()].sort((a,b)=>cmp([b.ts,b.id],[a.ts,a.id])).slice(0,limit);}
 function unit(x){if(!obj(x)||!num(x.ts))return null;const extra=copy(x);delete extra.seen;return {...extra,first:num(x.first)||num(x.ts),ts:num(x.ts),id:str(x.id),last_ok:!!x.last_ok,last_correct:num(x.last_correct),first_correct:num(x.first_correct)||num(x.last_correct),last_wrong:num(x.last_wrong),wrong:num(x.wrong),box:Math.min(4,num(x.box)),ok_ctx:topEvents(Array.isArray(x.ok_ctx)?x.ok_ctx:[],3,'q')};}
 function mergeUnit(x,y){x=unit(x);y=unit(y);if(!x||!y)return x||y;const win=cmp([x.ts,x.id,Number(x.last_ok),x.box],[y.ts,y.id,Number(y.last_ok),y.box])>=0?x:y;return {...extensions(x,y),first:minPositive(x.first,y.first),ts:win.ts,id:win.id,last_ok:win.last_ok,last_correct:Math.max(x.last_correct,y.last_correct),first_correct:minPositive(x.first_correct,y.first_correct),last_wrong:Math.max(x.last_wrong,y.last_wrong),wrong:Math.max(x.wrong,y.wrong),box:win.box,ok_ctx:topEvents(x.ok_ctx.concat(y.ok_ctx),3,'q')};}
 function clean(x){x=obj(x)?x:{};const out={...copy(x),v:Math.max(2,num(x.v)),t:{},r:{},u:{}};for(const [key,fn]of [['t',attempt],['r',trap],['u',unit]])if(obj(x[key]))Object.keys(x[key]).sort().forEach(k=>{if(safe(k)){const r=fn(x[key][k]);if(r)out[key][k]=r;}});return out;}
 function merge(a,b){a=clean(a);b=clean(b);const out={...extensions(a,b),v:Math.max(a.v,b.v),t:{},r:{},u:{}};
  for(const k of [...new Set([...Object.keys(a.t),...Object.keys(b.t)])].sort())out.t[k]=a.t[k]&&b.t[k]?copy(newer(a.t[k],b.t[k])):copy(a.t[k]||b.t[k]);
  for(const k of [...new Set([...Object.keys(a.r),...Object.keys(b.r)])].sort()){const x=a.r[k],y=b.r[k];out.r[k]=!x||!y?copy(x||y):{...extensions(x,y),...newer(x,y),last_error:Math.max(x.last_error,y.last_error),last_correct:Math.max(x.last_correct,y.last_correct),errors:Math.max(x.errors,y.errors)};}
  for(const k of [...new Set([...Object.keys(a.u),...Object.keys(b.u)])].sort())out.u[k]=mergeUnit(a.u[k],b.u[k]);return out;
 }
 function event(previous,correct,ts,id){const p=trap(previous);if(correct&&!p)return null;if(p&&p.id===id)return p;const e={last_error:p?p.last_error:0,last_correct:p?p.last_correct:0,level:correct?Math.min(6,(p?p.level:0)+1):0,errors:(p?p.errors:0)+(correct?0:1),ts:num(ts),id:str(id)};if(correct)e.last_correct=e.ts;else e.last_error=e.ts;return p?merge({r:{x:p}},{r:{x:e}}).r.x:trap(e);}
 function unitEvent(previous,correct,ts,id,q){const p=unit(previous);ts=num(ts);id=str(id);q=str(q);if(!ts||!id||!q)return p;
  const duplicate=p&&p.id===id;
  if(duplicate){if(correct&&p.last_ok)return mergeUnit(p,{...p,first_correct:ts,last_correct:ts,ok_ctx:[{q,ts,id}]});return p;}
  const e={first:ts,ts,id,last_ok:!!correct,last_correct:correct?ts:0,first_correct:correct?ts:0,last_wrong:correct?0:ts,wrong:(p?p.wrong:0)+(!correct&&(!p||ts>p.ts||ts===p.ts&&id>p.id)?1:0),box:correct?Math.min(4,(p?p.box:0)+1):0,ok_ctx:correct?[{q,ts,id}]:[]};return mergeUnit(p,e);
 }
 function migrate(value,texts=[]){const s=clean(value);
  for(const [key,r]of Object.entries(s.r)){const p=s.u[key];if(!p||cmp([r.ts,r.id],[p.ts,p.id])>0)s.u[key]=mergeUnit(p,{first:minPositive(r.last_error,r.last_correct)||r.ts,ts:r.ts,id:r.id||'legacy-r-'+key,last_ok:r.last_correct>r.last_error||(r.last_correct===r.last_error&&r.level>0),last_correct:r.last_correct,first_correct:r.last_correct,last_wrong:r.last_error,wrong:r.errors,box:Math.min(4,r.level),ok_ctx:[]});}
  for(const t of texts){const rec=s.t[t.id];if(!rec)continue;for(let i=0;i<t.gaps.length;i++){const g=t.gaps[i];for(const key of g.bank||[])s.u[key]=unitEvent(s.u[key],rec.a[i]===g.a,rec.ts,(rec.id||'legacy-t-'+t.id+'-'+rec.ts)+'-'+g.n,'t'+t.id+':'+g.n);}}
  return s;
 }
 function status(x){x=unit(x);if(!x)return 'available';return x.last_ok&&x.ok_ctx.length>=2&&Math.floor(x.first_correct/864e5)<Math.floor(x.last_correct/864e5)?'mastered':'started';}
 const intervals=[0,1,3,7,14,30,60];
 function due(x,now){x=trap(x);return !!x&&(x.last_error>=x.last_correct||num(now)>=x.last_correct+intervals[x.level]*86400000);}
 const mask=(answers,gaps)=>answers.reduce((m,a,i)=>m|(a===gaps[i].a?1<<i:0),0);
 function score(mask){let n=0;for(let i=0;i<7;i++)n+=(mask>>i)&1;return n;}
  function sha256(text) {
    const bytes=new TextEncoder().encode(text),buffer=new Uint8Array(Math.ceil((bytes.length+9)/64)*64);buffer.set(bytes);buffer[bytes.length]=128;
    const v=new DataView(buffer.buffer);v.setUint32(buffer.length-8,Math.floor(bytes.length/536870912));v.setUint32(buffer.length-4,(bytes.length*8)>>>0);
    const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],rotr=(x,n)=>(x>>>n)|(x<<(32-n)),w=new Int32Array(64);
    for(let offset=0;offset<buffer.length;offset+=64){
      for(let i=0;i<16;i++)w[i]=v.getInt32(offset+i*4);
      for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=(w[i-16]+(rotr(x,7)^rotr(x,18)^(x>>>3))+w[i-7]+(rotr(y,17)^rotr(y,19)^(y>>>10)))|0;}
      let [a,b,c,d,e,f,g,h]=H;
      for(let i=0;i<64;i++){const t1=(h+(rotr(e,6)^rotr(e,11)^rotr(e,25))+((e&f)^(~e&g))+K[i]+w[i])|0,t2=((rotr(a,2)^rotr(a,13)^rotr(a,22))+((a&b)^(a&c)^(b&c)))|0;h=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0;}
      [a,b,c,d,e,f,g,h].forEach((x,i)=>H[i]=(H[i]+x)|0);
    }
    return H.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
  }

 root.LCCore=Object.freeze({clean,merge,event,due,mask,score,sha256,unit,mergeUnit,unitEvent,migrate,status});
 if(typeof module==='object'&&module.exports)module.exports=root.LCCore;
})(typeof window==='object'?window:globalThis);
