import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api } from './client'
import { retryBusy, retryDelay } from './errors'
import type { WalkInPrice } from './types'

/**
 * Pro (stream C): loyalty, "Did my offer work?", the Monday summary and priority support. Backend feat/grow-pro
 * docs/grow-pro/api.md §4, §5, §6 (paths, fields, codes and who may come from there only). The backend refuses unknown
 * JSON fields (400 UNKNOWN_FIELD): every body below sends only what api.md lists.
 */
const S = '/api/v1/salon'

// ---------- loyalty (api.md §4) ----------

/** One reward given (the owner's check): who, how much off, which day, which barber. */
export interface LoyaltyReward {
  name: string | null
  percent: number
  offPaise: number
  /** India day, yyyy-MM-dd */
  day: string
  barber: string | null
  /** The customer's page the row opens (backend 97b396d); null or missing (an older backend): no link */
  customerId?: string | null
}

export interface RewardsCursor {
  afterAt: string
  afterId: string
}

/** GET /salon/loyalty: the rule and the first page of rewards (30, newest first). Not on Pro: `available: false`. */
export interface LoyaltyView {
  available: boolean
  every: number | null
  percent: number | null
  proFrom: string | null
  rewards: LoyaltyReward[]
  rewardsNext: RewardsCursor | null
}

/** A page of rewards after the first (GET /salon/loyalty/rewards). */
export interface RewardsPage {
  rewards: LoyaltyReward[]
  rewardsNext: RewardsCursor | null
}

/** POST /salon/loyalty/number: a typed number's visits since the last reward, and an earned reward. */
export interface LoyaltyNumber {
  available: boolean
  /** Visits already counted since the last reward, not this one (this visit is count + 1); 0 when `reward` is set */
  count: number | null
  every: number | null
  percent: number | null
  /** Earned: this visit gets it. Within 30 days of leaving Pro it still shows (available false) */
  reward: { percent: number } | null
  /** The India day (YYYY-MM-DD) this number's count started here (backend ecb8e57, api.md §4.2); null when count is */
  countedSince?: string | null
}

/** The limits the backend checks (400 VALIDATION_FAILED details.every / details.percent). */
export const LOYALTY_EVERY = { min: 4, max: 10 } as const
export const LOYALTY_PERCENT = { min: 10, max: 100 } as const

/** How a service is priced for this visit (api.md §4.3): the offer, the loyalty reward, or its own price. */
export type PricedAs = 'OFFER' | 'LOYALTY' | 'LIST'

/** A walk-in price as the backend now sends it (GET and POST /salon/walk-ins/prices): with `pricedAs`. */
export type PricedWalkInPrice = WalkInPrice & { pricedAs?: PricedAs }

/** The walk-in's prices: for a typed number (POST, with its earned reward), else as GET answers (no reward). */
export interface WalkInPricing {
  prices: PricedWalkInPrice[]
  reward: { percent: number } | null
}

/** GET /salon/customers/{id}/loyalty (C08, C09). A walk-in known only by name: countsForLoyalty false, the rest null. */
export interface CustomerLoyalty {
  countsForLoyalty: boolean
  count: number | null
  every: number | null
  percent: number | null
  reward: { percent: number } | null
  given: number | null
  /** The India day (YYYY-MM-DD) their count started here (backend ecb8e57, api.md §4.4); null when not counting */
  countedSince?: string | null
}

export const proKeys = {
  loyalty: ['salon', 'loyalty'] as const,
  loyaltyNumber: (phone: string) => ['salon', 'loyalty', 'number', phone] as const,
  offerResults: (ids: string[]) => ['salon', 'offers', 'results', ...ids] as const,
  customerLoyalty: (id: string) => ['salon', 'customers', 'loyalty', id] as const,
  summaries: ['salon', 'summaries'] as const,
  callback: ['help', 'callback'] as const,
}

export const loyaltyApi = {
  get: () => api<LoyaltyView>('GET', `${S}/loyalty`),
  /** The owner, Pro only (409 PLAN_FEATURE). */
  set: (every: number, percent: number) => api<LoyaltyView>('PUT', `${S}/loyalty`, { body: { every, percent } }),
  rewards: (after: RewardsCursor) =>
    api<RewardsPage>('GET', `${S}/loyalty/rewards?afterAt=${encodeURIComponent(after.afterAt)}&afterId=${encodeURIComponent(after.afterId)}`),
  /** The number in the body, never in the address (api.md §0). */
  number: (phone: string) => api<LoyaltyNumber>('POST', `${S}/loyalty/number`, { body: { phone } }),
  /** A customer's loyalty (owner and helpers, Pro; 409 PLAN_FEATURE below Pro and in the 30 days after it). */
  customer: (id: string) => api<CustomerLoyalty>('GET', `${S}/customers/${encodeURIComponent(id)}/loyalty`),
}

/**
 * The walk-in form's prices (api.md §4.3): with a typed number, POST /walk-ins/prices `{phone, at}` prices every
 * service for that number (an earned reward included: `pricedAs` LOYALTY) and says the reward; without one, GET as
 * before. The backend works every price out: the app shows its numbers and sends their sum.
 */
export async function walkInPricing(phone: string | null, at: string | undefined): Promise<WalkInPricing> {
  if (!phone) {
    const q = at ? `?at=${encodeURIComponent(at)}` : ''
    return { prices: await api<PricedWalkInPrice[]>('GET', `${S}/walk-ins/prices${q}`), reward: null }
  }
  return api<WalkInPricing>('POST', `${S}/walk-ins/prices`, { body: at ? { phone, at } : { phone } })
}

/** A customer's Loyalty row (C08, C09): read once the plan and role show it. */
export function useCustomerLoyalty(id: string, enabled: boolean) {
  return useQuery({ queryKey: proKeys.customerLoyalty(id), queryFn: () => loyaltyApi.customer(id), enabled, staleTime: 60_000, retry: false })
}

/**
 * The loyalty rule and the rewards given, as one list: the first page comes with the rule, the next ones from
 * /loyalty/rewards. `enabled`: only when the plan and role see Loyalty (nothing is asked otherwise).
 */
export function useLoyalty(enabled = true) {
  return useInfiniteQuery({
    queryKey: proKeys.loyalty,
    enabled,
    initialPageParam: null as RewardsCursor | null,
    queryFn: async ({ pageParam }): Promise<LoyaltyView> => {
      if (!pageParam) return loyaltyApi.get()
      const page = await loyaltyApi.rewards(pageParam)
      return { available: true, every: null, percent: null, proFrom: null, ...page }
    },
    getNextPageParam: (last: LoyaltyView) => last.rewardsNext ?? undefined,
    staleTime: 60_000,
  })
}

/** A typed number's loyalty at the counter: asked once per number (null: no number yet, nothing asked). */
export function useLoyaltyNumber(phone: string | null, enabled: boolean) {
  return useQuery({
    queryKey: proKeys.loyaltyNumber(phone ?? ''),
    queryFn: () => loyaltyApi.number(phone!),
    enabled: enabled && phone !== null,
    staleTime: 60_000,
    // 503 SERVICE_BUSY (one count with the WhatsApp state): tried again after its Retry-After, then said plainly
    retry: retryBusy,
    retryDelay,
  })
}

// ---------- "Did my offer work?" (api.md §5) ----------

/** Visits in the offer's hours, and the usual for the same days and hours just before it (null: too new to say). */
export interface OfferResult {
  visits: number
  usual: number | null
}

export interface OfferResultItem extends OfferResult {
  offerId: string
}

/** The most ids one GET /salon/offers/results takes (else 400 VALIDATION_FAILED details.ids). */
export const OFFER_RESULTS_MAX = 30

export const offerResultApi = {
  /**
   * Owner and helpers, Pro (else 409 PLAN_FEATURE). 1–30 ids; the results in the order asked, offers still running or
   * not this salon's left out.
   */
  batch: (ids: string[]) =>
    api<{ results: OfferResultItem[] }>('GET', `${S}/offers/results?ids=${ids.map(encodeURIComponent).join(',')}`),
}

/**
 * The results of one batch of ended offers (up to 30 ids, the same ids for every card of that batch, so the cards
 * share one read). An ended offer's result doesn't change: read once and kept.
 */
export function useOfferResults(ids: string[], enabled: boolean) {
  return useQuery({
    queryKey: proKeys.offerResults(ids),
    queryFn: () => offerResultApi.batch(ids),
    enabled: enabled && ids.length > 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: (q) => q.state.data === undefined,
    retry: false,
  })
}

// ---------- the Monday summary (api.md §5) ----------

/** GET /salon/summaries: the morning and evening summaries, and the Monday one (`weekly`: the owner on Pro; else null). */
export interface Summaries {
  morning: boolean
  evening: boolean
  weekly?: boolean | null
}

export const summariesApi = {
  get: () => api<Summaries>('GET', `${S}/summaries`),
  /** A field left out stays as it is. */
  set: (body: { morning?: boolean; evening?: boolean; weekly?: boolean }) => api<Summaries>('PUT', `${S}/summaries`, { body }),
}

// ---------- priority support (api.md §6) ----------

/** A call-back request: when it was asked, the number we call (their sign-in number), and whether it is call hours. */
export interface Callback {
  askedAt: string
  phone: string
  /** False from 7 PM to 10 AM India time: "We call you … after 10 AM" */
  inCallHours: boolean
}

export const callbackApi = {
  /** The waiting request, or JSON null when none. */
  get: () => api<Callback | null>('GET', '/api/v1/help/callback'),
  /**
   * The owner of a Pro salon. 409 CALLBACK_WAITING (details: the waiting one), 409 PLAN_FEATURE, 403 OWNER_ONLY; made
   * as Need help makes a ticket: 403 PROFILE_INCOMPLETE (no verified email), 429 TOO_MANY_TICKETS.
   */
  ask: () => api<Callback>('POST', '/api/v1/help/callback', { body: {} }),
}

export function useCallbackRequest(enabled: boolean) {
  return useQuery({ queryKey: proKeys.callback, queryFn: callbackApi.get, enabled, staleTime: 60_000, retry: false })
}
