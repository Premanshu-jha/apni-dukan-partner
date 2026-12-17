import { Page } from '../../components/ui'
import { useT } from '../../i18n'

/**
 * Loyalty (Y01–Y06): the rule (owner changes it; helpers read), what customers see, and the rewards given. Pro (the
 * route's PlanOnly). Stream C (Megha) owns this file; this is the route's placeholder from the shared pieces (Kavya).
 */
export function Loyalty() {
  const t = useT()
  return <Page title={t('loyalty.title')} back="/setup">{null}</Page>
}
