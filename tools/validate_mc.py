"""Structural release guard; independent language reviews remain a separate required step."""
import json,pathlib,re,hashlib,collections
from mc_roots import common_root
from validate_mc_batch import validate_distinct_sets
FORBIDDEN={'attestations','src','source','items','context','doc_id','facts_refs','raw','source_label','source_links','explanation_sentence','headword_level'}
def public_only(value):
 if isinstance(value,dict):
  assert not FORBIDDEN.intersection(value),'Research metadata in public export'
  for item in value.values():public_only(item)
 elif isinstance(value,list):
  for item in value:public_only(item)
 elif isinstance(value,str):assert not re.search(r'/Users/|/tmp/|file://|\.pdf\b|research/mc',value,re.I),'Private path/source in public export'
def validate(texts,drill,bank,clusters):
 ids=[t['id']for t in texts];assert len(ids)==len(set(ids))and all(isinstance(i,int)and i>0 for i in ids),'Permanent unique IDs required'
 bi={x['id']:x for x in bank};ci={x['id']for x in clusters};assert len(bi)==len(bank)and len(ci)==len(clusters)
 assert len({x['id']for x in drill})==len(drill),'Duplicate drill ID'
 for t in texts:
  assert len(t['gaps'])==7 and [g['n']for g in t['gaps']]==list(range(30,37))
  assert sorted(map(int,re.findall(r'\{\{(\d+)\}\}',t['body'])))==list(range(30,37))
  assert 200<=len(re.findall(r"\b[A-Za-z]+(?:['’-][A-Za-z]+)*\b",t['intro']+' '+t['body']))<=280
 for d in drill:assert d['body'].count('{{gap}}')==1
 for g in [g for t in texts for g in t['gaps']]+drill:
  assert len(g['opts'])==len(set(x.casefold()for x in g['opts']))==4
  assert type(g['a'])is int and 0<=g['a']<4
  assert common_root(g['opts'])is None,'MC options must not all belong to one word family'
  assert g['cl']in ci and g['bank']and all(k in bi for k in g['bank'])
  assert any(g['cl']in bi[k]['cl']for k in g['bank'])
  assert any(g['pattern']==bi[k]['pattern']for k in g['bank'])
  assert g['expl']and len(g['why_opts'])==4 and all(g['why_opts'])
 if any('coverage_counts'in b for b in bank):
  tc=collections.Counter(k for t in texts for k in {bid for g in t['gaps']for bid in g['bank']})
  dc=collections.Counter(k for d in drill for k in set(d['bank']))
  for b in bank:
   t,d=tc[b['id']],dc[b['id']];assert b['coverage_counts']=={'texts':t,'drill':d},'Stale content coverage'
   n=b['n'];full=(t>=3 and d>=3)if n>=5 else (t>=2 and d>=2)if n>=2 else d>=1 and t+d>=2
   expected='none'if not t+d else 'full'if full and b['mc']=='ok'else 'partial'
   assert b['cov']==expected and b['mc']in {'ok','drill_only','cards_only','needs_teacher'},'Invalid coverage status'
   assert b['canonical_id']in bi,'Missing canonical ID'
   assert isinstance(b['ex'],str),'bank.ex must remain the authored example string'
 validate_distinct_sets(texts,drill)
 return {'texts':len(texts),'gaps':7*len(texts),'drill':len(drill),'bank':len(bank)}
if __name__=='__main__':
 import argparse
 p=argparse.ArgumentParser();p.add_argument('folder',type=pathlib.Path);a=p.parse_args();rd=lambda n:json.loads((a.folder/n).read_text());m=rd('index.json')
 for name,meta in m['files'].items():assert hashlib.sha256((a.folder/name).read_bytes()).hexdigest()==meta['hash'];public_only(rd(name))
 print(validate(rd('ege-1.json'),rd('drill.json'),rd('bank.json'),rd('clusters.json')))
