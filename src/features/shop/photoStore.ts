/**
 * The sign-up photos still on their way up, kept on the phone (IndexedDB, like the chat's files in
 * features/chat/blobs.ts) so a photo taken on a weak signal survives the app being closed, swiped away or killed by the
 * phone, and goes up when the app is opened again. Where storage can't be used (a private window, no room left) they
 * live only while the app is open, as before. Every change goes through one line, so a write never overtakes the one
 * before it (a clear after an add really clears it).
 */
import type { PhotoKind } from '../../api/types'

export interface StoredPhoto {
  key: string
  /** Whose it is: a photo is never sent under another person's sign-in. */
  userId: string
  /** Which salon it is for: a person in two salons never sends a photo into the other one. */
  shopId: string | null
  kind: PhotoKind
  replaces: string | null
  blob: Blob
  /** Uploaded already (a retry doesn't send the file again), and when. */
  fileId: string | null
  upAt: number | null
}

const DB = 'clozest-partner-photos'
const STORE = 'photos'
const memory = new Map<string, StoredPhoto>()
let line: Promise<unknown> = Promise.resolve()
let opening: Promise<IDBDatabase | null> | null = null

function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'key' })
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
      request.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return opening
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await open()
  if (!db) return undefined
  return new Promise((resolve) => {
    try {
      const request = work(db.transaction(STORE, mode).objectStore(STORE))
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(undefined)
    } catch {
      resolve(undefined)
    }
  })
}

function queue<T>(work: () => Promise<T>): Promise<T> {
  const next = line.catch(() => undefined).then(work)
  line = next
  return next
}

/** Keeps (or updates) one photo. */
export function keepPhoto(photo: StoredPhoto): Promise<void> {
  memory.set(photo.key, photo)
  return queue(async () => {
    await run('readwrite', (s) => s.put(photo))
  })
}

/** Everything kept for this person and this salon; what belongs to someone else, or to another salon, is deleted on the way. */
export function loadPhotos(userId: string, shopId: string): Promise<StoredPhoto[]> {
  return queue(async () => {
    const stored = (await run<StoredPhoto[]>('readonly', (s) => s.getAll())) ?? []
    const all = new Map<string, StoredPhoto>()
    for (const p of stored) if (p && typeof p.key === 'string' && p.blob instanceof Blob) all.set(p.key, p)
    for (const p of memory.values()) all.set(p.key, p)
    for (const p of all.values()) {
      if (p.userId === userId && p.shopId === shopId) continue
      memory.delete(p.key)
      await run('readwrite', (s) => s.delete(p.key))
      all.delete(p.key)
    }
    return [...all.values()]
  })
}

export function dropPhoto(key: string): Promise<void> {
  memory.delete(key)
  return queue(async () => {
    await run('readwrite', (s) => s.delete(key))
  })
}

/** Signed out: nothing of theirs stays on a shared phone. */
export function dropAllPhotos(): Promise<void> {
  memory.clear()
  return queue(async () => {
    await run('readwrite', (s) => s.clear())
  })
}
