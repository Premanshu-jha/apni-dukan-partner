import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { isApiError, retryBusy, retryDelay } from './errors'

export type CardKind = 'NEXT_VISIT' | 'BIRTHDAY'
export type CardState = 'NONE' | 'ON' | 'OFF' | 'NOT_LIVE' | 'OFF_THE_APP' | 'PLAN' | 'REMINDERS_OFF' | 'TAKEN_OFF' | 'CHECKING' | 'REFUSED'
  /** Our team is checking it after a report: the message goes with words only */
  | 'HIDDEN'
  /** Of the ad that is gone; never sent for these two: bookings paused, or nobody could be booked */
  | 'PAUSED' | 'NOT_BOOKABLE'
export interface SavedCard {
  /** An earlier "Show my number": no card shows a number any more, but it still counts until she says which number customers can call */
  showPhone?: boolean
  /** The design's number (src/cards DESIGN) */
  design: number
  line: string | null
  words: string | null
  photoFileId: string | null
  photoUrl: string | null
  photoGone: boolean
  madeWithAi: boolean
}
/** People, rounded down by the backend; below 5 there is no number. Never added or subtracted here. */
export interface Rounded {
  count: number | null
  fewerThan5: boolean
}
export interface CardCounts {
  shownTo: Rounded
  opened: Rounded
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
  /** He had an ad ("To new people nearby") or a link on a card: both are gone, and that is said once */
  hadAdOrLink: boolean
}
export interface CardToSave {
  design: number
  line: string | null
  words: string | null
  photoFileId: string | null
  madeWithAi: boolean
  on: boolean
}

/** As the server sends them: also an older one's ad to new people, and links on cards (both gone since the round of 26 Dec 2026). */
type SentCards = Omit<SalonCards, 'cards' | 'hadAdOrLink'> & { cards: (Omit<OwnerCard, 'kind'> & { kind: string })[] }

/** The cards this app knows: the ad is left out, whoever still has one. */
export function known(sent: SentCards): SalonCards {
  const ours = sent.cards.filter((c): c is OwnerCard => c.kind === 'NEXT_VISIT' || c.kind === 'BIRTHDAY')
  const hadAdOrLink = sent.cards.some((c) => Boolean(c.card) && (c.kind === 'NEW_PEOPLE' || Boolean((c.card as { link?: unknown }).link)))
  return { ...sent, cards: ours, hadAdOrLink }
}

export const cardsKey = ['salon', 'cards'] as const

export const cardsApi = {
  /** Owner only. null: a backend from before the cards (no such call), where the app stays as it was. */
  get: async (): Promise<SalonCards | null> => {
    try {
      return known(await api<SentCards>('GET', '/api/v1/salon/cards'))
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null
      throw e
    }
  },
  put: (kind: CardKind, card: CardToSave) => api<SentCards>('PUT', `/api/v1/salon/cards/${kind}`, { body: card }).then(known),
  setOn: (kind: CardKind, on: boolean) => api<SentCards>('PUT', `/api/v1/salon/cards/${kind}/on`, { body: { on } }).then(known),
  /** An earlier "Show my number", off: on any plan, also for a card already sent. It can't be turned on here (features/number). */
  hidePhone: (kind: CardKind) => api<SentCards>('PUT', `/api/v1/salon/cards/${kind}/phone`, { body: { showPhone: false } }).then(known),
  /** "Don't use this photo", or a refusal put away. */
  dropNext: (kind: CardKind) => api<SentCards>('DELETE', `/api/v1/salon/cards/${kind}/next`).then(known),
  /** "Is this a mistake? Tell us": our team looks. */
  askNext: (kind: CardKind) => api<SentCards>('POST', `/api/v1/salon/cards/${kind}/next/ask`).then(known),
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
