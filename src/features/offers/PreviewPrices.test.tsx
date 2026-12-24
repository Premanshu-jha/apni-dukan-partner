import { render, screen } from '@testing-library/react'
import type { OfferPreview, PricedService } from '../../api/offers'
import { PreviewPrices } from './PreviewPrices'

/** A service at 20% off, beside the lowest price it had (on `on`). */
function service(id: string, name: string, pricePaise: number, lowest: number, on = '2026-12-15', more: Partial<PricedService> = {}): PricedService {
  const offerPricePaise = (pricePaise * 80) / 100
  return {
    serviceId: id, name, pricePaise, offerPricePaise, priceIsFrom: false, lowestOn: on, bookable: true,
    offerPrice: { serviceId: id, name, offerId: null, offerPricePaise, priceIsFrom: false, lowestPricePaise: lowest, lowestPriceIsFrom: false, lowestPeriod: 'LAST_30_DAYS', lower: offerPricePaise < lowest },
    ...more,
  }
}

const show = (services: PricedService[], rest: Partial<OfferPreview> = {}) =>
  render(<PreviewPrices preview={{ services, customers: 9, percentShown: null, lowerServices: services.filter((s) => s.bookable !== false && s.offerPrice?.lower).length, ...rest }} percentOff={20} />)

describe("the preview's prices", () => {
  it('says why there is no "% off" for a service cheaper by less than that', () => {
    show([service('v1', 'Haircut', 20000, 20000), service('v2', 'Beard trim', 10000, 9000)])
    expect(screen.getByText('Beard trim: already priced in the last 30 days at ₹90.')).toBeInTheDocument()
    expect(screen.getByText('Customers will see each price, not "20% off".')).toBeInTheDocument()
    expect(screen.queryByText(/Haircut: already/)).toBeNull()
  })

  it('names a service nobody does, and says nothing about its price not being lower', () => {
    show([service('v1', 'Haircut', 20000, 20000, '2026-12-15', { bookable: false })])
    expect(screen.getByText("Nobody at your salon does Haircut yet, so customers don't see it.")).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).toBeNull()
    expect(screen.queryByText(/aren't lower|already had/)).toBeNull()
  })

  it('"You already had these prices on" only when every service did, all on one day', () => {
    const { unmount } = show([service('v1', 'Haircut', 20000, 16000), service('v2', 'Beard trim', 10000, 8000)])
    expect(screen.getByText(/You already had these prices on 15 Dec/)).toBeInTheDocument()
    unmount()
    show([service('v1', 'Haircut', 20000, 16000, '2026-12-03'), service('v2', 'Beard trim', 10000, 8000, '2026-12-21')])
    expect(screen.queryByText(/already had these prices/)).toBeNull()
    expect(screen.getByText(/These prices aren't lower than your last 30 days/)).toBeInTheDocument()
  })

  it('says "Lowest price before this offer" for a service too new for 30 days', () => {
    const s = service('v1', 'Haircut', 20000, 20000)
    show([{ ...s, offerPrice: { ...s.offerPrice!, lowestPeriod: 'BEFORE_OFFER' } }], { percentShown: 20 })
    expect(screen.getByText('Lowest price before this offer: ₹200')).toBeInTheDocument()
  })
})
