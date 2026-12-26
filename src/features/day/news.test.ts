import { NEWS, newsNow } from './news'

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
