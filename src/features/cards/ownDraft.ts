/*
 * His own photo, picked and not yet sent, kept on this phone with what he chose beside it: an app that is closed or a
 * network that drops halfway loses nothing. Cleared once the card is saved, when he leaves it on purpose, and at sign out.
 */
import type { CardKind, CardLink } from '../../api/cards'
import type { LineId } from '../../cards'

export interface OwnDraft {
  /** The photo as a data: address (already shrunk to a JPEG or PNG) */
  photo: string
  ai: boolean
  line: LineId | null
  mine: boolean
  words: string
  showPhone: boolean
  link: CardLink | null
  /** "Use this" was tapped and it has not gone through */
  sending: boolean
}

export const OWN_DRAFT_PREFIX = 'clozest-card-own:'
const keyOf = (shopId: string, kind: CardKind) => `${OWN_DRAFT_PREFIX}${shopId}:${kind}`

export function readDraft(shopId: string, kind: CardKind): OwnDraft | null {
  try {
    const found = JSON.parse(localStorage.getItem(keyOf(shopId, kind)) ?? 'null') as OwnDraft | null
    return found && typeof found.photo === 'string' && found.photo.startsWith('data:image/') ? found : null
  } catch {
    return null
  }
}

/** A phone with no room left keeps it only while the screen is open. */
export function keepDraft(shopId: string, kind: CardKind, draft: OwnDraft): void {
  try {
    localStorage.setItem(keyOf(shopId, kind), JSON.stringify(draft))
  } catch {
    /* full or blocked */
  }
}

export function dropDraft(shopId: string, kind: CardKind): void {
  try {
    localStorage.removeItem(keyOf(shopId, kind))
  } catch {
    /* blocked */
  }
}

export const asDataUrl = (blob: Blob) =>
  new Promise<string>((ok, fail) => {
    const reader = new FileReader()
    reader.onload = () => ok(String(reader.result))
    reader.onerror = () => fail(reader.error ?? new Error('read'))
    reader.readAsDataURL(blob)
  })

/** Back to the file that is sent (read here: the page may not fetch a data: address). */
export function asBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',', 2)
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0))
  return new Blob([bytes], { type: head.slice(5).split(';')[0] })
}
