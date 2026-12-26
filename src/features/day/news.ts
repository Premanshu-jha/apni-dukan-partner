/**
 * What may stand above the day's bookings on Today, the most pressing first. Only one shows at a time: the bookings are what the
 * screen is for. Beside it only the booking alerts, while they are off (a missed booking costs money; missed news doesn't).
 * One exception: the number and the subscription each stop bookings by themselves, so neither hides the other (stopsBookings).
 */
export const NEWS = [
  /** A customer stands outside and can't find the salon: minutes count */
  'lost',
  /** No number customers can call: new online bookings are off */
  'numberOff',
  /** Her salon can't be found or paid for: the subscription */
  'subscription',
  /** Our team asks whether a price is typed wrong */
  'price',
  /** The day it is approved */
  'approved',
  /** A needed setup step: nobody can book without it */
  'setup',
  /** Our team asked for a fix */
  'fix',
  /** A barber waits for an answer about leave */
  'leave',
  /** Which number can customers call? (with the day bookings stop without one) */
  'number',
  /** "Levels are gone" */
  'levels',
  /** Our team looks at new photos: nothing to do */
  'recheck',
  /** The first-time tips: a day without news */
  'tips',
  /** The setup card's steps that are only good to do */
  'steps',
] as const
export type News = (typeof NEWS)[number]

/** The one to show now; null: a calm day, with room for a growth card. */
export function newsNow(has: Partial<Record<News, boolean>>): News | null {
  return NEWS.find((n) => has[n]) ?? null
}

/**
 * With something to do about both the number and the subscription, both show: the one that stops online bookings soonest first (off
 * already: 0; on no day we know of: Infinity). At the same moment the number: without it, a payment brings no booking.
 */
export function stopsBookings(number: { off: boolean; stopsOn: string | null }, sub: { state: string; enforced: boolean; hiddenFrom: string | null }): ['number' | 'subscription', 'number' | 'subscription'] {
  const byNumber = number.off ? 0 : number.stopsOn ? Date.parse(`${number.stopsOn}T00:00:00+05:30`) : Infinity
  const bySub = !sub.enforced ? Infinity : sub.state === 'HIDDEN' ? 0 : sub.hiddenFrom ? Date.parse(sub.hiddenFrom) : Infinity
  return bySub < byNumber ? ['subscription', 'number'] : ['number', 'subscription']
}
