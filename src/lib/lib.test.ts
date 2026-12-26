import { addDays, clock12, compareTimes, dateOfIst, dayLabel, fullDate, nextDates, timeIst, timeKey, todayIst, weekdayName } from './ist'
import { keepTimes, resetLanguageForTests, setLanguage, t } from '../i18n'
import { duration, rupees } from './money'
import { formatPhone, looksLikeEmail, normalizePhone } from './phone'

describe('India time', () => {
  // 20:00 UTC on 4 Nov is 01:30 on 5 Nov in India.
  const lateUtc = new Date('2026-11-04T20:00:00Z')

  it('uses the India date, not the phone or UTC date', () => {
    expect(todayIst(lateUtc)).toBe('2026-11-05')
    expect(dateOfIst('2026-11-04T20:00:00Z')).toBe('2026-11-05')
  })

  it('adds days across month and year ends', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('lists the next days starting today', () => {
    expect(nextDates(3, lateUtc)).toEqual(['2026-11-05', '2026-11-06', '2026-11-07'])
  })

  it('names days', () => {
    expect(dayLabel('2026-11-05', lateUtc)).toBe('Today')
    expect(dayLabel('2026-11-06', lateUtc)).toBe('Tomorrow')
    expect(dayLabel('2026-11-09', lateUtc)).toBe('Mon 9 Nov')
  })

  it('shows times in India', () => {
    expect(timeIst('2026-11-05T11:00:00Z')).toBe('4:30\u00a0PM')
    expect(clock12('09:05')).toBe('9:05\u00a0AM')
    expect(clock12('12:00')).toBe('12:00\u00a0PM')
    expect(clock12('24:00')).toBe('midnight')   // open till the end of the day
    expect(clock12('00:30')).toBe('12:30\u00a0AM')
    // Written in a sentence too, by us or by the server; other words keep their spaces
    expect(keepTimes('At 8 am and 8:35 PM, I am here: 10 AMC')).toBe('At 8\u00a0am and 8:35\u00a0PM, I am here: 10 AMC')
    expect(weekdayName(1)).toBe('Mon')
    expect(weekdayName(7)).toBe('Sun')
  })
})

describe('times the backend sent', () => {
  it('compare in time order whatever their length (Instant.toString writes 0, 3, 6 or 9 digits after the second)', () => {
    const times = ['2026-12-11T10:00:00.120456Z', '2026-12-11T10:00:00Z', '2026-12-11T10:00:00.120Z', '2026-12-11T09:59:59.999999Z']
    expect([...times].sort(compareTimes)).toEqual(['2026-12-11T09:59:59.999999Z', '2026-12-11T10:00:00Z', '2026-12-11T10:00:00.120Z', '2026-12-11T10:00:00.120456Z'])
    expect(compareTimes('2026-12-11T10:00:00.120Z', '2026-12-11T10:00:00.120000Z')).toBe(0)
    expect(timeKey('2026-12-11T10:00:00.12Z')).toBe('2026-12-11T10:00:00.120000000Z')
  })
})

describe('money and durations', () => {
  it('formats paise as rupees', () => {
    expect(rupees(25000)).toBe('₹250')
    expect(rupees(125000)).toBe('₹1,250')
    expect(rupees(9950)).toBe('₹99.50')
    expect(rupees(30000, true)).toBe('from ₹300')
  })
  it('formats durations', () => {
    expect(duration(45)).toBe('45 min')
    expect(duration(60)).toBe('1 h')
    expect(duration(90)).toBe('1 h 30 min')
  })
})

describe('phone numbers', () => {
  it('accepts what people type, like the backend', () => {
    expect(normalizePhone('+91 98480 12345')).toBe('9848012345')
    expect(normalizePhone('098480-12345')).toBe('9848012345')
    expect(normalizePhone('9848012345')).toBe('9848012345')
  })
  it('rejects numbers that are not Indian mobiles', () => {
    expect(normalizePhone('12345')).toBeNull()
    expect(normalizePhone('5848012345')).toBeNull()
  })
  it('formats and checks', () => {
    expect(formatPhone('9848012345')).toBe('98480 12345')
    expect(looksLikeEmail('a@b.in')).toBe(true)
    expect(looksLikeEmail('a@b')).toBe(false)
  })
})

describe('a full date (a licence\'s last day)', () => {
  afterEach(() => resetLanguageForTests())

  it('in English as always; in another language with the app\'s own month words', async () => {
    expect(fullDate('2026-11-07')).toBe('7 Nov 2026')
    await setLanguage('hi')
    expect(fullDate('2026-11-07')).toBe(`7 ${t('shop.monthShortNov')} 2026`)
    expect(t('shop.monthShortNov')).not.toBe('Nov')
  })
})
