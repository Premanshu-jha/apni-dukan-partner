import { useContext, useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { EASE_IN, fade, move, still } from '../../components/motion/move'
import { copyPhoto, seenBetween, type Box, type PhotoCopy, type PhotoPlace } from '../../components/motion/PhotoGrow'
import { PHOTO } from '../../components/movements'
import { OutOfSight } from '../../components/sheetState'

/**
 * "Our work": the tapped tile grows into its large photo, and goes back into its tile. The screens change at once, as always: this is
 * a copy of the photo over them. The large photo stands under it unseen until it is loaded; when it never comes, the copy stays.
 */

/** Over the page and its bars, under a sheet (z-30) */
const LAYER = 25

/** The copy now, whose photo it is, whether it has reached the large place, and whether that screen has just gone. */
let now: { id: string; copy: PhotoCopy; landed: boolean; left: boolean } | null = null
/** One on its way back to its tile. */
let returning: PhotoCopy | null = null

function drop() {
  now?.copy.drop()
  now = null
  returning?.drop()
  returning = null
}

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

/** A tile, as far as it isn't behind the page's bars; null: less than half of it is seen. */
function tilePlace(img: HTMLImageElement): PhotoPlace | null {
  const box = boxOf(img)
  const top = document.querySelector('[data-bar=top]')?.getBoundingClientRect().bottom ?? 0
  const bottom = document.querySelector('[data-bar=bottom]')?.getBoundingClientRect().top ?? window.innerHeight
  const seen = seenBetween(box, Math.max(0, top), Math.min(window.innerHeight, bottom))
  return seen && seen.height >= box.height / 2 ? { box, seen, crop: [0.5, 0.5], round: seen.height < box.height ? '0px' : '12px' } : null
}

/** The whole photo in the middle of its large place, as object-fit: contain shows it. */
function largePlace(place: Element, width: number, height: number): PhotoPlace {
  const p = boxOf(place)
  const s = Math.min(p.width / width, p.height / height)
  const [w, h] = [width * s, height * s]
  return { box: { left: p.left + (p.width - w) / 2, top: p.top + (p.height - h) / 2, width: w, height: h }, crop: [0.5, 0.5], round: '0px' }
}

const loaded = (img: HTMLImageElement | null | undefined): img is HTMLImageElement => Boolean(img?.complete && img.naturalWidth > 0)

/**
 * The screen is held out of sight while the privacy policy is asked: a copy lies over the whole page, so over that question too, and
 * nobody can agree to what they can't read. It goes at once, before the question is drawn.
 */
function useNoCopyOutOfSight(after?: () => void) {
  const away = useContext(OutOfSight)
  const then = useRef(after)
  useLayoutEffect(() => {
    if (!away) return
    drop()
    then.current?.()
  }, [away])
}

/** A tile is tapped: its photo is ready to grow, when it is loaded and seen. */
export function growFrom(tile: HTMLElement, id: string): void {
  drop()
  const img = tile.querySelector('img')
  if (still() || !loaded(img)) return
  const start = tilePlace(img)
  if (!start) return
  const mine = { id, copy: copyPhoto(img, start, { z: LAYER }), landed: false, left: false }
  now = mine
  // The large photo never came (its address was refused)
  setTimeout(() => now === mine && !document.querySelector('[data-large]') && drop(), 1000)
}

/**
 * On the large photo's screen (`page`, with the photo in `[data-large]`): grows the tapped tile into it, and goes back into the tile
 * when this screen goes. `tooSoon`: while it grows, a tap below the photo may be the second half of the one on the tile.
 */
export function useGrownPhoto(id: string, page: RefObject<HTMLDivElement | null>): { tooSoon: () => boolean } {
  const until = useRef(-Infinity)
  useLayoutEffect(() => {
    const root = page.current
    const place = root?.querySelector('[data-large]')
    const big = place?.querySelector('img')
    if (!root || !place || !big) return
    const mine = now?.id === id ? now : null
    const over = new AbortController()
    if (mine) {
      mine.left = false
      until.current = performance.now() + PHOTO.ms
      big.style.opacity = '0'
      const { copy } = mine
      const to = (ms: number) => copy.to(largePlace(place, copy.width, copy.height), ms)
      const swap = () => {
        if (now !== mine || !mine.landed || !loaded(big)) return
        big.style.opacity = ''
        drop()
      }
      copy.follow()
      void to(PHOTO.ms).then((there) => {
        if (!there || over.signal.aborted) return
        mine.landed = true
        swap()
      })
      big.addEventListener('load', swap, { signal: over.signal })
      // A turned phone: the large place is another one
      window.addEventListener('resize', () => void to(0).then(() => { mine.landed = true; swap() }), { signal: over.signal })
      void fade(root, 1, 200, 0).then((there) => there && (root.style.opacity = ''))
    }
    return () => {
      over.abort()
      big.style.opacity = ''
      // Back: from the large photo, or from the copy that still stands for it
      if (!now && !still() && loaded(big)) now = { id, copy: copyPhoto(big, largePlace(place, big.naturalWidth, big.naturalHeight), { z: LAYER }), landed: true, left: true }
      const mine = now
      if (!mine) return
      mine.left = true
      // Another screen than the list has come: gone before anything is drawn (React's double start in development takes it up again)
      queueMicrotask(() => now === mine && mine.left && drop())
    }
  }, [id, page])
  // The large photo's own place again: empty until it is loaded, as without the copy
  useNoCopyOutOfSight(() => page.current?.querySelector<HTMLElement>('[data-large] img')?.style.removeProperty('opacity'))
  return { tooSoon: () => performance.now() < until.current }
}

/** On the list: the large photo that has just gone goes back into its tile; or fades, when it wasn't there yet or the tile has gone. */
export function useReturningPhoto(): void {
  useNoCopyOutOfSight()
  useLayoutEffect(() => {
    const mine = now
    if (!mine?.left) return
    now = null
    const { copy } = mine
    returning = copy
    const gone = () => returning === copy && (returning = null)
    const tile = document.getElementById(`photo-${mine.id}`)
    const img = tile?.querySelector('img')
    const place = mine.landed && !still() && img ? tilePlace(img) : null
    if (!tile || !place) {
      void copy.fade(PHOTO.awayMs).then(gone)
      return
    }
    // What is written on the tile comes when the photo is in its place
    const words = Array.from(tile.querySelectorAll<HTMLElement>(':scope > span'))
    for (const w of words) void move(w, { opacity: '0' }, 0)
    copy.follow()
    void copy.to(place, PHOTO.backMs, { ease: EASE_IN }).then(() => {
      copy.drop()
      gone()
      for (const w of words) void fade(w, 1, 120).then((there) => there && (w.style.opacity = ''))
    })
  }, [])
  // Left for another screen meanwhile
  useEffect(() => () => {
    returning?.drop()
    returning = null
  }, [])
}
