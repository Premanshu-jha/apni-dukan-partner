import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { isApiError, retryBusy, retryDelay } from './errors'

export type CardKind = 'NEXT_VISIT' | 'BIRTHDAY'
export type CardState = 'NONE' | 'ON' | 'OFF' | 'NOT_LIVE' | 'OFF_THE_APP' | 'PLAN' | 'REMINDERS_OFF' | 'TAKEN_OFF' | 'CHECKING' | 'REFUSED'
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
