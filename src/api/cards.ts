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
export interface OwnerCard {
  kind: CardKind
  state: CardState
  onSince: string | null
  takenOff: { at: string; reason: 'PICTURE' | 'WORDS' | 'LINK' | 'RULES' } | null
  card: SavedCard | null
  last30Days: CardCounts | null
}
export interface SalonCards {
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
  link: (link: string) => api<CardLink>('POST', '/api/v1/salon/cards/link', { body: { link } }),
}

export function useSalonCards(enabled = true) {
  return useQuery({ queryKey: cardsKey, queryFn: cardsApi.get, enabled, retry: retryBusy, retryDelay, staleTime: 30_000 })
}
