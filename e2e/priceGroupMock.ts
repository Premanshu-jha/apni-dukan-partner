import './clock'   // the fixed clock first

/**
 * The fake backend's price groups, as the real one works them out (backend feat/city-and-profile-2026-12, 9d3b7792:
 * CommonService, PriceGroupRule, PriceGroupState, PriceGroupDesk, PriceSuggestions; the ranges are everywhere's of V298).
 */
type Group = 'POCKET' | 'MID' | 'HIGHER'
type Json = Record<string, unknown>
interface Service {
  id: string
  name: string
  durationMinutes: number
  pricePaise: number
  priceIsFrom: boolean
  active: boolean
}
const ORDER: Group[] = ['POCKET', 'MID', 'HIGHER']
const DAY = 86_400_000

/** In CommonService's order: [name in our list, mid from, higher from], in rupees. */
const RANGES = {
  MENS_HAIRCUT: ['Haircut', 200, 500],
  WOMENS_HAIRCUT: ["Women's haircut", 400, 1000],
  BEARD_TRIM: ['Beard trim', 150, 250],
  THREADING: ['Eyebrow threading', 50, 100],
  CLEAN_UP: ['Face clean-up', 500, 1000],
  FACIAL: ['Facial', 1000, 2500],
  MASSAGE: ['Body massage, 60 minutes', 1500, 3000],
} as const
type Common = keyof typeof RANGES
const COUNTS: Record<string, Common[]> = {
  MENS_SALON: ['MENS_HAIRCUT', 'BEARD_TRIM', 'FACIAL'],
  BEAUTY_PARLOUR: ['WOMENS_HAIRCUT', 'THREADING', 'CLEAN_UP', 'FACIAL'],
  SPA_WELLNESS: ['MASSAGE', 'FACIAL'],
  UNISEX_SALON: ['MENS_HAIRCUT', 'WOMENS_HAIRCUT', 'BEARD_TRIM', 'THREADING', 'CLEAN_UP', 'FACIAL'],
}
const plain = (s: string) => s.trim().replace(/[’‘`]/g, "'").toLowerCase()

/** CommonService.recognise: by the exact name in our list ("Threading" as it was called before); never guessed at. */
function recognise(s: Service, kind: string | null): Common | null {
  for (const [key, [name]] of Object.entries(RANGES) as [Common, readonly [string, number, number]][]) {
    const same = plain(s.name) === plain(name) || (key === 'THREADING' && plain(s.name) === 'threading')
    if (same && (key !== 'MASSAGE' || s.durationMinutes === 60)) return key === 'MENS_HAIRCUT' && kind === 'BEAUTY_PARLOUR' ? 'WOMENS_HAIRCUT' : key
  }
  return null
}

export interface Suggestion {
  id: string
  serviceId: string
  oldPaise: number
  newPaise: number
  answered?: boolean
}

/** A live salon's group over time; a test sets it to be in or past its first 7 days, or on its way. */
export interface GroupState {
  group: Group | null
  followsUntil: number
  next?: Group | null
  nextSince?: number
  levelCard?: boolean
}

export class PriceGroups {
  state: GroupState | null = null
  suggestions: Suggestion[] = []
  note: { words: string; at: string; answer: 'RIGHT' | 'CORRECTED' | null; reason: string | null } | null = null
  /** An older backend: no such call (404) */
  missing = false
  /** Answers 503 this many times */
  busy = 0

  constructor(
    private services: () => Service[],
    private shop: () => Json | null,
  ) {}

  /** PriceGroupRule.of */
  rule() {
    const kind = (this.shop()?.category as string | null) ?? null
    const its = this.services().filter((s) => s.active && s.pricePaise > 0)
    const counted: { service: Common; s: Service; group: Group }[] = []
    const missing: Common[] = []
    // Those it has only with a "from" price, which doesn't count
    const from: Service[] = []
    for (const c of COUNTS[kind ?? 'UNISEX_SALON'] ?? COUNTS.UNISEX_SALON) {
      const [name, mid, higher] = RANGES[c]
      let found = its.filter((s) => recognise(s, kind) === c).sort((a, b) => Number(plain(a.name) !== plain(name)) - Number(plain(b.name) !== plain(name)) || a.pricePaise - b.pricePaise)
      const all = found
      found = all.filter((s) => !s.priceIsFrom)
      if (!all.length) missing.push(c)
      else if (!found.length) from.push(all[0])
      if (c === 'THREADING') found = found.slice(0, 1)
      for (const s of found) counted.push({ service: c, s, group: s.pricePaise < mid * 100 ? 'POCKET' : s.pricePaise < higher * 100 ? 'MID' : 'HIGHER' })
    }
    const enough = counted.length >= 2 || counted.some((c) => c.service === 'MENS_HAIRCUT' || c.service === 'MASSAGE')
    const groups = counted.map((c) => c.group).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))
    return { group: enough ? groups[Math.floor((groups.length - 1) / 2)] : null, counted, missing, from }
  }

  /** SalonPriceGroups.changed, after each saved change of a live salon (PriceGroupState.with) */
  changed(now = Date.now()) {
    if (this.shop()?.status !== 'APPROVED') return
    const says = this.rule().group
    if (!this.state) this.state = { group: says, followsUntil: now + 7 * DAY }
    const s = this.state
    if (says === s.group) this.state = { ...s, next: undefined, nextSince: undefined }
    else if (now < s.followsUntil || s.group === null) this.state = { ...s, group: says, next: undefined, nextSince: undefined }
    else if (s.nextSince === undefined || s.next !== says) this.state = { ...s, next: says, nextSince: now }
  }

  /** PriceGroupDesk.view */
  view(now = Date.now()): Json {
    const live = this.shop()?.status === 'APPROVED'
    if (live && !this.state) this.changed(now)
    const rule = this.rule()
    const group = live && this.state ? this.state.group : rule.group
    const moves = live && this.state?.nextSince !== undefined ? this.state.nextSince + 30 * DAY + 3_600_000 : null
    const named = (id: string) => this.services().find((s) => s.id === id)
    return {
      now: group,
      live,
      counted: rule.counted.map(({ service, s, group: g }) => ({
        serviceId: s.id, serviceName: s.name, pricePaise: s.pricePaise, priceIsFrom: s.priceIsFrom, group: g,
        ranges: { midFromPaise: RANGES[service][1] * 100, higherFromPaise: RANGES[service][2] * 100 },
      })),
      next: moves === null ? null : { group: this.state!.next ?? null, on: new Date(moves + 5.5 * 3_600_000).toISOString().slice(0, 10) },
      missing: rule.missing.map((c) => RANGES[c][0]),
      fromPrices: rule.from.map((s) => ({ serviceId: s.id, serviceName: s.name, pricePaise: s.pricePaise })),
      bridalOnly: group === null && rule.counted.length === 0 && rule.from.length === 0 && this.services().some((s) => s.active && ((s as unknown as { icon?: string }).icon === 'BRIDAL' || /bridal/i.test(s.name))),
      correctsUntil: live && this.state && now < this.state.followsUntil ? new Date(this.state.followsUntil).toISOString() : null,
      levelsGone: live && Boolean(this.state?.levelCard),
      // Open while the price is still the one we asked about
      suggestions: this.suggestions.filter((x) => !x.answered && named(x.serviceId)?.active && named(x.serviceId)?.pricePaise === x.oldPaise)
        .map((x) => ({ id: x.id, serviceId: x.serviceId, serviceName: named(x.serviceId)!.name, pricePaise: x.oldPaise, suggestedPaise: x.newPaise })),
      note: this.note,
    }
  }

  /** SalonPriceGroupController; null: not one of its calls. `[status, body]`, or a failure as [status, code, message, details]. */
  call(method: string, path: string, body: Json | undefined, role: string): { status: number; body?: unknown; error?: [string, string, Json?] } | null {
    const answer = /^\/salon\/price-suggestions\/([^/]+)\/answer$/.exec(path)
    if (!path.startsWith('/salon/price-group') && !answer) return null
    if (this.missing) return { status: 404, error: ['NOT_FOUND', 'No such page.'] }
    if (this.busy > 0) {
      this.busy--
      return { status: 503, error: ['SERVICE_BUSY', "We're having a short problem. Try again in a few seconds."] }
    }
    if (!this.shop()) return { status: 404, error: ['NO_SHOP', "You haven't registered or joined a shop yet."] }
    if (role !== 'OWNER') return { status: 403, error: ['OWNER_ONLY', 'Only the salon owner can see this.'] }
    const unknown = (known: string[]) => Object.keys(body ?? {}).find((k) => !known.includes(k))
    const field = (f: string) => ({ status: 400, error: ['UNKNOWN_FIELD', `'${f}' is not a field of this request`, { field: f }] as [string, string, Json] })
    if (method === 'GET' && path === '/salon/price-group') return { status: 200, body: this.view() }
    if (method === 'PUT' && path === '/salon/price-group/note') {
      const extra = unknown(['words'])
      if (extra) return field(extra)
      const words = String(body?.words ?? '').trim()
      if (words.length < 2 || words.length > 500) return { status: 400, error: ['VALIDATION_FAILED', 'Some fields are not valid', { words: 'must be 2 to 500 characters' }] }
      this.note = { words, at: new Date().toISOString(), answer: null, reason: null }
      return { status: 200, body: this.view() }
    }
    if (method === 'POST' && path === '/salon/price-group/levels-gone-seen') {
      if (this.state) this.state = { ...this.state, levelCard: false }
      return { status: 204 }
    }
    if (method === 'POST' && answer) {
      const extra = unknown(['yes'])
      if (extra) return field(extra)
      const s = this.suggestions.find((x) => x.id === answer[1])
      if (!s) return { status: 404, error: ['SUGGESTION_NOT_FOUND', 'No such question.'] }
      const service = this.services().find((x) => x.id === s.serviceId)
      if (s.answered || !service?.active || service.pricePaise !== s.oldPaise) return { status: 409, error: ['SUGGESTION_OVER', 'This question is answered already.'] }
      s.answered = true
      if (body?.yes) {
        Object.assign(service, { pricePaise: s.newPaise, version: ((service as unknown as { version: number }).version ?? 0) + 1 })
        this.changed()
      }
      return { status: 200, body: this.view() }
    }
    return { status: 404, error: ['NOT_FOUND', 'No such page.'] }
  }
}
