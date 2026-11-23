"""Regression checks for metadata that determines claimed coverage."""
import json,pathlib,copy,unittest,tempfile
from validate_mc import validate
from build_lc import export
P=pathlib.Path(__file__).resolve().parents[1]/'lc'
def data():return [json.loads((P/n).read_text())for n in ['ege-1.json','drill.json','bank.json','clusters.json']]
class Metadata(unittest.TestCase):
 def test_stale_count_rejected(self):
  ts,ds,bs,cs=data();bs[0]['coverage_counts']['texts']+=1
  with self.assertRaisesRegex(AssertionError,'Stale content coverage'):validate(ts,ds,bs,cs)
 def test_wrong_full_status_rejected(self):
  ts,ds,bs,cs=data();next(b for b in bs if b['cov']=='none')['cov']='full'
  with self.assertRaisesRegex(AssertionError,'Invalid coverage status'):validate(ts,ds,bs,cs)
 def test_export_strips_research_and_recomputes_counts(self):
  ts,ds,bs,cs=data();bs[0].update(attestations=[{'context':'PRIVATE RESEARCH CONTEXT'}],coverage_counts={'texts':999,'drill':999},ex='PRIVATE RESEARCH CONTEXT')
  with tempfile.TemporaryDirectory()as tmp:
   export(ts,ds,bs,cs,tmp);out=json.loads((pathlib.Path(tmp)/'bank.json').read_text());raw=(pathlib.Path(tmp)/'bank.json').read_text()
   self.assertNotIn('PRIVATE RESEARCH CONTEXT',raw);self.assertNotIn('attestations',raw);self.assertIsInstance(out[0]['ex'],str);self.assertNotEqual(out[0]['coverage_counts']['texts'],999)
 def test_published_drill_cannot_change_under_old_id(self):
  ts,ds,bs,cs=data()
  with tempfile.TemporaryDirectory()as tmp:
   export(ts,ds,bs,cs,tmp);ds[0]['body']='A changed question: {{gap}}.'
   with self.assertRaisesRegex(AssertionError,'Published drill/questions are immutable'):export(ts,ds,bs,cs,tmp)
if __name__=='__main__':unittest.main()
