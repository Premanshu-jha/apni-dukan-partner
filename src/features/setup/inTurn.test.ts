import { useSession } from '../../store/session'
import { inTurn, TURN_MS } from './inTurn'

/** One barber on the server: a change with an old version is refused; somebody else may change him at any time. */
function server() {
  const ravi = { version: 0 }
  const sent: number[] = []
  const save = (version: number) => {
    sent.push(version)
    return version === ravi.version ? Promise.resolve({ version: ++ravi.version }) : Promise.reject(new Error('STAFF_CHANGED'))
  }
  return { sent, save, others: () => void ravi.version++ }
}
const end = (p: Promise<unknown>) => p.then(() => 'saved', (e: Error) => e.message)

it('three saves tapped on the same page: each goes with the version the one before gave', async () => {
  const s = server()
  expect(await Promise.all([0, 0, 0].map((seen) => end(inTurn('st1', seen, s.save, true))))).toEqual(['saved', 'saved', 'saved'])
  expect(s.sent).toEqual([0, 1, 2])
})

it('somebody else changes him after the first one: the second is refused', async () => {
  const s = server()
  const first = end(inTurn('st1', 0, (v) => s.save(v).finally(s.others), true))
  expect(await Promise.all([first, end(inTurn('st1', 0, s.save, true))])).toEqual(['saved', 'STAFF_CHANGED'])
  expect(s.sent).toEqual([0, 1])
})

it('a photo goes whatever the version is, so its answer may hold somebody else’s change: it moves nothing on', async () => {
  const s = server()
  s.others()
  const photo = end(inTurn('st1', 0, () => s.save(1), false))
  expect(await Promise.all([photo, end(inTurn('st1', 0, s.save, true))])).toEqual(['saved', 'STAFF_CHANGED'])
})

it('one that hangs lets the next one go after a while', async () => {
  vi.useFakeTimers()
  const s = server()
  void inTurn('st1', 0, () => new Promise<never>(() => {}), true)
  const second = end(inTurn('st1', 0, s.save, true))
  await vi.advanceTimersByTimeAsync(TURN_MS - 1)
  expect(s.sent).toEqual([])
  await vi.advanceTimersByTimeAsync(1)
  expect(await second).toBe('saved')
  vi.useRealTimers()
})

it('signed out while one waits: it is never sent as the next person', async () => {
  const s = server()
  let answer!: () => void
  const first = end(inTurn('st1', 0, () => new Promise<{ version: number }>((r) => (answer = () => r({ version: 1 }))), true))
  const second = end(inTurn('st1', 0, s.save, true))
  await Promise.resolve()
  await Promise.resolve()
  useSession.getState().signOut()
  answer()
  await Promise.all([first, second])
  expect(s.sent).toEqual([])
})
