import { create } from 'zustand'
import type { ChatTopic } from '../../api/chat'
import { storage } from '../../lib/storage'

export interface ChatDraft {
  text: string
  topic: ChatTopic | null
  /** The screen Help was opened from (a key), sent once with the next message */
  about: string | null
}

const EMPTY: ChatDraft = { text: '', topic: null, about: null }
export const draftKey = (userId: string) => `pd.chatDraft.${userId}`

/**
 * Words typed in the older "Write to us" and "My requests" and never sent (kept per person on this phone before the
 * chat): they come along into the chat's box once, so the update loses nothing.
 */
function olderWords(userId: string): string {
  const found: string[] = []
  // Need help's form: only what they typed themselves (`auto` is what a screen's link filled in)
  const help = storage.getJson<{ message?: unknown; auto?: { message?: unknown } }>(`pd.helpDraft.${userId}`)
  if (typeof help?.message === 'string' && help.message.trim() && help.message !== help.auto?.message) found.push(help.message.trim())
  try {
    const mine = `ad.requestDraft.${userId}.`
    const keys = Object.keys(window.localStorage).filter((k) => k.startsWith(mine))
    for (const k of keys) {
      const words = storage.getJson<unknown>(k)
      if (typeof words === 'string' && words.trim()) found.push(words.trim())
      storage.remove(k)
    }
  } catch {
    /* storage blocked: nothing was kept */
  }
  storage.remove(`pd.helpDraft.${userId}`)
  storage.remove(`pd.helpNext.${userId}`)
  return found.join('\n\n')
}

interface DraftState {
  userId: string | null
  draft: ChatDraft
  /** This person's draft, read from the phone the first time. */
  open: (userId: string) => void
  change: (patch: Partial<ChatDraft>) => void
  clear: () => void
}

export const useChatDraft = create<DraftState>((set, get) => ({
  userId: null,
  draft: EMPTY,
  open: (userId) => {
    if (get().userId === userId) return
    const saved = { ...EMPTY, ...storage.getJson<Partial<ChatDraft>>(draftKey(userId)) }
    const older = olderWords(userId)
    set({ userId, draft: older ? { ...saved, text: [saved.text, older].filter(Boolean).join('\n\n') } : saved })
    if (older) get().change({})
  },
  change: (patch) => {
    const { userId } = get()
    const draft = { ...get().draft, ...patch }
    set({ draft })
    if (!userId) return
    if (draft.text || draft.topic) storage.setJson(draftKey(userId), draft)
    else storage.remove(draftKey(userId))
  },
  clear: () => get().change(EMPTY),
}))

/** A recording not sent yet: its length and name (its sound is in ./blobs under `voice:<user>`). */
export const voiceKey = (userId: string) => `pd.chatVoice.${userId}`

/** Signed out: nothing typed or recorded stays on a shared phone. */
export function forgetChatDrafts() {
  useChatDraft.setState({ userId: null, draft: EMPTY })
  try {
    Object.keys(window.localStorage)
      .filter((k) => ['pd.chatDraft.', 'pd.chatVoice.', 'pd.chatOut.', 'pd.helpDraft.', 'pd.helpNext.', 'ad.requestDraft.', 'pd.helpSeen.'].some((p) => k.startsWith(p)))
      .forEach((k) => window.localStorage.removeItem(k))
  } catch {
    /* storage blocked: nothing was kept */
  }
}
