import type { ReactNode } from 'react'
import { useT } from '../i18n'

/**
 * What stands on a screen while it is read for the first time, in the size of what comes, so that little jumps (motion/ShapesSwap.tsx
 * crosses them). Heights are in rem and grow with the text.
 */
const GREY = 'block animate-pulse bg-raised motion-reduce:animate-none'

/** Said once to a screen reader; the shapes themselves are hidden from it. */
function LoadingSaid() {
  const t = useT()
  return (
    <span role="status" className="sr-only">
      {t('common.loading')}
    </span>
  )
}

/** Four bookings as they stand on the day and in the lists: the times on the left, who and what beside them. */
function BookingCards() {
  return [0, 1, 2, 3].map((i) => (
    <span key={i} className="flex h-[7.375rem] gap-3 rounded-2xl border border-line bg-surface p-3">
      <span className="flex w-[4.5rem] shrink-0 flex-col gap-2 pt-1">
        <span className={`${GREY} h-3.5 w-14 rounded`} />
        <span className={`${GREY} h-3 w-12 rounded`} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-3 pt-1">
        <span className="flex justify-between gap-3">
          <span className={`${GREY} h-4 w-1/2 rounded`} />
          <span className={`${GREY} h-4 w-1/4 rounded-full`} />
        </span>
        <span className={`${GREY} h-3.5 w-4/5 rounded`} />
        <span className={`${GREY} h-3.5 w-1/4 rounded`} />
      </span>
    </span>
  ))
}

/** A button that isn't there yet, as wide and as tall as its words make it in this language. They are only drawn, unseen. */
export function ButtonShape({ words, small, className }: { words: string; small?: string; className: string }) {
  return (
    <span className={`${GREY} flex! items-center justify-center rounded-xl border border-transparent text-center text-base text-transparent! select-none ${className}`}>
      <span className="m-glyph min-w-0 whitespace-normal!" data-ch={words} />
      {small && <span className="m-glyph text-xs whitespace-normal!" data-ch={small} />}
    </span>
  )
}

/** Today: fills what is left of the room kept above the day. Nothing left: it takes no gap either. */
export function AboveShape() {
  return (
    <span aria-hidden data-above-shape className="relative block min-h-0 flex-1 not-first:-mt-4 [&:not(:first-child)>span]:top-4">
      <span className={`${GREY} absolute inset-0 rounded-2xl`} />
    </span>
  )
}

/** Today: the barbers' names (`names`), the row with + Walk-in (`actions`), then the bookings. */
export function DayShapes({ names = true, actions }: { names?: boolean; actions?: ReactNode }) {
  return (
    <>
      <LoadingSaid />
      <span aria-hidden className="flex flex-col gap-4">
        {names && <span className={`${GREY} h-12 rounded-xl`} />}
        {actions}
        <span className="flex flex-col gap-2">
          <BookingCards />
        </span>
      </span>
    </>
  )
}

/** Coming up and History: how many, a day, its bookings. `total`: History's card above them. */
export function BookingsShapes({ total = false }: { total?: boolean }) {
  return (
    <>
      <LoadingSaid />
      <span aria-hidden className="flex flex-col gap-3">
        {total && <span className={`${GREY} mb-1 h-[7.75rem] rounded-2xl`} />}
        <span className={`${GREY} h-3.5 w-2/5 rounded`} />
        <span className="flex flex-col gap-2">
          <span className={`${GREY} h-3.5 w-1/5 rounded`} />
          <BookingCards />
        </span>
      </span>
    </>
  )
}

/** Dashboard: two cards, the second with a graph. */
export function DashboardShapes() {
  return (
    <>
      <LoadingSaid />
      <span aria-hidden className="flex flex-col gap-4">
        <span className="flex h-[25.4rem] flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
          <span className={`${GREY} h-5 w-1/2 rounded`} />
          <span className={`${GREY} h-10 w-1/4 rounded`} />
          <span className={`${GREY} h-4 w-4/5 rounded`} />
          <span className={`${GREY} h-4 w-3/5 rounded`} />
        </span>
        <span className="flex h-[31.7rem] flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
          <span className={`${GREY} h-5 w-2/5 rounded`} />
          <span className={`${GREY} h-4 w-4/5 rounded`} />
          <span className={`${GREY} min-h-0 flex-1 rounded-xl`} />
        </span>
      </span>
    </>
  )
}
