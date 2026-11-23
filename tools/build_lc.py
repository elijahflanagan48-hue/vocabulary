"""Allowlist-only export. Research evidence never enters application JSON."""
import json,pathlib,re,hashlib,collections

def export(texts,drills,bank,clusters,out):
 out=pathlib.Path(out);out.mkdir(parents=True,exist_ok=True)
 previous_manifest=json.loads((out/'index.json').read_text())if (out/'index.json').exists()else {}
 keep=lambda row,keys:{k:row[k]for k in keys if k in row}
 gapkeys=('n','opts','a','bank','cl','type','pattern','expl','why_opts','option_lemmas')
 ts=[keep(t,('id','title','intro','body'))|{'gaps':[keep(g,gapkeys)for g in t['gaps']]}for t in texts]
 oldfile=out/'ege-1.json'
 if oldfile.exists():
  old=json.loads(oldfile.read_text())
  assert [t['id']for t in ts][:len(old)]==[t['id']for t in old],'Permanent text IDs may only be appended'
  identity=lambda t:{k:t[k]for k in ('id','title','intro','body')}|{'gaps':[{k:g[k]for k in ('n','opts','a','bank','pattern')}for g in t['gaps']]}
  assert all(identity(a)==identity(b)for a,b in zip(old,ts)),'Published text/questions are immutable: allocate a new permanent ID'

 ds=[keep(d,('id','body','opts','a','bank','cl','type','pattern','expl','why_opts','option_lemmas'))for d in drills]
 old_drill=out/'drill.json'
 if old_drill.exists():
  prior=json.loads(old_drill.read_text());current={d['id']:d for d in ds}
  identity_drill=lambda d:{k:d[k]for k in ('id','body','opts','a','bank','pattern')}
  assert all(d['id']in current and identity_drill(d)==identity_drill(current[d['id']])for d in prior),'Published drill/questions are immutable: allocate a new permanent ID'
 examples=collections.defaultdict(list);unit_examples={}
 for t in ts:
  for g in t['gaps']:
   sentence=next(s.strip()for s in re.split(r'(?<=[.!?])\s+',t['body'])if '{{'+str(g['n'])+'}}'in s).replace('{{'+str(g['n'])+'}}',g['opts'][g['a']])
   unit_examples.setdefault(g['bank'][0],sentence);examples[g['cl']].append(dict(word=g['opts'][g['a']],pattern=g['pattern'],en=sentence,why_ru=g['expl']))
 for d in ds:
  sentence=d['body'].replace('{{gap}}',d['opts'][d['a']]);unit_examples.setdefault(d['bank'][0],sentence);examples[d['cl']].append(dict(word=d['opts'][d['a']],pattern=d['pattern'],en=sentence,why_ru=d['expl']))
 bs=[keep(b,('id','pattern','ru','head','head_pos','type','core','lvl','st','n','cl','study_pattern','study_ru','study_type','audit_action','audit_note','canonical_id','context_pos','fits_text','situations','coverage_counts','qualified_counts','cov','mc'))|{'ex':unit_examples.get(b['id'],'')}for b in bank]
 text_counts=collections.Counter(k for t in ts for k in {bid for g in t['gaps']for bid in g['bank']})
 drill_counts=collections.Counter(k for d in ds for k in set(d['bank']))
 for b in bs:
  t,d=text_counts[b['id']],drill_counts[b['id']];n=b['n']
  b['coverage_counts']={'texts':t,'drill':d}
  full=(t>=3 and d>=3)if n>=5 else (t>=2 and d>=2)if n>=2 else d>=1 and t+d>=2
  b['mc']=b.get('mc','ok');b['cov']='none'if not t+d else 'full'if full and b['mc']=='ok'else 'partial'
  b['canonical_id']=b.get('canonical_id',b['id'])
 for source,public in zip(bank,bs):public['lvl_src']=keep(source['lvl_src'],('level','list','scope'))if isinstance(source.get('lvl_src'),dict)else None
 cs=[keep(c,('id','words','type'))|{'examples':examples[c['id']]}for c in clusters]
 lists=[]
 labels={'syn':'Близкие слова','coll':'Сочетаемость','prep':'Предлоги и управление','phr':'Фразовые глаголы','idiom':'Устойчивые выражения','lexgram':'Полезные конструкции','choice':'Смысловой выбор'}
 for typ,title in labels.items():lists.append(dict(id=typ,title=title,ids=[b['id']for b in bs if b.get('study_type',b['type'])==typ]))
 verbs=collections.defaultdict(list)
 for b in bs:
  if b.get('head_pos')=='v':verbs[b['head']].append(b['id'])
 for word,ids in sorted(verbs.items()):
  if len(ids)>=2:lists.append(dict(id='verb-'+word,title='Всё про '+word,ids=ids))
 manifest=dict(schema=1,counts=dict(texts=len(ts),gaps=sum(len(t['gaps'])for t in ts),drill=len(ds),bank=len(bs)),files={})
 for filename,data in [('ege-1.json',ts),('drill.json',ds),('bank.json',bs),('clusters.json',cs),('lists.json',lists)]:
  from validate_mc import public_only
  public_only(data)
  payload=(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n').encode();p=out/filename;p.write_bytes(payload);manifest['files'][filename]=dict(hash=hashlib.sha256(payload).hexdigest(),count=len(data))
 manifest['version']=hashlib.sha256(json.dumps(manifest['files'],sort_keys=True).encode()).hexdigest()[:16]
 if previous_manifest.get('version')and 'old'in locals()and old==ts:manifest['compatible_draft_versions']=sorted(set(previous_manifest.get('compatible_draft_versions',[])+[previous_manifest['version']]))
 (out/'index.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
 (out/'order_ege.json').write_text(json.dumps([t['id']for t in ts])+'\n')
 return manifest

if __name__=='__main__':
 import argparse
 p=argparse.ArgumentParser();p.add_argument('--texts',type=pathlib.Path,required=True);p.add_argument('--drill',type=pathlib.Path,required=True);p.add_argument('--bank',type=pathlib.Path,required=True);p.add_argument('--clusters',type=pathlib.Path,required=True);p.add_argument('--output',type=pathlib.Path,required=True);a=p.parse_args()
 rd=lambda p:json.loads(p.read_text())
 texts=rd(a.texts);drill=rd(a.drill);bank=rd(a.bank);clusters=rd(a.clusters)
 from validate_mc import validate
 validate(texts,drill,bank,clusters)
 old=a.output/'order_ege.json'
 if old.exists():
  previous=rd(old);assert [t['id']for t in texts][:len(previous)]==previous,'Permanent IDs may only be appended'
 print(export(texts,drill,bank,clusters,a.output))
