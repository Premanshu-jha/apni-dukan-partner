// Grow and Pro features round (Riya, product designer): builds design/features/all.html and its screenshots.
//
// This branch has partner main 2ca86ba merged in (checked below), so every app word comes from the branch's own
// src/i18n/<lang>/*.json, i.e. fresh main. Also used: the plans round's new words (design/plans/strings on 67cffe5,
// read with `git show`) and this round's new words (design/features/strings/<lang>.json). The lookup fails loudly: an
// unknown key, a new key that clashes with an existing one, a key missing in a language drawn, or a {placeholder}
// left unfilled stops the build. Classes are the app's own Tailwind classes (src/components/ui.tsx and the screens
// named in each note), compiled with the app's theme (src/index.css), so the screens look like today's partner app.
//
// Run (tools: tailwindcss@4, @tailwindcss/cli@4, playwright-core, @fontsource/poppins, @fontsource/noto-sans-telugu,
// @fontsource/noto-sans-devanagari, @fontsource/noto-sans-tamil, @fontsource/noto-sans-kannada installed in a folder outside the repo; commit 67cffe5 fetched):
//   FEATURES_TOOLS=/home/claude/riya-tools CHROME=/usr/bin/google-chrome node design/features/build.mjs [--no-shots]
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '../..')
const TOOLS = process.env.FEATURES_TOOLS
if (!TOOLS) throw new Error('Set FEATURES_TOOLS to the folder with the build tools (see the top of this file)')
const MAIN = '2ca86ba4f8bc901974f753c39ba4167e7309b9bb'
const PLANS_DESIGN = '67cffe5b8847eb862f009fc41b753a2e7a63f7e4'
const LANGS = ['en', 'te', 'hi', 'ta', 'kn', 'mr']
const WIDTHS = [360, 390, 412]

// Fresh main: the branch must contain main 2ca86ba, and src/ must be exactly main's (only docs and design differ)
execFileSync('git', ['-C', REPO, 'merge-base', '--is-ancestor', MAIN, 'HEAD'])
const srcDiff = execFileSync('git', ['-C', REPO, 'diff', '--name-only', MAIN, '--', 'src'], { encoding: 'utf8' }).trim()
if (srcDiff) throw new Error(`src/ differs from main ${MAIN}: ${srcDiff}`)

// ---------- words ----------
const dicts = {}
for (const lang of LANGS) {
  const d = {}
  const dir = path.join(REPO, 'src/i18n', lang)
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) d[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  // The plans round's new words (not on main yet): the same value as main is fine (already merged), another is not
  const plans = JSON.parse(execFileSync('git', ['-C', REPO, 'show', `${PLANS_DESIGN}:design/plans/strings/${lang}.json`], { encoding: 'utf8' }))
  for (const [ns, keys] of Object.entries(plans)) {
    d[ns] ??= {}
    for (const [k, v] of Object.entries(keys)) {
      if (d[ns][k] !== undefined && JSON.stringify(d[ns][k]) !== JSON.stringify(v)) throw new Error(`Plans key ${ns}.${k} (${lang}) differs from main`)
      d[ns][k] = v
    }
  }
  const added = JSON.parse(fs.readFileSync(path.join(HERE, 'strings', `${lang}.json`), 'utf8'))
  for (const [ns, keys] of Object.entries(added)) {
    d[ns] ??= {}
    for (const [k, v] of Object.entries(keys)) {
      if (d[ns][k] !== undefined) throw new Error(`New key ${ns}.${k} (${lang}) clashes with an existing key`)
      d[ns][k] = v
    }
  }
  dicts[lang] = d
}
const used = new Set()
function tr(lang, key, vars = {}) {
  const dot = key.indexOf('.')
  let v = dicts[lang][key.slice(0, dot)]?.[key.slice(dot + 1)]
  if (v === undefined) throw new Error(`Unknown key ${key} in ${lang}`)
  used.add(key)
  if (typeof v === 'object') {
    const n = vars.count
    if (typeof n !== 'number') throw new Error(`${key} is a plural: needs count`)
    v = v[new Intl.PluralRules(lang).select(n)] ?? v.other
  }
  return v.replace(/\{(\w+)\}/g, (whole, name) => {
    if (vars[name] === undefined) throw new Error(`${key} (${lang}): {${name}} not filled`)
    return String(vars[name])
  })
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// ---------- the example salon (made up) ----------
// Today: Thursday 17 Dec 2026, India time. This week: Mon 14 – Sun 20 Dec.
const PHONE = '+91 63016 47629' // BUSINESS.phone (src/lib/business.ts:33): the one WhatsApp number
const CAP = { GROW: 150, PRO: 300 } // F1, decided 17 Dec 2026
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const at6 = (date) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 6))
}
/** dayLabel (src/lib/ist.ts): "Wed 17 Dec"; another language: Intl with Latin digits, as `local` */
function dayShort(lang, date) {
  if (lang === 'en') {
    const a = at6(date)
    return `${a.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })} ${a.getUTCDate()} ${MONTHS[a.getUTCMonth()]}`
  }
  return new Intl.DateTimeFormat(`${lang}-IN-u-nu-latn`, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(at6(date))
}
/** fullDate (src/lib/ist.ts): "17 Dec 2026" */
function fullDate(L, lang, date) {
  const [y, m, d] = date.split('-').map(Number)
  if (lang === 'en') return at6(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return `${L('shop.dayMonth', { day: d, month: L(`shop.monthShort${MONTHS[m - 1]}`) })} ${y}`
}
/** A birthday: day and month only, never the year */
const dayMonth = (L, d, m) => L('shop.dayMonth', { day: d, month: L(`shop.monthShort${MONTHS[m - 1]}`) })
/** clock12 (src/lib/ist.ts) */
function clock(L, hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  const time = `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')}`
  return h >= 12 ? L('day.clockPm', { time }) : L('day.clockAm', { time })
}
/** rupees (src/lib/money.ts) */
const rupees = (r) => `₹${r.toLocaleString('en-IN')}`
const duration = (L, min) => (min < 60 ? L('day.durationMin', { minutes: min }) : min % 60 ? L('day.durationHoursMin', { hours: Math.floor(min / 60), minutes: min % 60 }) : L('day.durationHours', { hours: min / 60 }))

// ---------- the app's pieces (src/components/ui.tsx, same classes) ----------
const card = (inner, cls = '') => `<div class="rounded-2xl border border-line bg-surface p-4 ${cls}">${inner}</div>`
const tones = { info: 'border-line bg-raised text-ink', good: 'border-good/40 bg-good/10 text-good', warn: 'border-warn/40 bg-warn/10 text-warn', bad: 'border-bad/40 bg-bad/10 text-bad' }
const banner = (tone, inner) => `<div role="${tone === 'bad' ? 'alert' : 'status'}" class="rounded-xl border px-4 py-3 text-sm ${tones[tone]}">${inner}</div>`
const variants = {
  primary: 'bg-action text-action-ink font-semibold',
  secondary: 'bg-raised text-ink border border-line',
  danger: 'bg-bad text-white font-semibold',
}
const button = (label, v = 'primary', cls = '') =>
  `<button type="button" class="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base ${variants[v]} ${cls}">${esc(label)}</button>`
const pillTones = { brand: 'bg-brand/15 text-link', good: 'bg-good/15 text-good', warn: 'bg-warn/15 text-warn', muted: 'bg-raised text-muted' }
const pill = (tone, label) => `<span class="inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${pillTones[tone]}">${esc(label)}</span>`
const muted = (s, cls = '') => `<p class="text-sm text-muted ${cls}">${esc(s)}</p>`
/** Field (ui.tsx): label, input, hint or error */
const field = (id, label, value, { hint = '', error = '', placeholder = '' } = {}) => `<div class="flex flex-col gap-2"><label for="${id}" class="text-sm font-medium text-muted">${esc(label)}</label>
<input id="${id}" value="${esc(value)}" placeholder="${esc(placeholder)}" class="min-h-12 min-w-0 rounded-xl border bg-surface px-4 text-base text-ink placeholder:text-muted/75 ${error ? 'border-bad' : 'border-edge'}">
${error ? `<p class="text-sm text-bad">${esc(error)}</p>` : hint ? `<p class="text-sm text-muted">${esc(hint)}</p>` : ''}</div>`
const select = (id, label, value) => `<div class="flex min-w-0 flex-1 flex-col gap-2"><label for="${id}" class="text-sm font-medium text-muted">${esc(label)}</label>
<select id="${id}" class="min-h-12 min-w-0 rounded-xl border border-edge bg-surface px-3 text-base text-ink"><option>${esc(value)}</option></select></div>`
/** LinkRow (ui.tsx) */
const linkRow = (title, sub, { subCls = 'text-muted' } = {}) => `<a class="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4"><span class="min-w-0 flex-1 break-words"><span class="block font-medium">${esc(title)}</span>${sub ? `<span class="block text-sm ${subCls}">${esc(sub)}</span>` : ''}</span><span aria-hidden class="shrink-0 text-muted">›</span></a>`
const checkbox = (checked, disabled = false) => `<input type="checkbox" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} class="mt-0.5 h-5 w-5 shrink-0 accent-brand">`
const helpIcon = `<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M9.4 9.2a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.4-2.6 4"/><circle cx="12" cy="17.4" r="0.6" fill="currentColor" stroke="none"/></svg>`
// src/components/LineIcon.tsx `lock`
const lockIcon = `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/></svg>`
// src/components/ContactUs.tsx PhoneIcon, ChatIcon
const phoneIcon = `<svg aria-hidden="true" class="shrink-0" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3.5h3.2l1.6 4-2.1 1.3a11 11 0 0 0 5.5 5.5l1.3-2.1 4 1.6V17a2 2 0 0 1-2 2A15.5 15.5 0 0 1 3 5.5a2 2 0 0 1 2-2Z"/></svg>`
const chatIcon = `<svg aria-hidden="true" class="shrink-0" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 19.5 5.6 16A8 8 0 1 1 8.4 18.6Z"/></svg>`

/** Page with a title bar (Page in ui.tsx): back arrow, title, Help; `footer`: the sticky bottom bar. */
function page(L, title, body, { back = true, footer = '' } = {}) {
  return `<div class="flex flex-1 flex-col">
<header class="sticky top-0 z-10 flex min-h-14 items-center gap-2 bg-surface px-2 shadow-bar">
${back ? `<button type="button" class="flex h-11 w-11 items-center justify-center rounded-full text-xl" aria-label="${esc(L('common.back'))}">←</button>` : ''}
<h1 class="min-w-0 flex-1 font-display text-lg font-semibold break-words ${back ? '' : 'px-2'}">${esc(title)}</h1>
<span class="relative ml-auto inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-full text-sm text-link help-pill">${helpIcon}<span class="help-word">${esc(L('help.button'))}</span></span>
</header>
<main class="flex flex-1 flex-col gap-4 px-4 py-4">${body}</main>
${footer ? `<div class="sticky bottom-0 border-t border-line bg-bg/95 px-4 pt-3 pb-3">${footer}</div>` : ''}</div>`
}
/** A tab screen (inside Shell): the heading in the page; its top bar and the tab bar are not drawn here. */
const tabPage = (title, body) =>
  `<div class="flex flex-1 flex-col"><div class="tabbar-note">top bar (not drawn)</div><main class="flex flex-1 flex-col gap-4 px-4 py-4">${title ? `<h1 class="font-display text-xl font-bold break-words">${esc(title)}</h1>` : ''}${body}</main><div class="tabbar-note">tab bar (not drawn)</div></div>`
/** Sheet (ui.tsx): the screen behind, dimmed, and the sheet from the bottom */
const sheet = (behind, title, inner) => `<div class="relative flex flex-1 flex-col"><div class="flex flex-1 flex-col opacity-40" aria-hidden="true">${behind}</div>
<div class="absolute inset-0 flex items-end bg-scrim/60"><div class="w-full rounded-t-3xl border-t border-line bg-surface p-5"><div class="mb-3 flex items-start justify-between gap-2"><h2 class="min-w-0 font-display text-lg font-semibold break-words">${esc(title)}</h2></div><div class="flex flex-col gap-4">${inner}</div></div></div></div>`
const dl = (rows) => `<dl class="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">${rows.map(([dt, dd]) => `<dt class="text-muted">${esc(dt)}</dt><dd class="min-w-0 break-words">${dd}</dd>`).join('')}</dl>`
/** The founder's decisions F1-F5 (spec.md §8) */
const PENDING = {
  F1: 'WhatsApp messages a month per salon: Grow 150, Pro 300; the free trial has Grow\'s',
  F2: 'Loyalty visits count from the day the salon is on Pro, not from earlier visits',
  F3: 'The walk-in WhatsApp tick is not shown on Start (nothing is sent on Start)',
  F4: 'After a STOP, WhatsApp starts again only when the customer sends START (no new tick)',
  F5: 'Walk-ins\' numbers, ticks and birthdays are kept 12 months after the last visit at that salon; no offer messages to walk-ins at launch',
}
/** Decided by Premanshu on 17 Dec 2026 (all five, as recommended): drawn plainly, no longer marked */
const SETTLED = new Set(['F1', 'F2', 'F3', 'F4', 'F5'])
const pending = (id, inner) => (SETTLED.has(id) ? inner : `<div class="pending" data-pending="${id}">${inner}</div>`)

// ---------- the plans (exactly as Premanshu gave them; design/plans/build.mjs on 67cffe5) ----------
const PLANS = {
  START: { name: 'plans.start', price: 499, for: 'plans.forStart', lead: null, feats: ['plans.fProfile', 'plans.fCustomers', 'plans.fAppointments', 'plans.fVisits'] },
  GROW: { name: 'plans.grow', price: 999, for: 'plans.forGrow', lead: 'plans.fAllStart', feats: ['plans.fReminders', 'plans.fStaff', 'plans.fAnalytics'] },
  PRO: { name: 'plans.pro', price: 1999, for: 'plans.forPro', lead: 'plans.fAllGrow', feats: ['plans.fInsights', 'plans.fLoyalty', 'plans.fSupport'] },
}
const ORDER = ['START', 'GROW', 'PRO']
/** The one new plan-details line: the WhatsApp cap, under Grow's and Pro's lists */
const capLine = (L, k) => (k === 'START' ? '' : pending('F1', `<p class="text-sm text-muted">${esc(L('plans.fWhatsApp', { cap: CAP[k] }))}</p>`))
function featList(L, k) {
  const p = PLANS[k]
  return `${p.lead ? `<p class="text-sm text-muted">${esc(L(p.lead))}</p>` : ''}<ul class="ml-5 list-disc text-sm">${p.feats.map((f) => `<li>${esc(L(f))}</li>`).join('')}</ul>${capLine(L, k)}`
}
const planCardRead = (L, k) =>
  card(`<div class="flex min-w-0 flex-col gap-1 break-words"><p class="font-semibold">${esc(L(PLANS[k].name))}</p><p class="text-lg font-bold">${esc(L('subscription.priceAMonth', { price: PLANS[k].price }))}</p><div class="flex flex-col gap-1"><p class="text-sm text-muted">${esc(L(PLANS[k].for))}</p>${featList(L, k)}</div></div>`)
const NEXT_DAY = '2026-12-29'
function statusCard(L, lang, k) {
  const NEXT = fullDate(L, lang, NEXT_DAY)
  return card(`<p class="text-sm text-muted">${esc(L('subscription.forYourSalon'))}</p><p class="text-2xl font-bold">${esc(L(PLANS[k].name))}</p><p class="text-sm text-muted">${esc(L('subscription.priceAMonth', { price: PLANS[k].price }))}</p>${dl([[L('subscription.now'), `<span class="font-medium">${esc(L('subscription.stateAutoPay'))}</span>`], [L('subscription.paidUntilLabel'), `<span class="font-medium">${NEXT}</span>`]])}`, 'flex flex-col gap-2')
}
const ownerAutoPay = (L, lang, k) => card(`${muted(L('subscription.autoPayNothingToDoNext', { price: PLANS[k].price, day: fullDate(L, lang, NEXT_DAY) }))}${button(L('plans.changePlan'), 'secondary')}`, 'flex flex-col gap-2')
/** What's in (plans round): the plan's list, the cap line, and this month's count (or used up) */
function whatsIn(L, lang, k, { usedUp = false, used = 42 } = {}) {
  const count = usedUp
    ? banner('warn', esc(L('plans.waUsedUp', { cap: CAP[k], day: fullDate(L, lang, '2027-01-01') })))
    : `<p class="text-sm font-medium">${esc(L('plans.waUsed', { used, cap: CAP[k] }))}</p>`
  return card(`<p class="font-medium">${esc(L('plans.whatsIn', { plan: L(PLANS[k].name) }))}</p>${featList(L, k)}${pending('F1', count)}`, 'flex flex-col gap-1')
}
function goodToKnow(L) {
  return card(`<p class="font-medium">${esc(L('subscription.goodToKnow'))}</p>
<ul class="ml-5 list-disc text-muted"><li>${esc(L('subscription.goodFree'))}</li><li>${esc(L('plans.goodChange'))}</li><li>${esc(L('subscription.goodTold'))}</li><li>${esc(L('subscription.goodStop'))}</li><li>${esc(L('subscription.goodNoRefund'))}</li></ul>`, 'flex flex-col gap-1 text-sm')
}
/** The locked features: one plain card at the end, owner only (plans round lockedCard; Dashboard MoreGraphs look) */
function lockedCard(L, k) {
  const groups = ORDER.slice(ORDER.indexOf(k) + 1)
  if (!groups.length) return ''
  return `<section class="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4"><span class="mt-0.5 shrink-0 text-muted">${lockIcon}</span>
<div class="flex min-w-0 flex-1 flex-col gap-2 break-words"><h2 class="font-medium">${esc(L('plans.moreHigher'))}</h2>
${groups.map((g) => `<div><p class="text-sm text-muted">${esc(L('customers.availableOn', { plan: L(PLANS[g].name) }))}</p><p class="text-sm">${PLANS[g].feats.map((f) => esc(L(f))).join(' · ')}</p></div>`).join('')}
<span class="inline-flex min-h-12 items-center self-start text-sm text-link underline">${esc(L('plans.changePlan'))}</span></div></section>`
}

// ---------- the walk-in form (src/features/day/WalkIn.tsx) ----------
const SERVICES = [{ name: 'Haircut', min: 30, price: 200 }]
function walkIn(L, lang, { plan = 'GROW', phone = '98480 12345', tick = false, birthday = null, usedUp = false, stopped = false, already = false, old = false, loyalty = null, offer = null } = {}) {
  // already: this number has a yes from this salon (latest tick): a line, not the tick (no pre-ticked box, and no untick by forgetting)
  // loyalty: { count, every, percent } (this visit's number), { due: percent } or { kept: true }
  const s = SERVICES[0]
  const rewardNow = loyalty?.due
  const pay = rewardNow ? Math.round((s.price * (100 - rewardNow)) / 100) : offer ? Math.round((s.price * (100 - offer)) / 100) : s.price
  const priceCell = rewardNow || offer
    ? `<span class="text-right"><s class="block text-sm text-muted"><span class="sr-only">${esc(L('day.srWas'))} </span>${rupees(s.price)}</s><span class="font-semibold text-accent"><span class="sr-only">${esc(L('day.srNow'))} </span>${rupees(pay)}</span><span class="block text-xs text-muted">${esc(rewardNow ? L('day.rewardPrice') : L('day.offerToday'))}</span></span>`
    : `<span class="font-semibold">${rupees(s.price)}</span>`
  const services = `<section class="flex flex-col gap-2"><p class="text-sm font-medium text-muted">${esc(L('day.walkInWhat'))}</p>
<label class="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2">${checkbox(true)}<span class="flex min-w-0 flex-1 flex-col"><span class="break-words">${esc(s.name)}</span><span class="text-sm text-muted">${esc(duration(L, s.min))}</span></span>${priceCell}</label></section>
<section class="flex flex-col gap-2"><p class="text-sm font-medium text-muted">${esc(L('day.walkInWho'))}</p>
<button type="button" class="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-brand bg-brand/10 px-4 py-2 text-left"><span class="min-w-0 font-medium break-words">Raju</span><span class="shrink-0 text-sm font-semibold text-good">${esc(L('day.freeNow'))}</span></button></section>`
  let wa = ''
  const pickers = (d, m) => `<div class="flex flex-col gap-2"><p class="text-sm font-medium text-muted">${esc(L('day.walkInBirthday'))}</p><div class="flex gap-3">${select('bd-month', L('day.walkInBirthdayMonth'), m ? L(`shop.monthShort${MONTHS[m - 1]}`) : '–')}${select('bd-day', L('day.walkInBirthdayDay'), d ?? '–')}</div>
${muted(L('day.walkInBirthdayHint'))}${d === 29 && m === 2 ? muted(L('day.walkInBirthdayLeap')) : ''}</div>`
  if (plan !== 'START' && phone && stopped) {
    wa = pending('F4', muted(L('day.walkInWaStopped', { phone: PHONE })))
  } else if (plan !== 'START' && phone && already) {
    // A yes under the current words, at this salon: a line, not the tick; the birthday kept, or the pickers if none
    wa = `${muted(L('day.walkInWaAlready', { day: fullDate(L, lang, '2026-12-12') }))}${already === 'noBirthday' ? pickers(null, null) : muted(L('day.walkInBirthdayKnown', { day: dayMonth(L, 15, 12) }))}`
  } else if (plan !== 'START' && phone) {
    const tickRow = `<label class="flex min-h-12 items-start gap-3 py-1">${checkbox(tick)}<span class="flex min-w-0 flex-col gap-1"><span class="break-words">${esc(L('day.walkInWaOk'))}</span><span class="text-sm text-muted">${esc(L('day.walkInWaHint'))}</span><span class="text-sm text-muted">${esc(L('day.walkInWaFrom', { phone: PHONE }))}</span></span></label>`
    wa = `${old ? muted(L('day.walkInWaOld', { day: fullDate(L, lang, '2026-11-20') })) : ''}${pending('F5', tickRow)}`
    if (usedUp) wa += pending('F1', banner('info', esc(L('day.walkInWaUsedUp', { day: fullDate(L, lang, '2027-01-01') }))))
    if (tick) wa += pickers(...(birthday ?? [null, null]))
  }
  let loy = ''
  if (loyalty && phone) {
    if (loyalty.count) loy = muted(L('day.walkInLoyaltyCount', { count: loyalty.count, every: loyalty.every, percent: loyalty.percent }))
    if (loyalty.due) loy = banner('good', esc(L('day.walkInRewardToday', { percent: loyalty.due })))
    if (loyalty.kept) loy = banner('info', esc(L('day.walkInRewardKept')))
  }
  if (loyalty && !phone) loy = muted(L('day.walkInLoyaltyNumber'))
  const form = card(`${field('guest-name', L('day.walkInNameLabel'), 'Ravi')}
${field('guest-phone', L('day.walkInPhoneLabel'), phone ?? '', { placeholder: L('auth.phonePlaceholder') })}${loy}${wa}${muted(L('day.walkInCheckTotal'))}`, 'flex flex-col gap-3')
  const about = rewardNow ? L('day.walkInAboutReward', { duration: duration(L, s.min) }) : offer ? L('day.walkInAboutOfferToday', { duration: duration(L, s.min) }) : L('day.walkInAbout', { duration: duration(L, s.min) })
  const footer = `<div class="flex flex-col gap-2"><div class="flex flex-col"><p class="font-semibold">${esc(L('day.walkInTotal', { count: 1 }))} · ${rewardNow || offer ? `<s class="font-normal text-muted">${rupees(s.price)}</s> <span class="text-accent">${rupees(pay)}</span>` : rupees(s.price)}</p><p class="text-sm text-muted">${esc(about)}</p></div>${button(L('day.walkInStartWith', { name: 'Raju' }))}</div>`
  return page(L, L('day.walkInTitle'), `${muted(L('day.walkInIntro'))}${services}${form}`, { footer })
}

// ---------- the customer page (src/features/customers/CustomerDetail.tsx) ----------
function customerPage(L, lang, { name = 'Ravi', kind = 'WALK_IN', phone = '98480 12345', plan = 'GROW', wa = 'yes', birthday = [15, 12], wished = null, loyalty = null, stopDone = false, visits = 7 } = {}) {
  const pills = `${visits >= 3 ? pill('brand', L('customers.pillRegular')) : ''}${kind === 'WALK_IN' ? pill('muted', L('day.kindWalkIn')) : ''}`
  const rows = [[L('customers.lastLabel'), `<span class="font-medium">${esc(fullDate(L, lang, '2026-12-12'))}</span>`], [L('customers.firstLabel'), esc(fullDate(L, lang, '2026-06-02'))]]
  const waText = { yes: L('customers.waYes', { day: fullDate(L, lang, '2026-12-12') }), old: L('customers.waYesOld', { day: fullDate(L, lang, '2026-11-20') }), no: L('customers.waNo'), stopped: L('customers.waStopped', { day: fullDate(L, lang, '2026-12-16') }) }
  if (kind === 'WALK_IN' && phone) rows.push([L('customers.waLabel'), esc(waText[stopDone ? 'stopped' : wa])])
  const bdOk = kind === 'WALK_IN' ? wa === 'yes' && !stopDone : true
  if (birthday && bdOk) rows.push([L('customers.birthdayLabel'), `${esc(dayMonth(L, ...birthday))}${wished ? `<span class="block text-muted">${esc(L('customers.birthdayWished', { day: fullDate(L, lang, wished) }))}</span>` : ''}`])
  else if (kind === 'WALK_IN' && phone && plan !== 'START') rows.push([L('customers.birthdayLabel'), esc(L('customers.birthdayNone'))])
  if (loyalty) rows.push([L('customers.loyaltyLabel'), loyalty.noNumber ? esc(L('customers.loyaltyNoNumber')) : `${esc(L('customers.loyaltyCount', { count: loyalty.count, every: loyalty.every }))}${loyalty.count === loyalty.every - 1 ? `<span class="block font-medium text-good">${esc(L('customers.loyaltyDue', { percent: loyalty.percent }))}</span>` : ''}${loyalty.given ? `<span class="block text-muted">${esc(L('customers.loyaltyRewards', { count: loyalty.given }))}</span>` : ''}`])
  const acts = []
  if (kind === 'WALK_IN' && phone && !stopDone) {
    if (plan !== 'START' && wa === 'yes' && !birthday) acts.push(button(L('customers.birthdayAdd'), 'secondary'))
    if (plan !== 'START' && wa === 'yes' && birthday) acts.push(button(L('customers.birthdayRemove'), 'secondary'))
    if (plan !== 'START' && wa === 'old') acts.push(muted(L('customers.birthdayNeedsYes')))
  }
  if (kind === 'ONLINE' && birthday) acts.push(muted(L('customers.birthdayOnline')))
  const summary = card(`<div class="flex flex-wrap items-center gap-x-2 gap-y-1"><p class="text-2xl font-bold">${esc(L('customers.visits', { count: visits }))}</p>${pills}</div>${dl(rows)}
<p class="text-sm">${esc(L('customers.usually', { services: 'Haircut, Beard trim' }))}</p>${phone && kind === 'WALK_IN' ? `<a class="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-raised px-5">${esc(L('day.callPhone', { phone }))}</a>` : ''}${acts.join('')}`, 'flex flex-col gap-2')
  const visitsList = `<h2 class="font-display text-lg font-semibold">${esc(L('customers.visitsTitle'))}</h2><ul class="flex flex-col gap-2">${['2026-12-12T17:30', '2026-11-21T11:00']
    .map((v) => `<li class="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-3"><span class="text-xs text-muted">${esc(dayShort(lang, v.slice(0, 10)))}, ${esc(clock(L, v.slice(11)))}</span><p>Haircut, Beard trim</p><p class="text-sm text-muted">${esc(L('customers.withBarber', { name: 'Raju' }))}</p></li>`)
    .join('')}</ul>${kind === 'ONLINE' ? muted(L('customers.noPhoneOnline')) : !phone ? muted(L('customers.noPhoneWalkIn')) : ''}`
  return page(L, name, `${summary}${visitsList}`)
}

// ---------- Barbers' week (new: /salon/week) ----------
const WEEK = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']
const NEXT_WEEK = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']
const LAST_WEEK = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']
for (const w of [WEEK, NEXT_WEEK, LAST_WEEK]) if (at6(w[0]).getUTCDay() !== 1) throw new Error(`${w[0]} is not a Monday`)
if (at6('2026-12-17').getUTCDay() !== 4) throw new Error('17 Dec 2026 is a Thursday')
for (const d of ['2026-12-12', '2026-11-21', '2026-11-20', '2026-12-15', '2026-12-16', '2026-12-11', '2026-06-02']) if (at6(d).getUTCDay() === 0) throw new Error(`${d}: the salon is closed on Sundays`)
const HOURS = { Raju: [['10:00', '20:00']], Suresh: [['12:00', '21:00']], Imran: [['10:00', '14:00'], ['17:00', '21:00']] }
const OFF = { Raju: [2], Suresh: [4], Imran: [1] } // weekly off day (0 = Mon)
const SALON_CLOSED = 6 // the salon's weekly closed day: Sunday ("Open 6 days a week", H01)
/** This week's example: breaks, Imran on leave today, Suresh on leave on Saturday (the busiest time) */
const THIS_WEEK = { 1: { breaks: { Raju: 1 } }, 2: { breaks: { Suresh: 2 } }, 3: { leave: { Imran: true } }, 5: { leave: { Suresh: true } } }
function dayLines(L, i, { leave = {}, breaks = {}, closed = false }, past = false) {
  if (closed || i === SALON_CLOSED) return `<p class="text-sm text-muted">${esc(L('dash.closed'))}</p>`
  return `<ul class="flex flex-col gap-1">${Object.keys(HOURS)
    .map((n) => {
      let what
      if (leave[n]) what = `<span class="text-warn">${esc(L('day.kindLeave'))}</span>`
      else if (OFF[n].includes(i)) what = `<span class="text-muted">${esc(L('roster.off'))}</span>`
      else if (past) what = breaks[n] ? `<span class="text-muted">${esc(L('roster.breaks', { count: breaks[n] }))}</span>` : ''
      else what = HOURS[n].map(([a, b]) => `<span class="whitespace-nowrap">${esc(`${clock(L, a)}–${clock(L, b)}`)}</span>`).join(', ') + (breaks[n] ? ` <span class="text-muted">· ${esc(L('roster.breaks', { count: breaks[n] }))}</span>` : '')
      return `<li class="flex flex-wrap justify-between gap-x-3 text-sm"><span class="font-medium">${n}</span><span class="ml-auto min-w-0 text-right break-words">${what}</span></li>`
    })
    .join('')}</ul>`
}
function weekSwitch(L, lang, days, label) {
  const arrow = (s, aria) => `<button type="button" aria-label="${esc(aria)}" class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-xl">${s}</button>`
  return `<div class="flex items-center gap-2">${arrow('‹', L('dash.weekPrev'))}<div class="min-w-0 flex-1 text-center" aria-live="polite"><p class="font-semibold">${esc(label)}</p><p class="text-sm text-muted">${esc(L('roster.range', { from: dayShort(lang, days[0]), to: dayShort(lang, days[6]) }))}</p></div>${arrow('›', L('dash.weekNext'))}</div>`
}
/** Busy-hour line: Saturday 5–7 PM; shown only when fewer than all barbers work then */
function busyLine(L, perDay) {
  const sat = perDay[5] ?? {}
  const total = Object.keys(HOURS).length
  const working = Object.keys(HOURS).filter((n) => !sat.leave?.[n] && !OFF[n].includes(5) && HOURS[n].some(([a, b]) => a <= '17:00' && b >= '19:00')).length
  return working < total ? banner('info', esc(L('roster.busyHint', { when: `${L('dash.dayFullSat')} ${clock(L, '17:00')}–${clock(L, '19:00')}`, count: working, total }))) : ''
}
function weekPage(L, lang, { days = WEEK, label = 'dash.weekThis', request = '', perDay = THIS_WEEK, hint = true, past = false } = {}) {
  const list = days
    .map((d, i) => {
      const today = d === '2026-12-17'
      return `<li><a class="flex flex-col gap-2 rounded-2xl border ${today ? 'border-brand' : 'border-line'} bg-surface p-4"><span class="flex items-center gap-2"><span class="font-semibold">${esc(dayShort(lang, d))}</span>${today ? pill('brand', L('day.dayToday')) : ''}<span aria-hidden class="ml-auto shrink-0 text-muted">›</span></span>${dayLines(L, i, perDay[i] ?? {}, past)}</a></li>`
    })
    .join('')
  return page(L, L('roster.title'), `${request}${weekSwitch(L, lang, days, L(label))}${hint ? busyLine(L, perDay) : ''}<ul class="flex flex-col gap-2">${list}</ul>`)
}
function leaveRequest(L, lang, { state = 'ask', inWay = false } = {}) {
  if (state === 'done') return banner('good', esc(L('roster.approved', { name: 'Raju' })))
  if (state === 'gone') return banner('info', esc(L('roster.requestGone', { name: 'Raju' })))
  const body = `<p class="font-semibold">${esc(L('roster.requestTitle', { name: 'Raju' }))}</p><p class="text-sm">${esc(L('roster.requestDays', { count: 3, from: dayShort(lang, '2026-12-24'), to: dayShort(lang, '2026-12-26') }))}</p>${muted(L('roster.requestAsked', { day: dayShort(lang, '2026-12-17') }))}`
  const way = inWay ? banner('warn', `<p>${esc(L('day.alreadyBooked', { count: 2 }))}</p><p class="mt-1">${esc(L('day.moveThenSave'))}</p>`) : ''
  return card(`${body}${way}<div class="grid grid-cols-2 gap-2">${button(L('roster.approve'))}${button(L('roster.sayNo'), 'secondary')}</div>`, 'flex flex-col gap-2')
}

// ---------- the barber's Today (src/features/day/Today.tsx action row): Ask for leave next to Add break ----------
function barberToday(L, lang, { waiting = false, sent = false } = {}) {
  const row = `<div class="flex flex-wrap gap-2"><button type="button" class="inline-flex min-h-12 min-w-[11rem] flex-[2] flex-col items-center justify-center rounded-xl bg-action py-1 text-center leading-tight font-semibold text-action-ink"><span class="whitespace-nowrap">${esc(L('day.addWalkIn'))}</span><span class="text-xs font-normal opacity-90">${esc(L('day.addWalkInSub'))}</span></button>${button(L('day.addBreak'), 'secondary', 'min-w-[7rem] flex-1 px-3')}${waiting ? '' : button(L('day.askLeave'), 'secondary', 'min-w-[7rem] flex-1 px-3')}</div>`
  const card2 = waiting ? card(`<p class="text-sm">${esc(L('day.askLeaveWaiting', { from: dayShort(lang, '2026-12-24'), to: dayShort(lang, '2026-12-26') }))}</p>${button(L('day.askLeaveTakeBack'), 'secondary')}`, 'flex flex-col gap-2') : ''
  return tabPage('', `${sent ? banner('good', esc(L('day.askLeaveSent'))) : ''}<p class="font-display text-lg font-semibold">${esc(L('day.dayToday'))} · ${esc(dayShort(lang, '2026-12-17'))}</p>${row}${card2}<div class="tabbar-note">the day board, as today (not drawn)</div>`)
}
function askLeave(L, lang, { error = '' } = {}) {
  return page(L, L('day.askLeaveTitle'), `${field('leave-from', L('day.firstDay'), fullDate(L, lang, '2026-12-24'))}${field('leave-to', L('day.lastDay'), fullDate(L, lang, error ? '2027-01-30' : '2026-12-26'), { error })}${muted(L('day.askLeaveNote'))}`, { footer: button(L('day.askLeaveSend'), 'primary', 'w-full') })
}

// ---------- the Salon tab (src/features/setup/SetupHub.tsx) ----------
function hub(L, plan, { owner = true, requests = 0 } = {}) {
  const rows = [
    linkRow(L('setup.servicesTitle'), L('setup.servicesOnOffer', { count: 6 })),
    linkRow(L('setup.hoursTitle'), L('setup.openDaysAWeek', { count: 6 })),
    linkRow(L('setup.barbersTitle'), L('setup.barbersWorking', { count: 3 })),
  ]
  if (plan !== 'START') rows.push(linkRow(L('roster.rowTitle'), requests ? L('roster.rowRequests', { count: requests }) : L('roster.rowSub'), { subCls: requests ? 'font-semibold text-accent' : 'text-muted' }))
  rows.push(linkRow(L('setup.offersTitle'), L('setup.rowOffersSub')))
  if (plan === 'PRO') rows.push(linkRow(L('loyalty.rowTitle'), L('loyalty.rule', { every: 6, percent: 50 })))
  rows.push(linkRow(L('setup.rowRatings'), L('setup.rowRatingsSub')))
  return tabPage(L('setup.hubTitle'), `${owner ? '' : muted(L('setup.ownerOnlyChange'))}<div class="tabbar-note">details, photos, licence, share, customers, team, closed days, rules: as today (not drawn)</div><ul class="flex flex-col gap-2">${rows.map((r) => `<li>${r}</li>`).join('')}</ul>${owner ? lockedCard(L, plan) : ''}`)
}

// ---------- Loyalty (new: /salon/loyalty, Pro; on from the first day of Pro, no switch) ----------
function loyaltyPage(L, lang, { every = '6', percent = '50', changed = false, error = '', saved = false, owner = true, rewards = true } = {}) {
  const n = Number(every) || 6
  const p = Number(percent) || 50
  const shown = error ? 6 : n
  const terms = card(`<p class="font-medium">${esc(L('loyalty.customersSee'))}</p><p class="text-sm">${esc(L('loyalty.terms', { every: shown, percent: p }))}</p>`, 'flex flex-col gap-1')
  const fields = owner
    ? card(`${field('every', L('loyalty.everyLabel'), every, { hint: L('loyalty.everyHint'), error })}${field('percent', L('loyalty.percentLabel'), percent, { hint: L('loyalty.percentHint') })}${changed ? muted(L('loyalty.changeNote')) : ''}`, 'flex flex-col gap-3')
    : card(`<p class="text-lg font-semibold">${esc(L('loyalty.rule', { every: n, percent: p }))}</p>${muted(L('setup.ownerOnlyChange'))}`, 'flex flex-col gap-1')
  const list = `<h2 class="font-display text-lg font-semibold">${esc(L('loyalty.rewardsTitle'))}</h2>${rewards
    ? `<ul class="flex flex-col gap-2">${[
        ['Ravi', 100, '2026-12-16', 'Raju'],
        ['Salma', 150, '2026-12-11', 'Suresh'],
      ]
        .map(([nm, amt, d, b]) => `<li class="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-3"><p>${esc(L('loyalty.rewardRow', { name: nm, percent: 50, amount: amt }))}</p><p class="text-sm text-muted">${esc(dayShort(lang, d))} · ${esc(L('customers.withBarber', { name: b }))}</p></li>`)
        .join('')}</ul>`
    : muted(L('loyalty.rewardsNone'))}`
  const footer = owner && changed ? button(L('loyalty.save'), 'primary', 'w-full') : ''
  return page(L, L('loyalty.title'), `${saved ? banner('good', esc(L('loyalty.saved', { every: n, percent: p }))) : ''}${muted(L('loyalty.intro'))}${fields}${pending('F2', muted(L('loyalty.startsFrom')))}${terms}${list}`, { footer })
}

// ---------- Offers (src/features/offers/Offers.tsx OfferCard) ----------
function offerCard(L, { percent, what, when, state, sent, bookings, result = '' }) {
  const [tone, key] = { RUNNING: ['good', 'offers.stateRunning'], ENDED: ['muted', 'offers.stateEnded'] }[state]
  return `<li>${card(`<div class="flex items-center justify-between gap-2"><p class="text-lg font-semibold ${state === 'ENDED' ? '' : 'text-accent'}">${esc(L('offers.percentOff', { percent }))}</p>${pill(tone, L(key))}</div>
<p class="text-sm">${esc(what)}</p><p class="text-sm text-muted">${esc(when)}</p><p class="text-sm text-muted">${esc(L('offers.sentTo', { count: sent }))} · ${esc(L('offers.bookings', { count: bookings }))}</p>${result}${state === 'RUNNING' ? button(L('offers.endNow'), 'secondary') : ''}`, 'flex flex-col gap-2')}</li>`
}

// ---------- Help (src/features/help/NeedHelp.tsx with ContactUs) ----------
function helpPage(L, lang, { asked = null, offline = false } = {}) {
  const btn = 'inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-line bg-raised px-3 text-center text-base font-semibold text-ink'
  const me = '98480 55555'
  const inner = asked === 'day'
    ? muted(L('help.callBackAsked', { time: clock(L, '15:12'), phone: me }))
    : asked === 'night'
      ? muted(L('help.callBackTomorrow', { time: clock(L, '21:40'), phone: me }))
      : `${offline ? banner('bad', esc(L('error.NETWORK'))) : ''}<button type="button" class="${btn}">${phoneIcon}${esc(L('help.callMeBack'))}</button>${muted(L('help.callBackHint', { phone: me }), 'text-center')}`
  const proCard = card(`<p class="font-semibold">${esc(L('help.proFirst'))}</p>${inner}`, 'flex flex-col gap-2')
  const talk = `<section class="flex flex-col gap-2"><p class="text-center text-sm font-medium text-muted">${esc(L('help.talkToUs'))}</p><div class="grid grid-cols-2 gap-2"><a class="${btn}">${phoneIcon}${esc(L('help.callUs'))}</a><a class="${btn}">${chatIcon}${esc(L('help.whatsappUs'))}</a></div>
<p class="text-center text-sm text-muted">${esc(L('help.ourNumber', { phone: PHONE }))}</p><p class="text-center text-xs text-muted">${esc(L('help.callHours'))}</p></section>`
  const write = `<div class="flex flex-col gap-1">${button(L('help.writeToUs'), 'primary', 'min-h-14 text-lg')}<p class="text-center text-sm text-muted">${esc(L('help.writeHint'))}</p></div>`
  return page(L, L('help.title'), `${proCard}${talk}${write}${card(`<span class="font-semibold">${esc(L('help.myRequests'))}</span>${muted(L('help.noRequests'))}`, 'flex flex-col')}`)
}

// ---------- the screens ----------
const S = []
const screen = (id, group, name, note, draw) => S.push({ id, group, name, note, draw })

// Smart reminders (Grow)
screen('W01', 'Smart reminders (Grow)', 'New walk-in · number typed, not ticked yet', 'The tick and hint are Pooja\'s W1/W2 (18+, what is sent, Reply STOP), replacing today\'s walkInWhatsappOk/Hint. One more line names the one Clozest number (+91 63016 47629, BUSINESS.phone). Shown only with a number, and a changed number unticks it, as today.', (L, lang) => walkIn(L, lang))
screen('W02', 'Smart reminders (Grow)', 'New walk-in · ticked: the birthday appears', 'W3: the birthday opens only after the tick, so no birthday is kept without the yes. Month first, then the day (only that month\'s days), optional; never the year.', (L, lang) => walkIn(L, lang, { tick: true }))
screen('W03', 'Smart reminders (Grow)', 'New walk-in · birthday 29 February', 'One line says when it is wished in other years (28 February).', (L, lang) => walkIn(L, lang, { tick: true, birthday: [29, 2] }))
screen('W04', 'Smart reminders (Grow)', 'New walk-in · this month\'s WhatsApp is used up', 'The yes and birthday are still kept; the line says plainly nothing goes until the 1st (India time), so the barber doesn\'t promise a reminder that won\'t come.', (L, lang) => walkIn(L, lang, { tick: true, birthday: [14, 3], usedUp: true }))
screen('W05', 'Smart reminders (Grow)', 'New walk-in · this number replied STOP', 'Done the W12 way: one plain line instead of the tick. With one number, a STOP stops WhatsApp from every salon to that number, so this shows at every salon. The way back is the customer\'s own START (F4).', (L, lang) => walkIn(L, lang, { stopped: true }))
screen('W06', 'Smart reminders (Grow)', 'New walk-in · Start plan: no tick', 'F3: nothing is sent on Start, so the tick isn\'t asked. Name and number as today. No locked hint here.', (L, lang) => walkIn(L, lang, { plan: 'START' }))
screen('W12', 'Smart reminders (Grow)', 'New walk-in · a regular whose number already said yes', 'Only for a yes under the current words at this salon: no tick again, one line says when, and the birthday kept. Today a forgotten tick turns a yes into a no (CustomerStore); here only STOP ends it, and a box is never shown pre-ticked (E-Commerce Rules r. 4(9)). An old-words yes is W13; a yes at another salon gets the normal tick (W01).', (L, lang) => walkIn(L, lang, { already: true }))
screen('W13', 'Smart reminders (Grow)', 'New walk-in · a yes under the old words', 'M2: the old yes covers reminders only and stays. One line says so, then the normal tick for the new messages, unticked; leaving it empty keeps the old yes as it is.', (L, lang) => walkIn(L, lang, { old: true }))
screen('W14', 'Smart reminders (Grow)', 'New walk-in · a yes, no birthday saved yet', 'Under the yes line, the birthday pickers (month first), so it can be added at the counter.', (L, lang) => walkIn(L, lang, { already: 'noBirthday' }))
screen('W07', 'Smart reminders (Grow)', 'Today · a later time kept for a walk-in who said yes', 'Today\'s walkInKeptDone, plus one line only when the reminder really goes: a yes, kept more than 75 minutes ahead (SalonNotices), WhatsApp left this month. Otherwise no line.', (L) =>
  tabPage('', `${banner('good', `<p>${esc(L('day.walkInKeptDone', { time: clock(L, '18:30'), name: 'Raju' }))}</p><p class="mt-1">${esc(L('day.walkInKeptWa'))}</p>`)}`))
screen('C01', 'Smart reminders (Grow)', 'Customer page · walk-in with a yes and a birthday', 'New rows in the summary: WhatsApp (when they said yes) and Birthday ("Wished on" only once a wish was sent after the yes: here the yes was 12 Dec and the birthday 15 Dec). Remove birthday deletes it at once. Stopping WhatsApp is the customer\'s own STOP reply (no salon button: keep it simple).', (L, lang) => customerPage(L, lang, { wished: '2026-12-15' }))
screen('C02', 'Smart reminders (Grow)', 'Customer page · a yes, no birthday yet', 'Add birthday opens a small sheet (C03).', (L, lang) => customerPage(L, lang, { birthday: null }))
screen('C03', 'Smart reminders (Grow)', 'Customer page · Add birthday (sheet)', 'Month first, then the day. Save stays off until both are picked.', (L, lang) =>
  sheet(customerPage(L, lang, { birthday: null }), L('customers.birthdaySheetTitle', { name: 'Ravi' }), `<div class="flex gap-3">${select('s-month', L('day.walkInBirthdayMonth'), L('shop.monthShortDec'))}${select('s-day', L('day.walkInBirthdayDay'), '15')}</div>${muted(L('day.walkInBirthdayHint'))}<div class="grid grid-cols-2 gap-2">${button(L('common.cancel'), 'secondary')}${button(L('common.save'))}</div>`))
screen('C05', 'Smart reminders (Grow)', 'Customer page · the customer replied STOP', 'The row says when. Their birthday is deleted with the STOP, and its buttons are gone. A new walk-in with this number can\'t tick (W05). There is no salon-side stop button: the customer stops by replying STOP (START to resume).', (L, lang) => customerPage(L, lang, { stopDone: true, birthday: null }))
screen('C06', 'Smart reminders (Grow)', 'Customer page · a yes given under today\'s old words', 'M2: a tick under the old words covers reminders only: no birthday wishes, no offers. A birthday needs a new yes at the counter.', (L, lang) => customerPage(L, lang, { wa: 'old', birthday: null }))
screen('C07', 'Smart reminders (Grow)', 'Customer page · online customer who added a birthday in the customer app', 'C1: salons they visited in the last 12 months see day and month. Wished in the app, never on WhatsApp. No WhatsApp row (online customers have no tick).', (L, lang) => customerPage(L, lang, { name: 'Salma', kind: 'ONLINE', phone: null, birthday: [2, 8], visits: 4 }))
screen('V01', 'Smart reminders (Grow)', 'Services · the come-back reminder field', 'Two lines under today\'s hint, on Grow and Pro: walk-ins with a yes get it on WhatsApp; regulars get it after their own gap, except at 0 (no reminder for anyone). Nothing to set.', (L) =>
  page(L, L('setup.servicesTitle'), card(`${field('ret', L('setup.returnLabel'), '21', { hint: L('setup.returnHint') })}${muted(L('setup.returnHintWa'))}${muted(L('setup.returnHintOwnGap'))}`, 'flex flex-col gap-2')))
screen('S01', 'Smart reminders (Grow)', 'Subscription · Grow: plan details with the WhatsApp cap and this month\'s count', 'The plans round\'s screen 08, with the cap line under Grow\'s list (F1) and this month\'s count. The locked card stays the one plain card at the end.', (L, lang) =>
  page(L, L('subscription.title'), `${statusCard(L, lang, 'GROW')}${ownerAutoPay(L, lang, 'GROW')}${whatsIn(L, lang, 'GROW')}${goodToKnow(L)}${lockedCard(L, 'GROW')}`))
screen('S02', 'Smart reminders (Grow)', 'Subscription · Grow, this month\'s WhatsApp used up', 'Said in the plan details, never as a pop-up. App notifications go on; WhatsApp again on the 1st.', (L, lang) =>
  page(L, L('subscription.title'), `${statusCard(L, lang, 'GROW')}${ownerAutoPay(L, lang, 'GROW')}${whatsIn(L, lang, 'GROW', { usedUp: true })}${goodToKnow(L)}${lockedCard(L, 'GROW')}`))
screen('S03', 'Smart reminders (Grow)', 'Plans to read · the cap in each plan\'s details', 'The same line in the plan cards (plans round 01, 04, 10).', (L) =>
  page(L, L('subscription.title'), `<p class="-mb-2 font-medium">${esc(L('plans.planLabel'))}</p>${muted(L('plans.everyPlan'))}${ORDER.map((k) => planCardRead(L, k)).join('')}`))

// Staff scheduling (Grow)
screen('H01', 'Staff scheduling (Grow)', 'Salon tab · Grow owner: Barbers\' week, a leave request waiting', 'One new row under Barbers; its line says when a request waits. The locked card (Pro) is last, owner only.', (L) => hub(L, 'GROW', { requests: 1 }))
screen('H02', 'Staff scheduling (Grow)', 'Salon tab · Start owner', 'No new rows. The one locked card at the end names what Grow and Pro add.', (L) => hub(L, 'START'))
screen('H03', 'Staff scheduling (Grow)', 'Salon tab · Start helper', 'Helpers don\'t choose the plan: no locked card.', (L) => hub(L, 'START', { owner: false }))
screen('R01', 'Staff scheduling (Grow)', 'Barbers\' week · this week', 'A card per day, a line per barber: hours (two shifts as two times, each kept on one line), Off, Leave, breaks; Sunday is the salon\'s weekly closed day. A day card opens that day on Today. ‹ › move a week (the range is read out). The busy-hour line only once the Dashboard\'s busy hours are ready (4 weeks, 100 visits) and fewer than all barbers work then: here Suresh is on leave on Saturday, so 2 of 3.', (L, lang) => weekPage(L, lang))
screen('R02', 'Staff scheduling (Grow)', 'Barbers\' week · a leave request at the top', 'Opened from the owner\'s notification or the Salon tab line. Approve makes the same leave as today; Say no tells the barber. No reason asked (legal D6).', (L, lang) => weekPage(L, lang, { request: leaveRequest(L, lang) }))
screen('R03', 'Staff scheduling (Grow)', 'Barbers\' week · Approve with bookings in the way', 'Today\'s leave rule and words (TimeOff): give them to another barber or cancel them, then approve again. Nothing saved until then.', (L, lang) => weekPage(L, lang, { request: leaveRequest(L, lang, { inWay: true }) }))
screen('R04', 'Staff scheduling (Grow)', 'Barbers\' week · next week, after approving', 'Leave on its days. 25 Dec is a salon holiday here ("Closed").', (L, lang) =>
  weekPage(L, lang, { days: NEXT_WEEK, label: 'dash.weekNext', request: leaveRequest(L, lang, { state: 'done' }), hint: false, perDay: { 3: { leave: { Raju: true } }, 4: { closed: true }, 5: { leave: { Raju: true } } } }))
screen('R05', 'Staff scheduling (Grow)', 'Barbers\' week · last week', 'Past weeks show only what is known: Off, Leave and breaks. No hours (weekly hours keep no history), so no caveat line is needed.', (L, lang) => weekPage(L, lang, { days: LAST_WEEK, label: 'dash.weekLast', hint: false, past: true, perDay: { 1: { breaks: { Raju: 2 } }, 4: { leave: { Suresh: true } } } }))
screen('R06', 'Staff scheduling (Grow)', 'Barbers\' week · the barber took the request back', 'One line replaces the card; nothing to answer.', (L, lang) => weekPage(L, lang, { request: leaveRequest(L, lang, { state: 'gone' }) }))
screen('L01', 'Staff scheduling (Grow)', 'Today · barber: Ask for leave beside Add break', 'Its own button in today\'s action row (Today.tsx), one job each: Add break stays today\'s own breaks (today or tomorrow, up to 4 hours); Ask for leave opens L02. Barbers with their own sign-in, on Grow and Pro.', (L, lang) => barberToday(L, lang))
screen('L02', 'Staff scheduling (Grow)', 'Ask for leave · barber', 'Two dates, as Add leave (up to 30 days, up to 90 days ahead). No reason field, and no "For Raju": it is his own screen. Until the owner says yes, customers can still book him: said plainly.', (L, lang) => askLeave(L, lang))
screen('L03', 'Staff scheduling (Grow)', 'Ask for leave · too long', 'Today\'s leave rule and words (day.leaveTooLong).', (L, lang) => askLeave(L, lang, { error: L('day.leaveTooLong', { days: 30 }) }))
screen('L04', 'Staff scheduling (Grow)', 'Today · barber, request sent and waiting', 'Back on Today after sending: the waiting card sits under the action row, where he asked; Ask for leave is gone until it is answered or taken back (one at a time).', (L, lang) => barberToday(L, lang, { waiting: true, sent: true }))

// Loyalty (Pro)
screen('H04', 'Loyalty (Pro)', 'Salon tab · Pro owner', 'Barbers\' week and Loyalty with its rule. Pro has no locked card.', (L) => hub(L, 'PRO'))
screen('Y01', 'Loyalty (Pro)', 'Loyalty · as it starts on Pro (owner)', 'On from the first day of Pro, no switch: every 6th visit 50% off (his default). The customers\' terms (C3) are shown before anything counts; they never name the plan (customers don\'t see plans). Rewards given: who, how much off, which day, which barber (the owner\'s check against fake walk-ins).', (L, lang) => loyaltyPage(L, lang, { rewards: false }))
screen('Y02', 'Loyalty (Pro)', 'Loyalty · with rewards given', 'The list is newest first.', (L, lang) => loyaltyPage(L, lang))
screen('Y03', 'Loyalty (Pro)', 'Loyalty · changing the numbers', 'Save appears only after a change. The line says what a change does to visits already counted; the terms show the new rule.', (L, lang) => loyaltyPage(L, lang, { every: '8', percent: '30', changed: true }))
screen('Y04', 'Loyalty (Pro)', 'Loyalty · a number outside 4–10', 'Checked in the field before saving; the terms keep the saved rule.', (L, lang) => loyaltyPage(L, lang, { every: '12', changed: true, error: L('loyalty.badEvery') }))
screen('Y05', 'Loyalty (Pro)', 'Loyalty · saved', 'One line says the new rule.', (L, lang) => loyaltyPage(L, lang, { every: '8', percent: '30', saved: true }))
screen('Y06', 'Loyalty (Pro)', 'Loyalty · helper', 'Helpers see the rule and the rewards; only the owner changes it.', (L, lang) => loyaltyPage(L, lang, { owner: false }))
screen('W08', 'Loyalty (Pro)', 'New walk-in · a regular\'s 4th visit', 'With the number: which visit this is.', (L, lang) => walkIn(L, lang, { plan: 'PRO', already: true, loyalty: { count: 4, every: 6, percent: 50 } }))
screen('W09', 'Loyalty (Pro)', 'New walk-in · the reward visit', 'Priced the offers\' way: usual price struck, the reward price, "loyalty reward" under it; the total says the same. The price charged is the price shown.', (L, lang) => walkIn(L, lang, { plan: 'PRO', already: true, loyalty: { due: 50 } }))
screen('W10', 'Loyalty (Pro)', 'New walk-in · an offer beats the reward', 'Never both: the better price applies and the reward stays for the next visit, said at the price (the owner\'s reward here is 20%, the offer 30%).', (L, lang) => walkIn(L, lang, { plan: 'PRO', already: true, loyalty: { kept: true }, offer: 30 }))
screen('W11', 'Loyalty (Pro)', 'New walk-in · no number typed', 'Walk-ins count only by number, never by name (two Rajus).', (L, lang) => walkIn(L, lang, { plan: 'PRO', phone: null, loyalty: { count: 1, every: 6, percent: 50 } }))
screen('C08', 'Loyalty (Pro)', 'Customer page · the next visit is the reward', 'One Loyalty row: visits so far, "next visit is 50% off" when due, rewards given.', (L, lang) => customerPage(L, lang, { plan: 'PRO', loyalty: { count: 5, every: 6, percent: 50, given: 1 } }))

screen('C09', 'Loyalty (Pro)', 'Customer page · a walk-in written by name only', 'No number: their visits are on the page, but they don\'t count for loyalty (said in the row). No WhatsApp or birthday rows without a number.', (L, lang) => customerPage(L, lang, { name: 'Raju (walk-in)', phone: null, plan: 'PRO', birthday: null, visits: 3, loyalty: { noNumber: true } }))

// Advanced insights (Pro)
screen('O01', 'Advanced insights (Pro)', 'Offers · did the offer work?', 'On an ended offer only, one line: visits in its hours, and the usual for the same days and hours in the same number of days just before it. Running offers: no line yet. Plus the Dashboard\'s Pro graphs, already on main. (The offer\'s days and hours line is drawn simply; the app writes it with offerWhen.)', (L, lang) =>
  page(L, L('offers.title'), `${muted(L('offers.intro'))}<ul class="flex flex-col gap-2">${offerCard(L, { percent: 20, what: 'Haircut', when: `${L('day.weekdayTue')}–${L('day.weekdayThu')} · ${clock(L, '14:00')}–${clock(L, '17:00')}`, state: 'RUNNING', sent: 41, bookings: 6 })}${offerCard(L, { percent: 20, what: 'Haircut, Beard trim', when: `${dayShort(lang, '2026-12-01')} – ${dayShort(lang, '2026-12-14')} · ${clock(L, '14:00')}–${clock(L, '17:00')}`, state: 'ENDED', sent: 38, bookings: 12, result: `<p class="text-sm font-medium">${esc(L('offers.resultCount', { count: 34, usual: 18 }))}</p>${muted(L('offers.resultWhat'))}` })}</ul>`))
screen('O02', 'Advanced insights (Pro)', 'Offers · too early for "usually"', 'When the salon wasn\'t on Clozest for as many days before it, only the count: never a made-up comparison.', (L, lang) =>
  page(L, L('offers.title'), `<ul class="flex flex-col gap-2">${offerCard(L, { percent: 15, what: 'Haircut', when: `${dayShort(lang, '2026-12-01')} – ${dayShort(lang, '2026-12-07')}`, state: 'ENDED', sent: 9, bookings: 3, result: `<p class="text-sm font-medium">${esc(L('offers.resultOnly', { count: 11 }))}</p>${muted(L('offers.resultTooNew'))}` })}</ul>`))
screen('N01', 'Advanced insights (Pro)', 'More · the Monday summary beside the day summaries', 'A third line in today\'s SummariesRow (Notifications.tsx), the same kind of notification choice as the morning and evening ones; owner only (income).', (L) =>
  tabPage(L('app.tabMore'), card(`<div class="flex flex-col gap-2"><p class="text-sm text-muted">${esc(L('profile.summariesIntro'))}</p>${['profile.summaryMorning', 'profile.summaryEvening', 'profile.summaryWeekly'].map((k) => `<label class="flex min-h-11 items-center justify-between gap-3"><span>${esc(L(k))}</span><input type="checkbox" role="switch" checked class="h-6 w-6 shrink-0 accent-brand"></label>`).join('')}</div>`)))
screen('N02', 'Advanced insights (Pro)', 'Notifications · the Monday summary', 'Monday 8:00 AM India time, once. The title says "Last week", so the body starts with the numbers. Income is "recorded", as on the Dashboard. Opens the Dashboard.', (L) =>
  page(L, L('notifications.title'), `<ul class="flex flex-col gap-2"><li class="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-3"><p class="font-semibold">${esc(L('notifications.typeWEEK_SUMMARY'))}</p><p class="text-sm">${esc(L('notifications.weekSummaryBody', { visits: 142, before: 130, income: '48,300', newCustomers: 9 }))}</p><p class="text-xs text-muted">${esc(clock(L, '08:00'))}</p></li></ul>`))

// Priority support (Pro)
screen('P01', 'Priority support (Pro)', 'Help · Pro salon', 'One card at the top: "We reply to Pro salons first." and Call me back. No hour promised (M9). Everything below is today\'s Help. Start and Grow: Help exactly as today.', (L, lang) => helpPage(L, lang))
screen('P02', 'Priority support (Pro)', 'Help · call-back asked, in call hours', 'Asked once; no button until support marks it called. Their own sign-in number.', (L, lang) => helpPage(L, lang, { asked: 'day' }))
screen('P03', 'Priority support (Pro)', 'Help · call-back asked after 7 PM', 'After 7 PM or before 10 AM (India time): "We call you … after 10 AM."', (L, lang) => helpPage(L, lang, { asked: 'night' }))
screen('P04', 'Priority support (Pro)', 'Help · offline', 'The app\'s own NETWORK words; nothing was asked.', (L, lang) => helpPage(L, lang, { offline: true }))

// ---------- the page ----------
const DECIDED = [
  'Grow = smart reminders, staff scheduling, customer analytics, with birthday wishes (day and month, optional)',
  'WhatsApp to ticked walk-ins paid by Clozest, with a monthly cap per salon shown in the plan details; after the cap only free app notifications',
  'Every WhatsApp ends with "Reply STOP"; one WhatsApp number, +91 63016 47629; no shift swaps',
  'Pro = advanced insights, loyalty (every 6th visit 50% off by default, the owner can change it), priority support ("We reply to Pro salons first" and a call-back button, no hour promise)',
  'Every listed feature is built: no "Coming soon"; no feature switches: a feature is on once released',
  'Today\'s reminders, staff hours, offers, walk-ins, ratings and Help stay in every plan',
  'Locked features: one plain card at the end, owner only, never pop-ups',
]
function font(file, family, weight) {
  const b64 = fs.readFileSync(path.join(TOOLS, 'node_modules/@fontsource', file)).toString('base64')
  return `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${b64}) format('woff2')}`
}
function html(css) {
  const langs = LANGS.map((lang) => {
    const L = (k, v) => tr(lang, k, v)
    let group = ''
    return `<section class="lang" lang="${lang}"><h2 class="lang-title">${lang}</h2><div class="doc-grid">${S.map((s) => {
      const head = s.group !== group ? `<h3 class="group-title">${esc(s.group)}</h3>` : ''
      group = s.group
      return `${head}<figure class="shot" id="${lang}-${s.id}" data-id="${s.id}" data-lang="${lang}"><figcaption><b>${s.id}</b> ${esc(s.name)}<br><small>${esc(s.note)}</small></figcaption>
<div class="phone" lang="${lang}">${s.draw(L, lang)}</div></figure>`
    }).join('\n')}</div></section>`
  }).join('\n')
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Clozest partner app · Grow and Pro features (design)</title>
<style>${css}</style></head><body data-w="360">
<header class="doc"><h1>Clozest partner app · Grow and Pro features · design</h1><p>Riya (product designer), 17 Dec 2026. Drawn from partner main 2ca86ba (merged into this branch: words, icons, classes, theme) and the plans round (design/plans 67cffe5). Inputs: docs/plans/features-proposal.md (Fatima) and docs/plans/legal-check.md (Pooja, M1–M9). English, Telugu, Hindi, Tamil, Kannada, Marathi (ta, kn, mr by Lakshmi, language reviewer). Widths: <button data-set="360">360</button> <button data-set="390">390</button> <button data-set="412">412</button> <button data-set="130">360 at 130% text</button></p>
<p>Premanshu's decisions, drawn as given:</p><ul>${DECIDED.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
<p>Also decided by him on 17 Dec 2026 (spec.md §8), drawn plainly:</p><ul>${Object.entries(PENDING).map(([k, v]) => `<li><b>${k}</b> ${esc(v)}</li>`).join('')}</ul></header>
${langs}
<script>function bigText(on){const all=[...document.querySelectorAll('.phone, .phone *')];all.forEach(e=>{if(e.dataset.fs===undefined)e.dataset.fs=getComputedStyle(e).fontSize});all.forEach(e=>{e.style.fontSize=on?(parseFloat(e.dataset.fs)*1.3)+'px':''})}document.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>{const v=b.dataset.set;document.body.dataset.w=v==='130'?'360':v;bigText(v==='130')})</script>
</body></html>`
}

const OUT = HERE
const extraCss = `
${font('poppins/files/poppins-latin-600-normal.woff2', 'Poppins', 600)}
${font('poppins/files/poppins-latin-700-normal.woff2', 'Poppins', 700)}
${font('noto-sans-telugu/files/noto-sans-telugu-telugu-400-normal.woff2', 'Noto Sans Telugu', 400)}
${font('noto-sans-telugu/files/noto-sans-telugu-telugu-700-normal.woff2', 'Noto Sans Telugu', 700)}
${font('noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff2', 'Noto Sans Devanagari', 400)}
${font('noto-sans-devanagari/files/noto-sans-devanagari-devanagari-700-normal.woff2', 'Noto Sans Devanagari', 700)}
${font('noto-sans-tamil/files/noto-sans-tamil-tamil-400-normal.woff2', 'Noto Sans Tamil', 400)}
${font('noto-sans-tamil/files/noto-sans-tamil-tamil-700-normal.woff2', 'Noto Sans Tamil', 700)}
${font('noto-sans-kannada/files/noto-sans-kannada-kannada-400-normal.woff2', 'Noto Sans Kannada', 400)}
${font('noto-sans-kannada/files/noto-sans-kannada-kannada-700-normal.woff2', 'Noto Sans Kannada', 700)}
`
const docCss = `
body{font-family:system-ui,'Noto Sans Telugu','Noto Sans Devanagari','Noto Sans Tamil','Noto Sans Kannada',sans-serif}
.phone{font-family:system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans Telugu','Noto Sans Devanagari','Noto Sans Tamil','Noto Sans Kannada',sans-serif}
.font-display{font-family:'Poppins',system-ui,'Noto Sans Telugu','Noto Sans Devanagari','Noto Sans Tamil','Noto Sans Kannada',sans-serif}
header.doc{padding:16px 24px;max-width:1100px}header.doc h1{font-size:22px;font-weight:700}header.doc p,header.doc li{font-size:14px;color:var(--color-muted)}
header.doc button{border:1px solid var(--color-line);border-radius:8px;padding:2px 10px;color:var(--color-link)}
.lang-title{font-size:20px;font-weight:700;padding:8px 24px;text-transform:uppercase;border-top:1px solid var(--color-line)}
.group-title{flex-basis:100%;font-size:16px;font-weight:700;margin-top:8px}
.doc-grid{display:flex;flex-wrap:wrap;gap:24px;padding:16px 24px;align-items:flex-start}
.shot{display:flex;flex-direction:column;gap:8px;width:min-content}
.shot figcaption{font-size:12px;color:var(--color-muted);width:var(--w)}
body{--w:360px}body[data-w="390"]{--w:390px}body[data-w="412"]{--w:412px}
.phone{width:var(--w);min-height:640px;background:var(--color-bg);border:1px solid var(--color-line);border-radius:20px;overflow:hidden;display:flex;flex-direction:column;color:var(--color-ink)}
.pending{outline:2px dashed var(--color-warn);outline-offset:3px;border-radius:12px;position:relative}
.pending::after{content:attr(data-pending);position:absolute;top:-10px;right:6px;background:var(--color-warn);color:#0a1f44;font:700 10px/1 system-ui;padding:2px 5px;border-radius:6px}
.tabbar-note{font:11px system-ui;color:var(--color-muted);text-align:center;padding:6px;border:1px dashed var(--color-line);margin:4px;border-radius:8px}
.help-word{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
body[data-w="390"] .help-word,body[data-w="412"] .help-word{position:static;width:auto;height:auto;overflow:visible;clip:auto}
body[data-w="390"] .help-pill,body[data-w="412"] .help-pill{border:1px solid var(--color-line);background:var(--color-surface);padding:0 12px;gap:6px}
`
function compileCss(markup) {
  const work = fs.mkdtempSync(path.join(TOOLS, 'build-'))
  fs.writeFileSync(path.join(work, 'all.html'), markup)
  const appCss = fs.readFileSync(path.join(REPO, 'src/index.css'), 'utf8')
  fs.writeFileSync(path.join(work, 'in.css'), `${appCss}\n@source "./all.html";\n`)
  execFileSync(path.join(TOOLS, 'node_modules/.bin/tailwindcss'), ['-i', 'in.css', '-o', 'out.css', '--minify'], { cwd: work, stdio: 'pipe' })
  return fs.readFileSync(path.join(work, 'out.css'), 'utf8')
}
const first = html('')
const css = compileCss(first) + extraCss + docCss
fs.writeFileSync(path.join(OUT, 'all.html'), html(css))

// Every new key is drawn (or named here as described only in spec.md), and every language has every new key
const added = JSON.parse(fs.readFileSync(path.join(HERE, 'strings/en.json'), 'utf8'))
const notDrawn = ['notifications.typeLEAVE_CLOSED', 'notifications.typeLEAVE_REQUESTED', 'notifications.typeLEAVE_APPROVED', 'notifications.typeLEAVE_DECLINED', 'day.askLeaveOne', 'roster.declined', 'loyalty.badPercent', 'customers.waNo']
for (const [ns, keys] of Object.entries(added))
  for (const k of Object.keys(keys)) {
    if (!used.has(`${ns}.${k}`) && !notDrawn.includes(`${ns}.${k}`)) throw new Error(`not drawn and not listed: ${ns}.${k}`)
    for (const lang of LANGS) if (dicts[lang][ns][k] === undefined) throw new Error(`${ns}.${k} missing in ${lang}`)
  }
console.log(`all.html: ${S.length} screens × ${LANGS.length} languages`)

if (process.argv.includes('--no-shots')) process.exit(0)
const require = createRequire(path.join(TOOLS, 'package.json'))
const { chromium } = require('playwright-core')
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const shotsDir = path.join(OUT, 'screenshots')
fs.rmSync(shotsDir, { recursive: true, force: true })
const bad = []
for (const [label, w, big] of [...WIDTHS.map((w) => [String(w), w, false]), ['360-130', 360, true]]) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
  const tab = await ctx.newPage()
  await tab.goto('file://' + path.join(OUT, 'all.html'))
  await tab.evaluate(() => document.fonts.ready)
  await tab.evaluate(([w, big]) => {
    document.body.dataset.w = String(w)
    window.bigText(big)
  }, [w, big])
  const over = await tab.evaluate(() =>
    [...document.querySelectorAll('.phone')].flatMap((p) => {
      const r = p.getBoundingClientRect()
      return [...p.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > r.right + 0.5).map((e) => p.closest('.shot').id + ' ' + e.tagName + ' ' + (e.textContent || '').slice(0, 40))
    }),
  )
  bad.push(...over.map((o) => `${label}: ${o}`))
  fs.mkdirSync(path.join(shotsDir, label), { recursive: true })
  for (const fig of await tab.locator('.shot').all()) {
    const id = await fig.getAttribute('id')
    await fig.locator('.phone').screenshot({ path: path.join(shotsDir, label, `${id}.png`) })
  }
  await ctx.close()
}
await browser.close()
if (bad.length) {
  console.error('Overflow:\n' + bad.join('\n'))
  process.exit(1)
}
console.log('screenshots: ' + fs.readdirSync(shotsDir).map((d) => `${d} ${fs.readdirSync(path.join(shotsDir, d)).length}`).join(', '))
