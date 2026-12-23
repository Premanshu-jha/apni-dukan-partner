import { render } from '@testing-library/react'
import type { Appointment } from '../../api/types'
import { PriceLine } from './PriceLine'
import { totalPaise } from './status'

const line = (lower: boolean | null) => ({
  services: [{ name: 'Haircut', pricePaise: 16000, priceIsFrom: false, pricedAs: lower === null ? 'LIST' : 'OFFER', listPricePaise: lower === null ? null : 20000, offerPrice: lower === null ? null : { lower } }],
}) as unknown as Appointment

const text = (lower: boolean | null) => render(<PriceLine total={totalPaise(line(lower))} />).container.textContent

describe("an appointment's price", () => {
  it('says "offer price" only when really lower, "booked price" for another offer price, so it is what gets charged', () => {
    expect(text(true)).toBe('₹160 · offer price')
    expect(text(false)).toBe('₹160 · booked price')
    expect(text(null)).toBe('₹160')
  })
})
