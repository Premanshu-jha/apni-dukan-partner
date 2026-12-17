import { useLoyaltyNumber, type LoyaltyNumber } from '../../api/pro'
import type { Customer, ServiceItem, WalkInPrice } from '../../api/types'
import { Banner } from '../../components/ui'
import { useT } from '../../i18n'
import { priceNow } from '../../lib/walkIn'
import { usePlanFeatures } from '../subscription/features'

/**
 * A list price with the loyalty reward: percent off, to the nearest rupee (half a rupee up) and never below one rupee,
 * as the backend prices an offer (SalonOffer.priceOf); 100% is free ("100 = that visit is free").
 */
export function rewardPricePaise(listPaise: number, percent: number): number {
  if (listPaise <= 0) return listPaise
  if (percent >= 100) return 0
  const rupees = Math.floor((listPaise * (100 - percent) + 5_000) / 10_000)
  return Math.max(1, rupees) * 100
}

/** The walk-in's prices with an earned reward (api.md §4.3): what the screen shows and the total it sends. */
export interface CounterPrices {
  /** Every service's price now: the reward price where it is lower than the offer's (or the own) price */
  prices: WalkInPrice[] | undefined
  /** The services priced with the reward ("loyalty reward" under the price) */
  loyaltyIds: Set<string>
  /** Services are picked, an offer is lower than the reward on each of them: the reward stays for the next visit (W10) */
  kept: boolean
}

/**
 * Never both: each service gets the better of the offer price and the reward price (the reward on its own price), as
 * the backend's price check does. Without an earned reward the prices are as they were.
 */
export function withReward(services: ServiceItem[], prices: WalkInPrice[] | undefined, chosen: ServiceItem[], reward: number | null): CounterPrices {
  if (reward == null) return { prices, loyaltyIds: new Set(), kept: false }
  const loyaltyIds = new Set<string>()
  const out = services.map((s): WalkInPrice => {
    const now = priceNow(s, prices)
    const list = now.listPricePaise ?? now.pricePaise
    const withIt = rewardPricePaise(list, reward)
    if (withIt < now.pricePaise) {
      loyaltyIds.add(s.id)
      return { serviceId: s.id, pricePaise: withIt, priceIsFrom: s.priceIsFrom, listPricePaise: list, offerUntil: null }
    }
    return { serviceId: s.id, pricePaise: now.pricePaise, priceIsFrom: s.priceIsFrom, listPricePaise: now.listPricePaise, offerUntil: now.offerUntil }
  })
  const kept = chosen.length > 0 && chosen.every((s) => !loyaltyIds.has(s.id))
  return { prices: out, loyaltyIds, kept }
}

/**
 * Loyalty at the counter (W08–W11), for the walk-in form: the typed number's visits and an earned reward (POST
 * /salon/loyalty/number, asked once per number), and the prices with that reward. Asked on every plan, so a reward
 * earned on Pro is still given in the 30 days after the salon leaves it (the terms promise it); only Pro shows the
 * counting lines. {@code mobile}: the typed number once it is a valid one, else null (nothing asked).
 */
export function useCounterLoyalty(mobile: string | null, canAdd: boolean, services: ServiceItem[], prices: WalkInPrice[] | undefined, chosen: ServiceItem[]) {
  const features = usePlanFeatures()
  const counter = features.sees('LOYALTY_COUNTER')
  // The plan known (the read can't flash a reward in and out) and allowed to add walk-ins
  const q = useLoyaltyNumber(mobile, canAdd && features.plan !== null)
  const n = mobile && q.data ? q.data : null
  const reward = n?.reward?.percent ?? null
  return { counter, number: n, reward, ...withReward(services, prices, chosen, reward) }
}

/**
 * The line under the number (W08–W11): with no number yet, that a number makes the visit count (W11, Pro); a regular's
 * visit number (W08: "this is visit 4 of 6", the visit being added after the counted ones); the reward this visit
 * (W09); or, when the offer price is lower, that the reward stays for the next visit (W10).
 */
export function CounterLoyaltyLine({ counter, number, reward, kept, typed }: { counter: boolean; number: LoyaltyNumber | null; reward: number | null; kept: boolean; typed: boolean }) {
  const t = useT()
  if (reward != null) {
    return kept ? <Banner tone="info">{t('day.walkInRewardKept')}</Banner> : <Banner tone="good">{t('day.walkInRewardToday', { percent: reward })}</Banner>
  }
  if (!counter) return null
  if (number?.available && number.count != null && number.every != null && number.percent != null) {
    const visit = Math.min(number.count + 1, number.every)
    return <p className="text-sm text-muted">{t('day.walkInLoyaltyCount', { count: visit, every: number.every, percent: number.percent })}</p>
  }
  if (!number && !typed) return <p className="text-sm text-muted">{t('day.walkInLoyaltyNumber')}</p>
  return null
}

/**
 * The Customer page's Loyalty row (C08, C09), Pro, owner and helpers: a walk-in with a number shows the visits counted
 * since the last reward ("5 of 6 visits") and, when earned, "Next visit is 50% off"; a walk-in written by name only
 * says they count only with their number (two Rajus). An online customer: nothing (the contract has no read of their
 * count yet). Rendered as a <dt>/<dd> pair inside the page's details list.
 */
export function CustomerLoyaltyRow({ customer: c }: { customer: Customer }) {
  const t = useT()
  const features = usePlanFeatures()
  const shown = features.sees('LOYALTY') && c.kind === 'WALK_IN'
  // A helper without walk-in access is refused the read (403 WALK_INS_NOT_ALLOWED): no row then
  const q = useLoyaltyNumber(c.phone ?? null, shown)
  if (!shown) return null
  if (!c.phone) {
    return (
      <>
        <dt className="text-muted">{t('customers.loyaltyLabel')}</dt>
        <dd>{t('customers.loyaltyNoNumber')}</dd>
      </>
    )
  }
  const n = q.data
  if (!n?.available || n.count == null || n.every == null || n.percent == null) return null
  return (
    <>
      <dt className="text-muted">{t('customers.loyaltyLabel')}</dt>
      <dd className="flex flex-col">
        <span>{t('customers.loyaltyCount', { count: Math.min(n.count, n.every), every: n.every })}</span>
        {n.reward && <span className="font-medium text-good">{t('customers.loyaltyDue', { percent: n.reward.percent })}</span>}
      </dd>
    </>
  )
}
