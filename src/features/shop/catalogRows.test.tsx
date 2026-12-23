import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ServiceIcon } from '../../components/ServiceIcon'
import { catalogRows } from './RegisterServices'

describe('the ready service list', () => {
  it('ticks "Price can go up" from the list, keeps its order, and ticks nothing for an older backend', () => {
    const rows = catalogRows(
      [
        { name: 'Mehendi', durationMinutes: 60, returnAfterDays: 0, priceIsFrom: true },
        { name: 'Haircut', durationMinutes: 30, returnAfterDays: 21 },
      ],
      [],
    )
    expect(rows.map((r) => [r.form.name, r.form.from])).toEqual([['Mehendi', true], ['Haircut', false]])
  })

  it('draws no picture for saree draping, unless its owner picked one', () => {
    const drawn = (service: { name: string; icon?: string }) => render(<ServiceIcon service={service} />).container.querySelector('svg')!.childElementCount
    expect(drawn({ name: 'Saree draping' })).toBe(0)
    expect(drawn({ name: 'Saree draping', icon: 'OTHER' })).toBe(0)
    expect(drawn({ name: 'Saree draping', icon: 'BRIDAL' })).toBeGreaterThan(0)
    expect(drawn({ name: 'Something else' })).toBeGreaterThan(0)
  })
})
