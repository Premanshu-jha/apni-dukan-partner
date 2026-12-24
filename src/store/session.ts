import { create } from 'zustand'
import type { Tokens, User } from '../api/types'
import { storage } from '../lib/storage'
import { RESUME_KEY } from '../lib/resumeKey'
import { OWN_DRAFT_PREFIX } from '../features/cards/ownDraft'

const KEY = 'adp.session'
/** Set once anyone signs in on this browser; kept after sign-out, so a returning person isn't shown the front page. */
const SIGNED_IN_BEFORE = 'adp.signedInBefore'

/** Has anyone signed in on this browser before (a returning person, or an installed app)? */
export function signedInHereBefore(): boolean {
  return storage.get(SIGNED_IN_BEFORE) === '1'
}

interface Saved {
  refreshToken: string
  user: User
}

export type SessionStatus = 'starting' | 'signedOut' | 'signedIn'

interface SessionState {
  status: SessionStatus
  user: User | null
  /** Kept in memory only; a reload gets a new one from the refresh token. */
  accessToken: string | null
  refreshToken: string | null
  /** True after a sign-out in this tab, so the page they were on isn't kept for the next person's sign-in. */
  endedHere: boolean
  /** Goes up on every sign-out, so a refresh that finishes afterwards can tell it is too late. */
  generation: number
  signIn: (tokens: Tokens) => void
  setUser: (user: User) => void
  signOut: () => void
  /** Called once at start-up: signed out if nothing was saved, otherwise waits for the first refresh. */
  restore: () => void
}

/** A photo picked for a salon's card and not yet sent (features/cards/ownDraft) isn't left for the next person. */
function dropOwnDrafts() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(OWN_DRAFT_PREFIX)) localStorage.removeItem(key)
  } catch {
    /* blocked */
  }
}

export const useSession = create<SessionState>((set, get) => ({
  status: 'starting',
  user: null,
  accessToken: null,
  refreshToken: null,
  endedHere: false,
  generation: 0,

  signIn: (tokens) => {
    storage.setJson(KEY, { refreshToken: tokens.refreshToken, user: tokens.user } satisfies Saved)
    storage.set(SIGNED_IN_BEFORE, '1')
    set({
      status: 'signedIn',
      user: tokens.user,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      endedHere: false,
    })
  },

  setUser: (user) => {
    const { refreshToken } = get()
    if (refreshToken) storage.setJson(KEY, { refreshToken, user } satisfies Saved)
    set({ user })
  },

  signOut: () => {
    storage.remove(KEY)
    // The screen to come back to after an update may name what they searched for (a customer): not for the next person
    storage.remove(RESUME_KEY)
    dropOwnDrafts()
    set((s) => ({
      status: 'signedOut',
      user: null,
      accessToken: null,
      refreshToken: null,
      endedHere: true,
      generation: s.generation + 1,
    }))
  },

  restore: () => {
    const saved = storage.getJson<Saved>(KEY)
    if (!saved?.refreshToken) {
      set({ status: 'signedOut' })
      return
    }
    // Someone signed in here before (also from before this flag existed): a refused refresh still goes to sign-in
    storage.set(SIGNED_IN_BEFORE, '1')
    // Still 'starting' until the app's first refresh succeeds or fails.
    set({ user: saved.user, refreshToken: saved.refreshToken })
  },
}))

/**
 * The refresh token saved for this browser. Every tab shares it: when one tab swaps it for a new one, the others
 * must use the new one, or the backend sees the old one come back and signs the person out everywhere.
 */
export function savedRefreshToken(): string | null {
  return storage.getJson<Saved>(KEY)?.refreshToken ?? null
}

/**
 * Another tab signed in, refreshed or signed out: follow it. personGone runs when the person signed in here is no
 * longer the one signed in (signed out there, or someone else signed in), so this tab forgets their data too.
 */
export function followOtherTabs(personGone: () => void = () => {}) {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return
    const saved = e.newValue ? (JSON.parse(e.newValue) as Saved) : null
    const state = useSession.getState()
    if (!saved) {
      if (state.status === 'signedIn') {
        useSession.setState((s) => ({
          status: 'signedOut',
          user: null,
          accessToken: null,
          refreshToken: null,
          endedHere: true,
          generation: s.generation + 1,
        }))
        personGone()
      }
      return
    }
    if (state.user && state.user.id !== saved.user.id) personGone()
    // The other tab's access token isn't shared; the next call here refreshes with the newest refresh token.
    useSession.setState({ refreshToken: saved.refreshToken, user: saved.user, accessToken: null, status: 'signedIn' })
  })
}

/** What the person still has to give before they can use the app. Email first, name last. */
export function missingSteps(user: User | null): Array<'agree' | 'email' | 'name'> {
  if (!user) return []
  const missing: Array<'agree' | 'email' | 'name'> = []
  // The privacy policy first (18 or over): a new account, or everyone again when it changes
  if (user.consentNeeded) missing.push('agree')
  if (!user.email || !user.emailVerified) missing.push('email')
  if (!user.name || user.name.trim().length < 2) missing.push('name')
  return missing
}
