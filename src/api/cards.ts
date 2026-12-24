import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { isApiError, retryBusy, retryDelay } from './errors'

export type CardKind = 'NEXT_VISIT' | 'BIRTHDAY' | 'NEW_PEOPLE'
export type CardState = 'NONE' | 'ON' | 'OFF' | 'NOT_LIVE' | 'OFF_THE_APP' | 'PLAN' | 'REMINDERS_OFF' | 'TAKEN_OFF' | 'CHECKING' | 'REFUSED'
  /** Our team is checking it after a report: the message goes with words only */
  | 'HIDDEN'
  /** The ad to new people: bookings paused, or nobody could be booked */
  | 'PAUSED' | 'NOT_BOOKABLE'
export type LinkSite = 'YOUTUBE' | 'INSTAGRAM' | 'FACEBOOK' | 'THREADS' | 'X' | 'SNAPCHAT' | 'SHARECHAT' | 'MOJ' | 'PINTEREST' | 'LINKEDIN'
export interface CardLink {
  site: LinkSite
  page: 'VIDEO' | 'POST' | 'PAGE'
  url: string
}
export interface SavedCard {
  /** The design's number (src/cards DESIGN) */
  design: number
  line: string | null
  words: string | null
  photoFileId: string | null
  photoUrl: string | null
  photoGone: boolean
  madeWithAi: boolean
  showPhone: boolean
  link: CardLink | null
  /** Of "Our prices": whose prices show now, ids in SalonCards.prices */
  services?: string[]
}
/** A service at today's price, for "Our prices" and "Which three services?". */
export interface CardService {
  id: string
  name: string
  icon: string
  durationMinutes: number
  pricePaise: number
  priceIsFrom: boolean
}
/** People, rounded down by the backend; below 5 there is no number. Never added or subtracted here. */
export interface Rounded {
  count: number | null
  fewerThan5: boolean
}
export interface CardCounts {
  shownTo: Rounded
  opened: Rounded
  openedLink: Rounded | null
  tappedCall: Rounded | null
  booked: Rounded | null
}
/** Whether a new picture or new words can be sent now (absent: an older backend, which takes no own picture). */
export type OwnAllowed = 'YES' | 'OFF' | 'STOPPED' | 'DAY_LIMIT' | 'MONTH_LIMIT'
export type CardPart = 'PICTURE' | 'WORDS'
/** A new picture or new words waiting beside the card he has: being checked, or refused. */
export interface NextCard {
  state: 'CHECKING' | 'REFUSED'
  withOurTeam: boolean
  /** The salon was never approved: nobody looks till it is live */
  afterApproval?: boolean
  /** false: he stopped the card meanwhile */
  goesOn: boolean
  /** `CARD`: our team took a card with the same off while this one was checked; `reason` is then as `takenOff.reason` */
  refused: { part: CardPart | 'CARD'; reason: string } | null
  canAsk: boolean
  since: string
  card: SavedCard
}
export interface OwnerCard {
  next?: NextCard | null
  kind: CardKind
  state: CardState
  onSince: string | null
  takenOff: { at: string; reason: 'PICTURE' | 'WORDS' | 'LINK' | 'RULES' } | null
  card: SavedCard | null
  last30Days: CardCounts | null
  /** The ad to new people (each card says it for itself): whether it can be chosen on this plan */
  canChoose?: boolean
  /** Few people may see it at first: said with it */
  fewPeople?: boolean
  /** Enough people saw it and few booked: "Try another design" (worked out by the server) */
  tryAnother?: boolean
}
export interface SalonCards {
  own?: OwnAllowed
  sends: boolean
  canChoose: boolean
  cards: OwnerCard[]
  photos: { fileId: string; url: string; front: boolean }[]
  salonKind: 'MEN' | 'PARLOUR' | 'PREMIUM' | 'UNISEX' | 'SPA'
  services: string[]
  bridal: boolean
  /** All his services at today's prices, in his order; missing from an older server */
  prices?: CardService[]
}
export interface CardToSave {
  design: number
  line: string | null
  words: string | null
  photoFileId: string | null
  madeWithAi: boolean
  showPhone: boolean
  link: string | null
  on: boolean
  /** "Our prices" only: 1 to 3 of his services */
  services?: string[]
}

export const cardsKey = ['salon', 'cards'] as const

export const cardsApi = {
  /** Owner only. null: a backend from before the cards (no such call), where the app stays as it was. */
  get: async (): Promise<SalonCards | null> => {
    try {
      return await api<SalonCards>('GET', '/api/v1/salon/cards')
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null
      throw e
    }
  },
  put: (kind: CardKind, card: CardToSave) => api<SalonCards>('PUT', `/api/v1/salon/cards/${kind}`, { body: card }),
  setOn: (kind: CardKind, on: boolean) => api<SalonCards>('PUT', `/api/v1/salon/cards/${kind}/on`, { body: { on } }),
  /** Changes only whether his number shows. */
  setPhone: (kind: CardKind, showPhone: boolean) => api<SalonCards>('PUT', `/api/v1/salon/cards/${kind}/phone`, { body: { showPhone } }),
  /** What a pasted link is; saves nothing. 400 CARD_LINK with details.reason. */
  /** "Don't use this photo", or a refusal put away. */
  dropNext: (kind: CardKind) => api<SalonCards>('DELETE', `/api/v1/salon/cards/${kind}/next`),
  /** "Is this a mistake? Tell us": our team looks. */
  askNext: (kind: CardKind) => api<SalonCards>('POST', `/api/v1/salon/cards/${kind}/next/ask`),
  link: (link: string) => api<CardLink>('POST', '/api/v1/salon/cards/link', { body: { link } }),
}

export function useSalonCards(enabled = true) {
  return useQuery({
    queryKey: cardsKey,
    queryFn: cardsApi.get,
    enabled,
    retry: retryBusy,
    retryDelay,
    staleTime: 30_000,
    // While something is being checked and the screen is open: read again every 15 seconds, no faster
    refetchInterval: (q) => (q.state.data?.cards.some((c) => c.next?.state === 'CHECKING') ? 15_000 : false),
  })
}
