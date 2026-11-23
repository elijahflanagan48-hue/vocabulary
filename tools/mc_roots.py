"""English lexical-family guards for MC, not a claim of complete etymological analysis."""
import re
FAMILIES={
'enthusiasm':'enthusiastic enthusiasm enthusiastically enthusiast unenthusiastic',
'please':'please pleased pleasing pleasantly pleasant pleasure pleasurable pleasures',
'doubt':'doubt doubted doubting doubtful doubtfully doubtless doubtlessly doubts',
'keep':'keep kept keeping keeps keeper keepers',
'suggest':'suggest suggested suggesting suggests suggestion suggestions suggestive suggestively',
'will':'will willing willingly willingness unwilling unwillingly unwillingness willed',
'disappoint':'disappoint disappointed disappointing disappointingly disappointment disappointments disappoints',
'encourage':'encourage encouraged encouraging encouragingly encouragement encourages',
'perfect':'perfect perfects perfected perfecting perfectly perfection perfectionist perfectionism',
'regret':'regret regretted regretting regretful regretfully regrettable regrettably regrets',
'real':'real really reality realities realistic realistically unreal unrealistic realize realised realized realization',
'sense':'sense senses sensed sensing sensation sensations sensational sensitivity sensitive sensitively sensibility sensible sensibly senseless',
'feed':'feed feeds feeding fed food foods feeder feeders',
'sure':'sure surely ensure ensures ensuring ensured insure insured insuring insurance assurance assure assured',
'ready':'ready already readiness readily',
'thrill':'thrill thrilled thrilling thrillingly thriller thrillers thrills',
'time':'time timing timed times timer timers timetable timetables timely timeless',
'day':'day days daily daytime daylong daylit day-old',
'like':'like likely unlike alike likelihood likeness likable likeable',
 'tire':'tire tired tiring tiresome tireless tirelessly tiredness',
'near':'near nearly nearer nearest nearby nearness',
'be':'be is are am was were been being',
'do':'do does did done doing',
'go':'go goes went gone going',
'come':'come comes came coming',
'give':'give gives gave given giving',
'make':'make makes made making',
'see':'see sees saw seen seeing',
'write':'write writes wrote written writing',
'choose':'choose chooses chose chosen choosing choice',
'grow':'grow grew grown growing grows growth',
'rise':'rise rises rose risen rising',
'pay':'pay pays paid paying payment payments',
'spend':'spend spends spent spending',
'say':'say says said saying',
'speak':'speak speaks spoke spoken speaking',
'tell':'tell tells told telling',
'know':'know knows knew known knowing knowledge knowledgeable',
'find':'find finds found finding',
'think':'think thinks thought thinking',
'bring':'bring brings brought bringing',
'feel':'feel feels felt feeling',
'leave':'leave leaves left leaving',
'lose':'lose loses lost losing loss',
}
MAP={}
for root,words in FAMILIES.items():
 for w in words.split():MAP[w]=root
MAP['all ready']='ready'
SUFFIXES=('ization','isation','ational','iveness','fulness','ousness','ability','ibility','ically','ation','ative','istic','ality','ness','ment','ingly','edly','fully','less','ful','ally','able','ible','ive','ity','ion','ing','ed','ly','er','est','s')
def lexical_root(word):
 word=re.sub(r'\s+',' ',word.casefold().strip()).replace('’',"'")
 if word in MAP:return MAP[word]
 if ' 'in word or '-'in word:return word
 if len(word)<=3:return word
 for suffix in SUFFIXES:
  if word.endswith(suffix)and len(word)-len(suffix)>=3:
   base=word[:-len(suffix)]
   if base.endswith(('tt','pp','gg','dd','rr','nn','mm')):base=base[:-1]
   return MAP.get(base,base.rstrip('e')if len(base)>4 else base)
 return word.rstrip('e')if len(word)>4 else word

def common_root(options):
 roots={lexical_root(w)for w in options}
 return next(iter(roots))if len(roots)==1 else None
