import type { Appointment, BarberColumn } from '../../api/types'
import { freeFor, whoCanTake } from './giveAway'

const at = (hhmm: string) => `2026-12-23T${hhmm}:00+05:30`
const a = { id: 'a', staffId: 'lakshmi', requestedStaffId: 'lakshmi', startsAt: at('17:00'), endsAt: at('17:30') } as Appointment
const busy = (from: string, to: string, status = 'CONFIRMED') => ({ id: from, status, startsAt: at(from), endsAt: at(to) }) as Appointment
const who = (staffId: string, over: Partial<BarberColumn> = {}): BarberColumn => ({ staffId, name: staffId, hours: [{ start: '10:00', end: '20:00' }], appointments: [], ...over })

it('free: at work for all of it, with nothing else then; what ends as it starts, or was cancelled, is no matter', () => {
  expect(freeFor(a, who('x'))).toBe(true)
  expect(freeFor(a, who('x', { appointments: [busy('16:30', '17:00'), busy('17:30', '18:00'), busy('17:00', '17:30', 'CANCELLED_BY_SALON')] }))).toBe(true)
  expect(freeFor(a, who('x', { appointments: [busy('16:45', '17:05')] }))).toBe(false)
  expect(freeFor(a, who('x', { appointments: [busy('00:00', '23:59', 'BLOCKED')] }))).toBe(false)
  expect(freeFor(a, who('x', { hours: [{ start: '10:00', end: '17:15' }] }))).toBe(false)
  expect(freeFor(a, who('x', { hours: [{ start: '10:00', end: '13:00' }, { start: '17:00', end: '00:00' }] }))).toBe(true)
  expect(freeFor(a, who('x', { hours: [] }))).toBe(false)
})

it('women first; the one the customer asked for needs no asking, even when "Woman" was taken off; everybody else does', () => {
  const given = { ...a, staffId: 'fatima' } as Appointment
  const { women, askFirst } = whoCanTake(given, [who('ravi', { woman: false }), who('lakshmi', { woman: false }), who('asha', { woman: true }), who('old')])
  expect(women.map((b) => b.staffId)).toEqual(['lakshmi', 'asha'])
  expect(askFirst.map((b) => b.staffId)).toEqual(['ravi', 'old'])
})
