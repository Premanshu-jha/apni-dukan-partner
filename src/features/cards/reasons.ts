import type { CardPart } from '../../api/cards'

/** The backend's reasons for refusing a picture or words; one this app doesn't know is said as OTHER. */
const REASONS = ['TOO_DARK', 'NOT_CLEAR', 'FAMOUS_PERSON', 'OTHER_SALON', 'CONTACT', 'QR_CODE', 'COPIED', 'OTHER_AD', 'HATEFUL', 'VIOLENT', 'SEXUAL', 'PRICE', 'UNSURE', 'OTHER']

export function reasonKey(part: CardPart, reason: unknown): string {
  const code = typeof reason === 'string' && REASONS.includes(reason) ? reason : 'OTHER'
  return `cards.${part === 'WORDS' ? 'whyWords' : 'whyPhoto'}${code}`
}

const TAKEN: Record<string, string> = { PICTURE: 'cards.takenPicture', WORDS: 'cards.takenWords', LINK: 'cards.takenLink', RULES: 'cards.takenRules' }

/** Why our team took a card off; a reason this app doesn't know is said as RULES. */
export const takenKey = (reason: unknown): string => (typeof reason === 'string' && TAKEN[reason]) || TAKEN.RULES

const SAME: Record<string, string> = { PICTURE: 'cards.samePicture', WORDS: 'cards.sameWords', LINK: 'cards.sameLink', RULES: 'cards.againstRules' }

/** Why a card that was being checked can't be used: one with the same was taken off meanwhile. */
export const sameKey = (reason: unknown): string => (typeof reason === 'string' && SAME[reason]) || SAME.RULES
