import { useEffect } from 'react'
import { heldScreen } from '../store/heldScreen'

/**
 * Screens with something unsaved (a registration form typed into, a video uploading) say so here, so the phone's
 * Back button in the Play Store app asks before leaving, as the browser's own warning (beforeunload) does on the
 * website, where that warning covers closing the tab. The newest screen's question is asked.
 */
const questions: { question: string; left?: () => void }[] = []

/** While {@code active}, Back in the app asks {@code question} first. {@code left}: she leaves all the same, so what was typed is thrown away. */
export function useLeaveGuard(active: boolean, question: string, left?: () => void): void {
  useEffect(() => {
    if (!active) return
    const mine = { question, left }
    questions.push(mine)
    return () => {
      const i = questions.lastIndexOf(mine)
      if (i >= 0) questions.splice(i, 1)
    }
  }, [active, question, left])
}

/** Asks before leaving, if a screen has something unsaved: whether she goes. */
export function mayLeave(): boolean {
  // The screen it is about is held while the privacy policy is asked: Back leaves the policy, not that screen
  if (heldScreen()) return true
  const newest = questions[questions.length - 1]
  if (!newest) return true
  if (!window.confirm(newest.question)) return false
  newest.left?.()
  return true
}
