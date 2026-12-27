import { useLocation } from 'react-router'
import { useWeek } from '../../api/roster'
import { LinkRow } from '../../components/ui'
import { useT } from '../../i18n'
import { useTodayIst } from '../../lib/useNow'
import { usePlanFeatures } from '../subscription/features'
import { mondayOf } from './week'

/**
 * The next step for whoever answers leave (the owner), on Today and the Dashboard: leave requests waiting, one tap to
 * Barbers' week (where they are answered). The same read as the Salon tab's row (this week's `requests`: every waiting
 * one, whatever its week). Nothing on a plan without it, for anyone else, while it loads, or when none waits.
 */
export function LeaveRequestsCard() {
  const t = useT()
  const location = useLocation()
  const waiting = useLeaveWaiting()
  if (waiting === 0) return null
  return (
    <LinkRow to="/salon/week" state={{ from: location.pathname + location.search }}>
      <span className="flex flex-col">
        <span className="font-semibold text-warn">{t('roster.waitingCard', { count: waiting })}</span>
        <span className="text-sm text-muted">{t('roster.openWeek')}</span>
      </span>
    </LinkRow>
  )
}

/** How many leave requests wait for this person's answer. */
export function useLeaveWaiting(): number {
  const shown = usePlanFeatures().sees('ANSWER_LEAVE')
  const week = useWeek(null, mondayOf(useTodayIst()), shown)
  return shown ? (week.data?.requests.length ?? 0) : 0
}
