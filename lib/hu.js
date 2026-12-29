/* NOEON Words — Hungarian.
   Translation: Google has no Hungarian→Russian dictionary (one variant only), so the word goes three ways at once:
   Hungarian→Russian, Hungarian→English with its dictionary, and English Wiktionary (meanings in order, dictionary form, examples).
   Each English meaning is then put into Russian; a Russian variant that several routes agree on comes first.
   Word forms: Hungarian adds endings to the stem (ház → házban, házat; segít → segítettem), so examples and the gap exercise
   look for the stem with an inflectional ending, not for the exact word. */
'use strict';
const HU = (() => {
  const LET = 'a-záéíóöőúüű';
  const low = s => String(s || '').toLowerCase().trim();
  const harm = w => { w = low(w); if (/[aáoóuú]/.test(w)) return 'b'; const m = w.match(/[eéiíöőüű](?=[^aáeéiíoóöőuúüű]*$)/); return m && /[öőüű]/.test(m[0]) ? 'r' : 'f'; };
  const hasCyr = s => /[а-яё]/i.test(s || '');

  /* the person writes notes into the word: "végződni ( ik )", "… vége / végén" */
  function clean(txt) {
    return String(txt || '').replace(/\([^)]*\)?/g, ' ').replace(/[…]+|\.{2,}/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* the word itself as it is looked for in sentences and tables: the first of "tanár / tanárnő", without notes in brackets
     and without "valami / valaki" (félni valamitől → félni; … vége / végén → vége) */
  function head(txt) {
    const p = String(txt || '').split(/\s*[\/=]\s*/).map(clean).filter(Boolean)[0] || '';
    return p.split(' ').filter(x => !/^(valami|valaki|vki|vmi)/i.test(x)).join(' ').trim() || p;
  }

  /* irregular verbs: infinitive → dictionary form (3rd person singular) and stems that show up in sentences */
  const IRR = {
    lenni: ['van', 'van volt lesz legyen legyél vannak vagyun vagyok voln'], menni: ['megy', 'megy men ment mész mens mehet'],
    jönni: ['jön', 'jön jöv jött jöj jönn jöhet'], enni: ['eszik', 'esz evett ehet ett egyél'], inni: ['iszik', 'isz ivott ihat itt igyál'],
    venni: ['vesz', 'vesz vev ven vett vegy vehet'], tenni: ['tesz', 'tesz tev ten tett tegy tehet'], vinni: ['visz', 'visz viv vin vitt vigy vihet'],
    hinni: ['hisz', 'hisz hiv hin hitt higgy hihet'], aludni: ['alszik', 'alsz alud alv'], feküdni: ['fekszik', 'feksz feküd fekv'],
    fürödni: ['fürdik', 'fürd füröd'], haragudni: ['haragszik', 'haragsz haragud haragv'], nőni: ['nő', 'nő növ nőtt nőj'],
    lőni: ['lő', 'lő löv lőtt lőj'], öregedni: ['öregszik', 'öregsz öreged öregs'], melegedni: ['melegszik', 'melegsz meleged'],
    cselekedni: ['cselekszik', 'cseleksz cseleked'], dicsekedni: ['dicsekszik', 'dicseksz dicseked'], tetszeni: ['tetszik', 'tetsz'],
    látszani: ['látszik', 'látsz'], igyekezni: ['igyekszik', 'igyeksz igyekez'], emlékezni: ['emlékszik', 'emléksz emlékez'],
    vitatkozni: ['vitatkozik', 'vitatkoz'], dolgozni: ['dolgozik', 'dolgoz'], mosakodni: ['mosakodik', 'mosakod']
  };
  const PREF = ['vissza', 'össze', 'hozzá', 'keresztül', 'utána', 'végig', 'újra', 'szét', 'bele', 'oda', 'ide', 'meg', 'fel', 'föl', 'el', 'ki', 'be', 'le', 'át', 'rá'];
  const prefOf = w => IRR[w] ? '' : (PREF.find(p => w.startsWith(p) && (IRR[w.slice(p.length)] || w.length - p.length >= 5)) || '');

  /* the dictionary form of an infinitive, most likely first: segíteni → segít, tartani → tart, aggódni → aggódik */
  function verb3(inf) {
    inf = low(inf); if (!/ni$/.test(inf) || inf.length < 4) return [];
    if (IRR[inf]) return [IRR[inf][0]];
    const p = prefOf(inf), core = inf.slice(p.length);
    if (IRR[core]) return [p + IRR[core][0]];
    const s = inf.slice(0, -2), out = [];
    if (/[^aáeéiíoóöőuúüű][ae]$/.test(s) && s.length > 3) { const t = s.slice(0, -1); out.push(t, t + 'ik', s); }
    else out.push(s, s + 'ik');
    return [...new Set(out)];
  }
  /* back from the dictionary form to the infinitive the person writes: segít → segíteni, aggódik → aggódni */
  function inf(v3) {
    v3 = low(v3); const p = prefOf(v3), core = v3.slice(p.length);
    for (const k in IRR) if (IRR[k][0] === core) return [p + k];
    const s = v3.replace(/ik$/, ''), h = harm(s), lv = h === 'b' ? 'a' : 'e';
    const two = /(ít|[^aáeéiíoóöőuúüű][^aáeéiíoóöőuúüű])$/.test(s) && !/(ll|rr|ss|zz|nn|tt)$/.test(s);
    return two ? [s + lv + 'ni', s + 'ni'] : [s + 'ni', s + lv + 'ni'];
  }

  /* the stems a word appears with in a sentence */
  function stems(word) {
    const w = low(head(word)); if (!w || /\s/.test(w)) return [];
    const out = new Set();
    let v3 = null;
    const vInf = /ni$/.test(w) && (w.length > 4 || IRR[w]);
    if (vInf) {
      const p = prefOf(w), core = w.slice(p.length);
      if (IRR[core]) { out.add(w); IRR[core][1].split(' ').forEach(s => { out.add(p + s); if (p) out.add(s); }); }
      else v3 = verb3(w)[0];
    } else if (/ik$/.test(w) && w.length > 4) v3 = w;
    if (v3) {
      const s = v3.replace(/ik$/, ''); out.add(s);
      const p = prefOf(s); if (p) out.add(s.slice(p.length));
      const sy = !/ik$/.test(v3) && s.match(/^(.*[aáeéiíoóöőuúüű][^aáeéiíoóöőuúüű])([oeö])([lrzgn])$/); if (sy) out.add(sy[1] + sy[3]);   /* érez → érz, mozog → mozg */
    }
    if (!v3 && !vInf) {
      out.add(w);
      if (/[ae]$/.test(w)) out.add(w.slice(0, -1) + (w.endsWith('a') ? 'á' : 'é'));             /* alma → almát */
      const sh = w.replace(/[áéíúű](?=[^aáeéiíoóöőuúüű]$)/, c => ({ á: 'a', é: 'e', í: 'i', ú: 'u', ű: 'ü' })[c]);
      if (sh !== w) out.add(sh);                                                                 /* madár → madarak, kéz → kezet */
      const VST = { ló: 'lov', kő: 'köv', tó: 'tav', hó: 'hav', szó: 'szav', fű: 'füv', mű: 'műv', cső: 'csöv', tő: 'töv', nő: 'nej' };
      if (VST[w]) out.add(VST[w]);                                                               /* ló → lovak, hó → havat */
      const sy = w.match(/^(.*[^aáeéiíoóöőuúüű])([oeö])([lrzgnm])$/); if (sy && w.length > 4) out.add(sy[1] + sy[3]); /* bátor → bátrak */
    }
    return [...out].filter(s => s.length >= 3 || s === w && s.length >= 2);
  }
  /* is the rest of the word an ending (házban), not a new word (házasság, házi)? */
  const DERIV = /^(as|es|os|ös|ás|és|ság|ség|talan|telen|tlan|tlen|szerű|beli|ász|ész|kodik|kedik|ul|ül|odik|edik|ödik|ít|gat|get|ka|ke|cska|cske)/;
  const NCONS = /^(k|t|n|m|d|ba|be|ban|ben|ból|ből|ra|re|ról|ről|hoz|hez|höz|tól|től|nál|nél|nak|nek|ért|ig|ként|kor|nk|tok|tek|tök|ja|je|juk|jük|jai|jei)/;
  function restOk(r, isVerb, stemLen, stem) {
    if (!r) return true;
    if (r.length > 9 || stemLen <= 3 && r.length > 6) return false;
    if (!new RegExp('^[' + LET + ']+$').test(r)) return false;
    if (!isVerb && (DERIV.test(r) || /^i$/.test(r) || /^i[ak]$/.test(r))) return false;
    /* a noun's ending that starts with a consonant: a case or plural ending, or the doubled consonant of -val/-vá (házzal) */
    if (!isVerb && /^[^aáeéiíoóöőuúüű]/.test(r) && !NCONS.test(r) && !(stem && r[0] === stem.slice(-1) && /^.(al|el|á|é)/.test(r))) return false;
    if (isVerb && (/^(ás|és|ság|ség|vány|vény|alom|elem|ó|ő)/.test(r) || /^(at|et|ék)$/.test(r))) return false;
    /* a verb's stem followed by a noun's case ending is another word (fél "to fear" — félbe, félre from fél "half") */
    if (isVerb && /^(ba|be|ban|ben|ból|ből|ra|re|ról|ről|hoz|hez|höz|tól|től|nál|nél|val|vel|on|en|ön|ért|ig|ként)$/.test(r)) return false;
    return true;
  }
  const isVerbWord = w => { w = clean(low(w)); return /ni$/.test(w) && (w.length > 4 || !!IRR[w]) || /ik$/.test(w) && w.length > 4; };
  /* where the word stands in a sentence: {at, len, form} or null */
  function find(sent, word) {
    const w = low(head(word)); if (!sent || !w) return null;
    const s = String(sent), L = s.toLowerCase();
    if (/\s/.test(w)) {                                                       /* a phrase: as written */
      const i = L.indexOf(w); return i >= 0 ? { s, at: i, len: w.length, form: s.substr(i, w.length) } : null;
    }
    const st = stems(w).sort((a, b) => b.length - a.length), verb = isVerbWord(w);
    const re = new RegExp('[' + LET + ']+', 'g'); let m;
    while ((m = re.exec(L))) {
      const tok = m[0];
      for (const x of st) {
        for (const pre of verb ? ['', ...PREF] : ['']) {
          if (!tok.startsWith(pre + x)) continue;
          if (restOk(tok.slice(pre.length + x.length), verb, x.length, x)) return { s, at: m.index, len: tok.length, form: s.substr(m.index, tok.length) };
        }
      }
    }
    return null;
  }

  /* ---------- network ---------- */
  const GX = {}; let netFail = 0;                                           /* answers that did not come: such a translation is not remembered */
  async function gtx(sl, tl, q) {
    q = String(q || '').trim(); if (!q) return null;
    if (tl === 'ru' && typeof gtxJson === 'function') { const j = await gtxJson(sl, q); if (!j) netFail++; return j; }
    const k = sl + '>' + tl + '|' + q.toLowerCase(); if (k in GX) return GX[k];
    const direct = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + sl + '&tl=' + tl + '&dt=t&dt=bd&q=' + encodeURIComponent(q);
    const tries = [direct, direct.replace('client=gtx', 'client=dict-chrome-ex'), SB_URL + '/functions/v1/tr?sl=' + sl + '&tl=' + tl + '&q=' + encodeURIComponent(q)];
    const j = await firstJson(tries, gtxOk, 900);
    if (j) GX[k] = j; else netFail++;
    return j;
  }
  const mainOf = j => ((j && j[0]) || []).map(x => x && x[0]).join('').trim();
  /* English Wiktionary: Hungarian part only */
  const WK = {};
  const strip = x => String(x || '').replace(/<[^>]*>/g, '').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
  function wiki(w) {
    w = String(w || '').trim(); if (!w) return Promise.resolve(null);
    if (!WK[w]) { const st = {}; WK[w] = getJson('https://en.wiktionary.org/api/rest_v1/page/definition/' + encodeURIComponent(w), 5000, st)
      .then(j => { if (j == null && st.code !== 404) { delete WK[w]; netFail++; } return j; })     /* "no such page" is an answer, silence is not */
      .then(j => (j && j.hu) ? j.hu.map(e => ({
        pos: e.partOfSpeech || '',
        defs: (e.definitions || []).map(d => ({ t: strip(d.definition), ex: (d.parsedExamples || []).map(x => ({ hu: strip(x.example), en: strip(x.translation) })).filter(x => x.hu) })).filter(d => d.t)
      })) : null).catch(() => null); }
    return WK[w];
  }
  /* "inessive singular of ház", "first-person singular past indicative of segít" → ház / segít */
  const noPar = t => String(t || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const FORMOF = /\b(singular|plural|nominative|accusative|dative|inessive|elative|illative|superessive|delative|sublative|adessive|ablative|allative|terminative|essive|translative|instrumental|causal|possessive|person|past|present|conditional|subjunctive|imperative|indicative|definite|indefinite|infinitive|participle|comparative|superlative|form)\b[^:]*\bof ([\p{L}-]+)\s*$/iu;
  function formOf(entries) {
    if (!entries || !entries.length) return null;
    let base = null, real = false;
    entries.forEach(e => e.defs.forEach(d => { const m = noPar(d.t).match(FORMOF); if (m && !/verbal noun|derived/i.test(d.t)) base = base || m[2]; else real = true; }));
    return real ? null : base;
  }
  /* English meanings in the dictionary's order: "verbal noun of ellenáll: resistance (act of resisting)" → resistance */
  function wikiSenses(entries) {
    const out = [];
    (entries || []).forEach(e => e.defs.slice(0, 4).forEach((d, i) => {
      if (FORMOF.test(noPar(d.t)) && !/verbal noun/i.test(d.t)) return;
      let x = d.t.replace(/^[^:]*\bof [\p{L}-]+:\s*/iu, '').replace(/\([^)]*\)/g, ' ').replace(/^\s*\(heading\)\s*/i, '');
      x = x.split(/[;:]/)[0].replace(/\b(or|and)\s*$/i, '').replace(/\b(about|for|of|with|to|on|at|from|in)?\s*(something|someone|somebody|sth|sb)\b/gi, ' ');
      x.split(/,/).map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s && s.length <= 30 && s.split(' ').length <= 4 && !/\b(someone|something)\b.*\b(with|by)\b/.test(s))
        .slice(0, 3).forEach(s => out.push({ en: s.replace(/\s+(or|and|about|for|of|with|to|on|at)$/i, '').trim(), pos: e.pos, r: i }));
    }));
    return out;
  }
  const govOf = entries => { for (const e of entries || []) for (const d of e.defs) { const m = d.t.match(/\((-[\p{L}]+(?:\s*\/\s*-[\p{L}]+)?)\)/u); if (m) return m[1]; } return ''; };

  /* ---------- translation ---------- */
  /* finished translations are kept on the device: a word met before is translated at once, also offline */
  const HKEY = 'noeon.hut.v1'; let HC = null;
  const hcache = () => { if (!HC) { try { HC = JSON.parse(localStorage.getItem(HKEY) || '{}') || {}; } catch (e) { HC = {}; } } return HC; };
  function hput(k, r) {
    const c = hcache(); c[k] = [Date.now(), r]; const ks = Object.keys(c);
    if (ks.length > 300) ks.sort((a, b) => c[a][0] - c[b][0]).slice(0, ks.length - 300).forEach(x => delete c[x]);
    try { localStorage.setItem(HKEY, JSON.stringify(c)); } catch (e) {}
  }
  const copy = r => JSON.parse(JSON.stringify(r));
  async function trCached(raw, onQuick) {
    const k = low(raw).replace(/\s+/g, ' '); if (!k) return null;
    const c = hcache()[k]; if (c && Date.now() - c[0] < 60 * 864e5) return copy(c[1]);
    const f0 = netFail, r = await trHu(raw, onQuick);
    if (r && netFail === f0) hput(k, copy(r));
    return r;
  }
  /* tanár / tanárnő: the translations of the parts put together */
  function joinParts(rs, parts) {
    const mains = [...new Set(rs.map(r => r && r.main).filter(Boolean).map(x => x.toLowerCase()))];
    if (!mains.length) return null;
    const items = [], seenI = new Set();
    rs.forEach((r, i) => r && (r.groups[0] || { items: [] }).items.slice(0, 3).forEach(x => { const k = x.v.toLowerCase(); if (!seenI.has(k)) { seenI.add(k); items.push({ v: x.v, h: parts[i] }); } }));
    const joined = mains.join(' / ');
    return { main: joined, alts: items.map(x => x.v).filter(v => v.toLowerCase() !== joined).slice(0, 6), groups: [{ pos: '', items: [{ v: joined, h: '' }].concat(items).slice(0, 6) }], hu: { en: rs.map(r => r && r.hu && r.hu.en ? r.hu.en.split(',')[0] : '').filter(Boolean).join(' / ') } };
  }
  async function trHu(raw, onQuick) {
    const parts = String(raw || '').replace(/\([^)]*\)?/g, ' ').split(/\s*[\/=]\s*/).map(clean).filter(Boolean);
    if (parts.length > 1) {
      const ps = parts.slice(0, 4), qs = [];
      const rs = await Promise.all(ps.map((x, i) => trHu(x, onQuick && (q => { qs[i] = q; if (ps.every((y, j) => qs[j])) { const j = joinParts(qs, parts); if (j) onQuick(j); } })).then(r => { if (r) qs[i] = r; return r; }).catch(() => null)));
      return joinParts(rs, parts);
    }
    const txt = parts.length === 1 ? parts[0] : clean(raw); if (!txt) return null;
    const one = !/\s/.test(txt), lw = low(txt);
    if (!one) {                                                               /* a phrase: two routes, as is */
      const [ru, en] = await Promise.all([gtx('hu', 'ru', txt), gtx('hu', 'en', txt)]);
      const m = mainOf(ru), e = mainOf(en);
      const via = e && (await gtx('en', 'ru', e).catch(() => null));
      const v = mainOf(via);
      const items = [m, v].filter(x => x && hasCyr(x)).map(x => /^[А-ЯЁ][а-яё]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x);
      if (!items.length) return null;
      const uniq = [...new Set(items.map(x => x.toLowerCase()))].map(k => items.find(x => x.toLowerCase() === k));
      return { main: uniq[0], alts: uniq.slice(1), groups: [{ pos: '', items: uniq.map((x, i) => ({ v: x, h: i ? e : '' })) }], hu: { en: e } };
    }
    const isInf = /ni$/.test(lw) && lw.length > 4;
    const cands = isInf ? verb3(lw) : [lw];
    /* Google answers in about 0.1 s, Wiktionary in 0.5–2 s: the quick variant is shown without waiting for the dictionary */
    const wkP = Promise.all(cands.map(c => wiki(c)));
    const gP = Promise.all([gtx('hu', 'ru', txt), Promise.all(cands.map(c => gtx('hu', 'en', c).catch(() => null)))]);
    let fin = false;
    if (onQuick) gP.then(([ruJ, ens]) => {
      const m = mainOf(ruJ), e = ens.find(x => x && x[1]) || ens[0];
      if (m && hasCyr(m) && !/[()\/]/.test(m) && trusted(e) && (isInf || !/(ть|ться|ти|тись)$/i.test(m))) { const v = /^[А-ЯЁ][а-яё]/.test(m) ? m[0].toLowerCase() + m.slice(1) : m; onQuick({ main: v, alts: [], groups: [{ pos: '', items: [{ v, h: '' }] }], hu: { lemma: lw, en: mainOf(e).replace(/^to /, ''), gov: '' } }); }
      return weigh(txt, lw, isInf, cands, ruJ, ens, null); }).then(r => { if (r && !fin) onQuick(r); }).catch(() => {});
    const [[ruJ, ens], wks] = await Promise.all([gP, wkP]);
    const r = await weigh(txt, lw, isInf, cands, ruJ, ens, wks); fin = true;
    return r;
  }
  /* Google sometimes loses the accents of a single word (cipő "shoe" → cipó "loaf"); then its translation has nothing in common with its own dictionary */
  const words = x => (low(x).match(/[a-z]{4,}/g) || []).map(y => y.replace(/(ing|es|ed|s)$/, ''));
  function trusted(j) {
    const d = ((j && j[1]) || []).flatMap(e => e[1] || []); if (!d.length) return true;
    const m = low(mainOf(j)).replace(/^to /, ''), set = new Set(d.flatMap(words));
    return d.some(x => low(x) === m) || words(m).some(x => set.has(x));
  }
  /* all the answers weighed together; wks = null: without the dictionary (the quick variant) */
  async function weigh(txt, lw, isInf, cands, ruJ, ens, wks) {
    const slow = !!wks; wks = wks || [];
    /* which candidate is the real dictionary form: Wiktionary has a verb entry, or Google has a dictionary */
    let bi = cands.findIndex((c, i) => (wks[i] || []).some(e => /verb/i.test(e.pos) && !formOf([e])));
    if (bi < 0) bi = cands.findIndex((c, i) => ((ens[i] || [])[1] || []).some(e => !isInf || /verb|глагол/i.test(e[0])));
    if (bi < 0) bi = 0;
    let lemma = cands[bi], enJ = ens[bi], wk = wks[bi];
    /* an inflected form (házban): the dictionary form is offered and its meanings are used */
    let base = slow && !isInf ? (formOf(wk) || (!(wk && wk.length) && lw.length > 4 ? await guessLemma(lw).catch(() => null) : null)) : null;
    if (base && low(base) !== lw) {
      const [e2, w2] = await Promise.all([gtx('hu', 'en', base).catch(() => null), wiki(base)]);
      if (e2) enJ = e2; if (w2) wk = w2;
    } else base = null;
    /* a woman's job title Wiktionary lacks (pénztárosnő): the meaning of the word without -nő (pénztáros — кассир) */
    if (slow && !(wk && wk.length) && !isInf && /nő$/.test(lw) && lw.length > 5) { const w4 = await wiki(lw.slice(0, -2)); if (w4 && w4.length) wk = w4; }
    /* a prefixed verb Wiktionary lacks (átköltözik): the meaning of the verb without its prefix (költözik — to move house) */
    if (slow && !(wk && wk.length) && isInf) { const p = prefOf(lemma); if (p) { const w3 = await wiki(lemma.slice(p.length)); if (w3 && w3.length) wk = w3; } }

    /* 1) Wiktionary's definitions in its order of importance, each put into Russian as a whole line, so the
          bracketed context chooses the meaning ("wardrobe, cupboard, cabinet, closet (furniture…)" → шкаф, not кабинет) */
    const isV = isInf || /ik$/.test(lemma) || (wk || []).some(e => /verb/i.test(e.pos) && !/adverb/i.test(e.pos));
    const defs = [];
    (wk || []).forEach((e, ei) => {
      const weak = /participle|interjection|suffix|prefix|abbreviation/i.test(e.pos);
      e.defs.slice(0, 4).forEach((d, di) => {
        if (FORMOF.test(noPar(d.t)) && !/verbal noun/i.test(d.t)) return;
        if (/^\s*synonym of\b|\bform of address\b|^\s*\((archaic|obsolete|dated|rare|dialectal)\)/i.test(d.t)) return;
        /* nested brackets (usage notes) are dropped before translation; plain ones stay, they give the meaning its context */
        const tt = d.t.replace(/^[^:]*\bof [\p{L}-]+:\s*/iu, '').replace(/^\s*\(heading\)\s*/i, '')
          .replace(/\([^()]*\([^()]*\)[^()]*\)/g, ' ').replace(/\([^()]{110,}\)/g, ' ').replace(/\s+/g, ' ').trim();
        defs.push({ t: tt.slice(0, 170), all: d.t + ' ' + d.ex.map(x => x.en).join(' '), pos: POSRU(e.pos), w: [7, 5, 4, 3.5][di] * (weak ? .35 : 1) * (/mainly in (phrases|compounds)|chiefly in compounds|in compounds/i.test(d.t) ? .5 : 1) - Math.min(ei, 2) * .4 });
      });
    });
    defs.sort((a, b) => b.w - a.w);
    /* the everyday meaning is not always the first in Wiktionary (kirándul: "to be sprained", then "to go on a trip"): Google's English answer decides */
    let backed = false;
    const ew = trusted(enJ) ? words(mainOf(enJ)) : [], has = d => { const h = new Set(words(d.all)); return ew.some(x => h.has(x)); };
    const dw = new Set(ew.concat(((enJ && enJ[1]) || []).flatMap(e => (e[1] || []).flatMap(words)))), seen0 = defs[0] && words(defs[0].all).some(x => dw.has(x));   /* neither Google's answer nor its dictionary knows the first meaning */
    if (defs.length > 1 && ew.length && !seen0) { const d = defs.slice(1, 4).find(x => has(x) && x.w >= 3 && new Set(words(x.all).filter(y => dw.has(y))).size >= 2); if (d) { d.w = 7; defs[0].w = 3.2; defs.sort((a, b) => b.w - a.w); backed = isV; } }
    const D = defs.slice(0, 6);
    /* 2) Google's English dictionary for the word, by frequency */
    const senses = [], seen = new Set();
    const bd = (enJ && enJ[1]) || [];
    bd.forEach(e => {
      const items = (e[2] || []).map(x => ({ v: x[0], s: typeof x[3] === 'number' ? x[3] : 0 })).sort((a, b) => b.s - a.s).slice(0, 4);
      items.slice(0, wk && wk.length ? 2 : 4).forEach((x, i) => { const k = low(x.v); if (seen.has(k) || x.v.length < 3 || k === lw) return; seen.add(k); senses.push({ en: (/verb|глагол/i.test(e[0]) && !/adverb|нареч/i.test(e[0]) ? 'to ' : '') + x.v, pos: POSRU(e[0]), w: Math.max(1, 3.4 - i * .7) }); });
    });
    const em = mainOf(enJ); if (em && !seen.has(low(em)) && (!isV || /^to /i.test(em))) senses.push({ en: em, pos: senses[0] ? senses[0].pos : (D[0] ? D[0].pos : ''), w: 2.5 });
    const top = senses.slice(0, 5);
    const [dRu, ruS] = await Promise.all([
      Promise.all(D.map(d => gtx('en', 'ru', d.t).then(mainOf).catch(() => ''))),
      Promise.all(top.map(s => window.translate(s.en, 'en').catch(() => null)))
    ]);

    const score = new Map(), info = new Map();
    const put = (v, pts, pos, h, fw) => {
      v = String(v || '').replace(/\([^)]*\)/g, ' ').replace(/[()!¡]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[\s,;:.]+$/, '');
      if (/^[А-ЯЁ][а-яё]/.test(v)) v = v[0].toLowerCase() + v.slice(1);
      if (/синоним|например|буквально|[«»"]|\sили$|\sили\s|^или\s|форма обращения|\//i.test(v)) return;
      if (isV && /^(в|во|на|от|как|но|до|из|с|со|к|по|для|без)\s/i.test(v)) return;
      if (!v || !hasCyr(v) || v.length > 40 || /[a-z]{3,}/i.test(v) && !/[а-яё]{3,}/i.test(v)) return;
      const k = v.toLowerCase(); score.set(k, (score.get(k) || 0) + pts);
      if (!info.has(k)) info.set(k, { v, pos: pos || '', h: h || '', fw: !!fw }); else { const o = info.get(k); if (!o.h && h) o.h = h; if (!o.pos && pos) o.pos = pos; if (fw) o.fw = true; }
    };
    const IND = /(^|[^а-яё])(кого|чего|кому|чему|что|кем|чем|ком|чём|где|куда|откуда|когда|кто|как|почему|зачем)-(то|либо|нибудь)(?![а-яё])/gi;
    const split = (x, en) => {
      const ru = String(x || '').replace(/\([^)]*(\)|$)/g, ' ').split(/[;,]/).map(y => y.replace(IND, '$1 ').replace(/\s+(или|и|на|о|об|в|к|с|за|для)(\s+(или|и))?\s*$/i, '').replace(/^\s*(или|и)\s+/i, '').replace(/\s+/g, ' ').trim()).filter(y => y && y.split(' ').length <= 3 && !/[.!?]/.test(y));
      const es = String(en || '').replace(/\([^)]*(\)|$)/g, ' ').split(/[;,]/).map(y => y.replace(/\b(to|someone|something|somebody|or)\b/gi, ' ').replace(/\s+/g, ' ').trim());
      return ru.map((r, i) => ({ r, e: es.length === ru.length && es[i].split(' ').length <= 3 ? es[i] : '' }));
    };
    /* several English synonyms that give the same Russian word back it up (wardrobe, cupboard, closet → шкаф), at half weight */
    D.forEach((d, i) => { const once = new Set(); split(dRu[i], d.t).forEach((x, j) => { const k = x.r.toLowerCase(), rep = once.has(k); once.add(k); put(x.r, (Math.max(d.w * .3, d.w - j * .6) + (i === 0 && j === 0 ? 1 : 0)) * (rep ? .5 : 1), d.pos, x.e, d.w >= 3); }); });
    top.forEach((s, i) => {
      const r = ruS[i]; if (!r) return;
      const h = s.en.replace(/^to /, '');
      const g = (r.groups || []).find(g => g.pos && g.pos === s.pos);
      const m = g && g.items[0] ? g.items[0].v : r.main;
      put(m, s.w, s.pos, h);
      if (!D.length) ((g && g.items.slice(1).map(x => x.v)) || r.alts || []).slice(0, 2).forEach((a, j) => put(a, s.w * (j ? .25 : .35), s.pos, h));
    });
    /* the direct translation counts fully only where the dictionary's own meanings back it */
    const ruMain = mainOf(ruJ);
    const mi = ruMain && info.get(ruMain.toLowerCase());
    /* a Russian verb for a word that is not a verb is Google mixing it up with an English word (üdülő → resort → прибегнуть) */
    const okG = trusted(enJ);
    const verbish = !isV && /(ть|ться|ти|тись)$/i.test(ruMain || '') && !/[,\s]/.test(ruMain || '');
    put(ruMain, verbish ? .5 : backed ? 9 : !D.length ? (slow ? 5 : okG ? 9 : 2) : (mi && mi.fw ? 4 : 1.5), (D[0] && D[0].pos) || (top[0] ? top[0].pos : ''), '');
    if (!score.size) return null;

    const list = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => info.get(k));
    /* a Hungarian verb has no aspect; of a pair like помочь / помогать the imperfective is the dictionary choice */
    if (isV && list[1]) {
      const a = list[0].v.toLowerCase(), sc0 = score.get(a);
      const ipf = list.slice(1, 4).find(x => { const b = x.v.toLowerCase(); return b.slice(0, 3) === a.slice(0, 3) && b !== a && /(ать|ять|ивать|ывать|аться|яться|иваться|ываться)$/.test(b) && !/(ать|ять|аться|яться)$/.test(a) && score.get(b) >= sc0 * .45; });
      if (ipf) { list.splice(list.indexOf(ipf), 1); list.unshift(ipf); }
    }
    const order = [], gm = new Map();
    list.forEach(x => { const p = x.pos || ''; if (!gm.has(p)) { gm.set(p, []); order.push(p); } gm.get(p).push({ v: x.v, h: x.h }); });
    const groups = order.map(p => ({ pos: p, items: gm.get(p).slice(0, 5) })).slice(0, 4);
    const main = list[0].v;
    const enS = wikiSenses(wk).map(s => s.en).concat(senses.map(s => s.en.replace(/^to /, '')));
    const hu = { lemma: isInf ? lemma : (base || lw), en: [...new Set(enS.map(x => x.replace(/^to /, '').trim()).filter(Boolean))].slice(0, 3).join(', '), gov: govOf(wk) };
    if (base) hu.base = base;
    if (isInf && lemma !== lw) hu.v3 = lemma;
    return { main, alts: list.slice(1, 7).map(x => x.v), groups, hu };
  }

  /* ---------- examples ---------- */
  const NAMES = /\b(tom|tomi|mary|mari|john|ken|jack|bob)\b/i;
  function quality(x, relax) {
    const t = String(x.hu || '').trim(); const n = (t.match(new RegExp('[' + LET + ']+', 'gi')) || []).length;
    if (!/^[\p{Lu}"„]/u.test(t) || !/[.!?…"”]$/.test(t)) return null;
    if (n < (relax ? 3 : 5) || n > (relax ? 22 : 16) || t.length > (relax ? 160 : 120)) return null;
    let s = Math.abs(n - 9) * 2.2;                                            /* a real sentence of 7–11 words reads best */
    if (n <= 4) s += 14;
    if (NAMES.test(t)) s += 14;
    if (x.ru) s -= 16; else s += 6;
    return s + (x.pen || 0);
  }
  /* sources together: the built-in bank (offline), Tatoeba (with a Russian translation), Wiktionary's examples */
  async function examples(word, onList) {
    const w = head(word); if (!w) return { list: [], failed: false };
    const lw = low(w), phrase = /\s/.test(lw);
    const st = stems(lw).sort((a, b) => b.length - a.length);
    const q = phrase ? lw : (st.find(s => s.length >= 3) || lw) + '*';
    let cand = [], net = false, last = '';
    const best = () => {
      const seen = new Set(), sc = [];
      for (const relax of [0, 1]) {
        cand.forEach(x => { const k = low(x.hu), kr = x.ru ? 'ru|' + low(x.ru) : ''; if (seen.has(k) || kr && seen.has(kr) || !find(x.hu, w)) return; if (kr) seen.add(kr); const s = quality(x, relax); if (s == null) return; seen.add(k); sc.push([s + relax * 20, x]); });
        if (sc.length >= 3) break;
      }
      return sc.sort((a, b) => a[0] - b[0]).slice(0, 3).map(a => a[1]);
    };
    const emit = () => { const l = best(), sig = l.map(x => x.hu + '|' + (x.ru || '')).join('#'); if (sig === last) return; last = sig; if (onList) onList(l.map(x => ({ en: x.hu, ru: x.ru || '' }))); };
    const take = r => { if (r && r.length) { net = true; cand = cand.concat(r); emit(); } };
    const jobs = [];
    jobs.push(bankFor(w).then(take).catch(() => {}));
    const tat = (p, sort) => (typeof tatQuery === 'function' ? tatQuery(q, 'hun', sort || 'relevance', p) : Promise.resolve(null)).then(r => (r || []).map(x => ({ hu: x.en, ru: x.ru, pen: 0 })));
    /* the second page only when there is one (asking past the end fails, and a failure pauses Tatoeba for a while) */
    jobs.push(tat(1, 'random').then(take).catch(() => {}));             /* relevance puts the shortest sentences first; a random page brings fuller ones */
    jobs.push(tat(1).then(r => { take(r); if (r && r.length >= 10 && best().length < 3) return tat(2).then(take); }).catch(() => {}));
    if (!phrase) {
      const lem = /ni$/.test(lw) && lw.length > 4 ? verb3(lw) : [lw];
      jobs.push(Promise.all(lem.slice(0, 2).map(wiki)).then(all => take(all.flatMap(e => (e || []).flatMap(x => x.defs.flatMap(d => d.ex))).map(x => ({ hu: x.hu, ru: '', pen: 4 })))).catch(() => {}));
    }
    await Promise.all(jobs);
    let list = best();
    await Promise.all(list.filter(x => !x.ru).map(async x => { x.ru = await trSentence(x.hu, 'hu').catch(() => ''); }));
    list = list.map(x => ({ en: x.hu, ru: x.ru || '' }));
    if (onList && list.length) onList(list);
    return { list, failed: !list.length && !net };
  }

  /* ---------- built-in sentence bank (lib/hu/sx.json): [[hu, ru], …] — Hungarian sentences with their Russian translation
     from Tatoeba (CC BY 2.0 FR), loaded once and kept for offline use; a word's sentences are found with find() ---------- */
  let BANK = null, BL = null; const BW = {};
  function bankLoad() {
    if (!BL) BL = fetch('lib/hu/sx.json?v=1').then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => { BANK = Array.isArray(j) ? j : []; return true; }).catch(() => { BL = null; return false; });
    return BL;
  }
  function bankNow(word) {
    const w = low(head(word)); if (!w || !BANK) return [];
    if (BW[w]) return BW[w];
    const out = []; for (const x of BANK) { if (find(x[0], w)) { out.push(x); if (out.length >= 40) break; } }
    return (BW[w] = out);
  }
  async function bankFor(word) {
    await bankLoad();
    return bankNow(word).map(x => ({ hu: x[0], ru: x[1] || '', pen: -2 }));
  }

  /* ---------- Text tab: the dictionary form of a tapped word (házban → ház, segítettem → segíteni) ---------- */
  /* when Wiktionary has no page for the form itself: take endings off (case, plural, possessive — up to three layers),
     undo the stem changes they cause (útlevelem → útlevél, kutyák → kutya) and keep the first candidate that is a real entry */
  const ENDS = ('aitokat eiteket jaitok jeitek aitok eitek jaink jeink aink eink aiban eiben aimat eimet ' +
    'ban ben ból ből ról ről hoz hez höz tól től nál nél nak nek val vel ért ként aim eim aid eid juk jük unk ünk ' +
    'jai jei ba be ra re on en ön ig ak ek ok ök at et ot öt ja je om em öm od ed öd uk ük im id ai ei nk a e k t m d n').split(' ');
  function strips(w) {
    const out = [], seen = new Set();
    const add = (x, n) => { if (x.length >= 3 && !seen.has(x)) { seen.add(x); out.push([x, n]); } };
    const step = (x, n) => {
      if (n > 3) return;
      const asm = x.match(/^(.*([^aáeéiíoóöőuúüű]))\2(al|el|á|é)$/);
      if (asm && asm[1].length >= 3) { add(asm[1], n); step(asm[1], n + 1); }
      ENDS.forEach(e => {
        if (!x.endsWith(e) || x.length - e.length < 3) return;
        const r = x.slice(0, -e.length);
        add(r, n); step(r, n + 1);
        if (/[áé]$/.test(r)) { const s2 = r.slice(0, -1) + (r.endsWith('á') ? 'a' : 'e'); add(s2, n); step(s2, n + 1); }   /* kutyá- → kutya */
        const L = r.replace(/([aeiouöü])([^aáeéiíoóöőuúüű]+)$/, (m, v, c) => ({ a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', ö: 'ő', ü: 'ű' })[v] + c);
        if (L !== r) add(L, n);                                                                     /* útlevel- → útlevél */
      });
    };
    step(w, 1);
    return out.sort((a, b) => a[1] - b[1] || a[0].length - b[0].length).map(x => x[0]);
  }
  async function guessLemma(lw) {
    const c = strips(lw).slice(0, 10); if (!c.length) return null;
    const es = await Promise.all(c.map(x => wiki(x).catch(() => null).then(e => e ? e : (/^[a-z]/.test(x) ? wiki(x[0].toUpperCase() + x.slice(1)).catch(() => null) : null))));
    for (let i = 0; i < c.length; i++) { const e = es[i]; if (e && e.length && !formOf(e) && e.some(x => /noun|adjective|numeral|pronoun/i.test(x.pos))) return c[i]; }
    return null;
  }
  async function lemma(word) {
    const w = String(word || '').trim(); if (!w || /\s/.test(w)) return null;
    const lw = low(w);
    const e = await wiki(lw);
    if (!e) { const g = await guessLemma(lw); return g && /^\p{Lu}/u.test(w) && !/^\p{Lu}/u.test(g) ? g[0].toUpperCase() + g.slice(1) : g; }
    const b = formOf(e); if (!b) return null;
    const be = await wiki(b);
    if (be && be.some(x => /verb/i.test(x.pos))) {                            /* verbs are kept as infinitives, as in the person's lists */
      for (const c of inf(b)) { const ce = await wiki(c); if (ce && ce.some(x => x.defs.some(d => /infinitive of/i.test(d.t)))) return c; }
      return inf(b)[0];
    }
    return b;
  }

  /* ---------- frequency: the 25,000 most common Hungarian word forms (wordfreq, CC BY-SA 4.0), loaded once.
     A word has many forms, so the form ranks are scaled to dictionary words: form rank ≤ 2500 ≈ top-1000 words, etc. ---------- */
  let FQ = null, FQL = null;
  function fqLoad() {
    if (!FQL) FQL = fetch('lib/hu/fq.txt?v=1').then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => {
      const m = new Map(); t.split(' ').forEach((x, i) => { if (x && !m.has(x)) m.set(x, i + 1); }); FQ = m;
      try { if (typeof softRender === 'function') softRender(); } catch (e) {}
    }).catch(() => { FQL = null; });
    return FQL;
  }
  const FQ_CUT = [2500, 7500, 12500, 25000];
  function fq(word) {
    const w = low(head(word)); if (!w || /\s/.test(w) || !new RegExp('^[' + LET + ']+$').test(w)) return 0;
    if (!FQ) { fqLoad(); return 0; }
    const forms = [w, ...(/ni$/.test(w) && (w.length > 4 || IRR[w]) ? verb3(w).slice(0, 2) : [])];
    let r = Infinity; forms.forEach(f => { const x = FQ.get(f); if (x && x < r) r = x; });
    if (r === Infinity) return w.length >= 3 ? 5 : 0;
    return FQ_CUT.findIndex(c => r <= c) + 1;
  }

  /* ---------- forms for the word card, from Wiktionary's own tables (nouns: cases; verbs: present, past, conditional, imperative) ---------- */
  const FM = {};
  async function wikiTables(w) {
    const h = await fetchT('https://en.wiktionary.org/api/rest_v1/page/html/' + encodeURIComponent(w), 6000).then(r => r.ok ? r.text() : '').catch(() => '');
    if (!h) return null;
    const d = new DOMParser().parseFromString(h, 'text/html');
    const sec = [...d.querySelectorAll('section')].find(x => { const h2 = x.querySelector('h2'); return h2 && /Hungarian/.test(h2.textContent); });
    return sec ? [...sec.querySelectorAll('table.inflection-table')] : null;
  }
  const cellT = c => { c.querySelectorAll('br').forEach(b => b.replaceWith(' ')); return (c.textContent || '').replace(/\u00ad/g, '').replace(/\(\s*or\s*([^)]*)\)/g, ' / $1').replace(/\s*\bor\s*(?=\p{L})/gu, ' / ').replace(/\*/g, '').replace(/\s+/g, ' ').trim(); };
  function nounForms(tabs) {
    const t = tabs.find(x => /nominative/i.test(x.textContent)); if (!t) return null;
    const C = {};
    t.querySelectorAll('tr').forEach(r => { const c = [...r.children].map(cellT); if (c.length >= 3) C[c[0].toLowerCase()] = [c[1], c[2]]; });
    if (!C.nominative) return null;
    const P = {}; const pt = tabs.find(x => /possess/i.test(x.textContent) && x !== t);
    if (pt) pt.querySelectorAll('tr').forEach(r => { const c = [...r.children].map(cellT); if (c.length >= 3) P[c[0].toLowerCase()] = c[1]; });
    const g = k => C[k] ? C[k][0] : '', rows = [];
    const add = (l, v) => { v = String(v || '').replace(/^—$/, ''); if (v) rows.push([l, v]); };
    add('мн. число', C.nominative[1]);
    add('кого? что? (-t)', g('accusative') + (C.accusative && C.accusative[1] ? ' · ' + C.accusative[1] : ''));
    add('где? (в)', g('inessive')); add('куда? (в)', g('illative')); add('откуда? (из)', g('elative'));
    add('где? (на)', g('superessive')); add('с кем? чем?', g('instrumental')); add('кому?', g('dative'));
    add('мой · его', [P['1st person sing.'], P['3rd person sing.']].filter(Boolean).join(' · '));
    return { kind: 'n', rows };
  }
  function verbForms(tabs) {
    const t = tabs.find(x => /indica/i.test(x.textContent)); if (!t) return null;
    let mood = '', tense = ''; const F = {};
    t.querySelectorAll('tr').forEach(r => {
      const c = [...r.children].map(cellT); const i = c.findIndex(x => /^(indef\.|def\.)$/.test(x)); if (i < 0) return;
      const pre = c.slice(0, i).join(' ').toLowerCase();
      if (/indica|condi|subjunc|imper/.test(pre)) mood = /indica/.test(pre) ? 'ind' : /condi/.test(pre) ? 'cond' : 'imp';
      if (/present|past|archaic|future/.test(pre)) tense = /archaic|future/.test(pre) ? 'x' : /past/.test(pre) ? 'past' : 'pres';
      else if (mood !== 'ind' && /condi|subjunc|imper/.test(pre)) tense = 'pres';
      const f = c.slice(i + 1); if (f.length < 6 || tense === 'x') return;
      F[mood + '-' + tense + '-' + (c[i] === 'indef.' ? 'i' : 'd')] = f.slice(0, 6);
    });
    const p = F['ind-pres-i']; if (!p) return null;
    const rows = [['наст. (я, ты, он)', p.slice(0, 3).join(', ')], ['наст. (мы, вы, они)', p.slice(3, 6).join(', ')]];
    if (F['ind-pres-d']) rows.push(['определённое', F['ind-pres-d'].slice(0, 3).join(', ')]);
    if (F['ind-past-i']) rows.push(['прош. (я, он)', [F['ind-past-i'][0], F['ind-past-i'][2]].join(', ')]);
    if (F['cond-pres-i']) rows.push(['бы (я, он)', [F['cond-pres-i'][0], F['cond-pres-i'][2]].join(', ')]);
    if (F['imp-pres-i']) rows.push(['повелит. (ты, он)', [F['imp-pres-i'][1], F['imp-pres-i'][2]].join(', ')]);
    return { kind: 'v', rows };
  }
  function forms(word) {
    const w = low(head(word)); if (!w || /\s/.test(w)) return Promise.resolve(null);
    if (!FM[w]) FM[w] = (async () => {
      const isInf = /ni$/.test(w) && (w.length > 4 || IRR[w]);
      for (const c of isInf ? verb3(w) : [w]) {
        const tabs = await wikiTables(c); if (!tabs || !tabs.length) continue;
        let r = isInf ? verbForms(tabs) : (nounForms(tabs) || verbForms(tabs));
        if (r && r.kind === 'n') { const e = await wiki(c); if (e && e[0] && /adjective/i.test(e[0].pos)) r = { kind: 'a', rows: r.rows.slice(0, 2) }; }
        if (r && r.rows.length) { r.head = c; return r; }
      }
      return null;
    })().catch(() => null);
    return FM[w];
  }

  return { strips, head, bankLoad, forms, fq, fqLoad, clean, verb3, inf, stems, find, translate: trCached, forget: () => { HC = null; Object.keys(WK).forEach(k => delete WK[k]); }, examples, lemma, bankFor, bankNow, wiki, harm, isVerbWord };
})();
