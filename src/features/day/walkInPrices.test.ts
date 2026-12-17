import { WALK_IN_PRICES_REFRESH } from './WalkIn'

describe('the walk-in prices are read again (21R.23: a number’s reads count on 120 an hour)', () => {
  it('every minute, only while the form is on screen, never more than once a minute', () => {
    expect(WALK_IN_PRICES_REFRESH).toEqual({ refetchInterval: 60_000, refetchIntervalInBackground: false, staleTime: 60_000 })
  })
})
