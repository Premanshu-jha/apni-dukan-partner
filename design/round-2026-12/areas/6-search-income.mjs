import { screen, page, tabs, card, banner, note, btn, link, pill, row, icon, svc, h2, muted, scene } from '../lib/kit.mjs'
import { salonName, longSalon } from './1-chat.mjs'
import { salonCard, searchBar, serviceChips } from './4-signup.mjs'

// ---------- salon name search over the whole city ----------
const CITY = (t) => t.d('Hyderabad', 'हैदराबाद', 'హైదరాబాద్')
const COMB = (t) => t.d('Silver Comb', 'सिल्वर कॉम्ब', 'సిల్వర్ కోంబ్')
const A = (t, k) => ({ yapral: t.d('Yapral', 'याप्रल', 'యాప్రాల్'), kukat: t.d('Kukatpally', 'कुकटपल्ली', 'కూకట్‌పల్లి'), hills: t.d('Banjara Hills', 'बंजारा हिल्स', 'బంజారా హిల్స్'), dil: t.d('Dilsukhnagar', 'दिलसुखनगर', 'దిల్‌సుఖ్‌నగర్') }[k])
const PEARL = (t) => t.d('Pearl', 'पर्ल', 'పెర్ల్'), PEARLS = (t) => t.d('Pearl Beauty Lounge', 'पर्ल ब्यूटी लाउंज', 'పెర్ల్ బ్యూటీ లౌంజ్')
const home = (t, body) => tabs(t, 'home', body, { initial: t.d('A', 'आ', 'ఆ') })
const comb = (t, area, km, o = {}) => salonCard(t, { name: COMB(t), photo: 'mirrors', tone: 3, rating: '4.5', level: 'big', kind: 'mens', where: A(t, area), km, extra: ` · ${t('look.branchOf', { count: 12 })}`, ...o })
const sec = (s) => `<h2 class="mt-1 font-display text-lg font-semibold">${s}</h2>`
screen(6, '6.01', 'c', 'Typing a salon\'s name', 'The near ones first, then the rest of the city, each with its area and distance.', (t) =>
  home(t, `${searchBar(t, { text: COMB(t) })}<p class="text-sm text-muted">${t('city.foundName', { count: 4, q: COMB(t), city: CITY(t) })}</p>${sec(t('city.near'))}${comb(t, 'yapral', '1.6')}${sec(t('city.rest', { city: CITY(t) }))}${comb(t, 'kukat', '14.2')}${comb(t, 'hills', '17.8', { open: false })}${comb(t, 'dil', '21.5')}`))
screen(6, '6.02', 'c', 'Only far away', 'Today this said "no salon within 2 km". Now it is found.', (t) =>
  home(t, `${searchBar(t, { text: PEARL(t) })}<p class="text-sm text-muted">${t('city.foundName', { count: 1, q: PEARL(t), city: CITY(t) })}</p><p class="font-semibold">${t('city.onlyFar')}</p>${salonCard(t, { name: PEARLS(t), photo: 'parlour', tone: 2, rating: '4.4', level: 'local', kind: 'beauty', where: A(t, 'kukat'), km: '14.6' })}`))
screen(6, '6.03', 'c', 'Not found in the city', 'The spelling tip, all salons nearby, or ask us to add it (opens the chat).', (t) =>
  home(t, `${searchBar(t, { text: t.d('Moonlight', 'मूनलाइट', 'మూన్‌లైట్') })}<div class="flex flex-col items-center gap-2 py-12 text-center"><span class="flex h-20 w-20 items-center justify-center rounded-full bg-raised text-link">${icon('search', 36)}</span><p class="mt-2 font-display text-lg leading-snug font-semibold">${t('city.noneTitle', { q: t.d('Moonlight', 'मूनलाइट', 'మూన్‌లైట్'), city: CITY(t) })}</p><p class="text-muted">${t('city.noneBody')}</p><div class="mt-4 flex w-full flex-col gap-2">${btn(t('salon.clearSearchButton'), 'primary', 'w-full')}${btn(t('city.tellUs'), 'secondary', 'w-full', 'chat')}</div></div>`))
screen(6, '6.04', 'c', 'Searching a service', 'Stays near, as decided. One quiet line says how to reach the rest of the city.', (t) =>
  home(t, `${searchBar(t, { text: t('service.facial') })}<p class="text-sm text-muted">${t('salon.searchHeadingCount', { count: 2, q: t('service.facial'), km: 2 })}</p>${salonCard(t, { name: salonName(t), rating: '4.7', level: 'premium', kind: 'unisex', where: A(t, 'yapral'), km: '0.4' })}${salonCard(t, { name: longSalon(t), photo: 'parlour', tone: 2, rating: '4.4', level: 'premium', kind: 'beauty', where: A(t, 'yapral'), km: '0.9', open: false })}<p class="flex items-start gap-2 text-sm text-muted">${icon('search', 18, 'mt-0.5 text-link')}<span>${t('city.serviceNear', { city: CITY(t) })}</span></p>`))

// ---------- yearly income (Pro) ----------
// The colours and shapes of Dashboard.tsx's IncomeCard
const C = { bar: '#3d9bff', barMuted: '#2b4f8a', axis: '#24467e', ink: '#eef3ff', muted: '#a9b9da' }
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const mon = (t, i) => t(`shop.monthShort${M[i]}`)
const inr = (n) => n.toLocaleString('en-IN')
const first = (s) => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)][0].segment
/** Twelve bars; null: before they joined or still to come. last: the month not finished yet (outlined, as today) */
function chart(t, v, { last = -1, best = -1 } = {}) {
  const W = 320, left = 34, base = 150, top = 80000
  const y = (n) => (n / top) * 122
  const w = (W - left) / 12
  return `<svg viewBox="0 0 ${W} 176" width="100%" class="block" aria-hidden="true">${[40000, 80000].map((g) => `<line x1="${left}" x2="${W}" y1="${base - y(g)}" y2="${base - y(g)}" stroke="${C.axis}" stroke-opacity=".6"/><text x="${left - 6}" y="${base - y(g) + 4}" text-anchor="end" font-size="11" fill="${C.muted}">${g / 1000}K</text>`).join('')}<line x1="${left}" x2="${W}" y1="${base}" y2="${base}" stroke="${C.axis}"/><text x="${left - 6}" y="${base + 4}" text-anchor="end" font-size="11" fill="${C.muted}">0</text>${v.map((n, i) => { const x = left + w * i + 4, bw = w - 8, h = n ? y(n) : 0; return `${n ? (i === last ? `<path d="M${x + .75} ${base}v${-(h - 4)}a4 4 0 0 1 4-4h${bw - 9.5}a4 4 0 0 1 4 4v${h - 4}" fill="${C.bar}" fill-opacity=".14" stroke="${C.bar}" stroke-width="1.500"/>` : `<path d="M${x} ${base}v${-(h - 4)}a4 4 0 0 1 4-4h${bw - 8}a4 4 0 0 1 4 4v${h - 4}z" fill="${i === best ? C.bar : C.barMuted}"/>`) : ''}<text x="${x + bw / 2}" y="${base + 18}" text-anchor="middle" font-size="12" font-weight="${i === best ? 700 : 400}" fill="${n ? C.ink : C.muted}">${first(mon(t, i))}</text>` }).join('')}</svg>`
}
const seg = (t, year) => `<div role="group" class="grid grid-cols-2 gap-1 rounded-2xl bg-bg p-1">${['year.month', 'year.year'].map((k, i) => `<button type="button" aria-pressed="${(i === 1) === year}" class="min-h-12 rounded-xl px-2 text-sm ${(i === 1) === year ? 'bg-brand-deep font-semibold text-white ring-1 ring-brand' : 'text-muted'}">${t(k)}</button>`).join('')}</div>`
const yBar = (t, y, prev, next) => `<div class="flex items-center justify-between gap-2"><button type="button" aria-label="${t('year.prev')}" ${prev ? '' : 'disabled'} class="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-raised text-xl ${prev ? '' : 'opacity-40'}">‹</button><p class="font-display text-xl font-semibold">${y}</p><button type="button" aria-label="${t('year.next')}" ${next ? '' : 'disabled'} class="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-raised text-xl ${next ? '' : 'opacity-40'}">›</button></div>`
const facts = (t, b, bv, av) => `<div class="grid grid-cols-2 gap-2">${[[t('year.best'), `${b} · ₹${inr(bv)}`], [t('year.avg'), `₹${inr(av)}`]].map(([a, v]) => `<div class="min-w-0 rounded-xl bg-raised p-3"><p class="text-sm text-muted">${a}</p><p class="font-semibold break-words">${v}</p></div>`).join('')}</div>`
const nums = (t) => `<button type="button" class="flex min-h-12 w-full items-center justify-between rounded-xl border border-line bg-raised/40 px-3 text-left text-sm font-medium text-link">${t('dash.seeNumbers')}<span aria-hidden="true">⌄</span></button>`
const inc = (t, inner) => `<section class="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">${h2(t('dash.incomeTitle'))}${inner}</section>`
const dash = (t, body) => tabs(t, 'chart', `<div><p class="text-sm text-muted">${salonName(t)}</p><h1 class="font-display text-xl font-bold">${t('dash.title')}</h1></div>${body}`, { initial: t.d('V', 'वें', 'వెం') })
const Y26 = [48200, 45100, 52600, 50400, 58900, 47300, 49800, 55200, 53100, 71400, 62300, 38600], Y25 = [0, 0, 22400, 29800, 35100, 33600, 38200, 41900, 40300, 58700, 47900, 46800]
const sum = (a) => a.reduce((x, y) => x + y, 0)
screen(6, '6.05', 'p', 'The year so far', 'One switch on today\'s income card: Months or Year. The big number first, then the twelve months. Last year began in March here, so only March to November are compared; with no full month in common, the line is not shown. Pro only, owner only.', (t) =>
  dash(t, inc(t, `${seg(t, true)}${yBar(t, 2026, true, false)}<div><p class="font-display text-2xl leading-snug font-semibold">${t('year.so', { amount: inr(sum(Y26)), year: 2026 })}</p><p class="mt-1 text-good">${t('year.moreSame', { diff: inr(sum(Y26.slice(2, 11)) - sum(Y25.slice(2, 11))), from: mon(t, 2), to: mon(t, 10) })}</p></div>${chart(t, Y26, { last: 11, best: 9 })}${facts(t, mon(t, 9), 71400, Math.round(sum(Y26.slice(0, 11)) / 11 / 100) * 100)}${nums(t)}${muted(t('dash.incomeWhat'))}`)))
screen(6, '6.06', 'p', 'Last year, joined in March', 'Going back one year. The empty months are explained, not shown as bad months.', (t) =>
  dash(t, inc(t, `${seg(t, true)}${yBar(t, 2025, false, true)}<p class="font-display text-2xl leading-snug font-semibold">${t('year.whole', { amount: inr(sum(Y25)), year: 2025 })}</p>${chart(t, Y25.map((n) => n || null), { best: 9 })}${facts(t, mon(t, 9), 58700, Math.round(sum(Y25) / 10 / 100) * 100)}<p class="flex items-start gap-2 text-sm">${icon('clock', 18, 'mt-0.5 text-link')}<span>${t('year.since', { month: mon(t, 2) })}</span></p>${nums(t)}`)))
screen(6, '6.07', 'p', 'A new salon', 'Too early for a year: it says when it comes. Months works as today.', (t) =>
  dash(t, inc(t, `${seg(t, true)}<div class="flex flex-col items-center gap-3 py-10 text-center"><span class="flex h-16 w-16 items-center justify-center rounded-full bg-raised text-link">${icon('chart', 30)}</span><p class="max-w-xs text-muted">${t('year.few')}</p></div>`)))
