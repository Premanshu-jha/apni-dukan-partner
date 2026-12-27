import { byPart, personFor, startsOf } from './phoneTimes'

const at = (hhmm: string) => new Date(`2026-12-26T${hhmm}:00+05:30`).toISOString()
const person = (staffId: string, ...times: string[]) => ({ staffId, name: staffId, starts: times.map(at) })
const people = [person('ravi', '10:00', '17:00'), person('imran', '11:45', '12:00', '17:00'), person('lakshmi')]

describe('the free times for somebody on the phone', () => {
  it('everybody together, each time once and in order; or one person\'s', () => {
    expect(startsOf(people, null)).toEqual(['10:00', '11:45', '12:00', '17:00'].map(at))
    expect(startsOf(people, 'ravi')).toEqual(['10:00', '17:00'].map(at))
    expect(startsOf(people, 'lakshmi')).toEqual([])
  })
  it('whoever is free then with the emptiest day; who it was stays while still free; nobody: null', () => {
    expect(personFor(people, null, at('17:00'))?.staffId).toBe('imran')
    expect(personFor(people, null, at('17:00'), 'ravi')?.staffId).toBe('ravi')
    expect(personFor(people, null, at('12:00'), 'ravi')?.staffId).toBe('imran')
    expect(personFor(people, 'ravi', at('12:00'))).toBeNull()
    expect(personFor(people, null, null)).toBeNull()
  })
  it('morning, afternoon from 12, evening from 5 in India; an empty part is left out', () => {
    expect(byPart(startsOf(people, null)).map((p) => [p.part, p.starts.length])).toEqual([['morning', 2], ['afternoon', 1], ['evening', 1]])
    expect(byPart([at('17:00')]).map((p) => p.part)).toEqual(['evening'])
  })
})
