import { ApiError } from '../../api/errors'
import { useSession } from '../../store/session'

/** A request that hangs doesn't hold the next one for ever. That one then goes with what the person saw, and is refused if he was changed. */
export const TURN_MS = 30_000

/** The changes of each barber on their way, one after the other; and to which version each of them brought him, by the version before it. */
const turns = new Map<string, { last: Promise<unknown>; own: Map<number, number> }>()

/**
 * A change of this barber, after the one before it. It goes with the version this person was looking at when he tapped (`seen`), moved on
 * only by his own changes before it: two different saves right after each other don't refuse each other ("Someone changed this page"),
 * and a change by somebody else is refused as always, also when the barbers were read again while this one waited.
 * @param checked  the server looks at the version. Else its answer may hold somebody else's change too, and moves nothing on
 */
export function inTurn<T extends { version: number }>(id: string, seen: number, change: (version: number) => Promise<T>, checked: boolean): Promise<T> {
  const turn = turns.get(id) ?? { last: Promise.resolve(), own: new Map<number, number>() }
  const { generation } = useSession.getState()
  let timer: ReturnType<typeof setTimeout>
  const mine = Promise.race([turn.last, new Promise((r) => (timer = setTimeout(r, TURN_MS)))]).then(async () => {
    clearTimeout(timer)
    // Signed out while it waited: never sent as the next person
    if (useSession.getState().generation !== generation) throw ApiError.network()
    let version = seen
    while (turn.own.has(version)) version = turn.own.get(version)!
    const saved = await change(version)
    if (checked && saved.version !== version) turn.own.set(version, saved.version)
    return saved
  })
  turn.last = mine.catch(() => {})
  turns.set(id, turn)
  const { last } = turn
  void last.then(() => turn.last === last && turns.delete(id))
  return mine
}
