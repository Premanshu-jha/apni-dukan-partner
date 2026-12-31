import type { DayView } from '../../api/types'
import { aboveLook, dayLook, forgetDayLook, noteAbove, noteDay } from './lastDay'

const day = (walkIns = true) => ({ date: '2026-12-23', barbers: [], myStaffId: null, mayAddWalkIns: walkIns }) as unknown as DayView
beforeEach(() => forgetDayLook())

it('what stood above the day is kept beside the day, and a day read again keeps it', () => {
  noteDay('u1', day())
  expect(aboveLook('u1')).toBeNull()
  noteAbove('u1', { height: 138, walkInFirst: true })
  noteDay('u1', day(false))
  expect([aboveLook('u1'), dayLook('u1')]).toEqual([{ height: 138, walkInFirst: true }, { walkIn: false, names: false }])
  // Nothing stood there: no room is kept
  noteAbove('u1', { height: 0, walkInFirst: false })
  expect(aboveLook('u1')).toBeNull()
})

it('it is one person’s: nobody else finds it, and measured after the sign-out nothing is written', () => {
  noteDay('u1', day())
  noteAbove('u1', { height: 138, walkInFirst: true })
  expect(aboveLook('u2')).toBeNull()
  noteAbove('u2', { height: 50, walkInFirst: false })
  expect(aboveLook('u1')?.height).toBe(138)
  forgetDayLook()
  noteAbove('u1', { height: 138, walkInFirst: true })
  expect(localStorage.getItem('adp.dayLook')).toBeNull()
  // The next person on this phone begins with nothing
  noteDay('u2', day())
  expect(aboveLook('u2')).toBeNull()
})
