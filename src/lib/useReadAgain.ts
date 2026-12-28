import { hashKey, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { isApiError } from '../api/errors'

/** While it isn't known, it is asked again this often. */
const AGAIN_MS = 5000

/** He is no longer of this salon, or not in that role: asking on would never end. */
const NOT_HIS = ['NO_SHOP', 'NOT_A_SALON', 'NOT_ALLOWED']

/**
 * What isn't known now, by query: a change was sent and its answer lost. Here and not in a screen, so that leaving the screen neither
 * brings back the old state as true nor stops the reading. In memory only: a fresh start of the app reads everything anyway.
 */
const useNotKnownStore = create<Record<string, { error: unknown }>>(() => ({}))
const ends = new Map<string, () => void>()

/**
 * Reads it again at once and every 5 seconds until an answer comes (`onKnown`, once; the cache holds it by then). It ends as well when what
 * was read is forgotten: signed out, another person, another salon (`forgetThisPerson`, `shopChanged`); or when he may not read it any more.
 */
function follow(qc: QueryClient, key: QueryKey, error: unknown, onKnown: () => void) {
  const hash = hashKey(key)
  ends.get(hash)?.()
  const cache = qc.getQueryCache()
  if (!cache.get(hash)) return
  useNotKnownStore.setState({ [hash]: { error } })
  const read = (first: boolean) => void qc.refetchQueries({ queryKey: key, exact: true }, { cancelRefetch: first })
  // The first one takes the place of a read already on its way: that one may have left before the change
  read(true)
  const timer = setInterval(() => read(false), AGAIN_MS)
  const stopListening = cache.subscribe((e) => {
    if (e.query.queryHash !== hash) return
    if (e.type === 'removed') end()
    else if (e.type === 'updated' && e.action.type === 'success') {
      end()
      onKnown()
    } else if (e.type === 'updated' && e.action.type === 'error') {
      const { error: why } = e.action
      if (isApiError(why) && NOT_HIS.includes(why.code)) end()
    }
  })
  function end() {
    clearInterval(timer)
    stopListening()
    ends.delete(hash)
    useNotKnownStore.setState((s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== hash)), true)
  }
  ends.set(hash, end)
}

/** Not known now (the error that left it so), or null. Whoever shows this state says neither the old one nor the new one meanwhile. */
export function useNotKnown(key: QueryKey): { error: unknown } | null {
  const hash = hashKey(key)
  return useNotKnownStore((s) => s[hash]) ?? null
}

/**
 * For a change whose answer may be lost (weak internet): the server may have done it, so what the screen says may be the old state.
 * `always` runs once it is known, wherever he is by then; `here` only while the screen that sent it is still open.
 */
export function useReadAgain(key: QueryKey, always: () => void, here: () => void) {
  const qc = useQueryClient()
  const query = qc.getQueryCache().get(hashKey(key))
  const now = useRef({ here, open: true })
  useEffect(() => {
    now.current.here = here
  })
  useEffect(() => {
    const screen = now.current
    screen.open = true
    return () => {
      screen.open = false
    }
  }, [])
  return {
    notKnown: useNotKnown(key),
    lost: (error: unknown) => {
      // Signed out, or another salon, while it was on its way: not theirs
      if (query && query !== qc.getQueryCache().get(hashKey(key))) return
      follow(qc, key, error, () => {
        always()
        if (now.current.open) now.current.here()
      })
    },
    /** Before an answer is taken: a read on its way must not come after it with the state from before */
    answered: async () => {
      const end = ends.get(hashKey(key))
      if (!end) return
      await qc.cancelQueries({ queryKey: key, exact: true })
      end()
    },
  }
}
