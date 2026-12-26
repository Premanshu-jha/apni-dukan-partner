import { useCallback, useEffect, useState } from 'react'
import { useSession } from '../store/session'
import { storage } from './storage'

/**
 * What somebody typed or chose and hasn't sent yet, kept on this phone: a call, a stray tap beside a sheet or the phone closing
 * the app loses nothing. Gone once it is sent, or thrown away on purpose, and all of it at sign-out (a shared phone).
 * Each is kept with whose it is and for which salon: another person's, or another salon's, is never shown.
 */
const PREFIX = 'adp.typed.'

interface Kept<T> {
  userId: string
  shopId: string
  /** What was saved when she began; changed since (another phone, our team), the draft is no longer about it */
  base: string
  value: T
}

const me = () => useSession.getState().user?.id ?? null

export function loadTyped<T>(what: string, shopId: string, base: unknown = null): T | null {
  const d = storage.getJson<Kept<T>>(PREFIX + what)
  return d && me() !== null && d.userId === me() && d.shopId === shopId && d.base === JSON.stringify(base) ? d.value : null
}

/** null: nothing to keep any more. */
export function keepTyped(what: string, shopId: string, value: unknown, base: unknown = null): void {
  const userId = me()
  if (value === null || userId === null) storage.remove(PREFIX + what)
  else storage.setJson(PREFIX + what, { userId, shopId, base: JSON.stringify(base), value } satisfies Kept<unknown>)
}

export function forgetTyped(): void {
  try {
    for (const key of Object.keys(window.localStorage)) if (key.startsWith(PREFIX)) window.localStorage.removeItem(key)
  } catch {
    /* storage blocked: nothing was kept */
  }
}

/**
 * A form's answers: `value` while they differ from what is saved, null when they don't. Read what was kept with loadTyped first.
 * Gives back how to throw them away on purpose.
 */
export function useKeepTyped(what: string, shopId: string, value: unknown, base: unknown): () => void {
  const now = JSON.stringify(value)
  const from = JSON.stringify(base)
  useEffect(() => keepTyped(what, shopId, JSON.parse(now), JSON.parse(from)), [what, shopId, now, from])
  return useCallback(() => keepTyped(what, shopId, null), [what, shopId])
}

/** One text, as useState has it, kept while it isn't empty. */
export function useTypedText(what: string, shopId: string): [string, (text: string) => void] {
  const [text, setText] = useState(() => loadTyped<string>(what, shopId) ?? '')
  const set = useCallback(
    (next: string) => {
      setText(next)
      keepTyped(what, shopId, next.trim() ? next : null)
    },
    [what, shopId],
  )
  return [text, set]
}
