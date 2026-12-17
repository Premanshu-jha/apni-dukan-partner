import { ApiError } from '../../api/errors'
import { pricesShown, WALK_IN_PRICES_REFRESH } from './WalkIn'

describe('the walk-in prices are read again (21R.23: a number’s reads count on 120 an hour)', () => {
  it('every minute, only while the form is on screen, never more than once a minute', () => {
    expect(WALK_IN_PRICES_REFRESH).toEqual({ refetchInterval: 60_000, refetchIntervalInBackground: false, staleTime: 60_000 })
  })
})

describe('the prices shown after a refused refresh (Neha P1)', () => {
  const read = { prices: [{ serviceId: 's1', pricePaise: 10_000, priceIsFrom: false, listPricePaise: 20_000, offerUntil: null, pricedAs: 'LOYALTY' as const }], reward: { percent: 50 } }
  const busy = new ApiError(503, { code: 'SERVICE_BUSY', message: 'Busy', details: {} }, 5)
  const tooMany = new ApiError(429, { code: 'TOO_MANY_REQUESTS', message: 'Too many', details: {} }, 60)
  const last = { mobile: '9848022222', at: null, pricing: read }

  it('read: as read', () => {
    expect(pricesShown({ data: read, isError: false, error: null }, null, '9848022222', null)).toEqual({ pricing: read, stale: false })
  })
  it('the same number and time refused (429 or 503): the last prices, maybe a minute old', () => {
    for (const error of [busy, tooMany]) {
      expect(pricesShown({ data: read, isError: true, error }, last, '9848022222', null)).toEqual({ pricing: read, stale: true })
    }
  })
  it('another number, no number, or another time: never another number’s prices (its reward may differ)', () => {
    expect(pricesShown({ isError: true, error: busy }, last, '9848022223', null)).toEqual({ pricing: undefined, stale: false })
    expect(pricesShown({ isError: true, error: busy }, last, null, null)).toEqual({ pricing: undefined, stale: false })
    expect(pricesShown({ isError: true, error: busy }, last, '9848022222', '2026-12-17T11:00:00Z')).toEqual({ pricing: undefined, stale: false })
  })
  it('any other failure: nothing, as before', () => {
    const other = new ApiError(500, { code: 'INTERNAL_ERROR', message: 'x', details: {} })
    expect(pricesShown({ isError: true, error: other }, last, '9848022222', null)).toEqual({ pricing: undefined, stale: false })
  })
})
