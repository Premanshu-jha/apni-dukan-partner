import { resetLanguageForTests, setLanguage } from '../../i18n'
import { checkAsk, lastOutcome } from './AskLeave'
import type { LeaveRequest, WeekBarber } from '../../api/roster'
import { barberLine, busyLine, mondayOf, shortDay, weekName, weekRange } from './week'

describe('Barbers’ week: weeks start Monday (India dates)', () => {
  beforeEach(() => resetLanguageForTests())

  it('mondayOf: a Monday is itself, a Sunday belongs to the Monday before; across a month and a year', () => {
    expect(mondayOf('2026-12-14')).toBe('2026-12-14') // Monday
    expect(mondayOf('2026-12-17')).toBe('2026-12-14') // Thursday (the design's today)
    expect(mondayOf('2026-12-20')).toBe('2026-12-14') // Sunday: still the week of the 14th
    expect(mondayOf('2026-12-21')).toBe('2026-12-21') // the next Monday, from 00:00
    expect(mondayOf('2027-01-03')).toBe('2026-12-28') // a Sunday in the new year: the week began in December
    expect(mondayOf('2027-03-01')).toBe('2027-03-01')
    expect(mondayOf('2028-02-29')).toBe('2028-02-28') // a leap day (Tuesday)
  })

  it('names this, last and next week; any other week has only its dates', () => {
    expect(weekName('2026-12-14', '2026-12-14')).toBe('This week')
    expect(weekName('2026-12-07', '2026-12-14')).toBe('Last week')
    expect(weekName('2026-12-21', '2026-12-14')).toBe('Next week')
    expect(weekName('2026-11-30', '2026-12-14')).toBeNull()
  })

  it('the range shows both ends with their month (24: "28 Dec – 3 Jan")', () => {
    expect(weekRange({ monday: '2026-12-14', sunday: '2026-12-20' })).toBe('Mon 14 Dec – Sun 20 Dec')
    expect(weekRange({ monday: '2026-12-28', sunday: '2027-01-03' })).toBe('Mon 28 Dec – Sun 3 Jan')
    expect(shortDay('2026-09-21')).toBe('Mon 21 Sep')
  })

  it('the busy line: the full day name, the times, plural by how many work', () => {
    expect(busyLine({ day: 'SATURDAY', from: '17:00', to: '19:00', working: 2, total: 3 })).toBe(
      'Saturday 5:00\u00a0PM–7:00\u00a0PM is your busiest time. Only 2 of your 3 staff work then.',
    )
    expect(busyLine({ day: 'SUNDAY', from: '10:00', to: '12:30', working: 1, total: 4 })).toBe(
      'Sunday 10:00\u00a0AM–12:30\u00a0PM is your busiest time. Only 1 of your 4 staff works then.',
    )
    expect(busyLine(null)).toBeNull()
  })

  const b = (over: Partial<WeekBarber>): WeekBarber => ({ staffId: 's', name: 'Raju', hours: [{ from: '10:00', to: '20:00' }], off: false, leave: false, breaks: 0, ...over })

  it('a barber’s line: leave before off; two shifts as two times; breaks; a past week only leave and breaks', () => {
    expect(barberLine(b({ leave: true, off: true }), false)).toEqual({ kind: 'leave' })
    expect(barberLine(b({ off: true, hours: [] }), false)).toEqual({ kind: 'off' })
    expect(barberLine(b({ hours: [{ from: '10:00', to: '14:00' }, { from: '17:00', to: '21:00' }], breaks: 2 }), false)).toEqual({
      kind: 'work', times: ['10:00\u00a0AM–2:00\u00a0PM', '5:00\u00a0PM–9:00\u00a0PM'], breaks: 2,
    })
    expect(barberLine(b({ hours: null, breaks: 1 }), true)).toEqual({ kind: 'work', times: [], breaks: 1 })
    // A past week doesn't know who was off (no history of weekly hours): only leave and breaks
    expect(barberLine(b({ off: true, hours: null }), true)).toEqual({ kind: 'work', times: [], breaks: 0 })
    // As api.md sends a past week: off and hours null
    expect(barberLine(b({ off: null, hours: null, breaks: 2 }), true)).toEqual({ kind: 'work', times: [], breaks: 2 })
    expect(barberLine(b({ off: true, leave: true, hours: null }), true)).toEqual({ kind: 'leave' })
  })

  it('Telugu and Hindi: the app’s own day names and times', async () => {
    await setLanguage('te')
    expect(busyLine({ day: 'SATURDAY', from: '17:00', to: '19:00', working: 2, total: 3 })).not.toContain('{')
    expect(weekName('2026-12-14', '2026-12-14')).not.toBe('This week')
    await setLanguage('hi')
    expect(weekRange({ monday: '2026-12-14', sunday: '2026-12-20' })).not.toContain('Dec')
  })
})

describe('Ask for leave: the form’s checks and the last answer', () => {
  beforeEach(() => resetLanguageForTests())
  const today = '2026-12-17'

  it('two dates, the last not before the first, at most 30 days, not in the past', () => {
    expect(checkAsk('2026-12-24', '2026-12-26', today)).toBeNull()
    expect(checkAsk(today, today, today)).toBeNull()
    expect(checkAsk('2026-12-24', '2027-01-22', today)).toBeNull() // 30 days
    expect(checkAsk('2026-12-24', '2027-01-23', today)).toEqual({ field: 'to', error: 'Leave can be at most 30 days at a time.' })
    expect(checkAsk('2026-12-24', '2026-12-23', today)?.field).toBe('to')
    expect(checkAsk('2026-12-16', '2026-12-18', today)?.field).toBe('from')
    expect(checkAsk('', '2026-12-18', today)?.field).toBe('from')
    // Up to 90 days ahead (2027-03-17), the reason under the last day
    expect(checkAsk('2027-03-10', '2027-03-17', today)).toBeNull()
    expect(checkAsk('2027-03-10', '2027-03-18', today)).toEqual({ field: 'to', error: 'You can ask for leave up to 90 days ahead.' })
  })

  const r = (over: Partial<LeaveRequest>): LeaveRequest => ({
    id: 'lr1', staffId: 'st2', name: 'Imran', from: '2026-12-24', to: '2026-12-26', days: 3, status: 'WAITING', askedAt: '2026-12-17T05:00:00Z', decidedAt: null, ...over,
  })

  it('says how the last request ended, for a week after its last day; nothing for waiting or taken back', () => {
    expect(lastOutcome(r({ status: 'APPROVED' }), today)).toEqual({ tone: 'good', text: 'Your leave is approved' })
    expect(lastOutcome(r({ status: 'DECLINED' }), today)?.text).toBe("Your leave request wasn't approved.")
    expect(lastOutcome(r({ status: 'CLOSED' }), today)?.text).toBe('Your leave request was closed. Ask the owner.')
    expect(lastOutcome(r({ status: 'LAPSED', from: '2026-12-15', to: '2026-12-16' }), today)).toEqual({ tone: 'warn', text: "Your leave request wasn't answered in time. Ask the owner." })
    expect(lastOutcome(r({ status: 'APPROVED', to: '2026-12-09' }), today)).toBeNull()
    expect(lastOutcome(r({ status: 'APPROVED', to: '2026-12-10' }), today)).not.toBeNull()
    expect(lastOutcome(r({ status: 'WAITING' }), today)).toBeNull()
    expect(lastOutcome(r({ status: 'TAKEN_BACK' }), today)).toBeNull()
    expect(lastOutcome(null, today)).toBeNull()
  })
})
