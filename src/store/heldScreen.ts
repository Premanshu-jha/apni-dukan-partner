import type { Location } from 'react-router'
import { create } from 'zustand'
import type { User } from '../api/types'
import { missingSteps, useSession } from './session'
import { nextAfterSignIn } from '../features/auth/flow'

/**
 * The screen somebody was on when the privacy policy had to be agreed to in the middle of it. App.tsx keeps it drawn, out of sight,
 * while the agree screen (and the policy, when read from there) is on: what was being typed, an open sheet and the place on the page are
 * all still there after the yes. One place for every form, so no form has to keep its own words for this.
 */
interface Held {
  location: Location
  userId: string
  scrollY: number
  focus: HTMLElement | null
}

const useStore = create<{ held: Held | null }>(() => ({ held: null }))

export const useHeldScreen = () => useStore((s) => s.held)
export const heldScreen = () => useStore.getState().held

export function holdScreen(location: Location, userId: string): void {
  // Held already (Back, in the middle of agreeing): the place and the focus of the first time stand
  const { held } = useStore.getState()
  const el = document.activeElement
  useStore.setState({
    held: { location, userId, scrollY: held?.scrollY ?? window.scrollY, focus: held?.focus ?? (el instanceof HTMLElement && el !== document.body ? el : null) },
  })
}

export function letGo(): void {
  if (useStore.getState().held) useStore.setState({ held: null })
}

// Signed out ("Not now"), or somebody else signs in: nothing of the one before stays drawn
useSession.subscribe((s) => {
  const { held } = useStore.getState()
  if (held && (s.status !== 'signedIn' || s.user?.id !== held.userId)) letGo()
})

/** Where to after a sign-in step: back to the screen that was held (with what it was opened with), else as after any sign-in. */
export function placeAfter(user: User): { to: string; state?: unknown } {
  const { held } = useStore.getState()
  if (!held || held.userId !== user.id || missingSteps(user).length > 0) return { to: nextAfterSignIn(user) }
  const { pathname, search, hash, state } = held.location
  return { to: pathname + search + hash, state }
}
