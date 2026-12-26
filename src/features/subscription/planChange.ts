import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  changePlan,
  confirmDifference,
  confirmPlanApproval,
  type DifferenceAnswer,
  type PlanApproval,
  readSubscription,
  subscriptionKeys,
} from '../../api/subscription'
import { isApiError, messageOf } from '../../api/errors'
import type { PlanCheckout, PlanName, SubscriptionView } from '../../api/types'
import { t } from '../../i18n'
import { CheckoutStopped, payOrderWithRazorpay, payWithRazorpay } from '../../lib/razorpay'
import { isApp } from '../../lib/platform'
import { changeExternal } from '../../lib/playBilling'
import { planName, priceOf, timeIst, grouped } from './plans'
import { dayIst } from './text'

/** A change the owner made, for the words once it is through. */
export interface MadeChange {
  kind: PlanCheckout['kind']
  plan: PlanName
  /** Paid now (an upgrade's difference) */
  amount: number
  /** The new plan's monthly price */
  price: number
  /** The next payment date (ISO): the new price's first charge */
  from: string
  /** The plan in effect when it was made */
  current: PlanName
  card: boolean
  approveBy: string
}

/** What the Subscription page shows after a change (handed over in the navigation's state). */
export type PlanOutcome =
  | { kind: 'approved'; change: MadeChange }
  // Approved at Razorpay, the answer didn't reach us (network): checked again with the same answer, never "approve again"
  | { kind: 'checking'; change: MadeChange; approval: PlanApproval }
  // The difference was paid, the answer didn't reach us: checked again with the same answer
  | { kind: 'diffChecking'; change: MadeChange; answer: DifferenceAnswer }
  // Nothing more to wait for (a card's AutoPay changed in place)
  | { kind: 'done'; change: MadeChange }
  // Google Play charged for a change, our confirm didn't go through: checked again with the same purchase
  | { kind: 'playChecking'; purchaseToken: string }

/** What the screen showed for the plan picked: the payment opened must be for exactly this. */
export interface Shown {
  /** Paid now (an upgrade's difference; 0 for anything else) */
  amount: number
  /** The plan's monthly price */
  price: number
}

/** The words for a refusal of a plan call, in the person's language (null: messageOf's). */
export function refusalText(e: unknown, s: SubscriptionView): string | null {
  if (!isApiError(e)) return null
  const p = s.plans
  switch (e.code) {
    case 'PAYMENT_NOT_CONFIRMED':
      return t('plans.errNotConfirmed')
    case 'PLAN_UNCHANGED':
      return t('plans.errUnchanged')
    case 'PLAN_CHANGE_UNPAID':
      return t('plans.errUnpaid')
    // Google Play retrying this month's renewal (Arjun): this month is paid another way before any change
    case 'PLAN_CHANGE_NEEDS_PAYMENT':
      return t('plans.errNeedsPayment')
    // A checkout naming no plan (only an old app sends none: Pooja's M6)
    case 'PLAN_NEEDED':
      return t('plans.errPlanNeeded')
    case 'PLAN_CHANGE_NEEDS_AUTOPAY':
      return t('plans.errNeedsAutoPay')
    case 'PAYMENT_STARTING':
      return t('plans.errStarting')
    case 'TOO_MANY_REQUESTS':
      return t('plans.errTooMany')
    case 'SUBSCRIPTIONS_OFF':
      return t('plans.errPaymentsOff')
    case 'PLAN_NOT_OFFERED':
      return t('plans.errNotOffered')
    case 'PLAN_CHANGE_TOO_CLOSE': {
      const d = e.details as { chargeOn?: string; changesFrom?: string }
      const chargeOn = d.chargeOn ?? s.accessUntil
      const after = d.changesFrom ?? p.changesFrom
      if (!chargeOn || !after) return null
      return t('plans.tooClose', { price: priceOf(p, p.scheduledPlan ?? p.autoPayPlan ?? p.plan), day: dayIst(chargeOn), after: dayIst(after) })
    }
    default:
      return null
  }
}

/**
 * A change dropped this month with money on it (`plans.dropped`), in words; null when none. KEPT: step 1 paid in time,
 * step 2 not (38p, or 38q without an AutoPay to go back to). REFUNDING / REFUNDED: the difference was paid after the
 * change was over (also one replaced by another pick), so all of it goes back.
 */
export function droppedText(s: SubscriptionView): string | null {
  const p = s.plans
  const d = p.dropped
  if (!d) return null
  const plan = planName(d.plan)
  if (d.money === 'REFUNDING') return t('plans.droppedRefunding', { amount: grouped(d.paidRupees), plan, current: planName(p.plan) })
  if (d.money === 'REFUNDED') return t('plans.droppedRefunded', { amount: grouped(d.paidRupees), plan, current: planName(p.plan) })
  if (s.state === 'AUTOPAY' && p.autoPayPlan) {
    // The day after the next charge (PlanRules.changesFrom) when the view doesn't say
    const after = p.changesFrom ?? new Date(Date.parse(d.until) + 86_400_000).toISOString()
    return t('plans.step1PaidTooClose', { amount: grouped(d.paidRupees), plan, day: dayIst(d.until), oldPlan: planName(p.autoPayPlan), oldPrice: priceOf(p, p.autoPayPlan), after: dayIst(after) })
  }
  return t('plans.step1PaidTooCloseNoAutoPay', { amount: grouped(d.paidRupees), plan, day: dayIst(d.until) })
}

/** The words once a change is through (the result banner after the payment sheet closed). */
export function doneText(c: MadeChange): string {
  const day = dayIst(c.from)
  const plan = planName(c.plan)
  if (c.kind === 'TRIAL') return t('subscription.autoPayOnFirst', { price: grouped(c.price), day })
  if (c.kind === 'UPGRADE') {
    return c.card
      ? t('plans.upDoneCard', { plan, amount: grouped(c.amount), price: grouped(c.price), day })
      : t('plans.upDone', { plan, amount: grouped(c.amount), price: grouped(c.price), day })
  }
  return c.card
    ? t('plans.downDoneCard', { plan, day, price: grouped(c.price), current: planName(c.current) })
    : t('plans.downDone', { plan, day, price: grouped(c.price), current: planName(c.current) })
}

/**
 * How a change waiting for Razorpay's word ended, once the view has no change any more: through (the next payment is
 * on the new plan), too late (approved after the deadline: the backend cancelled it), or not at all.
 */
export function settled(c: MadeChange, s: SubscriptionView, now: number = Date.now()): string | null {
  const p = s.plans
  if (p.change) return null
  if (p.autoPayPlan === c.plan || (c.kind === 'UPGRADE' && c.card && p.plan === c.plan)) return doneText(c)
  if (now >= Date.parse(c.approveBy)) {
    return t('plans.approvedTooLate', {
      time: timeIst(c.approveBy),
      deadline: dayIst(c.approveBy),
      plan: planName(p.plan),
      day: dayIst(c.from),
      after: dayIst(p.changesFrom ?? new Date(Date.parse(c.from) + 86_400_000).toISOString()),
    })
  }
  return t('plans.nothingChanged', { plan: planName(p.plan) })
}

/**
 * In the Play Store app, for a salon paying with Razorpay there (the backend gives the id Google knows its AutoPay
 * by): Google Play's token for this change, so the backend reports the change's payments to Google with it. Null when
 * there is none to get (the website, Google Play not set up, a change already waiting for this plan: it has its token,
 * an older app); CANCELLED when the owner closed Google Play's sheet.
 */
export async function changeToken(s: SubscriptionView, plan: PlanName, shopId: string): Promise<string | null | 'CANCELLED'> {
  const p = s.plans
  const original = p.originalExternalTransactionId
  const product = p.inAppProducts[plan]
  if (!isApp() || !original || !product || p.change?.plan === plan) return null
  try {
    const choice = await changeExternal(product, shopId, original)
    if (choice.choice === 'CANCELLED') return 'CANCELLED'
    return choice.choice === 'RAZORPAY' ? choice.externalTransactionToken : null
  } catch {
    // Google Play couldn't give one (an older app, no connection to Google): the backend reports the change as before
    return null
  }
}

/**
 * Making a change of plan (Change plan, and step 2 from the Subscription page): asks the backend, opens Razorpay's
 * sheet for what it says (the difference's payment, or the new AutoPay), sends its signed answer, then goes to the
 * Subscription page in place of this screen (Back never returns to a finished change). The words for what went wrong
 * stay on this screen, and so does the owner's pick.
 */
export function usePlanChange(s: SubscriptionView, shopId: string, onWatch: () => void = () => {}) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  /** A refusal or failure (shown as bad) */
  const [problem, setProblem] = useState<string | null>(null)
  /** "Nothing changed" after the sheet was closed (shown as info) */
  const [note, setNote] = useState<string | null>(null)
  /** The backend's quote when it differs from the one shown (past midnight): shown, and the tap asked for again */
  const [served, setServed] = useState<PlanCheckout | null>(null)
  /** Step 1 was paid on this screen just now: step 2 says so (not "on another phone") */
  const [paidHere, setPaidHere] = useState<number | null>(null)
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])

  const current = s.plans.plan
  const made = (co: PlanCheckout, card: boolean): MadeChange => ({
    kind: co.kind, plan: co.plan, amount: co.amountRupees, price: co.priceRupees, from: co.from, current, card, approveBy: co.approveBy,
  })
  const toSubscription = (outcome: PlanOutcome) => navigate('/subscription', { replace: true, state: { planOutcome: outcome } })

  async function start(plan: PlanName, shown: Shown) {
    setBusy(true)
    setProblem(null)
    setNote(null)
    let step: PlanCheckout['step'] | null = null
    try {
      const token = await changeToken(s, plan, shopId)
      if (token === 'CANCELLED') {
        setNote(t('plans.nothingChanged', { plan: planName(current) }))
        return
      }
      const co = await (token ? changePlan(plan, token) : changePlan(plan))
      step = co.step
      // The view now has the change (and says whether the AutoPay is a card's)
      const view = await qc.fetchQuery({ queryKey: subscriptionKeys.mine, queryFn: readSubscription, staleTime: 0 }).catch(() => null)
      const card = Boolean(view?.plans?.autoPayCard ?? view?.plans?.change?.card)
      // Never a payment or an AutoPay for a figure he wasn't shown (past midnight, another phone, a new price)
      const due = co.step === 'PAY_DIFFERENCE' ? co.amountRupees : 0
      if (due !== shown.amount || co.priceRupees !== shown.price) {
        setServed(co)
        return
      }
      setServed(null)
      if (co.step === 'DONE') {
        void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
        toSubscription({ kind: 'done', change: made(co, true) })
        return
      }
      if (!here.current) return
      if (co.step === 'PAY_DIFFERENCE') {
        const paid = await payOrderWithRazorpay(co.difference!, () => here.current)
        const answer: DifferenceAnswer = {
          changeId: co.changeId, razorpayPaymentId: paid.razorpay_payment_id, razorpayOrderId: paid.razorpay_order_id, razorpaySignature: paid.razorpay_signature,
        }
        let after: SubscriptionView
        try {
          after = await confirmDifference(answer)
        } catch (e) {
          if (isApiError(e, 'PAYMENT_NOT_CONFIRMED')) {
            setProblem(t('plans.errNotConfirmed'))
            void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
            onWatch()
          } else {
            toSubscription({ kind: 'diffChecking', change: made(co, card), answer })
          }
          return
        }
        qc.setQueryData(subscriptionKeys.mine, after)
        const w = after.plans?.change
        if (w && w.status === 'PAID' && !w.card) {
          // UPI: step 2 (the new AutoPay) comes next, on this screen
          setPaidHere(co.amountRupees)
          return
        }
        toSubscription({ kind: 'done', change: made(co, true) })
        return
      }
      const approved = await payWithRazorpay(co.autoPay!, () => here.current)
      const approval: PlanApproval = {
        changeId: co.changeId, razorpayPaymentId: approved.razorpay_payment_id, razorpaySubscriptionId: approved.razorpay_subscription_id, razorpaySignature: approved.razorpay_signature,
      }
      try {
        qc.setQueryData(subscriptionKeys.mine, await confirmPlanApproval(approval))
      } catch (e) {
        if (isApiError(e, 'PAYMENT_NOT_CONFIRMED')) {
          setProblem(t('plans.errNotConfirmed'))
          void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
          return
        }
        toSubscription({ kind: 'checking', change: made(co, false), approval })
        return
      }
      toSubscription({ kind: 'approved', change: made(co, false) })
    } catch (e) {
      if (e instanceof CheckoutStopped) {
        const unchanged = t('plans.nothingChanged', { plan: planName(current) })
        // The difference's payment closed: a UPI payment may still finish in the UPI app, so the page watches
        const maybePaid = step === 'PAY_DIFFERENCE'
        if (maybePaid) {
          void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
          onWatch()
        }
        if (e.reason === 'FAILED') setProblem(`${t('subscription.failedMoneyTaken', { reason: e.message })}\n${unchanged}`)
        else if (e.reason === 'LOAD') setProblem(t('subscription.couldntOpenPayment'))
        else setNote(maybePaid ? `${unchanged}\n${t('plans.paidShowsSoon')}` : unchanged)
        return
      }
      // Every refusal says why, and the screen follows the backend's view (another phone, the clock)
      void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
      if (isApiError(e, 'PLAN_CHANGE_WAITING')) {
        const d = e.details as { plan?: PlanName; status?: string; startedAt?: string }
        // APPROVED: confirming on another phone; PAID: step 1 was paid there, and the view now offers step 2 here
        if (d.status === 'APPROVED' && d.plan && d.startedAt) {
          setProblem(t('plans.changeWaiting', { plan: planName(d.plan), time: timeIst(d.startedAt) }))
        }
        return
      }
      setProblem(refusalText(e, s) ?? messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  return { busy, problem, note, served, paidHere, start }
}
