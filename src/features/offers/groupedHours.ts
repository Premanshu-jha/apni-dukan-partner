import type { t as translate } from '../../i18n'
import { weekdayName } from '../../lib/ist'
import { shortClock } from '../dashboard/dashText'

/**
 * The opening hours in a line: days next to each other with the same hours as one, "Mon to Sat, 10 AM to 10:30 PM;
 * Sun, 10 AM to 6 PM". Closed days are left out (and end a run).
 */
export function groupedHours(t: typeof translate, days: { weekday: number; open: string; close: string }[]): string {
  const runs: { first: number; last: number; open: string; close: string }[] = []
  for (const d of [...days].sort((a, b) => a.weekday - b.weekday)) {
    const run = runs.at(-1)
    if (run && run.last === d.weekday - 1 && run.open === d.open && run.close === d.close) run.last = d.weekday
    else runs.push({ first: d.weekday, last: d.weekday, open: d.open, close: d.close })
  }
  return runs
    .map((r) => {
      const named = r.first === r.last ? weekdayName(r.first) : t('offers.daysRange', { first: weekdayName(r.first), last: weekdayName(r.last) })
      return t('offers.hoursRange', { days: named, open: shortClock(r.open), close: shortClock(r.close) })
    })
    .join('; ')
}
