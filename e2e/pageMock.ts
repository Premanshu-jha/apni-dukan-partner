import './clock'   // the fixed clock first

/**
 * The fake backend's "Your salon's page", "Our work" and the number customers can call, as the real one answers them (backend
 * feat/city-and-profile-2026-12, ab08df94: SalonPages, WorkPhotos, PageChecks, PageText, SalonPublicNumbers, PublicNumberRule).
 * What our team or the check decides is done by a test, by hand: `passWords`, `refuseWords`, `photo(...)`, `hideWomen`.
 */
type Json = Record<string, unknown>
type Answer = { status: number; body?: unknown; error?: [string, string, Json?]; headers?: Record<string, string> }
interface Service {
  id: string
  name: string
  active: boolean
  durationMinutes: number
  pricePaise: number
  priceIsFrom: boolean
  icon?: string | null
}
interface Person {
  id: string
  name: string
  active: boolean
  serviceIds: string[]
  hours: unknown[]
  photoFileId: string | null
  bestAt?: string[]
}
export interface MockPhoto {
  id: string
  fileId: string
  serviceId: string
  state: 'CHECKING' | 'ON' | 'REFUSED' | 'HIDDEN'
  reason: string | null
  hiddenFor: 'PERSON' | 'UNDER_18' | 'NOT_RIGHT' | null
  reply: string | null
  repliedAt: string | null
  /** He asked our team about its refusal already */
  asked?: boolean
  /** Locked away: no address any more */
  locked?: boolean
}
interface World {
  shop: () => Json | null
  services: () => Service[]
  staff: () => Person[]
  phone: () => string
  files: () => { id?: unknown; purpose?: unknown }[]
  inside: () => string[]
  hours: () => { weekday: number; open: string; close: string }[]
  group: () => unknown
}

const TICKS = ['WOMEN_ONLY', 'WOMEN_ROOM', 'AC', 'PARKING', 'CHILDREN', 'NO_STEPS']
const letters = (s: string) => [...s].length
const err = (status: number, code: string, message: string, details: Json = {}, headers?: Record<string, string>): Answer => ({ status, error: [code, message, details], headers })
const invalid = (field: string, why: string) => err(400, 'VALIDATION_FAILED', 'Some fields are not valid', { [field]: why })

export class SalonPageMock {
  version = 0
  readyLine: string | null = null
  ownWords: string | null = null
  newWords: { words: string; state: 'CHECKING' | 'REFUSED'; reason: string | null } | null = null
  knownFor: string[] = []
  ticks: string[] = []
  women: { ids: string[]; hidden: boolean; stopped: boolean; offBecause: string | null; reply: string | null; repliedAt: string | null } = { ids: [], hidden: false, stopped: false, offBecause: null, reply: null, repliedAt: null }
  landmark: string | null = null
  photos: MockPhoto[] = []
  /** PageChecks.requireAllowed: its refusals, set by a test */
  checks: 'ON' | 'OFF' | 'STOPPED' | 'DAY' | 'MONTH' = 'ON'
  /** Words refused in the last 30 days, with the reason */
  refusedWords = new Map<string, string>()
  /** The next work photo sent is refused outright: looked at before (409 CARD_REFUSED) */
  refuseNextPhoto: string | null = null
  /** An older backend: no such calls (404) */
  missing = false
  /** Answers 503 this many times */
  busy = 0
  /** What the page's photos show, by file; a test may give real pictures */
  pictures = new Map<string, string>()

  /** Which number customers can call; null: never said (as for a salon just registered). Answered long ago in most tests */
  number: { same: boolean; number: string | null; landline: boolean; next: string | null; nextLandline: boolean; refused: boolean } | null = { same: true, number: null, landline: false, next: null, nextLandline: false, refused: false }
  /** The policy that says customers see the number, agreed to by the owner */
  agreed = true
  /** NumberNeeded: NOBODY (that policy isn't in force), NEW_SALONS until `everybodyFrom`, then EVERYBODY */
  who: 'NOBODY' | 'NEW_SALONS' | 'EVERYBODY' = 'NOBODY'
  everybodyFrom: string | null = null
  /** The salon was live before that policy (salon_number_grace) */
  liveBefore = false
  takenBack = false
  /** Who is signed in, as somebody under Staff */
  me: string | null = null
  /** What our team took off (words near the door) */
  landmarksOff: string[] = []
  codesSent: string[] = []
  tooManyCodes: number | null = null
  /** Landlines asked for today: the fourth is refused (LANDLINES_A_DAY) */
  landlines = 0
  private n = 0

  constructor(private w: World) {}

  private approvedOnce() {
    const s = this.w.shop()
    return s?.status === 'APPROVED' || Boolean(s?.addressLocked)
  }
  private url(file: string | null | undefined) {
    return file ? (this.pictures.get(file) ?? 'http://api.test/blob.png') : null
  }

  // ---------- what our team and the check do ----------
  passWords() {
    this.ownWords = this.newWords!.words
    this.readyLine = null
    this.newWords = null
    this.version++
  }
  refuseWords(reason: string) {
    this.refusedWords.set(this.newWords!.words, reason)
    this.newWords = { ...this.newWords!, state: 'REFUSED', reason }
    this.version++
  }
  hideWomen() {
    this.women = { ...this.women, hidden: true, reply: null, repliedAt: null }
    this.version++
  }
  photo(at: number, change: Partial<MockPhoto>) {
    Object.assign(this.photos[at], change)
  }
  /** SalonShopChanges: a service or a person switched off leaves the page by itself. */
  changed() {
    this.knownFor = this.knownFor.filter((id) => this.w.services().find((s) => s.id === id)?.active)
    const off = this.women.ids.filter((id) => !this.w.staff().find((s) => s.id === id)?.active)
    if (off.length) {
      const ids = this.women.ids.filter((id) => !off.includes(id))
      this.women = { ...this.women, ids, offBecause: ids.length ? null : (this.w.staff().find((s) => s.id === off.at(-1))?.name ?? null) }
      this.version++
    }
  }

  /** SalonPages.notAWoman: her profile has another name; whether she was ticked */
  renamed(id: string): boolean {
    if (!this.women.ids.includes(id)) return false
    this.women = { ...this.women, ids: this.women.ids.filter((x) => x !== id), offBecause: null }
    this.version++
    return true
  }
  /** A service with a new name: one for children takes its photos off the page; how many */
  nowForChildren(service: string): number {
    if (!this.forChildren(service)) return 0
    const before = this.photos.length
    this.photos = this.photos.filter((p) => p.serviceId !== service)
    return before - this.photos.length
  }

  // ---------- views ----------
  private canTick() {
    return TICKS.filter((t) => t !== 'WOMEN_ONLY' || this.w.shop()?.category !== 'MENS_SALON')
  }
  page(): Json {
    this.changed()
    const w = this.women
    return {
      version: this.version,
      readyLine: this.readyLine,
      ownWords: this.ownWords,
      newWords: this.newWords && { ...this.newWords, waitsForApproval: this.newWords.state === 'CHECKING' && !this.approvedOnce() },
      knownFor: this.knownFor,
      goodToKnow: TICKS.filter((t) => this.ticks.includes(t) && this.canTick().includes(t)),
      canTick: this.canTick(),
      womenStaff: { state: w.stopped ? 'STOPPED' : w.hidden ? 'HIDDEN' : w.ids.length ? 'ON' : 'OFF', staffIds: w.ids, offBecause: w.offBecause, reply: w.reply, repliedAt: w.repliedAt },
      landmark: this.landmark,
    }
  }
  work(): Json {
    return {
      max: 12,
      photos: this.photos.map((p) => ({
        id: p.id, url: p.locked ? null : this.url(p.fileId), smallUrl: null, serviceId: p.serviceId, state: p.state, reason: p.reason, hiddenFor: p.hiddenFor,
        canReply: p.state === 'HIDDEN' || (p.state === 'REFUSED' && !p.asked && !p.locked), reply: p.reply, repliedAt: p.repliedAt,
      })),
    }
  }
  /** Shown as "Woman" to customers now */
  isWoman(id: unknown) {
    return !this.women.hidden && !this.women.stopped && this.women.ids.includes(id as string)
  }
  /** SalonChecksDesk.takeNumberOff: she wrote to us that she wants none */
  takeNumberOff() {
    this.number = null
    this.takenBack = true
  }
  private settled() {
    return this.number !== null && (this.number.same || this.number.number !== null)
  }
  numberView(): Json {
    const a = this.number
    const settled = this.settled()
    const shown = settled && this.agreed && this.who !== 'NOBODY'
    const missing = this.who === 'EVERYBODY' || (this.who === 'NEW_SALONS' && !this.liveBefore)
    const stopped = !shown && missing
    const stopsOn = shown || stopped || this.who === 'EVERYBODY' || this.who === 'NOBODY' ? null : this.everybodyFrom
    return {
      needsAnswer: !settled,
      sameAsSignIn: a?.same ?? false,
      number: settled ? (a!.same ? this.w.phone() : a!.number) : null,
      landline: a?.landline ?? false,
      waiting: a?.next ? { number: a.next, landline: a.nextLandline } : null,
      refused: a?.refused ?? false,
      signInNumber: this.w.phone(),
      shown,
      bookings: stopped ? 'STOPPED' : stopsOn ? 'STOP_ON_A_DAY' : 'ON',
      stopsOn,
      takenBack: this.takenBack && this.number === null,
    }
  }
  /** GET /salons/{id} and its services, as far as the partner app draws them, with fields it doesn't know left out. */
  asCustomer(): Json {
    const s = this.w.shop()!
    const live = this.approvedOnce()
    const services = this.w.services().filter((x) => x.active && this.w.staff().some((p) => p.active && p.serviceIds.includes(x.id)))
    const byId = (id: string) => services.find((x) => x.id === id)
    const words = !live && this.newWords?.state === 'CHECKING' ? this.newWords.words : this.ownWords
    const women = this.women.hidden || this.women.stopped ? [] : this.women.ids
    return {
      salon: {
        id: s.id, name: s.name, addressLine: s.addressLine, area: s.area, city: s.city, pincode: s.pincode,
        photoUrl: this.url(s.shopPhotoFileId as string | null), insidePhotoUrls: this.w.inside().slice(0, 3).map((x) => this.url(x)),
        photoSmallUrl: null, insidePhotoSmallUrls: this.w.inside().slice(0, 3).map(() => null),
        category: s.category ?? null, brand: null, rating: { count: 0, average: null, tags: [] }, hours: this.w.hours(), closedDates: [],
        priceGroup: this.w.group() ?? null, publicPhone: this.numberView().shown ? this.numberView().number : null, landmark: this.landmark,
        says: words ? { readyLine: null, ownWords: words } : this.readyLine ? { readyLine: this.readyLine, ownWords: null } : null,
        knownFor: this.knownFor.flatMap((id) => (byId(id) ? [{ serviceId: id, name: byId(id)!.name, icon: byId(id)!.icon ?? null }] : [])),
        goodToKnow: [...(women.length ? ['WOMEN_STAFF'] : []), ...(this.page().goodToKnow as string[])],
        people: this.w.staff().filter((p) => p.active && p.serviceIds.length && p.hours.length).map((p) => ({
          id: p.id, name: p.name, photoUrl: this.url(p.photoFileId), bestAt: (p.bestAt ?? []).flatMap((id) => (byId(id) ? [{ serviceId: id, name: byId(id)!.name }] : [])), freeThatDay: null, woman: women.includes(p.id),
        })),
        workPhotos: this.photos.filter((p) => p.state === 'ON' || (!live && p.state === 'CHECKING')).map((p) => ({ id: p.id, url: this.url(p.fileId), smallUrl: null, serviceName: byId(p.serviceId)?.name ?? null })),
      },
      services: services.map((x) => ({ id: x.id, name: x.name, durationMinutes: x.durationMinutes, pricePaise: x.pricePaise, priceIsFrom: x.priceIsFrom, offerPricePaise: null, icon: x.icon ?? null, offerPrice: null })),
    }
  }

  // ---------- the calls ----------
  /** PageText.clean: null for nothing; an answer when it is refused. */
  private text(field: string, most: number, prices: boolean, typed: unknown): string | null | Answer {
    const s = String(typed ?? '').trim().replace(/\s+/g, ' ')
    if (!s) return null
    const refused = (reason: string, message: string) => err(400, 'PAGE_TEXT_REFUSED', message, { field, reason })
    if (/\p{Nd}(?:[ ().+-]{0,2}\p{Nd}){5,}/u.test(s)) return refused('PHONE', 'Take out the phone number.')
    if (/https?:|www\.|\.(com|in|net|org)\b/i.test(s)) return refused('LINK', 'Take out the link.')
    if (!prices && /₹|\brs\.?\s*\d|\d+\s*%/i.test(s)) return refused('PRICE', 'Take out the price. Customers see your prices on your page.')
    if (letters(s) < 2 || letters(s) > most) return invalid(field, `must be 2 to ${most} characters`)
    return s
  }
  private allowed(): Answer | null {
    if (this.checks === 'OFF') return err(409, 'CARD_CHECK_OFF', "Your own photos and words can't be added right now. Try again later.")
    if (this.checks === 'STOPPED') return err(409, 'CARD_OWN_STOPPED', "Some of your photos or words couldn't be used, so our team has to look first. Please write to us.")
    if (this.checks === 'DAY') return err(429, 'CARD_CHECKS_LIMIT', 'You added many photos and words today. Try again tomorrow.', { per: 'DAY' })
    if (this.checks === 'MONTH') return err(429, 'CARD_CHECKS_LIMIT', 'You added many photos and words this month. Try again later.', { per: 'MONTH' })
    return null
  }

  /** null: not one of these calls. */
  call(method: string, path: string, body: Json = {}, role: string): Answer | null {
    if (!/^\/salon\/(page|public-number)(\/|$)/.test(path)) return null
    if (this.missing) return err(404, 'NOT_FOUND', 'No such page.')
    if (this.busy > 0) {
      this.busy--
      return err(503, 'SERVICE_BUSY', "We're having a short problem. Try again in a few seconds.", {}, { 'Retry-After': '1' })
    }
    // For anybody who works here, about themselves (`me`: her own name under Staff)
    if (path === '/salon/page/shown-as-woman') {
      if (method === 'DELETE') this.women = { ...this.women, ids: this.women.ids.filter((id) => id !== this.me), offBecause: null }
      return { status: 200, body: { shown: this.me !== null && this.isWoman(this.me), salonName: this.w.shop()?.name } }
    }
    if (role !== 'OWNER') return err(403, 'OWNER_ONLY', 'Only the salon owner can do this.')
    const key = `${method} ${path}`
    const fields: Record<string, string[]> = {
      'PUT /salon/page/says': ['version', 'readyLine', 'ownWords'],
      'PUT /salon/page/known-for': ['version', 'serviceIds'],
      'PUT /salon/page/good-to-know': ['version', 'goodToKnow', 'womenStaff'],
      'PUT /salon/page/landmark': ['version', 'landmark'],
      'POST /salon/page/women-staff/reply': ['words'],
      'POST /salon/page/photos': ['photos', 'agreed'],
      'PUT /salon/public-number': ['sameAsSignIn', 'number', 'landline'],
      'POST /salon/public-number/confirm': ['code'],
    }
    const unknown = fields[key] && Object.keys(body ?? {}).find((k) => !fields[key].includes(k))
    if (unknown) return err(400, 'UNKNOWN_FIELD', `'${unknown}' is not a field of this request`, { field: unknown })
    if (path.startsWith('/salon/public-number')) return this.numberCall(key, body)
    if (path.startsWith('/salon/page/photos')) return this.photoCall(method, path, body)
    const saved = (): Answer => ({ status: 200, body: this.page() })
    if (key === 'GET /salon/page') return saved()
    if (key === 'GET /salon/page/as-customer') return { status: 200, body: this.asCustomer() }
    if (key === 'POST /salon/page/women-staff/reply') {
      if (!this.women.hidden) return err(409, 'NOTHING_HIDDEN', "This isn't hidden any more.")
      this.women = { ...this.women, reply: String(body.words).trim(), repliedAt: new Date().toISOString() }
      return saved()
    }
    if (!fields[key]) return err(404, 'NOT_FOUND', 'No such page.')
    const stale = () => (body.version === this.version ? null : err(409, 'PAGE_CHANGED', 'This changed meanwhile. Look at it again, then save.'))
    if (key === 'PUT /salon/page/says') {
      const words = this.text('ownWords', 80, false, body.ownWords)
      if (words !== null && typeof words === 'object') return words
      if (body.readyLine && !/^ready[1-5]$/.test(String(body.readyLine))) return invalid('readyLine', "isn't one of the ready lines")
      if (body.readyLine && words) return invalid('ownWords', 'send a ready line or your own words, not both')
      if (words && this.newWords?.state === 'CHECKING' && this.newWords.words === words) return saved()
      const old = stale()
      if (old) return old
      if (words && words !== this.ownWords) {
        const before = this.refusedWords.get(words)
        if (before) return err(409, 'CARD_REFUSED', "We checked these words already and can't use them. Write others.", { part: 'WORDS', reason: before })
        const no = this.allowed()
        if (no) return no
        this.newWords = { words, state: 'CHECKING', reason: null }
      } else {
        this.readyLine = (body.readyLine as string) ?? null
        this.ownWords = words
        this.newWords = null
      }
      this.version++
      return saved()
    }
    if (key === 'PUT /salon/page/landmark') {
      const landmark = this.text('landmark', 60, true, body.landmark)
      if (landmark !== null && typeof landmark === 'object') return landmark
      const old = stale()
      if (old) return old
      if (landmark && this.landmarksOff.includes(landmark)) return err(409, 'LANDMARK_TAKEN_OFF', 'Our team took these words off. Write what is near your door.')
      this.landmark = landmark
      this.version++
      return saved()
    }
    const old = stale()
    if (old) return old
    if (key === 'PUT /salon/page/known-for') {
      const ids = body.serviceIds as string[]
      if (ids.length > 3) return invalid('serviceIds', 'size must be between 0 and 3')
      if (new Set(ids).size < ids.length) return invalid('serviceIds', 'has a service twice')
      const gone = ids.find((id) => !this.w.services().find((s) => s.id === id)?.active)
      if (gone) return invalid('serviceIds', `has a service that doesn't exist in this salon or is switched off: ${gone}`)
      this.knownFor = ids
      this.version++
      return saved()
    }
    // good-to-know: the ticks and who is a woman, in one save
    const ticks = body.goodToKnow as string[]
    const wrong = ticks.find((t) => !this.canTick().includes(t) && !this.ticks.includes(t))
    if (wrong) return invalid('goodToKnow', `has one that isn't for this salon: ${wrong}`)
    const women = body.womenStaff as { staffIds: string[]; saidYes?: boolean } | null
    if (women && [...women.staffIds].sort().join() !== [...this.women.ids].sort().join()) {
      if (this.women.hidden) return err(409, 'WOMEN_STAFF_HIDDEN', 'This is hidden while our team looks at it. You can change it after that.')
      if (this.women.stopped) return err(409, 'WOMEN_STAFF_STOPPED', 'Our team took this off. Please write to us.')
      if (women.staffIds.some((id) => !this.w.staff().find((s) => s.id === id)?.active)) return invalid('womenStaff.staffIds', "has somebody who isn't in this salon or is switched off")
      if (women.saidYes !== true && women.staffIds.some((id) => !this.women.ids.includes(id))) return invalid('womenStaff.saidYes', 'each of them must have said yes to customers seeing it')
      this.women = { ...this.women, ids: women.staffIds, offBecause: null }
    }
    this.ticks = ticks
    this.version++
    return saved()
  }

  /** WorkPhotos.FOR_CHILDREN */
  private forChildren(id: string) {
    return /\b(kids?|child|children)\b/i.test(this.w.services().find((s) => s.id === id)?.name ?? '')
  }
  private photoCall(method: string, path: string, body: Json): Answer {
    const all = (): Answer => ({ status: 200, body: this.work() })
    if (path === '/salon/page/photos') {
      if (method === 'GET') return all()
      if (method !== 'POST') return err(405, 'METHOD_NOT_ALLOWED', 'Not allowed.')
      if (body.agreed !== true) return invalid('agreed', 'must be ticked: his own work, everyone 18 or older, and they agreed')
      const fresh = (body.photos as { fileId: string; serviceId: string }[]).filter((p) => !this.photos.some((x) => x.fileId === p.fileId))
      if (!fresh.length) return all()
      if (this.photos.length + fresh.length > 12) return err(409, 'TOO_MANY_PHOTOS', '12 photos is the most. Remove one to add another.', { max: 12, have: this.photos.length })
      const no = this.allowed()
      if (no) return no
      for (const [index, p] of fresh.entries()) {
        if (!this.w.services().find((s) => s.id === p.serviceId)?.active) return invalid(`photos[${index}].serviceId`, "isn't an active service of this salon")
        if (this.forChildren(p.serviceId)) return err(409, 'NO_PHOTOS_OF_CHILDREN', "Photos of anyone under 18 can't be shown. Choose another service or photo.", { index })
        if (!this.w.files().some((f) => f.id === p.fileId && f.purpose === 'WORK_PHOTO')) return err(400, 'CARD_PICTURE_GONE', "This picture isn't here any more. Send it again.", { index })
        if (this.refuseNextPhoto) {
          const reason = this.refuseNextPhoto
          this.refuseNextPhoto = null
          return err(409, 'CARD_REFUSED', "This photo was looked at before and can't be used. Choose another one.", { part: 'PICTURE', index, reason })
        }
      }
      for (const p of fresh) this.photos.push({ id: `wp${++this.n}`, fileId: p.fileId, serviceId: p.serviceId, state: 'CHECKING', reason: null, hiddenFor: null, reply: null, repliedAt: null })
      this.version++
      return all()
    }
    const m = /^\/salon\/page\/photos\/([^/]+)(?:\/(service|first|reply))?$/.exec(path)
    const p = this.photos.find((x) => x.id === m?.[1])
    if (!m || !p) return err(404, 'PHOTO_NOT_FOUND', "This photo isn't there any more.")
    if (method === 'DELETE' && !m[2]) {
      this.photos = this.photos.filter((x) => x !== p)
      return all()
    }
    if (m[2] === 'service' && method === 'PUT') {
      if (!this.w.services().find((s) => s.id === body.serviceId)?.active) return invalid('serviceId', "isn't an active service of this salon")
      if (this.forChildren(String(body.serviceId))) return err(409, 'NO_PHOTOS_OF_CHILDREN', "Photos of anyone under 18 can't be shown. Choose another service or photo.", { index: 0 })
      p.serviceId = String(body.serviceId)
      return all()
    }
    if (m[2] === 'first' && method === 'POST') {
      this.photos = [p, ...this.photos.filter((x) => x !== p)]
      return all()
    }
    if (m[2] === 'reply' && method === 'POST') {
      if (p.state === 'HIDDEN') Object.assign(p, { reply: String(body.words).trim(), repliedAt: new Date().toISOString() })
      else if (p.state === 'REFUSED' && !p.asked && !p.locked) Object.assign(p, { state: 'CHECKING', asked: true, reply: String(body.words).trim(), repliedAt: new Date().toISOString() })
      else return err(409, 'NOTHING_TO_ANSWER', 'There is nothing to write to us about this photo now.')
      return all()
    }
    return err(405, 'METHOD_NOT_ALLOWED', 'Not allowed.')
  }

  private numberCall(key: string, body: Json): Answer {
    const view = (): Answer => ({ status: 200, body: this.numberView() })
    if (key === 'GET /salon/public-number') return view()
    if (key === 'PUT /salon/public-number') {
      const typed = String(body.number ?? '')
      if ((body.sameAsSignIn === true) === (typed.trim() !== '')) return invalid('number', 'send a number, or sameAsSignIn')
      const same = () => {
        this.number = { same: true, number: null, landline: false, next: null, nextLandline: false, refused: false }
        return view()
      }
      if (body.sameAsSignIn) return same()
      let digits = typed.replace(/\D/g, '')
      if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
      if (digits.startsWith('0')) digits = digits.slice(1)
      const landline = body.landline === true
      if (landline ? !/^[1-9]\d{9}$/.test(digits) : !/^[6-9]\d{9}$/.test(digits)) {
        return landline
          ? err(400, 'INVALID_PHONE', 'Enter the landline with its area code, like 040 2345 6789.')
          : err(400, 'INVALID_PHONE', 'Enter a 10-digit Indian mobile number')
      }
      const number = landline ? `0${digits}` : digits
      if (number === this.w.phone()) return same()
      if (this.number?.number === number && !this.number.next) return view()
      if (!landline) {
        if (this.tooManyCodes !== null) return err(429, 'TOO_MANY_CODES', 'Too many codes today. Try again later, or use the number you sign in with for now.', {}, { 'Retry-After': String(this.tooManyCodes) })
        this.codesSent.push(number)
      } else if (this.number?.next !== number && ++this.landlines > 3) {
        return err(429, 'TOO_MANY_REQUESTS', 'You changed your landline a few times today. Try again tomorrow, or use the number you sign in with for now.', {}, { 'Retry-After': '7200' })
      }
      this.number = { ...(this.number ?? { same: false, number: null, landline: false, refused: false }), next: number, nextLandline: landline, refused: false }
      return view()
    }
    if (key === 'POST /salon/public-number/confirm') {
      const a = this.number
      if (!a?.next || a.nextLandline) return err(409, 'NOTHING_TO_CONFIRM', 'No number waits for a code. Choose it again.')
      if (body.code !== '123456') return err(400, 'WRONG_CODE', 'That code is not correct', { attemptsLeft: 4 })
      this.number = { same: false, number: a.next, landline: false, next: null, nextLandline: false, refused: false }
      return view()
    }
    return err(404, 'NOT_FOUND', 'No such page.')
  }
}
