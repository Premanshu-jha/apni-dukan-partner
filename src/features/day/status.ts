import type { Appointment, AppointmentStatus } from '../../api/types'
import { t } from '../../i18n'
import { serviceName } from '../../lib/serviceName'

/** Each status's words, as keys (translated when asked for, so they follow the language). */
const STATUS_KEYS: Record<AppointmentStatus, string> = {
  CONFIRMED: 'day.statusConfirmed',
  IN_SERVICE: 'day.statusInService',
  COMPLETED: 'day.statusCompleted',
  CANCELLED_BY_CUSTOMER: 'day.statusCancelledByCustomer',
  CANCELLED_BY_SALON: 'day.statusCancelledBySalon',
  NO_SHOW: 'day.statusNoShow',
  BLOCKED: 'day.statusBlocked',
  REMOVED: 'day.statusRemoved',
}

export function statusText(status: AppointmentStatus): string {
  return t(STATUS_KEYS[status])
}

/** The short words for a status in a card's pill (it sits beside the name: never wraps, so kept short). */
const PILL_KEYS: Partial<Record<AppointmentStatus, string>> = {
  CONFIRMED: 'day.pillConfirmed',
  IN_SERVICE: 'day.pillInService',
  COMPLETED: 'day.pillCompleted',
  CANCELLED_BY_CUSTOMER: 'day.pillCancelledByCustomer',
  CANCELLED_BY_SALON: 'day.pillCancelledBySalon',
  NO_SHOW: 'day.pillNoShow',
}

/** Missed at first, then he came and was added as a walk-in: the backend closes it as cancelled by the salon, with this code. */
export function cameLate(a: Pick<Appointment, 'cancelReasonCode'>): boolean {
  return a.cancelReasonCode === 'CAME_LATE'
}

/** A card's pill: "Not started" for a booking not started on time, else its status in short. */
export function pillText(a: Pick<Appointment, 'status' | 'notStarted' | 'cancelReasonCode'>): string {
  if (cameLate(a)) return t('day.cameLate')
  if (a.notStarted) return t('day.pillNotStarted')
  const key = PILL_KEYS[a.status]
  return key ? t(key) : statusText(a.status)
}

/** The words for a status the backend names as text; a status the app doesn't know stays as sent. */
export function statusTextOr(status: string): string {
  const key = STATUS_KEYS[status as AppointmentStatus] as string | undefined
  return key ? t(key) : status
}

/** What is sent when one booked by phone is taken off, as the server asks: a mark, not words to show. */
export const TAKEN_OFF = 'Taken off'

export type Tone = 'brand' | 'good' | 'warn' | 'bad' | 'muted'

export function statusTone(a: Appointment): Tone {
  if (cameLate(a)) return 'muted'
  if (a.status === 'CONFIRMED') return a.notStarted ? 'warn' : 'brand'
  if (a.status === 'IN_SERVICE') return 'good'
  if (a.status === 'COMPLETED') return 'muted'
  if (a.status === 'NO_SHOW' || a.status === 'CANCELLED_BY_SALON' || a.status === 'CANCELLED_BY_CUSTOMER') return 'bad'
  return 'muted'
}

/** "Booking", "Walk-in", "Booked by phone", "Break", "Leave", "Closed". */
export function kindText(a: Appointment): string {
  if (a.kind === 'BOOKING') return t('day.kindBooking')
  if (a.kind === 'WALK_IN') return t(a.byPhone ? 'day.kindPhone' : 'day.kindWalkIn')
  if (a.blockType === 'BREAK') return t('day.kindBreak')
  if (a.blockType === 'LEAVE') return t('day.kindLeave')
  return t('day.kindClosed')
}

/** Who the appointment is for: the customer's name, the walk-in's name, or a plain word. */
export function whoText(a: Appointment): string {
  if (a.kind === 'BOOKING') return a.customerName || t('day.customer')
  if (a.kind === 'WALK_IN') return a.guestName || t(a.byPhone ? 'day.customer' : 'day.walkInCustomer')
  return kindText(a)
}

/** Still on the books: shown first and counted in the barber's day. */
export function isLive(a: Appointment): boolean {
  return a.status === 'CONFIRMED' || a.status === 'IN_SERVICE' || a.status === 'BLOCKED'
}

export function servicesText(a: Appointment): string {
  return a.services.map((s) => serviceName(s.name)).join(', ')
}

export function totalPaise(a: Appointment): { paise: number; from: boolean; listPaise: number | null; offer: boolean; booked: boolean } {
  const reward = a.services.some((s) => s.pricedAs === 'LOYALTY' && s.listPricePaise != null)
  return {
    paise: a.services.reduce((sum, s) => sum + s.pricePaise, 0),
    from: a.services.some((s) => s.priceIsFrom),
    // Crossed out only for a loyalty reward: an offer's price is shown alone
    listPaise: reward ? a.services.reduce((sum, s) => sum + (s.pricedAs === 'LOYALTY' ? (s.listPricePaise ?? s.pricePaise) : s.pricePaise), 0) : null,
    // Booked at an offer that was really lower
    offer: a.services.some((s) => s.offerPrice?.lower === true),
    // Booked at an offer's price that isn't lower: said, so the usual price he knows isn't charged
    booked: a.services.some((s) => s.pricedAs === 'OFFER') && !a.services.some((s) => s.offerPrice?.lower === true),
  }
}

/** New random key for one walk-in, so a retried tap never adds it twice. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID()
}

/** The customer chose this booking's barber, and it is still with him (design 2.12). */
export function askedHere(a: Appointment): boolean {
  return Boolean(a.requestedStaffName) && a.requestedStaffId === a.staffId
}
