import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { confirmGooglePlay, subscriptionKeys, useSubscription } from '../../api/subscription'
import { isApiError, messageOf } from '../../api/errors'
import type { PlanName, SubscriptionView } from '../../api/types'
import { useShop } from '../../api/shop'
import { Banner, Button, Card, ErrorState, Loading, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { isApp } from '../../lib/platform'
import { changeInPlay, inAppErrorCode } from '../../lib/playBilling'
import { EnglishNext, PlanChoice, Problem } from './PlanParts'
import { above, inTrial, nextPlan, planName, priceOf, quote, timeIst } from './plans'
import { usePlanChange } from './planChange'
import { dayIst } from './text'

/**
 * Change plan (the owner, from Subscription): the plans as radios, what changes for the one picked, and one button.
 * An upgrade pays the difference for the days left now (UPI: then step 2, the new AutoPay; a card's AutoPay changes by
 * itself); a downgrade starts from the next payment. A Google Play subscriber changes on Google Play's own sheet.
 */
export function ChangePlanPage() {
  const t = useT()
  const shop = useShop()
  const sub = useSubscription()
  // Decided once, on the view the screen opened with: a change made here goes on to Subscription itself (with its
  // result), so this screen never sends him back without it when the view changes under it
  const opened = useRef<boolean | null>(null)
  if (opened.current === null && sub.data) opened.current = changeable(sub.data)
  return (
    <Page title={t('plans.changePlan')} back="/subscription" backReplace>
      {sub.isPending ? (
        <Loading />
      ) : sub.isError ? (
        <ErrorState message={messageOf(sub.error)} onRetry={() => void sub.refetch()} />
      ) : shop.myRole !== 'OWNER' || shop.status === 'SUSPENDED' || !opened.current ? (
        // Nothing to change here now (a helper, a month to pay first, the trial's pick): the Subscription page says why
        <Navigate to="/subscription" replace />
      ) : (
        <Change s={sub.data} shopId={shop.id} />
      )}
    </Page>
  )
}

/** Whether a change of plan can be made (or is waiting for its step 2) now. */
function changeable(s: SubscriptionView): boolean {
  const p = s.plans
  if (s.state !== 'AUTOPAY' && s.state !== 'PAID') return false
  if (p.change?.status === 'APPROVED') return false
  if (p.change?.status === 'PAID' && !p.change.card) return true
  const b = p.changeBlocked
  return b == null || (b === 'PLAN_CHANGE_TOO_CLOSE' && s.state === 'AUTOPAY') || (b === 'PLAN_CHANGE_IN_GOOGLE_PLAY' && isApp())
}

function Change({ s, shopId }: { s: SubscriptionView; shopId: string }) {
  const t = useT()
  const p = s.plans
  const change = usePlanChange(s)
  const next = nextPlan(p)
  const [picked, setPicked] = useState<PlanName>(next)
  const summary = useRef<HTMLDivElement>(null)
  const picks = useRef(0)
  // After a pick the summary under the cards is read out (a polite live region) and scrolled into view
  useEffect(() => {
    if (picks.current === 0) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    summary.current?.scrollIntoView?.({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }, [picked])
  const pick = (k: PlanName) => {
    picks.current++
    setPicked(k)
  }

  const w = p.change
  // Step 2 of a UPI upgrade: the new AutoPay (step 1, the difference, was paid here just now or on another phone)
  if (w && w.status === 'PAID' && !w.card) {
    const price = priceOf(p, w.plan)
    const here = change.paidHere != null
    return (
      <div className="flex flex-col gap-4">
        {here ? (
          <Banner tone="good">{t('plans.fallbackPaid', { amount: w.amountRupees, plan: planName(w.plan), day: dayIst(w.from) })}</Banner>
        ) : (
          <Banner tone="info" live={false}>
            {t('plans.paidOtherPhone', { amount: w.amountRupees, plan: planName(w.plan), time: timeIst(w.startedAt ?? w.from) })}
          </Banner>
        )}
        <div className="flex flex-col gap-2">
          {change.note && <Banner tone="info">{change.note}</Banner>}
          {change.problem && <Problem text={change.problem} />}
          <EnglishNext />
          <Button busy={change.busy} onClick={() => void change.start(w.plan)}>
            {t('plans.fallbackStep2', { price })}
          </Button>
          <p className="text-center text-sm font-medium">{t('plans.approveBy', { time: timeIst(w.approveBy), day: dayIst(w.approveBy) })}</p>
          {here && <p className="text-center text-sm text-muted">{t('subscription.approveOnce', { price, day: dayIst(w.from) })}</p>}
        </div>
        {here && (
          <p className="text-sm text-muted">
            {s.state === 'AUTOPAY' && p.autoPayPlan
              ? t('plans.fallbackLater', { oldPrice: priceOf(p, p.autoPayPlan), oldPlan: planName(p.autoPayPlan), day: dayIst(w.from) })
              : t('plans.fallbackLaterNoAutoPay', { day: dayIst(w.from) })}
          </p>
        )}
      </div>
    )
  }

  const tooClose = p.changeBlocked === 'PLAN_CHANGE_TOO_CLOSE'
  const pills = (k: PlanName) => [
    ...(k === p.plan ? [{ tone: 'brand' as const, label: t('plans.yourPlan') }] : []),
    ...(p.scheduledPlan && p.scheduledFrom && k === p.scheduledPlan && k !== p.plan ? [{ tone: 'muted' as const, label: t('plans.fromDayLabel', { day: dayIst(p.scheduledFrom) }) }] : []),
  ]
  return (
    <div className="flex flex-col gap-4">
      {change.note && <Banner tone="info">{change.note}</Banner>}
      <PlanChoice p={p} picked={picked} onPick={pick} pills={pills} intro={false} above={t('plans.pickOther')} />
      {tooClose ? (
        // Within about 25 hours of the next charge: no change starts (the bank's notice for the old amount has gone)
        <Banner tone="info" live={false}>
          {t('plans.tooClose', { price: priceOf(p, next), day: dayIst(s.accessUntil!), after: dayIst(p.changesFrom ?? s.accessUntil!) })}
        </Banner>
      ) : picked === next ? null : s.googlePlay ? (
        <PlayChange s={s} shopId={shopId} picked={picked} summary={summary} />
      ) : (
        <Summary s={s} picked={picked} summary={summary} change={change} />
      )}
    </div>
  )
}

/** What changes for the plan picked, and its one button. */
function Summary({ s, picked, summary, change }: { s: SubscriptionView; picked: PlanName; summary: React.RefObject<HTMLDivElement | null>; change: ReturnType<typeof usePlanChange> }) {
  const t = useT()
  const p = s.plans
  const day = dayIst(s.accessUntil!)
  const name = planName(picked)
  const price = priceOf(p, picked)
  // Whether the AutoPay is a card's: the backend says so once a change is waiting (else UPI, the main path)
  const card = Boolean(p.change?.card)
  let body: React.ReactNode
  let button: string
  let amount: number | null = null
  if (inTrial(s)) {
    body = (
      <>
        <p className="font-medium">{t('plans.trialSwitchTitle', { plan: name })}</p>
        <p className="text-sm">{t('plans.trialSwitch', { day, price })}</p>
        <p className="text-sm text-muted">{t(card ? 'plans.cardUpdate' : 'plans.newApproval')}</p>
      </>
    )
    button = t('plans.trialSwitchButton', { plan: name })
  } else if (above(picked, p.plan)) {
    // The backend's quote when it gave one for this pick (it differed: past midnight), else the same sum worked out here
    const served = change.served?.plan === picked ? change.served : null
    const q = served
      ? { amount: served.amountRupees, diff: served.diffRupees, daysLeft: served.daysLeft, cycle: served.cycleDays, exact: served.exact }
      : quote(p.prices[p.plan] ?? 0, p.prices[picked] ?? 0, s.accessUntil!)
    amount = q.amount
    body = (
      <>
        <p className="font-medium">{t('plans.upTitle', { plan: name })}</p>
        <p className="text-sm">{t('plans.upNow', { amount: q.amount, count: q.daysLeft, day })}</p>
        <p className="text-xs text-muted">{t('plans.upMath', { diff: q.diff, count: q.daysLeft, cycle: q.cycle, exact: q.exact })}</p>
        <p className="text-sm">{t('plans.upThen', { day, price })}</p>
        {p.scheduledPlan && p.scheduledPlan !== p.plan && !above(p.scheduledPlan, p.plan) && (
          <p className="text-sm">{t('plans.cancelsScheduled', { plan: planName(p.scheduledPlan), day })}</p>
        )}
        <p className="text-sm text-muted">{t(card ? 'plans.cardUpgrade' : 'plans.fallbackNote')}</p>
      </>
    )
    button = card ? t('plans.upButton', { amount: q.amount }) : t('plans.fallbackStep1', { amount: q.amount })
  } else {
    body = (
      <>
        <p className="font-medium">{t('plans.downTitle', { plan: name, day })}</p>
        <p className="text-sm">{t('plans.downKeep', { plan: planName(p.plan) })}</p>
        <p className="text-sm">{t('plans.downThen', { day, price })}</p>
        <p className="text-sm text-muted">{t(card ? 'plans.cardUpdate' : 'plans.newApproval')}</p>
      </>
    )
    button = t('plans.downButton', { day })
  }
  return (
    <>
      <div aria-live="polite" ref={summary}>
        <Card className="flex flex-col gap-2">{body}</Card>
      </div>
      <div className="flex flex-col gap-2">
        {change.problem && <Problem text={change.problem} />}
        {!card && <EnglishNext />}
        <Button busy={change.busy} onClick={() => void change.start(picked, amount)}>
          {button}
        </Button>
      </div>
    </>
  )
}

/**
 * A Google Play subscriber in the Play Store app: Google Play's own sheet changes the plan (an upgrade charged at once
 * with Google's own amount, a downgrade from the renewal). Our screen never shows a figure for it.
 */
function PlayChange({ s, shopId, picked, summary }: { s: SubscriptionView; shopId: string; picked: PlanName; summary: React.RefObject<HTMLDivElement | null> }) {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const p = s.plans
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const product = p.inAppProducts[picked]

  async function go() {
    if (!product) return
    setBusy(true)
    setProblem(null)
    try {
      const from = Object.values(p.inAppProducts).filter((x): x is string => Boolean(x) && x !== product)
      const choice = await changeInPlay(product, shopId, from, above(picked, p.plan))
      if (choice.choice !== 'GOOGLE_PLAY') return
      const view = await confirmGooglePlay(choice.purchaseToken)
      qc.setQueryData(subscriptionKeys.mine, view)
      navigate('/subscription', { replace: true })
    } catch (e) {
      const code = inAppErrorCode(e)
      if (code === 'NOT_HERE') setProblem(t('plans.playOnWeb'))
      else if (code === 'BILLING_UNAVAILABLE') setProblem(t('subscription.inAppUnavailable'))
      else if (code && !isApiError(e)) setProblem(t('subscription.couldntOpenPayment'))
      else setProblem(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  if (!isApp() || !product) return null
  return (
    <>
      <div aria-live="polite" ref={summary}>
        <Card className="flex flex-col gap-2">
          <p className="font-medium">{t('plans.trialSwitchTitle', { plan: planName(picked) })}</p>
          <p className="text-sm text-muted">{t('plans.playChange')}</p>
        </Card>
      </div>
      <div className="flex flex-col gap-2">
        {problem && <Banner tone="bad">{problem}</Banner>}
        <Button busy={busy} onClick={() => void go()}>
          {t('plans.trialSwitchButton', { plan: planName(picked) })}
        </Button>
      </div>
    </>
  )
}
