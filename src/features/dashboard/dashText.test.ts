import { resetLanguageForTests, setLanguage } from '../../i18n'
import { amount, yearFacts, backShare, dayMonth, dayShort, hourClock, hourShort, monthMark, monthName, monthShort, niceTop, partOfDay, shiftMonth, shortRupees, weekName, windowText } from './dashText'

describe('the Dashboard words', () => {
  beforeEach(() => resetLanguageForTests())

  it('names a week this week, last week, or by its days', () => {
    expect(weekName('2026-12-14', '2026-12-14')).toBe('This week')
    expect(weekName('2026-12-07', '2026-12-14')).toBe('Last week')
    expect(weekName('2026-11-30', '2026-12-14')).toBe('30 Nov–6 Dec')
    expect(weekName('2026-11-16', '2026-12-14')).toBe('16–22 Nov')
  })

  it('names a month this month, last month, or by its name and year', () => {
    expect(monthName('2026-12', '2026-12')).toBe('This month')
    expect(monthName('2026-11', '2026-12')).toBe('Last month')
    expect(monthName('2026-10', '2026-12')).toBe('October 2026')
    expect(monthName('2026-12', '2027-01')).toBe('Last month')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-07', -5)).toBe('2026-02')
  })

  it('says days, months and hours as the rest of the app does', () => {
    expect(dayShort('2026-12-17')).toBe('Thu 17 Dec')
    expect(dayMonth('2026-12-10')).toBe('10 Dec')
    expect(monthShort('2026-07')).toBe('Jul')
    expect(hourClock(13)).toBe('1:00\u00a0PM')
    expect(hourClock(24)).toBe('midnight')
    expect(windowText({ weekday: 2, from: 13, to: 15, visits: 2 })).toBe('Tue 1:00\u00a0PM–3:00\u00a0PM')
    // The heat strip's short hour labels carry am/pm
    expect([9, 11, 12, 14, 0].map(hourShort)).toEqual(['9a', '11a', '12p', '2p', '12a'])
  })

  it('names the emptiest time by its middle hour', () => {
    expect(partOfDay({ weekday: 1, from: 9, to: 12, visits: 0 })).toBe('mornings')
    expect(partOfDay({ weekday: 1, from: 11, to: 13, visits: 0 })).toBe('afternoons')
    expect(partOfDay({ weekday: 1, from: 13, to: 15, visits: 0 })).toBe('afternoons')
    expect(partOfDay({ weekday: 1, from: 16, to: 18, visits: 0 })).toBe('evenings')
  })

  it('counts money in whole rupees and rounds the income graph up to a round top', () => {
    expect(amount(2845000)).toBe('28,450')
    expect(amount(1234567)).toBe('12,346')
    expect(niceTop(49600)).toBe(60000)
    expect(niceTop(52900)).toBe(60000)
    expect(niceTop(1500)).toBe(1500)
    expect(niceTop(0)).toBe(3)
    expect(shortRupees(20000)).toBe('20K')
    expect(shortRupees(500)).toBe('500')
  })

  it('says who comes back in tenths of the months shown together', () => {
    expect(backShare([{ back: 14, total: 22 }, { back: 12, total: 20 }, { back: 11, total: 18 }])).toBe(6)
    expect(backShare([])).toBe(0)
  })

  it('the year bars\' letter is a whole letter, with its sign (Ananya Low: फ़रवरी was cut to a bare फ)', async () => {
    expect(monthMark('2026-02')).toBe('F')
    await setLanguage('hi')
    expect(monthMark('2026-02')).toBe('फ़')
    expect(monthMark('2026-02')).not.toBe('फ')
    await setLanguage('te')
    expect(monthMark('2026-02')).toBe('ఫి')
    expect(monthMark('2026-06')).toBe('జూ')
  })

  it('speaks Tamil with the reviewed tab word', async () => {
    await setLanguage('ta')
    expect(weekName('2026-12-14', '2026-12-14')).not.toBe('This week')
    const { t } = await import('../../i18n')
    expect(t('dash.tab')).toBe('நிலவரம்')
    expect(t('dash.title')).toBe('நிலவரம்')
  })
})

describe('the year\'s Best month and A usual month', () => {
  const m = (month: string, rupeesValue: number, over: { soFar?: boolean; beforeApproval?: boolean } = {}) => ({ month, paise: rupeesValue * 100, soFar: false, beforeApproval: false, ...over })
  const year = (over: Partial<import('../../api/types').IncomeYearView>) => ({
    year: 2026, thisYear: 2026, earliestYear: 2025, totalPaise: 0, months: [], readAt: '2026-12-21T05:00:00Z', comparedWithYearBefore: null, ...over,
  })

  it('leaves out the months before approval, the month they joined and the one still running', () => {
    const facts = yearFacts(year({
      year: 2025, earliestYear: 2025,
      months: [m('2025-01', 0, { beforeApproval: true }), m('2025-02', 0, { beforeApproval: true }), m('2025-03', 90_000), m('2025-04', 30_000), m('2025-05', 40_001)],
    }))
    expect(facts.joined).toBe('2025-03')
    expect(facts.best).toEqual({ month: '2025-05', paise: 4_000_100 })
    expect(facts.usual).toBe(3_500_000)   // (30,000 + 40,001) / 2 to the nearest ₹100
    expect(facts.few).toBe(false)
  })

  it('this year: the running month is not a usual one; a later year has no joining month', () => {
    const facts = yearFacts(year({ months: [m('2026-01', 48_200), m('2026-02', 45_100), m('2026-03', 99_000, { soFar: true })] }))
    expect(facts.joined).toBeNull()
    expect(facts.best?.month).toBe('2026-01')
    expect(facts.usual).toBe(4_670_000)
  })

  it('a new salon: fewer than 2 complete months says when the year comes', () => {
    const facts = yearFacts(year({ earliestYear: 2026, months: [m('2026-10', 0, { beforeApproval: true }), m('2026-11', 12_000), m('2026-12', 3_000, { soFar: true })] }))
    expect(facts.joined).toBe('2026-11')
    expect(facts.few).toBe(true)
    expect(facts.best).toBeNull()
    expect(facts.usual).toBeNull()
  })

  it('approved in January of the first year: January is the joining month; 5 years back it is a whole month', () => {
    expect(yearFacts(year({ year: 2025, earliestYear: 2025, months: [m('2025-01', 1_000), m('2025-02', 2_000), m('2025-03', 3_000)] })).joined).toBe('2025-01')
    expect(yearFacts(year({ year: 2021, earliestYear: 2021, months: [m('2021-01', 1_000), m('2021-02', 2_000)] })).joined).toBeNull()
  })
})
