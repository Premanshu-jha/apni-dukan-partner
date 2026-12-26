import type { WorkPhoto } from '../../api/salonPage'
import { ApiError } from '../../api/errors'
import { backAgain, forgetTrouble, rememberTrouble } from './workTrouble'
import { goodText, photoRefused, saysText, textRefused } from './words'

const photo = (id: string, state: WorkPhoto['state']) => ({ id, state }) as WorkPhoto

describe('the words of the salon\'s page', () => {
  it('a ready line in the reader\'s language, her own as typed, one this app doesn\'t know as none', () => {
    expect(saysText({ readyLine: 'ready1', ownWords: null })).toBe('We listen first, then we start.')
    expect(saysText({ readyLine: null, ownWords: 'Since 2004' })).toBe('Since 2004')
    expect(saysText({ readyLine: 'ready9', ownWords: null })).toBeNull()
    expect(saysText(null)).toBeNull()
  })
  it('"Women staff" only while customers see it', () => {
    const women = (state: string) => ({ goodToKnow: ['AC'], womenStaff: { state } }) as never
    expect(goodText(women('ON'))).toBe('Women staff · AC')
    expect(goodText(women('HIDDEN'))).toBe('AC')
    expect(goodText({ goodToKnow: [], womenStaff: { state: 'OFF' } } as never)).toBeNull()
  })
  it('every reason has words, one from a newer backend too', () => {
    for (const r of ['COPIED', 'UNSURE', 'UNDER_18', 'MADE_WITH_AI', 'OTHER', 'A_NEW_ONE', null]) expect(photoRefused(r)).toMatch(/^\S.{5,}/)
    expect(textRefused(new ApiError(400, { code: 'PAGE_TEXT_REFUSED', message: '', details: { reason: 'LINK' } }))).toBe('Take out the link.')
    expect(textRefused(new Error('x'))).toBeNull()
  })
  it('a photo seen hidden and now on is "back", until told; one removed is forgotten', () => {
    rememberTrouble('s1', [photo('a', 'HIDDEN'), photo('b', 'REFUSED'), photo('c', 'ON')])
    const later = [photo('a', 'ON'), photo('c', 'ON')]
    rememberTrouble('s1', later)
    expect(backAgain('s1', later)).toEqual(['a'])
    expect(backAgain('s2', later)).toEqual([])
    forgetTrouble('s1', 'a')
    expect(backAgain('s1', later)).toEqual([])
  })
})
