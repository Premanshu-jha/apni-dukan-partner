import type { MessageCount, OfferMessage, PreviewMessage } from '../../api/offers'
import type { t as translate } from '../../i18n'
import { CUSTOMER_APP_ON_PLAY } from '../../lib/config'
import { addDays, dateOfIst, hhmmIst, shortDay, todayIst } from '../../lib/ist'
import { shortClock } from '../dashboard/dashText'

/** "today at 9 AM", "tomorrow at 9 AM", "on 3 Jan at 9 AM": read from the time the backend gives. */
export function messageWhen(t: typeof translate, at: string, now: Date = new Date()): string {
  const date = dateOfIst(at)
  const time = shortClock(hhmmIst(at))
  const today = todayIst(now)
  if (date === today) return t('offers.msgToday', { time })
  if (date === addDays(today, 1)) return t('offers.msgTomorrow', { time })
  return t('offers.msgOnDay', { date: shortDay(date, now), time })
}

/** The sentence with its number, or with "fewer than 5" (which may be nobody: never "0"). */
function counted(t: typeof translate, key: string, c: MessageCount | null, values: Record<string, string> = {}): string | null {
  if (!c) return null
  if (c.fewerThan5 || c.count === null) return t(`${key}Few`, values)
  return t(key, { ...values, count: c.count })
}

/** What the check before publishing says about the message; null: nothing to say. */
export function previewMessageText(t: typeof translate, m: PreviewMessage): string | null {
  if (!m.goes) {
    if (m.why === 'OVER_BEFORE') return t('offers.msgOverBefore')
    return m.why === 'NO_CUSTOMERS' ? t('offers.msgNoCustomers') : null
  }
  if (m.afterAnother) return t('offers.msgAfterAnother')
  if (m.now || !m.at) return counted(t, 'offers.msgNow', m.customers)
  return counted(t, 'offers.msgLater', m.customers, { when: messageWhen(t, m.at) })
}

const waiting = (m: OfferMessage, now: Date) => m.at !== null && Date.parse(m.at) > now.getTime()

/** The offer's card: "Message tomorrow at 9 AM to 34 customers". */
export function cardMessageText(t: typeof translate, m: OfferMessage, now: Date = new Date()): string {
  if (m.state === 'NONE') return t('offers.noMessage')
  if (m.afterAnother) return t('offers.msgCardAfter')
  if (m.state === 'SENT') return counted(t, 'offers.msgCardSent', m.customers) ?? t('offers.msgGone')
  const text = waiting(m, now)
    ? counted(t, 'offers.msgCardLater', m.customers, { when: messageWhen(t, m.at!, now) })
    : counted(t, 'offers.msgCardNow', m.customers)
  return text ?? t('offers.noMessage')
}

/** Right after publishing. */
export function publishedText(t: typeof translate, m: OfferMessage, now: Date = new Date()): string {
  if (m.state === 'NONE') return t('offers.publishedNoMessage')
  const then = m.afterAnother
    ? t('offers.msgAfterAnother')
    : m.state === 'SENT'
      ? (counted(t, 'offers.msgSent', m.customers) ?? t('offers.msgGone'))
      : waiting(m, now)
        ? counted(t, 'offers.msgLater', m.customers, { when: messageWhen(t, m.at!, now) })
        : counted(t, 'offers.msgNow', m.customers)
  return [t(CUSTOMER_APP_ON_PLAY ? 'offers.msgPublished' : 'offers.msgPublishedSoon'), then].filter(Boolean).join(' ')
}

/** Before ending an offer: what happens to its message. */
export function endText(t: typeof translate, m: OfferMessage | undefined): string {
  const message =
    m?.state === 'WAITING' ? t('offers.msgEndWaiting') : m?.state === 'SENT' ? (m.customers && !m.customers.fewerThan5 ? counted(t, 'offers.msgEndSent', m.customers) : t('offers.msgGone')) : null
  return [message, t('offers.endExplain')].filter(Boolean).join(' ')
}
