import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { api } from './client'
import { isApiError, retryBusy, retryDelay } from './errors'

/**
 * A salon's price group (the backend's "Price groups instead of levels"): worked out from its own list prices, never chosen.
 * The owner's only (403 OWNER_ONLY), from the first service on, live or not.
 */
export type PriceGroupName = 'POCKET' | 'MID' | 'HIGHER'

/** A service that counts, with the range it is compared with. `group`: what this price alone would give. */
export interface CountedService {
  serviceId: string
  serviceName: string
  pricePaise: number
  priceIsFrom: boolean
  group: PriceGroupName
  ranges: { midFromPaise: number; higherFromPaise: number }
}

/** "We think Haircut ₹2,000 is typed wrong. Change it to ₹200?": asked by our team, answered by the owner only. */
export interface PriceSuggestion {
  id: string
  serviceId: string
  serviceName: string
  pricePaise: number
  suggestedPaise: number
}

export interface PriceGroupView {
  /** null: none; before the salon is live, what it will get */
  now: PriceGroupName | null
  live: boolean
  counted: CountedService[]
  /** Where it is going if the prices stay, and the India day (yyyy-MM-dd) it moves; `group` null: to none */
  next: { group: PriceGroupName | null; on: string } | null
  /** Common services that count for its kind and it doesn't have, as our service list names them */
  missing: string[]
  /** Would count with one fixed price: a "from" price doesn't (missing from an older backend) */
  fromPrices?: { serviceId: string; serviceName: string; pricePaise: number }[]
  /** No common service, but something for weddings: found by searching Bridal */
  bridalOnly: boolean
  /** Until then the group follows a changed price at once; null: that is over, or the salon isn't live */
  correctsUntil: string | null
  /** The owner chose a level once and hasn't closed the "Levels are gone" card */
  levelsGone: boolean
  suggestions: PriceSuggestion[]
  /** What the owner told us; `answer` null while it waits */
  note: { words: string; at: string; answer: 'RIGHT' | 'CORRECTED' | null; reason: string | null } | null
}

export const priceGroupKey = ['salon', 'price-group'] as const

export const priceGroupApi = {
  /** null: a backend from before the price groups (no such call): the screens then say nothing of them. */
  get: async (): Promise<PriceGroupView | null> => {
    try {
      return await api<PriceGroupView>('GET', '/api/v1/salon/price-group')
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null
      throw e
    }
  },
  /** "Is this wrong? Tell us": 2 to 500 letters; told again before we answered, the new words count. */
  tellUs: (words: string) => api<PriceGroupView>('PUT', '/api/v1/salon/price-group/note', { body: { words } }),
  levelsGoneSeen: () => api<void>('POST', '/api/v1/salon/price-group/levels-gone-seen'),
  /** 409 SUGGESTION_OVER: answered already, or the price changed meanwhile. */
  answer: (id: string, yes: boolean) => api<PriceGroupView>('POST', `/api/v1/salon/price-suggestions/${id}/answer`, { body: { yes } }),
}

export function usePriceGroup(enabled: boolean) {
  return useQuery({ queryKey: priceGroupKey, queryFn: priceGroupApi.get, enabled, retry: retryBusy, retryDelay, staleTime: 60_000 })
}

/** What a saved change did to the group, said once above the list. */
export type GroupChange = { kind: 'movedNow' | 'stays'; group: PriceGroupName }

/** What changed from one answer to the next; null: nothing to say (a coming move is said as long as it is coming). */
export function groupChange(before: PriceGroupView | null | undefined, after: PriceGroupView | null): GroupChange | null {
  if (!before || !after?.now) return null
  if (after.now !== before.now) return { kind: 'movedNow', group: after.now }
  return before.next && !after.next ? { kind: 'stays', group: after.now } : null
}

/**
 * Reads the group again after the services changed, and says what that did. No answer (offline): the group on screen
 * stays and is read again with the next change or visit; nothing is said that isn't known.
 */
export function useGroupAfterSave(enabled: boolean) {
  const qc = useQueryClient()
  const [change, setChange] = useState<GroupChange | null>(null)
  const saved = useCallback(async () => {
    if (!enabled) return
    const before = qc.getQueryData<PriceGroupView | null>(priceGroupKey)
    setChange(null)
    try {
      const after = await qc.fetchQuery({ queryKey: priceGroupKey, queryFn: priceGroupApi.get, staleTime: 0, retry: retryBusy, retryDelay })
      setChange(groupChange(before, after))
    } catch {
      void qc.invalidateQueries({ queryKey: priceGroupKey, refetchType: 'none' })
    }
  }, [enabled, qc])
  return { change, saved }
}
