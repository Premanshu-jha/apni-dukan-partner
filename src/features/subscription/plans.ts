import { formatInTimeZone } from 'date-fns-tz'
import type { PlanName, PlansView, SubscriptionView } from '../../api/types'
import { t } from '../../i18n'
import { clock12, IST } from '../../lib/ist'
import { rupees } from '../../lib/money'

/** The plans, from the smallest (Premanshu's: Start ₹499, Grow ₹999, Pro ₹1,999; the prices come from the backend). */
export const PLAN_ORDER: PlanName[] = ['START', 'GROW', 'PRO']

/** What each plan lists, exactly as he gave them ("All Start +" as the line before Grow's own). */
export const PLAN_TEXT: Record<PlanName, { name: string; for: string; lead: string | null; features: string[] }> = {
  START: { name: 'plans.start', for: 'plans.forStart', lead: null, features: ['plans.fProfile', 'plans.fCustomers', 'plans.fAppointments', 'plans.fVisits'] },
  GROW: { name: 'plans.grow', for: 'plans.forGrow', lead: 'plans.fAllStart', features: ['plans.fReminders', 'plans.fStaff', 'plans.fAnalytics'] },
  PRO: { name: 'plans.pro', for: 'plans.forPro', lead: 'plans.fAllGrow', features: ['plans.fInsights', 'plans.fLoyalty', 'plans.fSupport'] },
}

/** "Clozest Grow" */
export function planName(p: PlanName): string {
  return t(PLAN_TEXT[p].name)
}

/** Whether {@code a} is a bigger plan than {@code b}. */
export function above(a: PlanName, b: PlanName): boolean {
  return PLAN_ORDER.indexOf(a) > PLAN_ORDER.indexOf(b)
}

/** Whole rupees as every amount in the app is written, without the sign ("1,999"): the texts carry the ₹ themselves. */
export function grouped(amount: number): string {
  return rupees(amount * 100).slice(1)
}

/** A plan's monthly price as shown ("1,999"); the backend's, never ours. */
export function priceOf(p: PlansView, plan: PlanName): string {
  const price = p.prices[plan]
  return price == null ? '' : grouped(price)
}

/** The plans to show: those on sale, and the salon's own even if it isn't (it still has it). */
export function shownPlans(p: PlansView): PlanName[] {
  return PLAN_ORDER.filter((k) => p.prices[k] != null || k === p.plan)
}

/** The smallest price on sale ("From ₹499"). */
export function cheapest(p: PlansView): string {
  const prices = PLAN_ORDER.map((k) => p.prices[k]).filter((n): n is number => n != null)
  return prices.length ? grouped(Math.min(...prices)) : ''
}

/** The plan the next payment is for: a waiting change of plan, else AutoPay's plan, else the one in effect. */
export function nextPlan(p: PlansView): PlanName {
  return p.scheduledPlan ?? p.autoPayPlan ?? p.plan
}

/** Still in the free trial: no paid month after it yet, and it hasn't ended. */
export function inTrial(s: SubscriptionView, now: number = Date.now()): boolean {
  if (!s.trialEndsAt || Date.parse(s.trialEndsAt) <= now) return false
  return !s.paidUntil || Date.parse(s.paidUntil) <= Date.parse(s.trialEndsAt)
}

/** "4:12 PM" (India time) for an instant. */
export function timeIst(instant: string): string {
  return clock12(formatInTimeZone(new Date(instant), IST, 'HH:mm'))
}

/** An upgrade's quote, as the backend works it out (PlanQuote). */
export interface Quote {
  amount: number
  diff: number
  daysLeft: number
  cycle: number
  exact: string
}

/**
 * The backend's PlanQuote, to show before the tap: (new price − old price) × days left ÷ days in this paid month,
 * rounded down. Days left count today (India time) and stop the day before the next payment; the month is its own 28
 * to 31 days. The backend's quote is the one charged: when it differs (past midnight), the screen shows the backend's
 * and asks for the tap again.
 */
export function quote(fromPrice: number, toPrice: number, nextPay: string, now: number = Date.now()): Quote {
  const day = (ms: number) => formatInTimeZone(new Date(ms), IST, 'yyyy-MM-dd')
  const parts = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return { y, m, d, at: Date.UTC(y, m - 1, d) }
  }
  const next = parts(day(Date.parse(nextPay)))
  const today = parts(day(now))
  // A month before the next payment's day (Java's minusMonths: the 31st of a shorter month becomes its last day)
  const lastOfPrev = new Date(Date.UTC(next.y, next.m - 1, 0)).getUTCDate()
  const prev = Date.UTC(next.y, next.m - 2, Math.min(next.d, lastOfPrev))
  const cycle = Math.round((next.at - prev) / 86_400_000)
  const left = Math.max(0, Math.min(cycle, Math.round((next.at - today.at) / 86_400_000)))
  const diff = toPrice - fromPrice
  if (diff <= 0 || left === 0) return { amount: 0, diff, daysLeft: left, cycle, exact: '0.00' }
  return { amount: Math.floor((diff * left) / cycle), diff, daysLeft: left, cycle, exact: exact(diff, left, cycle) }
}

/** diff × days ÷ cycle to two places, half up ("433.33"), as the backend's PlanQuote.exact. */
export function exact(diff: number, days: number, cycle: number): string {
  if (diff <= 0 || days <= 0 || cycle <= 0) return '0.00'
  const hundredths = Math.floor((diff * days * 200 + cycle) / (2 * cycle))   // half up, in whole numbers
  return `${Math.floor(hundredths / 100)}.${String(hundredths % 100).padStart(2, '0')}`
}
