import { isApiError } from '../../api/errors'
import { dayApi } from '../../api/salon'

/** What "Add as walk-in" on a late booking fills in on New walk-in (the history entry's state, `walkInFrom`). */
export interface WalkInFrom {
  services: string[]
  staffId: string
  /** The name written down for somebody who phoned, and came late */
  name?: string
  /** The missed online booking: added with the walk-in, it no longer counts as missed. */
  lateBookingId?: string
}

/** Read back carefully: a history entry can hold anything. */
export function readWalkInFrom(state: unknown): WalkInFrom | null {
  const from = (state as { walkInFrom?: Partial<WalkInFrom> } | null)?.walkInFrom
  if (!from || !Array.isArray(from.services) || typeof from.staffId !== 'string') return null
  return {
    services: from.services.filter((s) => typeof s === 'string'),
    staffId: from.staffId,
    ...(typeof from.name === 'string' ? { name: from.name } : {}),
    ...(typeof from.lateBookingId === 'string' ? { lateBookingId: from.lateBookingId } : {}),
  }
}

type WalkInBody = Parameters<typeof dayApi.addWalkIn>[1]

/**
 * Adds the walk-in, naming the missed booking it is for. A backend from before that refuses the field it doesn't know
 * (400 UNKNOWN_FIELD) and has added nothing: the walk-in then goes without, as before.
 */
export async function addWalkInFor(lateBookingId: string | undefined, key: string, body: WalkInBody) {
  if (!lateBookingId) return dayApi.addWalkIn(key, body)
  try {
    return await dayApi.addWalkIn(key, { ...body, lateBookingId })
  } catch (e) {
    if (isApiError(e, 'UNKNOWN_FIELD') && e.details.field === 'lateBookingId') return dayApi.addWalkIn(key, body)
    throw e
  }
}
