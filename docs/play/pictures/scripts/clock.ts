/**
 * The pictures' clock: always 11 am India time on Wednesday 6 January 2027, for the sample data, the fake backend and the
 * page, so every run gives the same pictures. Copied over e2e/clock.ts in the capture build only (run.sh).
 */
const RealDate = Date
export const CLOCK_OFFSET_MS = RealDate.UTC(2027, 0, 6, 5, 30) - RealDate.now()

class PinnedDate extends RealDate {
  constructor(...args: unknown[]) {
    if (args.length === 0) super(RealDate.now() + CLOCK_OFFSET_MS)
    else super(...(args as [number]))
  }
  static now(): number {
    return RealDate.now() + CLOCK_OFFSET_MS
  }
  static [Symbol.hasInstance](value: unknown): boolean {
    return value instanceof RealDate
  }
}
globalThis.Date = PinnedDate as unknown as DateConstructor

/** The same clock on a page, before anything on it runs. */
export function pinClock(offset: number) {
  const R = Date
  class D extends R {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(R.now() + offset)
      else super(...(args as [number]))
    }
    static now(): number {
      return R.now() + offset
    }
    static [Symbol.hasInstance](value: unknown): boolean {
      return value instanceof R
    }
  }
  ;(window as unknown as { Date: DateConstructor }).Date = D as unknown as DateConstructor
}
