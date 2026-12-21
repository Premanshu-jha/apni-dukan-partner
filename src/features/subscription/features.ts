import { useShop } from '../../api/shop'
import { useSubscription } from '../../api/subscription'
import type { PlanName, ShopRole } from '../../api/types'
import { above } from './plans'

/**
 * Which plan and which role sees each Grow and Pro feature (backend feat/grow-pro docs/grow-pro/api.md §8; design
 * design/plan-features 7479d12, spec §2). The plan is the backend's plan in effect (`plans.plan`): the free trial is
 * Pro there (Plan.TRIAL = PRO, Premanshu 18 Dec), so a trial salon has every feature. A lower plan simply doesn't show a higher
 * plan's rows, lines or buttons; only the locked card names them (owner only). The backend checks again (409
 * PLAN_FEATURE): this decides only what is shown.
 */
export type Feature =
  /** The walk-in WhatsApp tick, the number's state and birthdays at the counter (W01–W14), Customer page birthday row (C01–C07). The number's yes or STOP on the Customer page and the tick itself show on every plan. */
  | 'WHATSAPP'
  /** Come-back reminders after the customer's own gap (V01's lines on Services) */
  | 'OWN_GAP'
  /** Barbers' week (R01–R05) */
  | 'BARBERS_WEEK'
  /** Answering leave requests (R02, R03, R06) */
  | 'ANSWER_LEAVE'
  /** Ask for leave beside Add break (L01–L04) */
  | 'ASK_LEAVE'
  /** Loyalty's screen: the rule and the rewards given (H04's row, Y01–Y06; helpers read only) */
  | 'LOYALTY'
  /** Loyalty at the counter and on the Customer page (W08–W11, C08, C09) */
  | 'LOYALTY_COUNTER'
  /** Changing the loyalty rule */
  | 'LOYALTY_EDIT'
  /** "Did my offer work?" on ended offers (O01, O02) */
  | 'OFFER_RESULT'
  /** The Monday summary choice (N01, N02) */
  | 'WEEK_SUMMARY'
  /** Priority support: "We reply to Pro salons first" and Call me back (P01–P04) */
  | 'PRO_HELP'
  /** The salon's own line in its in-app come-back reminders and birthday wishes (owner; Grow and Pro) */
  | 'OWN_LINE'

const RULES: Record<Feature, { plan: PlanName; roles: ShopRole[] }> = {
  WHATSAPP: { plan: 'GROW', roles: ['OWNER', 'HELPER', 'BARBER'] },
  OWN_GAP: { plan: 'GROW', roles: ['OWNER', 'HELPER'] },
  BARBERS_WEEK: { plan: 'GROW', roles: ['OWNER', 'HELPER'] },
  // Whoever may add leave today (can(role).leave: the owner)
  ANSWER_LEAVE: { plan: 'GROW', roles: ['OWNER'] },
  ASK_LEAVE: { plan: 'GROW', roles: ['BARBER'] },
  LOYALTY: { plan: 'PRO', roles: ['OWNER', 'HELPER'] },
  LOYALTY_COUNTER: { plan: 'PRO', roles: ['OWNER', 'HELPER', 'BARBER'] },
  LOYALTY_EDIT: { plan: 'PRO', roles: ['OWNER'] },
  OFFER_RESULT: { plan: 'PRO', roles: ['OWNER', 'HELPER'] },
  WEEK_SUMMARY: { plan: 'PRO', roles: ['OWNER'] },
  PRO_HELP: { plan: 'PRO', roles: ['OWNER'] },
  OWN_LINE: { plan: 'GROW', roles: ['OWNER'] },
}

/** The roles that may use a feature (on a plan that has it). */
export function featureRoles(f: Feature): ShopRole[] {
  return RULES[f].roles
}

/** The plan a feature comes with. */
export function featurePlan(f: Feature): PlanName {
  return RULES[f].plan
}

/** Whether {@code plan} has the feature (the role aside). Null plan (not read yet, or the read failed): no. */
export function planHas(plan: PlanName | null | undefined, f: Feature): boolean {
  if (!plan) return false
  const need = RULES[f].plan
  return plan === need || above(plan, need)
}

/** Whether someone in {@code role} sees the feature on {@code plan}. */
export function sees(plan: PlanName | null | undefined, role: ShopRole, f: Feature): boolean {
  return planHas(plan, f) && RULES[f].roles.includes(role)
}

/**
 * The salon's plan in effect, from the subscription (read by anyone in the salon; checked again when the app comes
 * to the front), and what this person sees with it. While the subscription is loading, or its read failed, `plan` is
 * null and nothing of Grow or Pro shows: a feature never flashes in and out, and nothing is sent that the plan may
 * not have (the walk-in form leaves `whatsappOk` out then, which keeps the number's yes).
 */
export function usePlanFeatures() {
  const shop = useShop()
  const sub = useSubscription()
  const plan = sub.data?.plans?.plan ?? null
  return {
    plan,
    /** Not known yet (loading) */
    pending: sub.isPending,
    /** The subscription couldn't be read (offline, a failure): nothing of Grow or Pro shows meanwhile */
    error: sub.isError ? sub.error : null,
    retry: () => void sub.refetch(),
    sees: (f: Feature) => sees(plan, shop.myRole, f),
  }
}
