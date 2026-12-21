import type { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { isApiError, messageOf } from '../../api/errors'
import { fileApi, shopApi, shopKeys } from '../../api/shop'
import type { MyPhotos, PhotoKind, Shop } from '../../api/types'

/**
 * The sign-up photos on their way up (4.16): each one taken goes into this list and is sent one after another, each
 * save with the version the last one left. With no network a photo stays here, shown as "Saved on this phone", and goes
 * up by itself when the network is back; leaving the step doesn't lose it (it lives as long as the app is open; a
 * reload asks first while one waits). Reordering and removing go through the same line, so they never cross a save.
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
}

let jobs: PhotoJob[] = []
const listeners = new Set<() => void>()
let line: Promise<unknown> = Promise.resolve()
let client: QueryClient | null = null
let retryTimer: number | null = null
let seq = 0

function changed(next: PhotoJob[]) {
  jobs = next
  for (const l of listeners) l()
}
function patch(key: string, p: Partial<PhotoJob>) {
  changed(jobs.map((j) => (j.key === key ? { ...j, ...p } : j)))
}

function offline(e: unknown): boolean {
  return isApiError(e, 'NETWORK') || (isApiError(e) && e.status === 0)
}

/** The shop as last read, for its version. */
function shopNow(): Shop {
  const shop = client?.getQueryData<Shop>(shopKeys.mine)
  if (!shop) throw new Error('No shop')
  return shop
}

/** The inside photos as the backend has them now, in order (read fresh: another phone may have changed them). */
async function insideNow(qc: QueryClient): Promise<string[]> {
  const photos = await qc.fetchQuery<MyPhotos>({ queryKey: shopKeys.photos, queryFn: () => shopApi.photos(), staleTime: 0 })
  return photos.photos.filter((p) => p.kind === 'INSIDE').map((p) => p.id)
}

/** One save with the latest version; someone else saved meanwhile (409 SHOP_CHANGED): the shop is read again, once. */
async function save(qc: QueryClient, body: Parameters<typeof shopApi.setPhotos>[1] | ((inside: string[]) => Promise<Parameters<typeof shopApi.setPhotos>[1]>)) {
  const attempt = async () => {
    const b = typeof body === 'function' ? await body(await insideNow(qc)) : body
    qc.setQueryData(shopKeys.mine, await shopApi.setPhotos(shopNow().version, b))
  }
  try {
    await attempt()
  } catch (e) {
    if (!isApiError(e, 'SHOP_CHANGED')) throw e
    await qc.refetchQueries({ queryKey: shopKeys.mine, exact: true })
    await attempt()
  }
  await qc.invalidateQueries({ queryKey: shopKeys.photos })
}

async function send(job: PhotoJob) {
  const qc = client!
  patch(job.key, { state: 'sending', error: null })
  try {
    let fileId = job.fileId
    if (!fileId) {
      fileId = (await fileApi.upload(job.blob, job.kind === 'OWNER' ? 'owner.jpg' : 'shop.jpg', job.kind === 'OWNER' ? 'OWNER_PHOTO' : 'SHOP_PHOTO')).id
      patch(job.key, { fileId })
    }
    const id = fileId
    if (job.kind === 'OWNER') await save(qc, { ownerPhotoFileId: id, fromCamera: [id] })
    else if (job.kind === 'FRONT') await save(qc, { shopPhotoFileId: id, fromCamera: [id] })
    else {
      await save(qc, async (inside) => {
        const at = job.replaces ? inside.indexOf(job.replaces) : -1
        const list = at >= 0 ? inside.map((x, i) => (i === at ? id : x)) : [...inside.filter((x) => x !== id), id]
        return { insidePhotoFileIds: list.slice(0, 6), fromCamera: [id] }
      })
    }
    URL.revokeObjectURL(job.url)
    changed(jobs.filter((j) => j.key !== job.key))
  } catch (e) {
    if (offline(e)) {
      patch(job.key, { state: 'waiting' })
      later()
    } else {
      patch(job.key, { state: 'failed', error: messageOf(e) })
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
    for (const j of old) URL.revokeObjectURL(j.url)
    const key = `p${++seq}`
    changed([...jobs.filter((j) => !old.includes(j)), { key, kind, replaces, blob, url, state: 'sending', error: null, fileId: null }])
    enqueue(key)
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
    }
  },
  /** Reorder or remove inside photos, in the same line as the uploads. Resolves when saved (rejects on failure). */
  arrange(qc: QueryClient, next: (inside: string[]) => string[]): Promise<void> {
    client = qc
    const run = line.catch(() => undefined).then(() => save(qc, async (inside) => ({ insidePhotoFileIds: next(inside) })))
    line = run
    return run
  },
  /** Forgets everything (sign-out). */
  clear() {
    for (const j of jobs) URL.revokeObjectURL(j.url)
    changed([])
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
