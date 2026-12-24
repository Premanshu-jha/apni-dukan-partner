/** What "Add as walk-in" on a late booking fills in on New walk-in (the history entry's state, `walkInFrom`). */
export interface WalkInFrom {
  services: string[]
  staffId: string
}

/** Read back carefully: a history entry can hold anything. */
export function readWalkInFrom(state: unknown): WalkInFrom | null {
  const from = (state as { walkInFrom?: Partial<WalkInFrom> } | null)?.walkInFrom
  if (!from || !Array.isArray(from.services) || typeof from.staffId !== 'string') return null
  return { services: from.services.filter((s) => typeof s === 'string'), staffId: from.staffId }
}
