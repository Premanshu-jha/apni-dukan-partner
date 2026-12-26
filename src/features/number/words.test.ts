import type { PublicNumber } from '../../api/publicNumber'
import { numberNews } from './NumberCard'
import { againAt, bookingsText, kindOf, numberText, stopDay } from './words'

const view = (over: Partial<PublicNumber> = {}): PublicNumber => ({
  needsAnswer: true, sameAsSignIn: false, number: null, landline: false, waiting: null, refused: false, signInNumber: '9848012345', shown: false, bookings: 'ON', stopsOn: null, ...over,
})

describe('the number customers can call', () => {
  it('tells a mobile, a landline, and one that reads as either', () => {
    expect(['98480 12345', '+91 98480-12345', '919848012345'].map(kindOf)).toEqual(['mobile', 'mobile', 'mobile'])
    expect(['040 2345 6789', '40 2345 6789', '011-2345 6789'].map(kindOf)).toEqual(['landline', 'landline', 'landline'])
    expect(kindOf('080 2345 6789')).toBe('both')   // Bengaluru's, or a mobile with a 0 in front
    expect(['', '12345', '98480 123456', 'call me', '0000000000'].map(kindOf)).toEqual([null, null, null, null, null])
  })

  it('is written as customers read it, never broken over two lines', () => {
    expect(numberText('9848012345')).toBe('+91\u00a098480\u00a012345')
    expect(numberText('04023456789')).toBe('04023456789')
  })

  it('says the day in India, whatever the phone\'s clock is on, and when a code can be asked for again', () => {
    expect(stopDay('2027-01-03')).toBe('3 January')
    const now = Date.parse('2026-12-26T17:00:00Z')   // 10:30 pm in India
    expect(againAt(1800, now)).toMatch(/^11:00\s?pm$/i)
    expect(againAt(7200, now)).toContain('27')   // after midnight: with its day
    expect(againAt(null, now)).toMatch(/^10:31\s?pm$/i)
  })

  it('what comes of it for new online bookings', () => {
    expect(bookingsText(view())).toBeNull()
    expect(bookingsText(view({ bookings: 'STOP_ON_A_DAY', stopsOn: '2027-02-11' }))).toContain("From 11 February, customers can't find you in the list or book you online")
    expect(bookingsText(view({ bookings: 'STOPPED' }))).toContain('both are on again at once')
    expect(bookingsText(view({ bookings: 'STOPPED', waiting: { number: '04023456789', landline: true } }))).toContain("We'll call 04023456789 once")
  })

  it('is on Today only while she has something to do, and first when bookings are off', () => {
    expect(numberNews(null, true)).toBeNull()
    expect(numberNews(view({ needsAnswer: false }), true)).toBeNull()
    expect(numberNews(view(), true)).toBe('ask')
    expect(numberNews(view({ bookings: 'STOPPED' }), true)).toBe('off')
    expect(numberNews(view({ bookings: 'STOPPED' }), false)).toBe('ask')   // not live yet: nothing to stop
    expect(numberNews(view({ waiting: { number: '04023456789', landline: true } }), true)).toBeNull()   // our call is next
  })
})
