import { formatInTimeZone } from 'date-fns-tz'
import type { CardKind, CardToSave, LinkSite, OwnerCard, Rounded, SalonCards, SavedCard } from '../../api/cards'
import type { Shop } from '../../api/types'
import { DESIGN, defaultLine, designName, DESIGNS, LINE_IDS, WITH_PHOTO, type CardInput, type CardLang, type CardSalonKind, type DrawnName, type LineId, type Occasion } from '../../cards'
import { IST, local } from '../../lib/ist'
import { serviceName } from '../../lib/serviceName'

export const SLUG: Record<CardKind, string> = { NEXT_VISIT: 'next-visit', BIRTHDAY: 'birthday' }
export const kindOf = (slug: string | undefined): CardKind | null => (slug === 'next-visit' ? 'NEXT_VISIT' : slug === 'birthday' ? 'BIRTHDAY' : null)
export const occasionOf = (kind: CardKind): Exclude<Occasion, 'new'> => (kind === 'BIRTHDAY' ? 'birthday' : 'visit')
export const salonKindOf = (cards: SalonCards): CardSalonKind => (cards.salonKind.toLowerCase() as CardSalonKind) in DESIGNS ? (cards.salonKind.toLowerCase() as CardSalonKind) : 'unisex'
export const cardOfKind = (cards: SalonCards, kind: CardKind): OwnerCard | undefined => cards.cards.find((c) => c.kind === kind)
export const frontPhoto = (cards: SalonCards) => cards.photos.find((p) => p.front) ?? cards.photos[0] ?? null

export const NAME_KEY: Record<DrawnName, string> = {
  poster: 'cards.namePoster',
  chair: 'cards.nameChair',
  quiet: 'cards.nameQuiet',
  arch: 'cards.nameArch',
  mirror: 'cards.nameMirror',
  vanity: 'cards.nameVanity',
  marigold: 'cards.nameMarigold',
  gold: 'cards.nameGold',
  poles: 'cards.namePoles',
  salon: 'cards.nameSalon',
  prices: 'cards.namePrices',
}

/** The drawn card that stands in for each photo card, for a salon with no photo (the same pairs as src/cards draws). */
const WITHOUT_PHOTO: Partial<Record<DrawnName, DrawnName>> = { poster: 'chair', arch: 'mirror', quiet: 'mirror', vanity: 'marigold' }

/**
 * The designs offered. No approved photo: the drawn cards only. A photo too poor to carry a card: the drawn cards
 * first, the photo cards after them.
 */
export function designsFor(kind: CardSalonKind, occasion: Exclude<Occasion, 'new'>, photo: 'good' | 'unclear' | 'none'): DrawnName[] {
  const all = DESIGNS[kind][occasion]
  if (photo === 'good') return [...all]
  const drawn = [...new Set(all.map((n) => WITHOUT_PHOTO[n] ?? n))]
  return photo === 'none' ? drawn : [...drawn, ...all.filter((n) => !drawn.includes(n))]
}

/** A line this app doesn't know yet (a newer backend's) is said as "See you soon." or the plain birthday wish. */
export function knownLine(line: string | null | undefined, occasion: Occasion): LineId | null {
  if (!line) return null
  return (LINE_IDS as readonly string[]).includes(line) ? (line as LineId) : occasion === 'birthday' ? 'WARM' : 'SOON'
}

/** What the card is drawn from, in the reader's language. */
export function cardInput(
  shop: Pick<Shop, 'name' | 'area' | 'city'>,
  services: readonly string[],
  lang: CardLang,
  kind: CardKind,
  card: { design: number; line?: string | null; words?: string | null; photo?: string | null; madeWithAi?: boolean },
): CardInput {
  const occasion = occasionOf(kind)
  const name = designName(card.design)
  return {
    design: card.design,
    lang,
    salon: shop.name,
    area: [shop.area, shop.city].filter(Boolean).join(', '),
    line: knownLine(card.line, occasion),
    text: card.words,
    photo: WITH_PHOTO.has(name) ? (card.photo ?? null) : null,
    services: services.map(serviceName),
    ai: card.madeWithAi,
    occasion,
  }
}

export const savedInput = (shop: Pick<Shop, 'name' | 'area' | 'city'>, cards: SalonCards, lang: CardLang, kind: CardKind, card: SavedCard) =>
  cardInput(shop, cards.services, lang, kind, { ...card, photo: card.photoUrl })

/** The first card offered, before any is chosen. */
export function firstDesign(cards: SalonCards, kind: CardKind): number {
  return DESIGN[designsFor(salonKindOf(cards), occasionOf(kind), cards.photos.length ? 'good' : 'none')[0]]
}

/** "10+" for the backend's "at least 10"; null below 5, where there is no number. */
export const atLeast = (n: Rounded | null | undefined): string | null => (n && !n.fewerThan5 && n.count !== null ? `${n.count}+` : null)

export const SITE_NAME: Record<LinkSite, string> = {
  YOUTUBE: 'YouTube',
  INSTAGRAM: 'Instagram',
  FACEBOOK: 'Facebook',
  THREADS: 'Threads',
  X: 'X',
  SNAPCHAT: 'Snapchat',
  SHARECHAT: 'ShareChat',
  MOJ: 'Moj',
  PINTEREST: 'Pinterest',
  LINKEDIN: 'LinkedIn',
}

/** The link as shown: without "https://www.". */
export const shortUrl = (url: string) => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')

/** "18 Nov" (India time), in the app's language. */
export function shortDay(instant: string): string {
  const at = new Date(instant)
  return local(at, IST, { day: 'numeric', month: 'short' }) ?? formatInTimeZone(at, IST, 'd MMM')
}

/** The line a design starts with, for this salon (null: the premium card, which carries none). */
export function firstLine(cards: SalonCards, kind: CardKind, design: number): LineId | null {
  const name = designName(design)
  if (name === 'own') return null
  return defaultLine(name, salonKindOf(cards), { services: kind === 'NEXT_VISIT' ? cards.services.length : 0, bridal: cards.bridal })
}

/** The whole card as the server takes it, from the saved one with some things changed. */
export function toSave(cards: SalonCards, saved: SavedCard, change: Partial<CardToSave> = {}): CardToSave {
  return {
    design: saved.design,
    line: saved.line,
    words: saved.words,
    // A photo that is gone is replaced by the front one, which is what goes out (his own picture has no stand-in)
    photoFileId: saved.photoGone && saved.design !== DESIGN.own ? (frontPhoto(cards)?.fileId ?? null) : saved.photoFileId,
    madeWithAi: saved.madeWithAi,
    showPhone: saved.showPhone,
    link: saved.link?.url ?? null,
    on: true,
    ...change,
  }
}
