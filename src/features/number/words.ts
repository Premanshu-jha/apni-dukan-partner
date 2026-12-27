import type { PublicNumber } from '../../api/publicNumber'
import { t } from '../../i18n'
import { dateTimeIst, IST, local, timeIst, dateOfIst, todayIst } from '../../lib/ist'
import { normalizePhone } from '../../lib/phone'

/** As customers read it: "+91 98480 12345" for a mobile; a landline with its area code as we keep it ("04023456789"). Never broken over two lines. */
export function numberText(number: string): string {
  const m = /^([6-9]\d{4})(\d{5})$/.exec(number)
  return m ? `+91\u00a0${m[1]}\u00a0${m[2]}` : number
}

/**
 * What she typed is. A landline: the area code and the number, ten digits after the 0, and not a mobile. `both`: typed with a 0 in
 * front it reads as either (080 2345 6789 is Bengaluru's), so she may say that it is a landline.
 */
export function kindOf(typed: string): 'mobile' | 'both' | 'landline' | null {
  const digits = typed.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')
  if (normalizePhone(typed)) return digits.startsWith('0') ? 'both' : 'mobile'
  return /^0?[1-9]\d{9}$/.test(digits) ? 'landline' : null
}

/** "3 January", the first day without new online bookings. */
export function stopDay(on: string): string {
  const at = new Date(`${on}T06:30:00Z`)
  return local(at, IST, { day: 'numeric', month: 'long' }) ?? at.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: IST })
}

/** When a code can be asked for again: the time today, with the day when it is another one. */
export function againAt(seconds: number | null, now = Date.now()): string {
  const at = new Date(now + (seconds ?? 60) * 1000).toISOString()
  return dateOfIst(at) === todayIst(new Date(now)) ? timeIst(at) : dateTimeIst(at)
}

/** What comes of it for new online bookings, for a salon that is live; null: nothing to say. */
export function bookingsText(n: PublicNumber): string | null {
  if (n.bookings === 'STOPPED') return t(n.waiting?.landline ? 'number.stoppedLandline' : 'number.stopped', { phone: numberText(n.waiting?.number ?? '') })
  if (n.bookings === 'STOP_ON_A_DAY' && n.stopsOn) return t('number.stopsOn', { date: stopDay(n.stopsOn) })
  return null
}
