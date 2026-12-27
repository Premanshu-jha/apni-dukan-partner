import type { PhoneTimes } from '../../api/types'
import { hhmmIst } from '../../lib/ist'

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
