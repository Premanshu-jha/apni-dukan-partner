import { useLayoutEffect, useRef } from 'react'

/**
 * Tiles stand three in a row, or two when a word of a name ([data-name]) wouldn't fit in a third, so no word is broken
 * ("straighteni-ng"), whatever the language, the phone's font and its width. Measured on the screen, before it is drawn:
 * `data-two` on the grid.
 */
export function useWholeWords(names: string) {
  const grid = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = grid.current
    if (!el) return
    const fit = () => {
      const labels = [...el.querySelectorAll<HTMLElement>('[data-name]')]
      delete el.dataset.two
      for (const l of labels) l.style.overflowWrap = 'normal'
      const tooWide = labels.some((l) => l.scrollWidth > l.clientWidth)
      for (const l of labels) l.style.overflowWrap = ''
      if (tooWide) el.dataset.two = ''
    }
    fit()
    // Turned, or the text made bigger
    if (typeof ResizeObserver === 'undefined') return
    let width = el.clientWidth
    const seen = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      fit()
    })
    seen.observe(el)
    return () => seen.disconnect()
  }, [names])
  return grid
}
