import { useQuery, type QueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { OfferPrice } from './types'

/** A salon offer as the backend sends it (SalonOfferResponses.OfferView). Dates are India yyyy-MM-dd. */
export type OfferView = {
  id: string
  percentOff: number
  allServices: boolean
  /** The services it covers; empty when allServices */
  serviceIds: string[]
  startsOn: string
  endsOn: string
  /** Each day from ("HH:mm"); null: all day */
  from: string | null
  until: string | null
  /** The "% off" customers may be told; null when they see each price instead. Missing from an older backend. */
  percentShown?: number | null
  /** Some service is really cheaper than before */
  lower?: boolean
  /** The services it makes cheaper now, in the salon's order; [] once ended */
  prices?: OfferPrice[]
}

export type OfferState = 'RUNNING' | 'UPCOMING' | 'ENDED'

/** How many get, or got, the message: never a number below 5 (0 included). */
export type MessageCount = { count: number | null; fewerThan5: boolean }

/** When the message goes, as the preview says it. Missing from an older backend. */
export type PreviewMessage = {
  goes: boolean
  now: boolean
  at: string | null
  customers: MessageCount | null
  /** Another offer's message goes first; the same customers get that one */
  afterAnother?: boolean
  /** NOTHING_LOWER, OVER_BEFORE, NO_CUSTOMERS; any other value says nothing */
  why: string | null
}

/** A published offer's message. Missing from an older backend. */
export type OfferMessage = {
  state: 'WAITING' | 'SENT' | 'NONE'
  at: string | null
  customers: MessageCount | null
  afterAnother?: boolean
}

/** An offer in the owner's list (SalonOfferResponses.OwnerOffer). */
export type OwnerOffer = {
  offer: OfferView
  state: OfferState
  createdAt: string
  /** Set when the owner ended it early */
  endedAt: string | null
  /** How many customers the message went to */
  notified: number
  message?: OfferMessage
  /** Bookings made with it (not cancelled) */
  bookings: number
}

/** What the owner sends to preview or publish (SalonOfferRequests.NewOffer). Empty serviceIds: all services. */
export type NewOffer = {
  percentOff: number
  serviceIds: string[]
  startsOn: string
  endsOn: string
  from?: string
  until?: string
}

export type PricedService = {
  serviceId: string
  name: string
  pricePaise: number
  offerPricePaise: number
  priceIsFrom: boolean
  offerPrice?: OfferPrice
  /** The last day the lowest price was in force */
  lowestOn?: string | null
  /** false: nobody does it, so customers don't see it */
  bookable?: boolean
}

/** What publishing would do (SalonOfferResponses.OfferPreview). */
export type OfferPreview = {
  services: PricedService[]
  customers: number
  percentShown?: number | null
  lowerServices?: number
  message?: PreviewMessage
}

const O = '/api/v1/salon/offers'

/** An offer running or to come, as anyone in the salon sees it (SalonOfferResponses.TeamOffer): no numbers. */
export type TeamOffer = { offer: OfferView; state: Exclude<OfferState, 'ENDED'> }

export const offersApi = {
  list: () => api<OwnerOffer[]>('GET', O),
  /** Running and upcoming offers, for anyone in the salon (a barber too). */
  current: () => api<TeamOffer[]>('GET', `${O}/current`),
  preview: (o: NewOffer) => api<OfferPreview>('POST', `${O}/preview`, { body: o }),
  publish: (o: NewOffer) => api<OwnerOffer>('POST', O, { body: o }),
  end: (id: string) => api<OwnerOffer>('POST', `${O}/${id}/end`),
}

export const offerKeys = { list: ['salon', 'offers'] as const, current: ['salon', 'offers', 'current'] as const }

export const useOffers = () => useQuery({ queryKey: offerKeys.list, queryFn: offersApi.list })
export const useCurrentOffers = () => useQuery({ queryKey: offerKeys.current, queryFn: offersApi.current })

/** After publishing or ending: the list is read again (the new state, the bookings). */
export function refreshOffers(qc: QueryClient) {
  // The walk-in prices follow the offers (a new or ended one changes them)
  void qc.invalidateQueries({ queryKey: ['salon', 'walk-in-prices'] })
  return qc.invalidateQueries({ queryKey: offerKeys.list })
}
