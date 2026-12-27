import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { isApiError, retryBusy, retryDelay } from './errors'
import type { SalonCategory } from './types'
import type { PriceGroupName } from './priceGroup'

/** "Good to know": what an owner ticks. "Women staff" is not one of them: it is who (`womenStaff`). */
export type Tick = 'WOMEN_ONLY' | 'WOMEN_ROOM' | 'AC' | 'PARKING' | 'CHILDREN' | 'NO_STEPS'

/** The salon's page as its owner edits it (GET /salon/page; every save answers with the whole page). */
export interface PageView {
  /** Sent back with every save: 409 PAGE_CHANGED when somebody saved in between, or our team decided */
  version: number
  /** ready1 to ready5; null: none, or the owner's own words */
  readyLine: string | null
  /** What customers read now */
  ownWords: string | null
  /** Words that wait for their check, or were refused: customers go on seeing what is above */
  newWords: { words: string; state: 'CHECKING' | 'REFUSED'; reason: string | null; waitsForApproval: boolean } | null
  knownFor: string[]
  goodToKnow: Tick[]
  /** The ticks that fit this kind of salon */
  canTick: Tick[]
  womenStaff: {
    /** HIDDEN: our team looks at a complaint, nothing can be changed until then. STOPPED: we took it off */
    state: 'ON' | 'OFF' | 'HIDDEN' | 'STOPPED'
    staffIds: string[]
    /** Off because this person was switched off last */
    offBecause: string | null
    reply: string | null
    repliedAt: string | null
  }
  landmark: string | null
}

export type WorkPhotoState = 'CHECKING' | 'ON' | 'REFUSED' | 'HIDDEN'
export interface WorkPhoto {
  id: string
  /** null: locked away */
  url: string | null
  /** 640 px wide; null: use url */
  smallUrl: string | null
  serviceId: string
  state: WorkPhotoState
  /** Of REFUSED */
  reason: string | null
  /** Of HIDDEN: what we were told, never by whom */
  hiddenFor: 'PERSON' | 'UNDER_18' | 'NOT_RIGHT' | null
  canReply: boolean
  reply: string | null
  repliedAt: string | null
}
/** In the order customers see them. */
export interface WorkPhotos {
  max: number
  photos: WorkPhoto[]
}

/** What the customer app gets of this salon (GET /salon/page/as-customer), as far as we draw it. */
export interface SalonAsCustomer {
  salon: {
    name: string
    addressLine: string
    area: string
    city: string
    pincode: string
    photoUrl: string | null
    insidePhotoUrls: string[]
    /** Their copies 640 px wide; none (yet): the big one is shown */
    photoSmallUrl?: string | null
    insidePhotoSmallUrls?: (string | null)[] | null
    category: SalonCategory | null
    brand: { name: string; branchName: string; branches: number } | null
    rating: { count: number; average: number | null; tags: { tag: string; label: string; count: number }[] } | null
    hours: { weekday: number; open: string; close: string }[]
    priceGroup: PriceGroupName | null
    publicPhone: string | null
    landmark: string | null
    says: { readyLine: string | null; ownWords: string | null } | null
    knownFor: { serviceId: string; name: string; icon: string | null }[]
    /** Here "women staff" is one of them */
    goodToKnow: (Tick | 'WOMEN_STAFF')[]
    people: { id: string; name: string; photoUrl: string | null; bestAt: { serviceId: string; name: string }[]; woman: boolean }[]
    workPhotos: { id: string; url: string; smallUrl: string | null; serviceName: string | null }[]
  }
  services: { id: string; name: string; durationMinutes: number; pricePaise: number; priceIsFrom: boolean; icon: string | null }[]
}

export interface ShownAsWoman {
  shown: boolean
  salonName: string
}

export const pageKey = ['salon', 'page'] as const
export const workKey = ['salon', 'work-photos'] as const
export const asCustomerKey = ['salon', 'page-as-customer'] as const

const P = '/api/v1/salon/page'

/** null: a backend from before the salon's page (no such call): the screens then say nothing of it. */
async function orNone<T>(call: Promise<T>): Promise<T | null> {
  try {
    return await call
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null
    throw e
  }
}

export const pageApi = {
  get: () => orNone(api<PageView>('GET', P)),
  /** One of the two, or neither: nothing any more. */
  says: (version: number, says: { readyLine: string } | { ownWords: string } | Record<string, never>) => api<PageView>('PUT', `${P}/says`, { body: { version, ...says } }),
  knownFor: (version: number, serviceIds: string[]) => api<PageView>('PUT', `${P}/known-for`, { body: { version, serviceIds } }),
  /** `womenStaff` null: stays as it is. `saidYes` is needed when somebody new is among them. */
  goodToKnow: (version: number, goodToKnow: Tick[], womenStaff: { staffIds: string[]; saidYes: boolean } | null) =>
    api<PageView>('PUT', `${P}/good-to-know`, { body: { version, goodToKnow, womenStaff } }),
  landmark: (version: number, landmark: string | null) => api<PageView>('PUT', `${P}/landmark`, { body: { version, landmark } }),
  replyAboutWomen: (words: string) => api<PageView>('POST', `${P}/women-staff/reply`, { body: { words } }),
  /** For anybody who works in a salon, about themselves: customers see "Woman" under their name. */
  shownAsWoman: () => api<ShownAsWoman>('GET', `${P}/shown-as-woman`),
  /** Safe to repeat. */
  notAsWoman: () => api<ShownAsWoman>('DELETE', `${P}/shown-as-woman`),
  asCustomer: () => api<SalonAsCustomer>('GET', `${P}/as-customer`),
}

export const workApi = {
  get: () => orNone(api<WorkPhotos>('GET', `${P}/photos`)),
  /** With the one tick for all of them: the salon's own work, everyone in them 18 or older, and they agreed. Sent again: once. */
  add: (photos: { fileId: string; serviceId: string }[]) => api<WorkPhotos>('POST', `${P}/photos`, { body: { photos, agreed: true } }),
  service: (id: string, serviceId: string) => api<WorkPhotos>('PUT', `${P}/photos/${id}/service`, { body: { serviceId } }),
  first: (id: string) => api<WorkPhotos>('POST', `${P}/photos/${id}/first`),
  remove: (id: string) => api<WorkPhotos>('DELETE', `${P}/photos/${id}`),
  reply: (id: string, words: string) => api<WorkPhotos>('POST', `${P}/photos/${id}/reply`, { body: { words } }),
}

/**
 * The owner's only (403 OWNER_ONLY).
 * @param watch the page's own screens: while words are being checked, read again every 15 seconds. Never where the page is only one
 * thing among others (Today is open all day, and words can wait a day for a person)
 */
export function useSalonPage(enabled = true, watch = false) {
  return useQuery({
    queryKey: pageKey,
    queryFn: pageApi.get,
    enabled,
    retry: retryBusy,
    retryDelay,
    staleTime: 60_000,
    refetchInterval: (q) => (watch && q.state.data?.newWords?.state === 'CHECKING' && !q.state.data.newWords.waitsForApproval ? 15_000 : false),
  })
}
/** @param checked false: before the salon's first approval nobody checks them, so they aren't asked for again and again */
export function useWorkPhotos(enabled = true, checked = true) {
  return useQuery({
    queryKey: workKey,
    queryFn: workApi.get,
    enabled,
    retry: retryBusy,
    retryDelay,
    staleTime: 60_000,
    refetchInterval: (q) => (checked && q.state.data?.photos.some((p) => p.state === 'CHECKING') ? 15_000 : false),
  })
}

/** Whether anything at all is on the page (the setup list's step is done then). */
export function pageStarted(p: PageView): boolean {
  return Boolean(p.readyLine || p.ownWords || p.newWords || p.knownFor.length || p.goodToKnow.length || p.womenStaff.staffIds.length || p.landmark)
}
