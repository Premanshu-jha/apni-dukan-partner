import { useQuery } from '@tanstack/react-query'
import { walkInPricing } from '../../api/pro'
import { salonKeys, setupApi } from '../../api/salon'
import type { PhoneTimes } from '../../api/types'
import { addDays, hhmmIst } from '../../lib/ist'

/** The furthest a salon can take online bookings (backend SalonRequests: 1 to 30 days ahead). */
const MOST_DAYS_AHEAD = 30

/**
 * Whether this later day can be booked by phone: as many days ahead as customers can book online (the owner's setting). Not yet read,
 * or not readable: yes, so that the buttons don't move under the finger (the server checks the day). A server from before "Booked by
 * phone": no. It is read only once a later day is looked at.
 */
export function usePhoneBookable(date: string, today: string, mayAdd: boolean): boolean {
  const asks = mayAdd && date > today && date <= addDays(today, MOST_DAYS_AHEAD)
  const settings = useQuery({ queryKey: salonKeys.settings, queryFn: setupApi.settings, enabled: asks, staleTime: 5 * 60_000 })
  // The form's own first read (WalkIn), so it is there when the form opens
  const prices = useQuery({ queryKey: [...salonKeys.walkInPrices, 'now', ''], queryFn: () => walkInPricing(null, undefined), enabled: asks, staleTime: 5 * 60_000, retry: false })
  if (!asks || (prices.data && prices.data.loyaltyCounts === undefined)) return false
  return date <= addDays(today, settings.data?.maxDaysAhead ?? MOST_DAYS_AHEAD)
}

/** Who does it: one person, or whoever is free. */
export type PhoneWho = string | null

type Person = PhoneTimes['people'][number]

/** The times to pick from: that person's, or everybody's together. */
export function startsOf(people: Person[], who: PhoneWho): string[] {
  const starts = people.filter((p) => who === null || p.staffId === who).flatMap((p) => p.starts)
  return [...new Set(starts)].sort()
}

/**
 * Who gets this time: the person picked; or, of those free then, the one with the most free times that day (the emptiest day). `now`: who it was a moment ago, kept while
 * still free, so that the name on the button doesn't change by itself.
 */
export function personFor(people: Person[], who: PhoneWho, start: string | null, now?: string): Person | null {
  if (start === null) return null
  const free = people.filter((p) => (who === null || p.staffId === who) && p.starts.includes(start))
  const same = free.find((p) => p.staffId === now)
  if (same) return same
  return free.reduce<Person | null>((best, p) => (best === null || p.starts.length > best.starts.length ? p : best), null)
}

/** The day in three parts, so that "about five" is found without reading forty times. Empty parts are left out. */
export function byPart(starts: string[]): { part: 'morning' | 'afternoon' | 'evening'; starts: string[] }[] {
  const part = (s: string) => (hhmmIst(s) < '12:00' ? 'morning' : hhmmIst(s) < '17:00' ? 'afternoon' : 'evening')
  return (['morning', 'afternoon', 'evening'] as const)
    .map((p) => ({ part: p, starts: starts.filter((s) => part(s) === p) }))
    .filter((p) => p.starts.length > 0)
}
