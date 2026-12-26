import type { CountedService, PriceGroupName, PriceGroupView } from '../../api/priceGroup'
import type { SalonCategory } from '../../api/types'
import { t } from '../../i18n'
import { IST, local } from '../../lib/ist'
import { rupees } from '../../lib/money'
import { serviceName } from '../../lib/serviceName'

const NAME: Record<PriceGroupName, string> = { POCKET: 'group.pocket', MID: 'group.mid', HIGHER: 'group.higher' }
export const SIGN: Record<PriceGroupName, string> = { POCKET: '₹', MID: '₹₹', HIGHER: '₹₹₹' }
const ORDER: readonly PriceGroupName[] = ['POCKET', 'MID', 'HIGHER']

/** A group's name never breaks inside: "₹₹₹ Higher-priced" stays on one line. */
export const whole = (s: string) => s.replaceAll(' ', '\u00a0').replaceAll('-', '\u2011').replaceAll(/₹(?=₹)/g, '₹\u2060')

/** "₹₹ Mid-range", for the middle of a sentence. */
export const groupText = (g: PriceGroupName) => whole(t(NAME[g]))
/** "Mid-range", where the signs stand big beside it. */
export const groupName = (g: PriceGroupName) => t(NAME[g]).replace(/^₹+\s*/, '')

/** "25 January", the day it moves. */
export function moveDay(on: string): string {
  const at = new Date(`${on}T06:30:00Z`)
  return local(at, IST, { day: 'numeric', month: 'long' }) ?? at.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: IST })
}

/** Our list's plain "Haircut" is compared as a man's, except in a parlour: said, since her women's haircut has its own range. */
export function countedName(s: CountedService, kind: SalonCategory | null | undefined): string {
  return s.serviceName.trim().toLowerCase() === 'haircut' && kind !== 'BEAUTY_PARLOUR' ? t('group.mensHaircut') : serviceName(s.serviceName)
}

/** Why this price is in its group: "up to ₹199 is …", "₹200 to ₹499 is …", "₹500 or more is …". */
export function rangeText(s: CountedService): string {
  const { midFromPaise: mid, higherFromPaise: higher } = s.ranges
  const group = groupText(s.group)
  if (s.group === 'POCKET') return t('group.upTo', { price: rupees(mid - 100), group })
  if (s.group === 'MID') return t('group.between', { from: rupees(mid), to: rupees(higher - 100), group })
  return t('group.from', { price: rupees(higher), group })
}

/** The counted groups from low to high, and which one is taken: the middle, of two the lower (the backend's rule). */
export function middleOf(counted: CountedService[]): { groups: PriceGroupName[]; at: number } {
  const groups = counted.map((c) => c.group).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))
  return { groups, at: Math.floor((groups.length - 1) / 2) }
}

/**
 * What to add so that the salon gets a group. One service is enough where everyone has it (a man's haircut, a spa's 60-minute
 * massage); a parlour needs two of its four, or one more.
 */
export function whatToAdd(view: Pick<PriceGroupView, 'counted' | 'missing'>, kind: SalonCategory | null | undefined): { text: string; list: string[]; after: string | null } {
  if (kind === 'SPA_WELLNESS') return { text: t('group.noneMassage', { service: serviceName('Body massage, 60 minutes') }), list: [], after: null }
  if (kind !== 'BEAUTY_PARLOUR') return { text: t('group.noneHaircut'), list: [], after: null }
  return { text: t(view.counted.length ? 'group.noneOne' : 'group.noneTwo'), list: view.missing, after: t('group.noneThen') }
}
