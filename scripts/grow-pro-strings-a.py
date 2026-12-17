"""Copy stream A's new strings from the design (design/features/strings/<lang>.json, 7479d12) into the app's
src/i18n/<lang>/<ns>.json, by line insertion after an anchor key (the old walk-in tick keys are replaced in place).
Fails loudly on a missing key or anchor. Usage: python3 strings.py <design strings dir> <app i18n dir>"""
import json, sys

design, app = sys.argv[1], sys.argv[2]
PLAN = {
    'day': ('walkInWhatsappOk', ['walkInWhatsappOk', 'walkInWhatsappHint'], [
        'walkInWaOk', 'walkInWaHint', 'walkInWaFrom', 'walkInWaUsedUp', 'walkInWaStopped', 'walkInWaAlready',
        'walkInWaOld', 'walkInBirthday', 'walkInBirthdayMonth', 'walkInBirthdayDay', 'walkInBirthdayHint',
        'walkInBirthdayLeap', 'walkInBirthdayKnown', 'walkInKeptWa']),
    'customers': ('noPhoneOnline', [], [
        'waLabel', 'waYes', 'waYesOld', 'waNo', 'waStopped', 'birthdayLabel', 'birthdayNone', 'birthdayAdd',
        'birthdayRemove', 'birthdayNeedsYes', 'birthdayOnline', 'birthdayWished', 'birthdaySheetTitle']),
    'setup': ('returnHint', [], ['returnHintWa', 'returnHintOwnGap']),
    'plans': ('fSupport', [], ['fWhatsApp', 'waUsed', 'waUsedUp']),
}
for lang in ['en', 'hi', 'te', 'ta', 'kn', 'mr']:
    src = json.load(open(f'{design}/{lang}.json', encoding='utf-8'))
    for ns, (anchor, drop, keys) in PLAN.items():
        path = f'{app}/{lang}/{ns}.json'
        lines = open(path, encoding='utf-8').read().split('\n')
        have = json.loads('\n'.join(lines))
        for k in keys:
            if k not in src[ns]:
                sys.exit(f'{lang}: {ns}.{k} missing in the design')
            if k in have:
                sys.exit(f'{lang}: {ns}.{k} already in the app')
        at = [i for i, l in enumerate(lines) if l.startswith(f'  "{anchor}": ')]
        if len(at) != 1:
            sys.exit(f'{lang}: anchor {ns}.{anchor} not found once')
        i = at[0]
        new = [f'  {json.dumps(k, ensure_ascii=False)}: {json.dumps(src[ns][k], ensure_ascii=False)},' for k in keys]
        if drop:
            # Replace the dropped lines (they are the anchor and the line after it)
            for j, k in enumerate(drop):
                if not lines[i + j].startswith(f'  "{k}": '):
                    sys.exit(f'{lang}: {ns}.{k} not where expected')
            lines[i:i + len(drop)] = new
        else:
            if not lines[i].endswith(','):
                sys.exit(f'{lang}: anchor {ns}.{anchor} is the last key')
            lines[i + 1:i + 1] = new
        text = '\n'.join(lines)
        out = json.loads(text)
        for k in drop:
            assert k not in out
        for k in keys:
            assert out[k] == src[ns][k], (lang, ns, k)
        open(path, 'w', encoding='utf-8').write(text)
print('ok')
