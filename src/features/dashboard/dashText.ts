import { formatInTimeZone } from 'date-fns-tz'
import { language, t } from '../../i18n'
import { addDays, clock12, local } from '../../lib/ist'
import type { BusyWindow, IncomeYearView } from '../../api/types'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** "Mon" for 1 = Monday … 7 = Sunday (Today's own weekday words). */
export const weekdayShort = (weekday: number) => t(`day.weekday${WD[weekday - 1]}`)
/** "Tuesday" for 1 = Monday … 7 = Sunday. */
export const weekdayFull = (weekday: number) => t(`dash.dayFull${WD[weekday - 1]}`)

/** "7 Dec", in the app's month words. */
export function dayMonth(date: string): string {
  const [, m, d] = date.split('-').map(Number)
  return language() === 'en' ? `${d} ${MONTHS[m - 1]}` : t('shop.dayMonth', { day: d, month: t(`shop.monthShort${MONTHS[m - 1]}`) })
}

/** "Thu 17 Dec" for a yyyy-MM-dd date (always the date, never "Today": a table's rows read alike). */
export function dayShort(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const at = new Date(Date.UTC(y, m - 1, d, 6))
  return local(at, 'UTC', { weekday: 'short', day: 'numeric', month: 'short' }) ?? formatInTimeZone(at, 'UTC', 'EEE d MMM')
}

/**
 * The first letter of the month's short name, for the year's bars: a whole letter, with its vowel sign or nukta (a plain
 * `slice(0, 1)` cuts a Hindi or Telugu letter off its sign: फ़रवरी became फ). The table below the bars has the full names.
 */
export function monthMark(month: string): string {
  const name = monthShort(month)
  const Segmenter = (Intl as { Segmenter?: new (l?: string, o?: { granularity: 'grapheme' }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter
  if (Segmenter) for (const part of new Segmenter(undefined, { granularity: 'grapheme' }).segment(name)) return part.segment
  return Array.from(name)[0] ?? ''
}

/** "Dec" for "2026-12". */
export function monthShort(month: string): string {
  const m = Number(month.slice(5, 7))
  return language() === 'en' ? MONTHS[m - 1] : t(`shop.monthShort${MONTHS[m - 1]}`)
}

/**
 * The week's name between the arrows: "This week", "Last week", else its days ("7–13 Dec", "30 Nov–6 Dec").
 * @param week its Monday; thisWeek: this week's Monday
 */
export function weekName(week: string, thisWeek: string): string {
  if (week === thisWeek) return t('dash.weekThis')
  if (week === addDays(thisWeek, -7)) return t('dash.weekLast')
  const sunday = addDays(week, 6)
  const sameMonth = week.slice(5, 7) === sunday.slice(5, 7)
  return `${sameMonth ? Number(week.slice(8, 10)) : dayMonth(week)}–${dayMonth(sunday)}`
}

/** The month's name on the month bar: "This month", "Last month", else "October 2026". */
export function monthName(month: string, thisMonth: string): string {
  if (month === thisMonth) return t('dash.monthThis')
  if (month === shiftMonth(thisMonth, -1)) return t('dash.monthLast')
  const at = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 15))
  return local(at, 'UTC', { month: 'long', year: 'numeric' }) ?? formatInTimeZone(at, 'UTC', 'MMMM yyyy')
}

/** "2026-12" moved by some months. */
export function shiftMonth(month: string, by: number): string {
  const y = Number(month.slice(0, 4))
  const m = Number(month.slice(5, 7)) - 1 + by
  const at = new Date(Date.UTC(y, m, 1))
  return at.toISOString().slice(0, 7)
}

/** "10 AM" style hour of the day, as opening hours read (24: midnight). */
export const hourClock = (hour: number) => clock12(`${String(hour).padStart(2, '0')}:00`)

/** The short hour on the heat strip's top axis: "10", "12", "2" (AM and PM are in the lines and the table). */
/** The heat strip's hour labels with am/pm, short: "10a", "2p" (every app language writes AM/PM). */
export const hourShort = (hour: number) => `${hour % 12 === 0 ? 12 : hour % 12}${hour < 12 ? 'a' : 'p'}`

/** "Tue 1:00 PM–3:00 PM" for a window of hours. */
export function windowText(w: BusyWindow): string {
  return `${weekdayShort(w.weekday)} ${hourClock(w.from)}–${hourClock(w.to)}`
}

/** Mornings, afternoons or evenings, by the window's middle hour (before 12, 12 to 17, after). */
export function partOfDay(w: BusyWindow): string {
  const mid = (w.from + w.to) / 2
  return t(mid < 12 ? 'dash.partMorning' : mid < 17 ? 'dash.partAfternoon' : 'dash.partEvening')
}

const utcDay = (date: string) => new Date(`${date}T06:00:00Z`)

/** "Tuesday, 29 December" */
export function longDate(date: string): string {
  return local(utcDay(date), 'UTC', { weekday: 'long', day: 'numeric', month: 'long' }) ?? formatInTimeZone(utcDay(date), 'UTC', 'EEEE, d MMMM')
}

/** "29 December" */
export function dayMonthLong(date: string): string {
  return local(utcDay(date), 'UTC', { day: 'numeric', month: 'long' }) ?? formatInTimeZone(utcDay(date), 'UTC', 'd MMMM')
}

/** "10 AM", "12:30 PM" */
export function shortClock(hhmm: string): string {
  return clock12(hhmm).replace(':00', '')
}

/** Whole rupees with Indian grouping, without the ₹ (the sentences put it in): "28,450". */
export function amount(paise: number): string {
  return Math.round(paise / 100).toLocaleString('en-IN')
}

/**
 * The income graph's top: a round number above the highest month, with its two grid lines (a third and two thirds):
 * ₹49,600 → 60,000 (20K, 40K).
 */
export function niceTop(maxRupees: number): number {
  if (maxRupees <= 0) return 3
  const rough = maxRupees / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * power).find((s) => s * 3 >= maxRupees) ?? 10 * power
  return step * 3
}

/** "20K" on the income axis (under 1,000: the number). */
export const shortRupees = (rupees: number) => (rupees >= 1000 ? `${Math.round(rupees / 100) / 10}K` : String(Math.round(rupees)))

/**
 * Tenths of new customers who came back, from the months shown together: 37 of 60 → 6 ("6 in 10").
 */
export function backShare(months: { back: number; total: number }[]): number {
  const back = months.reduce((a, m) => a + m.back, 0)
  const total = months.reduce((a, m) => a + m.total, 0)
  return total === 0 ? 0 : Math.round((back / total) * 10)
}

/** "March" for 3, in the app's language. */
export function monthLong(month: number): string {
  const at = new Date(Date.UTC(2026, month - 1, 15))
  return local(at, 'UTC', { month: 'long' }) ?? formatInTimeZone(at, 'UTC', 'MMMM')
}

/**
 * What the year's card says beside its bars. The month they joined is only part of a month, so it is left out of
 * "Best month" and "A usual month", with the months before approval and the one still running (`soFar`). The backend
 * marks the months before approval; the month after them, in the earliest year shown, is the month they joined (in
 * January there is none before it: then it is the joining month only when the earliest year is the year of approval,
 * that is nearer than 5 years back).
 * - `joined`: the month they joined, when it falls in this year (the line "You joined Clozest in …")
 * - `few`: fewer than 2 complete months to go on in the first year: "The year shows once 2 months are complete"
 * - `best`, `usual`: from the complete months; usual is their average to the nearest ₹100; null with none
 */
export function yearFacts(y: IncomeYearView): {
  joined: string | null
  few: boolean
  best: { month: string; paise: number } | null
  usual: number | null
} {
  const first = y.year === y.earliestYear ? y.months.find((m) => !m.beforeApproval) : undefined
  const joinedHere = first !== undefined && (first.month.slice(5) !== '01' || y.earliestYear > y.thisYear - 5)
  const joined = joinedHere ? first.month : null
  const whole = y.months.filter((m) => !m.beforeApproval && !m.soFar && m.month !== joined)
  const best = whole.reduce<{ month: string; paise: number } | null>((b, m) => (b === null || m.paise > b.paise ? { month: m.month, paise: m.paise } : b), null)
  const usual = whole.length ? Math.round(whole.reduce((s, m) => s + m.paise, 0) / whole.length / 10_000) * 10_000 : null
  return { joined, few: y.year === y.earliestYear && whole.length < 2, best, usual }
}
