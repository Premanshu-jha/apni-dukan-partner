import { MockCards } from './cardsMock'
import './clock'   // the fixed clock first, before anything here reads the time
import { KiranaMock } from './kiranaMock'
import { GrowProMock, type PlanName } from './growPro'
import { walkInPhone } from './growPro/walkInsMock'
import { calendar, dashboardView, incomeYearView, type DashboardState } from './dashboardMock'
import { ChatMock, type ChatReply } from './chatMock'
import { SalonPageMock } from './pageMock'
import { PriceGroups } from './priceGroupMock'
import { TicketFilesMock, type ShownFile } from './ticketFiles'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { BrowserContext, Route } from '@playwright/test'

/**
 * A time as the backend writes it (Instant.toString: 0, 3, 6 or 9 digits after the second) made the same length, so
 * comparing the text keeps time order, as Postgres orders timestamptz ("…00.120Z" is earlier than "…00.120456Z").
 */
function timeKey(iso: string): string {
  const m = /^(.*T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z$/.exec(iso)
  return m ? `${m[1]}.${(m[2] ?? '').padEnd(9, '0')}Z` : iso
}
/** Two times in time order (for sort), as the backend orders them. */
function compareTimes(a: string, b: string): number {
  const x = timeKey(a)
  const y = timeKey(b)
  return x < y ? -1 : x > y ? 1 : 0
}
/** Ids as Postgres orders them: character by character, not by locale. */
const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/**
 * A fake backend for the end-to-end tests. Shapes follow the backend's records (AuthResponses, ShopResponse,
 * SalonResponses, BookingResponses, InboxPage); errors follow ErrorResponse {code, message, details}, with the
 * backend's codes and rules (who may do what, versions, start window, conflicts). State lives per test.
 */
export const API = 'http://api.test'

/** An ETag as Spring's ShallowEtagHeaderFilter makes it: "0" and the MD5 of the body, in quotes. */
export function etagOf(body: string): string {
  return `"0${createHash('md5').update(body).digest('hex')}"`
}

/** If-None-Match holds this ETag (a list, weak or strong, or *), as the filter compares them. */
function matches(ifNoneMatch: string | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false
  return ifNoneMatch.split(',').some((t) => t.trim() === '*' || t.trim().replace(/^W\//, '') === etag)
}
/** A real 20-second video (64×64, VP9 in MP4), played back as the salon video. */
const VIDEO = readFileSync(resolve('e2e/fixtures/salon-20s.mp4'))
const IST = 5.5 * 3600_000
const P = '/api/v1'
/** AuthService refresh grace (app.auth.refresh-grace-seconds, 30), and its retry time (RETRY_GRACE, 60 s). */
const REFRESH_GRACE_MS = 30_000
const RETRY_GRACE_MS = 60_000

export type Role = 'OWNER' | 'HELPER' | 'BARBER'
export type Status = 'DRAFT' | 'PENDING_VISIT' | 'APPROVED' | 'SUSPENDED'

/** The partner privacy policy in force (backend: app.policy.partner-version; the app's BUSINESS.policiesUpdated). */
export const POLICY_VERSION = '2026-12-28'

export interface MockUser {
  id: string
  phone: string
  name: string | null
  email: string | null
  emailVerified: boolean
  admin: boolean
  /** users.language (V83): the language the account reads; null: none saved. */
  language?: string | null
}

/** The six languages users.language accepts (its CHECK). */
export const USER_LANGUAGES = ['en', 'hi', 'te', 'mr', 'ta', 'kn']

/** ReviewReason: the field team's fixed reasons for sending a shop back, asking for a fix, or declining an address. */
export const REVIEW_REASONS = [
  'SHOP_FRONT_PHOTO', 'BOARD_NOT_VISIBLE', 'INSIDE_PHOTOS', 'LICENCE_UNREADABLE', 'LICENCE_NAME_MISMATCH', 'LICENCE_EXPIRED',
  'LICENCE_WRONG_TYPE', 'ADDRESS_WRONG', 'PIN_WRONG_PLACE', 'SERVICES_MISSING', 'HOURS_MISSING', 'VIDEO_UNCLEAR', 'OWNER_NAME', 'OTHER',
]

export interface Call {
  method: string
  path: string
  body: unknown
  auth: string | null
  idempotencyKey: string | null
  contentType: string | null
  /** When it arrived (ms), to check the waits between retries. */
  at: number
}

type Json = Record<string, unknown>

/** A name as SalonSetupService compares it: without spaces, small and capital letters alike */
function letters(name: unknown): string {
  return String(name).replace(/[\s\p{Z}]+/gu, '').toLowerCase()
}

/** A customer as the backend sends them with app.customers.show-phones off: only a walk-in's number. */
function hidePhone(c: Json): Json {
  return c.kind === 'WALK_IN' ? c : { ...c, phone: null }
}

export function todayIst(): string {
  return new Date(Date.now() + IST).toISOString().slice(0, 10)
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** SalonOfferService.ownerView: ENDED (ended early, or past its last day), UPCOMING or RUNNING. */
function offerState(o: Json): 'RUNNING' | 'UPCOMING' | 'ENDED' {
  const v = o.offer as Json
  if (o.endedAt || (v.endsOn as string) < todayIst()) return 'ENDED'
  return (v.startsOn as string) > todayIst() ? 'UPCOMING' : 'RUNNING'
}

/** "12 Nov" for a yyyy-MM-dd date (SalonOfferService.DAY). */
function shortDay(date: string): string {
  const [, m, d] = date.split('-').map(Number)
  return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`
}

/** SalonOffer.priceOf: down to the rupee, never below ₹1. */
function offerPriceOf(paise: number, pct: number): number {
  if (paise <= 0) return paise
  return Math.max(1, Math.floor((paise * (100 - pct)) / 10000)) * 100
}

export function istInstant(date: string, hhmm: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = hhmm.split(':').map(Number)
  return new Date(Date.UTC(y, m - 1, d, h, min) - IST).toISOString()
}

/** An instant n minutes from now, on the minute. */
export function minutesFromNow(n: number): string {
  const t = Date.now() + n * 60_000
  return new Date(t - (t % 60_000)).toISOString()
}

export const SERVICES = [
  { id: 'v1', name: 'Haircut', durationMinutes: 30, pricePaise: 20000, priceIsFrom: false, active: true, sortOrder: 0, returnAfterDays: 21, version: 0 },
  { id: 'v2', name: 'Beard trim', durationMinutes: 15, pricePaise: 10000, priceIsFrom: false, active: true, sortOrder: 1, returnAfterDays: 7, version: 0 },
  { id: 'v3', name: 'Hair colour', durationMinutes: 60, pricePaise: 80000, priceIsFrom: true, active: true, sortOrder: 2, returnAfterDays: 30, version: 0 },
]

/** GET /salon/service-catalog (ServiceCatalog), the first few. */
/** GET /salon/dashboard/free-days: the sample, every day free. */
export function freeDaysSample(shopId: string) {
  const { today } = calendar()
  const day = (n: number) => new Date(Date.parse(`${today}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
  const one = (kind: string, n: number, from: string | null = null, until: string | null = null) =>
    ({ kind, date: day(n), from, until, free: true, link: `/salons/${shopId}?day=${day(n)}` })
  return { takingBookings: true, days: [one('TODAY', 0), one('TOMORROW', 1), one('EMPTIEST', 7, '10:00', '12:00')] }
}

export const CATALOG = [
  { name: 'Haircut', durationMinutes: 30, returnAfterDays: 21 },
  { name: 'Beard trim', durationMinutes: 15, returnAfterDays: 7 },
  { name: 'Clean shave', durationMinutes: 20, returnAfterDays: 7 },
  { name: 'Hair wash', durationMinutes: 15, returnAfterDays: 0 },
  { name: 'Facial', durationMinutes: 45, returnAfterDays: 30 },
  // Those a price group counts and the list has since price groups ("Women's haircut" is in it too)
  { name: 'Eyebrow threading', durationMinutes: 15, returnAfterDays: 14 },
  { name: 'Face clean-up', durationMinutes: 30, returnAfterDays: 21 },
  { name: 'Body massage, 60 minutes', durationMinutes: 60, returnAfterDays: 30 },
  // Part B's four (priceIsFrom); the backend orders the list by the salon's kind
  { name: 'Make-up', durationMinutes: 60, returnAfterDays: 0, priceIsFrom: true },
  { name: 'Bridal make-up', durationMinutes: 180, returnAfterDays: 0, priceIsFrom: true },
  { name: 'Bridal trial', durationMinutes: 60, returnAfterDays: 0, priceIsFrom: false },
  { name: 'Mehendi', durationMinutes: 60, returnAfterDays: 0, priceIsFrom: true },
  { name: 'Saree draping', durationMinutes: 30, returnAfterDays: 0, priceIsFrom: false },
]

/** SalonSetupService.hoursVersion: the week itself, in minutes. */
function hoursVersion(days: Json[]): string | null {
  if (!days.length) return null
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
  return [...days]
    .sort((a, b) => (a.weekday as number) - (b.weekday as number))
    .map((d) => `${d.weekday}:${m(d.open as string)}-${m(d.close as string)}`)
    .join(',')
}

/** An approved salon's week: open all day, every day, so no barber's hours fall outside. */
export const ALL_DAY = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, open: '00:00', close: '24:00' }))

/** Appointments per page of the upcoming list and the history (SalonDayService.UPCOMING_PAGE, HISTORY_PAGE). */
const PAGE = 100
/** Messages per page of the inbox (InboxService). */
const INBOX_PAGE = 30

/**
 * An instant's microseconds since 1970, from the backend's text ("…T04:30:00.123456Z"): the backend orders and
 * pages by the microsecond, so the fake does too (a JavaScript Date keeps only milliseconds).
 */
export function micros(instant: string): number {
  const fraction = (instant.match(/\.(\d+)Z$/)?.[1] ?? '').padEnd(6, '0').slice(0, 6)
  return Math.floor(Date.parse(instant) / 1000) * 1_000_000 + Number(fraction)
}

/** What Spring can read as an Instant query value (ISO-8601, in UTC). */
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?Z$/
/** This fake's appointment ids stand in for the backend's UUIDs: anything else is unreadable. */
const APPOINTMENT_ID = /^a\d+$/

const week = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, start: '00:00', end: '23:45' }))

/** PhoneNumbers.normalize: a 10-digit Indian mobile number (with +91, 0, spaces or dashes), else null. */
function normalizeMockPhone(input: unknown): string | null {
  if (typeof input !== 'string') return null
  let d = input.replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  return /^[6-9]\d{9}$/.test(d) ? d : null
}

/** PhoneNumbers.normalize: "+91 98480 12345" → "9848012345", or null. */
function normalize(input: unknown): string | null {
  let d = String(input ?? '').replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  return /^[6-9]\d{9}$/.test(d) ? d : null
}

export interface MockTicket {
  id: string
  number: string
  owner: string
  app: string
  subject: string | null
  message: string
  status: 'OPEN' | 'WAITING' | 'RESOLVED'
  createdAt: string
  lastMessageAt: string
  /** TicketService.MyTicket.lastReplyAt: support's latest message (null: none yet), whatever the status */
  lastReplyAt: string | null
  /** When it was resolved (tickets.resolved_at); null while open. */
  resolvedAt?: string | null
  /** When it was last opened again after a resolve (tickets.reopened_at): its dueBy counts from here. */
  reopenedAt?: string | null
  /** Every time the app opened it again (ticket_events REOPENED): 3 in a day, then 429 TOO_MANY_REOPENS. */
  reopens?: string[]
  messages: Array<{ seq: number; fromSupport: boolean; supportName: string | null; body: string; attachments: number; at: string; files?: ShownFile[]; about?: string | null }>
}

/** MessageText.subjectFrom: the message's first words, at most `max` characters (cut at a space, with "…"). */
function subjectFrom(message: string, max = 100): string {
  const first = message.replace(/\s+/g, ' ').trim()
  if (first.length <= max) return first
  const cut = first.lastIndexOf(' ', max - 1)
  return `${first.slice(0, cut > max / 2 ? cut : max - 1)}…`
}

/** TicketService.MyTicket */
function myTicket(t: MockTicket) {
  return {
    id: t.id, number: t.number, subject: t.subject, status: t.status, createdAt: t.createdAt, lastMessageAt: t.lastMessageAt, lastReplyAt: t.lastReplyAt,
    // Since V114: where it came from (the app is the ticket's source) and when it is due (15 days, from the last reopen)
    source: t.app,
    dueBy: t.status === 'RESOLVED' ? null : new Date(new Date(t.reopenedAt ?? t.createdAt).getTime() + 15 * 86_400_000).toISOString(),
    // Since V115: when it was resolved, and whether writing on it is taken (open, or resolved within 7 days)
    resolvedAt: t.status === 'RESOLVED' ? (t.resolvedAt ?? null) : null,
    canAdd: t.status !== 'RESOLVED' || (t.resolvedAt != null && Date.now() - Date.parse(t.resolvedAt) <= 7 * 86_400_000),
  }
}

/** TicketService.about: a screen key ("salon/day"), or 400 VALIDATION_FAILED. */
const ABOUT = /^[a-z0-9][a-z0-9/:_.-]{0,59}$/
const badAbout = (v: unknown) => v !== undefined && v !== null && String(v).trim() !== '' && !ABOUT.test(String(v).trim())

export class MockApi {
  user: MockUser = { id: 'u1', phone: '9848012345', name: null, email: null, emailVerified: false, admin: false, language: null }
  /**
   * The policy version each account agreed to (policy_consents, side PARTNER), by user id. No entry: an account from a
   * saved session, set up by the test (agreed already); at the code sign-in an account without a name is a new one and
   * has agreed to nothing (null).
   */
  agreed = new Map<string, string | null>()
  /** The policy in force; a test changes it to change the policy while someone is agreeing (409 POLICY_CHANGED). */
  policyVersion = POLICY_VERSION
  /** "Need help" tickets sent, in order. */
  tickets: MockTicket[] = []
  /** Support files (TicketFileService): photos and PDFs, videos to the fake R2. */
  ticketFiles = new TicketFilesMock(API, API)
  /** The support chat (SupportChat: one conversation per person, the same as the customer app's); a test seeds it and
   *  plays support with it. No visit is ever sent from this app. */
  chat = new ChatMock(() => this.user.id, () => null)
  /** Messages of theirs in the last hour, new questions included (TicketService: 429 TOO_MANY_MESSAGES past 20). */
  addedThisHour = 0
  /** The next N reads of My requests (GET /helpdesk/tickets) answer 503 SERVICE_BUSY, as the edge does when busy. */
  failMyRequests = 0
  /** Write to us's open list (GET /helpdesk/tickets?open=true) answers only after this long (a slow network). */
  openDelayMs = 0
  /** The next add to a request is saved, then its answer is lost on the way (the connection drops). */
  loseNextAddAnswer = false
  /** One request's read (GET /helpdesk/tickets/{id}) answers only after this long (a re-read that hangs). */
  oneDelayMs = 0
  /** Messages support moved from a request to another (TicketService.movedOut), by the request's id. */
  movedTo: Record<string, Array<{ ticketId: string; number: string; at: string }>> = {}
  /** A support reply on a ticket, as the admin website would add it (it then waits on the customer). */
  supportReplies(ticket: MockTicket, body: string, name = 'Neha', status: 'WAITING' | 'RESOLVED' = 'WAITING') {
    const at = new Date().toISOString()
    ticket.messages.push({ seq: ticket.messages.length + 1, fromSupport: true, supportName: name, body, attachments: 0, at })
    ticket.status = status
    ticket.resolvedAt = status === 'RESOLVED' ? at : null
    ticket.lastMessageAt = at
    ticket.lastReplyAt = at
    // TicketService.notifyReplied: "Support replied" in this app's list (never the reply's words)
    this.inbox.unshift({ id: `n${++this.n}`, type: 'PARTNERHELP_REPLIED', title: `Support replied on ${ticket.number}`, body: 'We replied to your question. Tap to read it.', url: `/help/requests/${ticket.id}`, sentAt: new Date().toISOString(), read: false })
  }
  /** A reply that also resolves the ticket (the admin website's "Reply and resolve"): lastReplyAt moves, status RESOLVED. */
  supportRepliesAndResolves(ticket: MockTicket, body: string, name = 'Neha') {
    this.supportReplies(ticket, body, name, 'RESOLVED')
  }
  /** Someone else's ticket (to check it is never shown). */
  addOthersTicket(): MockTicket {
    const t = this.newTicket('CUSTOMER', 'Not mine', 'Another account asked this.', 'someone-else')
    return t
  }
  newTicket(app: string, subject: string | null, message: string, owner = this.user.id): MockTicket {
    const n = 1001 + this.tickets.length
    const at = new Date().toISOString()
    const t: MockTicket = {
      id: `t${n}`, number: `CLZ-${n}`, owner, app, subject, message, status: 'OPEN', createdAt: at, lastMessageAt: at, lastReplyAt: null,
      messages: [{ seq: 1, fromSupport: false, supportName: null, body: message, attachments: 0, at }],
    }
    this.tickets.push(t)
    if (owner === this.user.id) this.addedThisHour++   // TicketService counts every message of theirs in the hour
    return t
  }
  /** Paths (with the query) answered 304 Not Modified, in order. */
  notModified: string[] = []
  calls: Call[] = []
  /** The backend's clock for the walk-in rules (null: the real time); a test that fixes the page's clock sets it too. */
  nowMs: number | null = null
  /** The person's shop (null = 404 NO_SHOP). */
  shop: Json | null = null
  /** The next answers to these paths (not GET) are lost after the call was done (outcome unknown in the app). */
  loseAnswers = 0
  loseAnswersOf: RegExp = /$^/
  /** The kirana counter's fake (/kirana/...): its products, bills, khata and UPI ID. */
  kirana = new KiranaMock()
  /** The Grow and Pro endpoints (e2e/growPro: a part per stream). */
  growPro = new GrowProMock()
  role: Role = 'OWNER'
  services: Json[] = SERVICES.map((s) => ({ ...s, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' }))
  staff: Json[] = [
    { id: 'st1', name: 'Ravi', active: true, serviceIds: ['v1', 'v2', 'v3'], hours: week, loginPhone: null, photoFileId: null, version: 0, invitedPhone: null, bestAt: [] },
    { id: 'st2', name: 'Imran', active: true, serviceIds: ['v1', 'v2'], hours: week, loginPhone: '9000000002', photoFileId: null, version: 0, invitedPhone: null, bestAt: [] },
  ]
  settings: Json = { minLeadMinutes: 30, maxDaysAhead: 14, version: null, updatedAt: null }
  /** The salon's opening hours (GET /salon/hours): the open days. */
  hours: Json[] = ALL_DAY.map((d) => ({ ...d }))
  /** The salon's ratings (GET /salon/ratings), newest first. */
  ratings: Json[] = []
  /**
   * The salon's customers as GET /salon/customers answers them (CustomerView: id, kind, name, phone, visits,
   * firstVisitAt, lastVisitAt, usual, regular, newCustomer, away); the mock orders them latest visit first, then id,
   * as CustomerStore does. Phones: a walk-in's only (an online customer's stays null, app.customers.show-phones off).
   */
  customers: Json[] = []
  /** Visits of walk-ins with neither a name nor a number (only counted). */
  unnamedWalkInVisits = 0
  /** Each customer's visits (VisitView: id, at, services, barber), by customer id, newest first. */
  customerVisits: Record<string, Json[]> = {}
  /** GET /salon/customers... answers 500 while set. */
  customersDown = false
  /** The customers (by id) the DUE list holds, as the backend's CustomerFilter.DUE works them out. */
  dueCustomerIds: string[] = []
  /** An older backend without the Dashboard: /salon/dashboard/status is 404 (no such path). */
  dashboardMissing = false
  /** The next N lists answer 503 SERVICE_BUSY with Retry-After: 2, as SalonCustomers' bulkhead does when full. */
  customersBusy = 0
  /**
   * The Dashboard's salon: its states (dashboardMock.ts: the design's sample, dated from today). Its plan is the plan in
   * effect (plansView().plan: the free trial's Pro too), as the backend's SalonDashboard follows it; a test may still
   * set `dashboard.plan` for a plan the subscription doesn't model.
   */
  dashboard: Omit<DashboardState, 'plan'> & { plan?: DashboardState['plan'] } = { empty: false, default14: false, busyWaiting: null, approvedOn: null }
  /** The plan the Dashboard answers for: the one a test set on `dashboard.plan`, else the plan in effect. */
  private dashboardState(): DashboardState {
    const inEffect = (this.subscription ? this.plansView().plan : 'START') as DashboardState['plan']
    return { ...this.dashboard, plan: this.dashboard.plan ?? inEffect }
  }
  /** The owner's answer about the business registration; kind null: not answered yet. */
  registrationAnswer: { kind: string | null; number: string | null } = { kind: 'NONE', number: null }
  /** An older backend: /salon/registration is 404. */
  registrationMissing = false
  /** "Not sure", asked again after 30 days: waiting, with the old answer still kept */
  registrationAskAgain = false
  private registrationView() {
    const { kind, number } = this.registrationAnswer
    const withNumber = ['GST', 'UDYAM', 'COMPANY']
    return {
      waiting: kind === null || this.registrationAskAgain, kind, number, answeredAt: kind ? '2026-12-23T06:30:00Z' : null, askAgainAt: null,
      shown: { paper: kind === null || kind === 'NOT_SURE' ? 'NOT_TOLD' : kind === 'NONE' ? 'NONE_GIVEN' : kind, ...(number ? { number } : {}) },
      choices: ['GST', 'UDYAM', 'COMPANY', 'TRADE_LICENCE', 'SHOP_REGISTRATION', 'NONE', 'NOT_SURE']
        .map((k) => ({ kind: k, numberShown: withNumber.includes(k), holdsPan: k === 'GST' })),
    }
  }
  /** GET /salon/dashboard answers 500 while set. */
  dashboardDown = false
  /** New on Clozest's list (NewCustomers), latest first. */
  newCustomers: Json[] = []
  /** GET /salon/dashboard/free-days; null: today, tomorrow and the next quiet time, all free. */
  freeDays: Json | null = null
  /** The salon's own lines in its in-app come-back reminders and birthday wishes (salon_message_lines). */
  messageLines: { comeBack: string | null; birthday: string | null } = { comeBack: null, birthday: null }
  /** "My own card" (part C): the cards saved. cardsMissing: a backend from before them (no such call). */
  cards = new MockCards()
  /** Offers (OwnerOffer rows, newest first) and how many past customers would get the message (RECIPIENTS) */
  offers: Json[] = []
  /** The salon's offer applying right now to walk-ins (SalonOffer.price at this minute): tests set it. */
  offerNow: { percentOff: number; serviceIds: string[]; until?: string | null } | null = null
  /** GET /salon/walk-ins/prices answers 500 every time while set. */
  walkInPricesDown = false
  /** The walk-ins asked for (their bodies), oldest first. */
  walkInRequests: Record<string, unknown>[] = []
  /** This person's day summaries (SalonSummaries): both on until switched off. */
  summaries = { morning: true, evening: true, weekly: true }
  /** The owner's "Get found on Google Maps too" card (GoogleListingService): shown while true. */
  googleMissing = false
  /** The owner's answer to that card. */
  googleAnswer: string | null = null
  offerCustomers = 3
  /** A message held for later goes at this time (null: now); `offersOld`: a backend that sends no `message` */
  offerMessageAt: string | null = null
  offersOld = false
  /** Nothing goes, for this reason (OVER_BEFORE: the offer ends before the message could) */
  offerWhy: string | null = null
  /** Another offer of his has its message first */
  offerAfterAnother = false

  /** The `message` of an offer preview or an offer, as the part B contract (with its Changes) words it. */
  private offerMessage(lowerServices: number) {
    const after = this.offerAfterAnother
    const goes = !this.offerWhy && lowerServices > 0 && this.offerCustomers > 0
    const now = this.offerMessageAt === null
    const at = goes ? (this.offerMessageAt ?? new Date().toISOString()) : null
    const n = this.offerCustomers
    // A private choice: the backend sends it rounded down (5, 10, 20, 30…)
    const customers = !goes || after ? null : n < 5 ? { count: null, fewerThan5: true } : { count: n < 10 ? 5 : Math.floor(n / 10) * 10, fewerThan5: false }
    return {
      preview: { goes, now: goes && now, at, customers, afterAnother: after, why: goes ? null : (this.offerWhy ?? (lowerServices ? 'NO_CUSTOMERS' : 'NOTHING_LOWER')) },
      offer: { state: !goes ? 'NONE' : now && !after ? 'SENT' : 'WAITING', at, customers, afterAnother: after },
    }
  }
  ratingSummary: Json = { count: 0, average: null, tags: [] }
  appointments: Json[] = []
  members: Json[] = []
  closures: Json[] = []
  pausedUntil: string | null = null
  /**
   * The messages that are in the list since every message is (the next round's contract, part 8): about money for the owner only; about
   * the account for the person, with no address. The words are the server's (notices/en.properties).
   */
  everyMessage() {
    const add = (type: string, title: string, body: string, url: string | null) =>
      this.inbox.push({ id: `n${++this.n}`, type, title, body, url, sentAt: new Date().toISOString(), read: false })
    if (this.role === 'OWNER') {
      add('SUBSCRIPTION_FIRST_CHARGE', "AutoPay's first payment is on 12 Jan", 'Your free trial ends on 12 Jan: Clozest Grow, ₹999, is taken by AutoPay then. To stop it, open Subscription in the app.', '/subscription')
      add('PLAN_CHANGE_REMIND', 'Finish changing your plan', "Finish changing to Clozest Pro in Clozest by 11 Jan. If you don't, your old AutoPay goes on as before.", '/subscription')
      add('PLAN_CHANGE_DROPPED', "Your plan didn't change", "Your change to Clozest Pro wasn't finished. Your plan and payments go on as before; you can change your plan again after your next payment.", '/subscription')
    }
    add('ACCOUNT_MOVED', 'Your account moved to a new number', "Your Clozest account was moved to a new phone number ending 2345. If this wasn't you, contact us at once: +91 63016 47629.", null)
    add('EMAIL_ADDED', 'Email added to your account', "pr•••@gmail.com was added to your Clozest account. If this wasn't you, contact us at once: +91 63016 47629.", null)
  }
  /** This person books as a customer too, and that is paused until this day (GET /auth/me/delete) */
  myBookingPausedDay: string | null = null
  /**
   * The salon's subscription (salon_subscriptions): null before approval (NONE). approvedSalon() starts a trial that
   * ends in 20 days. status is Razorpay's (null, CREATED, AUTHENTICATED, ACTIVE, HALTED, ...).
   */
  subscription: {
    trialEndsAt: string; paidUntil: string | null; status: string | null; subscriptionId: string | null; madeAt: number
    /** The plan the AutoPay (or the open checkout) is on (salon_subscriptions.plan); null: the trial's */
    plan?: string | null
    /** The plan the paid month was paid for (paid_plan); null: the trial's */
    paidPlan?: string | null
    /** Razorpay says the AutoPay is a card's (changed in place, no new approval) */
    card?: boolean
    /**
     * The salon pays through Google Play and Google is retrying a failed renewal (its grace period or account hold:
     * play_state IN_GRACE_PERIOD or ON_HOLD). Backend #149 (3120afc, Neha's N1): not AutoPay running, autoPayFailed
     */
    playRetrying?: boolean
  } | null = null
  /** The plans on sale and their prices (PlanCatalog: a plan without its Razorpay plan isn't listed). */
  planPrices: Record<string, number> = { START: 499, GROW: 999, PRO: 1999 }
  /** PlanCatalog.playProducts: the plans' Google Play products ({}: Google Play not set up on the server) */
  playProducts: Record<string, string> = {}
  /** The salon's waiting change of plan (salon_plan_changes: OPEN, PAID, APPROVED; then DONE, DROPPED, REPLACED). */
  planChange: {
    id: string; fromPlan: string | null; toPlan: string; status: string; amountPaise: number; daysLeft: number; cycleDays: number
    periodEnd: string; orderId: string | null; subscriptionId: string | null; startedAt: string | null; createdAt: number; card: boolean
  } | null = null
  /**
   * The salon's Razorpay AutoPay was opened in the Play Store app and its first payment was reported to Google: the
   * external transaction id its payments name there ("s-<subscription>", or a change's "d-<payment>"). The view sends
   * it only with ?app=play (PlansView.originalExternalTransactionId); null: the website's AutoPay, or not reported yet.
   */
  playOriginalId: string | null = null
  /** Razorpay was asked to cancel the AutoPay and hasn't confirmed (the view's autoPayStopPending, M3). */
  autoPayStopPending = false
  /** RateLimiter.tryHit's windows (key: [count, ends at]): an hour from the first hit, every hit counted */
  private hits = new Map<string, { count: number; endsAt: number }>()
  /** The clock the hourly limits read (a test pins it, follow-process §3a) */
  hourlyNow: () => number = () => Date.now()
  /** One more hit on {@code key}: null while within {@code max} this hour, else the refusal's message and Retry-After. */
  hourly(key: string, max: number, message: string): { message: string; retryAfter: number } | null {
    const now = this.hourlyNow()
    let w = this.hits.get(key)
    if (!w || now >= w.endsAt) {
      w = { count: 0, endsAt: now + 3_600_000 }
      this.hits.set(key, w)
    }
    w.count++
    return w.count <= max ? null : { message, retryAfter: Math.max(1, Math.round((w.endsAt - now) / 1000)) }
  }
  /** POST stop-autopay calls (a double tap is one stop) */
  stopAutoPayCalls = 0
  /** The salon's AutoPay is Google Play's: stop-autopay answers 409 STOP_IN_GOOGLE_PLAY */
  stopInGooglePlay = false
  /** Google was asked to stop the salon's Google Play renewal and hasn't confirmed (googlePlayStopPending). */
  googlePlayStopPending = false
  /** The counter's number reads (the WhatsApp state, the loyalty number, a number's prices): 120 distinct numbers an hour. */
  numberReads = new Map<string, { numbers: Set<string>; endsAt: number }>()
  /** The clock the number-lookup window reads (a test pins it, follow-process §3a); the backend's is Redis's TTL. */
  numberReadsNow: () => number = () => Date.now()
  /** The next this many number lookups answer 503 SERVICE_BUSY (Retry-After 5), as while Redis doesn't answer. */
  numberReadsBusy = 0
  /** The next this many POST /salon/walk-ins/prices (a typed number's prices) answer 503 SERVICE_BUSY. */
  pricesBusy = 0
  /** Numbers a shop is never handed over to (the Play review number, test phones and accounts): 409 HANDOVER_NOT_ALLOWED. */
  handoverNotAllowed = new Set<string>()
  /** The externalTransactionToken each POST /plan carried, as the backend keeps it: only with ?app=play, else null. */
  planTokens: Array<string | null> = []
  /** A change dropped this month with money on it (PlanChanges.Dropped), as the view sends it. */
  planDropped: Json | null = null
  /** Razorpay orders and subscriptions made for changes of plan, and the card AutoPays changed in place. */
  planOrdersMade = 0
  cardUpdates: string[] = []
  /** Razorpay's keys and plan are set (else 503 SUBSCRIPTIONS_OFF); and whether lapsed salons are really hidden. */
  paymentsReady = true
  subscriptionsEnforced = true
  /** POST /shops/me/subscription/checkout calls that asked "Razorpay" for a new subscription. */
  razorpaySubscriptionsMade = 0
  /** Razorpay subscriptions the checkout cancelled first (an old one still live: SubscriptionService.checkout). */
  razorpayCancelled: string[] = []
  /** Live Razorpay keys (rzp_live_): no "test mode" line. */
  liveKeys = false
  /** The next POST .../confirm never reaches the server (network dropped after the owner approved). */
  dropNextConfirm = false
  inbox: Json[] = []
  files: Json[] = []
  /** The staff id this person signs in as (a barber). */
  myStaffId: string | null = null
  /** Every active service's price for a walk-in now, as GET /salon/walk-ins/prices answers. */
  walkInPricesNow(): Record<string, unknown>[] {
    const o = this.offerNow
    return this.services.filter((v) => v.active).map((v) => {
      const covered = o && o.serviceIds.includes(v.id as string)
      return {
        serviceId: v.id,
        pricePaise: covered ? offerPriceOf(v.pricePaise as number, o.percentOff) : v.pricePaise,
        priceIsFrom: v.priceIsFrom,
        listPricePaise: covered ? v.pricePaise : null,
        offerUntil: covered ? (o.until ?? null) : null,
        // api.md §4.3: every item says how it is priced (GET has no number: an offer or the own price)
        pricedAs: covered ? 'OFFER' : 'LIST',
      }
    })
  }

  /** A server from before `mayAddWalkIns` and the invitations' `walkIns`: fields missing, and refused when sent. */
  beforeWalkInRight = false
  /** This person may add walk-ins (owner always). */
  walkIns = true
  /**
   * POST /shops/geocode (AddressLocator): where the typed address is, null for ADDRESS_NOT_FOUND, or 'off' for
   * GEOCODING_OFF (no Google key on the backend).
   */
  geocode: Json | null | 'off' | 'used-up' = { latitude: 28.6215, longitude: 77.3652, precision: 'STREET', formattedAddress: 'Ithum Tower, Sector 62, Noida, Uttar Pradesh 201309, India' }
  /**
   * POST /shops/reverse-geocode: the address at the GPS point, null for ADDRESS_NOT_FOUND, 'off' for GEOCODING_OFF,
   * 'down' for GEOCODING_UNAVAILABLE.
   */
  reverse: Json | null | 'off' | 'down' = { addressLine: 'Ithum Tower, Sector 62 Road', area: 'Sector 62', city: 'Noida', pincode: '201309', formattedAddress: 'Ithum Tower, Sector 62, Noida, Uttar Pradesh 201309, India' }
  /** Milliseconds before answering an address search (a slow answer). */
  geocodeDelay = 0
  /** Milliseconds before answering a reverse lookup (a slow answer). */
  reverseDelay = 0
  /** Salon video upload links given (VideoUploadService), by id: what was asked, and whether it completed. */
  videoUploads = new Map<string, { sizeBytes: number; contentType: string; fileId: string | null; createdAt: number }>()
  /** What the fake R2 holds, by upload id: the bytes' length and first bytes. */
  r2 = new Map<string, { size: number; head: Buffer }>()
  /** The next PUTs to R2 drop as with no network, this many times. */
  r2DropNext = 0
  /** Milliseconds before R2 answers a PUT (a slow upload, to cancel it). */
  r2Delay = 0
  /** The next PUTs to R2 are answered with this status (R2's own trouble: 503), this many times. */
  r2Fail = { status: 503, times: 0 }
  /** The saved salon video's link answers 404 (a link that ran out), so the player can't play it. */
  videoBroken = false
  /** The next setVideo saves answer 409 SHOP_CHANGED (someone saved the shop meanwhile), this many times. */
  shopChangedOnVideo = 0
  /** Next answer of an action, by path suffix: a code + status, once. */
  failOnce = new Map<string, { status: number; code: string; message: string; details?: Json; retryAfter?: number }>()
  /** How many next-page requests of the upcoming list or the history fail with 500 (the pages shown must stay). */
  failPages = 0
  /** The salon's change counter (salon_versions): any change gives the day board and the upcoming list a new tag. */
  salonVersion = 1
  /** The Retry-After of those 503s (none when null). */
  busyRetryAfter: number | null = null
  /** Answers held back: url part → milliseconds (see attach). */
  slow = new Map<string, number>()
  /** Page reads of the coming-up list (not its since= calls) answer 500 this many times. */
  failUpcomingPages = 0
  /** The next file call is refused as if its token were from before a hand-over (403 SHOP_REQUIRED). */
  staleFileTokenOnce = false
  /** POST /auth/refresh answers 503 this many times. */
  refreshDown = 0
  /** GET /salon/day answers 503 this many times. */
  dayDown = 0
  /** Each seq given out by GET /salon/day, with the board that answer showed (see the day board). */
  daySeqs = new Map<string, { date: string; setupVersion: number; who: string; board: Map<string, string>; lost?: string }>()
  private seqN = 0
  /** Each `since` answer: the ids changed and removed, or full (the whole day came back). */
  deltas: { since: string; changed?: string[]; removed?: string[]; full?: boolean }[] = []
  /** Each coming-up list `since` answer (as `deltas` for the day board). */
  upcomingDeltas: { since: string; changed?: string[]; removed?: string[]; full?: boolean }[] = []
  /** The next coming-up `since` answer is full: true. */
  wholeUpcomingNext = false
  /** The next `since` answer is the whole day (e.g. the cursor is older than an hour, or more than 300 rows changed). */
  wholeDayNext = false
  private setups: string[] = []
  /** The next code request answers 429 TRY_LATER with this Retry-After (seconds), once. */
  otpTryLater: number | null = null
  /** Every request fails as with no network. */
  offline = false
  /** Only the uploading of files (POST /files) fails as with no network: the rest of the app still loads. */
  offlineUploads = false
  /** GET /shops/me answers 503 this many times. */
  shopDown = 0
  /**
   * The salon's inside photos in order (ShopPhotoStore), each photo's state as our team left it (none: CHECKING while
   * signing up, OK on an approved salon), and the ids the app said it took with its own camera.
   */
  insidePhotoIds: string[] = []
  photoStates: Record<string, { state: 'CHECKING' | 'OK' | 'SENT_BACK'; reasons: string[] }> = {}
  fromCamera: string[] = []
  /** What the app said of the salon video (PUT /shops/me/video fromCamera); undefined: not said. */
  videoFromCamera: boolean | undefined = undefined
  /** GET /shops/me/photos answers 503 this many times. */
  photosDown = 0
  /** Helpers added from the other side: "check again" finds a shop. */
  addedToShop: Json | null = null
  /** The shop this owner closed (a retried close answers it again, as ShopOwnershipService.close). */
  closedShop: Json | null = null
  /** The owner's waiting hand-over request (GET /shops/me/handover), and how many were asked today (5 a day). */
  ownHandover: Json | null = null
  handoverAsks = 0
  /** Hand-over requests made to this person's phone: the answer of GET /me/handover plus the shop each would give. */
  incoming: Array<{ view: Json; shop: Json; status: string }> = []
  /** This shop's invitations (ShopInvitesService): helpers and barbers, by the phone typed. */
  shopInvites: Json[] = []
  /** Invitations made to this person's phone (GET /me/invites) plus the shop each would join. */
  incomingInvites: Array<{ view: Json; shop: Json; status: string; staffId: string | null }> = []
  private n = 0
  /**
   * The bell's and the inbox first page's own ETag, as NotificationsController sends it ("n1-…": the person's inbox
   * version and the app): it moves whenever their list changes.
   */
  inboxTag(what: string): string {
    return `"n1-${etagOf(JSON.stringify(this.inbox) + what).replace(/"/g, '')}"`
  }
  private accessValid = new Set<string>()
  refreshTokens = new Map<string, 'live' | 'rotated' | 'revoked'>()
  /** Each swapped refresh token: when, and the one it was swapped for (for the refresh grace). */
  swaps = new Map<string, { at: number; successor: string }>()

  /** Refresh tokens the grace replaced (never reached their app), with when they were revoked. */
  graceReplaced = new Map<string, number>()
  /** How many refreshes the grace answered (a tab reloaded, or its answer lost, while its refresh was on the way). */
  graceUsed = 0

  /**
   * A new pair for a refresh token being swapped, remembering what it was swapped for. A grace swap keeps the first
   * swap's time: the grace counts from it (AuthService), it doesn't start again.
   */
  private rotate(old: string, at: number = Date.now()) {
    const pair = this.tokens()
    this.swaps.set(old, { at, successor: pair.refreshToken as string })
    return pair
  }
  /** Numbers with an account of their own (PHONE_IN_USE). */
  takenPhones = new Set<string>()
  /** Phone-change codes sent: new number → where the second went, wrong tries. Codes: 123456 (new number), 654321 (email), 111222 (current number). */
  phoneChangeCodes = new Map<string, { second: 'EMAIL' | 'PHONE'; phoneTries: number; secondTries: number }>()
  /** Phone-change sends today (5 at most, taken numbers included). */
  phoneChangeTries = 0
  /** Set: the account isn't settled until then (a sign-in or an email verified under 24 hours ago): PHONE_CHANGE_TOO_SOON */
  phoneChangeTooSoonUntil: string | null = null
  /** 409 PHONE_CHANGE_TOO_SOON as AuthService.requireSettled answers it: retryAt, Retry-After, and the India-time words */
  private tooSoon(ok: (status: number, json?: unknown, headers?: Record<string, string>) => Promise<void>) {
    const at = this.phoneChangeTooSoonUntil!
    const words = new Date(Date.parse(at) + 5.5 * 3_600_000).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).replace(' am', ' AM').replace(' pm', ' PM')
    return ok(409, { code: 'PHONE_CHANGE_TOO_SOON', message: `For your safety, you can change your number after ${words}.`, details: { retryAt: at } }, { 'Retry-After': String(Math.max(1, Math.round((Date.parse(at) - Date.now()) / 1000))) })
  }
  /** The next phone change goes through but its answer is lost on the way back. */
  loseNextPhoneChange = false
  /**
   * Editing a verified salon is on until this time (EditUnlockStore); null: off. On by default, so tests about
   * other things edit as an owner who entered the code; the code's own tests set it to null. The code is 123456.
   */
  editUntil: string | null = '2099-01-01T00:00:00Z'
  /** Edit codes sent (POST /auth/me/edit-code). */
  editCodesSent = 0
  /** PATCH /auth/me calls carrying a language that fail as a network error (the app tries again at the next start). */
  failLanguagePatches = 0
  /** The languages sent with PATCH /auth/me, in order. */
  get languagePatches(): string[] {
    return this.calls
      .filter((c) => c.method === 'PATCH' && c.path === '/api/v1/auth/me')
      .map((c) => (c.body as { language?: string } | null)?.language)
      .filter((l): l is string => typeof l === 'string')
  }
  /** The owner's address change requests, newest last (AddressRequestStore). */
  addressRequests: Json[] = []

  /** ShopService.requireUnlocked: a verified salon's details need the edit code in the last 15 minutes. */
  /** Kind changes today (ShopService.requireTypeChangesLeft: 10 a day). */
  typeChanges = 0

  /** Shop.checkable: a salon's trade licence; a kirana's trade licence or Shops and Establishments certificate. */
  private checkable(type: string, doc: string | null): boolean {
    return doc === 'TRADE_LICENCE' || (type === 'KIRANA' && doc === 'SHOPS_ESTABLISHMENT')
  }

  /**
   * Our team sends photos back (ShopAdminService.reject with photos): those are SENT_BACK with their reasons, every other
   * photo of the salon OK, and the salon goes back to DRAFT with the older apps' general codes (statusReasonCodes).
   */
  sendPhotosBack(marked: Array<{ photoId: string; reasons: string[] }>) {
    if (!this.shop) throw new Error('no shop')
    for (const id of this.allPhotoIds()) this.photoStates[id] = { state: 'OK', reasons: [] }
    for (const m of marked) this.photoStates[m.photoId] = { state: 'SENT_BACK', reasons: m.reasons }
    const general = (id: string, r: string) =>
      r === 'OWNER_PHOTO_UNCLEAR' ? 'OWNER_PHOTO_UNCLEAR' : r === 'BOARD_NOT_VISIBLE' ? 'BOARD_NOT_VISIBLE' : id === this.shop!.shopPhotoFileId ? 'SHOP_FRONT_PHOTO' : id === this.shop!.ownerPhotoFileId ? 'OWNER_PHOTO_UNCLEAR' : 'INSIDE_PHOTOS'
    const codes = [...new Set(marked.flatMap((m) => m.reasons.map((r) => general(m.photoId, r))))]
    this.shop = { ...this.shop, status: 'DRAFT', statusReasonCodes: codes, statusReason: null, version: (this.shop.version as number) + 1 }
  }

  /** The owner's, the front and the inside photos the salon has now (ShopPhotos.now). */
  private allPhotoIds(): string[] {
    const s = this.shop!
    return [s.ownerPhotoFileId, s.shopPhotoFileId, ...(s.type === 'SALON' ? this.insidePhotoIds : [])].filter((x): x is string => typeof x === 'string')
  }

  private photoStateOf(id: string): { state: 'CHECKING' | 'OK' | 'SENT_BACK'; reasons: string[] } {
    return this.photoStates[id] ?? { state: this.shop!.status === 'APPROVED' ? 'OK' : 'CHECKING', reasons: [] }
  }

  /**
   * ShopService.pickLevel on create and PATCH. Without a level (the app since price groups): the brand's and the branch's
   * names ask for a brand, kept inside as the level CITY_BRAND; a blank brandName says the salon is of none. 400 naming the
   * name that is missing. A level still works, for older apps. A kirana's: ignored.
   */
  private levelChange(body: Json): Json | { error: Json } {
    const now: Json = this.shop ?? {}
    const isBrand = (l: unknown) => l === 'CITY_BRAND' || l === 'BIG_BRAND'
    if (body.level != null && !['NEIGHBOURHOOD', 'PREMIUM', 'CITY_BRAND', 'BIG_BRAND'].includes(String(body.level))) return { error: { level: 'must be one of NEIGHBOURHOOD, PREMIUM, CITY_BRAND, BIG_BRAND' } }
    if (body.level == null && typeof body.brandName === 'string' && !body.brandName.trim()) {
      return { ...(isBrand(now.level) ? { level: null } : {}), levelRequested: null, brandName: null, branchName: null }
    }
    const asksBrand = body.level == null && body.brandName != null && !isBrand(now.level) && !now.levelRequested
    const wanted = body.level ?? (asksBrand ? 'CITY_BRAND' : null)
    const level = wanted ?? now.levelRequested ?? now.level ?? null
    if (level === null || (body.level == null && body.brandName == null && body.branchName == null)) return {}
    if (!isBrand(level)) return wanted ? { level, levelRequested: null, brandName: null, branchName: null } : {}
    const text = (typed: unknown, had: unknown) => String(typed ?? had ?? '').trim()
    const name = text(body.brandName, now.brandName)
    const branch = text(body.branchName, now.branchName)
    if (name.length < 2 || name.length > 60) return { error: { brandName: 'needed with a brand level' } }
    if (branch.length < 2 || branch.length > 60) return { error: { branchName: 'needed with a brand level' } }
    return { levelRequested: level === now.level ? null : level, brandName: name, branchName: branch }
  }

  private editLocked(): boolean {
    return Boolean(this.shop?.addressLocked) && this.shop?.status !== 'DRAFT' && !(this.editUntil && Date.parse(this.editUntil) > Date.now())
  }

  /** The live salon waits for a re-check only because of an address request (ShopService.endRecheckIfNothingLeft). */
  private recheckOnlyForAddress = false

  /** The request is gone: a re-check it alone started ends. */
  private endAddressRecheck() {
    if (this.recheckOnlyForAddress && this.shop) this.shop = { ...this.shop, recheckSince: null, statusReason: null, statusReasonCodes: [] }
    this.recheckOnlyForAddress = false
  }

  /** The field team decides the owner's waiting address request (ShopAdminService.approve / declineAddressRequest). */
  decideAddressRequest(approve: boolean, reason: string | null = null, reasonCodes: string[] = []) {
    const r = this.addressRequests.find((x) => x.status === 'PENDING')
    if (!r) return
    r.status = approve ? 'APPROVED' : 'DECLINED'
    r.reason = approve ? null : reason
    r.statusReasonCodes = approve ? [] : reasonCodes
    r.decidedAt = new Date().toISOString()
    const moved = approve
      ? { addressLine: r.addressLine, area: r.area, city: r.city, pincode: r.pincode, latitude: r.latitude, longitude: r.longitude, recheckSince: null, statusReason: null, statusReasonCodes: [] }
      : {}
    this.shop = { ...this.shop!, ...moved, version: (this.shop!.version as number) + 1, updatedAt: r.decidedAt }   // shop.touch(now())
    if (approve) this.recheckOnlyForAddress = false
    else this.endAddressRecheck()
  }

  static completeUser(): MockUser {
    return { id: 'u1', phone: '9848012345', name: 'Ravi Kumar', email: 'ravi@example.com', emailVerified: true, admin: false, language: null }
  }

  /** A kirana with this person in the given role (an approved one unless `over` says otherwise). */
  kiranaShop(role: Role = 'OWNER', over: Json = {}) {
    this.role = role
    this.shop = MockApi.shopOf({ type: 'KIRANA', name: 'Sharma Kirana Store', ownerName: 'Ravi Kumar', status: 'APPROVED', myRole: role, shopVideoFileId: null, registrationDocType: null, registrationDocFileId: null, registrationDocCheckedAt: null, licenceCheck: null, licenceValidUntil: null, licenceCheckSince: null, ...over })
    this.kirana.upiId = 'sharmastore@okhdfcbank'
    this.members = [{ userId: 'u1', name: this.user.name, phone: this.user.phone, role, joinedAt: '2026-11-01T00:00:00Z' }]
    if (role !== 'OWNER') this.members.unshift({ userId: 'u0', name: 'Owner', phone: '9000000001', role: 'OWNER', joinedAt: '2026-11-01T00:00:00Z' })
  }

  /** An approved salon with this person in the given role. */
  approvedSalon(role: Role = 'OWNER', over: Json = {}) {
    this.role = role
    this.shop = MockApi.shopOf({ status: 'APPROVED', myRole: role, ...over })
    this.subscription = { trialEndsAt: new Date(Date.now() + 20 * 86_400_000).toISOString(), paidUntil: null, status: null, subscriptionId: null, madeAt: 0 }
    this.members = [
      { userId: 'u1', name: this.user.name, phone: this.user.phone, role, staffId: role === 'BARBER' ? 'st2' : null, walkInAccess: role === 'OWNER' },
    ]
    if (role !== 'OWNER') this.members.push({ userId: 'u0', name: 'Owner', phone: '9000000001', role: 'OWNER', staffId: null, walkInAccess: true })
    if (role === 'BARBER') {
      this.myStaffId = 'st2'
      this.walkIns = false
      this.staff[1].loginPhone = this.user.phone
    }
    if (role === 'HELPER') this.walkIns = false
  }

  /**
   * The salon on {@code plan} for a paid month (AutoPay on it, paid until 12 days from now): what Grow and Pro tests
   * start from. A trial (approvedSalon) is Pro (Premanshu, 18 Dec: the free trial gives Clozest Pro).
   */
  onPlan(plan: PlanName) {
    const paidUntil = new Date(Date.now() + 12 * 86_400_000).toISOString()
    this.subscription = {
      trialEndsAt: new Date(Date.now() - 18 * 86_400_000).toISOString(), paidUntil, status: 'ACTIVE', subscriptionId: 'sub_plan', madeAt: Date.now() - 18 * 86_400_000,
      plan, paidPlan: plan,
    }
  }

  /**
   * Shop.requestRecheck: a live shop that changed what was checked waits for the field team, staying APPROVED; the
   * change answers a fix the team asked for (the reason goes).
   */
  private recheckIfLive(changed: boolean) {
    if (!changed || !this.shop || this.shop.status !== 'APPROVED') return
    this.recheckOnlyForAddress = false
    this.shop = { ...this.shop, recheckSince: this.shop.recheckSince ?? new Date().toISOString(), statusReason: null, statusReasonCodes: [] }
  }

  /** The field team asked the owner to fix something on the live salon's re-check (ShopAdminService.askToFix). */
  askToFix(reason: string | null, reasonCodes: string[] = []) {
    this.shop = {
      ...this.shop!,
      statusReason: reason,
      statusReasonCodes: reasonCodes,
      recheckSince: this.shop!.recheckSince ?? new Date().toISOString(),
      version: (this.shop!.version as number) + 1,   // saved, as the backend does
    }
  }

  /** A new (or changed) trade licence waits for the automatic check (Shop.setRegistrationDoc / restartLicenceCheck). */
  static get licencePending(): Json {
    return { licenceCheck: 'PENDING', licenceCheckReason: null, licenceValidUntil: null, registrationDocCheckedAt: null, licenceCheckSince: new Date().toISOString(), licenceRead: null }
  }

  /** What LicenceCheckJob's AI read from a licence (the owner's licenceRead). */
  static licenceRead(over: Json = {}): Json {
    return {
      readable: true, tradeLicence: true, looksEdited: false, provisional: false, salonTrade: true,
      issuingBody: 'Greater Hyderabad Municipal Corporation', licenceNumber: 'TR-0934-422-0003', tradeName: 'Shine Unisex Salon',
      ownerName: 'Ravi Kumar', address: 'Shop 12, Kondapur Main Road', pincode: '500084', tradeCategory: 'Saloon', validUntil: '2027-03-31', ...over,
    }
  }

  /**
   * LicenceCheckJob's answer, as it writes it: PASSED with the last valid day, or FAILED with the reason. Like the
   * backend's plain SQL, it doesn't change the shop's version.
   */
  finishLicenceCheck(answer: { passedUntil: string } | { failed: string; read?: Json }) {
    if (!this.shop?.registrationDocFileId || this.shop.licenceCheck !== 'PENDING') return
    this.shop = 'passedUntil' in answer
      ? { ...this.shop, licenceCheck: 'PASSED', licenceCheckReason: null, licenceValidUntil: answer.passedUntil, registrationDocCheckedAt: '2026-11-14T05:00:00Z', licenceRead: MockApi.licenceRead({ validUntil: answer.passedUntil }) }
      : { ...this.shop, licenceCheck: 'FAILED', licenceCheckReason: answer.failed, licenceValidUntil: null, registrationDocCheckedAt: null, licenceRead: answer.read ?? null }
  }

  static shopOf(over: Json = {}): Json {
    return {
      id: 'shop1',
      shopCode: 10234,
      // A salon's short link code; a kirana has none
      linkCode: (over.type ?? 'SALON') === 'SALON' ? 'k7m2p9x' : null,
      name: 'Shine Unisex Salon',
      ownerName: 'Ravi Kumar',
      addressLine: 'Shop 12, Kondapur Main Road',
      area: 'Kondapur',
      city: 'Hyderabad',
      pincode: '500084',
      latitude: 28.627,
      longitude: 77.372,
      gstin: null,
      udyamNumber: null,
      status: 'APPROVED',
      statusReason: null,
      statusReasonCodes: [],
      type: 'SALON',
      myRole: 'OWNER',
      ownerPhotoFileId: 'f-owner',
      shopPhotoFileId: 'f-shop',
      shopVideoFileId: 'fv-video',
      registrationDocType: 'TRADE_LICENCE',
      registrationDocFileId: 'f-doc',
      registrationDocCheckedAt: '2026-10-01T05:00:00Z',
      licenceCheck: 'PASSED',
      licenceCheckReason: null,
      licenceValidUntil: '2027-03-31',
      licenceCheckSince: '2026-10-01T04:59:00Z',
      licenceRead: null,
      recheckSince: null,
      // ShopResponse: an older salon picked no kind, staff number or level yet
      category: null,
      staffCount: null,
      level: null,
      levelRequested: null,
      brandName: null,
      branchName: null,
      version: 3,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
      ...over,
      // ShopResponse.addressLocked: verified by the field team (approved, or approved before)
      addressLocked: over.addressLocked ?? !['DRAFT', 'PENDING_VISIT'].includes((over.status as string | undefined) ?? 'APPROVED'),
    }
  }

  /** A booking (or walk-in) for a barber, starting at an instant. */
  addBooking(over: Json & { startsAt: string }): Json {
    const services = SERVICES.filter((s) => ((over.serviceIds as string[] | undefined) ?? ['v1']).includes(s.id)).map((s) => ({
      serviceId: s.id,
      name: s.name,
      durationMinutes: s.durationMinutes,
      // BookingResponses.ServiceLine: with the salon's offer, what was charged and the price before it
      pricePaise: over.offerPercent ? offerPriceOf(s.pricePaise, over.offerPercent as number) : s.pricePaise,
      priceIsFrom: s.priceIsFrom,
      listPricePaise: over.offerPercent ? s.pricePaise : null,
      pricedAs: over.offerPercent ? 'OFFER' : 'LIST',
      offerPrice: over.offerPercent
        ? { serviceId: s.id, name: s.name, offerId: 'of0', offerPricePaise: offerPriceOf(s.pricePaise, over.offerPercent as number), priceIsFrom: s.priceIsFrom, lowestPricePaise: s.pricePaise, lowestPriceIsFrom: s.priceIsFrom, lowestPeriod: 'LAST_30_DAYS', lower: true }
        : null,
    }))
    const minutes = services.reduce((t, s) => t + s.durationMinutes, 0)
    const start = new Date(over.startsAt).getTime()
    const a: Json = {
      id: `a${++this.n}`,
      kind: 'BOOKING',
      blockType: null,
      staffId: 'st1',
      status: 'CONFIRMED',
      endsAt: new Date(start + minutes * 60_000).toISOString(),
      startedAt: null,
      startedWithCode: null,
      services,
      bookingNo: `K7M${this.n}QX`,
      customerName: 'Riya Sharma',
      customerPhone: '9811122233',
      guestName: null,
      cancelReason: null,
      cancelReasonCode: null,
      closureId: null,
      code: '4821',
      // AppointmentView: the barber the customer asked for (null: anyone)
      requestedStaffId: null,
      requestedStaffName: null,
      ...over,
    }
    delete a.serviceIds
    this.appointments.push(a)
    return a
  }

  private jwt(claims: Json): string {
    return `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.sig${++this.n}`
  }

  /** The user as AuthResponses.UserResponse answers it: with consentNeeded and policyVersion (X-Clozest-Client: partner). */
  me(): MockUser & { consentNeeded: boolean; policyVersion: string } {
    const agreed = this.agreed.get(this.user.id)
    return { ...this.user, consentNeeded: agreed !== undefined && agreed !== this.policyVersion, policyVersion: this.policyVersion }
  }

  /**
   * PublicNumberRule.isSignInNumber (backend 6f2e24eb): he owns a salon that shows customers the number he signs in with, chosen, or by
   * "Show my number" of an earlier card while that still counts.
   */
  private customersSeePhone(): boolean {
    if (this.role !== 'OWNER' || this.shop?.type !== 'SALON') return false
    const n = this.page.numberView()
    if (n.shown) return n.sameAsSignIn === true
    const missing = this.page.who === 'EVERYBODY' || (this.page.who === 'NEW_SALONS' && !this.page.liveBefore)
    return !n.takenBack && !missing && this.cards.kept.NEXT_VISIT.card?.showPhone === true
  }

  /** AuthController: GET and PATCH /auth/me, consent and the email steps look it up; a sign-in and a refresh answer null. */
  private looked() {
    return { ...this.me(), customersSeePhone: this.customersSeePhone() }
  }

  /**
   * After "Change number" and "lost phone": as found inside the save, with the owner's message (SignInNumberOnPage). The number it had
   * already: nothing changed, nothing to say (false).
   */
  private moved(changed: boolean) {
    const customersSeePhone = changed && this.customersSeePhone()
    if (customersSeePhone) {
      this.inbox.unshift({
        id: `moved-${++this.n}`, type: 'SALON_NUMBER_CHANGED', title: 'Customers see your new number', url: '/setup/number', sentAt: new Date().toISOString(), read: false,
        body: "The number on your salon's page is the one you sign in with, so it changed too. To show another one: Salon → Number to call.",
      })
    }
    const tokens = this.tokens()
    return { ...tokens, user: { ...tokens.user, customersSeePhone } }
  }

  private tokens() {
    const access = this.jwt(this.shop ? { sub: this.user.id, shop: this.shop.id, role: this.role } : { sub: this.user.id })
    const refresh = `refresh-${++this.n}`
    this.accessValid.add(access)
    this.refreshTokens.set(refresh, 'live')
    return {
      accessToken: access,
      accessExpiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
      refreshToken: refresh,
      refreshExpiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
      user: { ...this.me(), customersSeePhone: null as boolean | null },
      newUser: this.user.name === null,
    }
  }

  /** The owner of another shop asks this person (by phone) to take it over (ShopOwnershipService.requestHandover). */
  offerHandover(over: Json = {}): Json {
    const shop = MockApi.shopOf({ id: 'shop9', shopCode: 10777, name: 'Royal Cuts', ownerName: 'Suresh Rao', area: 'Madhapur', status: 'APPROVED', type: 'SALON', ...over })
    const now = Date.now()
    const view = {
      id: `h${++this.n}`, shopId: shop.id, shopCode: shop.shopCode, shopName: shop.name, type: shop.type, area: shop.area,
      city: shop.city, ownerName: shop.ownerName, createdAt: new Date(now - 3600_000).toISOString(), expiresAt: new Date(now + 6 * 86400_000).toISOString(),
    }
    this.incoming.push({ view, shop, status: 'PENDING' })
    this.inbox.unshift({ id: `n${++this.n}`, type: 'SHOP_HANDOVER_REQUEST', title: 'A shop for you', body: `The owner of ${shop.name as string} wants to hand the shop over to you. Open Apni Dukan to accept or decline.`, url: '/handover', sentAt: new Date().toISOString(), read: false })
    return view
  }

  /** Another shop's owner invites this person's phone (ShopInvitesService.inviteHelper / inviteBarber). */
  offerInvite(role: 'HELPER' | 'BARBER' = 'HELPER', over: Json = {}): Json {
    const shop = MockApi.shopOf({ id: 'shop8', shopCode: 10555, name: 'Style Point', ownerName: 'Anil Gupta', area: 'Gachibowli', status: 'APPROVED', type: 'SALON', ...over })
    const now = Date.now()
    const view = {
      id: `i${++this.n}`, shopId: shop.id, shopCode: shop.shopCode, shopName: shop.name, type: shop.type, area: shop.area,
      city: shop.city, role, createdAt: new Date(now - 3600_000).toISOString(), expiresAt: new Date(now + 6 * 86400_000).toISOString(),
    }
    this.incomingInvites.push({ view, shop, status: 'PENDING', staffId: role === 'BARBER' ? 'st2' : null })
    this.inbox.unshift({ id: `n${++this.n}`, type: 'SHOP_INVITE', title: `An invitation to join ${shop.name as string}`, body: `${shop.name as string} (${shop.area as string}) invited you to join as a ${role === 'BARBER' ? 'barber' : 'helper'}. Open Apni Dukan to accept or decline.`, url: '/invites', sentAt: new Date().toISOString(), read: false })
    return view
  }

  /** A saved session for the app to pick up (as if the person signed in earlier). */
  savedSession(): string {
    const refresh = `refresh-saved-${++this.n}`
    this.refreshTokens.set(refresh, 'live')
    return JSON.stringify({ refreshToken: refresh, user: this.user })
  }

  /** Ends every access token now (as if they expired): the next call must refresh. */
  expireAccess() {
    this.accessValid.clear()
  }

  /** The access token of a call carried the shop claim. */
  static tokenHasShop(auth: string | null): boolean {
    const part = auth?.replace('Bearer ', '').split('.')[1]
    if (!part) return false
    try {
      return Boolean(JSON.parse(Buffer.from(part, 'base64url').toString()).shop)
    } catch {
      return false
    }
  }

  /** The shop the access token names (its "shop" claim), or null. */
  static tokenShopOf(auth: string | null): string | null {
    const part = auth?.replace('Bearer ', '').split('.')[1]
    if (!part) return null
    try {
      return (JSON.parse(Buffer.from(part, 'base64url').toString()).shop as string | undefined) ?? null
    } catch {
      return null
    }
  }

  /** SubscriptionStore.bookableAfter: hidden from midnight (India time) ending the third day after access. */
  static bookableAfter(access: number): number {
    const ist = 5.5 * 3_600_000
    const day = Math.floor((access + 3 * 86_400_000 + ist) / 86_400_000)
    return (day + 1) * 86_400_000 - ist
  }

  /** PlanQuote.of: the pro-rated difference for the days left (today in India counts), rounded down. */
  static planQuote(fromPrice: number, toPrice: number, nextPay: string, now = Date.now()) {
    const day = (ms: number) => { const d = new Date(ms + IST); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) }
    const next = day(Date.parse(nextPay))
    const n = new Date(next)
    const back = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() - 1, 1))
    const lastOfBack = new Date(Date.UTC(back.getUTCFullYear(), back.getUTCMonth() + 1, 0)).getUTCDate()
    const prev = Date.UTC(back.getUTCFullYear(), back.getUTCMonth(), Math.min(n.getUTCDate(), lastOfBack))
    const cycle = Math.round((next - prev) / 86_400_000)
    const left = Math.max(0, Math.min(cycle, Math.round((next - day(now)) / 86_400_000)))
    const diff = toPrice - fromPrice
    const amount = diff <= 0 || left === 0 ? 0 : Math.floor((diff * left) / cycle)
    return { amount, diff, left, cycle, exact: amount === 0 && (diff <= 0 || left === 0) ? '0.00' : ((diff * left) / cycle).toFixed(2) }
  }

  /** SalonDayService.walkInPhone: +91, 0 and spaces off; null where the backend answers 400 INVALID_PHONE before counting. */
  static walkInPhone(typed: unknown): string | null {
    let d = String(typed ?? '').replace(/\D/g, '')
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
    else if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
    return /^[6-9]\d{9}$/.test(d) ? d : null
  }

  /** PlanRules, as the backend works them out from the subscription row. */
  planRules() {
    const s = this.subscription!
    const now = Date.now()
    const trialEnd = Date.parse(s.trialEndsAt)
    const access = Math.max(trialEnd, s.paidUntil ? Date.parse(s.paidUntil) : 0)
    const hidden = MockApi.bookableAfter(access)
    const setUp = s.status === 'AUTHENTICATED' || s.status === 'ACTIVE'
    const autoPayOn = setUp && now < Math.max(access, s.madeAt) + 86_400_000
    const trial = !s.paidUntil || Date.parse(s.paidUntil) <= trialEnd
    const autoPayPlan = s.plan ?? 'GROW'
    const paidPlan = s.paidPlan ?? 'GROW'
    // The free trial gives Clozest Pro (Premanshu, 18 Dec; Plan.TRIAL), to trial_ends_at whatever was paid meanwhile
    // (PlanRules.inEffect at backend 85b6629, Neha's 1a)
    const inEffect = now < trialEnd ? 'PRO' : now < access ? (trial ? 'PRO' : paidPlan) : autoPayOn ? autoPayPlan : now < hidden ? (trial ? 'START' : paidPlan) : 'START'
    // PlanRules.trialInEffect: the trial's 150 WhatsApp messages before trial_ends_at (whatever was paid), and after it
    // while no paid month is recorded and AutoPay's first charge is on its way (Neha's 2a)
    const trialInEffect = now < trialEnd || (trial && autoPayOn)
    let blocked: string | null = null
    // PlanRules.blocked (backend 823f1d6): Google Play retrying a failed renewal comes first
    if (s.playRetrying) blocked = 'PLAN_CHANGE_NEEDS_PAYMENT'
    else if (s.status === 'PENDING' || s.status === 'HALTED') blocked = 'PLAN_CHANGE_UNPAID'
    else if (now >= access) blocked = setUp && autoPayOn ? 'PLAN_CHANGE_TOO_CLOSE' : 'PLAN_CHANGE_UNPAID'
    else if (now >= access - 25 * 3_600_000) blocked = 'PLAN_CHANGE_TOO_CLOSE'
    else if (!setUp && trial) blocked = 'PLAN_CHANGE_NEEDS_AUTOPAY'
    return { now, access, trial, trialInEffect, setUp, autoPayPlan: setUp ? autoPayPlan : null, paidPlan, inEffect, blocked }
  }

  /** SubscriptionService.PlansView */
  plansView(inPlayApp = false): Json {
    const prices = { ...this.planPrices }
    if (!this.subscription) {
      // SubscriptionService.view with no row (backend 85b6629): every PlansView field, nulls included (Jackson sends them)
      return {
        plan: 'START', trialPlan: 'PRO', prices, autoPayPlan: null, scheduledPlan: null, scheduledFrom: null, inAppProducts: { ...this.playProducts }, change: null,
        changeBlocked: 'PLAN_CHANGE_NEEDS_AUTOPAY', changesFrom: null, autoPayCard: null, dropped: null, upgradeBlocked: 'PLAN_CHANGE_NEEDS_AUTOPAY',
        upgradesUntil: null, originalExternalTransactionId: null, whatsAppCaps: { START: 0, GROW: 150, PRO: 300 }, trialWhatsAppCap: 150, whatsAppCap: 0,
      }
    }
    const r = this.planRules()
    const later = r.autoPayPlan != null && r.autoPayPlan !== r.inEffect && r.now < r.access
    const c = this.planChange && ['OPEN', 'PAID', 'APPROVED'].includes(this.planChange.status) ? this.planChange : null
    // Until when an upgrade can start: the cutoff, an hour earlier for two steps (not a card's AutoPay)
    const upgradesUntil = r.blocked || r.trial || r.paidPlan === 'PRO' ? null : r.access - 25 * 3_600_000 - (this.subscription!.card ? 0 : 3_600_000)
    return {
      plan: r.inEffect, trialPlan: 'PRO', prices, whatsAppCaps: { START: 0, GROW: 150, PRO: 300 },
      // backend #142: the trial's cap is Grow's 150 though it gives Pro; whatsAppCap is this salon's cap now
      // PlanRules.whatsAppCap (backend 823f1d6): the trial's 150 only on Pro, else the plan's own (Start's 0)
      trialWhatsAppCap: 150, whatsAppCap: r.inEffect === 'PRO' && r.trialInEffect ? 150 : ({ START: 0, GROW: 150, PRO: 300 } as Record<string, number>)[r.inEffect as string], autoPayPlan: r.autoPayPlan, scheduledPlan: later ? r.autoPayPlan : null,
      scheduledFrom: later ? new Date(r.access).toISOString() : null, inAppProducts: { ...this.playProducts },
      change: c && {
        id: c.id, plan: c.toPlan, status: c.status, amountRupees: c.amountPaise / 100, daysLeft: c.daysLeft, cycleDays: c.cycleDays,
        from: c.periodEnd, approveBy: new Date(Date.parse(c.periodEnd) - 25 * 3_600_000).toISOString(), startedAt: c.startedAt, card: c.card,
      },
      changeBlocked: r.blocked,
      changesFrom: r.blocked === 'PLAN_CHANGE_TOO_CLOSE' ? new Date(r.access + 86_400_000).toISOString() : null,
      // Razorpay's payment method of the live AutoPay (null: none, or not known yet)
      autoPayCard: r.setUp && this.subscription!.subscriptionId ? Boolean(this.subscription!.card) : null,
      dropped: this.planDropped,
      upgradeBlocked: r.blocked ?? (upgradesUntil != null && r.now >= upgradesUntil ? 'PLAN_CHANGE_TOO_CLOSE' : null),
      upgradesUntil: upgradesUntil == null ? null : new Date(upgradesUntil).toISOString(),
      // Only the Play Store app gets it, and only for an AutoPay it opened (SubscriptionService.originalExternalTransactionId)
      originalExternalTransactionId: inPlayApp ? this.playOriginalId : null,
    }
  }

  /** Razorpay's webhook for a change's new AutoPay (subscription.authenticated): it becomes the salon's, the old one cancelled. */
  razorpayConfirmsChange() {
    const c = this.planChange!
    const s = this.subscription!
    if (c.status !== 'APPROVED') throw new Error(`change is ${c.status}`)
    if (Date.now() >= Date.parse(c.periodEnd) - 25 * 3_600_000) {
      // Approved too late: cancelled, never two AutoPays for one month
      this.razorpayCancelled.push(c.subscriptionId!)
      c.status = 'DROPPED'
      return
    }
    if (s.subscriptionId) this.razorpayCancelled.push(s.subscriptionId)
    s.subscriptionId = c.subscriptionId
    s.plan = c.toPlan
    s.status = 'AUTHENTICATED'
    c.status = 'DONE'
  }

  /** SubscriptionController's plan calls (PlanChanges): change, the difference's answer, the new AutoPay's answer. */
  private planCall(p: string, b: Json | undefined, ok: (status: number, json?: unknown) => Promise<void>, fail: (status: number, code: string, message: string, details?: Json) => Promise<void>, inPlayApp = false) {
    if (!this.shop) return fail(404, 'NO_SHOP', "You haven't registered a shop yet.")
    if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the salon owner can pay.')
    const s = this.subscription
    if (!s) return fail(409, 'SUBSCRIPTION_NOT_STARTED', "Your salon's free trial starts when our team approves it. Nothing to pay until then.")
    // Google Play retrying the renewal: no plan change on any of the three calls (Arjun's PLAN_CHANGE_NEEDS_PAYMENT)
    if (s.playRetrying && ['/shops/me/subscription/plan', '/shops/me/subscription/plan/difference', '/shops/me/subscription/plan/confirm'].includes(p)) {
      return fail(409, 'PLAN_CHANGE_NEEDS_PAYMENT', 'Pay for this month another way first')
    }
    const label = (x: string) => ({ START: 'Clozest Start', GROW: 'Clozest Grow', PRO: 'Clozest Pro' } as Record<string, string>)[x]
    const day = (iso: string) => new Date(Date.parse(iso) + IST).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    const notConfirmed = () => fail(400, 'PAYMENT_NOT_CONFIRMED', "We couldn't confirm that payment. If money was taken, it will show here within a few minutes.")
    const waiting = this.planChange && ['OPEN', 'PAID', 'APPROVED'].includes(this.planChange.status) ? this.planChange : null
    const inProgress = (w: NonNullable<MockApi['planChange']>) => fail(409, 'PLAN_CHANGE_WAITING',
      'A change to your plan was made on another phone and is still being confirmed. Wait a few minutes, then try again.',
      { plan: w.toPlan, status: w.status, startedAt: w.startedAt ?? new Date(w.createdAt).toISOString(), approveBy: new Date(Date.parse(w.periodEnd) - 25 * 3_600_000).toISOString() })
    if (p === '/shops/me/subscription/plan') {
      const to = String(b?.plan ?? '')
      // Google's token is taken only from the Play Store app (?app=play); from anywhere else it is ignored
      const token = inPlayApp && typeof b?.externalTransactionToken === 'string' && b.externalTransactionToken.trim() ? b.externalTransactionToken.trim() : null
      if (!['START', 'GROW', 'PRO'].includes(to)) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { plan: 'is not START, GROW or PRO' })
      if (this.planPrices[to] == null) return fail(409, 'PLAN_NOT_OFFERED', "This plan isn't available yet.")
      const r = this.planRules()
      if (r.blocked) {
        const messages: Record<string, string> = {
          PLAN_CHANGE_TOO_CLOSE: `Your next payment is too close. You can change your plan after it, from ${day(new Date(r.access + 86_400_000).toISOString())}.`,
          PLAN_CHANGE_UNPAID: 'Please pay this month first; then you can change your plan.',
          PLAN_CHANGE_NEEDS_AUTOPAY: 'Set up AutoPay with the plan you pick.',
        }
        return fail(409, r.blocked, messages[r.blocked] ?? '', r.blocked === 'PLAN_CHANGE_TOO_CLOSE' ? { chargeOn: new Date(r.access).toISOString(), changesFrom: new Date(r.access + 86_400_000).toISOString() } : {})
      }
      let c = waiting
      if (c) {
        if (c.startedAt && c.toPlan !== to) return inProgress(c)
        if (c.toPlan === to && c.status === 'APPROVED') return inProgress(c)
        if (!(c.toPlan === to && (c.status === 'PAID' || Date.now() - c.createdAt < 3_600_000))) {
          if (c.subscriptionId) this.razorpayCancelled.push(c.subscriptionId)
          c.status = 'REPLACED'
          c = null
        }
      }
      const paid = r.trial ? null : r.paidPlan
      if (!c) {
        if (r.setUp && r.autoPayPlan === to && (r.trial || ['START', 'GROW', 'PRO'].indexOf(paid!) >= ['START', 'GROW', 'PRO'].indexOf(to))) {
          return fail(409, 'PLAN_UNCHANGED', 'This is your plan already.')
        }
        const q = paid ? MockApi.planQuote(this.planPrices[paid], this.planPrices[to], new Date(r.access).toISOString()) : { amount: 0, left: 0, cycle: 0 }
        const card = Boolean(s.card && s.subscriptionId && r.setUp)
        if (q.amount > 0 && !card && Date.now() >= r.access - 26 * 3_600_000) {
          return fail(409, 'PLAN_CHANGE_TOO_CLOSE', 'Your next payment is too close.', { chargeOn: new Date(r.access).toISOString(), changesFrom: new Date(r.access + 86_400_000).toISOString() })
        }
        c = this.planChange = {
          id: `00000000-0000-4000-8000-${String(++this.planOrdersMade).padStart(12, '0')}`, fromPlan: paid, toPlan: to, status: 'OPEN',
          amountPaise: q.amount * 100, daysLeft: q.left, cycleDays: q.cycle, periodEnd: new Date(r.access).toISOString(),
          orderId: null, subscriptionId: null, startedAt: null, createdAt: Date.now(), card,
        }
      }
      const diffDue = c.status === 'OPEN' && c.amountPaise > 0
      const step = c.card ? (diffDue ? 'PAY_DIFFERENCE' : 'DONE') : diffDue ? 'PAY_DIFFERENCE' : 'APPROVE_AUTOPAY'
      if (step === 'PAY_DIFFERENCE' && !c.orderId) c.orderId = `order_E2E${this.planOrdersMade}`
      if (step === 'APPROVE_AUTOPAY' && !c.subscriptionId) c.subscriptionId = `sub_E2EP${this.planOrdersMade}`
      if (step === 'DONE') {
        // A card's AutoPay changed in place, from its next charge
        this.cardUpdates.push(to)
        s.plan = to
        c.status = 'DONE'
      }
      const diff = c.fromPlan ? this.planPrices[to] - this.planPrices[c.fromPlan] : 0
      const amount = c.amountPaise / 100
      const prefill = { name: this.user.name ?? '', email: this.user.email ?? '', contact: this.user.phone }
      this.planTokens.push(token)
      return ok(200, {
        changeId: c.id, plan: to, kind: !c.fromPlan ? 'TRIAL' : diff > 0 ? 'UPGRADE' : diff < 0 ? 'DOWNGRADE' : 'SAME', step,
        amountRupees: amount, diffRupees: diff, daysLeft: c.daysLeft, cycleDays: c.cycleDays,
        exact: c.amountPaise === 0 ? '0.00' : ((diff * c.daysLeft) / c.cycleDays).toFixed(2), from: c.periodEnd, priceRupees: this.planPrices[to],
        approveBy: new Date(Date.parse(c.periodEnd) - 25 * 3_600_000).toISOString(),
        difference: step === 'PAY_DIFFERENCE' ? {
          keyId: 'rzp_test_e2e', orderId: c.orderId, amountPaise: c.amountPaise, name: 'Clozest', description: `Upgrade to ${label(to)}: ₹${amount} for the rest of this month`,
          image: 'https://partner.clozest.in/icon-512.png', themeColor: '#0A1F44', prefill, testMode: !this.liveKeys,
        } : null,
        autoPay: step === 'APPROVE_AUTOPAY' ? {
          keyId: 'rzp_test_e2e', subscriptionId: c.subscriptionId, name: 'Clozest', description: `${label(to)}: ₹${this.planPrices[to]} a month, first payment on ${day(c.periodEnd)}`,
          image: 'https://partner.clozest.in/icon-512.png', themeColor: '#0A1F44', prefill, firstChargeAt: c.periodEnd, testMode: !this.liveKeys,
        } : null,
      })
    }
    if (p === '/shops/me/subscription/plan/difference') {
      const c = this.planChange
      if (!c || c.id !== b?.changeId || b?.razorpayOrderId !== c.orderId || b?.razorpaySignature !== `sig:${String(b?.razorpayPaymentId)}|${String(b?.razorpayOrderId)}`) return notConfirmed()
      if (c.status === 'OPEN') {
        c.status = 'PAID'
        c.startedAt = new Date().toISOString()
        s.paidPlan = c.toPlan
        if (!s.paidUntil || Date.parse(s.paidUntil) <= Date.parse(s.trialEndsAt)) s.paidUntil = c.periodEnd
        if (c.card) {
          // The card's AutoPay then moves to the new plan (no new approval)
          this.cardUpdates.push(c.toPlan)
          s.plan = c.toPlan
          c.status = 'DONE'
        }
      }
      return ok(200, this.subscriptionView(inPlayApp))
    }
    if (p === '/shops/me/subscription/plan/confirm') {
      const c = this.planChange
      if (!c || c.id !== b?.changeId || b?.razorpaySubscriptionId !== c.subscriptionId || b?.razorpaySignature !== `sig:${String(b?.razorpayPaymentId)}|${String(b?.razorpaySubscriptionId)}`) return notConfirmed()
      if (['OPEN', 'PAID'].includes(c.status)) {
        c.status = 'APPROVED'
        c.startedAt ??= new Date().toISOString()
      }
      return ok(200, this.subscriptionView(inPlayApp))
    }
    return fail(404, 'NOT_FOUND', `No mock for POST ${p}`)
  }

  /** SubscriptionService.view: the salon's subscription as the partner app gets it. */
  subscriptionView(inPlayApp = false): Json {
    const s = this.subscription
    const base = {
      pricePerMonth: 999, enforced: this.subscriptionsEnforced, paymentsReady: this.paymentsReady,
      testMode: this.paymentsReady && !this.liveKeys, testSalon: false, plans: this.plansView(inPlayApp), autoPayStopPending: this.autoPayStopPending, googlePlayStopPending: this.googlePlayStopPending,
    }
    // The default plan's Google Play product while Google Play is set up (SubscriptionService.view's inApp)
    const inApp = this.playProducts.GROW ?? null
    if (!s) {
      return { state: 'NONE', trialEndsAt: null, paidUntil: null, accessUntil: null, hiddenFrom: null, razorpayStatus: null, canPay: false, autoPayFailed: false, ...base, pricePerMonth: 499, inAppProductId: inApp, googlePlay: false, inAppPayFrom: null, playRetrying: false }
    }
    const trial = Date.parse(s.trialEndsAt)
    const access = Math.max(trial, s.paidUntil ? Date.parse(s.paidUntil) : 0)
    const hidden = MockApi.bookableAfter(access)
    const now = Date.now()
    const setUp = s.status === 'AUTHENTICATED' || s.status === 'ACTIVE'
    // AutoPay counts until a day after access ended (or after it was set up, if later) without a charge
    // (SubscriptionStore.Row.autoPayOn)
    const autoPay = setUp && now < Math.max(access, s.madeAt) + 86_400_000
    const state = autoPay ? 'AUTOPAY' : now < access ? (s.paidUntil && Date.parse(s.paidUntil) > trial ? 'PAID' : 'TRIAL') : now < hidden ? 'GRACE' : 'HIDDEN'
    return {
      state, trialEndsAt: s.trialEndsAt, paidUntil: s.paidUntil, accessUntil: new Date(access).toISOString(), hiddenFrom: new Date(hidden).toISOString(),
      razorpayStatus: s.status, canPay: this.role === 'OWNER' && this.paymentsReady && !autoPay,
      // Row.autoPayFailed: also Google Play retrying a failed renewal (backend #149: then googlePlay false, and it isn't
      // AutoPay running, so the state is PAID, then GRACE and HIDDEN)
      autoPayFailed: s.status === 'PENDING' || s.status === 'HALTED' || (setUp && !autoPay) || Boolean(s.playRetrying), ...base,
      inAppProductId: inApp, googlePlay: false, inAppPayFrom: inApp == null ? null : new Date(access - 15 * 60_000).toISOString(),
      // Arjun's flag (boolean, never null)
      playRetrying: Boolean(s.playRetrying),
    }
  }

  async attach(context: BrowserContext) {
    await context.route(`${API}/**`, async (route) => {
      if (this.offline) return route.abort('internetdisconnected')
      if (this.offlineUploads && route.request().method() === 'POST' && /\/files(\?|$)/.test(new URL(route.request().url()).pathname + new URL(route.request().url()).search)) return route.abort('internetdisconnected')
      // A test can hold answers to some addresses (path with query, by substring) for a while
      for (const [part, ms] of this.slow) {
        if (route.request().url().includes(part)) await new Promise((r) => setTimeout(r, ms))
      }
      if (this.offline) return route.abort('internetdisconnected')
      if (this.dropNextConfirm && route.request().method() === 'POST' && route.request().url().endsWith('/shops/me/subscription/confirm')) {
        this.dropNextConfirm = false
        return route.abort('internetdisconnected')   // a reset would be retried by the browser by itself
      }
      try {
        await this.handle(route)
      } catch (e) {
        console.error('mock api failed on', route.request().method(), route.request().url(), e)
        await route.fulfill({ status: 500, body: JSON.stringify({ code: 'MOCK_FAILED', message: String(e) }) })
      }
    })
  }

  private view(a: Json): Json {
    const now = Date.now()
    const start = new Date(a.startsAt as string).getTime()
    const out: Json = {
      ...a,
      notStarted: a.status === 'CONFIRMED' && now >= start,
      noShowFrom: a.kind === 'BLOCK' ? null : new Date(start + 10 * 60_000).toISOString(),
      // SalonDayService.phonedNumbers: a caller's number while it is ahead or in the chair
      customerPhone: this.role === 'BARBER' || (a.byPhone && !['CONFIRMED', 'IN_SERVICE'].includes(a.status as string)) ? null : (a.customerPhone ?? null),
      byPhone: a.byPhone === true,
      // SalonDayService.view: on a walk-in only while the viewer may still add walk-ins
      addedByMe: a.createdBy === this.user.id && (a.kind === 'BLOCK' || this.role !== 'BARBER' || this.walkIns),
      // api.md 1.6: a kept walk-in's WhatsApp reminder while it waits; null otherwise, once it went or was cancelled
      whatsAppReminderAt:
        a.status === 'CONFIRMED' && typeof a.whatsAppReminderAt === 'string' && Date.parse(a.whatsAppReminderAt) > now ? a.whatsAppReminderAt : null,
    }
    if (this.growPro.pro.beforeSwitch) delete out.byPhone
    // The customer chose somebody shown as "Woman" (AppointmentView.choseWoman)
    if (!this.beforeWomanChosen) out.choseWoman = a.choseWoman === true
    else delete out.choseWoman
    delete out.askedIsGone
    delete out.code
    delete out.createdBy
    delete out.reassignedFrom
    delete out.wrongTries
    delete out.key
    return out
  }

  /** A backend from before "Is this still the same person?": no askSamePerson, and samePerson is refused */
  beforeSamePerson = false
  /** A backend from before a woman could be chosen: no such fields */
  beforeWomanChosen = false
  /** What was sent to give a booking to somebody else */
  given: Json[] = []

  /** The next booking by phone meets one made online a moment before it */
  phoneTaken = false
  /** The day of every GET /salon/walk-ins/times */
  phoneTimesReads: string[] = []

  /** Availability.starts for one person: quarter hours inside his hours, from now, with nothing of his in them. */
  private phoneStarts(s: Json, serviceIds: string[], date: string, now: number): string[] {
    const len = serviceIds.reduce((m, id) => m + ((this.services.find((v) => v.id === id)?.durationMinutes as number) ?? 30), 0) * 60_000
    const day = new Date(`${date}T00:00:00Z`).getUTCDay() || 7
    const out: string[] = []
    for (const h of (s.hours as { weekday: number; start: string; end: string }[]).filter((x) => x.weekday === day)) {
      const end = Date.parse(istInstant(h.end === '24:00' ? addDays(date, 1) : date, h.end === '24:00' ? '00:00' : h.end))
      for (let at = Date.parse(istInstant(date, h.start)); at + len <= end; at += 15 * 60_000) {
        if (at > now && !this.holdsBetween(s.id, at, at + len).length) out.push(new Date(at).toISOString())
      }
    }
    return out
  }

  /** What holds a barber's time (the backend's HOLDING): CONFIRMED, IN_SERVICE, BLOCKED. */
  holdsBetween(staffId: unknown, from: number, to: number, except?: Json): Json[] {
    return this.appointments.filter(
      (x) =>
        x !== except &&
        x.staffId === staffId &&
        ['CONFIRMED', 'IN_SERVICE', 'BLOCKED'].includes(x.status as string) &&
        Date.parse(x.startsAt as string) < to &&
        Date.parse(x.endsAt as string) > from,
    )
  }

  /**
   * AppointmentStore.lockAskedByName: bookings not over yet that asked for somebody by name (a woman chosen is a person chosen), and
   * asked for this one or are with this one. `askedIsGone` (asked_name): whom they asked for isn't there any more.
   */
  private askedByName(staffId: unknown) {
    return this.appointments.filter(
      (a) =>
        (a.requestedStaffId != null || a.choseWoman === true || a.askedIsGone === true) &&
        a.status === 'CONFIRMED' &&
        Date.parse(a.endsAt as string) > Date.now() &&
        (a.staffId === staffId || a.requestedStaffId === staffId),
    )
  }
  /** SalonSetupService.requireRoomForStaff: at most 50 active barbers. */
  private noRoomForStaff() {
    return this.staff.filter((s) => s.active).length >= 50
  }

  /** The barber's CLOSED block for one of the salon's closed days (the day's count goes up). */
  private closedBlock(c: Json, st: Json) {
    const from = istInstant(c.date as string, '00:00')
    const to = new Date(Date.parse(from) + 86400_000).toISOString()
    this.appointments.push({ id: `b${++this.n}`, kind: 'BLOCK', blockType: 'CLOSED', staffId: st.id, status: 'BLOCKED', startsAt: from, endsAt: to, services: [], startedAt: null, startedWithCode: null, bookingNo: null, customerName: null, guestName: null, cancelReason: null, closureId: c.closureId, createdBy: this.user.id })
    c.barbers = (c.barbers as number) + 1
  }

  /** SalonSetupService.joinClosedDays: a barber added or switched on gets the salon's coming closed days. */
  private joinClosures(st: Json) {
    for (const c of this.closures) {
      if (Date.parse(istInstant(c.date as string, '00:00')) + 86400_000 <= Date.now()) continue
      if (this.appointments.some((a) => a.closureId === c.closureId && a.staffId === st.id && a.status === 'BLOCKED')) continue
      this.closedBlock(c, st)
    }
  }

  /**
   * SalonOfferService.check, in the same order, one error at a time as the backend: the request's own limits, the
   * salon live, the times, the dates, the services, the booking window, the pause, the hours, time left, overlaps.
   */
  private checkOffer(body: Json): { all: boolean; priced: Json[]; percentShown: number | null; lowerServices: number } | { err: [number, string, string, Json?] } {
    const today = todayIst()
    const bad = (field: string, problem: string) => ({ err: [400, 'VALIDATION_FAILED', 'Some fields are not valid', { [field]: problem }] as [number, string, string, Json] })
    const pct = body.percentOff as number
    if (!Number.isInteger(pct) || pct < 5) return bad('percentOff', 'must be greater than or equal to 5')
    if (pct > 50) return bad('percentOff', 'must be less than or equal to 50')
    if (this.shop?.status !== 'APPROVED') return { err: [409, 'SALON_NOT_LIVE', 'Offers can be published once your salon is live.'] }
    if ((body.from == null) !== (body.until == null)) return bad(body.from == null ? 'from' : 'until', 'set both times, or neither')
    const onStep = (t: string) => /^\d{2}:\d{2}$/.test(t) && Number(t.slice(3)) % 15 === 0
    if (body.from != null && !onStep(body.from as string)) return bad('from', 'must be on a 15-minute step (:00, :15, :30 or :45)')
    if (body.until != null && !onStep(body.until as string)) return bad('until', 'must be on a 15-minute step (:00, :15, :30 or :45)')
    if (body.from != null && (body.from as string) >= (body.until as string)) return bad('until', 'must be after the start time')
    if ((body.startsOn as string) < today) return bad('startsOn', 'must be today or later')
    if ((body.endsOn as string) < (body.startsOn as string)) return bad('endsOn', 'must be on or after the first day')
    if ((body.endsOn as string) > addDays(today, 90)) return bad('endsOn', 'must be at most 90 days from today')
    const active = this.services.filter((s) => s.active)
    if (!active.length) return { err: [409, 'NO_SERVICES', 'Add your services before an offer.'] }
    const picked = (body.serviceIds ?? []) as string[]
    if (picked.some((id) => !active.some((s) => s.id === id))) return bad('serviceIds', "must be your salon's services that are switched on")
    const lastStart = addDays(today, this.settings.maxDaysAhead as number)
    if ((body.startsOn as string) > lastStart) {
      return { err: [409, 'OFFER_TOO_FAR', `Customers can book up to ${this.settings.maxDaysAhead} days ahead, so start the offer by ${shortDay(lastStart)}.`, { lastStart }] }
    }
    if (this.pausedUntil && Date.parse(this.pausedUntil) > Date.now() && Date.parse(this.pausedUntil) > Date.parse(istInstant(body.startsOn as string, (body.from as string) ?? '00:00'))) {
      return { err: [409, 'SALON_PAUSED', 'Online bookings are paused. Resume them first, or start the offer after that.'] }
    }
    if (!this.hours.length) return { err: [409, 'NO_SALON_HOURS', 'Set your opening hours first.'] }
    const outside: Json[] = []
    let timeLeft = false
    for (let d = body.startsOn as string; d <= (body.endsOn as string); d = addDays(d, 1)) {
      const wd = ((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1
      const open = this.hours.find((h) => h.weekday === wd)
      if (!open || this.closures.some((c) => c.date === d)) continue
      if (body.from != null && ((body.from as string) < (open.open as string) || (body.until as string) > (open.close as string))) {
        if (!outside.some((o) => o.weekday === wd)) outside.push({ weekday: wd, open: open.open, close: open.close })
        continue
      }
      // Today: only if the offer's time (or the day's opening) still lasts past now
      const nowHhmm = new Date(Date.now() + IST).toISOString().slice(11, 16)
      timeLeft ||= d > today || (((body.until as string) ?? (open.close as string)) > nowHhmm)
    }
    const NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    if (outside.length) {
      return { err: [409, 'OFFER_OUTSIDE_HOURS', `The offer's hours must be inside your opening hours: ${outside.map((o) => `${NAMES[o.weekday as number]} ${o.open}–${o.close}`).join(', ')}.`, { days: outside }] }
    }
    if (!timeLeft) return { err: [409, 'NO_OPEN_TIME', "Your salon isn't open at any time left in these dates."] }
    const all = picked.length === 0
    for (const other of this.offers) {
      const o = other.offer as Json
      if (offerState(other) === 'ENDED' || (o.endsOn as string) < (body.startsOn as string) || (o.startsOn as string) > (body.endsOn as string)) continue
      const [af, at] = [(o.from as string) ?? '00:00', (o.until as string) ?? '24:00']
      const [bf, bt] = [(body.from as string) ?? '00:00', (body.until as string) ?? '24:00']
      if (af >= bt || bf >= at) continue
      // One whose services are all switched off since covers nothing: not in the way
      const stillOn = o.allServices ? active.map((s) => s.id as string) : (o.serviceIds as string[]).filter((id) => active.some((s) => s.id === id))
      if (stillOn.length && (o.allServices || all || picked.some((id) => stillOn.includes(id)))) {
        const when = `${o.startsOn === o.endsOn ? shortDay(o.startsOn as string) : `${shortDay(o.startsOn as string)} – ${shortDay(o.endsOn as string)}`}${o.from ? `, ${o.from}–${o.until}` : ''}`
        return { err: [409, 'OFFER_OVERLAPS', `It overlaps your ${o.percentOff}% offer (${when}) on the same services. Pick other days, hours or services, or end that offer first.`, { offerId: o.id }] }
      }
    }
    const priced = active.filter((s) => all || picked.includes(s.id as string)).map((s) => {
      const offerPricePaise = offerPriceOf(s.pricePaise as number, pct)
      // The lowest of the 30 days before: the own price, unless a test says it was lower (never above today's)
      const had = this.lowest[s.id as string]
      const lowest = Math.min(had?.paise ?? (s.pricePaise as number), s.pricePaise as number)
      return {
        serviceId: s.id, name: s.name, pricePaise: s.pricePaise, offerPricePaise, priceIsFrom: s.priceIsFrom,
        offerPrice: { serviceId: s.id, name: s.name, offerId: null, offerPricePaise, priceIsFrom: s.priceIsFrom, lowestPricePaise: lowest, lowestPriceIsFrom: s.priceIsFrom, lowestPeriod: 'LAST_30_DAYS', lower: offerPricePaise < lowest },
        lowestOn: had?.on ?? todayIst(),
        bookable: !this.unbookable.has(s.id as string),
      }
    })
    const seen = priced.filter((s) => s.bookable)
    const lower = seen.filter((s) => s.offerPrice.lower)
    // "% off" only when every one drops at least that much under its lowest
    const shown = lower.length > 0 && lower.length === seen.length && seen.every((s) => s.offerPricePaise * 100 <= s.offerPrice.lowestPricePaise * (100 - pct))
    return { all, priced, percentShown: shown ? pct : null, lowerServices: lower.length }
  }

  /** Services nobody at the salon does (by id): the preview sends bookable false and leaves them out of the counts. */
  unbookable = new Set<string>()

  /** A lower price a service had in the last 30 days, and the last day it was in force. */
  lowest: Record<string, { paise: number; on: string }> = {}

  /** 409 PRICE_UNDER_HALF, only when the request asks to be asked (priceChecked false). */
  private underHalf(body: Json, old: number | undefined, details: Json = {}) {
    if (body.priceChecked !== false || old === undefined || (body.pricePaise as number) * 2 >= old) return null
    return { oldPricePaise: old, newPricePaise: body.pricePaise, ...details }
  }

  // ---------- "I can't find the salon" (backend CantFind, CantFindMessage) ----------
  /** What customers sent, by booking: for the time it had then. `free`: this customer's one miss in 90 days is still unused. */
  lost = new Map<string, { startsAt: string; first: number; last: number; seenAt: number | null; answer: 'COMING_OUT' | 'WILL_CALL' | null; by: { id: string; name: string | null } | null; free: boolean }>()
  /** Each "seen" that got through. */
  sawLost: string[] = []

  /** The customer taps it (again: `last` moves on, and it isn't seen any more). */
  sendLost(id: string, over: { at?: number; free?: boolean } = {}) {
    const a = this.appointments.find((x) => x.id === id)!
    const at = over.at ?? Date.now()
    const before = this.lost.get(id)
    if (before && before.startsAt === a.startsAt) Object.assign(before, { last: at, seenAt: null })
    else this.lost.set(id, { startsAt: a.startsAt as string, first: at, last: at, seenAt: null, answer: null, by: null, free: over.free ?? true })
  }
  /** Somebody else at the salon answers. */
  answerLost(id: string, answer: 'COMING_OUT' | 'WILL_CALL', name: string | null = 'Suresh') {
    Object.assign(this.lost.get(id)!, { answer, by: { id: 'another', name }, seenAt: Date.now() })
  }
  private keptUntil = (a: Json) => Date.parse(a.startsAt as string) + 10 * 60_000
  private lostFor(a: Json) {
    const m = this.lost.get(a.id as string)
    return m && m.startsAt === a.startsAt ? m : null
  }
  private lostCard(a: Json): Json {
    const m = this.lostFor(a)!
    const ownerOrHelper = this.role !== 'BARBER'
    const waits = a.status === 'CONFIRMED' && Date.now() < this.keptUntil(a)
    return {
      appointmentId: a.id, customerName: a.customerName ?? 'Customer', customerPhone: ownerOrHelper ? a.customerPhone : null,
      services: (a.services as Json[]).map((x) => x.name), startsAt: a.startsAt, keptUntil: new Date(this.keptUntil(a)).toISOString(), sentAt: new Date(m.last).toISOString(),
      state: m.answer ?? (waits ? 'WAITING' : 'NOBODY_ANSWERED'), answeredBy: m.by?.name ?? null, answeredByMe: m.by?.id === this.user.id,
      canCall: ownerOrHelper, countsAsMissed: !(m.answer === null && m.first + 3 * 60_000 <= this.keptUntil(a) && m.free),
    }
  }
  /** On today only: waiting or missed bookings at the time it was sent for; an answered one until the kept time ends; a barber his own. */
  private lostCards(date: string): Json[] {
    if (date !== todayIst()) return []
    return this.appointments
      .filter((a) => {
        const m = this.lostFor(a)
        if (!m || !['CONFIRMED', 'NO_SHOW'].includes(a.status as string) || (this.role === 'BARBER' && a.staffId !== this.myStaffId)) return false
        return m.answer === null || (a.status === 'CONFIRMED' && Date.now() < this.keptUntil(a))
      })
      .sort((x, y) => this.lostFor(x)!.first - this.lostFor(y)!.first)
      .map((a) => this.lostCard(a))
  }

  private seesAll() {
    return this.role !== 'BARBER' || this.walkIns
  }

  private async handle(route: Route) {
    const req = route.request()
    const url = new URL(req.url())
    const method = req.method()
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: this.cors() })
    // Support files (photos and PDFs here, a video to the fake R2): anyone signed in, no shop needed
    if (await this.ticketFiles.handle(route, url, method, this.user.id, this.cors())) return
    const contentType = req.headers()['content-type'] ?? null
    const raw = req.postData()
    const body = raw && contentType?.includes('json') ? JSON.parse(raw) : undefined
    const auth = req.headers()['authorization'] ?? null
    this.calls.push({ method, path: url.pathname + url.search, body, auth, idempotencyKey: req.headers()['idempotency-key'] ?? null, contentType, at: Date.now() })
    const p = url.pathname.replace(P, '')
    /**
     * Every successful GET carries an ETag: the day board and the upcoming list the backend's own ("s1-…": the
     * salon's change counter, who asks and what was asked), every other GET EtagConfig's fingerprint of the body. Sent
     * back unchanged as If-None-Match, the answer is 304 with no body.
     */
    const ok = (status: number, json?: unknown, extra: Record<string, string> = {}, ownTag?: string) => {
      // Done here, but the answer lost on the way back (the phone's network dropped): the app can't know it was saved
      if (this.loseAnswers > 0 && method !== 'GET' && this.loseAnswersOf.test(p)) {
        this.loseAnswers--
        return route.abort('failed')
      }
      const text = json === undefined ? '' : JSON.stringify(json)
      const etag = method === 'GET' && status >= 200 && status < 300 ? (ownTag ?? etagOf(text)) : null
      if (etag && matches(req.headers()['if-none-match'], etag)) {
        this.notModified.push(url.pathname + url.search)
        return route.fulfill({ status: 304, headers: { ...this.cors(), ETag: etag }, body: '' })
      }
      return route.fulfill({
        status,
        headers: { ...this.cors(), 'Content-Type': 'application/json', ...(etag ? { ETag: etag } : {}), ...extra },
        body: text,
      })
    }
    const fail = (status: number, code: string, message: string, details: Json = {}) => ok(status, { code, message, details })

    // The saved salon video's (fake R2) link: a real little video, or 404 when it "ran out"
    if (p === '/video.mp4') {
      if (this.videoBroken) return route.fulfill({ status: 404, headers: this.cors(), body: '' })
      return route.fulfill({ status: 200, headers: { ...this.cors(), 'Content-Type': 'video/mp4' }, body: VIDEO })
    }

    // ---------- the fake R2 (the salon video's PUT goes here, straight from the phone) ----------
    if (p.startsWith('/__r2/')) {
      const id = p.split('/').pop()!.split('.')[0]
      const upload = this.videoUploads.get(id)
      if (method !== 'PUT' || !upload) return route.fulfill({ status: 403, headers: this.cors(), body: '<Error>SignatureDoesNotMatch</Error>' })
      if (this.r2Delay) await new Promise((r) => setTimeout(r, this.r2Delay))
      if (this.r2DropNext > 0) {
        this.r2DropNext--
        return route.abort('connectionreset')
      }
      if (this.r2Fail.times > 0) {
        this.r2Fail.times--
        return route.fulfill({ status: this.r2Fail.status, headers: this.cors(), body: '<Error>InternalError</Error>' })
      }
      // The link was signed for this type (R2 refuses another)
      if (contentType !== upload.contentType) return route.fulfill({ status: 403, headers: this.cors(), body: '<Error>SignatureDoesNotMatch</Error>' })
      const bytes = req.postDataBuffer()
      if (bytes && bytes.length > 0) this.r2.set(id, { size: bytes.length, head: bytes.subarray(0, 64) })
      // A file picked from disk is sent from the file itself, and Chromium doesn't show such a body to the test:
      // taken as arrived whole (its first bytes as an MP4's)
      else this.r2.set(id, { size: upload.sizeBytes, head: Buffer.from('\0\0\0\x20ftypisom', 'latin1') })
      return route.fulfill({ status: 200, headers: { ...this.cors(), ETag: '"r2"' }, body: '' })
    }

    // ---------- sign-in (public) ----------
    // OtpService: past the all-network numbers, a network that never signed this number in waits (429 TRY_LATER)
    if (p === '/auth/otp/send' && this.otpTryLater !== null) {
      const wait = this.otpTryLater
      this.otpTryLater = null
      return ok(429, { code: 'TRY_LATER', message: "Many tries for this number today. For its owner's safety, wait a little and try again.", details: {} }, { 'Retry-After': String(wait) })
    }
    // AuthRequests.SendOtp (backend 3861623): phone, captchaToken and the optional app ("CUSTOMER" or "PARTNER": the
    // SMS then carries that app's hash; missing or unknown: the plain SMS)
    if (p === '/auth/otp/send') {
      const unknown = Object.keys((body as Json | undefined) ?? {}).find((k) => !['phone', 'captchaToken', 'app'].includes(k))
      if (unknown) return fail(400, 'UNKNOWN_FIELD', `'${unknown}' is not a field of this request`, { field: unknown })
      return ok(202)
    }
    if (p === '/auth/otp/verify') {
      if (body.code !== '123456') return fail(400, 'WRONG_CODE', 'That code is not right. 4 tries left.')
      // A new account (no name yet) has agreed to nothing; one set up by the test before has
      if (!this.agreed.has(this.user.id)) this.agreed.set(this.user.id, this.user.name === null ? null : this.policyVersion)
      return ok(200, this.tokens())
    }
    if (p === '/auth/refresh') {
      const state = this.refreshTokens.get(body.refreshToken)
      if (state === 'rotated') {
        // AuthService.refresh's grace: swapped under 30 s ago and the token it was swapped for never used, it is the
        // app that reloaded (or lost the answer) while its refresh was on the way: a new pair, the unused one ends
        const swap = this.swaps.get(body.refreshToken)
        const since = swap ? Date.now() - swap.at : Infinity
        if (swap && since <= REFRESH_GRACE_MS && this.refreshTokens.get(swap.successor) === 'live') {
          this.graceUsed++
          this.refreshTokens.set(swap.successor, 'revoked')
          this.graceReplaced.set(swap.successor, Date.now())   // revoked now: its own grace counts from here
          return ok(200, this.rotate(body.refreshToken, swap.at))
        }
        // Within the retry time (60 s) it is the app retrying: "sign in again" on that device; later, a copy
        if (since <= RETRY_GRACE_MS) return fail(401, 'INVALID_REFRESH_TOKEN', 'Sign in again.')
        return fail(401, 'REFRESH_TOKEN_REUSED', 'For your safety you were signed out everywhere. Sign in again.')
      }
      // GRACE_REPLACED: the pair the grace replaced, back after the grace: someone else had the token
      const replacedAt = this.graceReplaced.get(body.refreshToken)
      if (state === 'revoked' && replacedAt !== undefined && Date.now() - replacedAt > REFRESH_GRACE_MS) {
        return fail(401, 'REFRESH_TOKEN_REUSED', 'For your safety you were signed out everywhere. Sign in again.')
      }
      if (state !== 'live') return fail(401, 'INVALID_REFRESH_TOKEN', 'Sign in again.')
      if (this.refreshDown > 0) {
        this.refreshDown--
        return fail(503, 'SERVICE_BUSY', "We're having a short problem. Try again in a few seconds.")
      }
      this.refreshTokens.set(body.refreshToken, 'rotated')
      return ok(200, this.rotate(body.refreshToken))
    }
    if (p === '/auth/logout') {
      // Signed out: the token ends ("sign in again" if it comes back), not a swap
      this.refreshTokens.set(body.refreshToken, 'revoked')
      return ok(204)
    }

    // "Lost phone" (AuthService.startRecovery, completeRecovery): 202 whether the email is known or not; every earlier token ends
    if (p === '/auth/recover/start') return normalize(body.newPhone) ? ok(202) : fail(400, 'INVALID_PHONE', 'Enter a 10-digit Indian mobile number')
    if (p === '/auth/recover/complete') {
      if (body.emailCode !== '654321' || body.phoneCode !== '123456') return fail(400, 'WRONG_CODE', 'That code is not correct', { attemptsLeft: 4 })
      if (!this.user.emailVerified || String(body.email).trim().toLowerCase() !== this.user.email) return fail(400, 'RECOVERY_FAILED', "These details don't match an account")
      const phone = normalize(body.newPhone)!
      if (this.takenPhones.has(phone)) return fail(409, 'PHONE_IN_USE', 'This phone number already has its own account')
      const changed = phone !== this.user.phone
      for (const t of this.refreshTokens.keys()) this.refreshTokens.set(t, 'revoked')
      this.accessValid.clear()
      this.user = { ...this.user, phone }
      return ok(200, this.moved(changed))
    }

    const token = auth?.replace('Bearer ', '') ?? ''
    if (!this.accessValid.has(token)) return fail(401, 'TOKEN_EXPIRED', 'Your session has expired. Refresh it.')
    // ConsentRequiredFilter: until the person agrees to the policy in force, only /auth and turning notifications off
    if (!p.startsWith('/auth/') && !p.startsWith('/me/push-') && this.me().consentNeeded) {
      return fail(403, 'CONSENT_NEEDED', 'Agree to the privacy policy first.')
    }

    // A test can make the next call to a path fail once.
    for (const [suffix, f] of this.failOnce) {
      if (p.endsWith(suffix)) {
        this.failOnce.delete(suffix)
        // Retry-After as GlobalExceptionHandler sends it (PHOTOS_BUSY: 60)
        return ok(f.status, { code: f.code, message: f.message, details: f.details ?? {} }, f.retryAfter ? { 'Retry-After': String(f.retryAfter) } : {})
      }
    }

    // ---------- the kirana counter (KiranaAccess: owner or helper of a kirana; salon people 409 NOT_A_KIRANA) ----------
    if (p.startsWith('/kirana/')) {
      if (!this.shop) return fail(404, 'NO_SHOP', "You haven't registered or joined a shop yet.")
      if (this.shop.type !== 'KIRANA') return fail(409, 'NOT_A_KIRANA', 'This is only for kirana shops.')
      this.kirana.regDocFile = (id) => this.files.some((f) => f.id === id && f.purpose === 'REG_DOC')
      return this.kirana.handle(p, method, url, body, { userId: this.user.id, name: this.user.name ?? '', role: this.role, shopName: this.shop.name as string, editLocked: this.editLocked(), status: this.shop.status as string }, (st, j) => ok(st, j), fail)
    }

    // ---------- Grow and Pro (e2e/growPro, backend feat/grow-pro docs/grow-pro/api.md): a salon's people ----------
    if (this.shop && this.shop.type !== 'KIRANA' && (p.startsWith('/salon/') || p.startsWith('/help/callback'))) {
      const me = {
        userId: this.user.id, role: this.role, staffId: this.role === 'BARBER' ? this.myStaffId : null, walkIns: this.role === 'OWNER' || this.walkIns,
        plan: (this.plansView().plan as PlanName) ?? 'START', shopName: this.shop.name as string,
        // In the free trial (Pro's features, Grow's WhatsApp cap of 150): PlanRules.trialInEffect (backend 85b6629)
        trial: this.subscription != null && this.planRules().trialInEffect,
      }
      // Stream B's part works out Barbers' week from this salon (its barbers, hours, closed days and the board)
      this.growPro.roster.host = this
      // Stream C: the walk-in prices a number's loyalty is priced from (Megha)
      this.growPro.pro.basePrices = () => (this.walkInPricesDown ? null : this.walkInPricesNow())
      // The counter's two number lookups share one count of 120 an hour per person; 503 SERVICE_BUSY while it can't be
      // checked (api.md §1.2, backend d5bd0d2: never let through)
      // POST /salon/walk-ins/prices with a number counts too (backend f91e838, 21R.23); the next this.pricesBusy of them are busy
      if (method === 'POST' && p === '/salon/walk-ins/prices' && body?.phone && this.pricesBusy > 0) {
        this.pricesBusy--
        return ok(503, { code: 'SERVICE_BUSY', message: 'We are busy right now. Please try again in a moment.', details: {} }, { 'Retry-After': '5' })
      }
      // (the prices without a number don't count: LoyaltyController)
      if (method === 'POST' && (p === '/salon/walk-ins/number' || p === '/salon/loyalty/number' || (p === '/salon/walk-ins/prices' && body?.phone))) {
        if (this.numberReadsBusy > 0) {
          this.numberReadsBusy--
          return ok(503, { code: 'SERVICE_BUSY', message: 'We are busy right now. Please try again in a moment.', details: {} }, { 'Retry-After': '5' })
        }
        // 120 distinct numbers per person in a window of one hour from the first of them; the same number again is
        // free (NumberReads with RateLimiter.tryAddDistinct, backend 85b6629: one Redis set that expires an hour after
        // its first number, all of it at once, never number by number). Retry-After: the set's TTL in seconds
        const number = MockApi.walkInPhone((body as { phone?: unknown } | undefined)?.phone)
        if (number) {
          const now = this.numberReadsNow()
          let set = this.numberReads.get(this.user.id)
          if (set && now >= set.endsAt) set = undefined
          if (!set?.numbers.has(number)) {
            if (set && set.numbers.size >= 120) {
              return ok(429, { code: 'TOO_MANY_REQUESTS', message: 'Too many numbers looked up in the last hour. Please try again a little later.', details: {} }, { 'Retry-After': String(Math.max(1, Math.round((set.endsAt - now) / 1000))) })
            }
            if (!set) {
              set = { numbers: new Set(), endsAt: now + 3_600_000 }
              this.numberReads.set(this.user.id, set)
            }
            set.numbers.add(number)
          }
        }
      }
      if (await this.growPro.handle(p, method, url, body as Record<string, unknown> | undefined, me, (st, j) => ok(st, j), fail)) return
    }

    // ---------- changing the phone number (AuthService.sendPhoneChangeCode, changePhone), in its order ----------
    if (p === '/auth/me/phone/send-code') {
      const phone = normalize(body.newPhone)
      if (!phone) return fail(400, 'INVALID_PHONE', 'Enter a 10-digit Indian mobile number')
      if (phone === this.user.phone) return fail(400, 'SAME_PHONE', 'This is already your number.')
      if (this.takenPhones.has(phone)) return fail(409, 'PHONE_IN_USE', 'This phone number already has its own account')
      // AuthService.requireSettled (backend 795da3f, Nikhil's follow-up): a sign-in, or an email verified, under 24 hours
      // ago: not settled yet (adding an email doesn't help: an attacker could add their own)
      if (this.phoneChangeTooSoonUntil) return this.tooSoon(ok)
      if (++this.phoneChangeTries > 5) return fail(429, 'TOO_MANY_CODES', "You've asked for codes to change your number 5 times today. Try again tomorrow.")
      // The second code: to the verified email, else to the number the account has now
      const toEmail = this.user.emailVerified
      this.phoneChangeCodes.set(phone, { second: toEmail ? 'EMAIL' : 'PHONE', phoneTries: 0, secondTries: 0 })
      return ok(200, toEmail
        ? { secondCodeTo: 'EMAIL', sentTo: `${this.user.email!.charAt(0)}***${this.user.email!.slice(this.user.email!.indexOf('@'))}` }
        : { secondCodeTo: 'PHONE', sentTo: `ending ${this.user.phone.slice(6)}` })
    }
    if (p === '/auth/me/phone') {
      // Checked again at step 2 (the codes may have been asked for before)
      if (this.phoneChangeTooSoonUntil) return this.tooSoon(ok)
      if (!body.phoneCode || !body.secondCode) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { secondCode: 'must not be blank' })
      const phone = normalize(body.newPhone)
      if (!phone) return fail(400, 'INVALID_PHONE', 'Enter a 10-digit Indian mobile number')
      const sent = this.phoneChangeCodes.get(phone)
      if (!sent) return fail(400, 'CODE_EXPIRED', 'This code has expired. Ask for a new one.')
      // Checked one after the other, each with its own tries: the new number's code, then the second code (looked for
      // where the account's second code goes now: none there if the email changed since the codes were sent)
      const check = (which: 'phoneTries' | 'secondTries', right: boolean) => {
        if (right) return null
        sent[which]++
        if (sent[which] >= 5) {
          this.phoneChangeCodes.delete(phone)
          return fail(429, 'TOO_MANY_ATTEMPTS', 'Too many wrong codes. Ask for a new one.')
        }
        return fail(400, 'WRONG_CODE', 'That code is not correct', { attemptsLeft: 5 - sent[which] })
      }
      const first = check('phoneTries', body.phoneCode === '123456')
      if (first) return first
      if ((sent.second === 'EMAIL') !== this.user.emailVerified) return fail(400, 'CODE_EXPIRED', 'This code has expired. Ask for a new one.')
      const second = check('secondTries', body.secondCode === (sent.second === 'EMAIL' ? '654321' : '111222'))
      if (second) return second
      // Refused under the lock: the codes stay for another try
      if (this.takenPhones.has(phone)) return fail(409, 'PHONE_IN_USE', 'This phone number already has its own account')
      this.phoneChangeCodes.delete(phone)
      // Every earlier token ends (revoked: a refresh with one is refused, not reuse); this device gets a new pair
      for (const t of this.refreshTokens.keys()) this.refreshTokens.set(t, 'revoked')
      this.accessValid.clear()
      this.user = { ...this.user, phone }
      const tokens = this.moved(true)
      if (this.loseNextPhoneChange) {
        this.loseNextPhoneChange = false
        return route.abort('connectionreset')
      }
      return ok(200, tokens)
    }
    // PolicyConsents.accept: 400 VALIDATION_FAILED (details.adult) without the 18+ confirmation, 409 POLICY_CHANGED
    // (details.version: the one in force) for another version; agreeing again changes nothing
    if (p === '/auth/me/consent' && method === 'POST') {
      if (body?.adult !== true) {
        return fail(400, 'VALIDATION_FAILED', 'Clozest is for people aged 18 or over.', { adult: 'Confirm you are 18 or older' })
      }
      if (typeof body.version !== 'string' || body.version.trim() !== this.policyVersion) {
        return fail(409, 'POLICY_CHANGED', 'Our privacy policy has changed. Read the new one, then agree.', { version: this.policyVersion })
      }
      this.agreed.set(this.user.id, this.policyVersion)
      this.page.agreed = true   // PolicyConsents.numberShown: this yes counts for the number too
      return ok(200, this.looked())
    }
    if (p === '/auth/me' && method === 'GET') return ok(200, this.looked())
    // AuthController.updateMe: name and language both optional, at least one sent ({} → 400 on `name`). The name's
    // size is checked first (@Valid: a bad name and a bad language report only the name); then a language outside the
    // six is VALIDATION_FAILED on `language`; "language": null clears it. All or nothing: nothing saved on a 400.
    if (p === '/auth/me' && method === 'PATCH') {
      const nameSent = body?.name !== undefined && body?.name !== null
      const languageSent = body != null && typeof body === 'object' && 'language' in body
      if (nameSent && (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.length > 60)) {
        return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { name: 'size must be between 2 and 60' })
      }
      if (!nameSent && !languageSent) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { name: 'send a name or a language' })
      if (languageSent && body.language !== null && !USER_LANGUAGES.includes(body.language)) {
        return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { language: 'must be one of en, hi, te, mr, ta, kn' })
      }
      if (this.failLanguagePatches > 0 && body.language !== undefined) {
        this.failLanguagePatches--
        return route.abort('internetdisconnected')
      }
      this.user = { ...this.user, ...(nameSent ? { name: String(body.name).trim() } : {}), ...(languageSent ? { language: body.language ?? null } : {}) }
      return ok(200, this.looked())
    }
    // The support chat (api.md section 1)
    if (p.startsWith('/helpdesk/chat')) {
      const answer = async (r: ChatReply) => {
        if (r.status === -1) return route.abort('connectionreset')
        return method === 'GET'
          ? ok(r.status, r.json, r.headers)
          : route.fulfill({ status: r.status, headers: { ...this.cors(), 'Content-Type': 'application/json', ...(r.headers ?? {}) }, body: JSON.stringify(r.json) })
      }
      if (p === '/helpdesk/chat' && method === 'GET') {
        if (this.chat.readDelayMs) await new Promise((r) => setTimeout(r, this.chat.readDelayMs))
        return answer(this.chat.read(url))
      }
      if (p === '/helpdesk/chat/state' && method === 'GET') {
        this.chat.reads.state++
        return ok(200, this.chat.state())
      }
      if (p === '/helpdesk/chat/read' && method === 'PUT') return answer(this.chat.mark(body ?? {}))
      if (p === '/helpdesk/chat/messages' && method === 'POST') return answer(this.chat.send(body ?? {}, (ids, owner) => this.ticketFiles.take(ids, owner)))
    }
    // "Need help" (TicketService.ask), in its order: the files and words (400), the screen key (400), a verified email
    // and a name (403), then 5 new ones an hour (429)
    if (p === '/helpdesk/tickets' && method === 'POST') {
      const text = String(body.message ?? '').trim()
      if (text.length < 10 || text.length > 5000) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { message: 'write 10 to 5000 characters' })
      if (badAbout(body.about)) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { about: 'a screen key: lowercase letters, digits and / : _ . - (at most 60)' })
      if (!this.user.emailVerified || !this.user.name) {
        return fail(403, 'PROFILE_INCOMPLETE', 'Verify your email and tell us your name first.', {
          missing: [...(this.user.emailVerified ? [] : ['email']), ...(this.user.name ? [] : ['name'])],
        })
      }
      // TicketService.sameQuestion: the answer was lost and they sent it again with the same words and files (files
      // go with one message each, so a second send can only be the same one): the same ticket, kept once
      const fileIds = Array.isArray(body.fileIds) ? (body.fileIds as string[]) : []
      if (fileIds.length > 0) {
        const same = this.tickets.find((t) => t.owner === this.user.id && t.messages[0]?.body === text
          && Date.now() - Date.parse(t.messages[0].at) < 2 * 60_000
          && (t.messages[0].files ?? []).map((f) => f.id).sort().join() === [...fileIds].sort().join())
        if (same) return ok(201, { id: same.id, number: same.number, sentTo: this.user.email })
      }
      const hourAgo = new Date(Date.now() - 3600_000).toISOString()
      if (this.tickets.filter((t) => t.owner === this.user.id && t.createdAt >= hourAgo).length >= 5) {
        return fail(429, 'TOO_MANY_TICKETS', "You've sent several requests in the last hour. We'll answer those first; add anything more by replying to our email.")
      }
      const taken = this.ticketFiles.take(body.fileIds, this.user.id)
      if (!Array.isArray(taken)) return fail(taken.status, taken.code, taken.message)
      // TicketService.ask: the subject typed (2 letters or more), else the message's first words (at most 100)
      const typed = String(body.subject ?? '').trim().replace(/\s+/g, ' ')
      const t = this.newTicket(body.app as string, typed.length >= 2 ? typed : subjectFrom(text), text)
      t.messages[0].files = taken
      t.messages[0].about = body.about ? String(body.about).trim() : null
      return ok(201, { id: t.id, number: t.number, sentTo: this.user.email })
    }
    // "My requests" (TicketService.mine / myTicket / addToMine): only this person's, newest activity first. With
    // open=true (TicketService.mineOpen): every one not resolved, newest sent first, at most 100
    if (p === '/helpdesk/tickets' && method === 'GET') {
      if (url.searchParams.get('open') === 'true' && this.openDelayMs) await new Promise((r) => setTimeout(r, this.openDelayMs))
      if (this.failMyRequests > 0) {
        this.failMyRequests -= 1
        return fail(503, 'SERVICE_BUSY', "We're having a short problem. Try again in a few seconds.")
      }
      if (url.searchParams.get('open') === 'true') {
        const open = this.tickets.filter((t) => t.owner === this.user.id && t.status !== 'RESOLVED')
          // TicketStore.openOfRequester: ORDER BY created_at DESC, id (the same moment: the lower id first, compared as
          // Postgres does, character by character, not by locale)
          .sort((a, b) => compareTimes(b.createdAt, a.createdAt) || byId(a.id, b.id)).slice(0, 100)
        return ok(200, open.map(myTicket))
      }
      const mine = this.tickets.filter((t) => t.owner === this.user.id)
        // TicketStore.ofRequester: ORDER BY last_message_at DESC, id
        .sort((a, b) => compareTimes(b.lastMessageAt, a.lastMessageAt) || byId(a.id, b.id)).slice(0, 30)
      return ok(200, mine.map(myTicket))
    }
    const help = p.match(/^\/helpdesk\/tickets\/([^/]+)(\/messages)?$/)
    if (help && help[2] && method === 'POST') {
      // TicketService.addToMine, in its order: the words and files (400), the screen key (400), whose it is (404),
      // resolved over 7 days ago (409 TICKET_CLOSED), the same send again (kept once: same words and files, the
      // newest and theirs, within 2 minutes, not resolved), 20 an hour (429), 3 reopens a day (429), then the files
      const text = String(body.message ?? '').trim()
      const ids = Array.isArray(body.fileIds) ? (body.fileIds as string[]) : []
      if ((ids.length === 0 && text.length < 2) || text.length > 5000) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { message: 'write 2 to 5000 characters' })
      if (ids.length > 5 || new Set(ids).size !== ids.length) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { fileIds: 'at most 5 files, each once' })
      if (badAbout(body.about)) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { about: 'a screen key: lowercase letters, digits and / : _ . - (at most 60)' })
      const t = this.tickets.find((x) => x.id === help[1] && x.owner === this.user.id)
      if (!t) return fail(404, 'NOT_FOUND', 'Ticket not found')
      const now = Date.now()
      if (t.status === 'RESOLVED' && t.resolvedAt && now - Date.parse(t.resolvedAt) > 7 * 86_400_000) {
        return fail(409, 'TICKET_CLOSED', 'This request was closed a while ago. Send it as a new request.')
      }
      const last = t.messages[t.messages.length - 1]
      const sameFiles = (f: ShownFile[] | undefined) => {
        const had = new Set((f ?? []).map((x) => x.id))
        return had.size === ids.length && ids.every((id) => had.has(id))
      }
      if (t.status !== 'RESOLVED' && last && !last.fromSupport && last.body === text && now - Date.parse(last.at) < 2 * 60_000 && sameFiles(last.files)) {
        return ok(200, { ticket: myTicket(t), messages: t.messages, movedTo: this.movedTo[t.id] ?? [] })
      }
      if (this.addedThisHour >= 20) return fail(429, 'TOO_MANY_MESSAGES', "You've written a lot in the last hour. We'll read those first.")
      const dayAgo = now - 86_400_000
      if (t.status === 'RESOLVED' && (t.reopens ?? []).filter((at) => Date.parse(at) >= dayAgo).length >= 3) {
        return fail(429, 'TOO_MANY_REOPENS', 'This request was opened again several times today. Send it as a new request.')
      }
      const taken = this.ticketFiles.take(body.fileIds, this.user.id)
      if (!Array.isArray(taken)) return fail(taken.status, taken.code, taken.message)
      this.addedThisHour++
      const at = new Date().toISOString()
      t.messages.push({ seq: t.messages.length + 1, fromSupport: false, supportName: null, body: text, attachments: 0, at, files: taken, about: body.about ? String(body.about).trim() : null })
      if (t.status === 'RESOLVED') {
        t.reopenedAt = at
        t.reopens = [...(t.reopens ?? []), at]
        t.resolvedAt = null
      }
      t.status = 'OPEN'
      t.lastMessageAt = at
      if (this.loseNextAddAnswer) {
        this.loseNextAddAnswer = false
        return route.abort('connectionreset')
      }
      return ok(200, { ticket: myTicket(t), messages: t.messages, movedTo: this.movedTo[t.id] ?? [] })
    }
    if (help) {
      if (this.oneDelayMs) await new Promise((r) => setTimeout(r, this.oneDelayMs))
      const t = this.tickets.find((x) => x.id === help[1] && x.owner === this.user.id)
      if (!t) return fail(404, 'NOT_FOUND', 'Ticket not found')
      return ok(200, { ticket: myTicket(t), messages: t.messages, movedTo: this.movedTo[t.id] ?? [] })
    }
    if (p === '/auth/email/send-code') return ok(202)
    if (p === '/auth/email/verify') {
      if (body.code !== '654321') return fail(400, 'WRONG_CODE', 'That code is not right.')
      this.user = { ...this.user, email: body.email, emailVerified: true }
      return ok(200, this.looked())
    }
    if (p === '/auth/logout-all') return ok(204)
    // Deleting the account (AuthService.sendDeleteCode / deleteAccount): an owner is refused first; a booking soon or
    // a booking pause come through failOnce, as SalonAccountDeletion.checkCanDelete answers them
    const ownerRefused = () =>
      fail(409, 'SHOP_OWNER', 'You own a shop on Apni Dukan. Close it or hand it over before deleting your account.')
    // Unlocking a verified salon's details (AuthService.sendEditCode / unlockEditing, EditUnlockStore)
    if (p === '/auth/me/edit-code' && method === 'POST') {
      if (!this.shop || this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', "Only a shop's owner needs this code.")
      this.editCodesSent++
      return ok(202)
    }
    if (p === '/auth/me/edit-unlock' && method === 'POST') {
      if (body.code !== '123456') return fail(400, 'WRONG_CODE', 'That code is not correct', { attemptsLeft: 4 })
      this.editUntil = new Date(Date.now() + 15 * 60_000).toISOString()
      return ok(200, { until: this.editUntil, secondsLeft: 900 })
    }
    if (p === '/auth/me/edit-unlock' && method === 'GET') {
      const left = this.editUntil ? Math.max(0, Math.floor((Date.parse(this.editUntil) - Date.now()) / 1000)) : 0
      return ok(200, { until: left > 0 ? this.editUntil : null, secondsLeft: left })
    }
    if (p === '/auth/me/edit-unlock' && method === 'DELETE') {
      this.editUntil = null
      return ok(204)
    }
    if (p === '/auth/me/delete-code') return this.shop && this.role === 'OWNER' ? ownerRefused() : ok(202)
    // AuthController.beforeDeleting; a server from before it has no such address
    if (p === '/auth/me/delete' && method === 'GET') return ok(200, { bookingPausedUntil: this.myBookingPausedDay && `${this.myBookingPausedDay}T18:30:00Z`, bookingPausedUntilDay: this.myBookingPausedDay })
    if (p === '/auth/me/delete') {
      if (body.code !== '123456') return fail(400, 'WRONG_CODE', 'That code is not correct', { attemptsLeft: 4 })
      if (this.shop && this.role === 'OWNER') return ownerRefused()
      // Left the shop, every device signed out
      this.shop = null
      this.accessValid.clear()
      this.refreshTokens.clear()
      return ok(204)
    }
    if (p === '/push/public-key') return ok(200, { publicKey: null })

    // ---------- the shop ----------
    if (p === '/shops/me/google-listing' || p === '/shops/me/google-listing/answer') {
      // GoogleListingService: the owner's card only; "I've added it" / "Not now" puts it away for good
      const ownerHere = this.role === 'OWNER'
      if (method === 'POST') {
        if (!ownerHere) return fail(403, 'OWNER_ONLY', 'Only the owner can do this.')
        if (body.answer !== 'ADDED' && body.answer !== 'NOT_NOW') return fail(400, 'VALIDATION_FAILED', 'answer must be ADDED or NOT_NOW')
        this.googleAnswer = body.answer
        this.googleMissing = false
      }
      return ok(200, { show: ownerHere && this.googleMissing, addUrl: 'https://business.google.com/create' })
    }
    if (p === '/shops/me' && method === 'GET') {
      if (this.shopDown > 0) {
        this.shopDown--
        return fail(503, 'SERVICE_BUSY', "We're having a short problem. Try again in a few seconds.")
      }
      if (!this.shop && this.addedToShop) {
        this.shop = this.addedToShop
        this.role = this.shop.myRole as Role
      }
      if (!this.shop) return fail(404, 'NO_SHOP', 'You have no shop yet.')
      // ShopResponse: recheckSince is the owner's only; a barber gets no statusReason (forBarber)
      const mine = this.role === 'OWNER' ? this.shop : { ...this.shop, recheckSince: null, ...(this.role === 'BARBER' ? { statusReason: null, statusReasonCodes: [] } : {}) }
      return ok(200, mine)
    }
    if (p === '/shops/geocode' && method === 'POST') {
      // The same checks as ShopRequests.Geocode, then AddressLocator's answers
      const bad: Json = {}
      if (typeof body.addressLine !== 'string' || body.addressLine.trim().length < 5) bad.addressLine = 'size must be between 5 and 200'
      if (typeof body.area !== 'string' || body.area.trim().length < 2) bad.area = 'size must be between 2 and 100'
      if (typeof body.city !== 'string' || body.city.trim().length < 2) bad.city = 'size must be between 2 and 60'
      if (!/^[1-9]\d{5}$/.test(body.pincode ?? '')) bad.pincode = 'must be a 6-digit pincode'
      if (Object.keys(bad).length) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', bad)
      if (this.geocodeDelay) await new Promise((r) => setTimeout(r, this.geocodeDelay))
      if (this.geocode === 'off') return fail(503, 'GEOCODING_OFF', "Address search isn't available. Use your location.")
      // The person's 10 Google lookups for the day are used up: Retry-After is what is left of the day's window
      if (this.geocode === 'used-up') {
        return ok(429, { code: 'TRY_LATER', message: 'Many address searches in a short time. Wait a little, or use your location.', details: {} }, { 'Retry-After': '80000' })
      }
      if (!this.geocode) return fail(404, 'ADDRESS_NOT_FOUND', "Couldn't find that address. Check the pincode and area, or use your location.")
      return ok(200, this.geocode)
    }
    if (p === '/shops/reverse-geocode' && method === 'POST') {
      // ShopRequests.ReverseGeocode: inside India
      if (!(body.latitude >= 6 && body.latitude <= 37.6 && body.longitude >= 68 && body.longitude <= 97.5)) {
        return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { latitude: 'must be in India' })
      }
      if (this.reverseDelay) await new Promise((r) => setTimeout(r, this.reverseDelay))
      if (this.reverse === 'off') return fail(503, 'GEOCODING_OFF', "Address search isn't available. Use your location.")
      if (this.reverse === 'down') return fail(503, 'GEOCODING_UNAVAILABLE', "Address search isn't working right now.")
      if (!this.reverse) return fail(404, 'ADDRESS_NOT_FOUND', "Couldn't find that address.")
      return ok(200, this.reverse)
    }
    if (p === '/shops' && method === 'POST') {
      if (this.shop) return fail(409, 'ALREADY_HAS_SHOP', 'You already have a shop.')
      if (!this.user.emailVerified || !this.user.name) return fail(403, 'PROFILE_INCOMPLETE', 'Add your email and name first.')
      if (!/^[1-9]\d{5}$/.test(body.pincode)) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { pincode: 'must be a 6-digit pincode' })
      this.role = 'OWNER'
      const salonNew = (body.type ?? 'KIRANA') === 'SALON'
      const lv = salonNew ? this.levelChange(body) : {}
      if ('error' in lv) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', lv.error as Json)
      const { level: _l, brandName: _b, branchName: _br, category: _c, staffCount: _s, ...plain } = body
      this.page.number = null   // nobody has said yet which number customers can call
      this.insidePhotoIds = []
      this.photoStates = {}
      this.shop = MockApi.shopOf({ ...plain, ...(salonNew ? { category: body.category ?? null, staffCount: body.staffCount ?? null, ...lv } : {}), status: 'DRAFT', myRole: 'OWNER', type: body.type ?? 'KIRANA', ownerPhotoFileId: null, shopPhotoFileId: null, shopVideoFileId: null, registrationDocType: null, registrationDocFileId: null, registrationDocCheckedAt: null, licenceCheck: null, licenceCheckReason: null, licenceValidUntil: null, gstin: body.type === 'SALON' || !body.gstin ? null : String(body.gstin).toUpperCase(), udyamNumber: null, version: 0 })
      // A new salon has no services, hours or barbers yet
      this.services = []
      this.hours = []
      this.staff = []
      return ok(201, this.shop)
    }
    if (p === '/shops/me' && method === 'PATCH') {
      if (!this.shop || this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can do this.')
      if (body.version !== this.shop.version) return fail(409, 'SHOP_CHANGED', 'Someone changed your shop. Reload and try again.')
      // A salon has no GSTIN or Udyam number now: anything sent for them is ignored (ShopService.update)
      const { version: _v, gstin: _g, udyamNumber: _u, level: _l, brandName: _b, branchName: _br, ...change } = body
      // A salon's kind, staff number and level; a kirana's are ignored (ShopService.update)
      if (this.shop.type !== 'SALON') {
        delete change.category
        delete change.staffCount
      } else {
        const lv = this.levelChange(body)
        if ('error' in lv) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', lv.error as Json)
        Object.assign(change, lv)
      }
      // A kirana's GSTIN stays optional ("" removes it); the backend checks its form
      if (this.shop.type === 'KIRANA' && typeof body.gstin === 'string') {
        if (body.gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(body.gstin)) {
          return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { gstin: 'is not a valid GSTIN (15 characters, e.g. 27AAPFU0939F1ZV); check for a typo' })
        }
        change.gstin = body.gstin || null
      }
      // ShopService.update: a verified address can't be moved by the owner (409 ADDRESS_LOCKED)
      const moved = ['addressLine', 'area', 'city', 'pincode', 'latitude', 'longitude'].some((k) => change[k] !== undefined && change[k] !== this.shop![k])
      if (moved && this.shop.addressLocked) return fail(409, 'ADDRESS_LOCKED', 'Your address was checked by our team, so only we can change it. Ask us with Request address change.')
      const nothing = Object.keys(change).every((k) => change[k] === this.shop![k])
      if (nothing) return ok(200, this.shop)
      // Only the details our team checked need the edit code: the kind, staff number and level don't
      const checked = Object.keys(change).some((k) => !['category', 'staffCount', 'level', 'levelRequested', 'brandName', 'branchName'].includes(k) && change[k] !== this.shop![k])
      // A brand level asked for on a live salon starts a re-check
      if (change.levelRequested && change.levelRequested !== this.shop.levelRequested) this.recheckIfLive(true)
      if (checked && this.editLocked()) return fail(403, 'EDIT_LOCKED', "Your shop is verified: confirm it's you with the code we send to your phone first.")
      // The trade licence was matched against the name, owner and address: changing one checks it again
      const matched = ['name', 'ownerName', 'addressLine', 'area', 'pincode'].some((k) => change[k] !== undefined && change[k] !== this.shop![k])
      const recheckLicence = matched && this.shop.type === 'KIRANA' && Boolean(this.shop.registrationDocFileId) && this.checkable(this.shop.type as string, this.shop.registrationDocType as string | null)
      this.shop = { ...this.shop, ...change, ...(recheckLicence ? MockApi.licencePending : {}), version: (this.shop.version as number) + 1 }
      return ok(200, this.shop)
    }
    if (p === '/shops/me/photos' && method === 'GET') {
      if (!this.shop) return fail(404, 'NO_SHOP', 'You have no shop yet.')
      if (this.photosDown > 0) {
        this.photosDown--
        return fail(503, 'SERVICE_BUSY', "We're having a short problem. Try again in a few seconds.")
      }
      // ShopService.photos: the owner's own photo only for the owner; then the front, then the inside ones in order
      const s = this.shop
      const rows = [
        ...(this.role === 'OWNER' && s.ownerPhotoFileId ? [{ id: s.ownerPhotoFileId as string, kind: 'OWNER' }] : []),
        ...(s.shopPhotoFileId ? [{ id: s.shopPhotoFileId as string, kind: 'FRONT' }] : []),
        ...(s.type === 'SALON' ? this.insidePhotoIds.map((id) => ({ id, kind: 'INSIDE' })) : []),
      ]
      const photos = rows.map((r) => {
        const st = this.photoStateOf(r.id)
        return { ...r, url: this.page.pictures.get(r.id) ?? `${API}/blob.png`, state: st.state, reasons: st.state === 'SENT_BACK' ? st.reasons : [] }
      })
      return ok(200, { photos, waiting: photos.some((x) => x.state === 'CHECKING'), sentBack: photos.filter((x) => x.state === 'SENT_BACK').length })
    }
    if (p === '/shops/me/photos') {
      if (!this.shop) return fail(404, 'NO_SHOP', 'You have no shop yet.')
      // ShopRequests.SetPhotos: the backend refuses unknown JSON fields
      const unknownPhotoField = Object.keys(body ?? {}).find((k) => !['version', 'ownerPhotoFileId', 'shopPhotoFileId', 'insidePhotoFileIds', 'fromCamera'].includes(k))
      if (unknownPhotoField) return fail(400, 'UNKNOWN_FIELD', `'${unknownPhotoField}' is not a field of this request`, { field: unknownPhotoField })
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can change these details.')
      if (body.version !== this.shop.version) return fail(409, 'SHOP_CHANGED', 'Someone changed your shop. Reload and try again.')
      const salon = this.shop.type === 'SALON'
      let inside: string[] | null = null
      if (body.insidePhotoFileIds !== undefined && body.insidePhotoFileIds !== null) {
        // ShopService.insidePhotos
        if (!salon) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { insidePhotoFileIds: 'only a salon has inside photos' })
        const ids = body.insidePhotoFileIds as string[]
        const everApproved = this.shop.addressLocked === true
        // ShopService.insidePhotos: 1 to 3; one from before that limit keeps what it has (as many as now, never more)
        const field = (words: string) => fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { insidePhotoFileIds: words })
        if (everApproved && ids.length < 1) return field('at least 1 photo of the inside')
        if (ids.length > 3 && ids.length > this.insidePhotoIds.length) return field('at most 3 photos of the inside')
        const front = body.shopPhotoFileId ?? this.shop.shopPhotoFileId
        if (new Set(ids).size !== ids.length || ids.includes(front)) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { insidePhotoFileIds: 'each photo once, and not the front photo again' })
        if (ids.some((id) => !this.files.find((f) => f.id === id && f.purpose === 'SHOP_PHOTO'))) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { insidePhotoFileIds: 'each must be a photo uploaded with purpose SHOP_PHOTO' })
        inside = ids
      }
      const newOwner = body.ownerPhotoFileId != null && body.ownerPhotoFileId !== this.shop.ownerPhotoFileId
      const newFront = body.shopPhotoFileId != null && body.shopPhotoFileId !== this.shop.shopPhotoFileId
      const newInside = inside !== null && inside.some((id) => !this.insidePhotoIds.includes(id))
      const reordered = inside !== null && !newInside && inside.join() !== this.insidePhotoIds.join()
      if (!newOwner && !newFront && !newInside && !reordered) return ok(200, this.shop)
      // Only another order, or fewer: nothing new to look at, no code and no re-check
      if ((newOwner || newFront || newInside) && this.editLocked()) return fail(403, 'EDIT_LOCKED', "Your shop is verified: confirm it's you with the code we send to your phone first.")
      this.recheckIfLive(newOwner || newFront || newInside)
      const fresh = [newOwner ? body.ownerPhotoFileId : null, newFront ? body.shopPhotoFileId : null, ...(inside ?? []).filter((id) => !this.insidePhotoIds.includes(id))].filter(Boolean) as string[]
      for (const id of fresh) this.photoStates[id] = { state: 'CHECKING', reasons: [] }
      this.fromCamera.push(...((body.fromCamera ?? []) as string[]))
      if (inside !== null) this.insidePhotoIds = inside
      this.shop = {
        ...this.shop,
        ownerPhotoFileId: body.ownerPhotoFileId ?? this.shop.ownerPhotoFileId,
        shopPhotoFileId: body.shopPhotoFileId ?? this.shop.shopPhotoFileId,
        version: (this.shop.version as number) + 1,
      }
      return ok(200, this.shop)
    }
    if (p === '/shops/me/video' && method === 'PUT') {
      if (!this.shop || this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can change these details.')
      // ShopRequests.SetVideo
      const unknownVideoField = Object.keys(body ?? {}).find((k) => !['version', 'fileId', 'fromCamera'].includes(k))
      if (unknownVideoField) return fail(400, 'UNKNOWN_FIELD', `'${unknownVideoField}' is not a field of this request`, { field: unknownVideoField })
      if (body.fromCamera !== undefined) this.videoFromCamera = body.fromCamera
      if (this.shopChangedOnVideo > 0) {
        // Someone else saved the shop just now: its version moved on
        this.shopChangedOnVideo--
        this.shop = { ...this.shop, version: (this.shop.version as number) + 1 }
      }
      if (body.version !== this.shop.version) return fail(409, 'SHOP_CHANGED', 'Someone changed your shop. Reload and try again.')
      const f = this.files.find((x) => x.id === body.fileId && x.purpose === 'SHOP_VIDEO')
      if (!f) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { fileId: 'must be a video uploaded with POST /files/video-uploads' })
      if (f.id === this.shop.shopVideoFileId) return ok(200, this.shop)
      if (this.editLocked()) return fail(403, 'EDIT_LOCKED', "Your shop is verified: confirm it's you with the code we send to your phone first.")
      this.recheckIfLive(f.id !== this.shop.shopVideoFileId)
      this.shop = { ...this.shop, shopVideoFileId: f.id, version: (this.shop.version as number) + 1 }
      return ok(200, this.shop)
    }
    if (p === '/shops/me/registration-document' && method === 'PUT') {
      if (!this.shop || this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can change these details.')
      if (body.version !== this.shop.version) return fail(409, 'SHOP_CHANGED', 'Someone changed your shop. Reload and try again.')
      // ShopService.setRegistrationDoc: none is asked for, read or shown for a salon any more
      if (this.shop.type === 'SALON') return fail(409, 'LICENCE_NOT_NEEDED', "You don't need a trade licence on Clozest any more. Nothing to add here.")
      // A salon's trade licence; a kirana's trade licence or Shops and Establishments certificate (Shop.checkable)
      if (!this.checkable(this.shop.type as string, body.type)) {
        return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { type: this.shop.type === 'KIRANA' ? 'must be TRADE_LICENCE or SHOPS_ESTABLISHMENT' : 'must be TRADE_LICENCE: only a municipal trade licence counts' })
      }
      const f = this.files.find((x) => x.id === body.fileId && x.purpose === 'REG_DOC')
      if (!f) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { fileId: 'must be a photo or PDF uploaded with purpose REG_DOC' })
      // The same licence again: as it is, unless it wasn't accepted (then checked again)
      if (f.id === this.shop.registrationDocFileId && body.type === this.shop.registrationDocType && this.shop.licenceCheck !== 'FAILED') return ok(200, this.shop)
      if (this.editLocked()) return fail(403, 'EDIT_LOCKED', "Your shop is verified: confirm it's you with the code we send to your phone first.")
      // ShopService.setRegistrationDoc: the salon stays as it is; the new licence waits for the automatic check
      this.shop = { ...this.shop, registrationDocType: body.type, registrationDocFileId: f.id, ...MockApi.licencePending, version: (this.shop.version as number) + 1 }
      return ok(200, this.shop)
    }
    if (p === '/shops/me/registration-document' && method === 'DELETE') {
      if (!this.shop || this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can change these details.')
      if (Number(url.searchParams.get('version')) !== this.shop.version) return fail(409, 'SHOP_CHANGED', 'Someone changed your shop. Reload and try again.')
      if (this.shop.registrationDocFileId) {
        if (this.editLocked()) return fail(403, 'EDIT_LOCKED', "Your shop is verified: confirm it's you with the code we send to your phone first.")
        this.shop = { ...this.shop, registrationDocType: null, registrationDocFileId: null, registrationDocCheckedAt: null, licenceCheck: null, licenceCheckReason: null, licenceValidUntil: null, version: (this.shop.version as number) + 1 }
      }
      return ok(200, this.shop)
    }
    // ---- Address change requests (AddressRequestService) ----
    if (p === '/shops/me/address-request') {
      if (!this.shop) return fail(404, 'NO_SHOP', 'You have no shop yet.')
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can change the address.')
      const latest = this.addressRequests.at(-1)
      if (method === 'GET') return latest ? ok(200, latest) : ok(204)
      if (method === 'POST') {
        // ShopRequests.AddressRequest (@Valid): before anything else
        const bad: Json = {}
        if (typeof body.version !== 'number') bad.version = 'must not be null'
        if (typeof body.addressLine !== 'string' || body.addressLine.trim().length < 5 || body.addressLine.length > 200) bad.addressLine = 'size must be between 5 and 200'
        if (typeof body.area !== 'string' || body.area.trim().length < 2 || body.area.length > 100) bad.area = 'size must be between 2 and 100'
        if (typeof body.city !== 'string' || body.city.trim().length < 2 || body.city.length > 60) bad.city = 'size must be between 2 and 60'
        if (!/^[1-9]\d{5}$/.test(body.pincode ?? '')) bad.pincode = 'must be a 6-digit pincode'
        if (!(body.latitude >= 6 && body.latitude <= 37.6)) bad.latitude = 'must be greater than or equal to 6.0'
        if (!(body.longitude >= 68 && body.longitude <= 97.5)) bad.longitude = 'must be greater than or equal to 68.0'
        if (Object.keys(bad).length) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', bad)
      }
      const version = method === 'DELETE' ? Number(url.searchParams.get('version')) : body.version
      if (version !== this.shop.version) return fail(409, 'SHOP_CHANGED', 'Someone else saved changes to this shop. Reload and try again.')
      const waiting = this.addressRequests.find((x) => x.status === 'PENDING')
      if (method === 'DELETE') {
        if (waiting) {
          waiting.status = 'CANCELLED'
          waiting.decidedAt = new Date().toISOString()
          this.shop = { ...this.shop, version: (this.shop.version as number) + 1 }
          this.endAddressRecheck()
        }
        return ok(204)
      }
      if (!this.shop.addressLocked) return fail(409, 'ADDRESS_NOT_LOCKED', "Your address isn't verified yet: change it yourself in Salon details.")
      if (this.shop.status === 'SUSPENDED' || this.shop.status === 'CLOSED') return fail(409, 'WRONG_STATUS', `${this.shop.status === 'SUSPENDED' ? 'Your shop is suspended' : 'Your shop is closed'}, so it can't ask for a new address. Write to us from “You” → Need help.`, { status: this.shop.status })
      if (this.editLocked()) return fail(403, 'EDIT_LOCKED', "Your shop is verified: confirm it's you with the code we send to your phone first.")
      const same = ['addressLine', 'area', 'city', 'pincode'].every((k) => String(body[k]).trim() === this.shop![k])
        && body.latitude === this.shop.latitude && body.longitude === this.shop.longitude
      if (same) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { addressLine: 'is the address you have now; change the address or move the pin' })
      if (waiting) {
        waiting.status = 'CANCELLED'
        waiting.decidedAt = new Date().toISOString()
      }
      const made = {
        id: `ar${++this.n}`, addressLine: body.addressLine.trim(), area: body.area.trim(), city: body.city.trim(), pincode: body.pincode,
        latitude: body.latitude, longitude: body.longitude, status: 'PENDING', reason: null, statusReasonCodes: [], createdAt: new Date().toISOString(), decidedAt: null,
      }
      this.addressRequests.push(made)
      const waitedBefore = Boolean(this.shop.recheckSince)
      this.recheckIfLive(true)
      if (!waitedBefore && this.shop.status === 'APPROVED') this.recheckOnlyForAddress = true
      this.shop = { ...this.shop, version: (this.shop.version as number) + 1 }
      return ok(201, made)
    }
    // ShopService.changeType: the owner, a draft never approved; a kirana loses the video and trade licence
    if (p === '/shops/me/type' && method === 'PUT') {
      if (!this.shop || this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can change these details.')
      if (body.version !== this.shop.version) return fail(409, 'SHOP_CHANGED', 'Someone changed your shop. Reload and try again.')
      if (body.type === this.shop.type) return ok(200, this.shop)
      if (this.shop.status !== 'DRAFT' || this.shop.addressLocked) return fail(409, 'WRONG_STATUS', "The kind of shop can only be changed while you're registering, before you submit it.")
      if (body.type === 'KIRANA' && (this.members.some((m) => m.role === 'BARBER') || this.shopInvites.some((v) => v.role === 'BARBER'))) {
        return fail(409, 'HAS_BARBERS', 'Your barbers have their own sign-in. Remove it, and cancel their invitations, before changing to a kirana.')
      }
      if (body.type === 'SALON' && (this.members.some((m) => m.role === 'HELPER') || this.shopInvites.some((v) => v.role === 'HELPER') || this.kirana.bills.length || this.kirana.products.some((x) => x.active) || this.kirana.customers.some((c) => c.active))) {
        return fail(409, 'HAS_COUNTER_DATA', 'Your shop already has bills, products, khata customers or helpers (or a helper invited), so it stays a kirana. If it really is a salon, write to support.')
      }
      if (++this.typeChanges > 10) return fail(429, 'TOO_MANY_REQUESTS', "You've changed the kind of shop many times today. Try again tomorrow, or write to support.")
      // Shop.changeType: the photos and video stay (every kind has them); a document this kind checks is checked
      // again, any other (a kirana's Shops and Establishments certificate going to a salon) is dropped; GSTIN stays
      const doc = this.shop.registrationDocType as string | null
      const keepDoc = !doc || doc === 'UDYAM' || this.checkable(body.type, doc)
      this.shop = {
        ...this.shop, type: body.type, version: (this.shop.version as number) + 1,
        ...(!doc || doc === 'UDYAM' ? {} : keepDoc ? MockApi.licencePending : { registrationDocType: null, registrationDocFileId: null, registrationDocCheckedAt: null, licenceCheck: null, licenceCheckReason: null, licenceValidUntil: null }),
      }
      return ok(200, this.shop)
    }
    if (p === '/shops/me/submit') {
      if (!this.shop) return fail(404, 'NO_SHOP', 'You have no shop yet.')
      // ShopService.submitForVisit: the owner and the version first (ownedShop), then the status, then what is missing
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can change these details.')
      if (body.version !== this.shop.version) return fail(409, 'SHOP_CHANGED', 'Someone changed your shop. Reload and try again.')
      if (this.shop.status !== 'DRAFT') return fail(409, 'WRONG_STATUS', `Only a shop still in DRAFT can be submitted; this one is ${this.shop.status as string}.`)
      const salon = this.shop.type === 'SALON'
      if (!this.shop.ownerPhotoFileId || !this.shop.shopPhotoFileId || !this.shop.shopVideoFileId) {
        const missing: Json = {}
        if (!this.shop.ownerPhotoFileId) missing.ownerPhotoFileId = "add the owner's photo"
        if (!this.shop.shopPhotoFileId) missing.shopPhotoFileId = 'add a photo of the shop'
        if (!this.shop.shopVideoFileId) missing.shopVideoFileId = salon ? 'add a short video of the salon' : 'add a short video of the shop'
        return fail(409, 'PHOTOS_REQUIRED', `Add the owner's photo, a photo of the shop and a short video of the ${salon ? 'salon' : 'shop'} first.`, missing)
      }
      // ShopService.requirePhotosDone: no photo sent back still there; a salon that said its kind has 2 inside photos
      if (salon) {
        const again = this.allPhotoIds().filter((id) => this.photoStateOf(id).state === 'SENT_BACK')
        if (again.length) return fail(409, 'PHOTOS_REQUIRED', 'Take the photos we sent back again first.', { photoIds: again })
        if (this.shop.category && this.insidePhotoIds.length < 1) {
          return fail(409, 'PHOTOS_REQUIRED', 'Add a photo of the inside of your salon first.', { insidePhotoFileIds: 'add 1 more' })
        }
      }
      if (!salon) {
        // KiranaFacts.registrationGaps: the UPI ID, the food answer, and (selling food) an FSSAI licence not refused
        const gaps: Json = {}
        const k = this.kirana
        if (!k.upiId) gaps.upiId = "add the shop's UPI ID"
        if (k.sellsFood === null) gaps.sellsFood = 'say whether the shop sells any food items'
        else if (k.sellsFood && k.fssai.status === 'NONE') gaps.fssai = "add the shop's FSSAI licence: it sells food"
        else if (k.sellsFood && k.fssai.status === 'REJECTED') gaps.fssai = "the FSSAI certificate wasn't accepted: add the right one"
        else if (k.sellsFood && k.fssai.status === 'VERIFIED' && k.fssai.validUntil && String(k.fssai.validUntil) < todayIst()) gaps.fssai = 'the FSSAI licence has expired: add the renewed one'
        if (Object.keys(gaps).length) {
          return fail(409, 'REGISTRATION_INCOMPLETE', gaps.upiId ? "Add the shop's UPI ID first." : gaps.sellsFood ? 'Say whether the shop sells any food items first.' : `Fix the shop's FSSAI licence first: ${gaps.fssai as string}.`, gaps)
        }
      }
      if (this.shop.type === 'SALON') {
        const missing: Json = {}
        if (!this.services.some((s) => s.active)) missing.services = 'add the services the salon offers'
        if (!this.hours.length) missing.hours = "set the salon's opening hours"
        if (Object.keys(missing).length) {
          return fail(409, 'REGISTRATION_INCOMPLETE', "Add the salon's services and its opening hours first.", missing)
        }
      }
      this.shop = { ...this.shop, status: 'PENDING_VISIT', statusReason: null, statusReasonCodes: [], version: (this.shop.version as number) + 1 }
      return ok(200, this.shop)
    }
    // ---------- invitations (ShopInvitesService): the same answer for any number; nobody joins until they accept ----------
    const INVITE_ANSWER = "Invitation sent. They'll see it in Apni Dukan when they sign in with this number."
    if (p === '/shops/me/helpers' && method === 'POST') {
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can do this.')
      const phone = normalizeMockPhone(body?.phone)
      if (!phone) return fail(400, 'INVALID_PHONE', 'Enter a valid 10-digit Indian mobile number')
      if (phone === this.user.phone) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { phone: 'is your own number' })
      if (this.beforeWalkInRight && body?.walkIns !== undefined) return fail(400, 'UNKNOWN_FIELD', "'walkIns' is not a field of this request", { field: 'walkIns' })
      if (body?.walkIns === true && this.shop?.type !== 'SALON') return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { walkIns: 'only a salon has walk-ins' })
      const same = this.shopInvites.find((v) => v.phone === phone)
      if (same) {
        if (same.role !== 'HELPER') return fail(409, 'INVITE_PENDING', 'This number already has an invitation to your shop waiting. Cancel it first.')
        // The same phone asked again: that invitation, with the walk-in choice changed when one is sent
        if (typeof body?.walkIns === 'boolean') same.walkIns = body.walkIns
        return ok(202, { message: INVITE_ANSWER, invite: this.inviteView(same) })
      }
      if (this.members.some((m) => m.phone === phone)) return fail(409, 'ALREADY_A_MEMBER', 'This number already works in your shop.')
      const helpers = this.members.filter((m) => m.role === 'HELPER').length + this.shopInvites.filter((v) => v.role === 'HELPER').length
      if (helpers >= 10) return fail(409, 'TOO_MANY_HELPERS', 'A shop can have up to 10 helpers, counting invitations still waiting. Remove or cancel one first.')
      const invite = { id: `i${++this.n}`, phone, role: 'HELPER', staffId: null, walkIns: body?.walkIns === true, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString() }
      this.shopInvites.push(invite)
      return ok(202, { message: INVITE_ANSWER, invite: this.inviteView(invite) })
    }
    // ShopMembersService: everyone in the shop (owner first); removing a helper signs them out of it
    if (p === '/shops/me/members' && method === 'GET') {
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can do this.')
      return ok(200, this.members.map((m) => ({ userId: m.userId, name: m.name, phone: m.phone, role: m.role, joinedAt: m.joinedAt ?? '2026-11-01T00:00:00Z' })))
    }
    const helperOut = p.match(/^\/shops\/me\/helpers\/([^/]+)$/)
    if (helperOut && method === 'DELETE') {
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can do this.')
      this.members = this.members.filter((m) => !(m.userId === helperOut[1] && m.role === 'HELPER'))
      return ok(200, this.members)
    }
    if (p === '/shops/me/invites' && method === 'GET') {
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can do this.')
      return ok(200, this.shopInvites.map((v) => this.inviteView(v)))
    }
    const shopInvite = p.match(/^\/shops\/me\/invites\/([^/]+)$/)
    if (shopInvite && method === 'DELETE') {
      const v = this.shopInvites.find((x) => x.id === shopInvite[1])
      if (!v) return fail(404, 'INVITE_NOT_FOUND', 'No such invitation.')
      this.shopInvites = this.shopInvites.filter((x) => x !== v)
      const s = this.staff.find((x) => x.id === v.staffId)
      if (s) Object.assign(s, { invitedPhone: null, version: (s.version as number) + 1 })
      return ok(204)
    }
    if (p === '/me/invites' && method === 'GET') {
      return ok(200, this.incomingInvites.filter((v) => v.status === 'PENDING' && Date.parse(v.view.expiresAt as string) > Date.now()).map((v) => this.inviteView(v.view)))
    }
    const inviteAnswer = p.match(/^\/me\/invites\/([^/]+)\/(accept|decline)$/)
    if (inviteAnswer && method === 'POST') {
      const v = this.incomingInvites.find((x) => x.view.id === inviteAnswer[1])
      if (!v) return fail(404, 'INVITE_NOT_FOUND', 'No such invitation.')
      const gone = (status: string) => fail(409, 'INVITE_GONE', "This invitation isn't open any more.", { status })
      if (v.status !== 'PENDING') return gone(v.status)
      if (Date.parse(v.view.expiresAt as string) <= Date.now()) return gone('EXPIRED')
      if (inviteAnswer[2] === 'decline') {
        v.status = 'DECLINED'
        return ok(204)
      }
      if (this.shop) return fail(409, 'ALREADY_IN_A_SHOP', 'You work in another shop. Leave it first, then accept.')
      v.status = 'ACCEPTED'
      const role = v.view.role as Role
      this.shop = { ...v.shop, myRole: role }
      this.role = role
      this.myStaffId = role === 'BARBER' ? v.staffId : null
      // Given at the moment they accept, as the invitation says
      this.walkIns = v.view.walkIns === true
      this.members = [
        { userId: 'u1', name: this.user.name, phone: this.user.phone, role, staffId: this.myStaffId, walkInAccess: this.walkIns },
        { userId: 'u0', name: v.shop.ownerName, phone: '9000000001', role: 'OWNER', staffId: null, walkInAccess: true },
      ]
      if (role === 'BARBER') this.staff[1].loginPhone = this.user.phone
      return ok(200, this.shop)
    }
    const helper = p.match(/^\/shops\/me\/helpers\/([^/]+)$/)
    if (helper && method === 'DELETE') {
      this.members = this.members.filter((m) => m.userId !== helper[1])
      return ok(200, [])
    }
    // ---------- closing and handing over (ShopOwnershipService) ----------
    const SAME_ANSWER = "If that number has an Apni Dukan account, they'll see your request."
    const shopOwnerOnly = () => fail(403, 'OWNER_ONLY', 'Only the shop owner can do this.')
    const noShop = () => fail(404, 'NO_SHOP', "You haven't registered or joined a shop yet.")
    const shopChanged = () => fail(409, 'SHOP_CHANGED', 'Someone else saved changes to this shop. Reload and try again.')
    if (p === '/shops/me/close' && method === 'POST') {
      if (typeof body?.version !== 'number') return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { version: 'must not be null' })
      if (typeof body.reason === 'string' && body.reason.length > 200) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { reason: 'size must be between 0 and 200' })
      // No membership: a retry of a close that worked (a lost reply) answers the closed shop again
      if (!this.shop) return this.closedShop ? ok(200, this.closedShop) : noShop()
      if (this.role !== 'OWNER') return shopOwnerOnly()
      if (body.version !== this.shop.version) return shopChanged()
      if (this.editLocked()) return fail(403, 'EDIT_LOCKED', "Your shop is verified: confirm it's you with the code we send to your phone first.")
      const reason = typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim() : null
      if (reason !== null && reason.length < 2) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { reason: 'must be 2 to 200 characters' })
      const closed = { ...this.shop, status: 'CLOSED', statusReason: reason, version: (this.shop.version as number) + 1 }
      // Every upcoming online booking cancelled, each customer told (one statement for all)
      for (const a of this.appointments) {
        if (a.kind === 'BOOKING' && a.status === 'CONFIRMED' && Date.parse(a.startsAt as string) > Date.now()) {
          Object.assign(a, { status: 'CANCELLED_BY_SALON', cancelReason: 'The salon has closed.' })
        }
      }
      this.ownHandover = null
      this.closedShop = closed
      // Everyone's membership ends, the owner's too (who keeps their sessions)
      this.shop = null
      this.members = []
      this.myStaffId = null
      return ok(200, closed)
    }
    if (p === '/shops/me/handover') {
      if (!this.shop) return noShop()
      if (this.role !== 'OWNER') return shopOwnerOnly()
      if (method === 'GET') {
        if (this.ownHandover && Date.parse(this.ownHandover.expiresAt as string) <= Date.now()) this.ownHandover = null
        return this.ownHandover ? ok(200, this.ownHandover) : fail(404, 'NO_HANDOVER', 'No hand-over request is waiting.')
      }
      if (method === 'DELETE') {
        this.ownHandover = null
        return ok(204)
      }
      // POST: the phone is read first, then the day's count (a refused try counts too), then version, own number, one waiting
      const phone = normalizeMockPhone(body?.phone)
      if (!phone) return fail(400, 'INVALID_PHONE', 'Enter a 10-digit Indian mobile number')
      // ShopOwnershipService.requestHandover: the code before the day's count
      if (this.editLocked()) return fail(403, 'EDIT_LOCKED', "Your shop is verified: confirm it's you with the code we send to your phone first.")
      if (++this.handoverAsks > 5) {
        return ok(429, { code: 'TOO_MANY_REQUESTS', message: 'Too many hand-over requests today. Try again tomorrow.', details: {} }, { 'Retry-After': '3600' })
      }
      if (body.version !== this.shop.version) return shopChanged()
      if (phone === this.user.phone) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { phone: 'is your own number' })
      if (this.handoverNotAllowed.has(phone)) return fail(409, 'HANDOVER_NOT_ALLOWED', "A shop can't be handed over to this number. Ask Clozest support if you need help.")
      if (this.ownHandover) return fail(409, 'HANDOVER_PENDING', 'You already asked someone to take over this shop. Cancel that request first.')
      const now = Date.now()
      this.ownHandover = { id: `h${++this.n}`, phone, createdAt: new Date(now).toISOString(), expiresAt: new Date(now + 7 * 86400_000).toISOString() }
      // The same answer whether or not the number has an account
      return ok(202, { message: SAME_ANSWER, handover: this.ownHandover })
    }
    if (p === '/me/handover' && method === 'GET') {
      return ok(200, this.incoming.filter((h) => h.status === 'PENDING' && Date.parse(h.view.expiresAt as string) > Date.now()).map((h) => h.view))
    }
    const answer = p.match(/^\/me\/handover\/([^/]+)\/(accept|decline)$/)
    if (answer && method === 'POST') {
      const h = this.incoming.find((x) => x.view.id === answer[1])
      if (!h) return fail(404, 'HANDOVER_NOT_FOUND', 'No such hand-over request.')
      const gone = (status: string) => fail(409, 'HANDOVER_GONE', "This hand-over request isn't open any more.", { status })
      if (answer[2] === 'accept' && (!this.user.emailVerified || !this.user.name)) {
        return fail(403, 'PROFILE_INCOMPLETE', 'Add your email and name first.', { missing: [!this.user.emailVerified && 'email', !this.user.name && 'name'].filter(Boolean) })
      }
      if (h.status !== 'PENDING') return gone(h.status)
      if (Date.parse(h.view.expiresAt as string) <= Date.now()) return gone('EXPIRED')
      if (answer[2] === 'decline') {
        h.status = 'DECLINED'
        return ok(204)
      }
      if (this.handoverNotAllowed.has(this.user.phone)) return fail(409, 'HANDOVER_NOT_ALLOWED', "A shop can't be handed over to this number. Ask Clozest support if you need help.")
      if (this.shop && this.shop.id !== h.shop.id) return fail(409, 'ALREADY_IN_A_SHOP', 'You work in another shop. Leave it first, then accept.')
      h.status = 'ACCEPTED'
      // A helper or barber of this shop is promoted (a barber's own sign-in on his profile goes); anyone else joins as owner
      this.shop = { ...h.shop, myRole: 'OWNER' }
      this.role = 'OWNER'
      this.myStaffId = null
      this.walkIns = true
      this.inbox.unshift({ id: `n${++this.n}`, type: 'SHOP_HANDOVER_DONE', title: 'The shop is yours', body: `You now own ${h.shop.name as string} on Apni Dukan. Check its details and photos.`, url: '/shops/me', sentAt: new Date().toISOString(), read: false })
      return ok(200, this.shop)
    }

    if (p === '/shops/me/leave') {
      if (this.role === 'OWNER') return fail(409, 'OWNER_CANT_LEAVE', "The owner can't leave the shop.")
      this.shop = null
      return ok(204)
    }

    // ---------- files ----------
    // Files act for the token's shop only while the database agrees (a token from before a hand-over, closing or
    // removal: 403 SHOP_REQUIRED)
    if (p.startsWith('/files') && (!this.shop || MockApi.tokenShopOf(auth) !== this.shop.id || this.staleFileTokenOnce)) {
      this.staleFileTokenOnce = false
      return fail(403, 'SHOP_REQUIRED', 'Register or join a shop first.')
    }
    // ---------- the salon video (VideoUploadService): a one-time link, the PUT to R2, then complete ----------
    if (p === '/files/video-uploads' && method === 'POST') {
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can add the salon video.')
      const type = String(body?.contentType ?? '').split(';')[0].trim().toLowerCase()
      if (!['video/mp4', 'video/quicktime', 'video/webm'].includes(type)) return fail(400, 'UNSUPPORTED_FILE_TYPE', 'The video must be MP4, MOV or WebM')
      if (body.sizeBytes > 100 * 1024 * 1024) return fail(413, 'FILE_TOO_LARGE', 'A video can be at most 100 MB')
      // durationSeconds may be null (the phone couldn't read it): then only the size counts
      if (body.durationSeconds !== null && (body.durationSeconds < 14 || body.durationSeconds > 46)) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { durationSeconds: 'must be 15 to 45 seconds' })
      if (this.videoUploads.size >= 5) return fail(429, 'TOO_MANY_UPLOADS', 'This shop started 5 video uploads today. Try again tomorrow.')
      const id = `vu${++this.n}`
      this.videoUploads.set(id, { sizeBytes: body.sizeBytes, contentType: type, fileId: null, createdAt: Date.now() })
      const ext = type === 'video/quicktime' ? 'mov' : type.split('/')[1]
      return ok(201, {
        uploadId: id,
        uploadUrl: `${API}/__r2/apni-dukan/shops/shop1/videos/${id}.${ext}?X-Amz-Signature=fake`,
        contentType: type,
        sizeBytes: body.sizeBytes,
        expiresAt: minutesFromNow(15),
        expiresInSeconds: 900,
      })
    }
    const completing = p.match(/^\/files\/video-uploads\/([^/]+)\/complete$/)
    if (completing && method === 'POST') {
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can add the salon video.')
      const id = completing[1]
      const upload = this.videoUploads.get(id)
      if (!upload) return fail(404, 'UPLOAD_NOT_FOUND', 'No such upload')
      if (upload.fileId) return ok(200, this.files.find((x) => x.id === upload.fileId))
      const stored = this.r2.get(id)
      if (!stored) return fail(409, 'UPLOAD_NOT_FINISHED', "The video hasn't arrived yet. Send it again.")
      const ftyp = stored.head.subarray(4, 8).toString('latin1') === 'ftyp'
      const ebml = stored.head.length >= 4 && stored.head.readUInt32BE(0) === 0x1a45dfa3
      if (stored.size !== upload.sizeBytes) {
        this.r2.delete(id)
        return fail(400, 'UPLOAD_SIZE_MISMATCH', "The video that arrived isn't the one described. Send it again.")
      }
      if (upload.contentType === 'video/webm' ? !ebml : !ftyp) {
        this.r2.delete(id)
        return fail(400, 'UNSUPPORTED_FILE_TYPE', "That file isn't a video.")
      }
      const f = { id: `fv${++this.n}`, purpose: 'SHOP_VIDEO', contentType: upload.contentType, sizeBytes: upload.sizeBytes, originalName: null, createdAt: new Date().toISOString(), duplicate: false }
      this.files.push(f)
      upload.fileId = f.id
      return ok(201, f)
    }
    if (p === '/files' && method === 'POST') {
      if (!contentType?.startsWith('multipart/form-data')) return fail(400, 'VALIDATION_FAILED', 'Send a file.')
      // The salon's registration document is the owner's (FileService.requireOwnerFor)
      if (url.searchParams.get('purpose') === 'WORK_PHOTO' && this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the shop owner can add these photos.')
      if (url.searchParams.get('purpose') === 'REG_DOC' && this.role !== 'OWNER') {
        return fail(403, 'OWNER_ONLY', 'Only the shop owner can add or open the registration document.')
      }
      const f = { id: `f${++this.n}`, purpose: url.searchParams.get('purpose'), contentType: 'image/jpeg', sizeBytes: 1000, originalName: 'x.jpg', createdAt: new Date().toISOString(), duplicate: false }
      this.files.push(f)
      return ok(201, f)
    }
    if (/^\/files\/[^/]+\/link$/.test(p)) {
      // A video plays from its own (fake R2) link; photos show the same little image
      const video = p.split('/')[2].startsWith('fv')
      return ok(200, { url: video ? `${API}/video.mp4` : (this.page.pictures.get(p.split('/')[2]) ?? `${API}/blob.png`), expiresAt: minutesFromNow(5) })
    }

    // ---------- the salon: every call needs a salon ----------
    if (p.startsWith('/salon')) {
      if (!this.shop) return fail(404, 'NO_SHOP', 'You have no shop yet.')
      if (this.shop.type !== 'SALON') return fail(409, 'NOT_A_SALON', 'This is only for salons.')
    }
    const owner = this.role === 'OWNER'
    const ownerOrHelper = owner || this.role === 'HELPER'
    const ownerOnly = () => fail(403, 'OWNER_ONLY', 'Only the salon owner can change this.')
    const notAllowed = () => fail(403, 'NOT_ALLOWED', "You can't do this.")

    if (p === '/salon/services' && method === 'GET') return ok(200, this.services)
    const price = this.priceGroups.call(method, p, body as Json | undefined, this.role)
    if (price) return price.error ? fail(price.status, ...price.error) : ok(price.status, price.body)
    const page = this.page.call(method, p, body as Json | undefined, this.role)
    if (page) return page.error ? ok(page.status, { code: page.error[0], message: page.error[1], details: page.error[2] ?? {} }, page.headers) : ok(page.status, page.body)
    if (p === '/salon/service-catalog' && method === 'GET') return ok(200, CATALOG)
    if (p === '/salon/services/batch' && method === 'POST') {
      if (!owner) return ownerOnly()
      // SalonSetupService.addServices: each checked (TextCleaner), a name twice in the list (400), the limit, then a
      // name an active service has (409, on save); new ones go after the salon's, in the order sent
      const list = (body.services as Json[]).map((s) => ({ ...s, name: (s.name as string).trim().replace(/\s+/g, ' ') }))
      const key = (n: string) => n.toLowerCase()
      const seen = new Set<string>()
      for (const [i, s] of list.entries()) {
        if (((s.name as string).match(/[\p{L}\p{N}]/gu) ?? []).length < 2) {
          return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { [`services[${i}].name`]: 'must have at least 2 letters or digits' })
        }
        if (seen.has(key(s.name as string))) {
          return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { [`services[${i}].name`]: 'is in the list twice' })
        }
        seen.add(key(s.name as string))
      }
      if (this.services.filter((s) => s.active).length + list.length > 100) {
        return fail(409, 'TOO_MANY_SERVICES', 'A salon can have up to 100 active services. Switch off ones you no longer offer.')
      }
      for (const [index, item] of list.entries()) {
        const had = this.services.find((x) => key(x.name as string) === key(item.name as string))
        const asked = this.underHalf(item, had?.pricePaise as number | undefined, { name: item.name, index })
        if (asked) return fail(409, 'PRICE_UNDER_HALF', 'This price is under half of the earlier one.', asked)
      }
      if (list.some((s) => this.services.some((x) => x.active && key(x.name as string) === key(s.name as string)))) {
        return fail(409, 'SERVICE_NAME_TAKEN', 'There is already an active service with this name.')
      }
      const next = Math.max(-1, ...this.services.map((s) => s.sortOrder as number)) + 1
      const added = list.map((s, i) => ({ id: `v${++this.n}`, active: true, sortOrder: next + i, version: 0, priceIsFrom: false, returnAfterDays: 14, ...s }))
      this.services.push(...added)
      this.priceGroups.changed()
      return ok(201, added)
    }
    if (p === '/salon/hours' && method === 'GET') return ok(200, { version: hoursVersion(this.hours), days: this.hours })
    if (p === '/salon/hours' && method === 'PUT') {
      if (!owner) return ownerOnly()
      if ((body.version ?? null) !== hoursVersion(this.hours)) return fail(409, 'HOURS_CHANGED', "Someone else saved the salon's hours. Reload and try again.")
      const days = body.days as Json[]
      if (!days.length) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { days: 'open at least one day' })
      const byDay = new Map(days.map((d) => [d.weekday as number, d]))
      // Barbers' hours must fit inside (SalonSetupService.setSalonHours)
      const fits = (h: Json) => {
        const d = byDay.get(h.weekday as number)
        return Boolean(d && (d.open as string) <= (h.start as string) && (h.end as string) <= (d.close as string))
      }
      // Working barbers only: a switched-off one is cut to fit when he is switched on
      const outside = this.staff.filter((s) => s.active && (s.hours as Json[]).some((h) => !fits(h)))
      if (outside.length && !body.trimStaffHours) {
        return fail(409, 'STAFF_HOURS_OUTSIDE', 'Some barbers work outside these hours. Change their hours first, or let the app cut them to fit.', {
          staff: outside.map((s) => ({ staffId: s.id, name: s.name })),
        })
      }
      // Cutting must not strand an upcoming booking (SalonSetupService.requireBookingsStillFit): all or nothing
      const strandedBy = (s: Json) =>
        this.appointments.filter((a) => {
          if (a.staffId !== s.id || a.kind === 'BLOCK' || a.status !== 'CONFIRMED' || Date.parse(a.startsAt as string) <= Date.now()) return false
          const local = new Date(Date.parse(a.startsAt as string) + IST)
          const weekday = ((local.getUTCDay() + 6) % 7) + 1
          const from = local.toISOString().slice(11, 16)
          const to = new Date(Date.parse(a.endsAt as string) + IST).toISOString().slice(11, 16)
          const d = byDay.get(weekday)
          return !d || from < (d.open as string) || (to > (d.close as string) && !(to === '00:00' && d.close === '24:00'))
        })
      const stranded = outside.flatMap(strandedBy)
      if (stranded.length) {
        return fail(409, 'BOOKINGS_IN_THE_WAY', "Some of his upcoming bookings wouldn't fit any more. Reassign or cancel them first.", {
          appointments: stranded.map((a) => ({ id: a.id, kind: a.kind, staffId: a.staffId, startsAt: a.startsAt, endsAt: a.endsAt })),
        })
      }
      for (const s of outside) {
        s.hours = (s.hours as Json[]).flatMap((h) => {
          const d = byDay.get(h.weekday as number)
          if (!d) return []
          const start = (h.start as string) > (d.open as string) ? h.start : d.open
          const end = (h.end as string) < (d.close as string) ? h.end : d.close
          return (end as string) > (start as string) ? [{ weekday: h.weekday, start, end }] : []
        })
        s.version = (s.version as number) + 1
      }
      this.hours = [...days].sort((a, b) => (a.weekday as number) - (b.weekday as number))
      return ok(200, { version: hoursVersion(this.hours), days: this.hours })
    }
    // ---- Offers (SalonOfferService) ----
    if (p === '/salon/offers/current' && method === 'GET') {
      // Anyone in the salon: running and to come, without the owner's numbers
      // SalonOfferStore.current: soonest first, then the bigger discount
      const v = (o: Json) => o.offer as Json
      const current = this.offers.filter((o) => offerState(o) !== 'ENDED').sort((a, b) =>
        (v(a).startsOn as string).localeCompare(v(b).startsOn as string) || (v(b).percentOff as number) - (v(a).percentOff as number))
      return ok(200, current.map((o) => ({ offer: o.offer, state: offerState(o) })))
    }
    if (p === '/salon/offers' && method === 'GET') {
      if (!ownerOrHelper) return notAllowed()
      return ok(200, this.offers.map((o) => ({ ...o, state: offerState(o) })))
    }
    if ((p === '/salon/offers' || p === '/salon/offers/preview') && method === 'POST') {
      if (!owner) return ownerOnly()
      const checked = this.checkOffer(body)
      if ('err' in checked) return fail(...checked.err)
      const { percentShown, lowerServices } = checked
      const customers = lowerServices ? this.offerCustomers : 0
      const message = this.offersOld ? null : this.offerMessage(lowerServices)
      if (p === '/salon/offers/preview') return ok(200, { services: checked.priced, customers, percentShown, lowerServices, ...(message && { message: message.preview }) })
      const offer = {
        offer: { id: `of${++this.n}`, percentOff: body.percentOff, allServices: checked.all, serviceIds: checked.all ? [] : [...body.serviceIds].sort(), startsOn: body.startsOn, endsOn: body.endsOn, from: body.from ?? null, until: body.until ?? null,
          percentShown, lower: lowerServices > 0, prices: (checked.priced as { offerPrice: Json; pricePaise: number; offerPricePaise: number }[]).filter((s) => s.offerPricePaise < s.pricePaise).map((s) => s.offerPrice) },
        createdAt: new Date().toISOString(),
        endedAt: null,
        notified: customers,
        ...(message && { message: message.offer }),
        bookings: 0,
      }
      this.offers.unshift(offer)
      return ok(201, { ...offer, state: offerState(offer) })
    }
    const offerEnd = p.match(/^\/salon\/offers\/([^/]+)\/end$/)
    if (offerEnd && method === 'POST') {
      if (!owner) return ownerOnly()
      const o = this.offers.find((x) => (x.offer as Json).id === offerEnd[1])
      if (!o) return fail(404, 'OFFER_NOT_FOUND', 'No such offer.')
      if (offerState(o) === 'ENDED') return fail(409, 'OFFER_OVER', 'This offer has already ended.')
      o.endedAt = new Date().toISOString()
      o.offer = { ...(o.offer as Json), prices: [] }
      return ok(200, { ...o, state: offerState(o) })
    }
    // SalonDashboard: the owner only (always on: no switch)
    if (p === '/salon/dashboard/status' && method === 'GET') {
      if (this.dashboardMissing) return fail(404, 'NOT_FOUND', 'Not found')
      return ok(200, { enabled: owner, plan: owner ? this.dashboardState().plan : null })
    }
    // SalonCards (part C): the owner only
    if (p === '/salon/cards' || p.startsWith('/salon/cards/')) {
      if (this.cards.missing) return fail(404, 'NOT_FOUND', 'Not found')
      if (!owner) return fail(403, 'OWNER_ONLY', 'Only the salon owner can change this.')
      const plan = this.subscription ? this.plansView().plan : 'START'
      const answer = this.cards.handle(method, p, body, plan !== 'START', String(this.shop!.status), this.files.filter((f) => f.purpose === 'CARD_PHOTO').map((f) => String(f.id)), plan === 'PRO')
      return answer.status === 200 ? ok(200, answer.json) : ok(answer.status, answer.json)
    }
    // SalonWhatsApp.messageLines / setMessageLines: owner and helpers read; the owner sets, on Grow or Pro
    if (p === '/salon/message-lines') {
      const plan = this.subscription ? this.plansView().plan : 'START'
      const grow = plan === 'GROW' || plan === 'PRO'
      if (method === 'GET') {
        if (!ownerOrHelper) return notAllowed()
        return ok(200, { ...this.messageLines, plan: grow })
      }
      if (method === 'PUT') {
        const unknownLineField = Object.keys(body ?? {}).find((k) => !['comeBack', 'birthday'].includes(k))
        if (unknownLineField) return fail(400, 'UNKNOWN_FIELD', `'${unknownLineField}' is not a field of this request`, { field: unknownLineField })
        if (!owner) return notAllowed()
        // Taking lines off works on any plan (backend, Neha's N1); setting one is Grow and Pro
        const onlyRemoving = ['comeBack', 'birthday'].every((k) => body?.[k] == null || !String(body[k]).trim())
        if (!grow && !onlyRemoving) return fail(409, 'PLAN_FEATURE', 'Your own line is part of Clozest Grow and Pro.')
        const bad: Json = {}
        const next = { ...this.messageLines }
        for (const k of ['comeBack', 'birthday'] as const) {
          const v = body[k]
          if (v === undefined || v === null) continue
          const typed = String(v)
          if (/₹\s*\d|\d\s*%|\bfree\b/i.test(typed)) return fail(400, 'LINE_PRICE', 'A price or a discount.', { field: k })
          if (!typed.trim()) {
            next[k] = null
            continue
          }
          const clean = typed.trim().replace(/\s+/g, ' ')
          if (/[\r\n\u2028\u2029\u0085]/.test(typed)) bad[k] = 'must be one line'
          else if (clean.length > 100) bad[k] = 'size must be between 1 and 100'
          else if (/https?:|www\.|\.(com|in|net|org)\b|\S@\S/i.test(clean)) bad[k] = "can't have a link or a web or email address"
          else if (/\p{Nd}(?:[ ().+-]{0,2}\p{Nd}){5,}/u.test(clean)) bad[k] = "can't have a phone number or 6 or more digits"
          else next[k] = clean
        }
        if (Object.keys(bad).length) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', bad)
        this.messageLines = next
        return ok(200, { ...next, plan: grow })
      }
    }
    // The yearly income: its own call, the owner only (403 NOT_ALLOWED), Pro only (the trial too: 409 PLAN_FEATURE)
    if (p === '/salon/dashboard/income-year' && method === 'GET') {
      if (!owner) return notAllowed()
      if (this.dashboardState().plan !== 'PRO') return fail(409, 'PLAN_FEATURE', 'The yearly income is part of Clozest Pro.')
      const asked = url.searchParams.get('year')
      if (asked !== null && !/^\d{4}$/.test(asked)) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { year: 'a year' })
      const view = incomeYearView(this.dashboardState(), asked === null ? null : Number(asked))
      return ok(view.status, view.body)
    }
    // Part B: who is new this month or last (30 a page, latest first), and the days whose free times can be shared
    if (p === '/salon/dashboard/new-customers' && method === 'GET') {
      if (!owner) return notAllowed()
      const thisMonth = calendar().thisMonth
      const month = url.searchParams.get('month') ?? thisMonth
      const before = new Date(`${thisMonth}-15T00:00:00Z`)
      before.setUTCMonth(before.getUTCMonth() - 1)
      if (month !== thisMonth && month !== before.toISOString().slice(0, 7)) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { month: 'this month or the one before' })
      const all = this.newCustomers.filter((c) => (c.at as string).startsWith(month))
      const after = url.searchParams.get('afterStart')
      const from = after ? all.findIndex((c) => c.id === url.searchParams.get('afterId')) + 1 : 0
      return ok(200, { month, thisMonth, more: all.length > from + 30, customers: all.slice(from, from + 30) })
    }
    if (p === '/salon/dashboard/free-days' && method === 'GET') {
      if (!owner) return notAllowed()
      return ok(200, this.freeDays ?? freeDaysSample('shop-1'))
    }
    if (p === '/salon/registration' && !this.registrationMissing) {
      if (!owner) return notAllowed()
      if (this.shop?.status !== 'APPROVED') return fail(409, 'SALON_NOT_LIVE', 'You can answer this once your salon is live.')
      if (method === 'PUT') {
        const sent = req.postDataJSON() as { kind: string; number?: string }
        const needs = ['GST', 'UDYAM', 'COMPANY'].includes(sent.kind)
        const number = needs ? (sent.number ?? '').replace(/[\s]/g, '').toUpperCase() : null
        if (needs && !number) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { number: 'is needed' })
        if (needs && number!.length < 8) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { number: 'is not a valid number; check for a typo' })
        this.registrationAnswer = { kind: sent.kind, number }
      }
      return ok(200, this.registrationView())
    }
    if (p === '/salon/dashboard' && method === 'GET') {
      if (!owner) return notAllowed()
      if (this.dashboardDown) return fail(500, 'INTERNAL_ERROR', 'Something went wrong on our side.')
      const view = dashboardView(this.dashboardState(), url.searchParams.get('week'), url.searchParams.get('month'))
      // With dueCustomerIds set, the Due card is built from the same people as the DUE list (as the backend shares
      // one rule): its count, and the first 4 with their Customers ids, latest visit first as the list
      const body = view.body as Json
      if (view.status === 200 && !this.registrationMissing) body.registrationWaiting = this.registrationAnswer.kind === null
      if (view.status === 200 && this.dueCustomerIds.length > 0 && body.due) {
        const dueOn = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
        const people = this.customers.filter((c) => this.dueCustomerIds.includes(c.id as string))
          .sort((a, b) => (b.lastVisitAt as string).localeCompare(a.lastVisitAt as string))
        body.due = {
          count: people.length,
          auto: 0,
          items: people.slice(0, 4).map((c) => ({ id: c.id, name: c.name, service: (c.usual as string[])[0] ?? null, dueOn })),
        }
      }
      return ok(view.status, body)
    }
    // SalonCustomers: owner and helpers; 30 a page by (lastVisitAt, id) desc; counts with the search, on every page
    if (p === '/salon/customers' && method === 'GET') {
      if (!ownerOrHelper) return notAllowed()
      if (this.customersDown) return fail(500, 'INTERNAL_ERROR', 'Something went wrong on our side.')
      if (this.customersBusy > 0) {
        this.customersBusy--
        return ok(503, { code: 'SERVICE_BUSY', message: "We're having a short problem. Try again in a few seconds.", details: {} }, { 'Retry-After': '2' })
      }
      const afterAt = url.searchParams.get('afterAt')
      const afterId = url.searchParams.get('afterId')
      if ((afterAt === null) !== (afterId === null)) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { afterId: 'send afterAt and afterId together' })
      const q = (url.searchParams.get('q') ?? '').trim()
      if (q.length > 60) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { q: 'at most 60 characters' })
      const filter = url.searchParams.get('filter') ?? 'ALL'
      if (!['ALL', 'REGULAR', 'NEW', 'AWAY', 'DUE'].includes(filter)) return fail(400, 'BAD_REQUEST', 'Bad request')
      const sorted = [...this.customers].sort((a, b) => (b.lastVisitAt as string).localeCompare(a.lastVisitAt as string) || (b.id as string).localeCompare(a.id as string))
      const found = q ? sorted.filter((c) => typeof c.name === 'string' && c.name.toLowerCase().includes(q.toLowerCase())) : sorted
      const isDue = (c: Json) => this.dueCustomerIds.includes(c.id as string)
      // counts.due only on the DUE list (the backend leaves it out of every other answer)
      const counts = {
        all: found.length, regular: found.filter((c) => c.regular).length, newCustomer: found.filter((c) => c.newCustomer).length, away: found.filter((c) => c.away).length,
        ...(filter === 'DUE' ? { due: found.filter(isDue).length } : {}),
      }
      const chip = found.filter((c) => filter === 'ALL' || (filter === 'REGULAR' && c.regular) || (filter === 'NEW' && c.newCustomer) || (filter === 'AWAY' && c.away) || (filter === 'DUE' && isDue(c)))
      const rest = afterAt ? chip.filter((c) => (c.lastVisitAt as string) < afterAt || (c.lastVisitAt === afterAt && (c.id as string) < afterId!)) : chip
      // As the backend with app.customers.show-phones off: an online customer's number is never sent
      const items = rest.slice(0, 30).map(hidePhone)
      const last = items.at(-1)
      return ok(200, {
        counts,
        unnamedWalkInVisits: this.unnamedWalkInVisits,
        items,
        next: rest.length > 30 && last ? { afterAt: last.lastVisitAt, afterId: last.id } : null,
      })
    }
    const customerVisits = p.match(/^\/salon\/customers\/([^/]+)\/visits$/)
    if (customerVisits && method === 'GET') {
      if (!ownerOrHelper) return notAllowed()
      if (this.customersDown) return fail(500, 'INTERNAL_ERROR', 'Something went wrong on our side.')
      const customer = this.customers.find((c) => c.id === customerVisits[1])
      const all = this.customerVisits[customerVisits[1]] ?? []
      if (!customer || all.length === 0) return fail(404, 'CUSTOMER_NOT_FOUND', 'No visits to show for this customer.')
      const afterAt = url.searchParams.get('afterAt')
      const afterId = url.searchParams.get('afterId')
      const rest = afterAt ? all.filter((v) => (v.at as string) < afterAt || (v.at === afterAt && (v.id as string) < afterId!)) : all
      const items = rest.slice(0, 30)
      const last = items.at(-1)
      return ok(200, { customer: afterAt ? null : hidePhone(customer), items, next: rest.length > 30 && last ? { afterAt: last.at, afterId: last.id } : null })
    }
    if (p === '/salon/ratings' && method === 'GET') {
      if (!ownerOrHelper) return notAllowed()
      const afterAt = url.searchParams.get('afterAt')
      const start = afterAt ? this.ratings.findIndex((r) => r.bookingId === url.searchParams.get('afterId')) + 1 : 0
      const items = this.ratings.slice(start, start + 30)
      const last = items.at(-1)
      return ok(200, {
        summary: afterAt ? null : this.ratingSummary,
        items,
        next: items.length === 30 && last ? { afterAt: last.ratedAt, afterId: last.bookingId } : null,
      })
    }
    if (p === '/salon/services' && method === 'POST') {
      if (!owner) return ownerOnly()
      if (this.services.some((s) => s.active && s.name === body.name)) return fail(409, 'SERVICE_NAME_TAKEN', 'You already have a service with this name.')
      const had = this.services.find((s) => s.name === body.name)
      const asked = this.underHalf(body, had?.pricePaise as number | undefined, { name: body.name })
      if (asked) return fail(409, 'PRICE_UNDER_HALF', 'This price is under half of the earlier one.', asked)
      const { priceChecked: _c, ...fields } = body
      const s = { id: `v${++this.n}`, active: true, sortOrder: 0, version: 0, priceIsFrom: false, returnAfterDays: 14, ...fields }
      this.services.push(s)
      this.priceGroups.changed()
      return ok(201, s)
    }
    const svc = p.match(/^\/salon\/services\/([^/]+)$/)
    if (svc) {
      if (!owner) return ownerOnly()
      const s = this.services.find((x) => x.id === svc[1])!
      if (body.version !== s.version) return fail(409, 'SERVICE_CHANGED', 'This service was changed meanwhile. Reload.')
      const asked = body.pricePaise === undefined ? null : this.underHalf(body, s.pricePaise as number)
      if (asked) return fail(409, 'PRICE_UNDER_HALF', 'This price is under half of the earlier one.', asked)
      const { version: _v, priceChecked: _c, ...change } = body
      Object.assign(s, change, { version: (s.version as number) + 1 })
      this.priceGroups.changed()
      return ok(200, { ...s, photosTakenOff: change.name === undefined ? 0 : this.page.nowForChildren(s.id as string) })
    }
    // Barbers' sign-in phones are for the owner only (SalonSetupService)
    // StaffResponse.askSamePerson: ticked as "Woman", somebody with a coming booking asked for this one by name, or a sign-in or a
    // waiting invitation is there (addition 3; not the owner's own sign-in alone)
    const askSame = (s: Json) => this.page.women.ids.includes(s.id as string) || this.askedByName(s.id).length > 0 || Boolean(s.invitedPhone) || (Boolean(s.loginPhone) && s.loginPhone !== this.user.phone)
    const staffView = (s: Json) => (this.beforeSamePerson ? s : { ...s, woman: this.page.women.ids.includes(s.id as string), askSamePerson: askSame(s) })
    if (p === '/salon/staff' && method === 'GET') return ok(200, this.staff.map((s) => ({ ...staffView(s), ...(!owner && { loginPhone: null, invitedPhone: null }) })))
    if (p === '/salon/staff/me' && method === 'POST') {
      // SalonSetupService.addOwnerAsBarber: linked to his own sign-in, every active service, the salon's hours
      if (!owner) return ownerOnly()
      if (this.staff.some((x) => x.loginPhone === this.user.phone)) return fail(409, 'ALREADY_A_BARBER', 'You are already one of the barbers.')
      if (this.noRoomForStaff()) return fail(409, 'TOO_MANY_STAFF', 'A salon can have up to 50 active barbers. Switch off ones who have left.')
      const s = {
        id: `st${++this.n}`, name: this.user.name ?? 'Owner', active: true,
        serviceIds: this.services.filter((v) => v.active).map((v) => v.id),
        hours: this.hours.map((d) => ({ weekday: d.weekday, start: d.open, end: d.close })),
        loginPhone: this.user.phone, invitedPhone: null, photoFileId: null, version: 0,
      }
      this.staff.push(s)
      this.joinClosures(s)
      return ok(201, s)
    }
    if (p === '/salon/staff' && method === 'POST') {
      if (!owner) return ownerOnly()
      if (this.noRoomForStaff()) return fail(409, 'TOO_MANY_STAFF', 'A salon can have up to 50 active barbers. Switch off ones who have left.')
      const s = { id: `st${++this.n}`, name: body.name, active: true, serviceIds: [], hours: [], loginPhone: null, photoFileId: null, version: 0 }
      this.staff.push(s)
      this.joinClosures(s)
      return ok(201, s)
    }
    // "Best at" (SalonSetupService.setBestAt): the owner only; his version, else 409 STAFF_CHANGED; up to 3, each an active
    // service he does, else 400; the list replaces the one before, and the version moves on only when something changed
    const best = p.match(/^\/salon\/staff\/([^/]+)\/best-at$/)
    if (best && method === 'PUT') {
      if (this.role !== 'OWNER') return ownerOnly()
      const s = this.staff.find((x) => x.id === best[1])
      if (!s) return fail(404, 'STAFF_NOT_FOUND', 'No such barber.')
      const ids = body?.serviceIds
      if (typeof body?.version !== 'number' || !Array.isArray(ids) || ids.length > 3) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { serviceIds: 'at most 3' })
      if (body.version !== s.version) return fail(409, 'STAFF_CHANGED', 'Someone changed this barber meanwhile.')
      const wanted = [...new Set(ids as string[])]
      const bad = wanted.find((id) => !(s.serviceIds as string[]).includes(id) || !this.services.some((v) => v.id === id && v.active))
      if (bad) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { serviceIds: `has a service this barber doesn't do, or one switched off: ${bad}` })
      const before = (s.bestAt as string[] | undefined) ?? []
      if (before.length !== wanted.length || before.some((x) => !wanted.includes(x))) Object.assign(s, { bestAt: wanted, version: (s.version as number) + 1 })
      return ok(200, s)
    }
    const st = p.match(/^\/salon\/staff\/([^/]+)(\/login|\/photo|\/services|\/hours)?$/)
    if (st && !p.includes('/blocks')) {
      if (!owner) return ownerOnly()
      const s = this.staff.find((x) => x.id === st[1])
      if (!s) return fail(404, 'STAFF_NOT_FOUND', 'No such barber.')
      if (!st[2] && method === 'DELETE') {
        // SalonSetupService.removeStaff: not while he has upcoming bookings; then out of the list for good
        // AppointmentStore.upcomingForStaff: a booking or walk-in still to come or still running
        if (this.appointments.some((a) => a.staffId === s.id && (a.status === 'CONFIRMED' || a.status === 'IN_SERVICE') && Date.parse(a.endsAt as string) > Date.now())) {
          return fail(409, 'STAFF_HAS_BOOKINGS', 'This person still has upcoming bookings or walk-ins. Give them to someone else or cancel them first.')
        }
        this.staff = this.staff.filter((x) => x !== s)
        this.shopInvites = this.shopInvites.filter((v) => v.staffId !== s.id)
        return ok(204, null)
      }
      const bump = () => Object.assign(s, { version: (s.version as number) + 1 })
      if (st[2] === '/login') {
        // A sign-in is an invitation now (SalonSetupService.linkLogin): loginPhone stays null until he accepts
        if (method === 'DELETE') {
          // SalonSetupService.unlink: the owner's own profile keeps his sign-in
          if (s.loginPhone === this.user.phone) return fail(409, 'OWNER_PROFILE', 'This is your own barber profile. Switch it off or remove it instead.')
          s.loginPhone = null
          s.invitedPhone = null
          this.shopInvites = this.shopInvites.filter((v) => v.staffId !== s.id)
          return ok(200, bump())
        }
        const phone = normalizeMockPhone(body?.phone)
        if (!phone) return fail(400, 'INVALID_PHONE', 'Enter a valid 10-digit Indian mobile number')
        if (phone === this.user.phone) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { phone: 'is your own number' })
        if (this.members.some((m) => m.phone === phone)) return fail(409, 'ALREADY_A_MEMBER', 'This number already works in your shop.')
        if (this.shopInvites.some((v) => v.phone === phone && v.staffId !== s.id)) {
          return fail(409, 'INVITE_PENDING', 'This number already has an invitation to your shop waiting. Cancel it first.')
        }
        if (this.beforeWalkInRight && body?.walkIns !== undefined) return fail(400, 'UNKNOWN_FIELD', "'walkIns' is not a field of this request", { field: 'walkIns' })
        const waiting = this.shopInvites.find((v) => v.staffId === s.id && v.phone === phone)
        if (waiting) {
          if (typeof body?.walkIns === 'boolean') waiting.walkIns = body.walkIns
          return ok(200, bump())
        }
        this.shopInvites = this.shopInvites.filter((v) => v.staffId !== s.id)
        this.shopInvites.push({ id: `i${++this.n}`, phone, role: 'BARBER', staffId: s.id, walkIns: body?.walkIns === true, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString() })
        s.invitedPhone = phone
        return ok(200, bump())
      }
      if (st[2] === '/photo') {
        s.photoFileId = body.fileId
        return ok(200, bump())
      }
      if (body.version !== s.version) return fail(409, 'STAFF_CHANGED', 'This barber was changed meanwhile. Reload.')
      // A barber's hours must lie inside the salon's (SalonSetupService.requireInsideSalonHours)
      if (st[2] === '/hours' && this.hours.length) {
        for (const h of body.hours as Json[]) {
          const d = this.hours.find((x) => x.weekday === h.weekday)
          if (!d || (h.start as string) < (d.open as string) || (h.end as string) > (d.close as string)) {
            return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { hours: d ? "is outside the salon's hours" : 'the salon is closed that day' })
          }
        }
      }
      // New hours or services must not strand his upcoming bookings (SalonSetupService.requireBookingsStillFit)
      if (st[2] === '/services' || st[2] === '/hours') {
        const stranded = this.appointments.filter((a) => {
          if (a.staffId !== s.id || a.kind === 'BLOCK' || a.status !== 'CONFIRMED' || new Date(a.startsAt as string).getTime() <= Date.now()) return false
          if (st[2] === '/services') return (a.services as Json[]).some((v) => !(body.serviceIds as string[]).includes(v.serviceId as string))
          const local = new Date(new Date(a.startsAt as string).getTime() + IST)
          const weekday = ((local.getUTCDay() + 6) % 7) + 1
          const from = local.toISOString().slice(11, 16)
          const to = new Date(new Date(a.endsAt as string).getTime() + IST).toISOString().slice(11, 16)
          return !(body.hours as Json[]).some((h) => h.weekday === weekday && (h.start as string) <= from && (to <= (h.end as string) || to === '00:00'))
        })
        if (stranded.length) {
          return fail(409, 'BOOKINGS_IN_THE_WAY', "Some of his upcoming bookings wouldn't fit any more. Reassign or cancel them first.", {
            appointments: stranded.map((a) => ({ id: a.id, kind: a.kind, staffId: a.staffId, startsAt: a.startsAt, endsAt: a.endsAt })),
          })
        }
      }
      let womanTickEnded = false
      if (st[2] === '/services') {
        s.serviceIds = body.serviceIds
        // A service taken from him leaves his "Best at" in the same change
        if (Array.isArray(s.bestAt)) s.bestAt = (s.bestAt as string[]).filter((x) => (body.serviceIds as string[]).includes(x))
      }
      else if (st[2] === '/hours') s.hours = body.hours
      else {
        // AppointmentStore.upcomingForStaff, as for Remove; only for somebody working here now
        if (body.active === false && s.active && this.appointments.some((a) => a.staffId === s.id && (a.status === 'CONFIRMED' || a.status === 'IN_SERVICE') && Date.parse(a.endsAt as string) > Date.now())) {
          return fail(409, 'STAFF_HAS_BOOKINGS', 'This person still has upcoming bookings or walk-ins. Give them to someone else or cancel them first.')
        }
        if (body.active === true && !s.active && this.noRoomForStaff()) return fail(409, 'TOO_MANY_STAFF', 'A salon can have up to 50 active barbers. Switch off ones who have left.')
        // Another name (not only spaces, small and capital letters): somebody else, unless he says it is the same person (samePerson)
        if (this.beforeSamePerson && body.samePerson !== undefined) return fail(400, 'UNKNOWN_FIELD', "'samePerson' is not a field of this request", { field: 'samePerson' })
        const another = body.name !== undefined && letters(body.name) !== letters(s.name) && body.samePerson !== true
        // The question is due and wasn't answered: nothing is saved
        if (!this.beforeSamePerson && another && body.samePerson === undefined && askSame(s)) {
          return fail(409, 'SAME_PERSON_NEEDED', 'Is this still the same person, or somebody else now? Update the app to answer and change this name.')
        }
        const theirs = another ? this.askedByName(s.id) : []
        womanTickEnded = another && this.page.renamed(s.id as string)
        // Said, or (an older app) ticked or asked for by name: the profile is another person's now, and the sign-in or the
        // waiting invitation of the one before ends (addition 2). The owner's own: only the link to the profile
        if (another && (body.samePerson === false || womanTickEnded || theirs.length > 0)) {
          const phone = s.loginPhone
          if (phone && phone !== this.user.phone) this.members = this.members.filter((m) => m.phone !== phone)
          Object.assign(s, { loginPhone: null, invitedPhone: null })
          this.shopInvites = this.shopInvites.filter((v) => v.staffId !== s.id)
        }
        if (another && body.samePerson === false) Object.assign(s, { photoFileId: null, bestAt: [] })
        // SalonSetupService.updateStaff: a leave request of the one before is closed
        if (another && body.samePerson === false) this.growPro.roster.closeOf(s.id as string)
        // Whom they asked for is gone; a booking that asked for somebody else, given to this one, still asks for that one
        for (const a of theirs) if (body.samePerson !== true && a.requestedStaffId === s.id) Object.assign(a, { requestedStaffId: null, askedIsGone: true })
        if (body.name !== undefined) s.name = body.name
        // Switched off, a barber's sign-in, membership and waiting invitation go (not the owner's own:
        // SalonSetupService.unlink)
        if (body.active === false && s.active && s.loginPhone !== this.user.phone) {
          const phone = s.loginPhone
          if (phone) this.members = this.members.filter((m) => m.phone !== phone)
          s.loginPhone = null
          s.invitedPhone = null
          this.shopInvites = this.shopInvites.filter((v) => v.staffId !== s.id)
        }
        const switchedOn = body.active === true && !s.active
        if (body.active === true && !s.active && this.hours.length) {
          // Switched back on: his hours are cut to the salon's (SalonSetupService.fitToSalonHours)
          s.hours = (s.hours as Json[]).flatMap((h) => {
            const d = this.hours.find((x) => x.weekday === h.weekday)
            if (!d) return []
            const start = (h.start as string) > (d.open as string) ? h.start : d.open
            const end = (h.end as string) < (d.close as string) ? h.end : d.close
            return (end as string) > (start as string) ? [{ weekday: h.weekday, start, end }] : []
          })
        }
        if (body.active !== undefined) s.active = body.active
        if (switchedOn) this.joinClosures(s)
      }
      return ok(200, { ...staffView(bump()), womanTickEnded })
    }
    if (p === '/salon/settings' && method === 'GET') return ok(200, this.settings)
    if (p === '/salon/settings') {
      if (!owner) return ownerOnly()
      if (body.version !== this.settings.version) return fail(409, 'SETTINGS_CHANGED', 'The settings were changed meanwhile. Reload.')
      this.settings = { ...this.settings, ...body, version: ((this.settings.version as number | null) ?? -1) + 1, updatedAt: new Date().toISOString() }
      return ok(200, this.settings)
    }

    if (p === '/salon/day') {
      // Only today's board goes down (Today's glance at tomorrow, after 6 pm, is another query)
      if (this.dayDown > 0 && (url.searchParams.get('date') ?? todayIst()) === todayIst()) {
        this.dayDown--
        // With Retry-After when a test sets it, as GlobalExceptionHandler sends it (5)
        return ok(503, { code: 'SERVICE_BUSY', message: "We're having a short problem. Try again in a few seconds.", details: {} },
          this.busyRetryAfter ? { 'Retry-After': String(this.busyRetryAfter) } : {})
      }
      const date = url.searchParams.get('date') ?? todayIst()
      const from = new Date(istInstant(date, '00:00')).getTime()
      const to = from + 86400_000
      const onDay = (a: Json) => a.status !== 'REMOVED' && Date.parse(a.startsAt as string) < to && Date.parse(a.endsAt as string) > from
      // Active barbers, plus switched-off ones who had something that day (as the backend does); each column by
      // start, then id (AppointmentStore.forDay)
      const byStart = (x: Json, y: Json) => micros(x.startsAt as string) - micros(y.startsAt as string) || ((x.id as string) < (y.id as string) ? -1 : 1)
      const barbers = this.staff
        .filter((s) => s.active || this.appointments.some((a) => a.staffId === s.id && onDay(a)))
        .filter((s) => this.seesAll() || s.id === this.myStaffId)
        .map((s) => ({
          staffId: s.id,
          name: s.name,
          // SalonSetups: customers see "Woman" under this name now
          ...(!this.beforeWomanChosen && { woman: this.page.isWoman(s.id) }),
          hours: [{ start: '10:00', end: '20:00' }],
          appointments: this.appointments.filter((a) => a.staffId === s.id && onDay(a)).sort(byStart).map((a) => this.view(a)),
        }))
      const setupVersion = this.setupVersion()
      const board = new Map<string, string>()
      barbers.forEach((c) => (c.appointments as Json[]).forEach((a) => board.set(a.id as string, JSON.stringify(a))))
      const seq = `q${++this.seqN}-${date}`
      // The cursor carries its date, the setup, who asked and what that answer showed (the real one: transaction
      // numbers and the time; the outcome is the same: what changed on this board since)
      const cantFind = this.lostCards(date)
      const cursor = { date, setupVersion, who: this.who(), board, lost: JSON.stringify(cantFind) }
      this.daySeqs.set(seq, cursor)
      const since = url.searchParams.get('since')
      if (since !== null) {
        const before = this.daySeqs.get(since)
        // SalonDayService.deltaPossible: a cursor not ours (or older than an hour: forgotten), another date, the setup
        // changed, or someone else asking: the whole day, full: true. No ETag of ours on these answers.
        if (before && before.date === date && before.setupVersion === setupVersion && before.who === cursor.who && !this.wholeDayNext) {
          const changed = barbers
            .flatMap((c) => c.appointments as Json[])
            .filter((a) => before.board.get(a.id as string) !== JSON.stringify(a))
          const removed = [...before.board.keys()].filter((id) => !board.has(id))
          this.deltas.push({ since, changed: changed.map((a) => a.id as string), removed })
          return ok(200, { date, barbers: null, myStaffId: this.myStaffId, ...this.walkInRight(), full: false, seq, setupVersion, changed, removed, cantFind: changed.length + removed.length === 0 && before.lost === cursor.lost ? null : cantFind })
        }
        this.wholeDayNext = false
        this.deltas.push({ since, full: true })
        return ok(200, { date, barbers, myStaffId: this.myStaffId, ...this.walkInRight(), full: true, seq, setupVersion, changed: null, removed: null, cantFind })
      }
      const view = { date, barbers, myStaffId: this.myStaffId, ...this.walkInRight(), full: true, seq, setupVersion, changed: null, removed: null, cantFind }
      // The tag is about the board, not the seq (the same board answers 304 while nothing changed)
      return ok(200, view, {}, this.salonTag(`day ${url.searchParams.get('date') ?? ''}`, { date, barbers, myStaffId: this.myStaffId, ...this.walkInRight(), cantFind }))
    }
    if (p === '/salon/upcoming' && url.searchParams.has('since')) {
      // SalonDayService.upcomingChanges: the whole list (all its pages) as this caller sees it, compared with what the
      // list looked like when that seq was given out
      const until = Date.parse(istInstant(addDays(todayIst(), 32), '00:00'))
      const now = new Map<string, string>()
      this.appointments
        .filter((a) => a.kind !== 'BLOCK' && a.status === 'CONFIRMED')
        .filter((a) => Date.parse(a.endsAt as string) > Date.now() && Date.parse(a.startsAt as string) < until)
        .filter((a) => this.seesAll() || a.staffId === this.myStaffId)
        .sort((x, y) => micros(x.startsAt as string) - micros(y.startsAt as string) || ((x.id as string) < (y.id as string) ? -1 : 1))
        .forEach((a) => now.set(a.id as string, JSON.stringify(this.view(a))))
      const setupVersion = this.setupVersion()
      const seq = `u${++this.seqN}-${todayIst()}`
      const cursor = { date: todayIst(), setupVersion, who: this.who(), board: now }
      this.daySeqs.set(seq, cursor)
      const before = this.daySeqs.get(url.searchParams.get('since')!)
      // Not ours ("start"), another India day, the setup changed, someone else: full (load the pages again)
      if (!before || before.date !== cursor.date || before.setupVersion !== setupVersion || before.who !== cursor.who || this.wholeUpcomingNext) {
        this.wholeUpcomingNext = false
        this.upcomingDeltas.push({ since: url.searchParams.get('since')!, full: true })
        return ok(200, { full: true, seq, setupVersion, changed: null, removed: null })
      }
      const changed = [...now.entries()].filter(([id, json]) => before.board.get(id) !== json).map(([, json]) => JSON.parse(json))
      const removed = [...before.board.keys()].filter((id) => !now.has(id))
      this.upcomingDeltas.push({ since: url.searchParams.get('since')!, changed: changed.map((a: Json) => a.id as string), removed })
      return ok(200, { full: false, seq, setupVersion, changed, removed })
    }
    if (p === '/salon/upcoming' && this.failUpcomingPages > 0) {
      this.failUpcomingPages--
      return fail(500, 'INTERNAL_ERROR', 'Something went wrong on our side.')
    }
    if (p === '/salon/upcoming' || p === '/salon/history') {
      // The page asked for (AppointmentCursor.of): Spring reads both values first (one it can't read is 400
      // BAD_REQUEST, as GlobalExceptionHandler.handleTypeMismatch; an empty one counts as not sent), then one
      // without the other is 400 VALIDATION_FAILED naming afterId
      const afterStart = url.searchParams.get('afterStart') || null
      const afterId = url.searchParams.get('afterId') || null
      const unreadable = (value: string, name: string) => fail(400, 'BAD_REQUEST', `'${value}' is not a valid value for '${name}'`)
      if (afterStart !== null && (!INSTANT.test(afterStart) || Number.isNaN(Date.parse(afterStart)))) return unreadable(afterStart, 'afterStart')
      if (afterId !== null && !APPOINTMENT_ID.test(afterId)) return unreadable(afterId, 'afterId')
      if ((afterStart === null) !== (afterId === null)) {
        return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { afterId: 'send afterStart and afterId together' })
      }
      const history = p === '/salon/history'
      if (history && !ownerOrHelper) return notAllowed()
      if (afterId !== null && this.failPages > 0) {
        this.failPages -= 1
        return fail(500, 'INTERNAL_ERROR', 'Something went wrong on our side.')
      }
      const cmpId = (x: Json, y: Json) => ((x.id as string) < (y.id as string) ? -1 : (x.id as string) > (y.id as string) ? 1 : 0)
      const at = (a: Json) => micros(a.startsAt as string)
      const after = afterStart === null ? null : micros(afterStart)
      if (!history) {
        // CONFIRMED and not over yet (running late included), starting before the end of the 31st day from today;
        // startsAt then id ascending; 100 a page
        const until = Date.parse(istInstant(addDays(todayIst(), 32), '00:00'))
        const page = this.appointments
          .filter((a) => a.kind !== 'BLOCK' && a.status === 'CONFIRMED')
          .filter((a) => Date.parse(a.endsAt as string) > Date.now() && Date.parse(a.startsAt as string) < until)
          .filter((a) => this.seesAll() || a.staffId === this.myStaffId)
          .sort((x, y) => at(x) - at(y) || cmpId(x, y))
          .filter((a) => after === null || at(a) > after || (at(a) === after && (a.id as string) > afterId!))
          .slice(0, PAGE)
          .map((a) => this.view(a))
        return ok(200, page, {}, this.salonTag(`upcoming ${afterStart ?? ''}/${afterId ?? ''}`, page))
      }
      // History: bookings and walk-ins on the India dates from..to, startsAt descending then id ascending, 100 a
      // page with `next`; the counts and the completed amount over the whole range on every page
      const from = url.searchParams.get('from')!
      const to = url.searchParams.get('to')!
      const start = Date.parse(istInstant(from, '00:00'))
      const end = Date.parse(istInstant(addDays(to, 1), '00:00'))
      const inRange = this.appointments.filter(
        (a) => a.kind !== 'BLOCK' && Date.parse(a.startsAt as string) >= start && Date.parse(a.startsAt as string) < end,
      )
      const counts: Record<string, number> = {}
      // (a booking that came late was cancelled by nobody: AppointmentStore.NOT_CAME_LATE)
      inRange.filter((a) => a.cancelReasonCode !== 'CAME_LATE').forEach((a) => (counts[a.status as string] = (counts[a.status as string] ?? 0) + 1))
      const completedPaise = inRange
        .filter((a) => a.status === 'COMPLETED')
        .reduce((t, a) => t + (a.services as Json[]).reduce((u, sv) => u + (sv.pricePaise as number), 0), 0)
      const rest = inRange
        .sort((x, y) => at(y) - at(x) || cmpId(x, y))
        .filter((a) => after === null || at(a) < after || (at(a) === after && (a.id as string) > afterId!))
      const shown = rest.slice(0, PAGE)
      const last = shown[shown.length - 1]
      const next = rest.length > PAGE ? { afterStart: last.startsAt, afterId: last.id } : null
      // The totals on the first page only (null on later pages)
      const first = afterId === null
      return ok(200, { from, to, counts: first ? counts : null, completedPaise: first ? completedPaise : null, appointments: shown.map((a) => this.view(a)), truncated: next !== null, next })
    }

    const lost = p.match(/^\/salon\/appointments\/([^/]+)\/cant-find\/(seen|answer)$/)
    if (lost) {
      if (lost[2] === 'answer' && !['COMING_OUT', 'WILL_CALL'].includes(body?.answer)) return fail(400, 'MALFORMED_JSON', "The request body can't be read.")
      if (lost[2] === 'answer' && body.answer === 'WILL_CALL' && this.role === 'BARBER') return notAllowed()
      const a = this.appointments.find((x) => x.id === lost[1])
      if (!a || a.kind === 'BLOCK') return fail(404, 'NOT_FOUND', 'No such appointment.')
      if (this.role === 'BARBER' && a.staffId !== this.myStaffId) {
        return a.reassignedFrom === this.myStaffId ? fail(409, 'WRONG_STATUS', 'It was given to someone else. Reload.', { reason: 'REASSIGNED' }) : fail(404, 'NOT_FOUND', 'No such appointment.')
      }
      const m = this.lostFor(a)
      const open = a.status === 'CONFIRMED' && Date.now() < this.keptUntil(a)
      if (lost[2] === 'seen') {
        this.sawLost.push(lost[1])
        if (m && open && m.seenAt === null) m.seenAt = Date.now()
        return ok(204)
      }
      if (m?.answer) {
        if (m.answer !== body.answer || m.by?.id !== this.user.id) return fail(409, 'ALREADY_ANSWERED', 'Somebody else has answered.', { answer: m.answer, ...(m.by?.name ? { answeredBy: m.by.name } : {}) })
        return ok(200, this.lostCard(a))
      }
      if (a.status !== 'CONFIRMED') return fail(409, 'WRONG_STATUS', `It is ${a.status} now. Reload.`, { reason: 'CHANGED', status: a.status })
      if (!open) return fail(409, 'WRONG_STATUS', 'The time was kept until then.', { reason: 'HELD_OVER', heldUntil: new Date(this.keptUntil(a)).toISOString() })
      if (!m) return fail(409, 'WRONG_STATUS', 'Nothing was sent for this time.', { reason: 'NOT_ASKED' })
      Object.assign(m, { answer: body.answer, by: { id: this.user.id, name: this.user.name }, seenAt: m.seenAt ?? Date.now() })
      return ok(200, this.lostCard(a))
    }

    const act = p.match(/^\/salon\/appointments\/([^/]+)\/(start|finish|no-show|undo-no-show|reassign|cancel)$/)
    if (act) {
      const a = this.appointments.find((x) => x.id === act[1])
      if (!a || a.kind === 'BLOCK') return fail(404, 'NOT_FOUND', 'No such appointment.')
      const changed = () => fail(409, 'WRONG_STATUS', `It is ${a.status} now. Reload.`, { reason: 'CHANGED', status: a.status })
      const start = new Date(a.startsAt as string).getTime()
      const length = new Date(a.endsAt as string).getTime() - start
      const inChairWalkIn = a.kind === 'WALK_IN' && a.status === 'IN_SERVICE'
      // SalonAccess.actsFor: a barber acts on his own column only; a walk-in he added and still in the chair he may
      // fix or finish (lockedForOwnOrAdded) while he still has walk-in access; one taken from him answers REASSIGNED
      const actsFor = ownerOrHelper || a.staffId === this.myStaffId
      const fixing = act[2] === 'reassign' || act[2] === 'cancel' || act[2] === 'finish'
      // (kept for later, booked by phone included, he may take off or give away too: addedInChairBy)
      const creatorFix = fixing && a.kind === 'WALK_IN' && (inChairWalkIn || a.status === 'CONFIRMED') && a.createdBy === this.user.id && this.walkIns
      if (!actsFor && !creatorFix) {
        if (a.reassignedFrom === this.myStaffId) return fail(409, 'WRONG_STATUS', 'It was given to another barber. Reload.', { reason: 'REASSIGNED' })
        return fail(404, 'NOT_FOUND', 'No such appointment.')
      }
      if (act[2] === 'start') {
        if (a.status !== 'CONFIRMED') return changed()
        if (Date.now() < start - 15 * 60_000) return fail(409, 'WRONG_STATUS', 'Too early: Start is allowed from 15 minutes before.', { reason: 'TOO_EARLY', startFrom: new Date(start - 15 * 60_000).toISOString() })
        if (Date.now() >= start + 10 * 60_000) return fail(409, 'WRONG_STATUS', 'It was held until the start plus 10 minutes and is a no-show now. Add the customer as a walk-in.', { reason: 'HELD_OVER', heldUntil: new Date(start + 10 * 60_000).toISOString() })
        if (a.kind === 'BOOKING') {
          if (body?.withoutCode) {
            if (!ownerOrHelper) return fail(403, 'NOT_ALLOWED', "Only the owner or a helper can start without the customer's code.")
          } else {
            // StartCodes: 5 wrong tries lock the code (429 START_CODE_LOCKED, even for the right one)
            const wrong = (a.wrongTries as number | undefined) ?? 0
            if (wrong >= 5) return fail(429, 'START_CODE_LOCKED', 'Too many wrong codes. Start it without the code if the customer is here.')
            if (body?.code !== a.code) {
              a.wrongTries = wrong + 1
              if (wrong + 1 >= 5) return fail(429, 'START_CODE_LOCKED', 'Too many wrong codes. Start it without the code if the customer is here.')
              return fail(400, 'WRONG_START_CODE', "That code doesn't match.", { triesLeft: 5 - wrong - 1 })
            }
          }
        }
        // Started early: the barber is busy from now for its length (refused if his chair is still taken)
        const minute = Date.now() - (Date.now() % 60_000)
        if (minute < start) {
          const from = minute
          const clash = this.holdsBetween(a.staffId, from, start, a).length > 0
          if (clash) return fail(409, 'BARBER_BUSY', 'The barber is busy (another customer or a break) until the booking’s time. Start this then, or finish the one before first.', { reason: 'STILL_BUSY', startAt: a.startsAt })
          Object.assign(a, { startsAt: new Date(from).toISOString(), endsAt: new Date(from + length).toISOString() })
        } else if (minute > start && this.holdsBetween(a.staffId, start, minute + length, a).length === 0) {
          // Started late: the full length from now when he is free for it
          a.endsAt = new Date(minute + length).toISOString()
        }
        Object.assign(a, { status: 'IN_SERVICE', startedAt: new Date().toISOString(), startedWithCode: a.kind === 'BOOKING' ? !body?.withoutCode : null })
        return ok(200, this.view(a))
      }
      if (act[2] === 'finish') {
        if (a.status !== 'IN_SERVICE') return changed()
        // Never past its planned end (the automatic end completes it there)
        const end = Math.min(Math.max(Date.now(), start + 60_000), Date.parse(a.endsAt as string))
        Object.assign(a, { status: 'COMPLETED', endsAt: new Date(end).toISOString() })
        return ok(200, this.view(a))
      }
      if (act[2] === 'no-show') {
        if (a.status !== 'CONFIRMED') return changed()
        if (Date.now() < start + 10 * 60_000) return fail(409, 'WRONG_STATUS', 'The customer may still come: No-show is allowed later.', { reason: 'TOO_EARLY', noShowFrom: new Date(start + 10 * 60_000).toISOString() })
        a.status = 'NO_SHOW'
        return ok(200, this.view(a))
      }
      if (!ownerOrHelper && !creatorFix) return notAllowed()
      if (act[2] === 'undo-no-show') {
        if (a.status !== 'NO_SHOW') return changed()
        if (Date.now() > start + 24 * 3600_000) return fail(409, 'WRONG_STATUS', 'Too late to undo here (more than 24 hours). Apni Dukan support can still remove the customer\'s strike.', { reason: 'TOO_LATE' })
        // The backend closes it as cancelled by the salon (the strike goes); it never waits again
        Object.assign(a, { status: 'CANCELLED_BY_SALON', cancelReason: 'No-show undone', cancelReasonCode: 'NO_SHOW_UNDONE' })
        return ok(200, this.view(a))
      }
      if (act[2] === 'reassign') {
        if (a.status !== 'CONFIRMED' && !inChairWalkIn) return changed()
        const target = this.staff.find((s) => s.id === body.staffId)
        if (!target || !target.active) return fail(404, 'STAFF_NOT_FOUND', 'No such barber.')
        const known = this.beforeWomanChosen ? ['staffId'] : ['staffId', 'customerSaidYes']
        const extra = Object.keys(body).find((k) => !known.includes(k))
        if (extra) return fail(400, 'UNKNOWN_FIELD', `'${extra}' is not a field of this request`, { field: extra })
        this.given.push(body)
        if (a.staffId === body.staffId) return ok(200, this.view(a))
        const needs = (a.services as { serviceId: string }[]).map((s) => s.serviceId)
        if (!needs.every((id) => (target.serviceIds as string[]).includes(id))) {
          return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { staffId: "this barber doesn't do all of its services" })
        }
        // SalonDayService.reassign: looked at as it is now, before whether he is free
        if (!this.beforeWomanChosen && a.choseWoman === true && !this.page.isWoman(target.id) && target.id !== a.requestedStaffId && body.customerSaidYes !== true) {
          return fail(409, 'ASK_CUSTOMER_FIRST', `This customer chose a woman. Ask them before you give the booking to ${target.name}. If your app doesn't ask you about it, update it first.`)
        }
        let from = start
        let to = Date.parse(a.endsAt as string)
        if (inChairWalkIn) {
          // The rest of the visit, with him, from now (at least 5 minutes); started_at stays
          from = Date.now() - (Date.now() % 60_000)
          to = from + Math.max(to - from, 5 * 60_000)
        }
        if (this.holdsBetween(target.id, from, to, a).length) return fail(409, 'BARBER_BUSY', `${target.name} is busy at that time.`)
        a.reassignedFrom = a.staffId
        a.staffId = body.staffId
        Object.assign(a, { startsAt: new Date(from).toISOString(), endsAt: new Date(to).toISOString() })
        return ok(200, this.view(a))
      }
      if (a.status !== 'CONFIRMED' && !inChairWalkIn) return changed()
      if (inChairWalkIn && Date.now() > Date.parse((a.startedAt as string | null) ?? (a.startsAt as string)) + 15 * 60_000) return fail(409, 'WRONG_STATUS', 'It has been in the chair for more than 15 minutes. Finish it instead.', { reason: 'IN_CHAIR_TOO_LONG' })
      Object.assign(a, { status: 'CANCELLED_BY_SALON', cancelReason: body.reason })
      return ok(200, this.view(a))
    }

    if (p === '/salon/walk-ins/prices' && method === 'GET') {
      // SalonDayService.walkInPrices: every active service, the offer applying now on the ones it covers
      if (!this.walkIns) return fail(403, 'WALK_INS_NOT_ALLOWED', 'The owner hasn’t allowed you to add walk-ins.')
      if (this.walkInPricesDown) return fail(500, 'INTERNAL_ERROR', 'Something went wrong on our side.')
      return ok(200, this.walkInPricesNow())
    }
    if (p === '/salon/walk-ins/times' && !this.growPro.pro.beforeSwitch) {
      // SalonDayService.phoneTimes: the days customers can book; everybody who does all of them, with that day's free quarter hours
      if (!this.walkIns) return fail(403, 'WALK_INS_NOT_ALLOWED', 'The owner hasn’t allowed you to add walk-ins.')
      const ids = url.searchParams.getAll('services')
      const able = this.staff.filter((s) => s.active && ids.every((i) => (s.serviceIds as string[]).includes(i)))
      if (!able.length) return fail(409, 'NO_BARBER_FOR_SERVICES', 'No barber here does all of these services together. Try booking them separately.')
      const now = this.nowMs ?? Date.now()
      const today = new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10)
      const lastDate = addDays(today, this.settings.maxDaysAhead as number)
      const date = url.searchParams.get('date') ?? today
      if (date < today || date > lastDate) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { date: "must be from today up to the salon's last bookable day" })
      this.phoneTimesReads.push(date)
      return ok(200, { date, lastDate, people: able.map((s) => ({ staffId: s.id, name: s.name, starts: this.phoneStarts(s, ids, date, now) })) })
    }
    if (p === '/salon/walk-ins/options') {
      if (!this.walkIns) return fail(403, 'WALK_INS_NOT_ALLOWED', 'The owner hasn’t allowed you to add walk-ins.')
      const ids = url.searchParams.getAll('services')
      const able = this.staff.filter((s) => s.active && ids.every((i) => (s.serviceIds as string[]).includes(i)))
      if (!able.length) return fail(409, 'NO_BARBER_FOR_SERVICES', 'No barber here does all of these services together. Try booking them separately.')
      return ok(
        200,
        able
          .map((s, i) => {
            // A late booking holds its person until it is started or marked missed, as Availability.walkIn reads the day
            const free = i === 0 && !this.appointments.some((a) => a.staffId === s.id && a.kind === 'BOOKING' && a.status === 'CONFIRMED' && Date.parse(a.startsAt as string) <= Date.now() && Date.parse(a.endsAt as string) > Date.now())
            return { staffId: s.id, name: s.name, freeNow: free, startAt: free ? null : istInstant(todayIst(), '16:30'), time: free ? null : '16:30', bookedMinutesToday: 0 }
          }),
      )
    }
    if (p === '/salon/summaries') {
      // SalonSummaries: anyone of the salon; a field left out stays as it is. `weekly` (api.md §5, Megha): the Monday
      // summary, the owner on Pro (null for anyone else); a PUT with it from anyone else: 403 OWNER_ONLY / 409 PLAN_FEATURE
      const weeklyHere = this.role === 'OWNER' && this.plansView().plan === 'PRO'
      if (method === 'PUT') {
        const extra = Object.keys((body ?? {}) as Json).find((k) => !['morning', 'evening', 'weekly'].includes(k))
        if (extra) return fail(400, 'UNKNOWN_FIELD', `'${extra}' is not a field of this request`, { field: extra })
        if (body.weekly !== undefined && this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the salon owner can do this.')
        if (body.weekly !== undefined && !weeklyHere) return fail(409, 'PLAN_FEATURE', 'This is part of Clozest Grow and Pro.')
        if (typeof body.morning === 'boolean') this.summaries.morning = body.morning
        if (typeof body.evening === 'boolean') this.summaries.evening = body.evening
        if (typeof body.weekly === 'boolean') this.summaries.weekly = body.weekly
      }
      return ok(200, { morning: this.summaries.morning, evening: this.summaries.evening, weekly: weeklyHere ? this.summaries.weekly : null })
    }
    if (p === '/salon/walk-ins') {
      if (!this.walkIns) return fail(403, 'WALK_INS_NOT_ALLOWED', 'The owner hasn’t allowed you to add walk-ins.')
      const key = req.headers()['idempotency-key']
      if (!key) return fail(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Send an Idempotency-Key.')
      const earlier = this.appointments.find((a) => a.key === key)
      if (earlier) return ok(201, this.view(earlier))
      // The backend refuses unknown JSON fields: only what POST /salon/walk-ins takes (api.md 1.1)
      const walkInTakes = ['serviceIds', 'staffId', 'name', 'expectedPricePaise', 'startAt', 'phone', 'whatsappOk', 'waWords', 'birthdayMonth', 'birthdayDay', ...(this.beforeCameLate ? [] : ['lateBookingId']), ...(this.growPro.pro.beforeSwitch ? [] : ['byPhone'])]
      const walkInUnknown = Object.keys(body ?? {}).find((k) => !walkInTakes.includes(k))
      if (walkInUnknown) return fail(400, 'UNKNOWN_FIELD', `'${walkInUnknown}' is not a field of this request`, { field: walkInUnknown })
      if (body.byPhone === true) {
        // SalonDayService.requirePhoned, before anything else
        const needs = !body.startAt ? { startAt: 'is needed for a booking by phone' } : !body.name?.trim() ? { name: 'is needed for a booking by phone' } : body.whatsappOk === true ? { whatsappOk: 'nobody on the phone saw the tick' } : null
        if (needs) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', needs)
      }
      if (body.name !== null && (body.name.trim().length < 2 || body.name.length > 60)) {
        return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { name: 'must be 2 to 60 letters' })
      }
      this.walkInRequests.push(body)
      // SalonDayService.addWalkIn: the total the screen showed must still be the price now (nothing added otherwise)
      // Priced for the number (a Pro loyalty reward: api.md §4.3, e2e/growPro/proMock.ts), as the screen showed
      const total = this.growPro.pro.pricedFor(this.walkInPricesNow(), body.phone, (this.plansView().plan as PlanName) ?? 'START').prices.filter((x) => (body.serviceIds as string[]).includes(x.serviceId as string))
        .reduce((t, x) => t + (x.pricePaise as number), 0)
      if (body.expectedPricePaise != null && body.expectedPricePaise !== total) {
        return fail(409, 'PRICE_CHANGED', 'The price changed just now. Check the new total with the customer, then add again.', { pricePaise: total })
      }
      // SalonDayService.addWalkIn: the number as the apps take it (walkInPhone), and the WhatsApp yes only with one
      if (body.phone != null && body.phone !== '' && !/^[6-9]\d{9}$/.test(String(body.phone).replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''))) {
        return fail(400, 'INVALID_PHONE', 'Enter a 10-digit Indian mobile number')
      }
      if (body.whatsappOk === true && !body.phone) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { whatsappOk: "needs the customer's phone number" })
      // Grow and Pro (api.md 1.1): the tick's words' version and the birthday, checked before anything is added
      const waPhone = walkInPhone(body.phone)
      const waBad = this.growPro.walkIns.checkWalkIn(body, waPhone)
      if (waBad) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { [waBad.field]: waBad.message })
      const waPlan = (this.plansView().plan as PlanName) ?? 'START'
      // A later time today (CONFIRMED, its time taken)
      if (body.startAt != null) {
        // SalonDayService.addWalkIn: a time that just passed is 409 (pick another), one that isn't today 400
        if (Date.parse(body.startAt) <= (this.nowMs ?? Date.now())) return fail(409, 'WALK_IN_TIME_PASSED', 'That time has just passed. Pick another time.')
        const st = this.staff.find((s) => s.id === body.staffId)
        if (body.byPhone === true) {
          // Up to the last day customers can book, on a quarter hour, inside this person's hours (a time that is only taken is 409 below)
          const day = new Date(Date.parse(body.startAt) + 5.5 * 3_600_000).toISOString().slice(0, 10)
          const today = new Date((this.nowMs ?? Date.now()) + 5.5 * 3_600_000).toISOString().slice(0, 10)
          const held = this.appointments
          this.appointments = []
          const could = st ? this.phoneStarts(st, body.serviceIds, day, this.nowMs ?? Date.now()) : []
          this.appointments = held
          if (day > addDays(today, this.settings.maxDaysAhead as number) || !could.includes(new Date(body.startAt).toISOString())) {
            return fail(400, 'OUTSIDE_WINDOW', "That time can't be booked.")
          }
        }
        const len = (body.serviceIds as string[]).reduce((m, id) => m + ((this.services.find((s) => s.id === id)?.durationMinutes as number) ?? 30), 0)
        if (body.byPhone === true && this.phoneTaken) {
          // Somebody books it online at this very moment
          this.phoneTaken = false
          this.addBooking({ staffId: body.staffId, serviceIds: body.serviceIds, startsAt: body.startAt })
        }
        if (this.holdsBetween(body.staffId, Date.parse(body.startAt), Date.parse(body.startAt) + len * 60_000).length) {
          return fail(409, 'BARBER_BUSY', `${st?.name ?? 'He'} isn't free at that time any more. Pick another time.`, { freeNow: false, freeAt: 'not today' })
        }
        const kept = this.addBooking({ kind: 'WALK_IN', staffId: body.staffId, serviceIds: body.serviceIds, startsAt: body.startAt, status: 'CONFIRMED', customerName: null, customerPhone: body.byPhone ? waPhone : null, bookingNo: null, guestName: body.name, key, createdBy: this.user.id, startedAt: null, byPhone: body.byPhone === true })
        this.growPro.walkIns.keepWalkIn(body, waPhone, this.nowMs ?? Date.now())
        kept.whatsAppReminderAt = this.growPro.walkIns.reminderAt(body.startAt, waPhone, waPlan, this.nowMs ?? Date.now())
        return ok(201, { ...this.view(kept), ...this.cameLate(body.lateBookingId) })
      }
      const a = this.addBooking({ kind: 'WALK_IN', staffId: body.staffId, serviceIds: body.serviceIds, startsAt: minutesFromNow(0), status: 'IN_SERVICE', customerName: null, customerPhone: null, bookingNo: null, guestName: body.name, key, createdBy: this.user.id, startedAt: minutesFromNow(0) })
      this.growPro.walkIns.keepWalkIn(body, waPhone, this.nowMs ?? Date.now())
      return ok(201, { ...this.view(a), ...this.cameLate(body.lateBookingId) })
    }

    const blocks = p.match(/^\/salon\/staff\/([^/]+)\/blocks(\/conflicts|\/[^/]+)?$/)
    if (blocks) {
      const staffId = blocks[1]
      if (this.role === 'BARBER' && staffId !== this.myStaffId) return fail(404, 'STAFF_NOT_FOUND', 'No such barber.')
      const inTheWay = (from: number, to: number) => this.holdsBetween(staffId, from, to)
      if (blocks[2] === '/conflicts') {
        return ok(200, inTheWay(Date.parse(url.searchParams.get('from')!), Date.parse(url.searchParams.get('to')!)).map((a) => this.view(a)))
      }
      if (method === 'POST') {
        if (body.type === 'LEAVE' && !owner) return fail(403, 'OWNER_ONLY', 'Only the salon owner can add leave.')
        const want = (Date.parse(body.endAt) - Date.parse(body.startAt)) / 60_000
        if (Date.parse(body.endAt) <= Date.now()) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { endAt: 'is in the past' })
        if (!ownerOrHelper && want > 240) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { endAt: 'is too far from the start (at most 4 hours)' })
        if (!ownerOrHelper) {
          // A barber's own breaks: today or tomorrow, at most 4 hours a day in all (India days, clipped)
          const dayAfterTomorrow = new Date(istInstant(addDays(todayIst(), 2), '00:00')).getTime()
          if (Date.parse(body.startAt) >= dayAfterTomorrow) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { startAt: 'must be today or tomorrow for your own break; ask the owner for time off further ahead' })
          const day = new Date(Date.parse(body.startAt) + IST).toISOString().slice(0, 10)
          const dayFrom = Date.parse(istInstant(day, '00:00'))
          const dayTo = dayFrom + 86400_000
          const used = this.appointments
            .filter((x) => x.kind === 'BLOCK' && x.blockType === 'BREAK' && x.status === 'BLOCKED' && x.staffId === staffId && x.createdBy === this.user.id)
            .reduce((t, x) => t + Math.max(0, Math.min(Date.parse(x.endsAt as string), dayTo) - Math.max(Date.parse(x.startsAt as string), dayFrom)) / 60_000, 0)
          if (used + want > 240) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { endAt: `is past your 4 hours of breaks for that day (${used} minutes used); ask the owner for longer` })
        }
        const hit = inTheWay(Date.parse(body.startAt), Date.parse(body.endAt))
        if (hit.length) return fail(409, 'BLOCK_CONFLICTS', 'Some appointments are in the way. Reassign or cancel them first.', { appointments: hit.map((a) => ({ id: a.id, kind: a.kind, staffId: a.staffId, startsAt: a.startsAt, endsAt: a.endsAt })) })
        const b = { id: `b${++this.n}`, kind: 'BLOCK', blockType: body.type, staffId, status: 'BLOCKED', startsAt: body.startAt, endsAt: body.endAt, services: [], startedAt: null, startedWithCode: null, bookingNo: null, customerName: null, guestName: null, cancelReason: null, closureId: null, createdBy: this.user.id }
        this.appointments.push(b)
        return ok(201, this.view(b))
      }
      const b = this.appointments.find((a) => a.id === blocks[2]!.slice(1))
      if (!b) return fail(404, 'NOT_FOUND', 'No such appointment.')
      if (b.blockType === 'LEAVE' && !owner) return fail(403, 'OWNER_ONLY', 'Only the salon owner can remove leave.')
      if (!ownerOrHelper && b.createdBy !== this.user.id) return fail(403, 'NOT_ALLOWED', 'The owner or a helper added this break; ask them to remove it.')
      if (b.status !== 'BLOCKED') return fail(409, 'WRONG_STATUS', 'It was already removed.')
      if (!ownerOrHelper && Date.now() >= Date.parse(b.startsAt as string)) return fail(409, 'WRONG_STATUS', 'This break has started; it stays. Ask the owner if it was a mistake.', { reason: 'STARTED' })
      b.status = 'REMOVED'
      return ok(204)
    }

    if (p === '/salon/closures' && method === 'GET') return ok(200, this.closures)
    if (p === '/salon/closures' && method === 'POST') {
      if (!owner) return ownerOnly()
      const from = new Date(istInstant(body.date, '00:00')).getTime()
      // SalonDayService.addClosure: the salon's own closed day (checked first), even with no barber yet; a CLOSED
      // block for each working barber
      if (this.closures.some((x) => x.date === body.date)) return fail(409, 'ALREADY_CLOSED', 'The salon is already closed that day.')
      const working = this.staff.filter((st) => st.active)
      const hit = working.flatMap((st) => this.holdsBetween(st.id, from, from + 86400_000))
      if (hit.length) return fail(409, 'BLOCK_CONFLICTS', 'Some appointments are in the way. Reassign or cancel them first.', { appointments: hit.map((a) => ({ id: a.id, kind: a.kind, staffId: a.staffId, startsAt: a.startsAt, endsAt: a.endsAt })) })
      const c = { closureId: `c${++this.n}`, date: body.date, barbers: 0 }
      this.closures.push(c)
      for (const st of working) this.closedBlock(c, st)
      return ok(201, c)
    }
    const closure = p.match(/^\/salon\/closures\/([^/]+)$/)
    if (closure) {
      if (!owner) return ownerOnly()
      if (!this.closures.some((c) => c.closureId === closure[1])) return fail(404, 'NOT_FOUND', 'No such appointment.')
      this.closures = this.closures.filter((c) => c.closureId !== closure[1])
      for (const a of this.appointments) if (a.closureId === closure[1] && a.status === 'BLOCKED') a.status = 'REMOVED'
      return ok(204)
    }

    if (p === '/salon/pause' && method === 'GET') return ok(200, { pausedUntil: this.pausedUntil })
    if (p === '/salon/pause') {
      if (!ownerOrHelper) return notAllowed()
      this.pausedUntil = body?.until ?? istInstant(addDays(todayIst(), 1), '00:00')
      return ok(200, { pausedUntil: this.pausedUntil })
    }
    if (p === '/salon/resume') {
      if (!ownerOrHelper) return notAllowed()
      this.pausedUntil = null
      return ok(200, { pausedUntil: null })
    }
    if (p === '/salon/members') return owner ? ok(200, this.members) : ownerOnly()
    const access = p.match(/^\/salon\/members\/([^/]+)\/walk-in-access$/)
    if (access) {
      if (!owner) return ownerOnly()
      const m = this.members.find((x) => x.userId === access[1])!
      m.walkInAccess = body.allowed
      return ok(200, this.members)
    }

    if (p === '/me/notifications') {
      // Newest first, 30 a page; `next` is an opaque cursor (here "c" and the index), anything else 400 BAD_CURSOR
      const cursor = url.searchParams.get('cursor')
      if (cursor !== null && !/^c\d+$/.test(cursor)) return fail(400, 'BAD_CURSOR', 'This list has changed. Open it again.')
      const from = cursor === null ? 0 : Number(cursor.slice(1))
      const items = this.inbox.slice(from, from + INBOX_PAGE)
      const next = from + INBOX_PAGE < this.inbox.length ? `c${from + INBOX_PAGE}` : null
      return ok(200, { items, unread: Math.min(100, this.inbox.filter((i) => !i.read).length), next }, {}, cursor === null ? this.inboxTag('list') : undefined)
    }
    if (p === '/me/notifications/unread-count') return ok(200, { unread: Math.min(100, this.inbox.filter((i) => !i.read).length) }, {}, this.inboxTag('count'))
    if (p === '/me/notifications/read') {
      // InboxService.markRead: these ids (at most 100, else 400 TOO_MANY); none: all, or (upTo) all sent up to then
      const ids: string[] = body?.ids ?? []
      if (ids.length > 100) return fail(400, 'TOO_MANY', 'Mark at most 100 messages at once')
      const upTo: string | undefined = body?.upTo
      this.inbox.forEach((i) => {
        if (ids.length ? ids.includes(i.id as string) : !upTo || Date.parse(i.sentAt as string) <= Date.parse(upTo)) i.read = true
      })
      return ok(204)
    }

    // ---------- the salon's subscription (SubscriptionController) ----------
    if (p === '/shops/me/subscription' && method === 'GET') {
      if (!this.shop) return fail(404, 'NO_SHOP', "You haven't registered a shop yet.")
      return ok(200, this.subscriptionView(url.searchParams.get('app') === 'play'))
    }
    // The backend refuses unknown JSON fields (fail-on-unknown-properties): only what each call takes
    const takes: Record<string, string[]> = {
      '/shops/me/subscription/checkout': ['externalTransactionToken', 'plan'],
      '/shops/me/subscription/confirm': ['razorpayPaymentId', 'razorpaySubscriptionId', 'razorpaySignature'],
      '/shops/me/subscription/plan': ['plan', 'externalTransactionToken'],
      '/shops/me/subscription/plan/difference': ['changeId', 'razorpayPaymentId', 'razorpayOrderId', 'razorpaySignature'],
      '/shops/me/subscription/plan/confirm': ['changeId', 'razorpayPaymentId', 'razorpaySubscriptionId', 'razorpaySignature'],
    }
    if (method === 'POST' && takes[p] && body && typeof body === 'object') {
      const unknown = Object.keys(body as Json).find((k) => !takes[p].includes(k))
      if (unknown) return fail(400, 'UNKNOWN_FIELD', `'${unknown}' is not a field of this request`, { field: unknown })
    }
    if (p === '/shops/me/subscription/plan' && method === 'POST') {
      // SubscriptionController.requirePlanPicksLeft: 10 plan picks an hour per owner, with the checkouts naming a plan
      const limited = this.hourly(`plan-picks:${this.user.id}`, 10, "You've picked a plan many times in the last hour. Please try again a little later.")
      if (limited) return ok(429, { code: 'TOO_MANY_REQUESTS', message: limited.message, details: {} }, { 'Retry-After': String(limited.retryAfter) })
    }
    if (p.startsWith('/shops/me/subscription/plan') && method === 'POST') return this.planCall(p, body as Json | undefined, ok, fail, url.searchParams.get('app') === 'play')
    if (p === '/shops/me/subscription/checkout' && method === 'POST') {
      // SubscriptionController (backend 823f1d6): 10 checkouts an hour per owner (Nikhil's F1; stop-autopay left out
      // of it on purpose, Arjun: an owner can always stop), and a checkout naming a plan is a plan pick too (10 an hour)
      const limited = this.hourly(`autopay-calls:${this.user.id}`, 10, "You've opened or stopped AutoPay many times in the last hour. Please try again a little later.")
        ?? (typeof (body as Json | undefined)?.plan === 'string' && ((body as Json).plan as string).trim() ? this.hourly(`plan-picks:${this.user.id}`, 10, "You've picked a plan many times in the last hour. Please try again a little later.") : null)
      if (limited) return ok(429, { code: 'TOO_MANY_REQUESTS', message: limited.message, details: {} }, { 'Retry-After': String(limited.retryAfter) })
      if (!this.shop) return fail(404, 'NO_SHOP', "You haven't registered a shop yet.")
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the salon owner can pay.')
      if (!this.paymentsReady) return fail(503, 'SUBSCRIPTIONS_OFF', "Payments aren't set up yet. Please try again later.")
      const s = this.subscription
      if (!s) return fail(409, 'SUBSCRIPTION_NOT_STARTED', "Your salon's free trial starts when our team approves it. Nothing to pay until then.")
      if (this.subscriptionView().state === 'AUTOPAY') return fail(409, 'ALREADY_SUBSCRIBED', 'AutoPay is already on for your salon. Nothing more to do.')
      const asked = (body as Json | undefined)?.plan as string | undefined
      if (asked !== undefined && !['START', 'GROW', 'PRO'].includes(asked)) return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { plan: 'is not START, GROW or PRO' })
      // SubscriptionService.checkoutPlan (Pooja's M6): the plan asked, else the one picked before, else (Google Play
      // retrying) the Play purchase's (Grow here); none: 409 PLAN_NEEDED, never Grow by default
      const plan = asked ?? s.plan ?? (s.playRetrying ? 'GROW' : null)
      if (plan == null) return fail(409, 'PLAN_NEEDED', 'Update the app to pick your plan.')
      if (this.planPrices[plan] == null) return fail(409, 'PLAN_NOT_OFFERED', "This plan isn't available yet.")
      if (this.planChange && ['OPEN', 'PAID', 'APPROVED'].includes(this.planChange.status)) {
        if (this.planChange.startedAt) return fail(409, 'PLAN_CHANGE_WAITING', 'A change to your plan was made on another phone and is still being confirmed. Wait a few minutes, then try again.', { plan: this.planChange.toPlan, status: this.planChange.status, startedAt: this.planChange.startedAt })
        this.planChange.status = 'REPLACED'
      }
      // The same one again within the hour (a closed checkout, a second tap) for the same plan; else a new one, any
      // old one still live at Razorpay cancelled first
      if (!(s.subscriptionId && s.status === 'CREATED' && Date.now() - s.madeAt < 3_600_000 && (s.plan ?? 'GROW') === plan)) {
        if (s.subscriptionId && !['CANCELLED', 'COMPLETED', 'EXPIRED'].includes(s.status ?? '')) this.razorpayCancelled.push(s.subscriptionId)
        this.razorpaySubscriptionsMade++
        s.subscriptionId = `sub_E2E${this.razorpaySubscriptionsMade}`
        s.status = 'CREATED'
        s.madeAt = Date.now()
        s.plan = plan
      }
      const v = this.subscriptionView()
      const first = Date.parse(v.accessUntil as string) > Date.now() + 15 * 60_000 ? (v.accessUntil as string) : null
      // SubscriptionService.day: "10 Dec 2026", India time
      const day = (iso: string) => new Date(Date.parse(iso) + IST).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
      return ok(200, {
        keyId: 'rzp_test_e2e', subscriptionId: s.subscriptionId, name: 'Clozest',
        description: `${({ START: 'Clozest Start', GROW: 'Clozest Grow', PRO: 'Clozest Pro' } as Json)[plan]}: ₹${this.planPrices[plan]} a month, first payment ${first ? `on ${day(first)}` : 'today'}`,
        image: 'https://partner.clozest.in/icon-512.png', themeColor: '#0A1F44',
        prefill: { name: this.user.name ?? '', email: this.user.email ?? '', contact: this.user.phone }, firstChargeAt: first,
        testMode: !this.liveKeys,
      })
    }
    if (p === '/shops/me/subscription/confirm' && method === 'POST') {
      if (!this.shop) return fail(404, 'NO_SHOP', "You haven't registered a shop yet.")
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the salon owner can pay.')
      const b = body as Json
      const s = this.subscription
      if (!s) return fail(409, 'SUBSCRIPTION_NOT_STARTED', "Your salon's free trial starts when our team approves it. Nothing to pay until then.")
      if (!this.paymentsReady) return fail(503, 'SUBSCRIPTIONS_OFF', "Payments aren't set up yet. Please try again later.")
      // The fake checkout signs "sig:<payment>|<subscription>" (the backend checks Razorpay's HMAC)
      if (b.razorpaySubscriptionId !== s.subscriptionId || b.razorpaySignature !== `sig:${b.razorpayPaymentId}|${b.razorpaySubscriptionId}`) {
        return fail(400, 'PAYMENT_NOT_CONFIRMED', "We couldn't confirm that payment. If money was taken, it will show here within a few minutes.")
      }
      if (!s.status || s.status === 'CREATED') s.status = 'AUTHENTICATED'
      return ok(200, this.subscriptionView())
    }
    // M2 (Arjun, not built yet: the names as decided): the owner stops the Razorpay AutoPay; no body; the View back,
    // the paid month kept; the same 200 for a double tap, one already stopped or no AutoPay at all
    if (p === '/shops/me/subscription/stop-autopay' && method === 'POST') {
      this.stopAutoPayCalls++
      if (!this.shop) return fail(404, 'NO_SHOP', "You haven't registered a shop yet.")
      if (this.role !== 'OWNER') return fail(403, 'OWNER_ONLY', 'Only the salon owner can do this.')
      const s = this.subscription
      if (!s) return fail(409, 'SUBSCRIPTION_NOT_STARTED', "Your salon's free trial starts when our team approves it. Nothing to pay until then.")
      if (this.stopInGooglePlay) return fail(409, 'STOP_IN_GOOGLE_PLAY', 'Your AutoPay is through Google Play: stop it in the Play Store.')
      // SubscriptionService.stopRazorpay: any live subscription (a failed charge Razorpay retries too) is cancelled
      // (Razorpay confirms later: autoPayStopPending); AutoPay no longer runs
      if (s.status && ['CREATED', 'AUTHENTICATED', 'ACTIVE', 'PENDING', 'HALTED'].includes(s.status)) {
        s.status = 'CANCELLED'
        this.autoPayStopPending = true
      }
      return ok(200, this.subscriptionView())
    }
    return fail(404, 'NOT_FOUND', `No mock for ${method} ${p}`)
  }

  /**
   * The backend's own tag of the day board and the upcoming list ("s1-…"): it changes with the salon's change
   * counter, who asks, what was asked and (here, as a stand-in for "until when time alone can't change it") the
   * answer itself.
   */
  /** The salon's setup counter: barbers, their hours and services, services, settings, who works there or may add walk-ins. */
  private setupVersion(): number {
    const now = JSON.stringify([this.page.women.hidden ? [] : this.page.women.ids, this.staff, this.services, this.settings, this.members])
    if (this.setups[this.setups.length - 1] !== now) this.setups.push(now)
    return this.setups.length
  }

  /** SalonDayService.markNoShows: about a minute after the 10 minutes the server marks what wasn't started by itself. */
  markNoShows() {
    for (const a of this.appointments) if (a.kind !== 'BLOCK' && a.status === 'CONFIRMED' && Date.now() >= Date.parse(a.startsAt as string) + 10 * 60_000) a.status = 'NO_SHOW'
  }

  /** What the salon's prices say (e2e/priceGroupMock.ts). */
  readonly priceGroups: PriceGroups = new PriceGroups(() => this.services as never, () => this.shop)
  /** The salon's page, its work photos and the number customers can call. */
  readonly page: SalonPageMock = new SalonPageMock({
    shop: () => this.shop,
    services: () => this.services as never,
    staff: () => this.staff as never,
    phone: () => this.user.phone,
    files: () => this.files,
    inside: () => this.insidePhotoIds,
    hours: () => this.hours as never,
    group: () => this.priceGroups.view().now,
  })

  /** A server from before "Came late": it refuses `lateBookingId`. */
  beforeCameLate = false

  /** SalonDayService.addWalkIn's `lateBookingId`: the missed booking is closed as "came late" (its strike goes), or null when it can't be (undone already, over a day old, not a booking of this salon). */
  private cameLate(id: string | undefined): { lateBookingId?: string | null } {
    if (this.beforeCameLate) return {}
    const b = this.appointments.find((x) => x.id === id && x.kind === 'BOOKING')
    const over = b && (b.status === 'NO_SHOW' || (b.status === 'CONFIRMED' && Date.now() >= Date.parse(b.startsAt as string) + 10 * 60_000))
    if (!b || !over || Date.now() > Date.parse(b.startsAt as string) + 24 * 3600_000) return { lateBookingId: null }
    Object.assign(b, { status: 'CANCELLED_BY_SALON', cancelReason: 'No-show undone', cancelReasonCode: 'CAME_LATE' })
    return { lateBookingId: id }
  }

  /** DayView.mayAddWalkIns: always true for the owner; missing from a server before it. */
  private walkInRight(): { mayAddWalkIns?: boolean } {
    return this.beforeWalkInRight ? {} : { mayAddWalkIns: this.role === 'OWNER' || this.walkIns }
  }

  /** An invitation as its reader gets it: a server from before the choice doesn't have `walkIns`. */
  private inviteView(v: Json): Json {
    if (!this.beforeWalkInRight) return { walkIns: false, ...v }
    const old = { ...v }
    delete old.walkIns
    return old
  }

  private who(): string {
    return `${this.user.id} ${this.role} ${this.myStaffId ?? ''} ${this.walkIns}`
  }

  private salonTag(asked: string, answer: unknown): string {
    const who = `${this.user.id} ${this.role} ${this.myStaffId ?? ''} ${this.walkIns}`
    return `"s1-${createHash('md5').update(`${this.salonVersion} ${who} ${asked} ${JSON.stringify(answer)}`).digest('hex')}"`
  }

  private cors() {
    return {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, Idempotency-Key, If-None-Match, X-Clozest-Client',
      'Access-Control-Expose-Headers': 'Retry-After, ETag',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    }
  }
}
