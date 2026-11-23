"""A pattern must get a different quartet each time, across both EGE and drill."""
import re
from mc_roots import lexical_root
def validate_distinct_sets(texts,drills):
 seen=set()
 for g in [g for t in texts for g in t['gaps']]+drills:
  pattern=re.sub(r'\s+',' ',g['pattern'].casefold().strip())
  signature=tuple(sorted(lexical_root(w)for w in g.get('option_lemmas',g['opts'])))
  key=(pattern,signature)
  assert key not in seen,'Repeated option set for study pattern: '+g['pattern']
  seen.add(key)
 return len(seen)
