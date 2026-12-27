#!/usr/bin/env python3
"""The policy words of 27 December 2026 (Pooja's final entries P1 to P43 and T10, Lakshmi's six languages): put into the partner app,
and proved to be in it, entry by entry, word for word.

  copy_policy.py --final <policy-final.md> <words folder…> <partner repo> --before <ref>           writes them
  copy_policy.py --final <policy-final.md> <words folder…> <partner repo> --before <ref> --check   changes nothing; proves them
  … --later <words folder>   newer words of some of these entries (the next round's P39), over those of the folders before

--before is the app as the entries were written against (87815ef0): every "Old" must be in it, and nothing but the entries may differ
from it. The words folder holds en.json … mr.json as {area: {key: text}}; there may be several, for different keys. Terms are English only and come from the .md.
"""
import html
import json
import re
import sys
import textwrap

ENTRIES = [f'P{n}' for n in range(1, 44)] + ['T10']
TERMS = 'src/features/legal/Terms.tsx'
SUBSCRIPTION = 'The subscription'
# Where each entry of the terms stands; those of one place in this order
PLACE = {
    'P18': 'Your account and your salon', 'P19': 'Your account and your salon', 'P20': 'Your account and your salon',
    'P21': 'Your account and your salon', 'P22': SUBSCRIPTION, 'P23': SUBSCRIPTION, 'P24': SUBSCRIPTION, 'P25': SUBSCRIPTION,
    'T10': SUBSCRIPTION, 'P26': 'Customers and bookings', 'P27': 'Customers and bookings', 'P28': 'The service',
}
# A new key and the key it stands after in its file (None: last)
NEW_KEYS = {
    'privacy.collectDays': 'collectPayments', 'privacy.shareGoogleMaps': 'shareGoogle', 'privacy.keepWork': 'keepCards',
    'number.agreePoint': None, 'auth.agreeStaff': 'agreePoint2',
}
# The order on the screens, as Pooja wrote it
SHOWN = {
    'src/features/legal/Privacy.tsx': [
        ['privacy.collectDays', 'privacy.collectTechnical'], ['privacy.shareGoogle', 'privacy.shareGoogleMaps', 'privacy.shareAi'],
        ['privacy.keepCards', 'privacy.keepWork'], ['privacy.publicPage', 'privacy.adLine'],
    ],
    'src/features/auth/AgreeStep.tsx': [['number.agreePoint', 'auth.agreePoint2', 'auth.agreePoint1', 'auth.agreeStaff', 'auth.agreePoint3']],
}
# T10 since the loyalty switch (Pooja, words-pooja-loyalty.md, 27 December 2026)
LATER_T10 = [
    ('unless the owner changes it.', 'unless the owner changes it or switches it off.'),
    ('and a booking made with it keeps the discount.', 'and a booking made with it keeps the discount. If your salon cancels that booking '
     'after those 30 days, the customer can use the reward for 30 more days.'),
]
DATE = '{POLICY DATE}'
DATE_JSX = "{policyDate(BUSINESS.numberRuleSince, 'en')}"

OUT = '''/** Another company's page: beside the app, never in its place */
const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-link underline">
    {children}
  </a>
)

'''


def die(msg):
    sys.exit('FAIL: ' + msg)


def entries(md):
    """{'P1': (target, [(old, new), …])}; old '' : a new text, new '' : a deletion."""
    out = {}
    for m in re.finditer(r'^\*\*([PT]\d+)\.\*\* `(.+?)`\n(.*?)(?=^\*\*[A-Z]\d+\.\*\*|^#|\Z)', md, re.S | re.M):
        if m.group(1) in out:
            die(f'{m.group(1)} twice')
        olds = re.findall(r'^- Old: (.*)$', m.group(3), re.M)
        news = re.findall(r'^- \*\*New:\*\* (.*)$', m.group(3), re.M)
        if len(olds) != len(news) or not olds:
            die(f'{m.group(1)}: {len(olds)} Old but {len(news)} New')
        out[m.group(1)] = (m.group(2), [('' if o == '(none)' else o.strip(), '' if n == '(deleted)' else n.strip()) for o, n in zip(olds, news)])
    missing = [e for e in ENTRIES if e not in out]
    if missing:
        die(f'not in the .md: {missing}')
    return {e: out[e] for e in ENTRIES}


def changed(text, pairs, what):
    """The text with each Old, found exactly once, replaced by its New."""
    for old, new in pairs:
        if text.count(old) != 1:
            die(f'{what}: this Old is there {text.count(old)} times: {old[:80]}')
        text = text.replace(old, new)
    return re.sub(r' {2,}', ' ', text).strip()


def key_of(target):
    m = re.fullmatch(r'([a-z]+)\.([A-Za-z0-9]+)', target)
    return m.groups() if m else None


# ---------------------------------------------------------------- Terms.tsx

def as_read(jsx):
    """A point as a reader sees it, with **bold** and [links](…) as the .md writes them."""
    # As React reads it: a line break beside a tag or a {value} is no space
    s = re.sub(r'\s*\n\s*(?=[<{])|(?<=[>}])\s*\n\s*', '', jsx)
    s = s.replace("{' '}", ' ').replace(DATE_JSX, DATE)
    s = re.sub(r'<strong>\s*(.*?)\s*</strong>', r'**\1**', s, flags=re.S)
    s = re.sub(r'<Out href="([^"]+)">\s*(.*?)\s*</Out>', r'[\2](\1)', s, flags=re.S)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s))).strip()


def as_jsx(text, tag, indent):
    s = text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'\[(.+?)\]\((.+?)\)', r'<Out href="\2">\1</Out>', s)
    # A tag and a value in {} are never broken over two lines
    s = re.sub(r'<Out [^>]*>|\{[^}]*\}', lambda m: m.group(0).replace(' ', '\0'), s.replace(DATE, DATE_JSX))
    lines = textwrap.wrap(s, 116 - indent, break_long_words=False, break_on_hyphens=False)
    for i in range(len(lines) - 1):
        if lines[i][-1] in '>}' or lines[i + 1][0] in '<{':   # React would drop the space here
            lines[i] += "{' '}"
    body = '\n'.join(' ' * (indent + 2) + line for line in lines).replace('\0', ' ')
    return f'{" " * indent}<{tag}>\n{body}\n{" " * indent}</{tag}>\n'


def section(src, title):
    m = re.search(r'      <Section title="' + re.escape(title) + r'">\n(.*?)      </Section>\n', src, re.S)
    if not m:
        die(f'Terms: no section {title!r}')
    return m


def points(body, tag):
    return list(re.finditer(rf'^ +<{tag}>.*?</{tag}>\n', body, re.S | re.M))


def terms(src, found):
    """The page with every entry in its place."""
    for title in dict.fromkeys(PLACE.values()):
        at = section(src, title)
        body = at.group(1)
        tag, indent = ('p', 8) if title == 'The service' else ('li', 10)
        ad = None
        for e in [x for x in ENTRIES if PLACE.get(x) == title]:
            pairs = found[e][1]
            if e == 'T10':
                body = body[:ad] + as_jsx(pairs[0][1], tag, indent) + body[ad:]
            elif pairs[0][0] == '':
                last = points(body, tag)[-1].end()
                body = body[:last] + as_jsx(pairs[0][1], tag, indent) + body[last:]
            else:
                hits = [p for p in points(body, tag) if all(old in as_read(p.group(0)).replace('**', '') for old, _ in pairs)]
                if len(hits) != 1:
                    die(f'{e}: {len(hits)} points hold its Old')
                p = hits[0]
                if e == 'P25':
                    ad = p.start()
                    body = body[:p.start()] + body[p.end():]
                else:
                    body = body[:p.start()] + as_jsx(changed(as_read(p.group(0)), pairs, e), tag, indent) + body[p.end():]
        src = src[:at.start(1)] + body + src[at.end(1):]
    return src


def page(src):
    """{section title: [its points and paragraphs as read]}"""
    return {m.group(1): [as_read(p.group(2)) for p in re.finditer(r'<(li|p)(?:\s[^>]*)?>(.*?)</\1>', m.group(2), re.S)]
            for m in re.finditer(r'<Section title="([^"]+)">(.*?)</Section>', src, re.S)}


# ---------------------------------------------------------------- write and prove

def run(cp, args, check):
    before = args[args.index('--before') + 1]
    later = args[args.index('--later') + 1] if '--later' in args else None
    md_path, *words_dirs, repo = [a for a in args if not a.startswith('--') and a not in (before, later)]
    found = entries(open(md_path, encoding='utf-8').read())
    for old_text, new_text in LATER_T10:   # Pooja's later words, over her final file
        was_text, t10 = found['T10'][1][0]
        if t10.count(old_text) != 1:
            die(f'T10: {old_text!r} is not in the final entries once')
        found['T10'][1][0] = (was_text, t10.replace(old_text, new_text))
    words = {lang: {} for lang in cp.LANGS}
    for folder in words_dirs:
        for lang in cp.LANGS:
            for area, texts in json.load(open(f'{folder}/{lang}.json', encoding='utf-8')).items():
                if texts.keys() & words[lang].get(area, {}).keys():
                    die(f'{folder}/{lang}.json: a key that another folder has too')
                words[lang].setdefault(area, {}).update(texts)
    for lang in cp.LANGS:
        if {(a, k) for a in words[lang] for k in words[lang][a]} != {(a, k) for a in words['en'] for k in words['en'][a]}:
            die(f'{lang}: not the keys of en')
    texts = {e: key_of(t) for e, (t, _) in found.items() if e not in PLACE}
    old = {(lang, area): json.loads(cp.git_show(repo, before, f'src/i18n/{lang}/{area}.json'))
           for lang in cp.LANGS for area in {a for a, _ in texts.values()}}
    gone = {k for e, k in texts.items() if found[e][1] == [(found[e][1][0][0], '')]}
    given = {(a, k) for a in words['en'] for k in words['en'][a]}
    if given != set(texts.values()) - gone:
        die(f'the words folder and the entries name different keys: {given ^ (set(texts.values()) - gone)}')
    if later:   # a newer text of an entry: the whole of it, in all six languages
        newer = {lang: json.load(open(f'{later}/{lang}.json', encoding='utf-8')) for lang in cp.LANGS}
        for area, key in [(a, k) for a in newer['en'] for k in newer['en'][a]]:
            entry = [e for e, at in texts.items() if at == (area, key)]
            if len(entry) != 1 or any(not newer[lang].get(area, {}).get(key) for lang in cp.LANGS):
                die(f'{later}: {area}.{key} is no entry, or not in every language')
            for lang in cp.LANGS:
                words[lang][area][key] = newer[lang][area][key]
            found[entry[0]][1][:] = [(old['en', area][key], newer['en'][area][key])]
        if any(newer[lang].keys() != newer['en'].keys() or any(newer[lang][a].keys() != newer['en'][a].keys() for a in newer['en']) for lang in cp.LANGS):
            die(f'{later}: not the same keys in every language')
    # The English is Pooja's: the text of before with Old changed to New
    for e, (area, key) in texts.items():
        pairs = found[e][1]
        if (area, key) in gone:
            if old['en', area].get(key) != pairs[0][0]:
                die(f'{e}: its Old is not the whole text of before')
            continue
        want = pairs[0][1] if pairs[0][0] == '' else changed(old['en', area][key], pairs, e)
        if words['en'][area][key] != want:
            die(f'{e}: the English of the words folder is not the entry\'s\n  words: {words["en"][area][key]}\n  entry: {want}')
        for lang in cp.LANGS:
            new = words[lang][area][key]
            if set(cp.PH.findall(new)) != set(cp.PH.findall(want)) or not new.strip() or new == old[lang, area].get(key):
                die(f'{e} {lang}: placeholders, empty, or still the old text')
    if not check:
        for (lang, area) in old:
            f = cp.JsonFile(f'{repo}/src/i18n/{lang}/{area}.json')
            for key in [k for a, k in gone if a == area]:
                i = f._find(key)
                last = not f.lines[i].endswith(',')
                del f.lines[i]
                if last:
                    f.lines[i - 1] = f.lines[i - 1].rstrip(',')
            for key, text in words[lang].get(area, {}).items():
                name = f'{area}.{key}'
                if name in NEW_KEYS:
                    f.insert_after(NEW_KEYS[name] or list(json.loads('\n'.join(f.lines)))[-1], key, text, False)
                else:
                    i = f._find(key)
                    f.lines[i] = f'  {cp.jstr(key)}: {cp.jstr(text)}' + (',' if f.lines[i].endswith(',') else '')
            f.save(False)
        now = terms(cp.git_show(repo, before, TERMS), found)
        now = now.replace("import { LegalPage, Section } from './LegalPage'", "import { LegalPage, policyDate, Section } from './LegalPage'")
        now = now.replace("import { Link } from 'react-router'\n", "import type { ReactNode } from 'react'\nimport { Link } from 'react-router'\n")
        now = now.replace('/** The terms of service for salons', OUT + '/** The terms of service for salons')
        open(f'{repo}/{TERMS}', 'w', encoding='utf-8').write(now)
        print('written; now the screens (SHOWN), then --check')
        return
    prove(cp, repo, before, found, words, texts, old, gone)


def prove(cp, repo, before, found, words, texts, old, gone):
    bad = {}
    now = {k: json.load(open(f'{repo}/src/i18n/{k[0]}/{k[1]}.json', encoding='utf-8')) for k in old}
    shown = {p: open(f'{repo}/{p}', encoding='utf-8').read() for p in SHOWN}
    for e, (area, key) in texts.items():
        for lang in cp.LANGS:
            text = now[lang, area].get(key)
            if (area, key) in gone:
                if text is not None:
                    bad.setdefault(e, []).append(f'{lang}: the key is still there')
            elif text != words[lang][area][key]:
                bad.setdefault(e, []).append(f'{lang}: another text')
        if (area, key) in gone and any(f"'{area}.{key}'" in s for s in shown.values()):
            bad.setdefault(e, []).append('still on a screen')
    # Nothing else of these files moved
    for (lang, area), texts_before in old.items():
        ours = {k for a, k in texts.values() if a == area}
        a, b = ({k: v for k, v in t.items() if k not in ours} for t in (texts_before, now[lang, area]))
        if a != b:
            bad.setdefault('other', []).append(f'{lang}/{area}: {sorted(k for k in a.keys() | b.keys() if a.get(k) != b.get(k))}')
    for path, orders in SHOWN.items():
        keys = re.findall(r"<(?:li|p)>\{t\('([a-zA-Z.0-9]+)'", shown[path])
        for order in orders:
            i = keys.index(order[0]) if order[0] in keys else -1
            if i < 0 or keys[i:i + len(order)] != order:
                bad.setdefault('order', []).append(f'{path}: {order}')
    # Terms: what a reader sees is the page of before with the entries, read here on its own (not by what wrote it)
    was, is_ = page(cp.git_show(repo, before, TERMS)), page(open(f'{repo}/{TERMS}', encoding='utf-8').read())
    for title in was.keys() | is_.keys():
        left = list(is_.get(title, []))
        for e in [x for x in ENTRIES if PLACE.get(x) == title]:
            pairs = found[e][1]
            if pairs[0][0] == '':
                if left.count(pairs[0][1]) != 1:
                    bad.setdefault(e, []).append(f'there {left.count(pairs[0][1])} times')
                else:
                    left.remove(pairs[0][1])
                continue
            hit = [p for p in was[title] if all(o in p for o, _ in pairs)]
            want = None if e == 'P25' else changed(hit[0], pairs, e)
            if len(hit) != 1 or (want is None and hit[0] in left) or (want is not None and left.count(want) != 1):
                bad.setdefault(e, []).append('not as the entry says')
            elif want is not None:
                left[left.index(want)] = hit[0]
            else:
                left.insert(was[title].index(hit[0]), hit[0])
        if left != was.get(title):
            bad.setdefault('other', []).append(f'Terms, {title!r}: something no entry names')
    t10 = is_[SUBSCRIPTION]
    i = t10.index(found['T10'][1][0][1]) if found['T10'][1][0][1] in t10 else -1
    if i < 0 or not t10[i + 1].startswith('You can change plan in the app'):
        bad.setdefault('T10', []).append('not right before "You can change plan in the app…"')
    for e in ENTRIES:
        what = 'Terms, ' + PLACE[e] if e in PLACE else '.'.join(texts[e]) + (' (deleted, six languages)' if texts[e] in gone else ' (six languages)')
        print(f'{e:4} {"NOT IN: " + "; ".join(bad[e]) if e in bad else "in"}  {what}')
    for e in ('order', 'other'):
        for line in bad.get(e, []):
            print(f'{e}: {line}')
    if bad:
        die(f'{len(bad)} not as they should be')
    print(f'{len(ENTRIES)} of {len(ENTRIES)} entries are in, word for word; nothing else in these files changed since {before}')
