import { formatInTimeZone } from 'date-fns-tz'
import type { WeekBarber, Weekday, WeekView } from '../../api/roster'
import { t } from '../../i18n'
import { addDays, clock12, local } from '../../lib/ist'

/**
 * Barbers' week's calendar maths and words (R01–R06). Weeks run Monday to Sunday and start Monday 00:00 India time
 * (api.md 3.1); every date here is an India date ("YYYY-MM-DD"), so no time zone is involved.
 */

/** The Monday of the week {@code date} is in (Monday itself for a Monday; the Monday before for a Sunday). */
export function mondayOf(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay() // 0 = Sunday … 6 = Saturday
  return addDays(date, -((weekday + 6) % 7))
}

/** "This week", "Last week", "Next week", or null for any other week (only its dates are shown then). */
export function weekName(monday: string, thisMonday: string): string | null {
  if (monday === thisMonday) return t('dash.weekThis')
  if (monday === addDays(thisMonday, -7)) return t('dash.weekLast')
  if (monday === addDays(thisMonday, 7)) return t('dash.weekNext')
  return null
}

const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }

/** "Mon 14 Dec" for a date, in the app's language (the design's dayShort; never "Today"). */
export function shortDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const at = new Date(Date.UTC(y, m - 1, d, 6))
  return local(at, 'UTC', DAY) ?? formatInTimeZone(at, 'UTC', 'EEE d MMM')
}

/** "Mon 14 Dec – Sun 20 Dec": both ends with their month, so a week across a month or the year reads right. */
export function weekRange(v: Pick<WeekView, 'monday' | 'sunday'>): string {
  return t('roster.range', { from: shortDay(v.monday), to: shortDay(v.sunday) })
}

/** "10:00 AM–2:00 PM": one time range, as the app writes opening hours. */
export function timeRange(from: string, to: string): string {
  return `${clock12(from)}–${clock12(to)}`
}

const FULL_DAY: Record<Weekday, string> = {
  MONDAY: 'dash.dayFullMon',
  TUESDAY: 'dash.dayFullTue',
  WEDNESDAY: 'dash.dayFullWed',
  THURSDAY: 'dash.dayFullThu',
  FRIDAY: 'dash.dayFullFri',
  SATURDAY: 'dash.dayFullSat',
  SUNDAY: 'dash.dayFullSun',
}

/** The busy-hour line (R01), or null when the backend sent none. */
export function busyLine(busy: WeekView['busy']): string | null {
  if (!busy) return null
  const day = FULL_DAY[busy.day]
  if (!day) return null
  return t('roster.busyHint', { when: `${t(day)} ${timeRange(busy.from, busy.to)}`, count: busy.working, total: busy.total })
}

/**
 * What a barber's line says on a day: leave first, then off; else his times and breaks. A past week shows only leave
 * and breaks: weekly hours keep no history, so the backend can't say who was off then (backend #114).
 */
export type BarberLine =
  | { kind: 'leave' }
  | { kind: 'off' }
  | { kind: 'work'; times: string[]; breaks: number }

export function barberLine(b: WeekBarber, past: boolean): BarberLine {
  if (b.leave) return { kind: 'leave' }
  if (past || b.hours === null) return { kind: 'work', times: [], breaks: b.breaks }
  if (b.off) return { kind: 'off' }
  return { kind: 'work', times: b.hours.map((h) => timeRange(h.from, h.to)), breaks: b.breaks }
}
