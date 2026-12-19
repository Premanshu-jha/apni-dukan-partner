// The apps' own pieces (src/components/ui.tsx, AppHeader.tsx, Shell.tsx: same classes) and the new ones of this round.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { portrait, scene } from './art.mjs'
export { portrait, scene }
const HERE = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(HERE, '..')
export const REPO = path.resolve(ROOT, '../..')
const CUSTOMER = process.env.CUSTOMER_REPO || '/home/claude/repos/apni-dukan-customer'
export const LANGS = ['en', 'te', 'hi']
/** Only checked, and drawn in screenshots: the pages themselves stay in the three above. Example data is in English here */
export const MORE = ['ta', 'kn', 'mr']

// ---------- words: today's from the apps, new ones from strings/*.json ([en, hi, te]) ----------
const old = { c: {}, p: {} }
for (const lang of [...LANGS, ...MORE]) for (const [app, dir] of [['c', CUSTOMER], ['p', REPO]]) {
  const d = {}
  const at = path.join(dir, 'src/i18n', lang)
  for (const f of fs.readdirSync(at).filter((f) => f.endsWith('.json'))) d[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(at, f), 'utf8'))
  old[app][lang] = d
}
/** new[app][ns.key] = [en, hi, te]. A key starting with "=" in the file changes the words of a key the app already has. */
export const fresh = { c: {}, p: {}, both: {} }
export const changed = new Set()
for (const f of fs.readdirSync(path.join(ROOT, 'strings')).filter((f) => /^\d.*\.json$/.test(f))) {
  for (const [full, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, 'strings', f), 'utf8')))) {
    const replaces = full.startsWith('=')
    const [app, key] = full.replace('=', '').split('/')
    if (!Array.isArray(v) || v.length !== 3 || v.some((x) => !x)) throw new Error(`${f} ${full}: needs [en, hi, te]`)
    if (fresh[app][key]) throw new Error(`${full} twice`)
    const dot = key.indexOf('.')
    for (const a of app === 'both' ? ['c', 'p'] : [app]) {
      const has = old[a].en[key.slice(0, dot)]?.[key.slice(dot + 1)] !== undefined
      if (has !== replaces) throw new Error(`${full}: ${has ? 'already in the app (write "=" to change it)' : 'not in the app'}`)
    }
    if (replaces) changed.add(`${app}/${key}`)
    const vars = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((x, i, a) => a.indexOf(x) === i).sort().join()
    if (vars(v[0]) !== vars(v[1]) || vars(v[0]) !== vars(v[2])) throw new Error(`${full}: placeholders differ`)
    fresh[app][key] = { en: v[0], hi: v[1], te: v[2] }
  }
}
for (const lang of MORE) for (const [id, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, 'strings', lang + '.json'), 'utf8')))) {
  const [app, key] = id.replace(/^customer/, 'c').replace(/^partner/, 'p').split('/')
  if (fresh[app][key]) fresh[app][key][lang] = v
}
export const used = new Set()
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** The same word under another key in the partner app */
const ALSO = [[/^misc\.(clock|day)/, 'day.$1'], [/^misc\.(monthShort)/, 'shop.$1'], [/^misc\.icon/, 'setup.icon'], [/^help\.whatsAppUs$/, 'help.whatsappUs'], [/^ui\.help$/, 'help.button']]
export function words(app, lang) {
  const t = (key, vars = {}) => {
    if (app === 'p') for (const [re, to] of ALSO) if (re.test(key)) { key = key.replace(re, to); break }
    const dot = key.indexOf('.')
    const hit = fresh[app][key] ? app : fresh.both[key] ? 'both' : null
    let v = hit ? fresh[hit][key][lang] : old[app][lang][key.slice(0, dot)]?.[key.slice(dot + 1)]
    if (hit) used.add(`${hit}/${key}`)
    if (v === undefined) throw new Error(`Unknown key ${app}/${key} in ${lang}`)
    if (typeof v === 'object') {
      if (typeof vars.count !== 'number') throw new Error(`${key}: needs count`)
      v = v[new Intl.PluralRules(lang).select(vars.count)] ?? v.other
    }
    // Values come from t() or t.d(), so they are escaped already
    return esc(v).replace(/\{(\w+)\}/g, (_, name) => {
      if (vars[name] === undefined) throw new Error(`${key} (${lang}): {${name}} not filled`)
      return String(vars[name])
    })
  }
  t.lang = lang
  t.app = app
  /** Example data in the reader's script: a long name stays long in every language */
  t.d = (en, hi, te) => esc({ en, hi, te }[lang] ?? en)
  return t
}

// ---------- icons ----------
const ICONS = {
  home: '<path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z"/>',
  bookings: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  you: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.6-3.9 3.7-6.5 7.5-6.5s6.9 2.6 7.5 6.5"/>',
  today: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  salon: '<circle cx="6.5" cy="6.5" r="2.75"/><circle cx="6.5" cy="17.5" r="2.75"/><path d="M8.6 8.3 20 19M8.6 15.7 20 5"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.4 9.2a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.4-2.6 4"/><circle cx="12" cy="17.4" r=".6" fill="currentColor" stroke="none"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
  chat: '<path d="M4 5.5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-4.5 3.5v-3.5H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z"/><path d="M7.5 10h9M7.5 13.5h5.5"/>',
  wa: '<path d="M4 20.500l1.200-4.200A8.500 8.500 0 1 1 8.500 19.300z"/><path d="M9.200 8.500c-.700 3 2.800 6.500 6 6.200l.500-1.700-1.900-1-.900.900a5 5 0 0 1-1.900-1.900l.900-.900-1-1.900z"/>',
  phone: '<path d="M6 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 6 6l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2C11 20 4 13 4 5.5a2 2 0 0 1 2-2z"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6.5L20.500 7"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M9 21h6"/>',
  micoff: '<path d="M15 9.500V6a3 3 0 0 0-5.800-1M9 9v2a3 3 0 0 0 4.500 2.600M5.500 11.500a6.500 6.500 0 0 0 10 5.500M18.500 11.500c0 .900-.200 1.700-.500 2.500M12 18v3M9 21h6M4 4l16 16"/>',
  send: '<path d="M4 12 20 4.500 15.500 20l-4-6.500zM11.500 13.500 20 4.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  checks: '<path d="m2.500 12.500 4 4L15 8M11 15.500l1.500 1L21.500 8"/>',
  play: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>', pause: '<path d="M8.500 6v12M15.500 6v12" stroke-width="3"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',
  trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v6M13.500 10.500v6"/>',
  camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20a1 1 0 0 1 1 1v9.500a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.500" r="3.500"/>',
  image: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.750"/><path d="m4 17 5-4 3.500 2.500L16 12l4.500 4"/>',
  file: '<path d="M6.500 3.500h7l4 4v13h-11zM13.500 3.500v4h4M9 12h6M9 15.500h6"/>',
  video: '<rect x="3" y="6.500" width="12.500" height="11" rx="2"/><path d="m15.500 10.500 5.500-3v9l-5.500-3z"/>',
  wifi: '<path d="M3 9.500a13 13 0 0 1 18 0M6.500 13a8 8 0 0 1 11 0M4 4l16 16"/><circle cx="12" cy="17.500" r="1" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', warn: '<path d="M12 4 2.500 20h19zM12 10v4.500"/><circle cx="12" cy="17.300" r=".7" fill="currentColor" stroke="none"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', pin: '<path d="M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  star: '<path d="m12 3.500 2.700 5.500 6 .9-4.350 4.200 1 6L12 17.300l-5.350 2.800 1-6L3.300 9.900l6-.9z" fill="currentColor"/>',
  people: '<circle cx="8.500" cy="8.500" r="3.250"/><path d="M2.500 19.500c.5-3.500 3-5.500 6-5.500s5.500 2 6 5.500M15.500 5.700a3.250 3.250 0 0 1 0 5.600M17 14.300c2.300.6 4 2.400 4.500 5.200"/>',
  light: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  building: '<path d="M4 20.500V5.500l8-2v17M12 9l8 2v9.500M2.500 20.500h19M7 9h2M7 12.500h2M7 16h2M15 14h2M15 17h2"/>',
  expand: '<path d="M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5"/>', swap: '<path d="M4 8h14l-3.500-3.500M20 16H6l3.500 3.500"/>', flash: '<path d="M13 3 5 13.500h6L10 21l8-10.500h-6z"/>',
  best: '<circle cx="12" cy="9" r="5.500"/><path d="m8.500 13.500-1.500 7 5-2.500 5 2.500-1.500-7M9.800 9.200l1.500 1.500 2.900-3"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  gift: '<rect x="4" y="10" width="16" height="10.500" rx="1.500"/><path d="M3 7h18v3H3zM12 7v13.500M12 7c-4 0-5.500-4-3-4s3 4 3 4 .500-4 3-4 1 4-3 4z"/>',
}
export const icon = (name, size = 22, cls = '') => {
  if (!ICONS[name]) throw new Error(`icon ${name}`)
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.750" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 ${cls}">${ICONS[name]}</svg>`
}
/** A service's own picture, from the app's serviceIcons.ts */
const svcSrc = fs.readFileSync(path.join(REPO, 'src/lib/serviceIcons.ts'), 'utf8')
const svcBody = svcSrc.match(/ICON_DRAWINGS[^=]*= (\{[\s\S]*?\n\})/)[1]
const SVC = new Function(`return ${svcBody}`)()
export const svc = (name, size = 22, cls = 'text-link') =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 ${cls}">${SVC[name].map(([tag, a]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')}</svg>`

// ---------- today's components ----------
export const card = (inner, cls = '') => `<div class="rounded-2xl border border-line bg-surface p-4 ${cls}">${inner}</div>`
const tones = { info: 'border-line bg-raised text-ink', good: 'border-good/40 bg-good/10 text-good', warn: 'border-warn/40 bg-warn/10 text-warn', bad: 'border-bad/40 bg-bad/10 text-bad' }
export const banner = (tone, inner, cls = '') => `<div role="status" class="rounded-xl border px-4 py-3 text-sm ${tones[tone]} ${cls}">${inner}</div>`
/** A note with its icon: the new screens' banner (words stay white; the icon carries the colour) */
export const note = (tone, ic, inner, cls = '') => `<div role="status" class="flex items-start gap-3 rounded-2xl border bg-surface p-4 ${{ good: 'border-good/45', warn: 'border-warn/45', bad: 'border-bad/45', info: 'border-line' }[tone]} ${cls}"><span class="mt-0.5 ${{ good: 'text-good', warn: 'text-warn', bad: 'text-bad', info: 'text-link' }[tone]}">${icon(ic, 22)}</span><div class="flex min-w-0 flex-1 flex-col gap-1 break-words text-sm">${inner}</div></div>`
const variants = {
  primary: 'bg-action text-action-ink font-semibold', secondary: 'bg-raised text-ink border border-line', danger: 'bg-bad/15 text-bad border border-bad/40', ghost: 'text-ink',
  disabled: 'bg-raised text-muted border border-line opacity-60',
}
export const btn = (label, v = 'primary', cls = '', ic = '') => `<button type="button" ${v === 'disabled' ? 'disabled' : ''} class="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-2 text-base leading-tight ${variants[v]} ${cls}">${ic ? icon(ic, 20) : ''}<span class="min-w-0 break-words">${label}</span></button>`
export const link = (label, cls = '') => `<button type="button" class="inline-flex min-h-12 items-center text-left font-semibold text-link underline underline-offset-4 ${cls}">${label}</button>`
const pillTones = { brand: 'bg-brand/15 text-link', good: 'bg-good/15 text-good', warn: 'bg-warn/15 text-warn', bad: 'bg-bad/15 text-bad', muted: 'bg-raised text-muted', accent: 'text-accent ring-[1.5px] ring-accent/55 ring-inset' }
export const pill = (tone, label, cls = '') => `<span class="inline-flex max-w-full rounded-full px-2.5 py-0.5 text-xs font-semibold ${pillTones[tone]} ${cls}">${label}</span>`
export const chip = (label, on = false, cls = '') => `<button type="button" aria-pressed="${on}" class="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl border px-4 text-sm ${on ? 'border-brand bg-brand-deep font-semibold text-brand-deep-ink' : 'border-line bg-surface text-ink'} ${cls}">${label}</button>`
export const sw = (label, hint, on) => `<div class="flex items-center justify-between gap-3"><div class="min-w-0"><p class="font-medium">${label}</p>${hint ? `<p class="text-sm text-muted">${hint}</p>` : ''}</div><button type="button" role="switch" aria-checked="${on}" aria-label="${label}" class="relative h-8 w-14 shrink-0 rounded-full ${on ? 'border border-brand bg-brand' : 'border border-edge bg-raised'}"><span class="absolute top-1 h-6 w-6 rounded-full ${on ? 'left-7 bg-brand-ink' : 'left-1 bg-ink'}"></span></button></div>`
export const field = (label, value = '', { hint = '', ph = '', error = '', type = 'text' } = {}) => `<div class="flex flex-col gap-2"><span class="text-sm font-medium text-muted">${label}</span><div class="flex min-h-12 items-center rounded-xl border bg-surface px-4 text-base ${error ? 'border-bad' : 'border-edge'} ${value ? 'text-ink' : 'text-muted'}" role="textbox" aria-label="${label}"><span class="min-w-0 [overflow-wrap:anywhere]">${value || ph}</span></div>${error ? `<p class="text-sm text-bad">${error}</p>` : hint ? `<p class="text-sm text-muted">${hint}</p>` : ''}</div>`
export const h2 = (s, cls = '') => `<h2 class="font-display text-lg font-semibold break-words ${cls}">${s}</h2>`
export const muted = (s, cls = '') => `<p class="text-sm text-muted ${cls}">${s}</p>`
export const avatar = (kind, cls = 'h-12 w-12') => `<span class="block shrink-0 overflow-hidden rounded-full bg-raised ${cls}">${portrait(kind, 'h-full w-full')}</span>`

const helpPill = (t, dot = false) => { const word = t(t.app === 'c' ? 'ui.help' : 'help.button'); return `<button type="button" data-today class="relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-sm text-link help-pill" aria-label="${word}">${icon('help', 18)}<span class="help-word">${word}</span>${dot ? '<span class="absolute top-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-surface bg-accent"></span>' : ''}</button>` }
const backBtn = (t) => `<button type="button" data-today class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xl" aria-label="${t('common.back')}">←</button>`
const footBar = (f) => `<div data-foot class="mt-auto border-t border-line bg-bg px-4 pt-3 pb-3">${f}</div>`
/** An inner screen: Page in ui.tsx */
export const page = (t, title, body, { footer = '', help = true, back = true, dot = false, mainCls = '' } = {}) =>
  `<div class="flex flex-1 flex-col"><header class="relative z-10 flex min-h-14 items-center gap-1 bg-surface px-1 shadow-bar">${back ? backBtn(t) : ''}<h1 class="min-w-0 flex-1 py-2 font-display text-lg leading-snug font-semibold break-words ${back ? '' : 'px-3'}">${title}</h1>${help ? `<span class="ml-auto shrink-0 pr-1">${helpPill(t, dot)}</span>` : ''}</header><main class="flex flex-1 flex-col gap-4 px-4 py-4 ${mainCls}">${body}</main>${footer ? footBar(footer) : ''}</div>`
/** A tab screen: AppHeader and Shell's tab bar */
export function tabs(t, at, body, { initial = 'A', dot = false, badge = 0 } = {}) {
  const c = t.app === 'c'
  const list = c ? [['home', 'app.tabHome'], ['bookings', 'app.tabBookings'], ['you', 'app.tabProfile']] : [['today', 'app.tabToday'], ['chart', 'dash.tab'], ['bookings', 'app.tabBookings'], ['salon', 'app.tabSalon'], ['you', 'app.tabMore']]
  return `<div class="flex flex-1 flex-col"><header data-today class="relative z-20 flex h-[56px] items-center justify-between gap-[8px] bg-surface px-[12px] shadow-bar"><span class="flex shrink-0 flex-col items-start"><img src="brand/logo-on-dark.svg" alt="Clozest" class="block h-[28px] w-auto"><span class="mt-[2px] font-display text-[10px] leading-none font-medium tracking-wide text-muted ${c ? '' : 'uppercase'}">${c ? 'Near You. For You.' : t('auth.brandPartner')}</span></span>
<span class="flex shrink-0 items-center gap-[4px]"><button type="button" class="inline-flex h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-full border border-line px-[10px] text-link">${icon('globe', 18)}<span class="text-xs font-semibold">${{ en: 'EN', hi: 'हि', te: 'తె', mr: 'म', ta: 'த', kn: 'ಕ' }[t.lang]}</span></button>${helpPill(t, dot)}<button type="button" class="relative flex h-[44px] w-[44px] items-center justify-center rounded-full text-link" aria-label="${c ? t('notifications.messages') : t('notifications.bell')}">${icon('bell')}${badge ? `<span class="absolute top-[2px] right-[2px] min-w-[18px] rounded-full bg-accent px-1 text-center text-[11px] leading-[18px] font-bold text-action-ink">${badge}</span>` : ''}</button><span class="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-brand font-semibold text-brand-ink">${initial}</span></span></header>
<main class="flex flex-1 flex-col gap-4 px-4 pt-3 pb-5">${body}</main><nav data-today class="grid bg-surface px-1 shadow-bar-up" style="grid-template-columns:repeat(${list.length},${c ? 'minmax(0,1fr)' : 'auto'})">${list.map(([ic, k]) => `<span class="flex min-h-14 flex-col items-center justify-center gap-0.5 text-center text-xs leading-tight ${ic === at ? 'font-semibold text-link' : 'text-muted'}">${icon(ic)}<span class="flex flex-col items-center gap-0.5">${t(k)}<span class="h-[3px] w-full rounded-full ${ic === at ? 'bg-link' : 'bg-transparent'}"></span></span></span>`).join('')}</nav></div>`
}
/** A sheet that slides up over a screen (Sheet in ui.tsx) */
export const sheet = (under, title, body, { close = '' } = {}) =>
  `<div class="relative flex flex-1 flex-col justify-end"><div class="absolute inset-0 flex flex-col overflow-hidden" aria-hidden="true" data-under>${under}</div><div class="absolute inset-0 z-20 bg-scrim/75"></div><div role="dialog" class="relative z-30 mt-24 rounded-t-3xl border-t border-line bg-surface p-5"><div class="mb-3 flex items-start justify-between gap-2"><h2 class="min-w-0 pt-1 font-display text-lg leading-snug font-semibold break-words">${title}</h2>${close ? `<button type="button" aria-label="${close}" class="-mt-1 -mr-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-muted">${icon('x')}</button>` : ''}</div>${body}</div></div>`
/** A row that opens something: LinkRow with its picture */
export const row = (ic, title, sub = '', { right = '', cls = '' } = {}) => `<button type="button" class="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left ${cls}">${ic ? `<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-raised text-link">${ic}</span>` : ''}<span class="flex min-w-0 flex-1 flex-col gap-0.5 break-words"><span class="font-semibold">${title}</span>${sub ? `<span class="text-sm text-muted">${sub}</span>` : ''}</span>${right || `<span aria-hidden="true" class="text-xl text-muted">›</span>`}</button>`
/** The square tick of a list one can select */
export const tick = (on, part = false) => `<span aria-hidden="true" class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${on || part ? 'border-brand bg-brand text-brand-ink' : 'border-edge bg-bg'}">${on ? icon('check', 18) : part ? '<span class="h-[3px] w-3 rounded bg-brand-ink"></span>' : ''}</span>`
/** The corner mark of a picked picture card */
export const mark = `<span class="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-brand-ink shadow-lg">${icon('check', 18)}</span>`

// ---------- the screens ----------
export const screens = []
/** frame: phone (default) or wide (the admin website on a laptop) */
export const screen = (area, id, app, name, why, draw, { frame = 'phone', langs = LANGS, later = false } = {}) => {
  if (screens.some((s) => s.id === id)) throw new Error(`screen ${id} twice`)
  screens.push({ area, id, app, name, why, draw, frame, langs, later })
}
