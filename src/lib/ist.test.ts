import { shortDateIst, shortDay } from './ist'

describe('shortDateIst (Customers: a last visit)', () => {
  const now = new Date('2026-12-16T06:30:00Z')
  it('is the India date, not the UTC one: 18:45 UTC on 15 Dec is 00:15 on 16 Dec in India', () => {
    expect(shortDateIst('2026-12-15T18:45:00Z', now)).toBe('16 Dec')
    expect(shortDateIst('2026-12-15T18:29:00Z', now)).toBe('15 Dec')
  })
  it('adds the year when it is another year in India than today', () => {
    // 31 Dec 2026, 23:00 India, read on 2 Jan 2027
    expect(shortDateIst('2026-12-31T17:30:00Z', new Date('2027-01-02T06:30:00Z'))).toBe('31 Dec 2026')
    // 18:30 UTC on 31 Dec is already 1 Jan 2027 in India: this year, no year
    expect(shortDateIst('2026-12-31T18:30:00Z', new Date('2027-01-02T06:30:00Z'))).toBe('1 Jan')
  })
})

describe('shortDay (UX5: counted since a day)', () => {
  const now = new Date('2026-12-18T06:30:00Z')
  it('a date this year: day and month; another year: with the year', () => {
    expect(shortDay('2026-12-01', now)).toBe('1 Dec')
    expect(shortDay('2025-11-03', now)).toBe('3 Nov 2025')
  })
  it('this year is the India year: 31 Dec 2026 read at 00:30 on 1 Jan 2027 in India (19:00 UTC) has its year', () => {
    expect(shortDay('2026-12-31', new Date('2026-12-31T19:00:00Z'))).toBe('31 Dec 2026')
  })
})
