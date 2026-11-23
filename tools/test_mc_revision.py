import unittest
from mc_roots import common_root
from validate_mc_batch import validate_distinct_sets
class RevisionChecks(unittest.TestCase):
 def test_word_family_banned(self):
  groups=[['pleased','pleasure','please','pleasant'],['doubt','doubtful','doubtless','doubtfully'],['kept','keeping','keep','keeper'],['suggested','suggestion','suggesting','suggestive'],['willing','willingness','willingly','will'],['disappointed','disappointing','disappointment','disappointingly'],['encouraged','encouragement','encouraging','encouragingly'],['perfected','perfecting','perfection','perfectly'],['regretted','regret','regrettable','regretfully'],['realistic','reality','real','really'],['sense','sensation','sensibility','sensitivity'],['enthusiast','enthusiasm','enthusiastically','enthusiastic'],['time','timer','timing','timetable'],['tired','tiring','tiresome','tireless'],['like','likely','unlike','alike']]
  for words in groups:self.assertIsNotNone(common_root(words),words)
 def test_not_a_prefix_test(self):
  for words in [['admit','adapt','adopt','adjust'],['discover','discuss','disclose','discard'],['strive','strain','strike','struggle'],['look for','look after','look at','look through']]:self.assertIsNone(common_root(words))
 def test_set_order_and_inflection_do_not_make_new_set(self):
  def q(words):return dict(pattern='manage to do sth',bank=['u1'],option_lemmas=words,opts=words)
  with self.assertRaisesRegex(AssertionError,'Repeated'):validate_distinct_sets([], [q(['make','tell','say','keep']),q(['kept','said','made','told'])])
 def test_different_pattern_can_share_quartet(self):
  a=dict(pattern='say',bank=['u1'],opts=['say','tell','speak','talk']);b=a|dict(pattern='tell sb sth',bank=['u2']);self.assertEqual(validate_distinct_sets([], [a,b]),2)
if __name__=='__main__':unittest.main()
