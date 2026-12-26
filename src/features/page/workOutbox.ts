import type { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { isApiError } from '../../api/errors'
import { workApi, workKey } from '../../api/salonPage'
import { fetchMyShop, fileApi, shopKeys } from '../../api/shop'
import type { Shop } from '../../api/types'
import { t } from '../../i18n'
import { useSession } from '../../store/session'
import { photoShelf } from '../shop/photoStore'
import { explainCheck, photoRefused } from './words'

/**
 * "Our work" on its way up. Sent with one tick for all of them, the photos go one after another, so a weak signal loses at most
 * the one under way; leaving the screen doesn't stop them. With no network they stay on the phone (photoStore.ts), are shown as
 * saved there, and go up by themselves when the network is back, also after the app was closed. Only what was ticked gets here.
 */
export interface WorkJob {
  key: string
  serviceId: string
  blob: Blob
  url: string
  state: 'sending' | 'waiting' | 'failed'
  error: string | null
  /** It can't be used, whatever is tried again: only taking it out is left */
  final: boolean
  fileId: string | null
  upAt: number | null
  shopId: string | null
}
interface Kept {
  key: string
  userId: string
  shopId: string | null
  serviceId: string
  blob: Blob
  fileId: string | null
  upAt: number | null
}

/** A file uploaded but not on the page is sent again after this long (the backend deletes it after a day). */
const UPLOAD_GOOD_FOR_MS = 20 * 60 * 60 * 1000
const shelf = photoShelf<Kept>('clozest-partner-work')

let jobs: WorkJob[] = []
/** How many went together, for "Sending 2 of 3": 0 while nothing is on its way */
let batch = 0
const listeners = new Set<() => void>()
let line: Promise<unknown> = Promise.resolve()
let client: QueryClient | null = null
let retryTimer: number | null = null
const me = () => useSession.getState().user?.id ?? null

function changed(next: WorkJob[]) {
  jobs = next
  if (!jobs.some((j) => j.state !== 'failed')) batch = 0
  for (const l of listeners) l()
}
function patch(key: string, p: Partial<WorkJob>) {
  changed(jobs.map((j) => (j.key === key ? { ...j, ...p } : j)))
  if ('fileId' in p || 'shopId' in p) keep(jobs.find((j) => j.key === key))
}
function keep(j: WorkJob | undefined) {
  const userId = me()
  if (j && userId && j.shopId) void shelf.keep({ key: j.key, userId, shopId: j.shopId, serviceId: j.serviceId, blob: j.blob, fileId: j.fileId, upAt: j.upAt })
}
function forget(key: string) {
  const j = jobs.find((x) => x.key === key)
  if (j) URL.revokeObjectURL(j.url)
  changed(jobs.filter((x) => x.key !== key))
  void shelf.drop(key)
}

/** No network, or a server too busy to answer: the photo is fine, it goes later. */
const later = (e: unknown) => isApiError(e, 'NETWORK') || (isApiError(e) && (e.status === 0 || e.status === 502 || e.status === 503 || e.status === 504))

async function send(job: WorkJob) {
  const qc = client!
  patch(job.key, { state: 'sending', error: null })
  try {
    let fileId = job.fileId && job.upAt !== null && Date.now() - job.upAt < UPLOAD_GOOD_FOR_MS ? job.fileId : null
    for (let tries = 0; ; tries++) {
      if (!fileId) {
        fileId = (await fileApi.upload(job.blob, 'work.jpg', 'WORK_PHOTO')).id
        patch(job.key, { fileId, upAt: Date.now() })
      }
      try {
        qc.setQueryData(workKey, await workApi.add([{ fileId, serviceId: job.serviceId }]))
        break
      } catch (e) {
        // The uploaded file is gone already: sent up once more
        if (!isApiError(e, 'CARD_PICTURE_GONE') || tries > 0) throw e
        fileId = null
      }
    }
    forget(job.key)
  } catch (e) {
    if (!jobs.some((j) => j.key === job.key)) return   // signed out meanwhile
    if (later(e)) {
      patch(job.key, { state: 'waiting' })
      retryLater()
    } else {
      const refused = isApiError(e, 'CARD_REFUSED')
      patch(job.key, { state: 'failed', final: refused || isApiError(e, 'NO_PHOTOS_OF_CHILDREN'), error: refused ? photoRefused(String(e.details.reason ?? '')) : isApiError(e, 'TOO_MANY_PHOTOS') ? t('work.full') : explainCheck(e) })
      if (isApiError(e, 'TOO_MANY_PHOTOS')) void qc.invalidateQueries({ queryKey: workKey })
    }
  }
}

function retryLater() {
  if (retryTimer !== null) return
  const go = () => {
    window.removeEventListener('online', go)
    if (retryTimer !== null) window.clearTimeout(retryTimer)
    retryTimer = null
    for (const j of jobs) if (j.state === 'waiting') enqueue(j.key)
  }
  window.addEventListener('online', go)
  retryTimer = window.setTimeout(go, 20_000)
}

function enqueue(key: string) {
  line = line
    .catch(() => undefined)
    .then(() => {
      const job = jobs.find((j) => j.key === key)
      return job ? send(job) : undefined
    })
}

async function shopId(qc: QueryClient): Promise<string | null> {
  const cached = qc.getQueryData<Shop>(shopKeys.mine)
  if (cached) return cached.id
  const shop = await qc.fetchQuery<Shop | null>({ queryKey: shopKeys.mine, queryFn: () => fetchMyShop(), staleTime: 0 })
  return shop?.id ?? null
}

export const workOutbox = {
  /** The owner ticked that they may be shown and tapped Send. */
  add(qc: QueryClient, photos: { blob: Blob; url: string; serviceId: string }[]) {
    client = qc
    const shop = qc.getQueryData<Shop>(shopKeys.mine)?.id ?? null
    const fresh = photos.map((p): WorkJob => ({ ...p, key: `w${crypto.randomUUID()}`, state: 'sending', error: null, final: false, fileId: null, upAt: null, shopId: shop }))
    batch = jobs.filter((j) => j.state !== 'failed').length + fresh.length
    changed([...jobs, ...fresh])
    for (const j of fresh) {
      keep(j)   // on the phone's storage before the first try
      enqueue(j.key)
    }
  },
  /** The app has just been opened, or the network is back: what is still on the phone is shown again, and sent. */
  async resume(qc: QueryClient, userId: string): Promise<void> {
    client = qc
    const shop = await shopId(qc).catch(() => null)
    if (!shop) return
    const left = (await shelf.load(userId, shop)).filter((p) => !jobs.some((j) => j.key === p.key))
    if (!left.length) return
    const back = left.map((p): WorkJob => ({ key: p.key, serviceId: p.serviceId, blob: p.blob, url: URL.createObjectURL(p.blob), state: 'waiting', error: null, final: false, fileId: p.fileId, upAt: p.upAt, shopId: p.shopId }))
    batch += back.length
    changed([...jobs, ...back])
    for (const j of back) enqueue(j.key)
  },
  followConnection(qc: QueryClient) {
    window.addEventListener('online', () => {
      const id = me()
      if (id) void workOutbox.resume(qc, id)
    })
  },
  retry(keys: string[]) {
    batch = jobs.filter((j) => j.state !== 'failed').length + keys.length
    for (const k of keys) {
      patch(k, { state: 'sending', error: null })
      enqueue(k)
    }
  },
  /** Taken out by the owner before it went up. */
  drop(key: string) {
    if (jobs.find((j) => j.key === key)?.state !== 'sending') forget(key)
  },
  closeForTests() {
    if (retryTimer !== null) window.clearTimeout(retryTimer)
    retryTimer = null
    changed([])
  },
  /** Signed out: forgets everything, chosen photos too. */
  clear() {
    for (const j of jobs) URL.revokeObjectURL(j.url)
    changed([])
    void shelf.dropAll()
    workDraft.set([])
  },
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useWorkJobs = () => useSyncExternalStore(subscribe, () => jobs)
export const useWorkBatch = () => useSyncExternalStore(subscribe, () => batch)

/** Photos chosen but not sent: kept while she goes back and forth in the app, until they are sent or taken out. */
export interface Chosen {
  key: string
  blob: Blob
  url: string
  serviceId: string | null
}
let chosen: Chosen[] = []
const draftListeners = new Set<() => void>()
export const workDraft = {
  get: () => chosen,
  set(next: Chosen[]) {
    for (const c of chosen) if (!next.some((n) => n.url === c.url) && !jobs.some((j) => j.url === c.url)) URL.revokeObjectURL(c.url)
    chosen = next
    for (const l of draftListeners) l()
  },
}
export const useWorkDraft = () =>
  useSyncExternalStore(
    (l) => {
      draftListeners.add(l)
      return () => draftListeners.delete(l)
    },
    () => chosen,
  )
