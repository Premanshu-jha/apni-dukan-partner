import type { PricedWalkInPrice } from '../api/pro'
import type { ServiceItem } from '../api/types'

/** A service as the walk-in screen shows it: what it costs now, and its own price when an offer applies now. */
export interface PricedService {
  pricePaise: number
  /** Its own price, crossed out beside a loyalty reward; null otherwise (never for an offer). */
  listPricePaise: number | null
  /** Set when the salon's offer set this price. */
  offer?: true
  /** When that offer's hours end today ("14:00"); null when none applies or it runs all day. */
  offerUntil: string | null
}

/**
 * The price now: from GET /salon/walk-ins/prices (the backend applies the salon's offer as it will when adding the
 * walk-in); while those aren't read (or couldn't be), the service's own price.
 */
export function priceNow(s: ServiceItem, prices: PricedWalkInPrice[] | undefined): PricedService {
  const p = prices?.find((x) => x.serviceId === s.id)
  if (!p) return { pricePaise: s.pricePaise, listPricePaise: null, offerUntil: null }
  // An offer's price is shown alone: the customer may be looking at the screen
  if (p.pricedAs === 'OFFER') return { pricePaise: p.pricePaise, listPricePaise: null, offer: true, offerUntil: p.offerUntil ?? null }
  return { pricePaise: p.pricePaise, listPricePaise: p.listPricePaise, offerUntil: p.listPricePaise != null ? (p.offerUntil ?? null) : null }
}

/** The total of the services picked, as the screen shows it at the bottom while they are ticked and unticked. */
export interface WalkInTotal {
  count: number
  minutes: number
  /** What the customer pays now. */
  pricePaise: number
  /** The total before a loyalty reward, when one lowers it now; null otherwise. */
  listPricePaise: number | null
  /** The salon's offer set one of these prices. */
  offer?: true
  /** One of them can cost more at the salon ("from ₹…"). */
  priceIsFrom: boolean
  /** The earliest time today an offer on one of them ends ("14:00"); null when none ends today. */
  offerUntil: string | null
}

export function walkInTotal(chosen: ServiceItem[], prices: PricedWalkInPrice[] | undefined): WalkInTotal {
  let pricePaise = 0
  let listPaise = 0
  let offerUntil: string | null = null
  let offer = false
  for (const s of chosen) {
    const p = priceNow(s, prices)
    pricePaise += p.pricePaise
    listPaise += p.listPricePaise ?? p.pricePaise
    if (p.offer) offer = true
    if (p.offerUntil && (offerUntil == null || p.offerUntil < offerUntil)) offerUntil = p.offerUntil
  }
  return {
    count: chosen.length,
    minutes: chosen.reduce((t, s) => t + s.durationMinutes, 0),
    pricePaise,
    listPricePaise: listPaise > pricePaise ? listPaise : null,
    priceIsFrom: chosen.some((s) => s.priceIsFrom),
    offerUntil,
    ...(offer ? { offer: true as const } : {}),
  }
}
