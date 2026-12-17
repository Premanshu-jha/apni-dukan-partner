import { t } from '../../i18n'

/**
 * Barbers' week's row on the Salon tab (H01): its sub line, and whether it is a warning (leave requests to answer).
 * Null when the row isn't shown ({@code shown}: the plan and role have Barbers' week).
 * Stream B (Varun) owns this file: the waiting requests' count (`roster.rowRequests`, warn) comes with the week's API.
 */
export function useBarbersWeekRow(shown: boolean): { sub: string; warn: boolean } | null {
  if (!shown) return null
  return { sub: t('roster.rowSub'), warn: false }
}
