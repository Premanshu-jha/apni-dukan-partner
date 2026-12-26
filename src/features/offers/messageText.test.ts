import { describe, expect, it } from 'vitest'
import { t } from '../../i18n'
import { cardMessageText, endText, messageWhen, previewMessageText, publishedText } from './messageText'

const now = new Date('2026-12-22T16:30:00Z')   // 10:00 PM in India
const nineTomorrow = '2026-12-23T03:30:00Z'
const few = { count: null, fewerThan5: true }
const many = { count: 30, fewerThan5: false }

describe('the offer message wording', () => {
  it('reads the day and time from what the backend gives', () => {
    expect(messageWhen(t, nineTomorrow, now)).toBe('tomorrow at 9\u00a0AM')
    expect(messageWhen(t, nineTomorrow, new Date('2026-12-23T01:00:00Z'))).toBe('today at 9\u00a0AM')
    expect(messageWhen(t, '2026-12-26T09:30:00Z', now)).toBe('on 26 Dec at 3\u00a0PM')
  })

  it('never says a number below 5, nor "nobody"', () => {
    const texts = [
      previewMessageText(t, { goes: true, now: true, at: nineTomorrow, customers: few, why: null }),
      cardMessageText(t, { state: 'SENT', at: nineTomorrow, customers: few }, now),
      publishedText(t, { state: 'WAITING', at: nineTomorrow, customers: few }, now),
      endText(t, { state: 'SENT', at: nineTomorrow, customers: few }),
    ]
    expect(texts[0]).toBe('The message goes now to fewer than 5 customers, maybe none.')
    expect(texts[1]).toBe('Message sent to fewer than 5 customers, maybe none')
    for (const text of texts) expect(text).not.toMatch(/\b0\b|nobody|already had/i)
    expect(texts[3]).toMatch(/^The message has already gone\./)
  })

  it('says why none goes, and nothing for a reason it does not know', () => {
    const none = { goes: false, now: false, at: null, customers: null }
    expect(previewMessageText(t, { ...none, why: 'NO_CUSTOMERS' })).toBe('No message goes yet: nobody has visited through the app.')
    expect(previewMessageText(t, { ...none, why: 'OVER_BEFORE' })).toContain('The offer is over before')
    expect(previewMessageText(t, { ...none, why: 'NOTHING_LOWER' })).toBeNull()
    expect(previewMessageText(t, { ...none, why: 'ALL_HAD_ONE' })).toBeNull()
  })

  it('gives no number while another offer goes first', () => {
    expect(previewMessageText(t, { goes: true, now: false, at: nineTomorrow, customers: null, afterAnother: true, why: null })).toContain("other offer's message goes first")
    expect(cardMessageText(t, { state: 'WAITING', at: nineTomorrow, customers: null, afterAnother: true }, now)).toBe("Message after your other offer's")
  })

  it('tells a waiting message from a sent one', () => {
    expect(cardMessageText(t, { state: 'WAITING', at: nineTomorrow, customers: many }, now)).toBe('Message tomorrow at 9\u00a0AM to 30 or more customers')
    expect(cardMessageText(t, { state: 'WAITING', at: '2026-12-22T16:00:00Z', customers: many }, now)).toBe('Message going now to 30 or more customers')
    expect(cardMessageText(t, { state: 'NONE', at: null, customers: null }, now)).toBe('No message sent')
    expect(endText(t, { state: 'WAITING', at: nineTomorrow, customers: many })).toMatch(/^The message hasn't gone yet, so nobody will get it\. New bookings/)
    expect(endText(t, { state: 'SENT', at: nineTomorrow, customers: many })).toMatch(/^30 or more customers already got the message\./)
    expect(endText(t, undefined)).toMatch(/^New bookings will be at the normal price/)
  })
})
