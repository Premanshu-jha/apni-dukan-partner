import { useCustomerLoyalty, useLoyaltyNumber, type LoyaltyNumber, type PricedWalkInPrice } from '../../api/pro'
import type { Customer } from '../../api/types'
import { Banner } from '../../components/ui'
import { isApiError } from '../../api/errors'
import { useT } from '../../i18n'
import { usePlanFeatures } from '../subscription/features'
import { shortDay, wholeDay } from '../../lib/ist'

/** Whether the backend priced this service with the loyalty reward (api.md §4.3: `pricedAs` LOYALTY). */
export function byReward(prices: PricedWalkInPrice[] | undefined, serviceId: string): boolean {
  return prices?.find((p) => p.serviceId === serviceId)?.pricedAs === 'LOYALTY'
}

/**
 * The counter's loyalty, for the walk-in form (W08–W11). The prices (and an earned reward) come from POST
 * /salon/walk-ins/prices for the typed number: the backend works every price out, the app never does. This reads the
 * number's count for the "visit 4 of 6" line (POST /salon/loyalty/number, once per number), on Pro only.
 *
 * `kept` (W10): there is an earned reward, services are picked, and none of them is priced with it (an offer is lower
 * on each): the reward stays for the next visit.
 */
export function useCounterLoyalty(mobile: string | null, reward: { percent: number } | null, prices: PricedWalkInPrice[] | undefined, chosenIds: string[], counts?: boolean) {
  const features = usePlanFeatures()
  const counter = features.sees('LOYALTY_COUNTER')
  const q = useLoyaltyNumber(mobile, counter)
  const used = chosenIds.some((id) => byReward(prices, id))
  return {
    /** Says that a number makes the visit count: the server's word (not while loyalty is off), or the plan's on an older one */
    counter,
    counts: counts ?? counter,
    number: mobile && q.data ? q.data : null,
    reward: mobile ? (reward?.percent ?? null) : null,
    kept: Boolean(mobile && reward) && chosenIds.length > 0 && !used,
    /** Any picked service priced with the reward: the footer says "with the loyalty reward" */
    used,
    typed: mobile !== null,
    /** The lookup was refused as busy (503 SERVICE_BUSY, after its retries): said plainly, the number kept */
    busy: Boolean(mobile) && isApiError(q.error, 'SERVICE_BUSY'),
    retry: () => void q.refetch(),
  }
}

/**
 * The line under the number (W08–W11): with no number yet, that a number makes the visit count (W11, Pro); a regular's
 * visit number (W08: "this is visit 4 of 6": `count` is the visits already counted, so this one is count + 1); the
 * reward this visit (W09); or, when the offer is lower on every picked service, that the reward stays (W10). An earned
 * reward shows on any plan (the 30 days after Pro); the counting lines only on Pro.
 * `counts`: false while loyalty is switched off: then nothing says that a visit counts.
 */
export function CounterLoyaltyLine({ counter, counts = counter, number, reward, kept, typed, busy = false, retry }: { counter: boolean; counts?: boolean; number: LoyaltyNumber | null; reward: number | null; kept: boolean; typed: boolean; busy?: boolean; retry?: () => void }) {
  const t = useT()
  if (reward != null) {
    const until = number?.reward?.lastDay
    return kept ? <Banner tone="info">{until ? t('day.walkInRewardKeptUntil', { day: wholeDay(until) }) : t('day.walkInRewardKept')}</Banner> : <Banner tone="good">{t('day.walkInRewardToday', { percent: reward })}</Banner>
  }
  if (!counter) return null
  // Busy (never "no number"): what was typed stays, and Try again asks once more
  if (busy) {
    return (
      <p className="text-sm text-warn">
        {t('day.numberBusy')}{' '}
        {retry && (
          <button type="button" className="inline-flex min-h-12 items-center font-medium text-link underline" onClick={retry}>
            {t('common.retry')}
          </button>
        )}
      </p>
    )
  }
  if (counts && number?.available && number.count != null && number.every != null && number.percent != null) {
    // "counted since {day}" when the backend says when the count started (UX5); older backends: the line as before
    const words = { count: number.count + 1, every: number.every, percent: number.percent }
    return <p className="text-sm text-muted">{number.countedSince ? t('day.walkInLoyaltyCountSince', { ...words, day: shortDay(number.countedSince) }) : t('day.walkInLoyaltyCount', words)}</p>
  }
  if (!typed && counts) return <p className="text-sm text-muted">{t('day.walkInLoyaltyNumber')}</p>
  return null
}

/**
 * The Customer page's Loyalty row (C08, C09), Pro, owner and helpers (GET /salon/customers/{id}/loyalty): the visits
 * counted since the last reward ("4 of 6 visits"), "Next visit is 50% off" when earned, and the rewards given; a walk-in
 * known only by name counts only with their number (two Rajus). A refusal (the plan changed meanwhile) or a failed
 * read: no row (the page is otherwise as today). Rendered as a <dt>/<dd> pair inside the page's details list.
 */
export function CustomerLoyaltyRow({ customer: c }: { customer: Customer }) {
  const t = useT()
  const features = usePlanFeatures()
  const shown = features.sees('LOYALTY')
  const q = useCustomerLoyalty(c.id, shown)
  const n = q.data
  if (!shown || !n) return null
  // Off: what was earned (and until when), and what was given. An app customer's reward isn't found by the number at the counter
  if (n.off) {
    if (!n.reward && !n.given) return null
    return (
      <>
        <dt className="text-muted">{t('customers.loyaltyLabel')}</dt>
        <dd className="flex flex-col">
          {n.reward && (
            <span className="font-medium text-good">
              {n.reward.lastDay
                ? t(c.kind === 'ONLINE' ? 'customers.loyaltyDueBook' : 'customers.loyaltyDueUntil', { percent: n.reward.percent, day: wholeDay(n.reward.lastDay) })
                : t('customers.loyaltyDue', { percent: n.reward.percent })}
            </span>
          )}
          {n.given != null && n.given > 0 && <span className="text-muted">{t('customers.loyaltyRewards', { count: n.given })}</span>}
        </dd>
      </>
    )
  }
  if (!n.countsForLoyalty) {
    return (
      <>
        <dt className="text-muted">{t('customers.loyaltyLabel')}</dt>
        <dd>{t('customers.loyaltyNoNumber')}</dd>
      </>
    )
  }
  if (n.count == null || n.every == null) return null
  return (
    <>
      <dt className="text-muted">{t('customers.loyaltyLabel')}</dt>
      <dd className="flex flex-col">
        {/* With a reward earned the backend's count starts again at 0: the reward says it, not "0 of 6" */}
        {!n.reward && <span>{n.countedSince ? t('customers.loyaltyCountSince', { count: n.count, every: n.every, day: shortDay(n.countedSince) }) : t('customers.loyaltyCount', { count: n.count, every: n.every })}</span>}
        {n.reward && <span className="font-medium text-good">{t('customers.loyaltyDue', { percent: n.reward.percent })}</span>}
        {n.given != null && n.given > 0 && <span className="text-muted">{t('customers.loyaltyRewards', { count: n.given })}</span>}
      </dd>
    </>
  )
}
