import { describe, expect, it } from 'vitest'
import { lineProblem } from '../../api/whatsapp'
import { t } from '../../i18n'
import { linePreview } from './OwnLine'

describe("the salon's own line", () => {
  it('says at once what the backend refuses: a link, a web or email address, a phone number', () => {
    expect(lineProblem('10% off on your next visit!')).toBeNull()
    expect(lineProblem('Open till 10 pm, Sundays too')).toBeNull()
    expect(lineProblem('See www.neemtree.in')).toBe('link')
    expect(lineProblem('neemtree.com')).toBe('link')
    expect(lineProblem('https://x.y')).toBe('link')
    expect(lineProblem('write to us@neem.in')).toBe('link')
    expect(lineProblem('Call 98480 12345')).toBe('phone')
    expect(lineProblem('Call (984) 801-23')).toBe('phone')
    expect(lineProblem('12345 is five digits')).toBeNull()
  })
  it('the whole message as the customer reads it: the line after the text, after a space; nothing without one', () => {
    expect(linePreview(t, 'birthday', 'Neem Tree Salon', 'Haircut', '  A free head massage today!  ')).toEqual({
      title: 'Happy birthday!',
      body: 'Wishes from Neem Tree Salon, on Clozest. A free head massage today!',
    })
    expect(linePreview(t, 'comeBack', 'Neem Tree Salon', 'Haircut', '').body).toBe(
      "It's been 2 weeks since your Haircut at Neem Tree Salon. Book your next visit in a few taps.",
    )
  })
})
