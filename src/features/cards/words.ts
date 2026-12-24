/* The owner's own words on a card: what has to come out of them before they can be used. */

/** The words without their link or address (the backend's rule: src/api/whatsapp lineProblem). */
export function withoutLink(words: string): string {
  return tidy(words.replace(/\S*(?:https?:|www\.|\S@\S)\S*|\S*[\p{L}\p{N}-]\.(?:com|in|net|org|co|io|me|app|info|biz|link|ly|to|xyz|shop|online|site)(?![\p{L}\p{N}])\S*/giu, ' '))
}

/** The words without a phone number (6 digits or more). */
export function withoutPhone(words: string): string {
  return tidy(words.replace(/\+?\p{Nd}(?:[ ().+-]{0,2}\p{Nd}){5,}/gu, ' '))
}

const tidy = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/ ([.,!?])/g, '$1')
    .replace(/[\s:,;-]+$/, '')
    .trim()
