import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { isApp } from '../lib/platform'
import type { PlanCheckout, PlanName, SubscriptionCheckout, SubscriptionView } from './types'

const S = '/api/v1/shops/me/subscription'

export const subscriptionKeys = {
  mine: ['shop', 'subscription'] as const,
}

/**
 * GET the subscription. The Play Store app says so (?app=play): the backend then offers Google Play, and keeps the
 * trial's plan through the grace (that app can pay only once the trial is over).
 */
export function readSubscription(): Promise<SubscriptionView> {
  return api<SubscriptionView>('GET', isApp() ? `${S}?app=play` : S)
}

/**
 * The salon's subscription: anyone in it sees it (checked again when the app comes back to the front). With
 * {@code watch}: read every 5 seconds meanwhile (just after a checkout, while Razorpay's word may still be coming).
 * {@code enabled} false: nothing is asked for (no salon yet).
 */
export function useSubscription(watch = false, enabled = true) {
  return useQuery({
    queryKey: subscriptionKeys.mine,
    queryFn: readSubscription,
    enabled,
    staleTime: 60_000,
    refetchInterval: watch ? 5_000 : false,
  })
}

/**
 * Owner: the Razorpay subscription to open the checkout with (the same one again on a second tap). From the Play Store
 * app after Razorpay was picked on Google's choice screen: with Google's token, so its payments are reported to Google.
 */
export function startCheckout(externalTransactionToken: string | undefined, plan: PlanName): Promise<SubscriptionCheckout> {
  // Always the plan picked (Pooja's M6: without one the backend answers 409 PLAN_NEEDED, never Grow by default); only
  // what the backend takes (it refuses unknown fields)
  const body = { ...(externalTransactionToken ? { externalTransactionToken } : {}), plan }
  return api<SubscriptionCheckout>('POST', `${S}/checkout`, { body })
}

/**
 * Owner: change to {@code plan}. What to pay now and the checkout to open (the difference's order, or the new
 * AutoPay), or nothing more (a card's AutoPay changed in place). The same pick again reuses the waiting change. From
 * the Play Store app, for a salon paying with Razorpay there: with the token Google gave the app for this change
 * (the backend takes it only with ?app=play, and refuses unknown fields, so it is left out otherwise).
 */
export function changePlan(plan: PlanName, externalTransactionToken?: string): Promise<PlanCheckout> {
  const body = isApp() && externalTransactionToken ? { plan, externalTransactionToken } : { plan }
  return api<PlanCheckout>('POST', `${S}/plan${app()}`, { body })
}

/** The Play Store app says so on the plan calls too (its answers then carry the app's options). */
function app(): string {
  return isApp() ? '?app=play' : ''
}

/** The difference's order checkout answer, as the backend takes it. */
export interface DifferenceAnswer {
  changeId: string
  razorpayPaymentId: string
  razorpayOrderId: string
  razorpaySignature: string
}

/** Owner: the difference was paid; the higher plan starts at once. */
export function confirmDifference(answer: DifferenceAnswer): Promise<SubscriptionView> {
  return api<SubscriptionView>('POST', `${S}/plan/difference${app()}`, { body: answer })
}

/** The new AutoPay's checkout answer for a plan change. */
export interface PlanApproval extends PaymentAnswer {
  changeId: string
}

/** Owner: the new AutoPay was approved; it shows as being confirmed until Razorpay's word comes. */
export function confirmPlanApproval(answer: PlanApproval): Promise<SubscriptionView> {
  return api<SubscriptionView>('POST', `${S}/plan/confirm${app()}`, { body: answer })
}

/** Owner, in the Play Store app: the Google Play purchase just made; the salon shows as paid at once. */
export function confirmGooglePlay(purchaseToken: string): Promise<SubscriptionView> {
  return api<SubscriptionView>('POST', `${S}/google-play`, { body: { purchaseToken } })
}

/** The checkout's signed answer, as the backend takes it. */
export interface PaymentAnswer {
  razorpayPaymentId: string
  razorpaySubscriptionId: string
  razorpaySignature: string
}

/**
 * Owner: stop the salon's Razorpay AutoPay (Arjun's M2; no body). The View back, the paid month kept; the same answer
 * for a double tap, one already stopped or none at all. 403 OWNER_ONLY, 404 NO_SHOP, 409 SUBSCRIPTION_NOT_STARTED,
 * 409 STOP_IN_GOOGLE_PLAY (stopped in the Play Store instead).
 */
export function stopAutoPay(): Promise<SubscriptionView> {
  return api<SubscriptionView>('POST', `${S}/stop-autopay`)
}

/** Owner: the checkout's signed answer; AutoPay shows as on at once. */
export function confirmPayment(answer: PaymentAnswer): Promise<SubscriptionView> {
  return api<SubscriptionView>('POST', `${S}/confirm`, { body: answer })
}
