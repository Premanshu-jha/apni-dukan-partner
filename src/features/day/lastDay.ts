import type { DayView } from '../../api/types'
import { storage } from '../../lib/storage'

/** How this person's day looked when it was last read on this phone, so that the shapes of the next first read stand where it will. */
interface Look {
  /** They may add walk-ins */
  walkIn: boolean
  /** More than one barber: a row with their names */
  names: boolean
}
/** What stood above the day then (its news, the alerts line, the day at a glance). */
export interface Above {
  height: number
  /** + Walk-in came before the day's own row */
  walkInFirst: boolean
}
type Kept = Look & { userId: string; above?: Above }
const KEY = 'adp.dayLook'

export function noteDay(userId: string | null, day: DayView): void {
  if (!userId || !day.barbers) return
  const look: Look = { walkIn: day.mayAddWalkIns ?? true, names: day.barbers.length > 1 }
  const above = aboveLook(userId)
  if (JSON.stringify(look) !== JSON.stringify(dayLook(userId))) storage.setJson(KEY, { userId, ...look, ...(above && { above }) })
}

/** Only beside a day of the same person: nothing is written after the sign-out. */
export function noteAbove(userId: string | null, above: Above): void {
  const kept = storage.getJson<Kept>(KEY)
  if (kept && kept.userId === userId && JSON.stringify(above) !== JSON.stringify(kept.above)) storage.setJson(KEY, { ...kept, above })
}

export function aboveLook(userId: string | null): Above | null {
  const kept = storage.getJson<Kept>(KEY)
  const height = kept?.above?.height
  return kept && kept.userId === userId && typeof height === 'number' && height > 0 ? { height, walkInFirst: kept.above!.walkInFirst === true } : null
}

/** Signing out: it is about the person who was signed in. */
export const forgetDayLook = (): void => storage.remove(KEY)

/** null: not read on this phone yet. */
export function dayLook(userId: string | null): Look | null {
  const kept = storage.getJson<Kept>(KEY)
  return kept && kept.userId === userId ? { walkIn: kept.walkIn === true, names: kept.names === true } : null
}
