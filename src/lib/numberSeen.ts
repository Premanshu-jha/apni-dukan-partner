import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { authApi } from '../api/auth'
import { useSession } from '../store/session'
import { storage } from './storage'

/**
 * Whether customers see the number this person signs in with (he owns a salon whose page shows it), asked from GET /auth/me: a sign-in
 * and a refresh say null, so never from the session. 'unknown': it couldn't be read, or took too long.
 */
export type SeenByCustomers = 'asking' | 'yes' | 'no' | 'unknown'

/** Changing the number never waits longer than this for the answer. */
export const ASK_MS = 4000

export function useSeenByCustomers(): SeenByCustomers {
  const [seen, setSeen] = useState<SeenByCustomers>('asking')
  useEffect(() => {
    let gone = false
    const timer = setTimeout(() => setSeen((s) => (s === 'asking' ? 'unknown' : s)), ASK_MS)
    authApi
      .me()
      // Missing: a server from before the question, which says nothing
      .then(({ customersSeePhone: c }): SeenByCustomers => (c === null ? 'unknown' : c ? 'yes' : 'no'), (): SeenByCustomers => 'unknown')
      .then((answer) => {
        // Late: only a yes still counts, so that nothing goes away under the finger
        if (!gone) setSeen((s) => (s === 'asking' || answer === 'yes' ? answer : s))
      })
    return () => {
      gone = true
      clearTimeout(timer)
    }
  }, [])
  return seen
}

const KEY = 'adp.numberSeen'

/**
 * Whom to tell that customers see his new number (features/profile/NumberSeen.tsx): kept on the phone until he says he has read it, as
 * after "lost phone" every push to him goes nowhere. `fresh`: said by the server in this very sign-in; otherwise it was left unread
 * earlier, and may not be so any more.
 */
export const useNumberSeen = create<{ userId: string | null; fresh: boolean; tell: (userId: string) => void; done: () => void }>((set) => ({
  userId: storage.get(KEY),
  fresh: false,
  tell: (userId) => {
    storage.set(KEY, userId)
    set({ userId, fresh: true })
  },
  done: () => {
    storage.remove(KEY)
    set({ userId: null, fresh: false })
  },
}))
useSession.subscribe((s) => {
  if (s.status === 'signedOut') useNumberSeen.setState({ fresh: false })
})

/**
 * Left unread and shown again: is it still so? Another number may have been chosen on another phone, or the salon handed over. Only a
 * clear no takes it away; when it can't be read, it stays.
 */
export function useStillSeen(shown: boolean) {
  const { fresh, done } = useNumberSeen()
  const ask = shown && !fresh
  useEffect(() => {
    if (!ask) return
    let gone = false
    authApi.me().then(
      ({ customersSeePhone }) => {
        if (!gone && customersSeePhone === false) done()
      },
      () => {},
    )
    return () => {
      gone = true
    }
  }, [ask, done])
}
