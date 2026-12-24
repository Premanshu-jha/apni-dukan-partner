import { isApiError } from './errors'

/**
 * Sends an invitation with the owner's walk-in choice. A backend from before it refuses the field it doesn't know (400
 * UNKNOWN_FIELD): the invitation then goes without, and access is given in Team after they joined, as before.
 */
export async function withWalkIns<T>(walkIns: boolean | undefined, send: (extra: { walkIns?: boolean }) => Promise<T>): Promise<T> {
  if (walkIns === undefined) return send({})
  try {
    return await send({ walkIns })
  } catch (e) {
    if (isApiError(e, 'UNKNOWN_FIELD') && e.details.field === 'walkIns') return send({})
    throw e
  }
}
