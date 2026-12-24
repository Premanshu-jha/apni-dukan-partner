import { describe, expect, it } from 'vitest'
import type { SalonCards } from '../../api/cards'
import { atLeast, chosenServices, designsFor, firstLine, knownLine, pricesOf, shortUrl, toSave } from './model'
import { withoutLink, withoutPhone } from './words'

const salon: SalonCards = {
  sends: true,
  canChoose: true,
  cards: [],
  photos: [{ fileId: 'front', url: 'u', front: true }],
  salonKind: 'PARLOUR',
  services: ['Facial'],
  bridal: false,
}

describe('salon cards', () => {
  it('takes a phone number out of the words, and a link whole', () => {
    expect(withoutPhone('Call for bridegroom packages: 90000 12345')).toBe('Call for bridegroom packages')
    expect(withoutLink('See my work: newlookcuts.example.com')).toBe('See my work')
    expect(withoutLink('Book at https://x.test/a now.')).toBe('Book at now.')
    expect(withoutLink('Open 9 to 9. Come in.')).toBe('Open 9 to 9. Come in.')
  })

  it('offers only drawn cards without a photo, and drawn ones first with a poor photo', () => {
    expect(designsFor('men', 'visit', 'none')).toEqual(['chair', 'mirror'])
    expect(designsFor('men', 'visit', 'unclear')).toEqual(['chair', 'mirror', 'poster', 'quiet', 'arch'])
    expect(designsFor('spa', 'visit', 'none')).toEqual(['mirror'])
    expect(designsFor('men', 'visit', 'good')).toEqual(['poster', 'chair', 'quiet', 'arch'])
  })

  it("says a plain line for one it doesn't know, and leaves the services line out with one service", () => {
    expect(knownLine('NEW_ONE', 'visit')).toBe('SOON')
    expect(knownLine('NEW_ONE', 'birthday')).toBe('WARM')
    expect(knownLine(null, 'visit')).toBeNull()
    expect(firstLine(salon, 'NEXT_VISIT', 3)).toBe('FRESH')
    expect(firstLine(salon, 'NEXT_VISIT', 4)).toBeNull()
  })

  it('shows a count only as the backend rounded it', () => {
    expect(atLeast({ count: 10, fewerThan5: false })).toBe('10+')
    expect(atLeast({ count: null, fewerThan5: true })).toBeNull()
    expect(atLeast(null)).toBeNull()
  })

  it('saves the front photo when the chosen one is gone, and shortens a link', () => {
    const saved = { design: 1, line: 'CHAIR', words: null, photoFileId: 'old', photoUrl: 'u', photoGone: true, madeWithAi: false, showPhone: true, link: null }
    expect(toSave(salon, saved, { link: null })).toMatchObject({ photoFileId: 'front', showPhone: true, on: true })
    expect(shortUrl('https://www.instagram.com/newlook/')).toBe('instagram.com/newlook')
  })
})

describe('the ad to new people', () => {
  const service = (id: string, name: string) => ({ id, name, icon: 'scissors', durationMinutes: 30, pricePaise: 20000, priceIsFrom: false })
  const priced: SalonCards = { ...salon, prices: ['a', 'b', 'c', 'd'].map((id) => service(id, `Service ${id}`)) }

  it('offers "My salon" first with a good photo, "Our prices" first without one, and no prices with no services', () => {
    expect(designsFor('parlour', 'new', 'good', 4)).toEqual(['salon', 'prices'])
    expect(designsFor('parlour', 'new', 'none', 4)).toEqual(['prices', 'salon'])
    expect(designsFor('parlour', 'new', 'good', 0)).toEqual(['salon'])
  })

  it('draws the services he chose that are still his, else his first three, at most three', () => {
    expect(chosenServices(priced, ['d', 'gone'])).toEqual(['d'])
    expect(chosenServices(priced, ['gone'])).toEqual(['a', 'b', 'c'])
    expect(chosenServices(priced, undefined)).toEqual(['a', 'b', 'c'])
    expect(chosenServices({ ...salon }, ['a'])).toEqual([])
    expect(pricesOf(priced, ['b']).map((p) => p.name)).toEqual(['Service b'])
  })

  it('a line this app does not know is said as "New here? Come and see us."', () => {
    expect(knownLine('SOMETHING_LATER', 'new')).toBe('NEW_HERE')
  })
})
