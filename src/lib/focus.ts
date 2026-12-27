import { useCallback, useEffect, useState } from 'react'

/**
 * After a tap whose button goes away: where the focus goes on, by its id, as soon as it is on the screen (an answer from the
 * server may bring it). A screen reader then says it, and the keyboard doesn't start again at the top. Not once she has gone on to
 * something else meanwhile.
 */
export function useFocusNext(): (id: string) => void {
  const [next, setNext] = useState<{ id: string; from: Element | null } | null>(null)
  useEffect(() => {
    if (!next) return
    const now = document.activeElement
    if (now && now !== document.body && now !== next.from) return setNext(null)
    const place = document.getElementById(next.id)
    if (!place) return
    place.focus()
    setNext(null)
  })
  return useCallback((id: string) => setNext({ id, from: document.activeElement }), [])
}
