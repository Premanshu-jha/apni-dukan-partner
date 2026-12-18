import { LANGUAGES, type Lang } from '../../i18n'
import { ordinal } from './ordinal'

describe('the loyalty rule’s ordinal ({nth}), as each language writes it (Lakshmi’s forms)', () => {
  it('English by its rules: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, 22nd, 23rd', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map((n) => ordinal(n, 'en'))).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd'])
  })
  it('hi and mr: 1–4 in words, then the number with its ending; te, ta, kn: the number with its ending', () => {
    expect([1, 4, 6].map((n) => ordinal(n, 'hi'))).toEqual(['पहली', 'चौथी', '6वीं'])
    expect([2, 6].map((n) => ordinal(n, 'mr'))).toEqual(['दुसऱ्या', '6व्या'])
    expect(ordinal(6, 'te')).toBe('6వ')
    expect(ordinal(6, 'ta')).toBe('6-வது')
    expect(ordinal(6, 'kn')).toBe('6ನೇ')
  })
})

it('takes every language the app has (its own list of them is the same as i18n’s)', () => {
  const all: Lang[] = LANGUAGES.map((l) => l.code)
  for (const lang of all) expect(ordinal(6, lang)).toMatch(/6/)
})
