/*
 * The fake backend's salon cards (part C contract: GET/PUT/DELETE salon/cards, the on switch and the link preview;
 * part D: the third card, the ad to new people).
 */
import { deflateSync } from 'node:zlib'

type Json = Record<string, unknown>
export type MockCardKind = 'NEXT_VISIT' | 'BIRTHDAY' | 'NEW_PEOPLE'
export interface MockCard {
  design: number
  line: string | null
  words: string | null
  photoFileId: string | null
  madeWithAi: boolean
  showPhone: boolean
  link: Json | null
  services?: string[]
}
interface Kept {
  card: MockCard | null
  on: boolean
  takenOff: { at: string; reason: string } | null
  /** A new picture or new words waiting for their check (contract part 9) */
  next?: { card: MockCard; refused: { part: string; reason: string } | null; asked: boolean; on: boolean } | null
}

/** A made-up salon photo: a room of flat shapes, wide enough to carry a card. */
function photo(): string {
  const w = 600
  const h = 400
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const at = y * (w * 3 + 1) + 1 + x * 3
      const floor = y > h * 0.72
      const mirror = y > h * 0.2 && y < h * 0.62 && ((x > 50 && x < 190) || (x > 410 && x < 550))
      const chair = x > 250 && x < 350 && y > h * 0.45 && y < h * 0.82
      const [r, g, b] = chair ? [168, 50, 60] : mirror ? [220, 240, 248] : floor ? [96, 60, 40] : y < h * 0.14 ? [30, 100, 90] : [226, 208, 172]
      raw[at] = r
      raw[at + 1] = g
      raw[at + 2] = b
    }
  }
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc = (b: Buffer) => {
    let c = 0xffffffff
    for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type: string, data: Buffer) => {
    const out = Buffer.alloc(data.length + 12)
    out.writeUInt32BE(data.length, 0)
    out.write(type, 4, 'latin1')
    data.copy(out, 8)
    out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(w, 0)
  head.writeUInt32BE(h, 4)
  head.set([8, 2, 0, 0, 0], 8)
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
  return `data:image/png;base64,${png.toString('base64')}`
}
const PHOTO = photo()

const NEXT = [1, 2, 3, 4, 5]
const BIRTHDAY = [6, 7, 8, 9]
const NEW_PEOPLE = [20, 21]
const DESIGNS_OF: Record<MockCardKind, number[]> = { NEXT_VISIT: NEXT, BIRTHDAY, NEW_PEOPLE }
/** All his services at today's prices, in his order */
const PRICES = [
  ['s-cut', 'Haircut', 'HAIRCUT', 20000, false],
  ['s-beard', 'Beard trim', 'BEARD', 10000, false],
  ['s-colour', 'Hair colour', 'HAIR_COLOUR', 80000, true],
  ['s-shave', 'Shave', 'SHAVE', 8000, false],
].map(([id, name, icon, pricePaise, priceIsFrom]) => ({ id, name, icon, durationMinutes: 30, pricePaise, priceIsFrom }))

/** What a pasted link is, as the backend reads it (the text only). */
export function readLink(typed: string): { link: Json } | { reason: string } {
  let text = typed.trim()
  if (/^@?[a-z0-9._]{2,30}$/i.test(text) && !text.includes('..') && !/\.(com|in|be|ly)$/i.test(text))
    return { link: { site: 'INSTAGRAM', page: 'PAGE', url: `https://www.instagram.com/${text.replace('@', '')}/` } }
  if (/^http:/i.test(text)) return { reason: 'NOT_HTTPS' }
  if (!/^https:\/\//i.test(text)) text = `https://${text}`
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return { reason: 'NOT_A_LINK' }
  }
  const host = url.hostname.replace(/^(www|m)\./, '')
  if (['bit.ly', 'pin.it', 'lnkd.in'].includes(host)) return { reason: 'SHORT_LINK' }
  if (['wa.me', 'whatsapp.com', 'chat.whatsapp.com'].includes(host)) return { reason: 'WHATSAPP' }
  const site = host === 'youtube.com' || host === 'youtu.be' ? 'YOUTUBE' : host === 'instagram.com' ? 'INSTAGRAM' : host === 'facebook.com' ? 'FACEBOOK' : null
  if (!site) return { reason: 'NOT_SOCIAL' }
  if (url.pathname === '/') return { reason: 'NOT_THIS_PAGE' }
  const page = site === 'YOUTUBE' || url.pathname.startsWith('/reel/') ? 'VIDEO' : url.pathname.startsWith('/p/') ? 'POST' : 'PAGE'
  return { link: { site, page, url: url.toString() } }
}

export class MockCards {
  /** A backend from before the cards: every call 404 */
  missing = false
  salonKind = 'MEN'
  services = ['Haircut', 'Beard trim']
  bridal = false
  photos: { fileId: string; url: string; front: boolean }[] = [{ fileId: 'f-shop', url: PHOTO, front: true }]
  remindersOff = false
  /** Whether a new picture or new words can be sent; undefined: a backend from before own pictures */
  own: 'YES' | 'OFF' | 'STOPPED' | 'DAY_LIMIT' | 'MONTH_LIMIT' | undefined = 'YES'
  /** Words and pictures that were found fine once go at once */
  private fine = new Set<string>()
  /** Pictures and words that were refused: sent again, the same answer */
  private no = new Map<string, { part: string; reason: string }>()
  /** The check answers: fine, or refused with a reason */
  decide(kind: MockCardKind, refused: { part: 'PICTURE' | 'WORDS' | 'CARD'; reason: string } | null = null) {
    const kept = this.kept[kind]
    if (!kept.next) return
    const { card } = kept.next
    const sent = [card.design === 0 ? `p:${card.photoFileId}` : null, card.words ? `w:${card.words}` : null].filter((x): x is string => x !== null)
    if (refused) {
      kept.next.refused = refused
      sent.filter((x) => refused.part !== 'CARD' && x.startsWith(refused.part === 'WORDS' ? 'w:' : 'p:') && !this.fine.has(x)).forEach((x) => this.no.set(x, refused))
    } else {
      sent.forEach((x) => this.fine.add(x))
      this.kept[kind] = { card, on: kept.next.on, takenOff: null }
    }
  }
  /** The salon was never approved: what waits is looked at when it is live */
  afterApproval = false
  /** The GET fails (503) this many times */
  down = 0
  kept: Record<MockCardKind, Kept> = { NEXT_VISIT: { card: null, on: false, takenOff: null }, BIRTHDAY: { card: null, on: false, takenOff: null }, NEW_PEOPLE: { card: null, on: false, takenOff: null } }
  counts: Record<MockCardKind, Json> = {
    NEXT_VISIT: { shownTo: n(120), opened: n(10), openedLink: n(5), tappedCall: n(null), booked: n(5) },
    BIRTHDAY: { shownTo: n(30), opened: n(20), openedLink: null, tappedCall: null, booked: null },
    NEW_PEOPLE: { shownTo: n(120), opened: n(10), openedLink: n(5), tappedCall: n(null), booked: n(5) },
  }
  /** Part D, the ad to new people: paused or nobody bookable; enough saw it and few booked */
  adState: 'PAUSED' | 'NOT_BOOKABLE' | 'HIDDEN' | null = null
  fewPeople = true
  tryAnother = false
  /** The plan has Featured nearby (Pro, and the trial) */
  private pro = true
  /** Nobody at the salon does a service yet: the server lists no prices */
  nobodyDoes = false
  /** Haircut has an offer running: the server sends it beside the usual price */
  offered = false
  /** The bodies saved by PUT, newest last */
  saved: Json[] = []

  /** A card chosen before the test. */
  has(kind: MockCardKind, card: Partial<MockCard> = {}, on = true) {
    const birthday = kind === 'BIRTHDAY'
    const ad = kind === 'NEW_PEOPLE'
    this.kept[kind] = {
      card: { design: birthday ? 8 : ad ? 20 : 1, line: birthday ? 'YEAR' : ad ? 'NEW_HERE' : 'CHAIR', words: null, photoFileId: birthday ? null : 'f-shop', madeWithAi: false, showPhone: false, link: null, ...card },
      on,
      takenOff: null,
    }
  }

  view(sends: boolean, status: string): Json {
    return {
      sends,
      canChoose: sends,
      ...(this.own && { own: this.own }),
      prices: this.nobodyDoes ? [] : PRICES.map((p, i) => (this.offered && i === 0 ? { ...p, offer: { offerPricePaise: 16000, lowestPricePaise: 18000 } } : p)),
      cards: (['NEXT_VISIT', 'BIRTHDAY', 'NEW_PEOPLE'] as const).map((kind) => {
        const ad = kind === 'NEW_PEOPLE'
        const { card, on, takenOff, next } = this.kept[kind]
        const state = !card
          ? next
            ? next.refused
              ? 'REFUSED'
              : 'CHECKING'
            : 'NONE'
          : takenOff
            ? 'TAKEN_OFF'
            : !sends || (ad && !this.pro)
              ? 'PLAN'
              : !on
                ? 'OFF'
                : status === 'SUSPENDED'
                  ? 'OFF_THE_APP'
                  : status !== 'APPROVED'
                    ? 'NOT_LIVE'
                    : kind === 'NEXT_VISIT' && this.remindersOff
                      ? 'REMINDERS_OFF'
                      : ((ad && this.adState) || 'ON')
        return {
          kind,
          state,
          onSince: state === 'ON' ? '2026-11-18T06:30:00Z' : null,
          check: card ? 'OK' : null,
          takenOff,
          card: card && this.shown(card),
          next: next
            ? {
                state: next.refused ? 'REFUSED' : 'CHECKING',
                withOurTeam: next.asked,
                afterApproval: this.afterApproval,
                goesOn: next.on,
                refused: next.refused,
                canAsk: Boolean(next.refused) && !next.asked,
                since: '2026-12-23T06:30:00Z',
                card: this.shown(next.card),
              }
            : null,
          last30Days: card ? this.counts[kind] : null,
          ...(ad && { canChoose: this.pro, fewPeople: this.fewPeople, tryAnother: this.tryAnother }),
        }
      }),
      photos: this.photos,
      salonKind: this.salonKind,
      services: this.services,
      bridal: this.bridal,
    }
  }

  private shown(card: MockCard): Json {
    return { ...card, photoUrl: card.design === 0 ? PHOTO : (this.photos.find((p) => p.fileId === card.photoFileId)?.url ?? null), photoGone: false }
  }

  handle(method: string, path: string, body: Json, sends: boolean, status: string, sent: string[] = [], pro = sends): { status: number; json: unknown } {
    this.pro = pro
    const fail = (code: number, error: string, details: Json = {}) => ({ status: code, json: { code: error, message: error, details } })
    const ok = () => ({ status: 200, json: this.view(sends, status) })
    if (path === '/salon/cards' && method === 'GET') {
      if (this.down > 0) {
        this.down--
        return fail(500, 'INTERNAL_ERROR')
      }
      return ok()
    }
    if (path === '/salon/cards/link' && method === 'POST') {
      const read = readLink(String(body.link ?? ''))
      return 'link' in read ? { status: 200, json: read.link } : fail(400, 'CARD_LINK', { reason: read.reason })
    }
    const waiting = /^\/salon\/cards\/(NEXT_VISIT|BIRTHDAY|NEW_PEOPLE)\/next(\/ask)?$/.exec(path)
    if (waiting) {
      const kept = this.kept[waiting[1] as MockCardKind]
      if (method === 'DELETE' && !waiting[2]) {
        kept.next = null
        return ok()
      }
      if (method === 'POST' && waiting[2]) {
        if (!kept.next?.refused || kept.next.asked) return fail(409, 'NOTHING_REFUSED')
        kept.next = { ...kept.next, refused: null, asked: true }
        return ok()
      }
      return fail(404, 'NOT_FOUND')
    }
    const at = /^\/salon\/cards\/(NEXT_VISIT|BIRTHDAY|NEW_PEOPLE)(\/on|\/phone)?$/.exec(path)
    if (!at) return fail(404, 'NOT_FOUND')
    const kind = at[1] as MockCardKind
    const kept = this.kept[kind]
    if (method === 'DELETE') {
      this.kept[kind] = { card: null, on: false, takenOff: null }
      return ok()
    }
    if (method !== 'PUT') return fail(404, 'NOT_FOUND')
    if (at[2] === '/phone') {
      if (!kept.card) return fail(404, 'NO_CARD')
      const showPhone = body.showPhone === true
      kept.card = { ...kept.card, showPhone }
      if (kept.next) kept.next.card = { ...kept.next.card, showPhone }
      return ok()
    }
    if (at[2]) {
      if (!kept.card && kept.next) {
        kept.next.on = body.on === true
        return ok()
      }
      if (!kept.card) return fail(404, 'NO_CARD')
      if (body.on === true && (!sends || (kind === 'NEW_PEOPLE' && !pro))) return fail(409, 'PLAN_FEATURE')
      if (body.on === true && kept.takenOff) return fail(409, 'CARD_TAKEN_OFF')
      kept.on = body.on === true
      return ok()
    }
    if (!sends || (kind === 'NEW_PEOPLE' && !pro)) return fail(409, 'PLAN_FEATURE')
    const design = Number(body.design)
    if (design !== 0 && !DESIGNS_OF[kind].includes(design)) return fail(400, 'VALIDATION_FAILED', { design: 'not for this card' })
    const words = typeof body.words === 'string' ? body.words.trim() : ''
    if (words && body.line) return fail(400, 'VALIDATION_FAILED', { words: 'line or words, not both' })
    const chosen = design === 21 ? ((body.services as string[] | undefined) ?? []) : []
    if (design === 21 && (chosen.length < 1 || chosen.length > 3 || new Set(chosen).size !== chosen.length || chosen.some((id) => !PRICES.some((p) => p.id === id))))
      return fail(400, 'VALIDATION_FAILED', { services: 'one to three of his services' })
    if (design !== 4 && design !== 0 && design !== 21 && !words && !body.line) return fail(400, 'VALIDATION_FAILED', { line: 'pick a line' })
    if (words.length > 100) return fail(400, 'VALIDATION_FAILED', { words: 'size must be between 1 and 100' })
    if (/\p{Nd}(?:[ ().+-]{0,2}\p{Nd}){5,}/u.test(words)) return fail(400, 'CARD_WORDS_PHONE')
    if (/https?:|www\.|\.(com|in|net|org)\b|\S@\S/i.test(words)) return fail(400, 'CARD_WORDS_LINK')
    if (/₹\s*\d|\d\s*%|\b(free|off|only\s+\d)/i.test(words)) return fail(400, 'CARD_WORDS_PRICE')
    if (kind === 'BIRTHDAY' && (body.showPhone || body.link)) return fail(400, 'VALIDATION_FAILED', { showPhone: 'not on a birthday card' })
    if (design === 0 && !sent.includes(String(body.photoFileId))) return fail(400, 'CARD_PICTURE_GONE')
    if (design !== 0 && body.photoFileId && !this.photos.some((p) => p.fileId === body.photoFileId)) return fail(400, 'PHOTO_NOT_APPROVED')
    let link: Json | null = null
    if (typeof body.link === 'string' && body.link.trim()) {
      const read = readLink(body.link)
      if (!('link' in read)) return fail(400, 'CARD_LINK', { reason: read.reason })
      link = read.link
    }
    const card: MockCard = {
      design,
      line: design === 4 || design === 21 || words || !body.line ? null : String(body.line),
      words: design === 4 || design === 21 ? null : words || null,
      photoFileId: (body.photoFileId as string | null) ?? null,
      madeWithAi: body.madeWithAi === true,
      showPhone: body.showPhone === true,
      link,
      ...(design === 21 && { services: chosen }),
    }
    // What still has to be checked: a picture or words not found fine before
    const unchecked = [design === 0 ? `p:${card.photoFileId}` : null, card.words ? `w:${card.words}` : null].filter((x): x is string => x !== null && !this.fine.has(x))
    const refusedBefore = unchecked.map((x) => this.no.get(x)).find(Boolean)
    if (this.own && refusedBefore) return fail(409, 'CARD_REFUSED', refusedBefore)
    if (this.own && unchecked.length) {
      if (this.own === 'OFF') return fail(409, 'CARD_CHECK_OFF')
      if (this.own === 'STOPPED') return fail(409, 'CARD_OWN_STOPPED')
      if (this.own !== 'YES') return fail(429, 'CARD_CHECKS_LIMIT', { per: this.own === 'DAY_LIMIT' ? 'DAY' : 'MONTH' })
      this.saved.push(body)
      this.kept[kind] = { ...kept, next: { card, refused: null, asked: false, on: body.on !== false } }
      return ok()
    }
    this.saved.push(body)
    this.kept[kind] = { card, on: body.on !== false, takenOff: null }
    return ok()
  }
}

/** A rounded count as the backend sends it. */
function n(count: number | null): Json {
  return count === null ? { count: null, fewerThan5: true } : { count, fewerThan5: false }
}
