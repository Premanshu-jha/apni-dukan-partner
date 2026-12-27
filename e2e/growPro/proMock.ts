import { includes, planFeature, type Answer, type Caller, type Fail, type GrowProPart, type Json } from './types'

/**
 * Stream C (Megha owns this file): loyalty, the offer result, the Monday summary choice, priority support (api.md §4,
 * §5, §6).
 *
 * Endpoints: GET and PUT /salon/loyalty; PUT /salon/loyalty/switch (backend feat/loyalty-switch-2026-12); GET /salon/loyalty/rewards; POST /salon/loyalty/number; POST
 * /salon/walk-ins/prices (a number's prices, `pricedFor`, which MockApi's walk-in price check uses too); GET
 * /salon/customers/{id}/loyalty; GET /salon/offers/{id}/result and /salon/offers/results?ids=; `weekly` in GET and PUT
 * /salon/summaries (in MockApi's own summaries handler); GET and POST /help/callback.
 *
 * As the backend: who may (owner, helpers, barbers; walk-in access), which plan (409 PLAN_FEATURE on a write, reads
 * say `available: false`), the limits (400 VALIDATION_FAILED with the field in `details`), paging (30 a page, newest
 * first, keyset after the last item) and unknown fields refused (400 UNKNOWN_FIELD).
 */

/** A reward given, as the backend keeps it (with the keyset's `at` and `id`, not sent in the rows). */
export interface MockReward {
  id: string
  at: string
  name: string | null
  percent: number
  offPaise: number
  day: string
  barber: string | null
  /** The customer the visit was (backend 97b396d, LoyaltyStore.Given): null for a walk-in without a page */
  customerId?: string | null
}

/**
 * A typed number's loyalty at this salon: the visits already counted since the last reward (not this one; 0 once a
 * reward is earned), and an earned reward's percent.
 */
export interface MockLoyaltyNumber {
  count: number
  reward: number | null
  /** The India day the count started here (backend ecb8e57, api.md §4.2); left out: not sent (an older backend) */
  countedSince?: string | null
}

/** A customer's loyalty as GET /salon/customers/{id}/loyalty answers it. */
export interface MockCustomerLoyalty {
  countsForLoyalty: boolean
  count: number | null
  reward: number | null
  given: number | null
  /** As MockLoyaltyNumber's (api.md §4.4); null when not counting */
  countedSince?: string | null
}

/** The reward's price of a list price (api.md §4.3): SalonOffer.priceOf, except 100% = ₹0. */
export function rewardPrice(listPaise: number, percent: number): number {
  if (listPaise <= 0) return listPaise
  if (percent >= 100) return 0
  return Math.max(1, Math.floor((listPaise * (100 - percent) + 5_000) / 10_000)) * 100
}

const PAGE = 30

/** api.md §0: only the fields a call takes. */
function unknownField(body: Json | undefined, takes: string[]): string | null {
  if (!body || typeof body !== 'object') return null
  return Object.keys(body).find((k) => !takes.includes(k)) ?? null
}

/** "98480 12345" for a number typed in any way (10 digits after +91 / 0 / spaces), or null. */
export function mockPhone(input: unknown): string | null {
  if (typeof input !== 'string') return null
  let d = input.replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  return /^[6-9]\d{9}$/.test(d) ? d : null
}

/** The India day of a moment (yyyy-MM-dd). */
function istDay(at: number): string {
  return new Date(at + 5.5 * 3_600_000).toISOString().slice(0, 10)
}

/** India's hour now (0–23). */
function istHour(now: number): number {
  return new Date(now + 5.5 * 3_600_000).getUTCHours()
}

export class ProMock implements GrowProPart {
  /** The loyalty rule (from the day the salon is on Pro): every 6th visit 50% off */
  loyalty: Json = { every: 6, percent: 50 }
  /** The owner switched loyalty off: the last India day an earned reward is given (never started again by a second tap); null: on */
  offUntil: string | null = null
  /** A server from before the switch: none of its fields, no such call, and POST /walk-ins/prices wants a number */
  beforeSwitch = false
  /** Every PUT /salon/loyalty/switch body, as sent */
  switches: Json[] = []
  /** When the salon went on Pro (`proFrom`) */
  proFrom = '2026-12-01T00:00:00Z'
  /** Days since the salon left Pro (null: hasn't): within 30, an earned reward still shows at the counter */
  leftProDaysAgo: number | null = null
  /** Rewards given, newest first */
  rewards: MockReward[] = []
  /** Typed numbers' loyalty, by the 10 digits */
  numbers: Record<string, MockLoyaltyNumber> = {}
  /** Ended offers' results, by offer id (any other id: running or not this salon's; one by one 409 WRONG_STATUS) */
  results: Record<string, { visits: number; usual: number | null }> = {}
  /** Customers' loyalty by customer id (any other: counted, nothing yet) */
  customers: Record<string, MockCustomerLoyalty> = {}
  /** The prices GET /salon/walk-ins/prices answers now (MockApi.walkInPricesNow, set by MockApi before each call); null while MockApi.walkInPricesDown */
  basePrices: () => Json[] | null = () => []
  /** The next POST /help/callback is refused so (403 PROFILE_INCOMPLETE, 429 TOO_MANY_TICKETS), then answers again */
  callbackRefusal: { status: number; code: string } | null = null
  /** The waiting call-back request, or null */
  callback: Json | null = null
  /** The owner's sign-in number, as the backend writes it in the answer */
  callbackPhone = '98480 12345'
  /** The clock the call hours are read from (tests fix it) */
  now: () => number = () => Date.now()
  /** Every PUT /salon/loyalty body, as sent */
  loyaltySaves: Json[] = []
  /** The ids of every GET /salon/offers/results, as asked */
  resultReads: string[][] = []

  /** {@code count} rewards, one a day back from 15 Dec 2026, newest first (two pages and more for 31+). */
  giveRewards(count: number) {
    const start = Date.parse('2026-12-15T10:00:00Z')
    this.rewards = Array.from({ length: count }, (_, i) => {
      const at = new Date(start - i * 86_400_000)
      return {
        id: `r${i + 1}`,
        at: at.toISOString(),
        name: `Customer ${i + 1}`,
        percent: 50,
        offPaise: 10_000,
        day: at.toISOString().slice(0, 10),
        barber: i % 2 ? 'Suresh' : 'Raju',
        // Every third one a walk-in without a page (no customer id)
        customerId: i % 3 === 2 ? null : `c${i + 1}`,
      }
    })
  }

  private page(after: { afterAt: string; afterId: string } | null) {
    const from = after ? this.rewards.findIndex((r) => r.at === after.afterAt && r.id === after.afterId) + 1 : 0
    const items = this.rewards.slice(from, from + PAGE)
    const last = items[items.length - 1]
    const more = from + PAGE < this.rewards.length
    return {
      rewards: items.map(({ name, percent, offPaise, day, barber, customerId }) => ({ name, percent, offPaise, day, barber, customerId: customerId ?? null })),
      rewardsNext: more && last ? { afterAt: last.at, afterId: last.id } : null,
    }
  }

  /** A number's earned reward usable now: on Pro, or within 30 days after it. */
  private rewardOf(phone: string | null, plan: Caller['plan']): number | null {
    const n = phone ? this.numbers[phone] : undefined
    if (!n || n.reward == null) return null
    if (this.offUntil !== null) return this.offUntil >= istDay(this.now()) ? n.reward : null
    if (includes(plan, 'PRO')) return n.reward
    return this.leftProDaysAgo !== null && this.leftProDaysAgo <= 30 ? n.reward : null
  }

  /**
   * Every service priced for {@code phone} (api.md §4.3): the lower of the offer price and the reward price (equal: the
   * offer), `pricedAs` OFFER / LOYALTY / LIST; the reward said when there is one.
   */
  pricedFor(base: Json[], phoneInput: unknown, plan: Caller['plan']): { prices: Json[]; reward: { percent: number } | null } {
    const reward = this.rewardOf(mockPhone(phoneInput), plan)
    const prices = base.map((b) => {
      const list = (b.listPricePaise as number | null) ?? (b.pricePaise as number)
      const own = { ...b, pricedAs: b.listPricePaise != null ? 'OFFER' : 'LIST' }
      if (reward == null) return own
      const withIt = rewardPrice(list, reward)
      return withIt < (b.pricePaise as number) ? { ...b, pricePaise: withIt, listPricePaise: list, offerUntil: null, pricedAs: 'LOYALTY' } : own
    })
    return { prices, reward: reward != null ? { percent: reward } : null }
  }

  /** Loyalty.lastDay: null once that day is over */
  private lastDay(): string | null {
    return this.offUntil !== null && this.offUntil >= istDay(this.now()) ? this.offUntil : null
  }

  /** Loyalty.RewardDue: the day only when there is one. */
  private due(percent: number | null): Json | null {
    return percent == null ? null : { percent, ...(this.lastDay() ? { lastDay: this.lastDay() } : {}) }
  }

  private view(me: Caller): Json {
    const older = this.beforeSwitch
    if (!includes(me.plan, 'PRO')) {
      return older ? { available: false, every: null, percent: null, proFrom: null, rewards: [], rewardsNext: null }
        : { available: false, every: null, percent: null, proFrom: null, rewards: null, rewardsNext: null, off: false, lastDay: this.lastDay(), lastDayIfOff: null }
    }
    const rule = { every: this.loyalty.every, percent: this.loyalty.percent }
    if (this.offUntil !== null) return { available: false, ...rule, proFrom: null, ...this.page(null), off: true, lastDay: this.lastDay(), lastDayIfOff: null }
    return { available: true, ...rule, proFrom: this.proFrom, ...this.page(null), ...(older ? {} : { off: false, lastDay: null, lastDayIfOff: istDay(this.now() + 30 * 86_400_000) }) }
  }

  /** Whether a visit with a number counts now (WalkInPrices.loyaltyCounts) */
  counts(plan: Caller['plan']): boolean {
    return includes(plan, 'PRO') && this.offUntil === null
  }

  async handle(p: string, method: string, url: URL, body: Json | undefined, me: Caller, ok: Answer, fail: Fail): Promise<boolean> {
    // ---------- loyalty (api.md §4.1) ----------
    if (p === '/salon/loyalty' && (method === 'GET' || method === 'PUT')) {
      if (me.role === 'BARBER') return (await fail(403, 'NOT_ALLOWED', 'This is for the owner and helpers.'), true)
      if (method === 'GET') return (await ok(200, this.view(me)), true)
      if (me.role !== 'OWNER') return (await fail(403, 'OWNER_ONLY', 'Only the salon owner can do this.'), true)
      const extra = unknownField(body, ['every', 'percent'])
      if (extra) return (await fail(400, 'UNKNOWN_FIELD', `'${extra}' is not a field of this request`, { field: extra }), true)
      if (!includes(me.plan, 'PRO')) return (await planFeature(fail), true)
      const every = body?.every
      const percent = body?.percent
      const details: Json = {}
      if (!Number.isInteger(every) || (every as number) < 4 || (every as number) > 10) details.every = 'must be from 4 to 10'
      if (!Number.isInteger(percent) || (percent as number) < 10 || (percent as number) > 100) details.percent = 'must be from 10 to 100'
      if (Object.keys(details).length) return (await fail(400, 'VALIDATION_FAILED', 'Check the loyalty rule.', details), true)
      if (this.offUntil !== null) return (await fail(409, 'LOYALTY_OFF', 'Loyalty is switched off. Switch it on first.'), true)
      this.loyaltySaves.push({ ...body })
      this.loyalty = { every, percent }
      return (await ok(200, this.view(me)), true)
    }
    if (p === '/salon/loyalty/switch' && method === 'PUT' && !this.beforeSwitch) {
      const extra = unknownField(body, ['on', 'every', 'percent'])
      if (extra) return (await fail(400, 'UNKNOWN_FIELD', `'${extra}' is not a field of this request`, { field: extra }), true)
      const { on, every, percent } = (body ?? {}) as { on?: boolean; every?: number; percent?: number }
      const numbers = every != null || percent != null
      const details: Json = {}
      if (typeof on !== 'boolean') details.on = 'must be true or false'
      else if (!on && numbers) details[every != null ? 'every' : 'percent'] = 'only when switching on'
      else if (numbers) {
        if (!Number.isInteger(every) || every! < 4 || every! > 10) details.every = 'must be from 4 to 10'
        if (!Number.isInteger(percent) || percent! < 10 || percent! > 100) details.percent = 'must be from 10 to 100'
      }
      if (Object.keys(details).length) return (await fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', details), true)
      if (me.role !== 'OWNER') return (await fail(403, 'OWNER_ONLY', 'Only the salon owner can do this.'), true)
      if (!includes(me.plan, 'PRO')) return (await planFeature(fail), true)
      this.switches.push({ ...body })
      if (!on) this.offUntil ??= istDay(this.now() + 30 * 86_400_000)
      else {
        this.offUntil = null
        if (numbers) this.loyalty = { every, percent }
      }
      return (await ok(200, this.view(me)), true)
    }
    if (p === '/salon/loyalty/rewards' && method === 'GET') {
      if (me.role === 'BARBER') return (await fail(403, 'NOT_ALLOWED', 'This is for the owner and helpers.'), true)
      if (!includes(me.plan, 'PRO')) return (await ok(200, { rewards: [], rewardsNext: null }), true)
      const afterAt = url.searchParams.get('afterAt')
      const afterId = url.searchParams.get('afterId')
      // No cursor (or half of one): the first page, as the backend's rewardsPage does
      return (await ok(200, this.page(afterAt && afterId ? { afterAt, afterId } : null)), true)
    }

    // ---------- loyalty at the counter (api.md §4.2) ----------
    if (p === '/salon/loyalty/number' && method === 'POST') {
      if (!me.walkIns) return (await fail(403, 'WALK_INS_NOT_ALLOWED', 'The owner hasn’t allowed you to add walk-ins.'), true)
      const extra = unknownField(body, ['phone'])
      if (extra) return (await fail(400, 'UNKNOWN_FIELD', `'${extra}' is not a field of this request`, { field: extra }), true)
      const phone = mockPhone(body?.phone)
      if (!phone) return (await fail(400, 'INVALID_PHONE', 'Enter a valid 10-digit mobile number.'), true)
      const n = this.numbers[phone] ?? { count: 0, reward: null }
      if (this.offUntil !== null) return (await ok(200, { available: false, count: null, every: null, percent: null, reward: this.due(this.rewardOf(phone, me.plan)), countedSince: null }), true)
      const pro = includes(me.plan, 'PRO')
      const honoured = !pro && this.leftProDaysAgo !== null && this.leftProDaysAgo <= 30
      if (!pro) {
        // Not counting: no countedSince (null whenever count is null)
        return (await ok(200, { available: false, count: null, every: null, percent: null, reward: honoured && n.reward != null ? { percent: n.reward } : null }), true)
      }
      return (await ok(200, {
        available: true, count: n.count, every: this.loyalty.every, percent: this.loyalty.percent, reward: n.reward != null ? { percent: n.reward } : null,
        ...(n.countedSince !== undefined ? { countedSince: n.countedSince } : {}),
      }), true)
    }

    // ---------- the walk-in form's prices for a number (api.md §4.3) ----------
    if (p === '/salon/walk-ins/prices' && method === 'POST') {
      if (!me.walkIns) return (await fail(403, 'WALK_INS_NOT_ALLOWED', 'The owner hasn’t allowed you to add walk-ins.'), true)
      const extra = unknownField(body, ['phone', 'at'])
      if (extra) return (await fail(400, 'UNKNOWN_FIELD', `'${extra}' is not a field of this request`, { field: extra }), true)
      const noNumber = body?.phone == null || body.phone === ''
      if (noNumber && this.beforeSwitch) return (await fail(400, 'VALIDATION_FAILED', 'Some fields are not valid', { phone: 'must not be blank' }), true)
      if (!noNumber && !mockPhone(body?.phone)) return (await fail(400, 'INVALID_PHONE', 'Enter a valid 10-digit mobile number.'), true)
      const base = this.basePrices()
      if (!base) return (await fail(500, 'INTERNAL_ERROR', 'Something went wrong on our side.'), true)
      return (await ok(200, { ...this.pricedFor(base, body?.phone, me.plan), ...(this.beforeSwitch ? {} : { loyaltyCounts: this.counts(me.plan) }) }), true)
    }

    // ---------- a customer's loyalty (api.md §4.4) ----------
    const customer = /^\/salon\/customers\/([^/]+)\/loyalty$/.exec(p)
    if (customer && method === 'GET') {
      if (me.role === 'BARBER') return (await fail(403, 'NOT_ALLOWED', 'This is for the owner and helpers.'), true)
      if (!includes(me.plan, 'PRO')) return (await planFeature(fail), true)
      const c = this.customers[decodeURIComponent(customer[1])] ?? { countsForLoyalty: true, count: 0, reward: null, given: 0 }
      const off = this.beforeSwitch ? {} : { off: this.offUntil !== null }
      if (!c.countsForLoyalty) return (await ok(200, { countsForLoyalty: false, count: null, every: null, percent: null, reward: null, given: null, countedSince: null, ...off }), true)
      if (this.offUntil !== null) {
        return (await ok(200, { countsForLoyalty: true, count: null, every: null, percent: null, reward: this.lastDay() ? this.due(c.reward) : null, given: c.given, countedSince: null, off: true }), true)
      }
      return (await ok(200, {
        countsForLoyalty: true, count: c.count, every: this.loyalty.every, percent: this.loyalty.percent, reward: c.reward != null ? { percent: c.reward } : null, given: c.given,
        ...(c.countedSince !== undefined ? { countedSince: c.countedSince } : {}), ...off,
      }), true)
    }

    // ---------- "Did my offer work?" (api.md §5) ----------
    if (p === '/salon/offers/results' && method === 'GET') {
      if (me.role === 'BARBER') return (await fail(403, 'NOT_ALLOWED', 'This is for the owner and helpers.'), true)
      if (!includes(me.plan, 'PRO')) return (await planFeature(fail), true)
      const ids = (url.searchParams.get('ids') ?? '').split(',').filter(Boolean)
      if (ids.length < 1 || ids.length > 30) return (await fail(400, 'VALIDATION_FAILED', 'Ask for 1 to 30 offers.', { ids: 'from 1 to 30' }), true)
      this.resultReads.push(ids)
      return (await ok(200, { results: ids.filter((id) => this.results[id]).map((id) => ({ offerId: id, ...this.results[id] })) }), true)
    }
    const result = /^\/salon\/offers\/([^/]+)\/result$/.exec(p)
    if (result && method === 'GET') {
      if (me.role === 'BARBER') return (await fail(403, 'NOT_ALLOWED', 'This is for the owner and helpers.'), true)
      if (!includes(me.plan, 'PRO')) return (await planFeature(fail), true)
      const r = this.results[decodeURIComponent(result[1])]
      if (!r) return (await fail(409, 'WRONG_STATUS', 'This offer hasn’t ended yet.', { status: 'RUNNING' }), true)
      return (await ok(200, { ...r }), true)
    }

    // ---------- priority support (api.md §6) ----------
    if (p === '/help/callback' && (method === 'GET' || method === 'POST')) {
      // None waiting: JSON null (200)
      if (method === 'GET') return (await ok(200, this.callback ? { ...this.callback } : null), true)
      const extra = unknownField(body, [])
      if (extra) return (await fail(400, 'UNKNOWN_FIELD', `'${extra}' is not a field of this request`, { field: extra }), true)
      if (me.role !== 'OWNER') return (await fail(403, 'OWNER_ONLY', 'Only the salon owner can do this.'), true)
      if (!includes(me.plan, 'PRO')) return (await planFeature(fail), true)
      if (this.callback) return (await fail(409, 'CALLBACK_WAITING', 'We will call you back soon.', { ...this.callback }), true)
      if (this.callbackRefusal) {
        const r = this.callbackRefusal
        this.callbackRefusal = null
        return (await fail(r.status, r.code, r.code === 'TOO_MANY_TICKETS' ? 'You have sent many requests. Please try again later.' : 'Add and verify your email first.'), true)
      }
      const now = this.now()
      const h = istHour(now)
      this.callback = { askedAt: new Date(now).toISOString(), phone: this.callbackPhone, inCallHours: h >= 10 && h < 19 }
      return (await ok(201, { ...this.callback }), true)
    }
    return false
  }
}
