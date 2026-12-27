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
  /** Chosen, not ticked and sent yet: shown again as chosen, and never sent by itself */
  chosen?: { serviceId: string | null; at: number }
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

/** One tab at a time for this photo: the website open twice has it on both lists. A browser without locks: as with one tab. */
const send = (job: WorkJob): Promise<void> => (navigator.locks ? navigator.locks.request(`clozest-work-${job.key}`, () => sendAlone(job)) : sendAlone(job))

async function sendAlone(job: WorkJob) {
  const qc = client!
  // Signed out, or somebody else signed in, while it was on its way: nothing more is sent, asked or shown in their name
  const who = me()
  const stillHis = () => who !== null && me() === who && jobs.some((j) => j.key === job.key)
  // What another tab did with it: sent (or taken out), so it is over here too; or only uploaded, and that very file is used
  const kept = await shelf.look(job.key)
  if (!stillHis()) return
  if (kept === null) {
    forget(job.key)
    void qc.invalidateQueries({ queryKey: workKey })
    return
  }
  const { fileId: up, upAt } = kept ?? job
  patch(job.key, { state: 'sending', error: null })
  try {
    let fileId = up && upAt !== null && Date.now() - upAt < UPLOAD_GOOD_FOR_MS ? up : null
    for (let tries = 0; ; tries++) {
      if (!fileId) {
        fileId = (await fileApi.upload(job.blob, 'work.jpg', 'WORK_PHOTO')).id
        if (!stillHis()) return
        patch(job.key, { fileId, upAt: Date.now() })
      }
      try {
        const now = await workApi.add([{ fileId, serviceId: job.serviceId }])
        if (!stillHis()) return
        qc.setQueryData(workKey, now)
        break
      } catch (e) {
        if (!stillHis()) return
        // The uploaded file is gone already: sent up once more
        if (!isApiError(e, 'CARD_PICTURE_GONE') || tries > 0) throw e
        fileId = null
      }
    }
    forget(job.key)
  } catch (e) {
    if (!stillHis()) return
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
  add(qc: QueryClient, photos: { key?: string; blob: Blob; url: string; serviceId: string }[]) {
    client = qc
    const shop = qc.getQueryData<Shop>(shopKeys.mine)?.id ?? null
    const fresh = photos.map((p): WorkJob => ({ ...p, key: p.key ?? `w${crypto.randomUUID()}`, state: 'sending', error: null, final: false, fileId: null, upAt: null, shopId: shop }))
    batch = jobs.filter((j) => j.state !== 'failed').length + fresh.length
    changed([...jobs, ...fresh])
    for (const j of fresh) {
      keep(j)   // on the phone's storage before the first try (over the chosen photo it was, so it is never both)
      enqueue(j.key)
    }
  },
  /** The app has just been opened, or the network is back: what is still on the phone is shown again, and sent. */
  async resume(qc: QueryClient, userId: string): Promise<void> {
    client = qc
    const shop = await shopId(qc).catch(() => null)
    if (!shop) return
    const all = await shelf.load(userId, shop)
    if (me() !== userId) return
    workDraft.found(all)
    const left = all.filter((p) => !p.chosen && !jobs.some((j) => j.key === p.key))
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
    workDraft.set([])
    void shelf.dropAll()
  },
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useWorkJobs = () => useSyncExternalStore(subscribe, () => jobs)
export const useWorkBatch = () => useSyncExternalStore(subscribe, () => batch)

/**
 * Photos chosen but not sent: kept until they are sent or taken out, on the phone too (the same shelf as those on their way, with
 * the same rules: hers and this salon's only, none of it after a sign-out, in memory only where the phone has no room). A cheap
 * phone often closes the app while the camera is open.
 */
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
    for (const c of chosen) if (!next.some((n) => n.key === c.key) && !jobs.some((j) => j.key === c.key)) {
      out.add(c.key)
      void shelf.drop(c.key)
    }
    const userId = me()
    const shop = client?.getQueryData<Shop>(shopKeys.mine)?.id ?? null
    next.forEach((c, at) => {
      out.delete(c.key)
      const before = chosen.findIndex((x) => x.key === c.key)
      if (before === at && chosen[before].serviceId === c.serviceId) return
      if (userId && shop) void shelf.keep({ key: c.key, userId, shopId: shop, serviceId: c.serviceId ?? '', blob: c.blob, fileId: null, upAt: null, chosen: { serviceId: c.serviceId, at } })
    })
    chosen = next
    for (const l of draftListeners) l()
  },
  /** Left on the phone when the app was closed: in the order she chose them, before any chosen since. */
  found(kept: Kept[]) {
    const back = kept
      .filter((p) => p.chosen && !out.has(p.key) && !chosen.some((c) => c.key === p.key) && !jobs.some((j) => j.key === p.key))
      .sort((a, b) => a.chosen!.at - b.chosen!.at)
      .map((p): Chosen => ({ key: p.key, blob: p.blob, url: URL.createObjectURL(p.blob), serviceId: p.chosen!.serviceId }))
    if (back.length) workDraft.set([...back, ...chosen])
  },
  /** For tests: the app is closed; what the phone keeps stays. */
  closeForTests() {
    chosen = []
  },
}
/** Taken out while the phone's storage was being read: not brought back by it. */
const out = new Set<string>()
export const useWorkDraft = () =>
  useSyncExternalStore(
    (l) => {
      draftListeners.add(l)
      return () => draftListeners.delete(l)
    },
    () => chosen,
  )
