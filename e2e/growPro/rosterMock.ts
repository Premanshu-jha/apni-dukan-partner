import type { Answer, Caller, Fail, GrowProPart, Json } from './types'
import { includes, planFeature } from './types'

/**
 * Stream B (Varun owns this file): Barbers' week and leave requests (api.md §3).
 *
 * Endpoints: GET /salon/week?monday=; POST /salon/leave-requests; GET /salon/leave-requests/mine; DELETE
 * /salon/leave-requests/{id}; POST /salon/leave-requests/{id}/approve and /decline. Messages SALON_LEAVE_REQUESTED,
 * SALON_LEAVE_APPROVED, SALON_LEAVE_DECLINED, SALON_LEAVE_CLOSED, SALON_LEAVE_LAPSED go to MockApi's inbox when they are for the person
 * signed in (the owner's for an owner, the barber's for that barber), and are all kept in `sent`.
 *
 * The week is worked out from MockApi's own salon (its barbers' weekly hours, the salon's open days and closed days,
 * leave and breaks on the board), so a leave approved here shows on Today and a break added on Today shows here.
 * MockApi hands itself over as `host` before each call.
 */
export interface RosterHost {
  staff: Json[]
  appointments: Json[]
  closures: Json[]
  hours: Json[]
  inbox: Json[]
  /** The backend's clock (null: the real time) */
  nowMs: number | null
  holdsBetween(staffId: unknown, from: number, to: number, except?: Json): Json[]
}

const DAY_MS = 86_400_000
const IST_MS = 330 * 60_000
/** As today's leave (Today.AHEAD_DAYS, LEAVE_TOO_LONG) */
const AHEAD_DAYS = 90
const MAX_LEAVE_DAYS = 30
const WEEKS_BACK = 12

function plusDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}
/** 1 = Monday … 7 = Sunday */
function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1
}
function mondayOf(date: string): string {
  return plusDays(date, 1 - weekdayOf(date))
}
/** Midnight at the start of an India date, as epoch ms */
function istMidnight(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d) - IST_MS
}
const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))

export class RosterMock implements GrowProPart {
  /** Leave requests, oldest first (status WAITING, APPROVED, DECLINED, TAKEN_BACK, LAPSED, CLOSED) */
  requests: Json[] = []
  /** Every leave message sent, to the owner or to a barber (staffId) */
  sent: Array<{ to: 'OWNER' | string; type: string; url: string }> = []
  /** The Dashboard's busiest time (null: not ready yet, or every barber works then) */
  busy: Json | null = null
  /** MockApi, handed over before each call */
  host: RosterHost | null = null
  private n = 0

  private now(): number {
    return this.host?.nowMs ?? Date.now()
  }
  private today(): string {
    return new Date(this.now() + IST_MS).toISOString().slice(0, 10)
  }

  /** Another person has this profile now: what the one before asked for is closed. */
  closeOf(staffId: string) {
    for (const r of this.requests) if (r.staffId === staffId && r.status === 'WAITING') Object.assign(r, { status: 'CLOSED', decidedAt: new Date(this.now()).toISOString() })
  }

  /** A waiting request asked for this barber (as if he had sent it from his phone). */
  ask(staffId: string, name: string, from: string, to: string, over: Json = {}): Json {
    const r: Json = {
      id: `lr${++this.n}`, staffId, name, from, to, days: Math.round((istMidnight(to) - istMidnight(from)) / DAY_MS) + 1,
      status: 'WAITING', askedAt: new Date(this.now()).toISOString(), decidedAt: null, ...over,
    }
    this.requests.push(r)
    return r
  }

  /** The backend's jobs, done when asked: a waiting request whose last day ended lapses; on Start every waiting one closes. */
  private settle(plan: Caller['plan'], me: Caller) {
    const today = this.today()
    for (const r of this.requests) {
      if (r.status !== 'WAITING') continue
      if ((r.to as string) < today) this.decide(r, 'LAPSED', 'SALON_LEAVE_LAPSED', me)
      else if (!includes(plan, 'GROW')) this.decide(r, 'CLOSED', 'SALON_LEAVE_CLOSED', me)
    }
  }

  private decide(r: Json, status: string, message: string | null, me: Caller) {
    r.status = status
    r.decidedAt = new Date(this.now()).toISOString()
    if (message) this.message(r.staffId as string, message, '/salon/leave', me)
  }

  private message(to: 'OWNER' | string, type: string, url: string, me: Caller, name = '') {
    this.sent.push({ to, type, url })
    const forMe = to === 'OWNER' ? me.role === 'OWNER' : me.role === 'BARBER' && me.staffId === to
    if (!forMe || !this.host) return
    // The backend's English titles (notices/en.properties, feat/grow-pro cb4de1d)
    const title = type === 'SALON_LEAVE_REQUESTED' ? `${name} asked for leave`
      : type === 'SALON_LEAVE_APPROVED' ? 'Your leave is approved'
      : type === 'SALON_LEAVE_DECLINED' ? "Your leave request wasn't approved"
      : type === 'SALON_LEAVE_LAPSED' ? 'Leave request not answered'
      : 'Leave request closed'
    this.host.inbox.unshift({ id: `nl${++this.n}`, type, title, body: title, url, sentAt: new Date(this.now()).toISOString(), read: false })
  }

  /** GET /salon/week (api.md 3.1) */
  week(monday: string): Json {
    const h = this.host!
    const today = this.today()
    const thisMonday = mondayOf(today)
    const past = monday < thisMonday
    const open = new Set(h.hours.map((d) => d.weekday as number))
    const barbers = h.staff.filter((s) => s.active)
    const days = Array.from({ length: 7 }, (_, i) => {
      const day = plusDays(monday, i)
      const wd = i + 1
      const from = istMidnight(day)
      const to = from + DAY_MS
      const holiday = h.closures.some((c) => c.date === day)
      const closed = holiday || !open.has(wd)
      return {
        day,
        closed,
        closedReason: holiday ? 'HOLIDAY' : closed ? 'WEEKLY_OFF' : null,
        barbers: barbers.map((s) => {
          const shifts = ((s.hours as Json[]) ?? []).filter((x) => x.weekday === wd)
          const blocks = h.appointments.filter((a) => a.kind === 'BLOCK' && a.staffId === s.id && a.status === 'BLOCKED')
          const leave = blocks.some((a) => a.blockType === 'LEAVE' && Date.parse(a.startsAt as string) < to && Date.parse(a.endsAt as string) > from)
          const breaks = blocks.filter((a) => a.blockType === 'BREAK' && Date.parse(a.startsAt as string) >= from && Date.parse(a.startsAt as string) < to).length
          // A past week doesn't know who was off (weekly hours keep no history: backend #114)
          const off = past ? null : shifts.length === 0
          return {
            staffId: s.id, name: s.name,
            hours: past ? null : shifts.map((x) => ({ from: x.start, to: x.end })),
            off, leave, breaks,
          }
        }),
      }
    })
    return {
      monday, sunday: plusDays(monday, 6),
      earliestMonday: plusDays(thisMonday, -7 * WEEKS_BACK), latestMonday: mondayOf(plusDays(today, AHEAD_DAYS)),
      past, days,
      busy: this.busy,
      requests: this.requests.filter((r) => r.status === 'WAITING'),
    }
  }

  async handle(p: string, method: string, url: URL, body: Json | undefined, me: Caller, ok: Answer, fail: Fail): Promise<boolean> {
    // The backend's jobs run whatever the salon calls: a salon dropped to Start has its waiting requests closed
    this.settle(me.plan, me)
    if (p !== '/salon/week' && !p.startsWith('/salon/leave-requests')) return false
    if (!this.host) throw new Error('RosterMock: MockApi must hand itself over (growPro.roster.host) before a call')
    const grow = includes(me.plan, 'GROW')
    const today = this.today()
    const bad = (field: string, why: string) => fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { [field]: why })

    if (p === '/salon/week' && method === 'GET') {
      if (me.role === 'BARBER') { await fail(403, 'NOT_ALLOWED', 'Only the owner and helpers can see the barbers’ week.'); return true }
      if (!grow) { await planFeature(fail); return true }
      const asked = url.searchParams.get('monday')
      const thisMonday = mondayOf(today)
      const monday = asked ?? thisMonday
      const earliest = plusDays(thisMonday, -7 * WEEKS_BACK)
      const latest = mondayOf(plusDays(today, AHEAD_DAYS))
      if (!isDay(monday) || weekdayOf(monday) !== 1 || monday < earliest || monday > latest) {
        await bad('monday', 'must be a Monday from 12 weeks back to 90 days ahead')
        return true
      }
      await ok(200, this.week(monday))
      return true
    }

    if (p === '/salon/leave-requests' && method === 'POST') {
      if (me.role !== 'BARBER' || !me.staffId) { await fail(403, 'NOT_ALLOWED', 'Only a barber asks for his own leave.'); return true }
      if (!grow) { await planFeature(fail); return true }
      const extra = Object.keys(body ?? {}).find((k) => k !== 'from' && k !== 'to')
      if (extra) { await fail(400, 'UNKNOWN_FIELD', `'${extra}' is not a field of this request`, { field: extra }); return true }
      const from = body?.from
      const to = body?.to
      if (!isDay(from)) { await bad('from', 'must be a date'); return true }
      if (!isDay(to)) { await bad('to', 'must be a date'); return true }
      if (from < today) { await bad('from', 'is in the past'); return true }
      if (to < from) { await bad('to', 'is before the first day'); return true }
      if (to > plusDays(today, AHEAD_DAYS)) { await bad('to', 'is more than 90 days ahead'); return true }
      if (to > plusDays(from, MAX_LEAVE_DAYS - 1)) { await fail(409, 'LEAVE_TOO_LONG', 'Leave can be at most 30 days at a time.', { days: MAX_LEAVE_DAYS }); return true }
      const waiting = this.requests.find((r) => r.staffId === me.staffId && r.status === 'WAITING')
      if (waiting) { await fail(409, 'LEAVE_REQUEST_WAITING', 'You already have a leave request waiting.', { id: waiting.id }); return true }
      const st = this.host.staff.find((s) => s.id === me.staffId)
      const r = this.ask(me.staffId, (st?.name as string) ?? '', from, to)
      this.message('OWNER', 'SALON_LEAVE_REQUESTED', '/salon/week', me, (st?.name as string) ?? '')
      await ok(201, r)
      return true
    }

    if (p === '/salon/leave-requests/mine' && method === 'GET') {
      if (me.role !== 'BARBER' || !me.staffId) { await fail(403, 'NOT_ALLOWED', 'Only a barber has his own leave requests.'); return true }
      if (!grow) { await planFeature(fail); return true }
      const mine = this.requests.filter((r) => r.staffId === me.staffId)
      await ok(200, mine.at(-1) ?? null)
      return true
    }

    const one = p.match(/^\/salon\/leave-requests\/([^/]+)(\/approve|\/decline)?$/)
    if (!one) return false
    const r = this.requests.find((x) => x.id === one[1])

    if (!one[2] && method === 'DELETE') {
      if (!r || r.staffId !== me.staffId) { await fail(404, 'NOT_FOUND', 'No such leave request.'); return true }
      if (r.status !== 'WAITING') { await fail(409, 'WRONG_STATUS', 'This request was already answered.', { status: r.status }); return true }
      r.status = 'TAKEN_BACK'
      r.decidedAt = new Date(this.now()).toISOString()
      await ok(204)
      return true
    }

    if (one[2] && method === 'POST') {
      // Whoever may add leave today: the owner
      if (me.role !== 'OWNER') { await fail(403, 'OWNER_ONLY', 'Only the salon owner can add leave.'); return true }
      if (!grow) { await planFeature(fail); return true }
      if (body && Object.keys(body).length) { await fail(400, 'UNKNOWN_FIELD', `'${Object.keys(body)[0]}' is not a field of this request`, { field: Object.keys(body)[0] }); return true }
      if (!r) { await fail(404, 'NOT_FOUND', 'No such leave request.'); return true }
      if (r.status !== 'WAITING') { await fail(409, 'WRONG_STATUS', 'This request was already answered.', { status: r.status }); return true }
      if (one[2] === '/decline') {
        this.decide(r, 'DECLINED', 'SALON_LEAVE_DECLINED', me)
        await ok(200, r)
        return true
      }
      // The same leave block as today's: whole India days, the last day included
      const startAt = new Date(istMidnight(r.from as string)).toISOString()
      const endAt = new Date(istMidnight(plusDays(r.to as string, 1))).toISOString()
      const hit = this.host.holdsBetween(r.staffId, Date.parse(startAt), Date.parse(endAt))
      if (hit.length) {
        await fail(409, 'BLOCK_CONFLICTS', 'Some appointments are in the way. Reassign or cancel them first.', {
          appointments: hit.map((a) => ({ id: a.id, kind: a.kind, staffId: a.staffId, startsAt: a.startsAt, endsAt: a.endsAt })),
        })
        return true
      }
      this.host.appointments.push({
        id: `bl${++this.n}`, kind: 'BLOCK', blockType: 'LEAVE', staffId: r.staffId, status: 'BLOCKED', startsAt: startAt, endsAt: endAt,
        services: [], startedAt: null, startedWithCode: null, bookingNo: null, customerName: null, guestName: null, cancelReason: null,
        closureId: null, createdBy: me.userId,
      })
      this.decide(r, 'APPROVED', 'SALON_LEAVE_APPROVED', me)
      await ok(200, r)
      return true
    }
    return false
  }
}
