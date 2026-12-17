import { Page } from '../../components/ui'
import { useT } from '../../i18n'

/**
 * Barbers' week (R01–R06): a card per day, a line per barber, ‹ › a week at a time, leave requests to answer at the
 * top. Owner and helpers, Grow and Pro (the route's PlanOnly). Stream B (Varun) owns this file; this is the route's
 * placeholder from the shared pieces (Kavya).
 */
export function BarbersWeek() {
  const t = useT()
  return <Page title={t('roster.title')} back="/setup">{null}</Page>
}
