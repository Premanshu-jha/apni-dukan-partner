import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'

/** While it isn't known, it is asked again this often. */
const AGAIN_MS = 5000

/**
 * A change whose answer was lost (weak internet): the server may have done it, so what the screen says may be the old state. It is read
 * again at once and every 5 seconds until an answer comes; `unsure` until then, and the screen says neither state as true.
 * `onKnown`: once, when it has been read (the cache holds it by then).
 */
export function useReadAgain(key: QueryKey, onKnown: () => void) {
  const qc = useQueryClient()
  /** How often the data had been read when the answer was lost; an object, so that a second loss starts again */
  const [lostAt, setLostAt] = useState<{ reads: number } | null>(null)
  const [query] = useState(key)
  const known = useRef(onKnown)
  useEffect(() => {
    known.current = onKnown
  })
  const reads = useCallback(() => qc.getQueryState(query)?.dataUpdateCount ?? 0, [qc, query])
  useEffect(() => {
    if (!lostAt) return
    let over = false
    const read = async (first: boolean) => {
      // The first one takes the place of a read already on its way: that one may have left before the change
      await qc.refetchQueries({ queryKey: query, exact: true }, { cancelRefetch: first })
      if (over || reads() <= lostAt.reads) return
      over = true
      setLostAt(null)
      known.current()
    }
    void read(true)
    const timer = setInterval(() => void read(false), AGAIN_MS)
    return () => {
      over = true
      clearInterval(timer)
    }
  }, [lostAt, qc, query, reads])
  return {
    unsure: lostAt !== null,
    lost: () => setLostAt({ reads: reads() }),
    /** Before an answer is taken: a read on its way must not come after it with the state from before */
    answered: async () => {
      if (!lostAt) return
      await qc.cancelQueries({ queryKey: query, exact: true })
      setLostAt(null)
    },
  }
}
