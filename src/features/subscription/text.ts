import { formatInTimeZone } from 'date-fns-tz'
import type { SubscriptionView } from '../../api/types'
import { t } from '../../i18n'
import { IST } from '../../lib/ist'
import { cheapest, nextPlan, planName, priceOf } from './plans'

/** "10 Dec 2026" for an instant, in India time. */
export function dayIst(instant: string): string {
  return formatInTimeZone(new Date(instant), IST, 'd MMM yyyy')
}

/**
 * The last day to pay before customers stop finding the salon: hiddenFrom is the midnight (India time) starting the
 * day after, so the day before it.
 */
export function payByDay(s: SubscriptionView): string {
  return dayIst(new Date(Date.parse(s.hiddenFrom!) - 1).toISOString())
}

/** Whole days from now until the instant (0 on its last day, negative after). */
export function daysLeft(instant: string, now: Date = new Date()): number {
  return Math.ceil((Date.parse(instant) - now.getTime()) / 86_400_000) || 0   // never -0
}

/**
 * Google Play couldn't take the salon's renewal and is retrying it (its grace period or account hold). Backend #149
 * (3120afc, Neha's N1) reports it as a failed AutoPay: autoPayFailed, googlePlay false, no autoPayPlan, state PAID, then
 * GRACE and HIDDEN. The view's playRetrying says so; from an older backend without it, told from a Razorpay failure by Row.autoPayFailed's own terms: Razorpay's is PENDING or HALTED, or an
 * AutoPay set up (AUTHENTICATED, ACTIVE) whose charge is overdue; any other failure is Google Play's.
 */
export function playRetrying(s: SubscriptionView): boolean {
  // The backend's own word when it sends it (Arjun's playRetrying), so a Razorpay failure is never put on Google
  if (typeof s.playRetrying === 'boolean') return s.playRetrying
  return Boolean(s.autoPayFailed) && !s.googlePlay && !['PENDING', 'HALTED', 'AUTHENTICATED', 'ACTIVE'].includes(s.razorpayStatus ?? '')
}

/** What ended: the free trial, a paid month, or an AutoPay payment that didn't go through. */
export function whatEnded(s: SubscriptionView): string {
  if (s.autoPayFailed) return t('subscription.endedAutoPay')
  return s.paidUntil ? t('subscription.endedPaid') : t('subscription.endedTrial')
}

/** One line for the More screen: the plan, then how it is paid. */
export function summary(s: SubscriptionView, now: Date = new Date()): string {
  const p = s.plans
  if (s.state === 'NONE') return t('plans.summaryNone', { price: cheapest(p) })
  // A downgrade (or another plan) waiting for the next payment: both plans in the one line
  if (s.state === 'AUTOPAY' && p.scheduledPlan && p.scheduledFrom && p.scheduledPlan !== p.plan) {
    return t('plans.summaryDownWaiting', { plan: planName(p.plan), day: dayIst(p.scheduledFrom), next: planName(p.scheduledPlan), price: priceOf(p, p.scheduledPlan) })
  }
  return t('plans.summaryWithPlan', { plan: planName(p.plan), summary: how(s, now) })
}

function how(s: SubscriptionView, now: Date): string {
  const p = s.plans
  // Printed as it is ("₹1500"), not grouped. AutoPay: its next charge's plan; unpaid: the plan to pay for (the trial's,
  // or the month's)
  const price = priceOf(p, s.state === 'AUTOPAY' ? nextPlan(p) : s.paidUntil ? p.plan : p.trialPlan)
  switch (s.state) {
    case 'NONE':
    case 'AUTOPAY':
      return s.accessUntil && Date.parse(s.accessUntil) > now.getTime()
        ? t('subscription.summaryAutoPayNext', { price, day: dayIst(s.accessUntil) })
        : t('subscription.summaryAutoPay', { price })
    case 'TRIAL':
      return s.autoPayFailed ? t('subscription.summaryAutoPayFailed') : t('subscription.summaryTrial', { day: dayIst(s.accessUntil!) })
    case 'PAID':
      return s.autoPayFailed ? t('subscription.summaryAutoPayFailed') : t('subscription.summaryPaid', { day: dayIst(s.accessUntil!) })
    case 'GRACE': {
      // Keys: summaryGrace{Failed,Paid,Trial}PayBy and summaryGrace{Failed,Paid,Trial}Pay
      const what = s.autoPayFailed ? 'Failed' : s.paidUntil ? 'Paid' : 'Trial'
      if (s.enforced) return t(`subscription.summaryGrace${what}PayBy`, { day: payByDay(s) })
      // No paid month yet: the plan is his to pick, so no price (Ananya's review)
      return s.paidUntil ? t(`subscription.summaryGrace${what}Pay`, { price }) : t(`subscription.summaryGrace${what === 'Failed' ? 'Failed' : 'Trial'}Pick`)
    }
    case 'HIDDEN':
      return s.enforced
        ? t('subscription.summaryHidden')
        : s.paidUntil
          ? t('subscription.summaryHiddenPay', { price })
          : t('subscription.summaryHiddenPick')
  }
}
