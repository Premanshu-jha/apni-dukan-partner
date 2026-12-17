import { Page } from '../../components/ui'
import { useT } from '../../i18n'

/**
 * Ask for leave (L02, L03): the barber's own screen, opened from "Ask for leave" beside Add break on Today (L01, L04).
 * Grow and Pro (the route's PlanOnly). Stream B (Varun) owns this file; this is the route's placeholder from the
 * shared pieces (Kavya).
 */
export function AskLeave() {
  const t = useT()
  return <Page title={t('day.askLeaveTitle')} back="/salon/day">{null}</Page>
}
