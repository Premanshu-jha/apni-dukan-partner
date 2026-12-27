import type { WorkPhoto } from '../../api/salonPage'
import { storage } from '../../lib/storage'

/**
 * Which work photos this phone last saw hidden or refused, so "Back on your page" can be said once our team put one back: the
 * backend's answer then only says that it is on. Only ids, for each salon; nothing private.
 */
const key = (shopId: string) => `adp.work.trouble.${shopId}`
const seen = (shopId: string): string[] => {
  const saved = storage.getJson<unknown>(key(shopId))
  return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : []
}

export function rememberTrouble(shopId: string, photos: WorkPhoto[]): void {
  const now = photos.filter((p) => p.state === 'HIDDEN' || p.state === 'REFUSED').map((p) => p.id)
  // One removed since is forgotten too
  const kept = seen(shopId).filter((id) => photos.some((p) => p.id === id))
  const next = [...new Set([...kept, ...now])]
  if (next.join() !== seen(shopId).join()) storage.setJson(key(shopId), next)
}
export const backAgain = (shopId: string, photos: WorkPhoto[]): string[] => seen(shopId).filter((id) => photos.some((p) => p.id === id && p.state === 'ON'))
export function forgetTrouble(shopId: string, id: string): void {
  storage.setJson(key(shopId), seen(shopId).filter((x) => x !== id))
}
