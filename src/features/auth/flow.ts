import type { User } from '../../api/types'
import { missingSteps } from '../../store/session'
import { storage } from '../../lib/storage'

const RETURN_KEY = 'adp.returnTo'

/** Remember where the person was going, so sign-in can bring them back there. */
export function rememberReturn(path: string) {
  if (path.startsWith('/signin') || path.startsWith('/welcome')) return
  storage.set(RETURN_KEY, path)
}

/** Forget the saved place once the person has arrived in the app. */
export function forgetReturn() {
  storage.remove(RETURN_KEY)
}

/**
 * Where to go after a sign-in step: the next missing step (agreeing to the privacy policy, the email, the name), else
 * back to where they started.
 */
export function nextAfterSignIn(user: User): string {
  const missing = missingSteps(user)
  if (missing.length) return `/welcome/${missing[0]}`
  const back = storage.get(RETURN_KEY)
  return back && back.startsWith('/') && !back.startsWith('//') ? back : '/'
}

/** Words after a link: a full stop sits right after it, a word ("पढ़ें।") after a space. */
export function after(text: string): string {
  return /^[.।]/.test(text) ? text : ` ${text}`
}
