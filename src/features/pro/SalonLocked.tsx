import { useShop } from '../../api/shop'
import { useSubscription } from '../../api/subscription'
import { dayIst } from '../subscription/text'
import { above, inTrial } from '../subscription/plans'
import { LockedCard } from '../subscription/PlanParts'

/**
 * The locked features at the end of the Salon tab (H01–H03): the one plain card that names what a bigger plan adds,
 * owner only, never a pop-up. Start names Grow and Pro (H02), Grow names Pro (H01), Pro has none; a helper sees no card
 * (H03: helpers don't choose the plan). Change plan opens Subscription, where every plan state is handled (the trial's
 * pick, AutoPay, a month to pay first). A trial with a bigger plan already set up says when it comes instead. Nothing
 * shows while the plan isn't known (loading, a failed read), for a suspended salon, or before the trial starts.
 */
export function SalonLockedCard() {
  const shop = useShop()
  const sub = useSubscription()
  const s = sub.data
  const p = s?.plans
  if (shop.myRole !== 'OWNER' || !s || !p || s.state === 'NONE' || shop.status === 'SUSPENDED') return null
  const comes = inTrial(s) && p.scheduledPlan && p.scheduledFrom && above(p.scheduledPlan, p.plan) ? { plan: p.scheduledPlan, day: dayIst(p.scheduledFrom) } : undefined
  return <LockedCard plan={p.plan} changeTo="/subscription" comes={comes} />
}
