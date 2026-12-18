import { useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi } from '../../api/auth'
import { useSession } from '../../store/session'
import { useEffect, useRef, useState } from 'react'
import { isApiError, messageOf, type ApiError } from '../../api/errors'
import { callbackApi, proKeys, useCallbackRequest, type Callback } from '../../api/pro'
import type { Shop } from '../../api/types'
import { readSubscription, subscriptionKeys } from '../../api/subscription'
import { Banner, Button, Card } from '../../components/ui'
import { t, useT } from '../../i18n'
import { addDays, dateOfIst, dayLabel, timeIst, todayIst } from '../../lib/ist'
import { formatPhone } from '../../lib/phone'
import { sees } from '../subscription/features'

/** The phone of Help's Call us (components/ContactUs.tsx), drawn the same. */
function PhoneIcon() {
  return (
    <svg aria-hidden="true" className="shrink-0" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 3.5h3.2l1.6 4-2.1 1.3a11 11 0 0 0 5.5 5.5l1.3-2.1 4 1.6V17a2 2 0 0 1-2 2A15.5 15.5 0 0 1 3 5.5a2 2 0 0 1 2-2Z" />
    </svg>
  )
}

/** "today at 3:12 PM", "yesterday at 9:40 PM" or "on Mon 14 Dec at 3:12 PM": when a call-back was asked (India time). */
export function askedWhen(at: string, now: Date = new Date()): string {
  const day = dateOfIst(at)
  const today = todayIst(now)
  const time = timeIst(at)
  if (day === today) return t('help.callBackWhenToday', { time })
  if (day === addDays(today, -1)) return t('help.callBackWhenYesterday', { time })
  return t('help.callBackWhenOn', { day: dayLabel(day, now), time })
}

/** The waiting request from a 409 CALLBACK_WAITING (its details are the same body), or null. */
function waitingOf(e: unknown): Callback | null {
  if (!isApiError(e, 'CALLBACK_WAITING')) return null
  const d = (e as ApiError).details
  return typeof d.askedAt === 'string' && typeof d.phone === 'string' ? { askedAt: d.askedAt, phone: d.phone, inCallHours: d.inCallHours === true } : null
}

/**
 * Priority support (P01–P04): one card at the top of Help, for the owner of a Pro salon only: "We reply to Pro salons
 * first." and Call me back (their sign-in number; asked once, and no button again until support marks it called).
 * Asked between 7 PM and 10 AM India time it says "We'll call you … after 10 AM"; the request says its day as well as its time (after a few days a bare time reads like a broken promise) (the backend's `inCallHours`). No hour
 * is promised (legal M9). Offline, too many requests (429 TOO_MANY_TICKETS) or no verified email (403
 * PROFILE_INCOMPLETE): the app's words for it, nothing asked. Start and Grow, helpers and barbers, and
 * anyone signed out: nothing here, Help as today.
 *
 * {@code shop}: Help's own read of the shop (Help is open to everyone, so it isn't inside the shop gate).
 */
export function ProHelpCard({ shop, myPhone }: { shop: Shop | null | undefined; myPhone: string | null | undefined }) {
  const owner = shop?.myRole === 'OWNER' && shop.type === 'SALON'
  const sub = useQuery({ queryKey: subscriptionKeys.mine, queryFn: readSubscription, staleTime: 60_000, enabled: owner, retry: false })
  const pro = owner && sees(sub.data?.plans?.plan ?? null, 'OWNER', 'PRO_HELP')
  return pro ? <CallMeBack myPhone={myPhone} /> : null
}

function CallMeBack({ myPhone }: { myPhone: string | null | undefined }) {
  const t = useT()
  const qc = useQueryClient()
  const setUser = useSession((s) => s.setUser)
  const waiting = useCallbackRequest(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  // The question opened: focus on its Send (the tapped button is gone), so a keyboard or screen reader goes on there
  const sendRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (confirming) sendRef.current?.focus()
  }, [confirming])
  const done = useRef<HTMLParagraphElement>(null)
  const asked = waiting.data ?? null

  /** True once there is a request waiting (asked now, or found already asked). */
  async function ask(): Promise<boolean> {
    if (busy) return false
    setBusy(true)
    setError(null)
    try {
      qc.setQueryData(proKeys.callback, await callbackApi.ask())
      requestAnimationFrame(() => done.current?.focus())
      return true
    } catch (e) {
      // Asked already (another phone, a tap whose answer was lost): show that one, nothing asked twice
      const w = waitingOf(e)
      if (w) qc.setQueryData(proKeys.callback, w)
      else setError(messageOf(e))
      // The email stopped being verified meanwhile (another device): read the profile again, so Help shows what
      // writing and a call-back need (its "Add my email" card) instead of this button
      if (isApiError(e, 'PROFILE_INCOMPLETE')) {
        const fresh = await authApi.me().catch(() => null)
        if (fresh) setUser(fresh)
      }
      return Boolean(w)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-2">
      <p className="font-semibold">{t('help.proFirst')}</p>
      {asked ? (
        <p ref={done} tabIndex={-1} role="status" className="text-sm text-muted outline-none">
          {t(asked.inCallHours ? 'help.callBackAsked' : 'help.callBackTomorrow', { when: askedWhen(asked.askedAt), phone: formatPhone(asked.phone) })}
        </p>
      ) : waiting.isPending ? null : (
        <>
          {error && <Banner tone="bad">{error}</Banner>}
          {confirming ? (
            // Asked first, in place (Ananya's review): a mis-tap never sends it; Help may itself be in a sheet
            <div role="group" aria-labelledby="callback-confirm" className="flex flex-col gap-2">
              <p id="callback-confirm" className="text-sm">{myPhone ? t('help.callBackConfirm', { phone: formatPhone(myPhone) }) : t('help.callBackConfirmNoPhone')}</p>
              {/* Help's one orange button stays Write to us (the orange rule): this pair is the secondary style */}
              <Button ref={sendRef} variant="secondary" className="font-semibold" keepFocus busy={busy} onClick={() => void ask().then((ok) => ok && setConfirming(false))}>
                {t('help.callBackSend')}
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
                {t('common.cancel')}
              </Button>
            </div>
          ) : (
            <>
              <Button variant="secondary" className="min-h-14 font-semibold" onClick={() => setConfirming(true)}>
                <PhoneIcon />
                {t('help.callMeBack')}
              </Button>
              {myPhone && <p className="text-center text-sm text-muted">{t('help.callBackHint', { phone: formatPhone(myPhone) })}</p>}
            </>
          )}
        </>
      )}
    </Card>
  )
}
