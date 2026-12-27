import { describe, expect, it } from 'vitest'
import { known, type SalonCards } from '../../api/cards'
import { atLeast, designsFor, firstLine, knownLine } from './model'
import { withoutLink } from './words'

const salon: SalonCards = {
  sends: true,
  canChoose: true,
  cards: [],
  photos: [{ fileId: 'front', url: 'u', front: true }],
  salonKind: 'PARLOUR',
  services: ['Facial'],
  bridal: false,
  hadAdOrLink: false,
}

describe('salon cards', () => {
  it('takes a link whole out of the words', () => {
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
})

describe('the ad and the links are gone', () => {
  const saved = { design: 1, line: 'CHAIR', words: null, photoFileId: 'f', photoUrl: 'u', photoGone: false, madeWithAi: false }
  const slot = (kind: string, card: object | null) => ({ kind, state: 'ON' as const, onSince: null, takenOff: null, card: card as never, last30Days: null })
  const { hadAdOrLink: _h, ...sent } = salon

  it('an older backend still sends the ad: it is never shown, and its owner is told once', () => {
    const cards = known({ ...sent, cards: [slot('NEXT_VISIT', saved), slot('BIRTHDAY', null), slot('NEW_PEOPLE', saved)] })
    expect(cards.cards.map((c) => c.kind)).toEqual(['NEXT_VISIT', 'BIRTHDAY'])
    expect(cards.hadAdOrLink).toBe(true)
  })

  it('a card with a link: told too; neither: nothing to tell', () => {
    expect(known({ ...sent, cards: [slot('NEXT_VISIT', { ...saved, link: { site: 'YOUTUBE', page: 'VIDEO', url: 'https://x' } })] }).hadAdOrLink).toBe(true)
    expect(known({ ...sent, cards: [slot('NEXT_VISIT', { ...saved, link: null }), slot('NEW_PEOPLE', null)] }).hadAdOrLink).toBe(false)
  })
})
