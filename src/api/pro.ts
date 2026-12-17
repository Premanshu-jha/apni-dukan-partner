import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api } from './client'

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
  /** Counted visits since the last reward (done visits; the one being added isn't counted yet) */
  count: number | null
  every: number | null
  percent: number | null
  /** Earned: this visit gets it. Within 30 days of leaving Pro it still shows (available false) */
  reward: { percent: number } | null
}

/** The limits the backend checks (400 VALIDATION_FAILED details.every / details.percent). */
export const LOYALTY_EVERY = { min: 4, max: 10 } as const
export const LOYALTY_PERCENT = { min: 10, max: 100 } as const

export const proKeys = {
  loyalty: ['salon', 'loyalty'] as const,
  loyaltyNumber: (phone: string) => ['salon', 'loyalty', 'number', phone] as const,
  offerResult: (id: string) => ['salon', 'offers', 'result', id] as const,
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
    retry: false,
  })
}

// ---------- "Did my offer work?" (api.md §5) ----------

/** Visits in the offer's hours, and the usual for the same days and hours just before it (null: too new to say). */
export interface OfferResult {
  visits: number
  usual: number | null
}

export const offerResultApi = {
  /** Owner and helpers, Pro, ended offers only (else 409 WRONG_STATUS). */
  get: (offerId: string) => api<OfferResult>('GET', `${S}/offers/${encodeURIComponent(offerId)}/result`),
}

/**
 * An ended offer's result. It never changes once the offer has ended, so it is read once and kept (no refetch on
 * focus); `enabled` only when the card is on screen and the plan has it, so a list of 100 offers doesn't ask 100 times.
 */
export function useOfferResult(offerId: string, enabled: boolean) {
  return useQuery({
    queryKey: proKeys.offerResult(offerId),
    queryFn: () => offerResultApi.get(offerId),
    enabled,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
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
  /** The waiting request, or null. */
  get: () => api<Callback | null>('GET', '/api/v1/help/callback'),
  /** The owner of a Pro salon. 409 CALLBACK_WAITING (details: the waiting one), 409 PLAN_FEATURE. */
  ask: () => api<Callback>('POST', '/api/v1/help/callback', { body: {} }),
}

export function useCallbackRequest(enabled: boolean) {
  return useQuery({ queryKey: proKeys.callback, queryFn: callbackApi.get, enabled, staleTime: 60_000, retry: false })
}
