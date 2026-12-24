import { useSession } from '../store/session'
import { normalizePhone } from './phone'
import { storage } from './storage'

/**
 * "Can add walk-ins" ticked while inviting someone. The backend gives walk-in access to a member only, so until they
 * accept, the owner's wish is kept on this phone, and turned on the first time the app is open after they joined
 * (useApplyWalkInWishes). Kept per salon and person, forgotten on signing out.
 */
interface Wish {
  phone: string
  at: number
}

const PREFIX = 'pd.walkInFor.'
/** An invitation is long over by then */
const KEEP_MS = 30 * 86_400_000

function key(shopId: string): string | null {
  const user = useSession.getState().user?.id
  return user ? `${PREFIX}${user}.${shopId}` : null
}

export function walkInWishes(shopId: string): string[] {
  const k = key(shopId)
  const list = k ? storage.getJson<Wish[]>(k) : null
  return Array.isArray(list) ? list.filter((w) => Date.now() - w.at < KEEP_MS).map((w) => w.phone) : []
}

export function setWalkInWish(shopId: string, typed: string, on: boolean): void {
  const k = key(shopId)
  const phone = normalizePhone(typed)
  if (!k || !phone) return
  const rest = (storage.getJson<Wish[]>(k) ?? []).filter((w) => w.phone !== phone && Date.now() - w.at < KEEP_MS)
  const next = on ? [...rest, { phone, at: Date.now() }] : rest
  if (next.length) storage.setJson(k, next)
  else storage.remove(k)
}

useSession.subscribe((now, before) => {
  if (now.status !== 'signedOut' || !before.user) return
  try {
    const mine = `${PREFIX}${before.user.id}.`
    for (const k of Object.keys(window.localStorage)) if (k.startsWith(mine)) storage.remove(k)
  } catch {
    // Storage blocked: nothing was kept
  }
})
