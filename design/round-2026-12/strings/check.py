"""Puts every language into strings.json and checks it. Run after build.mjs, which writes kn, mr and ta as TO TRANSLATE.
   python3 design/round-2026-12/strings/check.py
hi and te live in the [en, hi, te] lists of 1-chat.json to 6-search-income.json; kn, mr and ta in <lang>.json here."""
import json, pathlib, re, sys
HERE = pathlib.Path(__file__).parent
ALL = HERE.parent / 'strings.json'
APP = {'c': 'customer', 'p': 'partner', 'both': 'both'}
SAME = {'both/chat.from', 'customer/barber.nextDay', 'customer/look.km'}  # only blanks, a name or a unit
SCRIPT = {'hi': 'ऀ-ॿ', 'mr': 'ऀ-ॿ', 'te': 'ఀ-౿', 'kn': 'ಀ-೿', 'ta': '஀-௿'}
words = json.loads(ALL.read_text())
src = {}
for f in sorted(HERE.glob('[0-9]*.json')):
    for k, v in json.loads(f.read_text()).items():
        app, key = k.lstrip('=').split('/')
        src[f'{APP[app]}/{key}'] = v
bad = [f'not in strings.json or the lists: {k}' for k in set(src) ^ set(words)]
for k, v in src.items():
    if k in words: words[k].update(en=v[0], hi=v[1], te=v[2])
for lang in ('kn', 'mr', 'ta'):
    mine = json.loads((HERE / f'{lang}.json').read_text())
    bad += [f'{lang} missing or extra: {k}' for k in set(mine) ^ set(words)]
    for k in set(mine) & set(words): words[k][lang] = mine[k]
blanks = lambda s: sorted(re.findall(r'\{(\w+)\}', s))
forms = lambda v: v if isinstance(v, dict) else {'': v}
for k, v in words.items():
    for lang, block in SCRIPT.items():
        en, mine = forms(v['en']), forms(v[lang])
        if en.keys() != mine.keys(): bad.append(f'{lang} {k}: plural forms differ'); continue
        for form, text in mine.items():
            if not text.strip() or 'TO TRANSLATE' in text: bad.append(f'{lang} {k}: not translated')
            if set(blanks(text)) != set(blanks(en[form])): bad.append(f'{lang} {k}: blanks differ')
            if k not in SAME and (text == en[form] or not re.search(f'[{block}]', text)): bad.append(f'{lang} {k}: still English')
            if re.search(f"[^{block}\\x00-\\x7f₹–…‘’।\\u200c\\u200d]", text): bad.append(f'{lang} {k}: a letter of another script: {text}')
ALL.write_text(json.dumps(words, ensure_ascii=False, indent=1) + '\n')
print(f'{len(words)} keys, 6 languages;', 'all good' if not bad else '\n'.join(bad))
sys.exit(bool(bad))
