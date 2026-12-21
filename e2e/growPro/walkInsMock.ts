import { includes, planFeature, type Answer, type Caller, type Fail, type GrowProPart, type Json, type PlanName } from './types'

/**
 * Stream A (Sana owns this file): the walk-in WhatsApp tick and number state, birthdays, the month's count (api.md §1,
 * §7). POST /salon/walk-ins itself stays in MockApi (its new fields whatsappOk, waWords, birthdayMonth, birthdayDay are
 * checked and kept here through checkWalkIn and keepWalkIn, and are in its list of the fields it takes).
 *
 * Endpoints: POST /salon/walk-ins/number; GET /salon/customers/{id}/whatsapp; PUT and DELETE
 * /salon/customers/{id}/birthday; GET /salon/whatsapp/month.
 */
export type WaState = 'YES' | 'YES_OLD_WORDS' | 'STOPPED' | 'NO'

/** A number's WhatsApp at this salon (walk_in_consents), and its birthday (walk_in_birthdays). */
export interface NumberRecord {
  whatsApp: WaState
  since: string | null
  birthday: { month: number; day: number } | null
  wishedOn: string | null
}

/** A customer of the Customers list as this part needs them: a walk-in's number, or an online customer's own birthday. */
export interface WaCustomer {
  kind: 'WALK_IN' | 'ONLINE'
  phone: string | null
  /** An online customer's own birthday (the customer app's); shown on Grow/Pro only */
  birthday?: { month: number; day: number } | null
}

/** The words' version the new tick sends (api.md 1.1) */
/** The tick's words now (one thank-you, 21 Dec); '2026-12-17' and 'V1' are the older yeses (the app asks again). */
export const WA_WORDS = '2026-12-21'
const CAP: Record<PlanName, number> = { START: 0, GROW: 150, PRO: 300 }
const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** The number as the backend keeps it (walkInPhone): 10 digits, or null. */
export function walkInPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const d = raw.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')
  return /^[6-9]\d{9}$/.test(d) ? d : null
}

function validBirthday(month: unknown, day: unknown): boolean {
  return Number.isInteger(month) && Number.isInteger(day) && (month as number) >= 1 && (month as number) <= 12 && (day as number) >= 1 && (day as number) <= DAYS[(month as number) - 1]
}

export class WalkInsMock implements GrowProPart {
  /** This month's WhatsApp count (cap: Grow and the trial 150, a paid Pro month 300, Start 0) */
  used = 0
  /** Each number's state at this salon, by its 10 digits */
  numbers = new Map<string, NumberRecord>()
  /** The customers the Customer page asks about, by the Customers list's id */
  customers = new Map<string, WaCustomer>()
  /** Every call's body to POST /walk-ins/number, PUT birthday (what the app sent) */
  sent: { path: string; body: Json | undefined }[] = []
  /** WhatsApp is set up (provider and templates; backend #132). False: no tick, no birthdays added, no reminder, month says so */
  live = true
  /** A test can make the number's state fail (500) until it clears this */
  numberDown = false

  /** Numbers with a completed walk-in at this salon: a STOP shows as STOPPED only there (backend d5bd0d2, N5) */
  completedHere = new Set<string>()

  /** A number's state (NO when none) */
  number(phone: string): NumberRecord {
    return this.numbers.get(phone) ?? { whatsApp: 'NO', since: null, birthday: null, wishedOn: null }
  }

  /** The state as this salon is told it: a STOP where the number never had a completed walk-in here is NO */
  shown(phone: string): NumberRecord {
    const r = this.number(phone)
    return r.whatsApp === 'STOPPED' && !this.completedHere.has(phone) ? { whatsApp: 'NO', since: null, birthday: null, wishedOn: null } : r
  }

  setNumber(phone: string, rec: Partial<NumberRecord>) {
    this.numbers.set(phone, { ...this.number(phone), ...rec })
  }

  /** SalonFeatures.capNow (backend 85b6629): the plan's cap, the trial's (Grow's 150) only on Pro in the free trial. */
  private capNow(plan: PlanName, trial = false): number {
    return includes(plan, 'PRO') && trial ? CAP.GROW : CAP[plan]
  }

  private rows(c: WaCustomer, plan: PlanName): Json {
    const grow = includes(plan, 'GROW')
    if (c.kind === 'ONLINE') {
      return { whatsApp: null, since: null, birthday: grow ? (c.birthday ?? null) : null, online: true, wishedOn: null, canAddBirthday: false }
    }
    if (!c.phone) return { whatsApp: null, since: null, birthday: null, online: false, wishedOn: null, canAddBirthday: false }
    const r = this.shown(c.phone)
    return {
      whatsApp: r.whatsApp,
      since: r.since,
      birthday: r.birthday,
      online: false,
      wishedOn: r.wishedOn,
      // No birthday is kept for a walk-in any more (21 Dec): nothing to add
      canAddBirthday: false,
    }
  }

  /**
   * POST /salon/walk-ins' new fields (api.md 1.1), checked before anything is added: the 400 the backend gives, or
   * null. {@code phone}: the number as kept (null when none was sent).
   */
  checkWalkIn(body: Json, phone: string | null): { field: string; message: string } | null {
    if (body.whatsappOk !== undefined && typeof body.whatsappOk !== 'boolean') return { field: 'whatsappOk', message: 'must be true or false' }
    // A known version (V1, 2026-12-17) without whatsappOk true is taken and ignored, as the backend does; another: 400
    if (body.waWords !== undefined && body.waWords !== WA_WORDS && body.waWords !== '2026-12-17' && body.waWords !== 'V1') return { field: 'waWords', message: 'is not a version of the words' }
    const hasM = body.birthdayMonth !== undefined
    const hasD = body.birthdayDay !== undefined
    if (hasM !== hasD) return { field: hasM ? 'birthdayDay' : 'birthdayMonth', message: 'send the month and the day together' }
    if (hasM) {
      if (!validBirthday(body.birthdayMonth, body.birthdayDay)) return { field: 'birthdayDay', message: 'is not a day of that month' }
      const yesNow = body.whatsappOk === true && body.waWords === WA_WORDS
      const yesBefore = phone != null && body.whatsappOk === undefined && this.number(phone).whatsApp === 'YES'
      if (!phone || !(yesNow || yesBefore)) return { field: 'birthdayMonth', message: 'needs the customer’s phone and their yes to WhatsApp' }
    }
    return null
  }

  /** Keeps what the walk-in said (api.md 1.1): a yes now, a no (the yes ends), left out (as it was); the birthday. */
  keepWalkIn(body: Json, phone: string | null, now: number) {
    if (!phone) return
    const r = this.number(phone)
    if (body.whatsappOk === true && r.whatsApp !== 'STOPPED') {
      this.setNumber(phone, { whatsApp: body.waWords === WA_WORDS ? 'YES' : 'YES_OLD_WORDS', since: new Date(now).toISOString() })
    } else if (body.whatsappOk === false && r.whatsApp !== 'STOPPED') {
      this.setNumber(phone, { whatsApp: 'NO', since: null, birthday: null })
    }
    if (body.birthdayMonth !== undefined) this.setNumber(phone, { birthday: { month: body.birthdayMonth as number, day: body.birthdayDay as number } })
  }

  /**
   * api.md 1.1, 1.6: a time kept for later with a number that has a yes, on Grow/Pro, kept more than 75 minutes ahead:
   * the WhatsApp reminder goes 1 hour before.
   */
  reminderAt(startAt: string, phone: string | null, plan: PlanName, now: number): string | null {
    // The 1-hour WhatsApp reminder is gone (api.md 3): always null, as the backend's answers
    if (startAt) return null
    if (!phone || !includes(plan, 'GROW') || !this.live) return null
    const s = this.number(phone).whatsApp
    if (s !== 'YES' && s !== 'YES_OLD_WORDS') return null
    const at = Date.parse(startAt)
    return at - now > 75 * 60_000 ? new Date(at - 60 * 60_000).toISOString() : null
  }

  async handle(p: string, method: string, _url: URL, body: Json | undefined, me: Caller, ok: Answer, fail: Fail): Promise<boolean> {
    const ownerOrHelper = me.role === 'OWNER' || me.role === 'HELPER'
    const takesOnly = (fields: string[]) => {
      const unknown = Object.keys(body ?? {}).find((k) => !fields.includes(k))
      return unknown ? fail(400, 'UNKNOWN_FIELD', `'${unknown}' is not a field of this request`, { field: unknown }).then(() => true) : null
    }

    if (p === '/salon/walk-ins/number' && method === 'POST') {
      this.sent.push({ path: p, body })
      const refused = takesOnly(['phone'])
      if (refused) return refused
      if (!me.walkIns) return fail(403, 'WALK_INS_NOT_ALLOWED', 'The owner hasn’t allowed you to add walk-ins.').then(() => true)
      if (this.numberDown) return fail(500, 'INTERNAL_ERROR', 'Something went wrong on our side.').then(() => true)
      const phone = walkInPhone(body?.phone)
      if (!phone) return fail(400, 'INVALID_PHONE', 'Enter a 10-digit Indian mobile number').then(() => true)
      const r = this.shown(phone)
      await ok(200, {
        whatsApp: r.whatsApp,
        since: r.since,
        birthday: r.birthday,
        // The thank-you is on every plan (Premanshu, 21 Dec): available once WhatsApp is set up; no monthly count
        available: this.live,
        capUsedUp: null,
      })
      return true
    }

    if (p === '/salon/whatsapp/month' && method === 'GET') {
      const now = new Date(Date.now() + 5.5 * 3600_000)
      const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`
      await ok(200, { used: this.used, cap: this.capNow(me.plan, me.trial), month, live: this.live })
      return true
    }

    const wa = p.match(/^\/salon\/customers\/([^/]+)\/(whatsapp|birthday)$/)
    if (wa) {
      const [, id, what] = wa
      if (!ownerOrHelper) return fail(403, 'NOT_ALLOWED', 'You can’t do this.').then(() => true)
      if (what === 'whatsapp' && method === 'GET') {
        const c = this.customers.get(id)
        if (!c) return fail(404, 'CUSTOMER_NOT_FOUND', 'No visits to show for this customer.').then(() => true)
        await ok(200, this.rows(c, me.plan))
        return true
      }
      if (what === 'birthday' && (method === 'PUT' || method === 'DELETE')) {
        this.sent.push({ path: p, body })
        if (method === 'PUT') {
          const refused = takesOnly(['month', 'day'])
          if (refused) return refused
          if (!validBirthday(body?.month, body?.day)) {
            return fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { day: 'is not a day of that month' }).then(() => true)
          }
        }
        const c = this.customers.get(id)
        if (!c) return fail(404, 'CUSTOMER_NOT_FOUND', 'No visits to show for this customer.').then(() => true)
        if (method === 'DELETE') {
          // At once, on any plan
          if (c.kind === 'WALK_IN' && c.phone) this.setNumber(c.phone, { birthday: null })
          await ok(200, this.rows(c, me.plan))
          return true
        }
        if (!includes(me.plan, 'GROW')) return planFeature(fail).then(() => true)
        if (c.kind !== 'WALK_IN' || !c.phone || this.number(c.phone).whatsApp !== 'YES') {
          return fail(409, 'BIRTHDAY_NEEDS_YES', 'A birthday needs the customer’s yes to WhatsApp at the counter.').then(() => true)
        }
        this.setNumber(c.phone, { birthday: { month: body!.month as number, day: body!.day as number } })
        await ok(200, this.rows(c, me.plan))
        return true
      }
    }
    return false
  }
}
