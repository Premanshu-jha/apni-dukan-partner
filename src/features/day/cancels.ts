import { useSyncExternalStore } from 'react'
import { noAnswer } from '../../api/errors'
import { dayApi } from '../../api/salon'
import type { Appointment, DayView } from '../../api/types'
import { dateOfIst } from '../../lib/ist'
import { useSession } from '../../store/session'
import { cameLate } from './status'

/** The step of the booking's sheet it was sent from: there it is again when the booking is opened again. */
export type CancelStep = 'menu' | 'cancel' | 'cancelAsk'

interface Cancel {
  a: Appointment
  reason: string
  step: CancelStep
  /** Who sent it: nobody else finds it */
  userId: string | null
}
export interface FailedCancel extends Cancel {
  error: unknown
}
/** "Pause bookings" that failed with its question closed. */
export interface FailedPause {
  a: null
  error: unknown
  userId: string | null
}

/**
 * Cancels on their way, whatever became of the sheet they were sent from: the same booking opened again shows that it is still being
 * sent, and a second one never goes out. One that fails with nobody looking at it is kept, with its reason, until it is told
 * (CancelFailed.tsx); a failed pause the same way. All of it belongs to the person who sent it, and a sign-out empties it, also of an
 * answer that comes later.
 */
const going = new Map<string, Cancel & { answer: Promise<unknown> }>()
/** The bookings whose sheet is open ('': the pause's question): it says itself what became of it */
const looking = new Map<string, number>()
let failed: readonly (FailedCancel | FailedPause)[] = []
const heard = new Set<() => void>()
/** Goes up with every sign-out */
let signIns = 0

const me = () => useSession.getState().user?.id ?? null

function setFailed(next: typeof failed) {
  failed = next
  heard.forEach((h) => h())
}

/** Signing out: nothing of it is for the next person. */
export function forgetCancels(): void {
  signIns++
  going.clear()
  if (failed.length) setFailed([])
}

/** No answer came, so it may have been done all the same: the day says it. Not readable either: not known. */
const cancelledAfterAll = async (a: Appointment): Promise<boolean> => {
  const day = await dayApi.day(dateOfIst(a.startsAt)).catch(() => null)
  return isCancelled(day, a.id)
}
/** Not a late customer added as a walk-in: closed with that status too, but nobody told them anything. */
const isCancelled = (day: DayView | null, id: string) => day?.barbers?.some((c) => c.appointments.some((x) => x.id === id && x.status === 'CANCELLED_BY_SALON' && !cameLate(x))) ?? false

/** Sends it; one on its way already is that one. */
export function sendCancel(a: Appointment, reason: string, step: CancelStep): Promise<unknown> {
  const now = cancelGoing(a.id)
  if (now) return now.answer
  forgetFailed(a.id)
  const from = signIns
  const send = async () => {
    try {
      await dayApi.cancel(a.id, reason)
    } catch (error) {
      // (signed out meanwhile: nothing is read or kept for whoever is here now)
      if (from !== signIns) throw error
      if (noAnswer(error) && (await cancelledAfterAll(a))) return
      if (from === signIns && !looking.get(a.id)) setFailed([...failed, { a, reason, step, error, userId: mine.userId }])
      throw error
    } finally {
      if (going.get(a.id) === mine) going.delete(a.id)
    }
  }
  const mine: Cancel & { answer: Promise<unknown> } = { a, reason, step, userId: me(), answer: Promise.resolve() }
  going.set(a.id, mine)
  mine.answer = send()
  return mine.answer
}

/** This person's own, on its way. */
export function cancelGoing(id: string) {
  const c = going.get(id)
  return c && c.userId === me() ? c : null
}
/** This person's own, failed and not told yet. */
export const cancelFailed = (id: string): FailedCancel | null => failed.find((f): f is FailedCancel => f.a?.id === id && f.userId === me()) ?? null

/** Told, or put away. null: the pause. */
export function forgetFailed(id: string | null): void {
  if (failed.some((f) => (f.a?.id ?? null) === id)) setFailed(failed.filter((f) => (f.a?.id ?? null) !== id))
}

/** A day just read: what it says is cancelled didn't fail after all. */
export function settleFailed(day: DayView): void {
  for (const f of failed) if (f.a && isCancelled(day, f.a.id)) forgetFailed(f.a.id)
}

/** While its sheet is open (null: the pause's question); answers what to do when it closes. */
export function lookAtCancel(of: string | null): () => void {
  const id = of ?? ''
  looking.set(id, (looking.get(id) ?? 0) + 1)
  return () => void looking.set(id, looking.get(id)! - 1)
}

/** A pause is being sent, by this person: whether they signed out since, whether its question has closed, and how to keep its failure then. */
export function pauseSent(): { gone: () => boolean; closed: () => boolean; keep: (error: unknown) => void } {
  const [from, userId] = [signIns, me()]
  const closed = () => from === signIns && !looking.get('')
  return { gone: () => from !== signIns, closed, keep: (error) => closed() && setFailed([...failed.filter((f) => f.a), { a: null, error, userId }]) }
}

/** What failed with its sheet closed, of the person signed in now. */
export function useFailed(): (FailedCancel | FailedPause)[] {
  const all = useSyncExternalStore(
    (h) => {
      heard.add(h)
      return () => void heard.delete(h)
    },
    () => failed,
  )
  const person = useSession((s) => (s.status === 'signedIn' ? (s.user?.id ?? null) : null))
  return all.filter((f) => person !== null && f.userId === person)
}
