import type { PageView, SalonAsCustomer, Tick } from '../../api/salonPage'
import { explain, isApiError } from '../../api/errors'
import { t } from '../../i18n'
import { reasonKey } from '../cards/reasons'

export const READY = ['ready1', 'ready2', 'ready3', 'ready4', 'ready5'] as const
export const WORDS_MAX = 80
export const LANDMARK_MAX = 60
export const KNOWN_MAX = 3

export const TICK_WORD: Record<Tick | 'WOMEN_STAFF', string> = {
  WOMEN_STAFF: 'page.womenStaff',
  WOMEN_ONLY: 'page.womenOnly',
  WOMEN_ROOM: 'page.womenRoom',
  AC: 'page.ac',
  PARKING: 'page.parking',
  CHILDREN: 'page.children',
  NO_STEPS: 'page.noSteps',
}

/** A ready line in the reader's language, or the owner's own words as typed. A ready line this app doesn't know (a newer one) is none. */
export function saysText(says: { readyLine: string | null; ownWords: string | null } | null | undefined): string | null {
  if (!says) return null
  if (says.ownWords) return says.ownWords
  return says.readyLine && (READY as readonly string[]).includes(says.readyLine) ? t(`page.${says.readyLine}`) : null
}

/** What customers are told is good to know, in one line; null: nothing. "Women staff" only while customers see it. */
export function goodText(p: Pick<PageView, 'goodToKnow' | 'womenStaff'>): string | null {
  const all = [...(p.womenStaff.state === 'ON' ? (['WOMEN_STAFF'] as const) : []), ...p.goodToKnow]
  return all.length ? all.map((g) => t(TICK_WORD[g])).join(' · ') : null
}

/** What has to come out of what she typed (400 PAGE_TEXT_REFUSED; 409 LANDMARK_TAKEN_OFF: our team took these words off), in the words of this screen; null: something else is wrong. */
export function textRefused(e: unknown): string | null {
  if (isApiError(e, 'LANDMARK_TAKEN_OFF')) return explain(e)
  if (!isApiError(e, 'PAGE_TEXT_REFUSED')) return null
  const reason = e.details.reason
  return t(reason === 'PHONE' ? 'page.noPhone' : reason === 'LINK' ? 'page.noLink' : 'page.noPrice')
}

/** Why her own words can't be shown, now or when they were the same as refused before. */
export function wordsRefused(reason: unknown, hadLine: boolean): string {
  return t(hadLine ? 'page.refused' : 'page.refusedNew', { reason: t(reasonKey('WORDS', reason)) })
}

/** Why her own words or photos can't be taken now: the limits they share with her own cards, in those words; else the server's. */
export function explainCheck(e: unknown): string {
  if (isApiError(e, 'CARD_OWN_STOPPED')) return t('cards.ownStopped')
  if (isApiError(e, 'CARD_CHECKS_LIMIT')) return t(e.details.per === 'DAY' ? 'cards.ownDayLimit' : 'cards.ownMonthLimit')
  return explain(e)
}

/** Why a work photo isn't used. */
export function photoRefused(reason: string | null): string {
  if (reason === 'COPIED') return t('work.whyCopied')
  if (reason === 'UNSURE') return t('work.whyWhose')
  if (reason === 'UNDER_18') return t('work.whyYoung')
  if (reason === 'MADE_WITH_AI') return t('work.whyAi')
  const words = t(reasonKey('PICTURE', reason === 'OTHER' ? 'UNSURE' : reason))
  return words.charAt(0).toLocaleUpperCase() + words.slice(1)
}

export type AsCustomerSalon = SalonAsCustomer['salon']
