import { useLayoutEffect, useRef } from 'react'

/** How tall each booking stood when the day was last left. Cards out of sight have a guessed height (OFFSCREEN_CHEAP) until drawn. */
let left = new Map<string, number>()

/**
 * For the day's list: come back to, its cards have from the first frame on the height they had, so that the phone's Back finds the page
 * as tall as it was and the same booking stands where it stood. `ref` is the list's; `of` gives a card its `data-card` and height.
 */
export function useCardHeights() {
  const ref = useRef<HTMLUListElement>(null)
  useLayoutEffect(
    () => () => {
      const cards = Array.from(ref.current?.querySelectorAll<HTMLElement>(':scope > [data-card]') ?? [])
      left = new Map(cards.map((c) => [c.dataset.card!, c.offsetHeight]))
    },
    [],
  )
  return ref
}

export function cardHeight(id: string) {
  const px = left.get(id)
  return { 'data-card': id, style: px ? { containIntrinsicSize: `auto ${px}px` } : undefined }
}
