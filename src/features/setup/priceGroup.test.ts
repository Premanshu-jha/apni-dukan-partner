import { describe, expect, it } from 'vitest'
import { groupChange, type CountedService, type PriceGroupView } from '../../api/priceGroup'
import { countedName, groupName, groupText, middleOf, moveDay, rangeText, whatToAdd } from './priceGroupWords'

const service = (serviceName: string, rupees: number, group: CountedService['group'], mid = 200, higher = 500): CountedService => ({
  serviceId: serviceName, serviceName, pricePaise: rupees * 100, priceIsFrom: false, group, ranges: { midFromPaise: mid * 100, higherFromPaise: higher * 100 },
})
const view = (over: Partial<PriceGroupView> = {}): PriceGroupView => ({
  now: 'MID', live: true, counted: [], next: null, missing: [], bridalOnly: false, correctsUntil: null, levelsGone: false, suggestions: [], note: null, ...over,
})
/** The no-break characters as plain ones, to compare words */
const plain = (s: string) => s.replaceAll('\u00a0', ' ').replaceAll('\u2011', '-').replaceAll('\u2060', '')

describe("the price group's words", () => {
  it('a name never breaks inside a sentence, and stands without its signs beside the big ones', () => {
    expect(groupText('HIGHER')).toBe('₹\u2060₹\u2060₹\u00a0Higher\u2011priced')
    expect(groupName('HIGHER')).toBe('Higher-priced')
  })

  it("why a price is in its group: the edges are the last rupee of one and the first of the next", () => {
    expect(plain(rangeText(service('Haircut', 150, 'POCKET')))).toBe('up to ₹199 is ₹ Pocket-friendly')
    expect(plain(rangeText(service('Haircut', 250, 'MID')))).toBe('₹200 to ₹499 is ₹₹ Mid-range')
    expect(plain(rangeText(service('Facial', 2600, 'HIGHER', 1000, 2500)))).toBe('₹2,500 or more is ₹₹₹ Higher-priced')
  })

  it("a plain \"Haircut\" is a man's, except in a parlour", () => {
    expect(countedName(service('Haircut', 250, 'MID'), 'UNISEX_SALON')).toBe("Haircut (men's)")
    expect(countedName(service('Haircut', 250, 'MID'), null)).toBe("Haircut (men's)")
    expect(countedName(service('Haircut', 250, 'MID'), 'BEAUTY_PARLOUR')).toBe('Haircut')
    expect(countedName(service("Women's haircut", 250, 'MID'), 'UNISEX_SALON')).toBe("Women's haircut")
  })

  it('the middle one is ringed; of two in the middle the lower (as the backend takes it)', () => {
    const of = (...groups: CountedService['group'][]) => {
      const m = middleOf(groups.map((g, i) => service(String(i), 1, g)))
      return m.groups[m.at]
    }
    expect(of('MID', 'POCKET', 'MID', 'MID')).toBe('MID')
    expect(of('HIGHER', 'POCKET')).toBe('POCKET')
    expect(of('HIGHER', 'MID', 'POCKET')).toBe('MID')
    expect(of('HIGHER')).toBe('HIGHER')
  })

  it('what to add, by kind: one is enough for a man’s haircut or a spa’s massage; a parlour needs two, or one more', () => {
    const missing = ["Women's haircut", 'Eyebrow threading', 'Face clean-up', 'Facial']
    expect(whatToAdd(view({ missing: ['Haircut', 'Beard trim'] }), 'MENS_SALON')).toEqual({ text: 'If you do it, add Haircut with its price, and customers can find you by price too.', list: [], after: null })
    expect(whatToAdd(view({ missing }), 'BEAUTY_PARLOUR')).toMatchObject({ text: 'Add two of these if you do them:', list: missing })
    expect(whatToAdd(view({ missing: missing.slice(0, 3), counted: [service('Facial', 900, 'POCKET')] }), 'BEAUTY_PARLOUR').text).toBe('Add one of these if you do it:')
    expect(whatToAdd(view({ missing: ['Body massage, 60 minutes', 'Facial'] }), 'SPA_WELLNESS').text).toBe('If you do it, add “Body massage, 60 minutes” with its price, and customers can find you by price too.')
  })

  it('the day it moves, as the India day the backend gives', () => {
    expect(moveDay('2027-01-25')).toBe('25 January')
  })
})

describe('what a save did to the group', () => {
  it('moved at once (the first 7 days), or stays because the prices were put back; a coming move is no news of its own', () => {
    expect(groupChange(view(), view({ now: 'HIGHER' }))).toEqual({ kind: 'movedNow', group: 'HIGHER' })
    expect(groupChange(view({ next: { group: 'HIGHER', on: '2027-01-25' } }), view())).toEqual({ kind: 'stays', group: 'MID' })
    expect(groupChange(view(), view({ next: { group: 'HIGHER', on: '2027-01-25' } }))).toBeNull()
    expect(groupChange(view(), view())).toBeNull()
  })
  it('nothing is said when either side is not known, or the group is gone (its card says what to add)', () => {
    expect(groupChange(undefined, view())).toBeNull()
    expect(groupChange(view(), null)).toBeNull()
    expect(groupChange(view(), view({ now: null }))).toBeNull()
  })
})
