// Plans round (Riya, product designer): builds design/plans/all.html and its screenshots.
//
// Every app word comes from the partner app's own i18n files (src/i18n/<lang>/*.json on the commit this branch starts
// from) or, for the new words of this round, from design/plans/strings/<lang>.json. The lookup fails loudly: an
// unknown key, a new key that clashes with an existing one, a key missing in a language drawn, or a {placeholder}
// left unfilled stops the build. Classes are the app's own Tailwind classes (src/components/ui.tsx), compiled with
// the app's theme (src/index.css), so the screens look like today's partner app.
//
// Run (tools: tailwindcss@4, @tailwindcss/cli@4, playwright-core, @fontsource/poppins, @fontsource/noto-sans-telugu,
// @fontsource/noto-sans-devanagari installed in a folder outside the repo):
//   PLANS_TOOLS=/home/claude/plans-tools CHROME=/usr/bin/google-chrome node design/plans/build.mjs [--no-shots]
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '../..')
const TOOLS = process.env.PLANS_TOOLS
if (!TOOLS) throw new Error('Set PLANS_TOOLS to the folder with the build tools (see the top of this file)')
const LANGS = ['en', 'te', 'hi']
const WIDTHS = [360, 390, 412]

// ---------- words ----------
const dicts = {}
for (const lang of LANGS) {
  const d = {}
  const dir = path.join(REPO, 'src/i18n', lang)
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) d[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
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
  const out = v.replace(/\{(\w+)\}/g, (whole, name) => {
    if (vars[name] === undefined) throw new Error(`${key} (${lang}): {${name}} not filled`)
    return String(vars[name])
  })
  return out
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// ---------- the plans, exactly as Premanshu gave them ----------
const PLANS = {
  START: { name: 'plans.start', price: 499, for: 'plans.forStart', lead: null, feats: ['plans.fProfile', 'plans.fCustomers', 'plans.fAppointments', 'plans.fVisits'] },
  GROW: { name: 'plans.grow', price: 999, for: 'plans.forGrow', lead: 'plans.fAllStart', feats: ['plans.fReminders', 'plans.fStaff', 'plans.fAnalytics'] },
  PRO: { name: 'plans.pro', price: 1999, for: 'plans.forPro', lead: 'plans.fAllGrow', feats: ['plans.fInsights', 'plans.fLoyalty', 'plans.fSupport'] },
}
const ORDER = ['START', 'GROW', 'PRO']
/** D1, decided 16 Dec 2026: the 30-day free trial gives Grow */
const TRIAL_PLAN = 'GROW'

/**
 * D2, decided 16 Dec 2026: an upgrade pays the difference for the days left, rounded down to the rupee. Days left count today and
 * end the day before the next payment; the cycle is the paid month's own length in days.
 */
function prorate(from, to, daysLeft, cycle) {
  const units = (PLANS[to].price - PLANS[from].price) * daysLeft // whole rupee-days: exact in integers
  return { amount: Math.floor(units / cycle), exact: (units / cycle).toFixed(2), daysLeft, cycle }
}
// The example month: paid 29 Nov 2026, next payment 29 Dec 2026 (30 days); today 16 Dec 2026 (13 days left: 16-28 Dec)
const NEXT = '29 Dec 2026'
const CYCLE = 30
const MID = 13
const LAST = 1 // today 28 Dec 2026, the cycle's last day
const checks = [
  [prorate('GROW', 'PRO', MID, CYCLE), 433, '433.33'],
  [prorate('START', 'GROW', MID, CYCLE), 216, '216.67'],
  [prorate('START', 'PRO', MID, CYCLE), 650, '650.00'],
  [prorate('GROW', 'PRO', LAST, CYCLE), 33, '33.33'],
]
for (const [got, amount, exact] of checks) if (got.amount !== amount || got.exact !== exact) throw new Error(`prorate: ${JSON.stringify(got)}`)

// ---------- the app's pieces (src/components/ui.tsx, same classes) ----------
const card = (inner, cls = '') => `<div class="rounded-2xl border border-line bg-surface p-4 ${cls}">${inner}</div>`
const tones = { info: 'border-line bg-raised text-ink', good: 'border-good/40 bg-good/10 text-good', warn: 'border-warn/40 bg-warn/10 text-warn', bad: 'border-bad/40 bg-bad/10 text-bad' }
const banner = (tone, inner) => `<div class="rounded-xl border px-4 py-3 text-sm ${tones[tone]}">${inner}</div>`
const variants = {
  primary: 'bg-action text-action-ink font-semibold',
  secondary: 'bg-raised text-ink border border-line',
  disabled: 'bg-raised text-muted border border-line opacity-60',
}
const button = (label, v = 'primary', cls = '') =>
  `<button type="button" class="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base ${variants[v]} ${cls}">${esc(label)}</button>`
const pillTones = { brand: 'bg-brand/15 text-link', good: 'bg-good/15 text-good', warn: 'bg-warn/15 text-warn', muted: 'bg-raised text-muted' }
const pill = (tone, label) => `<span class="inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${pillTones[tone]}">${esc(label)}</span>`
const link = (label) => `<span class="text-link underline">${esc(label)}</span>`
/** Settled by Premanshu on 16 Dec 2026 (~17:50): drawn plainly, no longer marked */
const SETTLED = new Set(['D1', 'D2', 'D4'])
const pending = (id, inner) => (SETTLED.has(id) ? inner : `<div class="pending" data-pending="${id}">${inner}</div>`)
const helpIcon = `<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M9.4 9.2a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.4-2.6 4"/><circle cx="12" cy="17.4" r="0.6" fill="currentColor" stroke="none"/></svg>`
const lockIcon = `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/></svg>`

/** Page with a title bar (Page in ui.tsx): back arrow, title, Help ("?" below 390 px, the "? Help" pill from 390). */
function page(L, title, body, { back = true } = {}) {
  return `<div class="flex flex-1 flex-col">
<header class="sticky top-0 z-10 flex min-h-14 items-center gap-2 bg-surface px-2 shadow-bar">
${back ? `<button type="button" class="flex h-11 w-11 items-center justify-center rounded-full text-xl" aria-label="${esc(L('common.back'))}">←</button>` : ''}
<h1 class="min-w-0 flex-1 font-display text-lg font-semibold break-words ${back ? '' : 'px-2'}">${esc(title)}</h1>
<span class="relative ml-auto inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-full text-sm text-link min-[390px]:gap-1.5 min-[390px]:border min-[390px]:border-line min-[390px]:bg-surface min-[390px]:px-3 help-pill">${helpIcon}<span class="help-word">${esc(L('help.button'))}</span></span>
</header>
<main class="flex flex-1 flex-col gap-4 px-4 py-4">${body}</main></div>`
}
/** A tab screen (inside Shell): the heading in the page; its top bar and the tab bar are not drawn here. */
const tabPage = (title, body) =>
  `<div class="flex flex-1 flex-col"><div class="tabbar-note">top bar (not drawn)</div><main class="flex flex-1 flex-col gap-4 px-4 py-4">${title ? `<h1 class="font-display text-xl font-bold break-words">${esc(title)}</h1>` : ''}${body}</main><div class="tabbar-note">tab bar (not drawn)</div></div>`

/** One plan as a radio card (OpenRequestPicker's Choice: border-2, brand when picked) or as a plain card. */
function planCard(L, key, { checked = false, radio = true, pills = [] } = {}) {
  const p = PLANS[key]
  const feats = `${p.lead ? `<p class="text-sm text-muted">${esc(L(p.lead))}</p>` : ''}<ul class="ml-5 list-disc text-sm">${p.feats.map((f) => `<li>${esc(L(f))}</li>`).join('')}</ul>`
  const head = `<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"><p class="font-semibold">${esc(L(p.name))}</p>${pills.map(([tone, label]) => pill(tone, label)).join('')}</div>
<p class="text-lg font-bold">${esc(L('subscription.priceAMonth', { price: p.price }))}</p>
<p class="text-sm text-muted">${esc(L(p.for))}</p>${feats}`
  if (!radio) return card(`<div class="flex min-w-0 flex-col gap-1 break-words">${head}</div>`)
  return `<label class="relative flex min-h-16 cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 ${checked ? 'border-brand bg-brand/10' : 'border-line bg-surface'}">
<span aria-hidden="true" class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${checked ? 'border-brand' : 'border-muted'}">${checked ? '<span class="h-3 w-3 rounded-full bg-brand"></span>' : ''}</span>
<span class="flex min-w-0 flex-1 flex-col gap-1 break-words">${head}</span></label>`
}
function planGroup(L, picked, pillsFor = () => [], { intro = true } = {}) {
  return `<fieldset class="flex flex-col gap-3"><legend class="mb-2 font-medium">${esc(L('plans.choose'))}</legend>
${intro ? `<p class="-mt-1 text-sm text-muted">${esc(L('plans.everyPlan'))}</p>` : ''}
${ORDER.map((k) => planCard(L, k, { checked: k === picked, pills: pillsFor(k) })).join('')}</fieldset>`
}
/** The status card (SubscriptionPage's first Card), with the plan's name in place of the single price. */
function statusCard(L, planKey, rows, { trialPending = false } = {}) {
  const name = `<p class="text-2xl font-bold">${esc(L(PLANS[planKey].name))}</p>`
  const dl = `<dl class="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">${rows.map(([dt, dd]) => `<dt class="text-muted">${esc(dt)}</dt><dd class="font-medium">${esc(dd)}</dd>`).join('')}</dl>`
  return card(`<p class="text-sm text-muted">${esc(L('subscription.forYourSalon'))}</p>${trialPending ? pending('D1', name) : name}<p class="text-sm text-muted">${esc(L('subscription.priceAMonth', { price: PLANS[planKey].price }))}</p>${dl}`, 'flex flex-col gap-2')
}
function goodToKnow(L, { owner = true, googlePlay = false } = {}) {
  return card(`<p class="font-medium">${esc(L('subscription.goodToKnow'))}</p>
<ul class="ml-5 list-disc text-muted"><li>${esc(L('subscription.goodFree'))}</li>${owner ? `<li>${esc(L('plans.goodChange'))}</li>` : ''}<li>${esc(L('subscription.goodTold'))}</li>
<li>${esc(L(googlePlay ? 'subscription.goodStopGooglePlay' : 'subscription.goodStop'))}</li><li>${pending('D4', esc(L('subscription.goodNoRefund')))}</li></ul>
<div class="mt-1 flex flex-wrap gap-x-4">${link(L('subscription.refundPolicy'))}${link(L('subscription.terms'))}${link(L('subscription.askUs'))}</div>`, 'flex flex-col gap-1 text-sm')
}
/** The locked features: one plain card at the end, owner only (Dashboard's MoreGraphs, same look). */
function lockedCard(L, planKey, title = 'plans.moreHigher', linkKey = 'plans.changePlan') {
  const groups = ORDER.slice(ORDER.indexOf(planKey) + 1)
  if (!groups.length) return ''
  return `<section class="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4"><span class="mt-0.5 shrink-0 text-muted">${lockIcon}</span>
<div class="flex min-w-0 flex-1 flex-col gap-2 break-words"><h2 class="font-medium">${esc(L(title))}</h2>
${groups.map((g) => `<div><p class="text-sm text-muted">${esc(L('customers.availableOn', { plan: L(PLANS[g].name) }))}</p><p class="text-sm">${PLANS[g].feats.map((f) => esc(L(f))).join(' · ')}</p></div>`).join('')}
<span class="inline-flex min-h-11 items-center self-start text-sm text-link underline">${esc(L(linkKey))}</span></div></section>`
}
const whatsIn = (L, k) =>
  card(`<p class="font-medium">${esc(L('plans.whatsIn', { plan: L(PLANS[k].name) }))}</p>${PLANS[k].lead ? `<p class="text-sm text-muted">${esc(L(PLANS[k].lead))}</p>` : ''}<ul class="ml-5 list-disc text-sm">${PLANS[k].feats.map((f) => `<li>${esc(L(f))}</li>`).join('')}</ul>`, 'flex flex-col gap-1')
const muted = (s, cls = '') => `<p class="text-sm text-muted ${cls}">${esc(s)}</p>`
const english = (L, lang) => (lang !== 'en' ? `<p class="text-sm">${esc(L('subscription.nextScreenEnglish'))}</p>` : '')
const autoPayRows = (L) => [[L('subscription.now'), L('subscription.stateAutoPay')], [L('subscription.paidUntilLabel'), NEXT]]
const trialRows = (L) => [[L('subscription.now'), L('subscription.stateTrial')], [L('subscription.freeTrialLabel'), L('subscription.untilDay', { day: NEXT })]]
const ownerAutoPay = (L, k) =>
  card(`${muted(L('subscription.autoPayNothingToDoNext', { price: PLANS[k].price, day: NEXT }))}${button(L('plans.changePlan'), 'secondary')}`, 'flex flex-col gap-2')

/** The Change plan screen's summary for one choice. */
function upgradeSummary(L, from, to, daysLeft, { scheduled = null } = {}) {
  const p = prorate(from, to, daysLeft, CYCLE)
  return {
    p,
    html: pending('D2', card(`<p class="font-medium">${esc(L('plans.upTitle', { plan: L(PLANS[to].name) }))}</p>
<p class="text-sm">${esc(L('plans.upNow', { amount: p.amount, count: daysLeft, day: NEXT }))}</p>
<p class="text-xs text-muted">${esc(L('plans.upMath', { newPrice: PLANS[to].price, oldPrice: PLANS[from].price, count: daysLeft, cycle: CYCLE, exact: p.exact }))}</p>
<p class="text-sm">${esc(L('plans.upThen', { day: NEXT, price: PLANS[to].price }))}</p>
${scheduled ? `<p class="text-sm">${esc(L('plans.cancelsScheduled', { plan: L(PLANS[scheduled].name), day: NEXT }))}</p>` : ''}
<p class="text-sm text-muted">${esc(L('plans.newApproval'))}</p>`, 'flex flex-col gap-2')),
  }
}
function downgradeSummary(L, from, to) {
  return pending('D4', card(`<p class="font-medium">${esc(L('plans.downTitle', { plan: L(PLANS[to].name), day: NEXT }))}</p>
<p class="text-sm">${esc(L('plans.downKeep', { plan: L(PLANS[from].name) }))}</p>
<p class="text-sm">${esc(L('plans.downThen', { day: NEXT, price: PLANS[to].price }))}</p>
<p class="text-sm text-muted">${esc(L('plans.newApproval'))}</p>`, 'flex flex-col gap-2'))
}
const currentPill = (L, current) => (k) => (k === current ? [['brand', L('plans.yourPlan')]] : [])
function changePage(L, lang, current, picked, below, pills = currentPill(L, current)) {
  return page(L, L('plans.changePlan'), `${planGroup(L, picked, pills, { intro: false })}${below}`)
}
const actions = (L, lang, label, problem = '') => `<div class="flex flex-col gap-2">${problem}${english(L, lang)}${button(label)}</div>`

// ---------- the screens ----------
const S = []
const screen = (id, name, note, pend, draw) => S.push({ id, name, note, pend, draw })

screen('01', 'Subscription · before approval (owner)', 'State NONE. The three plans are shown to read, without radios: nothing to choose or pay yet. "From ₹499" is the smallest plan.', [], (L) =>
  page(L, L('subscription.title'), `${card(`<p class="text-sm text-muted">${esc(L('subscription.forYourSalon'))}</p><p class="text-2xl font-bold">${esc(L('plans.fromPrice', { price: 499 }))}</p>${muted(L('subscription.freeOnceApproved'))}`, 'flex flex-col gap-2')}
${card(muted(L('subscription.nothingToPayYet')))}
<p class="-mb-2 font-medium">${esc(L('plans.planLabel'))}</p>${muted(L('plans.everyPlan'))}${ORDER.map((k) => planCard(L, k, { radio: false })).join('')}${goodToKnow(L)}`))

screen('02', 'Subscription · free trial, owner, website: three radio cards, the trial plan preselected', 'State TRIAL. The radio group replaces the single "₹500 a month" card; the button and the line under it show the picked plan\'s price. Payment through Razorpay as today (nothing taken before the trial ends).', ['D1'], (L, lang) => {
  const k = TRIAL_PLAN
  return page(L, L('subscription.title'), `${statusCard(L, k, trialRows(L), { trialPending: true })}
${pending('D1', planGroup(L, k, (x) => (x === TRIAL_PLAN ? [['brand', L('plans.inTrial')]] : [])))}
${muted(L('plans.trialPick', { day: NEXT, plan: L(PLANS[TRIAL_PLAN].name) }))}
<div class="flex flex-col gap-2">${english(L, lang)}${button(L('subscription.setUpAutoPay'))}<p class="text-center text-sm text-muted">${esc(L('subscription.approveOnce', { price: PLANS[k].price, day: NEXT }))}</p></div>${goodToKnow(L)}`)
})

screen('03', 'Subscription · free trial, owner picked Clozest Start', 'Only the picked radio and the price under the button change. The trial keeps the trial plan until its end.', ['D1'], (L, lang) =>
  page(L, L('subscription.title'), `${statusCard(L, TRIAL_PLAN, trialRows(L), { trialPending: true })}
${planGroup(L, 'START', (x) => (x === TRIAL_PLAN ? [['brand', L('plans.inTrial')]] : []))}
${muted(L('plans.trialPick', { day: NEXT, plan: L(PLANS[TRIAL_PLAN].name) }))}
<div class="flex flex-col gap-2">${english(L, lang)}${button(L('subscription.setUpAutoPay'))}<p class="text-center text-sm text-muted">${esc(L('subscription.approveOnce', { price: PLANS.START.price, day: NEXT }))}</p></div>${goodToKnow(L)}`))

screen('04', 'Subscription · free trial, Play Store app (paying opens when the trial ends)', 'isApp() and inAppPayFrom in the future: as today, nothing to pay yet; the owner can already pick the plan to pay for later (kept on the phone until paying opens).', ['D1'], (L) =>
  page(L, L('subscription.title'), `${statusCard(L, TRIAL_PLAN, trialRows(L), { trialPending: true })}
${planGroup(L, TRIAL_PLAN, (x) => (x === TRIAL_PLAN ? [['brand', L('plans.inTrial')]] : []))}
${card(muted(L('subscription.inAppFrom', { day: NEXT })))}${goodToKnow(L)}`))

screen('05', 'Subscription · Play Store app, trial over: Google\'s choice screen next', 'As today: the guide line before Google\'s choice screen (Razorpay or Google Play), with the picked plan\'s price. Each plan is its own Google Play product (backend).', ['D3'], (L) =>
  page(L, L('subscription.title'), `${banner('warn', esc(L('subscription.gracePayBy', { what: L('subscription.endedTrial'), day: '1 Jan 2027' })))}
${statusCard(L, 'START', [[L('subscription.now'), L('subscription.stateNotPaidPayBy', { day: '1 Jan 2027' })], [L('subscription.freeTrialLabel'), L('subscription.untilDay', { day: NEXT })]])}
${pending('D3', muted(L('plans.afterTrialStart', { plan: L(PLANS.START.name) })))}
${planGroup(L, TRIAL_PLAN)}
<div class="flex flex-col gap-2"><p class="text-sm">${esc(L('subscription.inAppChoiceGuide', { price: PLANS[TRIAL_PLAN].price }))}</p>${button(L('subscription.payPrice', { price: PLANS[TRIAL_PLAN].price }))}<p class="text-center text-sm text-muted">${esc(L('subscription.payNowThenMonthlyApp', { price: PLANS[TRIAL_PLAN].price }))}</p></div>${goodToKnow(L)}`))

screen('06', 'Subscription · trial ended unpaid (grace), owner, website', 'State GRACE. Until he pays the salon has Start\'s features; nothing is deleted. The radios keep the trial plan picked; Pay shows its price.', ['D1', 'D3'], (L, lang) =>
  page(L, L('subscription.title'), `${banner('warn', esc(L('subscription.gracePayBy', { what: L('subscription.endedTrial'), day: '16 Dec 2026' })))}
${statusCard(L, 'START', [[L('subscription.now'), L('subscription.stateNotPaidPayBy', { day: '16 Dec 2026' })], [L('subscription.freeTrialLabel'), L('subscription.untilDay', { day: '13 Dec 2026' })]])}
${pending('D3', muted(L('plans.afterTrialStart', { plan: L(PLANS.START.name) })))}
${planGroup(L, TRIAL_PLAN)}
<div class="flex flex-col gap-2">${english(L, lang)}${button(L('subscription.payPrice', { price: PLANS[TRIAL_PLAN].price }))}<p class="text-center text-sm text-muted">${esc(L('subscription.payNowThenMonthly', { price: PLANS[TRIAL_PLAN].price }))}</p></div>${goodToKnow(L)}`))

screen('07', 'Subscription · hidden (not paid), owner', 'State HIDDEN, enforced. Same as today plus the radios; paying any plan makes the salon visible again. This screen exists only if Start after the trial needs ₹499 (D3, being confirmed); if Start is free, an unpaid salon stays visible on Start and this screen goes.', ['D3'], (L, lang) =>
  page(L, L('subscription.title'), `${pending('D3', banner('bad', esc(L('subscription.hiddenUntilPaid'))))}
${statusCard(L, 'START', [[L('subscription.now'), L('subscription.stateHidden')], [L('subscription.freeTrialLabel'), L('subscription.untilDay', { day: '13 Dec 2026' })]])}
${pending('D3', muted(L('plans.afterTrialStart', { plan: L(PLANS.START.name) })))}
${planGroup(L, 'START')}
<div class="flex flex-col gap-2">${english(L, lang)}${button(L('subscription.payPrice', { price: PLANS.START.price }))}<p class="text-center text-sm text-muted">${esc(L('subscription.payNowThenMonthly', { price: PLANS.START.price }))}</p></div>${goodToKnow(L)}`))

screen('08', 'Subscription · AutoPay on (UPI), Clozest Grow, owner', 'State AUTOPAY. "Change plan" (secondary) on the AutoPay card. What\'s in the plan, then the locked features as one plain card at the end (owner only).', [], (L) =>
  page(L, L('subscription.title'), `${statusCard(L, 'GROW', autoPayRows(L))}${ownerAutoPay(L, 'GROW')}${whatsIn(L, 'GROW')}${goodToKnow(L)}${lockedCard(L, 'GROW')}`))

screen('09', 'Subscription · AutoPay on, Clozest Pro, owner', 'The biggest plan: no locked card.', [], (L) =>
  page(L, L('subscription.title'), `${statusCard(L, 'PRO', autoPayRows(L))}${ownerAutoPay(L, 'PRO')}${whatsIn(L, 'PRO')}${goodToKnow(L)}`))

screen('10', 'Change plan · opened (own plan picked)', 'New screen /subscription/plan, back to Subscription. No main button until another plan is picked.', [], (L) =>
  changePage(L, null, 'GROW', 'GROW', muted(L('plans.pickOther'))))

screen('11', 'Change plan · upgrade Grow → Pro mid-month (13 of 30 days left)', '(1999 − 999) × 13 ÷ 30 = 433.33 → ₹433 now; from 29 Dec ₹1999 by the new AutoPay.', ['D2'], (L, lang) => {
  const u = upgradeSummary(L, 'GROW', 'PRO', MID)
  return changePage(L, lang, 'GROW', 'PRO', `${u.html}${actions(L, lang, L('plans.upButton', { amount: u.p.amount }))}`)
})

screen('12', 'Change plan · downgrade Grow → Start (from the next payment)', 'Nothing taken today; Grow stays until 29 Dec; a new AutoPay for ₹499 starting 29 Dec is approved once.', ['D4'], (L, lang) =>
  changePage(L, lang, 'GROW', 'START', `${downgradeSummary(L, 'GROW', 'START')}${actions(L, lang, L('plans.downButton', { day: NEXT }))}`))

screen('13', 'Change plan · upgrade on the last day of the month (1 day left)', 'Today 28 Dec, next payment 29 Dec: (1999 − 999) × 1 ÷ 30 = 33.33 → ₹33.', ['D2'], (L, lang) => {
  const u = upgradeSummary(L, 'GROW', 'PRO', LAST)
  return changePage(L, lang, 'GROW', 'PRO', `${u.html}${actions(L, lang, L('plans.upButton', { amount: u.p.amount }))}`)
})

screen('14', 'Change plan · upgraded to Pro today, now picks Grow again (same day)', 'The ₹433 paid this morning is not refunded; Pro stays until 29 Dec, then Grow ₹999. One more AutoPay approval.', ['D4'], (L, lang) =>
  changePage(L, lang, 'PRO', 'GROW', `${downgradeSummary(L, 'PRO', 'GROW')}${actions(L, lang, L('plans.downButton', { day: NEXT }))}`))

screen('15', 'Change plan · a downgrade is waiting, owner upgrades instead', 'On Grow with Start due from 29 Dec; picks Pro: pays the Grow → Pro difference, and the change to Start is cancelled.', ['D2'], (L, lang) => {
  const u = upgradeSummary(L, 'GROW', 'PRO', MID, { scheduled: 'START' })
  const pills = (k) => (k === 'GROW' ? [['brand', L('plans.yourPlan')]] : k === 'START' ? [['muted', L('plans.fromDayLabel', { day: NEXT })]] : [])
  return changePage(L, lang, 'GROW', 'PRO', `${u.html}${actions(L, lang, L('plans.upButton', { amount: u.p.amount }))}`, pills)
})

screen('16', 'Change plan · during the free trial, AutoPay already set up', 'State AUTOPAY with the first payment at the trial\'s end: nothing to pay now in either direction; one new AutoPay approval.', ['D1'], (L, lang) =>
  changePage(L, lang, 'GROW', 'PRO', `${card(`<p class="font-medium">${esc(L('plans.trialSwitchTitle', { plan: L(PLANS.PRO.name) }))}</p><p class="text-sm">${esc(L('plans.trialSwitch', { day: NEXT, price: PLANS.PRO.price }))}</p><p class="text-sm text-muted">${esc(L('plans.newApproval'))}</p>`, 'flex flex-col gap-2')}${actions(L, lang, L('plans.trialSwitchButton', { plan: L(PLANS.PRO.name) }))}`))

screen('17', 'Change plan · approval left unfinished (Razorpay closed, UPI app abandoned, Back pressed)', 'CheckoutStopped CLOSED: back on the same screen with the same choice; nothing changed and the old AutoPay runs on.', [], (L, lang) => {
  const u = upgradeSummary(L, 'GROW', 'PRO', MID)
  return changePage(L, lang, 'GROW', 'PRO', `${banner('info', esc(L('plans.nothingChanged', { plan: L(PLANS.GROW.name) })))}${u.html}${actions(L, lang, L('plans.upButton', { amount: u.p.amount }))}`)
})

screen('18', 'Change plan · declined in the UPI app / payment failed', 'CheckoutStopped FAILED: the existing failure line, then "Nothing changed". Try again stays one tap away.', [], (L, lang) => {
  const u = upgradeSummary(L, 'GROW', 'PRO', MID)
  const prob = banner('bad', `<p>${esc(L('subscription.failedMoneyTaken', { reason: L('subscription.paymentFailed') }))}</p><p class="mt-1">${esc(L('plans.nothingChanged', { plan: L(PLANS.GROW.name) }))}</p>`)
  return changePage(L, lang, 'GROW', 'PRO', `${u.html}${actions(L, lang, L('plans.upButton', { amount: u.p.amount }), prob)}`)
})

screen('19', 'Change plan · offline', 'The plans come from the page already loaded; the tap fails before Razorpay opens with the app\'s own NETWORK words. Nothing changed.', [], (L, lang) => {
  const u = upgradeSummary(L, 'GROW', 'PRO', MID)
  return changePage(L, lang, 'GROW', 'PRO', `${u.html}${actions(L, lang, L('plans.upButton', { amount: u.p.amount }), banner('bad', esc(L('error.NETWORK'))))}`)
})

screen('20', 'Change plan · a change already waiting (another phone or tab)', 'The backend refuses a second change while one waits for its approval (new error code); the screen says which and what to do.', [], (L, lang) => {
  const u = upgradeSummary(L, 'GROW', 'PRO', MID)
  return changePage(L, lang, 'GROW', 'PRO', `${u.html}${actions(L, lang, L('plans.upButton', { amount: u.p.amount }), banner('bad', esc(L('plans.changeWaiting', { plan: L(PLANS.PRO.name) }))))}`)
})

screen('21', 'Subscription · approved, being checked (right after the UPI PIN)', 'As today\'s "checking" outcome, with Check again. The old AutoPay is still on until the new one is confirmed.', [], (L) =>
  page(L, L('subscription.title'), `${banner('info', `<p>${esc(L('subscription.checking'))}</p>${button(L('subscription.checkAgain'), 'secondary', 'mt-2')}`)}${statusCard(L, 'GROW', autoPayRows(L))}${whatsIn(L, 'GROW')}${goodToKnow(L)}`))

screen('22', 'Subscription · came back after leaving mid-approval', 'The page reads the waiting change from the backend (new field), so leaving or Back never loses it and Change plan is not offered twice.', [], (L) =>
  page(L, L('subscription.title'), `${banner('info', esc(L('plans.changingTo', { plan: L(PLANS.PRO.name) })))}${statusCard(L, 'GROW', autoPayRows(L))}${card(muted(L('subscription.autoPayNothingToDoNext', { price: PLANS.GROW.price, day: NEXT })))}${whatsIn(L, 'GROW')}${goodToKnow(L)}`))

screen('23', 'Subscription · upgrade done', 'Pro from today; ₹433 taken; next ₹1999 on 29 Dec; old ₹999 AutoPay cancelled after the new one was approved.', ['D2'], (L) => {
  const p = prorate('GROW', 'PRO', MID, CYCLE)
  return page(L, L('subscription.title'), `${banner('good', esc(L('plans.upDone', { plan: L(PLANS.PRO.name), amount: p.amount, price: PLANS.PRO.price, day: NEXT })))}${statusCard(L, 'PRO', autoPayRows(L))}${ownerAutoPay(L, 'PRO')}${whatsIn(L, 'PRO')}${goodToKnow(L)}`)
})

screen('24', 'Subscription · downgrade waiting for its day', 'The status card gets a "From 29 Dec" row; Grow stays until then. Change plan stays (a new change needs one more approval).', ['D4'], (L) =>
  page(L, L('subscription.title'), `${banner('good', esc(L('plans.downDone', { plan: L(PLANS.START.name), day: NEXT, price: PLANS.START.price, current: L(PLANS.GROW.name) })))}
${statusCard(L, 'GROW', [...autoPayRows(L), [L('plans.fromDayLabel', { day: NEXT }), L('plans.planAndPrice', { plan: L(PLANS.START.name), price: PLANS.START.price })]])}
${card(`${muted(L('subscription.autoPayNothingToDoNext', { price: PLANS.START.price, day: NEXT }))}${button(L('plans.changePlan'), 'secondary')}`, 'flex flex-col gap-2')}${whatsIn(L, 'GROW')}${goodToKnow(L)}${lockedCard(L, 'GROW')}`))

screen('25', 'Subscription · Google Play subscriber: Change plan opens Google Play\'s own sheet', 'googlePlay true. Change plan opens Google Play\'s plan-change sheet (not drawn: Google\'s screen); Google works out what is paid today.', [], (L) =>
  page(L, L('subscription.title'), `${statusCard(L, 'GROW', autoPayRows(L))}
${card(`${muted(L('subscription.autoPayNothingToDoNext', { price: PLANS.GROW.price, day: NEXT }))}${muted(L('plans.playChange'))}${button(L('plans.changePlan'), 'secondary')}${muted(L('subscription.googlePlayManage'))}<span class="text-link font-medium underline">${esc(L('subscription.googlePlayManageButton'))}</span>`, 'flex flex-col gap-2')}
<div class="google-sheet">Google Play's own plan-change sheet opens over the app here (Google's screen, not ours)</div>${whatsIn(L, 'GROW')}${goodToKnow(L, { googlePlay: true })}${lockedCard(L, 'GROW')}`))

screen('26', 'Subscription · helper or barber (not the owner)', 'Read-only: the plan\'s name and what\'s in it; no Change plan, no radios, no locked card.', [], (L) =>
  page(L, L('subscription.title'), `${statusCard(L, 'GROW', autoPayRows(L))}${card(`${muted(L('subscription.onlyOwnerPaysNamed', { name: 'Ravi Kumar' }))}${muted(L('plans.onlyOwnerChoosesNamed', { name: 'Ravi Kumar' }))}`, 'flex flex-col gap-1')}${whatsIn(L, 'GROW')}${goodToKnow(L, { owner: false })}`))

screen('27', 'You tab · the subscription row names the plan', 'Profile.tsx SubscriptionRow: the plan\'s name before today\'s one-line summary.', [], (L) =>
  tabPage(L('profile.title'), `<div class="block">${card(`<div class="min-w-0"><p class="font-medium">${esc(L('profile.subscription'))}</p><p class="text-sm text-muted">${esc(L('plans.summaryWithPlan', { plan: L(PLANS.GROW.name), summary: L('subscription.summaryAutoPayNext', { price: PLANS.GROW.price, day: NEXT }) }))}</p></div><span aria-hidden="true" class="shrink-0 text-link">${esc(L('profile.open'))}</span>`, 'flex items-center justify-between gap-3')}</div>`))

screen('28', 'Today · the trial-ends banner (owner, last week of the trial)', 'SubscriptionBanner: no single price any more; it asks him to pick a plan. Website line; the Play Store app has its own (bannerTrialEndsApp).', [], (L) =>
  tabPage(null, banner('info', `${esc(L('plans.bannerTrialEnds', { day: NEXT }))} <span class="font-medium underline">${esc(L('subscription.setUpAutoPay'))}</span>`)))

screen('29', 'Dashboard · Start plan: the existing locked card (unchanged, for reference)', 'Dashboard.tsx MoreGraphs on main ce9edb8, as it is; its "See plans" opens Subscription, where the plans now are.', [], (L) =>
  tabPage(L('dash.title'), `${card(`<p class="font-medium">${esc(L('dash.visitsTitle'))}</p><div class="graph-stub"></div>`, 'flex flex-col gap-2')}
<section class="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4"><span class="mt-0.5 shrink-0 text-muted">${lockIcon}</span><div class="flex min-w-0 flex-1 flex-col gap-2 break-words"><h2 class="font-medium">${esc(L('dash.moreGraphs'))}</h2>
<div><p class="text-sm text-muted">${esc(L('customers.availableOn', { plan: L('plans.grow') }))}</p><p class="text-sm">${['dash.customersTitle', 'dash.dueTitle', 'dash.backTitle'].map((k) => esc(L(k))).join(' · ')}</p></div>
<div><p class="text-sm text-muted">${esc(L('customers.availableOn', { plan: L('plans.pro') }))}</p><p class="text-sm">${['dash.incomeTitle', 'dash.servicesTitle', 'dash.barbersTitle'].map((k) => esc(L(k))).join(' · ')}</p></div>
<span class="inline-flex min-h-11 items-center self-start text-sm text-link underline">${esc(L('customers.seePlans'))}</span></div></section>`))

// ---------- the page ----------
const PENDING = {
  D3: 'After an unpaid trial the salon drops to Start\'s features and keeps its data (decided). Still being confirmed: does Start then need ₹499 (drawn: as today, pay by the 3rd day or customers can\'t find the salon) or stay usable for free',
  D5: 'Which part of today\'s reminders and staff hours stays in Start (see spec.md)',
}
const DECIDED = [
  'D1 The 30-day free trial gives Clozest Grow',
  'D2 An upgrade charges the pro-rated difference for the days left now, rounded down; the new features start today',
  'D4 A downgrade is not refunded: the higher plan runs to the next payment date, then the lower price starts',
  'D3 (part) An unpaid trial drops to Start\'s features, data kept',
]
function font(file, family, weight, range) {
  const b64 = fs.readFileSync(path.join(TOOLS, 'node_modules/@fontsource', file)).toString('base64')
  return `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${b64}) format('woff2')${range ? `;unicode-range:${range}` : ''}}`
}
function html(css) {
  const langs = LANGS.map((lang) => {
    const L = (k, v) => tr(lang, k, v)
    return `<section class="lang" lang="${lang}"><h2 class="lang-title">${lang}</h2><div class="doc-grid">${S.map(
      (s) => `<figure class="shot" id="${lang}-${s.id}" data-id="${s.id}" data-lang="${lang}"><figcaption><b>${s.id}</b> ${esc(s.name)}${s.pend.filter((p) => !SETTLED.has(p)).length ? ` <i>pending: ${s.pend.filter((p) => !SETTLED.has(p)).join(', ')}</i>` : ''}<br><small>${esc(s.note)}</small></figcaption>
<div class="phone" lang="${lang}">${s.draw(L, lang)}</div></figure>`,
    ).join('\n')}</div></section>`
  }).join('\n')
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Clozest partner app · Plans round (design)</title>
<style>${css}</style></head><body data-w="360">
<header class="doc"><h1>Clozest partner app · Plans round · design</h1><p>Riya (product designer). Drawn from partner main ce9edb8 and backend main c52178a. Plans exactly as Premanshu gave them. English, Telugu, Hindi. Widths: <button data-set="360">360</button> <button data-set="390">390</button> <button data-set="412">412</button> <button data-set="130">360 at 130% text</button></p>
<p>Decided by Premanshu (16 Dec 2026), drawn plainly:</p><ul>${DECIDED.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
<p>Dashed yellow boxes are <b>still pending his decision</b>:</p><ul>${Object.entries(PENDING).map(([k, v]) => `<li><b>${k}</b> ${esc(v)}</li>`).join('')}</ul></header>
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
`
const docCss = `
body{font-family:system-ui,'Noto Sans Telugu','Noto Sans Devanagari',sans-serif}
.phone{font-family:system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans Telugu','Noto Sans Devanagari',sans-serif}
.font-display{font-family:'Poppins',system-ui,'Noto Sans Telugu','Noto Sans Devanagari',sans-serif}
header.doc{padding:16px 24px;max-width:1100px}header.doc h1{font-size:22px;font-weight:700}header.doc p,header.doc li{font-size:14px;color:var(--color-muted)}
header.doc button{border:1px solid var(--color-line);border-radius:8px;padding:2px 10px;color:var(--color-link)}
.lang-title{font-size:20px;font-weight:700;padding:8px 24px;text-transform:uppercase;border-top:1px solid var(--color-line)}
.doc-grid{display:flex;flex-wrap:wrap;gap:24px;padding:16px 24px;align-items:flex-start}
.shot{display:flex;flex-direction:column;gap:8px;width:min-content}
.shot figcaption{font-size:12px;color:var(--color-muted);width:var(--w)}.shot figcaption i{color:var(--color-warn)}
body{--w:360px}body[data-w="390"]{--w:390px}body[data-w="412"]{--w:412px}
.phone{width:var(--w);min-height:640px;background:var(--color-bg);border:1px solid var(--color-line);border-radius:20px;overflow:hidden;display:flex;flex-direction:column;color:var(--color-ink)}
.pending{outline:2px dashed var(--color-warn);outline-offset:3px;border-radius:16px;position:relative}
.pending::after{content:attr(data-pending);position:absolute;top:-10px;right:6px;background:var(--color-warn);color:#0a1f44;font:700 10px/1 system-ui;padding:2px 5px;border-radius:6px}
.tabbar-note{font:11px system-ui;color:var(--color-muted);text-align:center;padding:6px;border:1px dashed var(--color-line);margin:4px;border-radius:8px}
.google-sheet{border:1px dashed var(--color-muted);border-radius:16px;padding:16px;font-size:13px;color:var(--color-muted);text-align:center}
.graph-stub{height:90px;border-radius:12px;background:repeating-linear-gradient(90deg,var(--color-raised) 0 22px,transparent 22px 34px)}
.help-word{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
body[data-w="390"] .help-word,body[data-w="412"] .help-word{position:static;width:auto;height:auto;overflow:visible;clip:auto}
body[data-w="390"] .help-pill,body[data-w="412"] .help-pill{border:1px solid var(--color-line);background:var(--color-surface);padding:0 12px;gap:6px}
`

// Tailwind with the app's theme: src/index.css as it is, scanning all.html
function compileCss(markup) {
  const work = fs.mkdtempSync(path.join(TOOLS, 'build-'))
  fs.writeFileSync(path.join(work, 'all.html'), markup)
  const appCss = fs.readFileSync(path.join(REPO, 'src/index.css'), 'utf8')
  fs.writeFileSync(path.join(work, 'in.css'), `${appCss}\n@source "./all.html";\n`)
  execFileSync(path.join(TOOLS, 'node_modules/.bin/tailwindcss'), ['-i', 'in.css', '-o', 'out.css', '--minify'], { cwd: work, stdio: 'pipe' })
  return fs.readFileSync(path.join(work, 'out.css'), 'utf8')
}
const first = html('')
// The min-[390px]: variants follow the viewport; the frames are narrower than the window, so the doc CSS sets the
// 390+ look of the Help pill by the frame's width instead
const css = compileCss(first) + extraCss + docCss
const page1 = html(css)
fs.writeFileSync(path.join(OUT, 'all.html'), page1)

// Every new key is used, and every language has every new key
const added = JSON.parse(fs.readFileSync(path.join(HERE, 'strings/en.json'), 'utf8'))
for (const [ns, keys] of Object.entries(added))
  for (const k of Object.keys(keys)) {
    if (!used.has(`${ns}.${k}`) && !['plans.bannerTrialEndsApp', 'plans.onlyOwnerChooses', 'plans.summaryNone'] /* not drawn: the Play Store app's banner, the unnamed owner, the You tab before approval */.includes(`${ns}.${k}`)) console.warn(`not drawn: ${ns}.${k}`)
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
  // 130%: the text grows and the spacing stays, as with Android's font size setting
  await tab.evaluate(([w, big]) => {
    document.body.dataset.w = String(w)
    window.bigText(big)
  }, [w, big])
  // Nothing may stick out of a phone: any element wider than its frame is a finding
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
