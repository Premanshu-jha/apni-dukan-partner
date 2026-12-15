/**
 * Every e2e test runs at 11 am India time on today's date, and the clock then runs on as normal: in the test, in the
 * fake backend (mockApi.ts and helpers.ts load this file first) and on the page (helpers.ts adds pinClock to every
 * browser context). So nothing depends on the hour the suite runs at: salon hours end at 8 pm, and "now + 90 minutes"
 * is tomorrow after 10:30 pm. A test that needs another time sets it itself with page.clock.
 */
const RealDate = Date
const IST_MS = 5.5 * 3_600_000
const realNow = RealDate.now()
const today = new RealDate(realNow + IST_MS)

/** How far this worker's clock is moved: to 11:00 India time today. */
export const CLOCK_OFFSET_MS =
  RealDate.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 11, 0) - IST_MS - realNow

class PinnedDate extends RealDate {
  constructor(...args: unknown[]) {
    if (args.length === 0) super(RealDate.now() + CLOCK_OFFSET_MS)
    else super(...(args as [number]))
  }
  static now(): number {
    return RealDate.now() + CLOCK_OFFSET_MS
  }
  // Dates made before this file ran, or by Node itself, are still dates
  static [Symbol.hasInstance](value: unknown): boolean {
    return value instanceof RealDate
  }
}
globalThis.Date = PinnedDate as unknown as DateConstructor

/** The same clock on a page, before anything on it runs (context.addInitScript(pinClock, CLOCK_OFFSET_MS)). */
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
