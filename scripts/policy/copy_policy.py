#!/usr/bin/env python3
"""Copy the policy "After" texts into the partner and customer apps, and check the English-only pages.

Sources: docs/policy/drafts.md (English, before/after; partner design/policy-plans) and docs/policy/drafts-i18n.md
(6 languages; design/policy-plans, or its i18n branch while Lakshmi's update is not merged back). Fails loudly on: an unknown or duplicate key, a "Before" that doesn't match the live
file (i18n JSON on the branch's base, and Terms/Refunds on origin/main), an i18n English "After" that differs from
drafts.md, a placeholder set that differs from English, "1999" without its comma, a missing language, or a
Terms/Refunds section whose text on the branch is not exactly the draft's After.

Usage: copy_policy.py <drafts-i18n.md> <drafts.md> <partner repo> <customer repo> [--check] [--day <partner ref>]
  --check   change nothing; verify the files already hold the After texts
  --refresh copy a newer draft round over the branch's earlier copy (each Before held against origin/main)
  --day REF also check day.json's walk-in keys on that partner ref (they ship with Grow/Pro #86, not here)

The words of 27 December 2026 came in another form and replace some of those above (privacy.customers, privacy.keepClose,
auth.agreePoint2, the terms): copy_policy.py --final …, see final_words.py. From then on that is the check to run for the partner app.
"""
import json
import re
import subprocess
import sys

LANGS = ['en', 'te', 'hi', 'ta', 'kn', 'mr']
PH = re.compile(r'\{\w+\}')
REFRESH = '--refresh' in sys.argv  # re-copy a newer draft over this branch's earlier copy
PENDING = []  # every file is written only once every check has passed


def die(msg):
    sys.exit('FAIL: ' + msg)


# ---------------------------------------------------------------- drafts-i18n.md

def parse_i18n_all(path):
    return parse_i18n(path, all_sections=True)


def parse_i18n(path, all_sections=False):
    out, app, cur = {}, None, None
    for line in open(path, encoding='utf-8'):
        line = line.rstrip('\n')
        if line.startswith('## '):
            app = line[3:].strip()
            continue
        m = re.match(r'^### `([^`]+)` · `([^`]+)`', line)
        if m:
            cur = (app, m.group(1), m.group(2))
            if cur in out:
                die(f'duplicate section {cur}')
            out[cur] = {}
            continue
        if cur and line.startswith('| ') and not line.startswith('| Language') and not line.startswith('|---'):
            cells = line[2:-2].split(' | ')
            if len(cells) != 3:
                die(f'{cur}: row without 3 cells: {line[:80]}')
            lang, before, after = cells
            if lang not in LANGS:
                die(f'{cur}: unknown language {lang}')
            if lang in out[cur]:
                die(f'{cur}: {lang} twice')
            out[cur][lang] = (None if before == '—' else before, after)
    if all_sections:
        return out
    # Only the apps' keys are copied here; the backend's templates and notices are checked by their own owners
    out = {k: v for k, v in out.items() if k[0] in ('Partner app', 'Customer app')}
    for k, v in out.items():
        if sorted(v) != sorted(LANGS):
            die(f'{k}: languages {sorted(v)}')
        ph = set(PH.findall(v['en'][1]))
        for lang, (before, after) in v.items():
            if set(PH.findall(after)) != ph:
                die(f'{k} {lang}: placeholders {set(PH.findall(after))} != en {ph}')
            if re.search(r'(?<![\d,])1999', after):
                die(f'{k} {lang}: 1999 without the comma')
            if '…' in after or 'TODO' in after or not after.strip():
                die(f'{k} {lang}: After is not a full text')
    return out


def get(table, app, file, key):
    hits = [v for (a, f, k), v in table.items() if a == app and f == file and (k == key or k.startswith(key + ' '))]
    if len(hits) != 1:
        die(f'{app} {file} {key}: {len(hits)} drafts')
    return hits[0]


# ---------------------------------------------------------------- drafts.md

class Md:
    def __init__(self, path):
        self.lines = open(path, encoding='utf-8').read().split('\n')

    def at(self, heading):
        hits = [i for i, l in enumerate(self.lines) if heading in l]
        if len(hits) != 1:
            die(f'drafts.md: {heading!r} found {len(hits)} times')
        return hits[0]

    def quote(self, heading, n=0):
        """The n-th blockquote after the line holding `heading`, as its lines."""
        i, found = self.at(heading) + 1, -1
        while True:
            while i < len(self.lines) and not self.lines[i].startswith('>'):
                if self.lines[i].startswith('### ') or self.lines[i].startswith('## '):
                    die(f'drafts.md: blockquote {n} after {heading!r} not in its section')
                i += 1
            quote = []
            while i < len(self.lines) and self.lines[i].startswith('>'):
                quote.append(self.lines[i][1:].strip())
                i += 1
            found += 1
            if found == n:
                return quote

    def table_after(self, key):
        hits = [l for l in self.lines if l.startswith(f'| `{key}`')]
        if len(hits) != 1:
            die(f'drafts.md: table row {key} found {len(hits)} times')
        return hits[0][2:-2].split(' | ')[2]

    def has(self, heading):
        """Whether the line holding `heading` is there (once)."""
        return sum(heading in l for l in self.lines) == 1

    def text(self, heading, n=0):
        return ' '.join(items(self.quote(heading, n)))


def items(quote):
    out, cur = [], None
    for l in quote:
        if l.startswith('- '):
            if cur is not None:
                out.append(cur)
            cur = l[2:]
        elif l == '':
            if cur is not None:
                out.append(cur)
            cur = None
        else:
            cur = l if cur is None else cur + ' ' + l
    if cur is not None:
        out.append(cur)
    return [re.sub(r'\*\*', '', x).strip() for x in out]


# ---------------------------------------------------------------- JSON files, edited line by line

def before_is_earlier_round(path, key, before):
    """A later draft round may name the earlier round's After as its Before: accepted only when this branch held
    exactly that text in one of its own commits since origin/main (an earlier copy of ours, never anything else)."""
    repo, rel = path.split('/src/i18n/')
    f = 'src/i18n/' + rel
    commits = subprocess.run(['git', '-C', repo, 'log', '--format=%H', 'origin/main..HEAD', '--', f], check=True,
                             capture_output=True, text=True).stdout.split()
    for c in commits:
        try:
            if json.loads(git_show(repo, c, f)).get(key) == before:
                return True
        except subprocess.CalledProcessError:
            continue
    return False


def jstr(s):
    return json.dumps(s, ensure_ascii=False)


class JsonFile:
    def __init__(self, path):
        self.path = path
        self.lines = open(path, encoding='utf-8').read().split('\n')
        json.loads('\n'.join(self.lines))

    def _find(self, key):
        hits = [i for i, l in enumerate(self.lines) if l.startswith(f'  {jstr(key)}: ')]
        if len(hits) != 1:
            die(f'{self.path}: key {key} found {len(hits)} times')
        return hits[0]

    def value(self, key):
        return json.loads('{' + self.lines[self._find(key)].rstrip(',') + '}')[key]

    def base_value(self, key):
        """The key's text on origin/main (the live app), read from the file's own repo."""
        repo, rel = self.path.split('/src/i18n/')
        return json.loads(git_show(repo, 'origin/main', 'src/i18n/' + rel)).get(key)

    def has(self, key):
        return any(l.startswith(f'  {jstr(key)}: ') for l in self.lines)

    def replace(self, key, before, after, check):
        live = self.value(key)
        if check:
            if live != after:
                die(f'{self.path}: {key} is not the After\n  file:  {live}\n  after: {after}')
            main = self.base_value(key)
            if main != before and not (before_is_earlier_round(self.path, key, before)):
                die(f'{self.path}: {key} Before does not match origin/main\n  main:   {main}\n  before: {before}')
            return
        if REFRESH:
            # A newer draft round over this branch's earlier copy: its Before is either the live app's text
            # (origin/main) or the branch's earlier After; anything else fails
            main = self.base_value(key)
            if before not in (main, live):
                die(f'{self.path}: {key} Before is neither origin/main nor the branch\n  main:   {main}\n  branch: {live}\n  before: {before}')
        elif live != before:
            die(f'{self.path}: {key} Before does not match the live text\n  live:   {live}\n  before: {before}')
        i = self._find(key)
        comma = ',' if self.lines[i].endswith(',') else ''
        self.lines[i] = f'  {jstr(key)}: {jstr(after)}{comma}'

    def insert_after(self, anchor, key, value, check):
        if check:
            if self.value(key) != value:
                die(f'{self.path}: {key} is not the After')
            if self.base_value(key) is not None:
                die(f'{self.path}: new key {key} already exists on origin/main')
            return
        if self.has(key):
            if not REFRESH:
                die(f'{self.path}: new key {key} already exists')
            if self.base_value(key) is not None:
                die(f'{self.path}: new key {key} already exists on origin/main')
            i = self._find(key)
            comma = ',' if self.lines[i].endswith(',') else ''
            self.lines[i] = f'  {jstr(key)}: {jstr(value)}{comma}'
            return
        i = self._find(anchor)
        if self.lines[i].endswith(','):
            comma = ','
        else:
            self.lines[i] += ','
            comma = ''
        self.lines.insert(i + 1, f'  {jstr(key)}: {jstr(value)}{comma}')

    def save(self, check):
        text = '\n'.join(self.lines)
        json.loads(text)
        if not check:
            open(self.path, 'w', encoding='utf-8').write(text)


def apply(table, repo, app, edits, check):
    files = {}
    for lang in LANGS:
        for (file, key, draft_key, anchor) in edits:
            dfile, dkey = draft_key if isinstance(draft_key, tuple) else (file, draft_key or key)
            before, after = get(table, app, dfile, dkey)[lang]
            path = f'{repo}/src/i18n/{lang}/{file}'
            jf = files.setdefault(path, JsonFile(path))
            if anchor is None:
                if before is None:
                    die(f'{key}: a replaced key without a Before')
                jf.replace(key, before, after, check)
            else:
                if before is not None:
                    # a key new on this branch whose later round names the earlier round's text as its Before
                    if not (REFRESH or check):
                        die(f'{key}: a new key with a Before')
                    if jf.base_value(key) is not None:
                        die(f'{jf.path}: {key} is new, but it exists on origin/main')
                    if check:
                        if not before_is_earlier_round(jf.path, key, before):
                            die(f'{jf.path}: {key} Before is not this branch\'s earlier text')
                    elif jf.value(key) != before and jf.value(key) != after:
                        die(f'{jf.path}: {key} Before is not the branch\'s text\n  branch: {jf.value(key)}\n  before: {before}')
                jf.insert_after(anchor, key, after, check)
    PENDING.extend(files.values())
    return sorted(files)


# ---------------------------------------------------------------- English-only pages (TSX)

def git_show(repo, ref, path):
    return subprocess.run(['git', '-C', repo, 'show', f'{ref}:{path}'], check=True, capture_output=True,
                          text=True).stdout


def tsx_section(src, title, tag):
    """The <li> or <p> texts of one <Section title="...">, as a reader sees them."""
    m = re.search(r'<Section title="' + re.escape(title) + r'">(.*?)</Section>', src, re.S)
    if not m:
        die(f'TSX: section {title!r} not found')
    body = m.group(1)
    out = []
    for raw in re.findall(rf'<{tag}(?:\s[^>]*)?>(.*?)</{tag}>', body, re.S):
        s = raw.replace("{' '}", ' ')
        s = re.sub(r"₹\{planPrice\('(\w+)'\)\}", lambda mm: '₹' + {'start': '499', 'grow': '999', 'pro': '1,999'}[mm.group(1)], s)
        s = re.sub(r'₹\s+\{planPrice', '₹{planPrice', s)
        s = re.sub(r"₹\{planPrice\('(\w+)'\)\}", lambda mm: '₹' + {'start': '499', 'grow': '999', 'pro': '1,999'}[mm.group(1)], s)
        s = s.replace('{BUSINESS.trialDays}', '{trialDays}').replace('{BUSINESS.salonPricePerMonth}', '{salonPricePerMonth}')
        s = s.replace('{BUSINESS.brand}', 'Clozest')
        s = re.sub(r'<[^>]+>', '', s)
        s = re.sub(r'\s+', ' ', s).strip()
        s = s.replace('₹ ', '₹').replace(' ,', ',').replace(' .', '.')
        out.append(s)
    return out


def replaced(main, befores, afters, added):
    """The list a page's section should hold: main's, each Before replaced by its After (same place), then the added
    lines. A Before that isn't one of main's items, or Befores and Afters of different counts: (None, why)."""
    if len(befores) != len(afters):
        return None, f'{len(befores)} Before items but {len(afters)} After items'
    out = list(main)
    for b, a in zip(befores, afters):
        if b not in out:
            return None, f'a Before is not on origin/main: {b}'
        out[out.index(b)] = a
    return out + list(added), None


def check_pages(md, partner, check_only):
    base = lambda p: git_show(partner, 'origin/main', p)
    now = lambda p: open(f'{partner}/{p}', encoding='utf-8').read()
    T, R = 'src/features/legal/Terms.tsx', 'src/features/legal/Refunds.tsx'
    problems = []

    def same(what, got, want):
        if got != want:
            problems.append(f'{what}\n  file:  {got}\n  draft: {want}')

    # Terms, "The subscription": Before = main's whole list; After = the branch's whole list
    same('Terms subscription Before (main)', tsx_section(base(T), 'The subscription', 'li'),
         items(md.quote('### 2.2 Terms of service', 0)))
    same('Terms subscription After', tsx_section(now(T), 'The subscription', 'li'),
         items(md.quote('### 2.2 Terms of service', 1)))
    # Terms, "Customers and bookings": main's list plus the one new line at the end
    new_line = items(md.quote('Same page, new line under "Customers and bookings"'))
    same('Terms customers', tsx_section(now(T), 'Customers and bookings', 'li'),
         tsx_section(base(T), 'Customers and bookings', 'li') + new_line)
    # Refunds
    same('Refunds monthly Before (main)', tsx_section(base(R), 'The monthly subscription', 'p'),
         items(md.quote('**"The monthly subscription"** — Before', 0)))
    same('Refunds monthly After', tsx_section(now(R), 'The monthly subscription', 'p'),
         items(md.quote('**"The monthly subscription"** — Before', 1)))
    same('Refunds Changing plan', tsx_section(now(R), 'Changing plan', 'li'),
         items(md.quote('**New section "Changing plan"**')))
    before_refunds = items(md.quote('**"Refunds"** — Before', 0))
    main_refunds = tsx_section(base(R), 'Refunds', 'p')
    same('Refunds Before (main)', main_refunds[:len(before_refunds)], before_refunds)
    after_refunds = items(md.quote('**"Refunds"** — Before', 1))
    same('Refunds After', tsx_section(now(R), 'Refunds', 'p'), after_refunds + main_refunds[len(before_refunds):])
    # "Cancelling": main's list, each item a later round changed replaced by its After (drafts.md's
    # **"Cancelling"** — Before / After, item for item), plus the line added at the end (F6); nothing else differs
    changed = md.has('**"Cancelling"** — Before')
    befores = items(md.quote('**"Cancelling"** — Before', 0)) if changed else []
    afters = items(md.quote('**"Cancelling"** — Before', 1)) if changed else []
    added = items(md.quote('**"Cancelling"**, one line added')) if md.has('**"Cancelling"**, one line added') else []
    want, why = replaced(tsx_section(base(R), 'Cancelling', 'li'), befores, afters, added)
    if why:
        problems.append(f'Refunds Cancelling: {why}')
    else:
        same('Refunds Cancelling', tsx_section(now(R), 'Cancelling', 'li'), want)
    if problems:
        die('English pages:\n' + '\n'.join(problems))


# ---------------------------------------------------------------- main

# The partner app's keys the drafts hold: (file, key, the draft's own key, the key a new one stands after).
# About's price sentence (`priceLine`) is two texts since 27 Dec 2026: `priceFree` ("Free for {days} days…") and
# `priceThen` ("Then, for one salon:"); the plans and their prices between them come from the app, not from a text.
PARTNER_EDITS = [
    ('about.json', 'priceFree', None, 'priceTitle'),
    ('about.json', 'priceThen', None, 'priceFree'),
    ('about.json', 'priceNoGst', None, None),
    ('about.json', 'priceChange', None, 'priceCancel'),
    ('privacy.json', 'customers', None, None),
    ('privacy.json', 'keepClose', None, None),
    ('privacy.json', 'ownerSees', None, 'collectSalon'),
    ('privacy.json', 'shareWhatsApp', None, None),
    ('privacy.json', 'keepLocked', None, None),
    ('auth.json', 'agreePoint2', None, None),
]


def main():
    if '--final' in sys.argv:
        import final_words
        final_words.run(sys.modules[__name__], [a for a in sys.argv[1:] if a != '--final'], '--check' in sys.argv)
        return
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    i18n_md, md_path, partner, customer = args[:4]
    check = '--check' in sys.argv
    day_ref = sys.argv[sys.argv.index('--day') + 1] if '--day' in sys.argv else None
    md = Md(md_path)
    if '--pages-only' in sys.argv:
        check_pages(md, partner, check)
        print('Terms and Refunds match the drafts (Before on origin/main, After on the branch)')
        return
    t = parse_i18n(i18n_md)

    # The English of every i18n draft is drafts.md's After (a stale drafts-i18n.md fails here)
    en = lambda app, f, k: get(t, app, f, k)['en'][1]
    want = {
        ('Partner app', 'about.json', 'priceFree'): md.table_after('priceFree'),
        ('Partner app', 'about.json', 'priceThen'): md.table_after('priceThen'),
        ('Partner app', 'about.json', 'priceNoGst'): md.table_after('priceNoGst'),
        ('Partner app', 'about.json', 'priceChange'): md.table_after('priceChange'),
        ('Partner app', 'privacy.json', 'customers'): md.text('**`privacy.json` `customers`**', 1),
        ('Partner app', 'privacy.json', 'keepClose'): md.text('**`privacy.json` `keepClose`**', 1),
        ('Partner app', 'privacy.json', 'ownerSees'): md.text('new key `ownerSees`', 0),
        ('Partner app', 'privacy.json', 'shareWhatsApp'): md.text('**`privacy.json` `shareWhatsApp`**', 1),
        ('Partner app', 'privacy.json', 'keepLocked'): md.text('**`privacy.json` `keepLocked`**', 1),
        ('Partner app', 'auth.json', 'agreePoint2'): md.text('**`auth.json` `agreePoint2`** (partner)', 1),
        ('Partner app', 'day.json', 'walkInWaOk'): md.table_after('walkInWaOk'),
        ('Partner app', 'day.json', 'walkInWaHint'): md.table_after('walkInWaHint'),
        # walkInBirthday is gone: walk-ins' birthdays aren't asked or kept (21 Dec 2026, backend V270)
        ('Customer app', 'privacy.json', 'why2'): md.text('**`why2`** — Before', 1),
        ('Customer app', 'privacy.json', 'collectBirthday'): md.text('**New key `collectBirthday`**', 0),
        ('Customer app', 'privacy.json', 'keepDelete'): md.text('**`keepDelete`** — Before', 1),
        ('Customer app', 'auth.json', 'agreePoint2'): md.text('**Customer `auth.json` `agreePoint2`**', 1),
    }
    walk = items(md.quote('**New section for walk-ins**', 0)) + items(md.quote('**New section for walk-ins**', 1))
    want[('Customer app', 'privacy.json', 'walkInTitle')] = walk[0]
    for n in (1, 2, 3):
        want[('Customer app', 'privacy.json', f'walkIn{n}')] = walk[n]
    line = re.search(r'asks for\): "([^"]+)"', ' '.join(md.lines[md.at('**The booking screen**'):md.at('**The booking screen**') + 3]))
    want[('Customer app', 'booking screen (new key; file chosen by the developer)', 'the booking-screen line')] = line.group(1)
    prof = ' '.join(md.lines[md.at('**The birthday field in the profile**'):md.at('**The birthday field in the profile**') + 5])
    want[('Customer app', 'profile.json', 'birthday label')] = re.search(r'Label: "([^"]+)"', prof).group(1)
    want[('Customer app', 'profile.json', 'birthday line')] = re.sub(r'\s+', ' ', re.search(r'Line under it: "([^"]+)"', prof).group(1))
    stale = []
    for (app, f, k), w in want.items():
        got = en(app, f, k)
        w = w.rstrip('…').rstrip(': ').strip() if w.endswith('…') else w
        ok = got == w or (want_partial(app, f, k) and got.startswith(w))
        if not ok:
            stale.append(f'{app} {f} {k}\n  i18n en: {got}\n  drafts:  {w}')
    if stale:
        die('drafts-i18n.md English is not drafts.md\'s After:\n' + '\n'.join(stale))

    changed = apply(t, partner, 'Partner app', PARTNER_EDITS, check)
    changed += apply(t, customer, 'Customer app', [
        ('privacy.json', 'why2', None, None),
        ('privacy.json', 'collectBirthday', None, 'collectBookings'),
        ('privacy.json', 'keepDelete', None, None),
        ('privacy.json', 'walkInTitle', None, 'keepLog'),
        ('privacy.json', 'walkIn1', None, 'walkInTitle'),
        ('privacy.json', 'walkIn2', None, 'walkIn1'),
        ('privacy.json', 'walkIn3', None, 'walkIn2'),
        ('auth.json', 'agreePoint2', None, None),
        ('salon.json', 'salonSeesYou', ('booking screen (new key; file chosen by the developer)', 'the booking-screen line'), 'payAtSalon'),
        ('profile.json', 'birthdayLabel', 'birthday label', 'verify'),
        ('profile.json', 'birthdayLine', 'birthday line', 'birthdayLabel'),
    ], check)
    check_pages(md, partner, check)
    for jf in PENDING:
        jf.save(check)

    if day_ref:
        bad = []
        for lang in LANGS:
            live = json.loads(git_show(partner, day_ref, f'src/i18n/{lang}/day.json'))
            for k in ('walkInWaOk', 'walkInWaHint'):
                a = get(t, 'Partner app', 'day.json', k)[lang][1]
                if live.get(k) != a:
                    bad.append(f'{lang} {k}\n  {day_ref}: {live.get(k)}\n  draft: {a}')
        print(f'day.json on {day_ref}: ' + ('matches the drafts in all six languages' if not bad else 'DIFFERS:\n' + '\n'.join(bad)))
        # loyalty.terms ships on the Grow/Pro branch (Kavya's), not here: checked on that ref, never copied
        raw = parse_i18n_all(i18n_md)
        hits = [v for (a, f, k), v in raw.items() if f.startswith('loyalty.json') and k == 'terms']
        if len(hits) != 1:
            die(f'loyalty.terms: {len(hits)} drafts')
        bad = []
        for lang in LANGS:
            live = json.loads(git_show(partner, day_ref, f'src/i18n/{lang}/loyalty.json')).get('terms')
            if live != hits[0][lang][1]:
                bad.append(f'{lang}\n  {day_ref}: {live}\n  draft: {hits[0][lang][1]}')
        print(f'loyalty.terms on {day_ref}: ' + ('matches the drafts in all six languages' if not bad else 'DIFFERS:\n' + '\n'.join(bad)))
        if bad:
            sys.exit(1)

    print(('checked ' if check else 'wrote ') + str(len(changed)) + ' files; Terms and Refunds match the drafts')
    for f in changed:
        print(' ', f)


def want_partial(app, f, k):
    """drafts.md gives only the first sentence (or part) of these; the i18n row holds the whole string."""
    return (f, k) in {('privacy.json', 'keepClose'), ('privacy.json', 'shareWhatsApp'), ('privacy.json', 'keepDelete')}


if __name__ == '__main__':
    main()
