import { useWeek } from '../../api/roster'
import { t } from '../../i18n'
import { useTodayIst } from '../../lib/useNow'
import { usePlanFeatures } from '../subscription/features'
import { mondayOf } from './week'

/**
 * Barbers' week's row on the Salon tab (H01): its sub line, and whether it is a warning (leave requests to answer).
 * Null when the row isn't shown ({@code shown}: the plan and role have Barbers' week).
 * Stream B (Varun): for whoever answers leave (the owner), the waiting requests' count from this week's read
 * (`requests`: every waiting request, whatever the week), as `roster.rowRequests` in the warning colour.
 */
export function useBarbersWeekRow(shown: boolean): { sub: string; warn: boolean } | null {
  const answers = usePlanFeatures().sees('ANSWER_LEAVE')
  const thisMonday = mondayOf(useTodayIst())
  const week = useWeek(null, thisMonday, shown && answers)
  if (!shown) return null
  const waiting = answers ? (week.data?.requests.length ?? 0) : 0
  return waiting > 0 ? { sub: t('roster.rowRequests', { count: waiting }), warn: true } : { sub: t('roster.rowSub'), warn: false }
}
