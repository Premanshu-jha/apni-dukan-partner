import { NEWS, newsNow, stopsBookings } from './news'

describe('one piece of news above the bookings', () => {
  it('the most pressing one; a tip waits for a day without news', () => {
    expect(newsNow({ tips: true, levels: true })).toBe('levels')
    expect(newsNow({ levels: true, subscription: true })).toBe('subscription')   // a payment warning before "Levels are gone"
    expect(newsNow({ approved: true, setup: true })).toBe('approved')   // its card has the missing step itself
    expect(newsNow({ tips: true, steps: true })).toBe('tips')
    expect(newsNow({ levels: false })).toBeNull()
  })
  it('all at once: still only one', () => {
    expect(newsNow(Object.fromEntries(NEWS.map((n) => [n, true])))).toBe(NEWS[0])
  })
})

describe('the number and the subscription, both to put right', () => {
  const off = { off: true, stopsOn: null }
  const on = (stopsOn: string | null) => ({ off: false, stopsOn })
  const sub = (state: string, hiddenFrom: string | null, enforced = true) => ({ state, enforced, hiddenFrom })
  it.each([
    ['no number now, the payment later', off, sub('GRACE', '2026-12-26T18:30:00Z'), 'number'],
    ['both have stopped them already: the number, without it a payment brings no booking', off, sub('HIDDEN', '2026-12-20T18:30:00Z'), 'number'],
    ['hidden for the payment, the number only from 3 January', on('2027-01-03'), sub('HIDDEN', null), 'subscription'],
    ['the payment on 27 December, the number on 3 January', on('2027-01-03'), sub('GRACE', '2026-12-26T18:30:00Z'), 'subscription'],
    ['the number on 3 January, the payment on the 5th', on('2027-01-03'), sub('PAID', '2027-01-04T18:30:00Z'), 'number'],
    ['nothing is hidden for a payment yet', on('2027-01-03'), sub('GRACE', '2026-12-26T18:30:00Z', false), 'number'],
    ['no day for the number', on(null), sub('GRACE', '2026-12-26T18:30:00Z'), 'subscription'],
  ])('%s', (_, number, s, first) => {
    expect(stopsBookings(number, s)[0]).toBe(first)
    expect([...stopsBookings(number, s)].sort()).toEqual(['number', 'subscription'])
  })
})
