import type { Appointment, BarberColumn } from '../../api/types'
import { dateOfIst, istInstant } from '../../lib/ist'

const HOLDS = ['CONFIRMED', 'IN_SERVICE', 'BLOCKED']
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/**
 * Free for the whole of this booking, as the day on screen has it: at work then, with nothing else in that time. The server looks
 * again when it is given (409 BARBER_BUSY); this keeps her from asking a customer about somebody who can't.
 */
export function freeFor(a: Pick<Appointment, 'id' | 'startsAt' | 'endsAt'>, b: BarberColumn): boolean {
  const from = Date.parse(a.startsAt)
  const to = Date.parse(a.endsAt)
  const midnight = Date.parse(istInstant(dateOfIst(a.startsAt), '00:00'))
  const works = b.hours.some((h) => {
    const start = midnight + minutes(h.start) * 60_000
    const end = midnight + (minutes(h.end) || 24 * 60) * 60_000
    return start <= from && to <= end
  })
  return works && !b.appointments.some((x) => x.id !== a.id && HOLDS.includes(x.status) && Date.parse(x.startsAt) < to && Date.parse(x.endsAt) > from)
}

/**
 * Who can take a booking whose customer chose a woman (the server's rule): the women first, with the one the customer asked for; anybody
 * else only once the customer has said yes.
 */
export function whoCanTake(a: Appointment, able: BarberColumn[]): { women: BarberColumn[]; askFirst: BarberColumn[] } {
  const free = able.filter((b) => freeFor(a, b))
  const noAsking = (b: BarberColumn) => b.woman === true || b.staffId === a.requestedStaffId
  return { women: free.filter(noAsking), askFirst: free.filter((b) => !noAsking(b)) }
}
