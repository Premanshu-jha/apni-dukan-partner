import type { QueryClient } from '@tanstack/react-query'
import { authApi } from '../../api/auth'
import { refreshSettled } from '../../api/client'
import { closeShownNotifications, turnOffPush } from '../../api/push'
import { forgetRegisterDraft, forgetRegisterKind, forgetRegisterReady } from '../../lib/registerDraft'
import { kiranaOn } from '../../lib/config'
import { forgetTyped } from '../../lib/drafts'
import { silence } from '../../lib/ring'
import { forgetReturn } from '../auth/flow'
import { forgetCancels } from '../day/cancels'
import { forgetSubscribed } from './Notifications'
import { forgetDayLook } from '../day/lastDay'
import { forgetHelpDrafts } from '../help/drafts'
import { forgetChat } from '../chat/forget'
import { photoOutbox } from '../shop/photoOutbox'
import { workOutbox } from '../page/workOutbox'
import { forgetLastScreen } from '../help/lastScreen'
import { forgetProductDraft } from '../kirana/drafts'
import { useSession } from '../../store/session'

/** Ends the session on this browser: stops notifications here, tells the backend, forgets everything local. */
export async function signOutHere(qc: QueryClient, opts: { everywhere?: boolean; skipBackend?: boolean } = {}) {
  // A refresh on its way would replace the token we are about to sign out: let it finish first.
  await refreshSettled()
  if (!opts.everywhere) await turnOffPush()
  const { refreshToken, signOut } = useSession.getState()
  if (!opts.skipBackend) {
    if (opts.everywhere) {
      // Must reach the backend (a lost phone): a failure is thrown and this device stays signed in to retry
      await authApi.logoutAll()
    } else if (refreshToken) {
      await authApi.logout(refreshToken).catch(() => {
        /* signed out here anyway; the token expires on its own */
      })
    }
  }
  if (opts.everywhere) await turnOffPush()
  signOut()
  forgetThisPerson(qc)
}

/**
 * Forgets everything this browser holds about the person who was signed in, so the next person on a shared phone
 * sees none of it: cached shop and day data, where they were going, an unsaved registration, shown notifications.
 * Also run when the session ends elsewhere (another tab, or the backend refusing a refresh).
 */
export function forgetThisPerson(qc: QueryClient) {
  forgetReturn()
  forgetRegisterDraft()
  forgetRegisterKind()
  forgetRegisterReady()
  // Prices, answers and words typed and not sent yet
  forgetTyped()
  // A new kirana product's typing isn't kept per person: forgotten here at once, switch on or off (a tiny module, no
  // download). The counter's bill being made is kept per person and shop, so its own download may come a moment later.
  forgetProductDraft()
  if (kiranaOn()) void import('../kirana/forget').then((m) => m.forgetKiranaHere())
  forgetHelpDrafts()
  // The chat's draft, a recording not sent and messages still waiting to go: never the next person's on this phone
  forgetChat()
  // Sign-up photos still waiting on this phone to go up: never sent under the next person's sign-in
  photoOutbox.clear()
  // Photos for "Our work", chosen or on their way: the same
  workOutbox.clear()
  forgetTabKeys()
  // More's "Write to support" is about the screen before More: never the last person's
  forgetLastScreen()
  // A cancel that failed or is still on its way: a customer's name and the reason typed
  forgetCancels()
  // How their day looked, for the shapes of the next first read
  forgetDayLook()
  forgetSubscribed()
  void closeShownNotifications()
  // "Kiran can't find your salon" over the sign-in screen would name a customer to whoever stands there
  silence()
  qc.clear()
}

/**
 * This tab's own keys (sessionStorage) that carry a person's work: a kirana setup line being typed (adp.kiranaLine.*:
 * name, price, count), the setup's send references (adp.kiranaRef.*) and the khata sheet to reopen on the counter
 * (adp.kiranaKhataReturn: a customer and an amount). By name, so the kirana's download isn't needed for it.
 */
const TAB_KEYS = /^adp\.(kiranaLine\.|kiranaRef\.|kiranaKhataReturn$)/
function forgetTabKeys() {
  try {
    const keys: string[] = []
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i)
      if (k && TAB_KEYS.test(k)) keys.push(k)
    }
    keys.forEach((k) => sessionStorage.removeItem(k))
  } catch {
    /* storage blocked: nothing kept */
  }
}
