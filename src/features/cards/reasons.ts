import type { CardPart } from '../../api/cards'

/** The backend's reasons for refusing a picture or words; one this app doesn't know is said as OTHER. */
const REASONS = ['TOO_DARK', 'NOT_CLEAR', 'FAMOUS_PERSON', 'OTHER_SALON', 'CONTACT', 'QR_CODE', 'COPIED', 'OTHER_AD', 'HATEFUL', 'VIOLENT', 'SEXUAL', 'PRICE', 'UNSURE', 'OTHER']

export function reasonKey(part: CardPart, reason: unknown): string {
  const code = typeof reason === 'string' && REASONS.includes(reason) ? reason : 'OTHER'
  return `cards.${part === 'WORDS' ? 'whyWords' : 'whyPhoto'}${code}`
}
