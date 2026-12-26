import type { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { explain, isApiError } from '../../api/errors'
import { fetchMyShop, fileApi, shopApi, shopKeys } from '../../api/shop'
import type { MyPhotos, PhotoKind, Shop } from '../../api/types'
import { t } from '../../i18n'
import { useSession } from '../../store/session'
import { insideWith } from './insidePhotos'
import { dropAllPhotos, dropPhoto, keepPhoto, loadPhotos, lookPhoto, type StoredPhoto } from './photoStore'

/**
 * The sign-up photos on their way up (4.16): each one taken goes into this list and is sent one after another, each
 * save with the version the last one left. With no network a photo stays here, shown as "Saved on this phone", and goes
 * up by itself when the network is back; leaving the step doesn't lose it, and neither does closing the app: each photo
 * is also kept on the phone (photoStore.ts, IndexedDB) until it is up, and `resume` sends what was left when the app
 * is opened again. Signing out forgets them all. Reordering and removing go through the same line, so they never cross
 * a save.
 */
export interface PhotoJob {
  key: string
  kind: PhotoKind
  /** The inside photo this one takes the place of (taken again); null: a new one at the end. */
  replaces: string | null
  blob: Blob
  /** To show it until it is up. */
  url: string
  state: 'sending' | 'waiting' | 'failed'
  error: string | null
  /** Uploaded already (a retry doesn't send the file again). */
  fileId: string | null
  /** The salon it is for (known from the shop as read; null only for a moment). */
  shopId: string | null
  /** When it was uploaded: a file not attached to the salon is deleted by the backend after a day. */
  upAt: number | null
}

/** A file uploaded but not yet saved on the salon is sent again after this long (the backend deletes it after a day). */
const UPLOAD_GOOD_FOR_MS = 20 * 60 * 60 * 1000

let jobs: PhotoJob[] = []
const listeners = new Set<() => void>()
let line: Promise<unknown> = Promise.resolve()
let client: QueryClient | null = null
let retryTimer: number | null = null
/** The person signed in (a photo is kept for them only). */
const me = () => useSession.getState().user?.id ?? null

function changed(next: PhotoJob[]) {
  jobs = next
  for (const l of listeners) l()
}
function patch(key: string, p: Partial<PhotoJob>) {
  changed(jobs.map((j) => (j.key === key ? { ...j, ...p } : j)))
  // What the phone keeps follows: the file's id once it is up
  const j = jobs.find((x) => x.key === key)
  if (j && me() && j.shopId && ('fileId' in p || 'upAt' in p || 'shopId' in p)) void keepPhoto(stored(j, me()!))
}

function stored(j: PhotoJob, userId: string): StoredPhoto {
  return { key: j.key, userId, shopId: j.shopId, kind: j.kind, replaces: j.replaces, blob: j.blob, fileId: j.fileId, upAt: j.upAt }
}

/** Three inside photos are there already (another phone added one meanwhile): this one stays on the phone, and she decides. */
class NoRoom extends Error {}
/** Signed out, or somebody else signed in, while it was on its way: nothing more is sent or shown in their name. */
class Gone extends Error {}

function offline(e: unknown): boolean {
  return isApiError(e, 'NETWORK') || (isApiError(e) && e.status === 0)
}

/** The shop as last read, for its version (read first when the app has just been opened). */
async function shopNow(qc: QueryClient): Promise<Shop> {
  const cached = qc.getQueryData<Shop>(shopKeys.mine)
  if (cached) return cached
  const shop = await qc.fetchQuery<Shop | null>({ queryKey: shopKeys.mine, queryFn: () => fetchMyShop(), staleTime: 0 })
  if (!shop) throw new Error('No shop')
  return shop
}

/** The inside photos as the backend has them now, in order (read fresh: another phone may have changed them). */
async function insideNow(qc: QueryClient): Promise<string[]> {
  const photos = await qc.fetchQuery<MyPhotos>({ queryKey: shopKeys.photos, queryFn: () => shopApi.photos(), staleTime: 0 })
  return photos.photos.filter((p) => p.kind === 'INSIDE').map((p) => p.id)
}

/** One save with the latest version; someone else saved meanwhile (409 SHOP_CHANGED): the shop is read again, once. */
async function save(qc: QueryClient, stillHis: () => boolean, body: Parameters<typeof shopApi.setPhotos>[1] | ((inside: string[]) => Promise<Parameters<typeof shopApi.setPhotos>[1]>)) {
  const go = <T>(v: T): T => {
    if (!stillHis()) throw new Gone()
    return v
  }
  const attempt = async () => {
    const b = typeof body === 'function' ? await body(go(await insideNow(qc))) : body
    const { version } = go(await shopNow(qc))
    qc.setQueryData(shopKeys.mine, go(await shopApi.setPhotos(version, b)))
  }
  try {
    await attempt()
  } catch (e) {
    if (!stillHis()) throw new Gone()
    if (!isApiError(e, 'SHOP_CHANGED')) throw e
    await qc.refetchQueries({ queryKey: shopKeys.mine, exact: true })
    await attempt()
  }
  await qc.invalidateQueries({ queryKey: shopKeys.photos })
}

/** One tab at a time for this photo: the website open twice has it on both lists. A browser without locks: as with one tab. */
const send = (job: PhotoJob): Promise<void> => (navigator.locks ? navigator.locks.request(`clozest-photo-${job.key}`, () => sendAlone(job)) : sendAlone(job))

async function sendAlone(job: PhotoJob) {
  const qc = client!
  const who = me()
  const stillHis = () => who !== null && me() === who && jobs.some((j) => j.key === job.key)
  // What another tab did with it: saved (or taken out), so it is over here too; or only uploaded, and that very file is used
  const kept = await lookPhoto(job.key)
  if (!stillHis()) return
  if (kept === null) {
    URL.revokeObjectURL(job.url)
    changed(jobs.filter((j) => j.key !== job.key))
    void qc.invalidateQueries({ queryKey: shopKeys.mine })
    void qc.invalidateQueries({ queryKey: shopKeys.photos })
    return
  }
  const { fileId: up, upAt } = kept ?? job
  patch(job.key, { state: 'sending', error: null })
  try {
    let fileId = up && upAt !== null && Date.now() - upAt < UPLOAD_GOOD_FOR_MS ? up : null
    if (!fileId) {
      fileId = (await fileApi.upload(job.blob, job.kind === 'OWNER' ? 'owner.jpg' : 'shop.jpg', job.kind === 'OWNER' ? 'OWNER_PHOTO' : 'SHOP_PHOTO')).id
      if (!stillHis()) return
      patch(job.key, { fileId, upAt: Date.now() })
    }
    const id = fileId
    if (job.kind === 'OWNER') await save(qc, stillHis, { ownerPhotoFileId: id, fromCamera: [id] })
    else if (job.kind === 'FRONT') await save(qc, stillHis, { shopPhotoFileId: id, fromCamera: [id] })
    else {
      await save(qc, stillHis, async (inside) => {
        const list = insideWith(inside, id, job.replaces)
        if (!list) throw new NoRoom()
        return { insidePhotoFileIds: list, fromCamera: [id] }
      })
    }
    URL.revokeObjectURL(job.url)
    changed(jobs.filter((j) => j.key !== job.key))
    void dropPhoto(job.key)
  } catch (e) {
    if (e instanceof Gone || !stillHis()) return
    if (offline(e)) {
      patch(job.key, { state: 'waiting' })
      later()
    } else {
      patch(job.key, { state: 'failed', error: e instanceof NoRoom ? t('sign.insideFull', { retry: t('common.retry') }) : explain(e) })
    }
  }
}

/** Sends again what waits for the network: when the phone says it is back, and every 20 seconds meanwhile. */
function later() {
  if (retryTimer !== null) return
  const go = () => {
    window.removeEventListener('online', go)
    if (retryTimer !== null) window.clearTimeout(retryTimer)
    retryTimer = null
    for (const j of jobs.filter((x) => x.state === 'waiting')) enqueue(j.key)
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

export const photoOutbox = {
  /** A photo just kept from the camera. An owner's or front photo taken again replaces the one still waiting. */
  add(qc: QueryClient, kind: PhotoKind, blob: Blob, url: string, replaces: string | null = null) {
    client = qc
    const old = kind === 'INSIDE' ? jobs.filter((j) => replaces !== null && j.replaces === replaces && j.state !== 'sending') : jobs.filter((j) => j.kind === kind && j.state !== 'sending')
    for (const j of old) {
      URL.revokeObjectURL(j.url)
      void dropPhoto(j.key)
    }
    const key = `p${crypto.randomUUID()}`
    const shopId = qc.getQueryData<Shop>(shopKeys.mine)?.id ?? null
    const job: PhotoJob = { key, kind, replaces, blob, url, state: 'sending', error: null, fileId: null, upAt: null, shopId }
    changed([...jobs.filter((j) => !old.includes(j)), job])
    // On the phone's storage before the first try: if the app is closed now, the photo is still there
    if (me() && shopId) void keepPhoto(stored(job, me()!))
    // The salon not known yet (the shop not read): read it, then keep the photo under it
    else void shopNow(qc).then((s) => patch(key, { shopId: s.id }), () => undefined)
    enqueue(key)
  },
  /**
   * The app has just been opened (or this person signed in): the photos left on the phone are shown again, as "Saved on
   * this phone", and sent. Another person's are deleted.
   */
  async resume(qc: QueryClient, userId: string): Promise<void> {
    client = qc
    // Only this salon's photos: the person may have another salon (or be a helper in one) on the same phone
    let shopId: string
    try {
      shopId = (await shopNow(qc)).id
    } catch {
      return
    }
    const left = await loadPhotos(userId, shopId)
    const fresh = left.filter((p) => !jobs.some((j) => j.key === p.key))
    if (!fresh.length) return
    changed([
      ...jobs,
      ...fresh.map((p): PhotoJob => ({ key: p.key, kind: p.kind, replaces: p.replaces, blob: p.blob, url: URL.createObjectURL(p.blob), state: 'waiting', error: null, fileId: p.fileId, upAt: p.upAt, shopId: p.shopId })),
    ])
    for (const p of fresh) enqueue(p.key)
  },
  /**
   * The phone is back online: what was left on it is looked for again, in case the first look at the app's start found
   * no internet (the salon couldn't be read then). Safe to repeat: a photo already shown is never added twice.
   */
  followConnection(qc: QueryClient) {
    window.addEventListener('online', () => {
      const id = me()
      if (id) void photoOutbox.resume(qc, id)
    })
  },
  retry(key: string) {
    enqueue(key)
  },
  /** Taken back before it went up (a failed one, removed by the owner). */
  drop(key: string) {
    const j = jobs.find((x) => x.key === key)
    if (j && j.state !== 'sending') {
      URL.revokeObjectURL(j.url)
      changed(jobs.filter((x) => x !== j))
      void dropPhoto(j.key)
    }
  },
  /** Reorder or remove inside photos, in the same line as the uploads. Resolves when saved (rejects on failure). */
  arrange(qc: QueryClient, next: (inside: string[]) => string[]): Promise<void> {
    client = qc
    const who = me()
    const run = line.catch(() => undefined).then(() => save(qc, () => who !== null && me() === who, async (inside) => ({ insidePhotoFileIds: next(inside) })))
    line = run
    return run
  },
  /** For tests: the app is closed. What is in memory goes; what the phone keeps stays. */
  closeForTests() {
    for (const j of jobs) URL.revokeObjectURL(j.url)
    if (retryTimer !== null) window.clearTimeout(retryTimer)
    retryTimer = null
    changed([])
  },
  /** Forgets everything (sign-out). */
  clear() {
    for (const j of jobs) URL.revokeObjectURL(j.url)
    changed([])
    void dropAllPhotos()
  },
}

export function usePhotoJobs(): PhotoJob[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => jobs,
  )
}
