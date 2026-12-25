import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { retryBusy, retryDelay } from './errors'

/**
 * Grow and Pro stream A (backend feat/grow-pro docs/grow-pro/api.md §1): a walk-in number's WhatsApp yes, birthdays
 * and the month's WhatsApp count. The app shows what the plan has; the backend checks again (409 PLAN_FEATURE).
 */

/**
 * The version of the walk-in tick's words on screen (`day.walkInWaOk`: one thank-you, with a link to the
 * salon's page), sent with `whatsappOk: true` (api.md 1.1): the day those words went live. The backend's
 * CustomerStore.WORDS_CURRENT is the same; a yes to the words of 21 Dec 2026 still counts there.
 */
export const WA_WORDS = '2026-12-25'

/**
 * A number's WhatsApp state at this salon: YES (under the current words), YES_OLD_WORDS (the first words: reminders
 * only), STOPPED (replied STOP: nothing goes from any salon), NO (also a yes at another salon only).
 */
export type WhatsAppState = 'YES' | 'YES_OLD_WORDS' | 'STOPPED' | 'NO'

/** A birthday: day and month, never the year. */
export interface Birthday {
  month: number
  day: number
}

/** POST /salon/walk-ins/number (api.md 1.2) */
export interface NumberState {
  whatsApp: WhatsAppState
  /** When the yes (or the STOP) was given; null for NO */
  since: string | null
  birthday: Birthday | null
  /** The plan has WhatsApp (Grow, Pro); false on Start: no tick */
  available: boolean
  /** This month's messages are used up (W04); null on Start */
  capUsedUp: boolean | null
}

/** GET /salon/customers/{id}/whatsapp (api.md 1.3), and the answer of PUT and DELETE .../birthday */
export interface CustomerWhatsApp {
  /** Null for an online customer, or a walk-in without a number */
  whatsApp: WhatsAppState | null
  since: string | null
  /** A walk-in's at this salon, or an online customer's own (online: true, read-only) */
  birthday: Birthday | null
  online: boolean
  /** This salon's last wish; null if never */
  wishedOn: string | null
  /** A walk-in with YES and no birthday, on Grow/Pro */
  canAddBirthday: boolean
}

/** GET /salon/whatsapp/month (api.md 1.5): `cap` is 0 on every plan since 21 Dec 2026 (no monthly count); restarts on the 1st (India time) */
export interface WhatsAppMonth {
  used: number
  cap: number
  /** The month's first day, "2026-12-01" */
  month: string
  /**
   * WhatsApp is set up (provider and templates: backend #132). False: nothing goes on WhatsApp yet, so the app promises
   * nothing (no cap line, no count, no "goes on WhatsApp" lines). Absent (an older backend): taken as set up.
   */
  live?: boolean
}

const S = '/api/v1/salon'

export const whatsAppKeys = {
  /** Every number looked up at the counter (a prefix: a new walk-in marks them stale) */
  numbers: ['salon', 'walk-in-number'] as const,
  number: (phone: string) => ['salon', 'walk-in-number', phone] as const,
  customer: (id: string) => ['salon', 'customers', 'whatsapp', id] as const,
  month: ['salon', 'whatsapp-month'] as const,
}

export const whatsAppApi = {
  /** The phone goes in the body, never in a URL (api.md §0) */
  number: (phone: string) => // waWords: the words of the tick this app shows; without today's, the server offers no tick (older apps' words promise reminders that no longer go)
  api<NumberState>('POST', `${S}/walk-ins/number`, { body: { phone, waWords: WA_WORDS } }),
  customer: (id: string) => api<CustomerWhatsApp>('GET', `${S}/customers/${encodeURIComponent(id)}/whatsapp`),
  setBirthday: (id: string, b: Birthday) =>
    api<CustomerWhatsApp>('PUT', `${S}/customers/${encodeURIComponent(id)}/birthday`, { body: { month: b.month, day: b.day } }),
  removeBirthday: (id: string) => api<CustomerWhatsApp>('DELETE', `${S}/customers/${encodeURIComponent(id)}/birthday`),
  month: () => api<WhatsAppMonth>('GET', `${S}/whatsapp/month`),
}

/** A typed number's state at the counter; only when {@code enabled} (a mobile number typed, the plan has WhatsApp). */
export function useNumberState(phone: string | null, enabled: boolean) {
  return useQuery({
    queryKey: whatsAppKeys.number(phone ?? ''),
    queryFn: () => whatsAppApi.number(phone!),
    enabled: enabled && phone != null,
    // Read once per number while the form is open: typing it again doesn't ask again for a minute
    staleTime: 60_000,
    // 503 SERVICE_BUSY (the lookups' count couldn't be checked): tried again after its Retry-After, then said plainly
    retry: retryBusy,
    retryDelay,
  })
}

/** A customer's WhatsApp and birthday rows (owner and helpers). */
export function useCustomerWhatsApp(id: string, enabled: boolean) {
  return useQuery({
    queryKey: whatsAppKeys.customer(id),
    queryFn: () => whatsAppApi.customer(id),
    enabled: enabled && id !== '',
    retry: false,
  })
}

/** This month's WhatsApp count (anyone in the salon). */
export function useWhatsAppMonth(enabled: boolean) {
  return useQuery({
    queryKey: whatsAppKeys.month,
    queryFn: whatsAppApi.month,
    enabled,
    staleTime: 60_000,
    retry: false,
  })
}

/**
 * Whether WhatsApp messages go out now (GET /salon/whatsapp/month's `live`): true only once the backend says so; null
 * while it isn't known (loading, a failed read, not asked). Every line that says a message goes on WhatsApp waits for
 * true.
 */
export function useWhatsAppLive(enabled: boolean): boolean | null {
  const month = useWhatsAppMonth(enabled)
  if (!enabled || !month.data) return null
  return month.data.live !== false
}

/** The days a month has (29 February allowed: wished on 28 February in other years). */
export function daysIn(month: number): number {
  return [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31
}

/** The first day of the month after {@code month} ("2026-12-01" or "2026-12-17" → "2027-01-01"). */
export function nextMonthStart(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
}

/**
 * The salon's own line in its in-app come-back reminder and birthday wish (api.md 3, "The salon's own line"): one line,
 * at most 100 characters, no link, web or email address and no run of 6 digits. Added after each message's text when it
 * goes, so a change counts for every message not sent yet. `plan`: the salon's plan has these messages (Grow, Pro).
 */
export interface MessageLines {
  comeBack: string | null
  birthday: string | null
  plan: boolean
}
export const LINE_MAX = 100
export const messageLinesKey = ['salon', 'message-lines'] as const
export const linesApi = {
  /** Owner and helpers. */
  get: () => api<MessageLines>('GET', '/api/v1/salon/message-lines'),
  /** Owner: a field left out stays, "" removes it. 400 VALIDATION_FAILED naming the field; 409 PLAN_FEATURE on Start. */
  put: (lines: { comeBack?: string; birthday?: string }) => api<MessageLines>('PUT', '/api/v1/salon/message-lines', { body: lines }),
}
export function useMessageLines(enabled = true) {
  return useQuery({ queryKey: messageLinesKey, queryFn: linesApi.get, enabled, retry: retryBusy, retryDelay })
}

/**
 * What the backend refuses in a line, said before sending (SalonWhatsApp.line; the backend checks again): a link or a
 * web or email address, or 6 or more digits with at most two spaces, brackets, dots, plus or dash between them.
 */
export function lineProblem(line: string): 'link' | 'phone' | null {
  if (/https?:|www\.|\b[\p{L}\p{N}-]+\.(?:com|in|net|org|co|io|me|app|info|biz|link|ly|to|xyz|shop|online|site)\b|\S@\S/iu.test(line)) return 'link'
  if (/\p{Nd}(?:[ ().+-]{0,2}\p{Nd}){5,}/u.test(line)) return 'phone'
  return null
}
