import { withWalkIns } from './withWalkIns'
import { useQueryClient, useQuery } from '@tanstack/react-query'
import { createContext, useContext } from 'react'
import { useSession } from '../store/session'
import { api, refreshSession } from './client'
import { ApiError, isApiError } from './errors'
import { t } from '../i18n'
import type {
  AddressIn,
  AddressRequest,
  Described,
  FileLink,
  FilePurpose,
  GeocodeIn,
  HandoverRequested,
  HandoverView,
  IncomingHandover,
  IncomingInvite,
  InviteResult,
  InviteView,
  Located,
  MyPhotos,
  RegistrationDocType,
  Shop,
  ShopDetailsIn,
  ShopType,
  ShopMember,
  StoredFile,
  VideoUploadLink,
} from './types'

const S = '/api/v1/shops'

export const shopKeys = {
  mine: ['shop'] as const,
  /** The photos one by one, with their states (GET /shops/me/photos). */
  photos: ['shop', 'photos'] as const,
  members: ['shop', 'members'] as const,
  /** My shop's waiting hand-over request (owner). */
  handover: ['shop', 'handover'] as const,
  /** Hand-over requests waiting for my phone. Not under 'shop': it is about the person, shop or not. */
  incoming: ['me', 'handover'] as const,
  /** My shop's waiting invitations (owner). */
  invites: ['shop', 'invites'] as const,
  /** Invitations waiting for my phone. Not under 'shop': it is about the person, shop or not. */
  incomingInvites: ['me', 'invites'] as const,
  photo: (id: string) => ['file', id] as const,
  /** My latest request for a new address (owner), waiting or decided. */
  /** Not under 'shop': a refresh of the shop mustn't swap the request under a form being typed. */
  addressRequest: ['address-request'] as const,
}

/** My shop, or null when this person has none yet (404 NO_SHOP). */
export async function fetchMyShop(): Promise<Shop | null> {
  try {
    return await api<Shop>('GET', `${S}/me`)
  } catch (e) {
    if (isApiError(e, 'NO_SHOP')) return null
    throw e
  }
}

/**
 * The shop gate's data. Checked again whenever the app comes back to the front, so an approval, a suspension or
 * being added as a helper shows without signing in again.
 */
/** @param enabled false: not asked at all (the help page, opened signed out or before the email is verified) */
export function useMyShop(enabled = true) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: shopKeys.mine,
    enabled,
    // Read after the answer came: a save that finished while this read was on its way already put a newer version
    queryFn: async () => newestShop(await fetchMyShop(), qc.getQueryData<Shop | null>(shopKeys.mine)),
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  })
}

/**
 * The shop to keep: a read that started before a save finished answers an older version of the same shop, and must
 * not put it back over the save's answer (the change would seem undone, and the next save would get SHOP_CHANGED).
 * The licence check's answer doesn't change the version, so an equal version is always taken fresh.
 */
export function newestShop(fresh: Shop | null, cached: Shop | null | undefined): Shop | null {
  if (fresh && cached && cached.id === fresh.id && cached.version > fresh.version) return cached
  return fresh
}

/** Set by the shop gate for every screen inside it. */
export const ShopContext = createContext<Shop | null>(null)

/** The shop the gate loaded (screens inside the gate only). */
export function useShop(): Shop {
  const shop = useContext(ShopContext)
  if (!shop) throw new Error('useShop outside the shop gate')
  return shop
}

/** The shop id the access token carries (the "shop" claim), or null. */
export function tokenShop(token: string | null): string | null {
  if (!token) return null
  try {
    const part = token.split('.')[1]
    if (!part) return null
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (part.length % 4)) % 4))
    const claims = JSON.parse(json) as { shop?: string }
    return claims.shop ?? null
  } catch {
    return null
  }
}

/**
 * File uploads use the shop in the sign-in token, which is set when the token is made. Right after registering
 * (or being added to a shop) the token has none yet, so swap it for a fresh one first.
 */
export async function ensureShopInToken(): Promise<void> {
  const token = useSession.getState().accessToken
  if (token && tokenShop(token)) return
  await refreshSession()
}

export const shopApi = {
  create: async (details: ShopDetailsIn, type: ShopType) => {
    const shop = await api<Shop>('POST', S, { body: { ...details, type } })
    // The backend asks for a refresh so the token carries the new shop (uploads need it).
    await refreshSession()
    return shop
  },
  /** Where a typed address is (registration step 1, "Find my salon on the map"). */
  geocode: (address: GeocodeIn) => api<Located>('POST', `${S}/geocode`, { body: address }),
  /** The address at the phone's GPS point (registration step 1 fills the empty address fields from it). */
  reverseGeocode: (latitude: number, longitude: number) =>
    api<Described>('POST', `${S}/reverse-geocode`, { body: { latitude, longitude } }),
  update: (version: number, details: Partial<ShopDetailsIn>) =>
    api<Shop>('PATCH', `${S}/me`, { body: { version, ...details } }),
  /**
   * Set the owner's photo, the front and a salon's inside photos (owner): a field left out stays. insidePhotoFileIds is
   * the whole list in order (1 to 3; a salon that had more keeps them, but adds none: features/shop/insidePhotos). fromCamera: the ids among these taken with the app's
   * own camera (what the app says; nothing depends on it).
   */
  setPhotos: (
    version: number,
    photos: { ownerPhotoFileId?: string; shopPhotoFileId?: string; insidePhotoFileIds?: string[]; fromCamera?: string[] },
  ) => api<Shop>('PUT', `${S}/me/photos`, { body: { version, ...photos } }),
  /** The photos one by one, with what our team said of each (everyone who works there; the owner's photo only for him). */
  photos: () => api<MyPhotos>('GET', `${S}/me/photos`),
  /** Set the salon video (owner): the file from videoApi.complete. A video it replaces is deleted. */
  setVideo: (version: number, fileId: string, fromCamera?: boolean) =>
    api<Shop>('PUT', `${S}/me/video`, { body: { version, fileId, ...(fromCamera === undefined ? {} : { fromCamera }) } }),
  /** Set the trade licence (owner; type TRADE_LICENCE): checked automatically (licenceCheck). */
  setRegistrationDoc: (version: number, type: RegistrationDocType, fileId: string) =>
    api<Shop>('PUT', `${S}/me/registration-document`, { body: { version, type, fileId } }),
  /** Ask the field team for a new address and pin (owner, once the address is verified). 201 with the request. */
  requestAddress: (version: number, address: AddressIn) =>
    api<AddressRequest>('POST', `${S}/me/address-request`, { body: { version, ...address } }),
  /** My latest request, whatever became of it; null if I never asked (204). */
  addressRequest: async (): Promise<AddressRequest | null> =>
    (await api<AddressRequest | undefined>('GET', `${S}/me/address-request`)) ?? null,
  /** Take the waiting request back. 204. */
  cancelAddressRequest: (version: number) => api<void>('DELETE', `${S}/me/address-request?version=${version}`),
  /** Remove it (owner): no "Licensed" badge from now on. */
  removeRegistrationDoc: (version: number) =>
    api<Shop>('DELETE', `${S}/me/registration-document?version=${version}`),
  /** The kind picked by mistake, changed while registering (a draft never approved): PUT /shops/me/type. */
  changeType: (version: number, type: ShopType) => api<Shop>('PUT', `${S}/me/type`, { body: { version, type } }),
  submit: (version: number) => api<Shop>('POST', `${S}/me/submit`, { body: { version } }),
  members: () => api<ShopMember[]>('GET', `${S}/me/members`),
  /** Invite a helper (owner): 202 with the same message for any number; they join when they accept. */
  /** The same phone still waiting: changes that invitation's walk-in choice. A kirana has none: `walkIns` left out. */
  addHelper: (phone: string, walkIns?: boolean) =>
    withWalkIns(walkIns, (extra) => api<InviteResult>('POST', `${S}/me/helpers`, { body: { phone, ...extra } })),
  /** My shop's invitations still waiting, helpers and barbers (owner). */
  invites: () => api<InviteView[]>('GET', `${S}/me/invites`),
  /** Cancel one (owner). 204. */
  cancelInvite: (id: string) => api<void>('DELETE', `${S}/me/invites/${encodeURIComponent(id)}`),
  /** Invitations waiting for my phone (anyone signed in, shop or not). */
  incomingInvites: () => api<IncomingInvite[]>('GET', '/api/v1/me/invites'),
  /** Join the shop: 200 with it (myRole HELPER or BARBER), then the session is refreshed so the token carries it. */
  acceptInvite: async (id: string) => {
    const shop = await api<Shop>('POST', `/api/v1/me/invites/${encodeURIComponent(id)}/accept`)
    const renewed = (await refreshSession()) || (await refreshSession())
    return { shop, renewed }
  },
  /** Say no (204); the owner is told. */
  declineInvite: (id: string) => api<void>('POST', `/api/v1/me/invites/${encodeURIComponent(id)}/decline`),
  removeHelper: (userId: string) => api<ShopMember[]>('DELETE', `${S}/me/helpers/${userId}`),
  leave: () => api<void>('POST', `${S}/me/leave`),

  /** Close my shop for good (owner). 200 with the shop, status CLOSED; then refresh the session (no shop any more). */
  close: (version: number, reason: string | null) =>
    api<Shop>('POST', `${S}/me/close`, { body: { version, ...(reason ? { reason } : {}) } }),
  /** Ask the person with this phone to take my shop over (owner). 202 with the same message for any number. */
  requestHandover: (phone: string, version: number) =>
    api<HandoverRequested>('POST', `${S}/me/handover`, { body: { phone, version } }),
  /** My shop's waiting request, or null (404 NO_HANDOVER). */
  myHandover: async (): Promise<HandoverView | null> => {
    try {
      return await api<HandoverView>('GET', `${S}/me/handover`)
    } catch (e) {
      if (isApiError(e, 'NO_HANDOVER')) return null
      throw e
    }
  },
  /** Cancel it (204, also when none waits). */
  cancelHandover: () => api<void>('DELETE', `${S}/me/handover`),

  /** Requests waiting for my phone (anyone signed in, shop or not). */
  incoming: () => api<IncomingHandover[]>('GET', '/api/v1/me/handover'),
  /** Take the shop over: 200 with the shop (myRole OWNER), then the session is refreshed so the token carries it. */
  /** `renewed` false: the shop is theirs, but this phone's sign-in couldn't be renewed (tried twice); try again later. */
  accept: async (id: string) => {
    const shop = await api<Shop>('POST', `/api/v1/me/handover/${encodeURIComponent(id)}/accept`)
    const renewed = (await refreshSession()) || (await refreshSession())
    return { shop, renewed }
  },
  decline: (id: string) => api<void>('POST', `/api/v1/me/handover/${encodeURIComponent(id)}/decline`),
}

/** My latest address change request (owner of a verified salon). */
export function useAddressRequest(enabled: boolean) {
  return useQuery({ queryKey: shopKeys.addressRequest, queryFn: shopApi.addressRequest, enabled })
}

/** My shop's waiting hand-over request (owner screens). */
export function useMyHandover() {
  return useQuery({ queryKey: shopKeys.handover, queryFn: shopApi.myHandover })
}

/**
 * Hand-over requests waiting for my phone: read on opening the app's first screens and on every return to the app, so a
 * request (or its message) shows without signing in again.
 */
export function useIncomingHandovers() {
  return useQuery({ queryKey: shopKeys.incoming, queryFn: shopApi.incoming, refetchOnWindowFocus: true, staleTime: 30_000 })
}

/** Invitations waiting for my phone: read on the first screens and on every return to the app (as hand-overs). */
export function useIncomingInvites() {
  return useQuery({ queryKey: shopKeys.incomingInvites, queryFn: shopApi.incomingInvites, refetchOnWindowFocus: true, staleTime: 30_000 })
}

/**
 * How many hand-over requests and invitations are waiting (the same cached queries the cards read: no extra request).
 * While one shows, its Accept is the screen's one main-orange button and the screen's own main button steps back.
 * `stepBack`: the screen's own main button is not orange, also while either list is still loading. Otherwise it was
 * orange first and an invitation's Accept turned orange beside it when the list came (two oranges until its 0.15 s
 * fade ended: a flash on the phone, and the e2e orange check's flake). `invitesKnown`: the invitations have answered
 * (a hand-over's Accept waits for that too, for the same reason).
 */
export function useOffersWaiting() {
  const handoverList = useIncomingHandovers()
  const inviteList = useIncomingInvites()
  const handovers = handoverList.data?.length ?? 0
  const invites = inviteList.data?.length ?? 0
  const any = handovers + invites > 0
  const settled = !handoverList.isPending && !inviteList.isPending
  return { handovers, invites, any, stepBack: any || !settled, invitesKnown: !inviteList.isPending }
}

/** My shop's waiting invitations (owner screens). */
export function useShopInvites() {
  return useQuery({ queryKey: shopKeys.invites, queryFn: shopApi.invites })
}

/** The owner's "Get found on Google Maps too" card (shown while the salon isn't on Google Maps). */
export const googleListingApi = {
  get: () => api<{ show: boolean; addUrl: string }>('GET', `${S}/me/google-listing`),
  answer: (answer: 'ADDED' | 'NOT_NOW') =>
    api<{ show: boolean; addUrl: string }>('POST', `${S}/me/google-listing/answer`, { body: { answer } }),
}

export const fileApi = {
  upload: async (file: Blob, name: string, purpose: FilePurpose, signal?: AbortSignal) => {
    await ensureShopInToken()
    const send = () => {
      const form = new FormData()
      form.append('file', file, name)
      return api<StoredFile>('POST', `/api/v1/files?purpose=${purpose}`, { body: form, signal })
    }
    try {
      return await send()
    } catch (e) {
      // 403 SHOP_REQUIRED: the token's shop is out of date (taken over, a renewal that failed): renew once, send again
      if (!isApiError(e, 'SHOP_REQUIRED') || !(await refreshSession())) throw e
      return send()
    }
  },
  link: (id: string) => api<FileLink>('GET', `/api/v1/files/${id}/link`),
}

/**
 * R2 answered the PUT with an error. `linkExpired` (403: the link ran out or was refused) needs a new link; a 5xx is
 * R2's own trouble and the same link may be tried again.
 */
export class VideoSendError extends Error {
  readonly status: number
  readonly linkExpired: boolean
  constructor(status: number) {
    super(status === 403 ? t('misc.uploadLinkExpired') : t('misc.videoDidntGoThrough'))
    this.name = 'VideoSendError'
    this.status = status
    this.linkExpired = status === 403
  }
}

/** No upload progress for this long: the connection is taken as dropped (a phone that lost signal mid-upload). */
export const VIDEO_STALL_MS = 60_000

/**
 * The salon video: too big for the backend, so the phone sends it straight to R2 (see the backend's "The salon
 * video"): start gives a one-time link, send PUTs the file there with progress, complete records it.
 */
export const videoApi = {
  /** durationSeconds null: the phone couldn't read the length (the owner chose "Upload anyway"). */
  start: async (sizeBytes: number, contentType: string, durationSeconds: number | null) => {
    await ensureShopInToken()
    const ask = () =>
      api<VideoUploadLink>('POST', '/api/v1/files/video-uploads', { body: { sizeBytes, contentType, durationSeconds } })
    try {
      return await ask()
    } catch (e) {
      // As for photos: a token whose shop is out of date gets one renewal and one more try
      if (!isApiError(e, 'SHOP_REQUIRED') || !(await refreshSession())) throw e
      return ask()
    }
  },
  /**
   * PUTs the file to the link, calling onProgress with 0..1. Rejects with ApiError NETWORK when the connection drops
   * (also a CORS-less refusal, which the browser reports as status 0) or nothing moved for VIDEO_STALL_MS,
   * VideoSendError when R2 answered with an error, and an AbortError when cancelled.
   */
  send: (link: VideoUploadLink, file: Blob, onProgress: (done: number) => void, signal?: AbortSignal, stallMs = VIDEO_STALL_MS) =>
    new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      let stalled = false
      let timer: ReturnType<typeof setTimeout> | undefined
      const watch = () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
          stalled = true
          xhr.abort()
        }, stallMs)
      }
      const done = (f: () => void) => {
        clearTimeout(timer)
        f()
      }
      xhr.open('PUT', link.uploadUrl)
      xhr.setRequestHeader('Content-Type', link.contentType)
      xhr.upload.onprogress = (e) => {
        watch()
        if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total)
      }
      xhr.onload = () =>
        done(() => {
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress(1)
            resolve()
          } else reject(new VideoSendError(xhr.status))
        })
      xhr.onerror = () => done(() => reject(ApiError.network()))
      xhr.ontimeout = () => done(() => reject(ApiError.network()))
      xhr.onabort = () => done(() => reject(stalled ? ApiError.network() : new DOMException('Cancelled', 'AbortError')))
      if (signal) {
        if (signal.aborted) {
          reject(new DOMException('Cancelled', 'AbortError'))
          return
        }
        signal.addEventListener('abort', () => xhr.abort(), { once: true })
      }
      watch()
      xhr.send(file)
    }),
  complete: (uploadId: string) =>
    api<StoredFile>('POST', `/api/v1/files/video-uploads/${encodeURIComponent(uploadId)}/complete`),
}

/**
 * A link to play the salon video: links last 5 minutes, so a fresh one is read every 4 minutes (the player keeps the
 * one it loaded, see SalonVideo).
 */
export function useVideoLink(id: string | null) {
  return useQuery({
    queryKey: [...shopKeys.photo(id ?? 'none'), 'video'],
    queryFn: () => fileApi.link(id!),
    enabled: Boolean(id),
    refetchInterval: 4 * 60_000,
    staleTime: 4 * 60_000,
    gcTime: 4 * 60_000,
  })
}

/** A short-lived link to show one of the shop's photos. */
export function usePhotoLink(id: string | null) {
  return useQuery({
    queryKey: shopKeys.photo(id ?? 'none'),
    queryFn: () => fileApi.link(id!),
    enabled: Boolean(id),
    // Links last 5 minutes; get a new one before then.
    staleTime: 4 * 60_000,
    gcTime: 4 * 60_000,
  })
}

/**
 * The salon's photos one by one with their states. Their links last at least 15 minutes, so the list is read again
 * after 10 (and on coming back to the app); no polling: a notification says when our team has looked.
 */
export function useMyPhotos(enabled = true) {
  return useQuery({
    queryKey: shopKeys.photos,
    queryFn: () => shopApi.photos(),
    enabled,
    staleTime: 10 * 60_000,
    refetchInterval: 10 * 60_000,
  })
}
