import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { isApiError, messageOf } from '../../api/errors'
import { stopAutoPay, subscriptionKeys } from '../../api/subscription'
import type { SubscriptionView } from '../../api/types'
import { STEP_BACK } from '../../components/movements'
import { Banner, Button, Sheet } from '../../components/ui'
import { useT } from '../../i18n'
import { playSubscriptionsUrl } from '../../lib/playBilling'
import { dayIst } from './text'

/** The Play Store's own page for the salon's subscription (Google Play renewals are stopped there, never here). */
function playPage(s: SubscriptionView): string | null {
  const p = s.plans
  const product = p.inAppProducts[p.autoPayPlan ?? p.plan] ?? s.inAppProductId
  return product ? playSubscriptionsUrl(product) : null
}

/**
 * The owner's Stop AutoPay (M2). Razorpay's AutoPay: asked first, Stop and Cancel side by side and alike (nothing pushes
 * either way), then POST stop-autopay. Google Play's: the Play Store's page, opened at once (the backend can't stop it).
 */
export function StopAutoPay({ s, onStopped }: { s: SubscriptionView; onStopped: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const play = s.googlePlay ? playPage(s) : null
  if (s.googlePlay) {
    return play ? (
      // A plain link: the app hands play.google.com to the Play Store app
      <a href={play} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-raised px-5 font-medium text-ink">
        {t('subscription.stopAutoPay')}
      </a>
    ) : null
  }
  async function stop() {
    if (busy) return
    setBusy(true)
    setProblem(null)
    try {
      const view = await stopAutoPay()
      qc.setQueryData(subscriptionKeys.mine, view)
      setAsking(false)
      onStopped()
    } catch (e) {
      if (isApiError(e, 'STOP_IN_GOOGLE_PLAY')) {
        // Google Play renews it after all: its own page
        const url = playPage(s)
        if (url) window.location.assign(url)
        setAsking(false)
        void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
      } else {
        setProblem(messageOf(e))
      }
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Button variant="secondary" onClick={() => setAsking(true)}>
        {t('subscription.stopAutoPay')}
      </Button>
      <Sheet stepBack={STEP_BACK} open={asking} title={t('subscription.stopAutoPayTitle')} onClose={() => !busy && setAsking(false)} busy={busy}>
        <div className="flex flex-col gap-3">
          {/* The day the paid month (or the trial) ends: after it, unpaid, customers can't find the salon (Deepak) */}
          <p>{t('subscription.stopAutoPayAsk', { day: s.accessUntil ? dayIst(s.accessUntil) : '' })}</p>
          {problem && <Banner tone="bad">{problem}</Banner>}
          <Button variant="secondary" busy={busy} keepFocus onClick={() => void stop()}>
            {t('subscription.stopAutoPay')}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => setAsking(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </>
  )
}
