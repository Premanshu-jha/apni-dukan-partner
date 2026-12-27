import { proKeys, useLoyalty } from '../../api/pro'
import { useLanguage, useT } from '../../i18n'
import { useNotKnown } from '../../lib/useReadAgain'
import { ordinal } from './ordinal'

/**
 * Loyalty's row on the Salon tab (H04): its sub line, the salon's rule (`loyalty.rule`), read from GET /salon/loyalty
 * (the same read as the Loyalty screen, so opening it shows the rule at once). Null when the row isn't shown
 * ("Off" while the owner has it switched off; {@code shown}: the plan and role have Loyalty). While it loads, or isn't known (an answer lost on the way), "…"; a failed read says so, as the other rows do.
 */
export function useLoyaltyRow(shown: boolean): { sub: string } | null {
  const t = useT()
  const lang = useLanguage()
  const q = useLoyalty(shown)
  const notKnown = useNotKnown(proKeys.loyalty)
  if (!shown) return null
  if (notKnown) return { sub: '…' }
  const first = q.data?.pages[0]
  if (first?.off) return { sub: t('loyalty.rowOff') }
  if (first?.available && first.every != null && first.percent != null) return { sub: t('loyalty.rule', { nth: ordinal(first.every, lang), percent: first.percent }) }
  if (q.isError) return { sub: t('setup.couldntLoadOpen') }
  return { sub: '…' }
}
