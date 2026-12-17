import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { proKeys, summariesApi } from '../../api/pro'
import { needsHomeScreen, pushIsOn, pushSupported, turnOffPush, turnOnPush, type PushResult } from '../../api/push'
import { noTokenError, openNotificationSettings } from '../../api/appPush'
import { messageOf } from '../../api/errors'
import { Banner, Button, Card } from '../../components/ui'
import { storage } from '../../lib/storage'
import { t, useT } from '../../i18n'
import { isApp } from '../../lib/platform'
import { usePlanFeatures } from '../subscription/features'

type Which = 'morning' | 'evening' | 'weekly'
const SUMMARY_TEXT: Record<Which, string> = { morning: 'profile.summaryMorning', evening: 'profile.summaryEvening', weekly: 'profile.summaryWeekly' }

/** "Not now" on the day board's card; the setup card's Skip sets it too (one answer, never asked twice). */
export const DISMISSED = 'adp.pushPromptDismissed'

/** Whether this phone gets booking notifications (null while checking). Also the setup card's step. */
export function useSubscribed() {
  const [on, setOn] = useState<boolean | null>(null)
  useEffect(() => {
    void pushIsOn().then(setOn)
  }, [])
  return [on, setOn] as const
}

export function resultText(r: PushResult): string | null {
  if (r === 'denied') return t(isApp() ? 'profile.pushDeniedApp' : 'profile.pushDenied')
  if (r === 'unsupported') return t('profile.pushUnsupported')
  if (r === 'not-configured') return t('profile.pushNotConfigured')
  return null
}

/** What went wrong turning notifications on, in plain words (no token from Firebase: its own line). */
export function pushErrorText(e: unknown): string {
  return noTokenError(e) ? t('profile.pushNoToken') : messageOf(e)
}

/**
 * The problem line under a notifications switch or card; in the app, notifications turned off for it in Android's
 * settings get a button straight there.
 */
export function PushProblem({ text }: { text: string }) {
  const t = useT()
  const settings = isApp() && text === t('profile.pushDeniedApp')
  return (
    <Banner tone="warn">
      <p>{text}</p>
      {settings && (
        <Button variant="secondary" className="mt-2" onClick={() => void openNotificationSettings()}>
          {t('profile.openSettings')}
        </Button>
      )}
    </Banner>
  )
}

/** On the day board until answered: one card offering a notification for each new booking. */
export function NotificationsPrompt() {
  const t = useT()
  const [on, setOn] = useSubscribed()
  const [dismissed, setDismissed] = useState(storage.get(DISMISSED) === '1')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!pushSupported() || on !== false || dismissed) return null
  return (
    <Card className="flex flex-col gap-3">
      <p className="font-semibold">{t('profile.pushPromptTitle')}</p>
      <p className="text-sm text-muted">{t('profile.pushPromptBody')}</p>
      {error && <PushProblem text={error} />}
      <div className="flex gap-2">
        <Button
          busy={busy}
          className="flex-1"
          onClick={async () => {
            setBusy(true)
            setError(null)
            try {
              const r = await turnOnPush()
              if (r === 'on') setOn(true)
              else setError(resultText(r))
            } catch (e) {
              setError(pushErrorText(e))
            } finally {
              setBusy(false)
            }
          }}
        >
          {t('profile.turnOn')}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            storage.set(DISMISSED, '1')
            setDismissed(true)
          }}
        >
          {t('profile.notNow')}
        </Button>
      </div>
    </Card>
  )
}

/** The switch on the profile screen. */
export function NotificationsRow() {
  const t = useT()
  const [on, setOn] = useSubscribed()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!pushSupported()) {
    return (
      <p className="text-sm text-muted">
        {needsHomeScreen()
          ? t('profile.pushIphoneHint')
          : t(isApp() ? 'profile.pushCantShowApp' : 'profile.pushCantShow')}
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-medium">{t('profile.bookingNotifications')}</p>
          <p className="text-sm text-muted">{t('profile.bookingNotificationsBody')}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(on)}
          aria-label={t('profile.bookingNotifications')}
          disabled={busy || on === null}
          onClick={async () => {
            setBusy(true)
            setError(null)
            try {
              if (on) {
                await turnOffPush()
                setOn(false)
              } else {
                const r = await turnOnPush()
                if (r === 'on') setOn(true)
                else setError(resultText(r))
              }
            } catch (e) {
              setError(pushErrorText(e))
            } finally {
              setBusy(false)
            }
          }}
          className={`relative h-8 w-14 shrink-0 rounded-full transition ${on ? 'border border-brand bg-brand' : 'border border-edge bg-raised'} disabled:opacity-50`}
        >
          <span className={`absolute top-1 h-6 w-6 rounded-full transition ${on ? 'left-7 bg-brand-ink' : 'left-1 bg-ink'}`} />
        </button>
      </div>
      {error && <PushProblem text={error} />}
    </div>
  )
}

/**
 * "Morning: today's bookings" and "Evening: tomorrow's bookings": the two day summaries (8 am and 8 pm), each a
 * switch, on unless switched off. A salon's people only (a kirana has none). A failed save says so and leaves the
 * switch as it was. On Pro, the owner has a third: "Monday (8 am): last week's numbers" (N01, `weekly`; the backend
 * sends null to anyone else), the same kind of notification choice, not a feature switch.
 */
export function SummariesRow() {
  const t = useT()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: proKeys.summaries, queryFn: summariesApi.get, retry: false })
  const features = usePlanFeatures()
  const [busy, setBusy] = useState<Which | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!q.data) return null
  const which: Which[] = ['morning', 'evening', ...(features.sees('WEEK_SUMMARY') && typeof q.data.weekly === 'boolean' ? (['weekly'] as const) : [])]
  const flip = async (w: Which) => {
    setBusy(w)
    setError(null)
    try {
      qc.setQueryData(proKeys.summaries, await summariesApi.set({ [w]: !q.data![w] }))
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <p className="text-sm text-muted">{t('profile.summariesIntro')}</p>
      {which.map((w) => (
        <label key={w} className="flex min-h-12 items-center justify-between gap-3">
          <span>{t(SUMMARY_TEXT[w])}</span>
          <input
            type="checkbox"
            role="switch"
            className="h-6 w-6 shrink-0 accent-brand"
            checked={q.data![w] === true}
            disabled={busy !== null}
            onChange={() => void flip(w)}
          />
        </label>
      ))}
      {error && <Banner tone="bad">{error}</Banner>}
    </div>
  )
}
