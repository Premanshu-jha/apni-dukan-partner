import { NotBookableYet } from './NotBookableYet'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { confirmGooglePlay, subscriptionKeys, useSubscription } from '../../api/subscription'
import { messageOf } from '../../api/errors'
import type { PlanName, SubscriptionView } from '../../api/types'
import { useShop } from '../../api/shop'
import { Banner, Button, Card, ErrorState, Loading, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { isApp } from '../../lib/platform'
import { changeInPlay, inAppErrorCode } from '../../lib/playBilling'
import { EnglishNext, PlanChoice, Problem } from './PlanParts'
import { above, inTrial, nextPlan, planName, priceOf, quote, timeIst, grouped } from './plans'
import { droppedText, type PlanOutcome, refusalText, type Shown, usePlanChange } from './planChange'
import { dayIst, playRetrying } from './text'

/** After a change's payment sheet closes, the page reads the subscription every 5 seconds for this long. */
const WATCH_MS = 90_000

/**
 * Change plan (the owner, from Subscription): the plans as radios, what changes for the one picked, and one button.
 * An upgrade pays the difference for the days left now (UPI: then step 2, the new AutoPay; a card's AutoPay changes by
 * itself); a downgrade starts from the next payment. A Google Play subscriber changes on Google Play's own sheet.
 */
export function ChangePlanPage() {
  const t = useT()
  const shop = useShop()
  const [watchUntil, setWatchUntil] = useState(0)
  const sub = useSubscription(watchUntil > 0)
  useEffect(() => {
    if (!watchUntil) return
    const id = setTimeout(() => setWatchUntil(0), Math.max(0, watchUntil - Date.now()))
    return () => clearTimeout(id)
  }, [watchUntil])
  // Decided once, on the view the screen opened with: a change made here goes on to Subscription itself (with its
  // result), so this screen never sends him back without it when the view changes under it
  const opened = useRef<boolean | null>(null)
  if (opened.current === null && sub.data) opened.current = changeable(sub.data)
  return (
    <Page title={t('plans.changePlan')} back="/subscription">
      {sub.isPending ? (
        <Loading />
      ) : sub.isError ? (
        <ErrorState message={messageOf(sub.error)} onRetry={() => void sub.refetch()} />
      ) : shop.myRole !== 'OWNER' || shop.status === 'SUSPENDED' || !opened.current ? (
        // Nothing to change here now (a helper, a month to pay first, the trial's pick): the Subscription page says why
        <Navigate to="/subscription" replace />
      ) : (
        <>
          <NotBookableYet />
          <Change s={sub.data} shopId={shop.id} onWatch={() => setWatchUntil(Date.now() + WATCH_MS)} />
        </>
      )}
    </Page>
  )
}

/** Whether a change of plan can be made (or is waiting for its step 2, or was just dropped with money on it) now. */
function changeable(s: SubscriptionView): boolean {
  const p = s.plans
  if (s.state !== 'AUTOPAY' && s.state !== 'PAID') return false
  // Google Play retrying a failed renewal (backend #149): pay another way first, never a Razorpay change beside it
  if (playRetrying(s)) return false
  if (p.change?.status === 'APPROVED') return false
  if (p.change?.status === 'PAID' && !p.change.card) return true
  const b = p.changeBlocked
  return b == null || (b === 'PLAN_CHANGE_TOO_CLOSE' && (s.state === 'AUTOPAY' || p.dropped?.money === 'KEPT')) || (b === 'PLAN_CHANGE_IN_GOOGLE_PLAY' && isApp())
}

/** Whether the Razorpay AutoPay pays by card: the backend's word, else a waiting change's (else UPI, the main path). */
export function byCard(s: SubscriptionView): boolean {
  return Boolean(s.plans.autoPayCard ?? s.plans.change?.card)
}

function Change({ s, shopId, onWatch }: { s: SubscriptionView; shopId: string; onWatch: () => void }) {
  const t = useT()
  const p = s.plans
  const change = usePlanChange(s, shopId, onWatch)
  const next = nextPlan(p)
  const [picked, setPicked] = useState<PlanName>(next)
  // "Choose Clozest Pro": what is paid now and from when comes under it, with the button that starts it; nothing is paid by it
  const [chosen, setChosen] = useState<PlanName | null>(null)
  const summary = useRef<HTMLDivElement>(null)
  const picks = useRef(0)
  // After "Choose" the summary under the cards is read out (the polite region below, always there) and scrolled into view
  useEffect(() => {
    if (picks.current === 0 || !chosen) return
    summary.current?.focus({ preventScroll: true })
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    summary.current?.scrollIntoView?.({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }, [chosen])
  const pick = (k: PlanName) => {
    setPicked(k)
    setChosen(null)
  }

  const w = p.change
  // Step 2 of a UPI upgrade: the new AutoPay (step 1, the difference, was paid here just now or on another phone)
  if (w && w.status === 'PAID' && !w.card) {
    const served = change.served?.plan === w.plan ? change.served : null
    const priceNow = served ? served.priceRupees : (p.prices[w.plan] ?? 0)
    const price = grouped(priceNow)
    const here = change.paidHere != null
    return (
      <div className="flex flex-col gap-4">
        {here ? (
          <Banner tone="good">{t('plans.fallbackPaid', { amount: grouped(w.amountRupees), plan: planName(w.plan), day: dayIst(w.from) })}</Banner>
        ) : (
          <Banner tone="info" live={false}>
            {t('plans.paidOtherPhone', { amount: grouped(w.amountRupees), plan: planName(w.plan), time: timeIst(w.startedAt ?? w.from) })}
          </Banner>
        )}
        <div className="flex flex-col gap-2">
          {change.note && <Note text={change.note} />}
          {change.problem && <Problem text={change.problem} />}
          <EnglishNext />
          {/* The new AutoPay starts on a later day: Razorpay's ₹5 check, said before the approve button (Pooja's H1) */}
          <p className="text-sm">{t('subscription.approveOnce', { price, day: dayIst(w.from) })}</p>
          <Button busy={change.busy} onClick={() => void change.start(w.plan, { amount: 0, price: priceNow })}>
            {t('plans.fallbackStep2', { price })}
          </Button>
          <p className="text-center text-sm font-medium">{t('plans.approveBy', { time: timeIst(w.approveBy), day: dayIst(w.approveBy) })}</p>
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
  // An upgrade can't start in the last hour before the cutoff when it needs two steps (upgradeBlocked)
  const upTooClose = above(picked, p.plan) && p.upgradeBlocked === 'PLAN_CHANGE_TOO_CLOSE'
  const pills = (k: PlanName) => [
    ...(k === p.plan ? [{ tone: 'brand' as const, label: t('plans.yourPlan') }] : []),
    ...(p.scheduledPlan && p.scheduledFrom && k === p.scheduledPlan && k !== p.plan ? [{ tone: 'muted' as const, label: t('plans.fromDayLabel', { day: dayIst(p.scheduledFrom) }) }] : []),
  ]
  return (
    <div className="flex flex-col gap-4">
      <PlanChoice
        p={p}
        picked={picked}
        onPick={pick}
        pills={pills}
        intro={false}
        above={picked === next && !tooClose ? t('plans.pickOther') : undefined}
        choose={
          picked === next || chosen === picked || tooClose || upTooClose || (s.googlePlay && (!isApp() || !p.inAppProducts[picked]))
            ? undefined
            : () => {
                picks.current++
                setChosen(picked)
              }
        }
      />
      {change.note && <Note text={change.note} />}
      {/* One polite region, always there, so each pick's summary is read out */}
      <div aria-live="polite" ref={summary} tabIndex={-1} className="flex flex-col gap-4">
        {tooClose || upTooClose ? (
          <TooClose s={s} upgradeOnly={!tooClose} />
        ) : chosen !== picked ? null : s.googlePlay ? (
          <PlayChange s={s} shopId={shopId} picked={picked} />
        ) : (
          <Summary s={s} picked={picked} change={change} />
        )}
      </div>
    </div>
  )
}

/** A note (info), its lines as paragraphs. */
function Note({ text }: { text: string }) {
  return (
    <Banner tone="info">
      {text.split('\n').map((line) => (
        <p key={line}>{line}</p>
      ))}
    </Banner>
  )
}

/**
 * Within about 25 hours of the next charge: no change starts (the bank's notice for the old amount has gone); an
 * upgrade that needs two steps, from an hour earlier (a downgrade still can). With a change dropped with money on it,
 * what was paid and what happens now.
 */
function TooClose({ s, upgradeOnly }: { s: SubscriptionView; upgradeOnly: boolean }) {
  const t = useT()
  const p = s.plans
  // The day after the next charge, as the backend works it out (PlanRules.changesFrom), when it doesn't say
  const after = dayIst(p.changesFrom ?? new Date(Date.parse(s.accessUntil!) + 86_400_000).toISOString())
  const dropped = droppedText(s)
  // Step 1 paid in time, step 2 not: what was paid and what happens now says it all (38p, 38q)
  if (dropped && p.dropped?.money === 'KEPT') {
    return (
      <Banner tone="info" live={false}>
        {dropped}
      </Banner>
    )
  }
  return (
    <>
      {dropped && (
        <Banner tone="info" live={false}>
          {dropped}
        </Banner>
      )}
      <Banner tone="info" live={false}>
        {t(upgradeOnly ? 'plans.upgradeTooClose' : 'plans.tooClose', { price: priceOf(p, nextPlan(p)), day: dayIst(s.accessUntil!), after })}
      </Banner>
    </>
  )
}

/** What changes for the plan picked, and its one button. */
function Summary({ s, picked, change }: { s: SubscriptionView; picked: PlanName; change: ReturnType<typeof usePlanChange> }) {
  const t = useT()
  const p = s.plans
  const day = dayIst(s.accessUntil!)
  const name = planName(picked)
  // The backend's figures when it gave others for this pick than were shown (past midnight, a new price)
  const served = change.served?.plan === picked ? change.served : null
  const priceNow = served ? served.priceRupees : (p.prices[picked] ?? 0)
  const price = grouped(priceNow)
  const card = byCard(s)
  let body: React.ReactNode
  let button: string
  let shown: Shown = { amount: 0, price: priceNow }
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
    const q = served
      ? { amount: served.amountRupees, diff: served.diffRupees, daysLeft: served.daysLeft, cycle: served.cycleDays, exact: served.exact }
      : quote(p.prices[p.plan] ?? 0, p.prices[picked] ?? 0, s.accessUntil!)
    shown = { amount: q.amount, price: priceNow }
    body = (
      <>
        <p className="font-medium">{t('plans.upTitle', { plan: name })}</p>
        <p className="text-sm">{t('plans.upNow', { amount: grouped(q.amount), count: q.daysLeft, day })}</p>
        <p className="text-xs text-muted">{t('plans.upMath', { diff: grouped(q.diff), count: q.daysLeft, cycle: q.cycle, exact: q.exact })}</p>
        <p className="text-sm">{t('plans.upThen', { day, price })}</p>
        {p.scheduledPlan && p.scheduledPlan !== p.plan && !above(p.scheduledPlan, p.plan) && (
          <p className="text-sm">{t('plans.cancelsScheduled', { plan: planName(p.scheduledPlan), day })}</p>
        )}
        <p className="text-sm text-muted">{t(card ? 'plans.cardUpgrade' : 'plans.fallbackNote')}</p>
      </>
    )
    button = card ? t('plans.upButton', { amount: grouped(q.amount) }) : t('plans.fallbackStep1', { amount: grouped(q.amount) })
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
      <Card className="flex flex-col gap-2">{body}</Card>
      <div className="flex flex-col gap-2">
        {change.problem && <Problem text={change.problem} />}
        {!card && <EnglishNext />}
        <Button busy={change.busy} onClick={() => void change.start(picked, shown)}>
          {button}
        </Button>
      </div>
    </>
  )
}

/**
 * A Google Play subscriber in the Play Store app: Google Play's own sheet changes the plan (an upgrade charged at once
 * with Google's own amount, a downgrade from the renewal). Our screen never shows a figure for it. Google charged but
 * our confirm didn't go through: the Subscription page checks that same purchase again (never "pay again").
 */
function PlayChange({ s, shopId, picked }: { s: SubscriptionView; shopId: string; picked: PlanName }) {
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
      let choice
      try {
        choice = await changeInPlay(product, shopId, from, above(picked, p.plan))
      } catch (e) {
        const code = inAppErrorCode(e)
        if (code === 'NOT_HERE') setProblem(t('plans.playOnWeb'))
        else if (code === 'BILLING_UNAVAILABLE') setProblem(t('subscription.inAppUnavailable'))
        else if (code === 'UNAVAILABLE' || code === 'NO_PRODUCT' || code === 'BUSY') setProblem(t('subscription.couldntOpenPayment'))
        else setProblem(t('subscription.googlePlayFailed'))
        return
      }
      if (choice.choice !== 'GOOGLE_PLAY') return
      try {
        qc.setQueryData(subscriptionKeys.mine, await confirmGooglePlay(choice.purchaseToken))
        navigate('/subscription', { replace: true })
      } catch (e) {
        const outcome: PlanOutcome = { kind: 'playChecking', purchaseToken: choice.purchaseToken }
        if (refusalText(e, s) || (e as { code?: string })?.code === 'PLAY_PURCHASE_INVALID' || (e as { code?: string })?.code === 'PLAY_PURCHASE_TAKEN') {
          setProblem(refusalText(e, s) ?? messageOf(e))
        } else {
          navigate('/subscription', { replace: true, state: { planOutcome: outcome } })
        }
      }
    } finally {
      setBusy(false)
    }
  }

  if (!isApp() || !product) return null
  return (
    <>
      <Card className="flex flex-col gap-2">
        <p className="font-medium">{t('plans.trialSwitchTitle', { plan: planName(picked) })}</p>
        <p className="text-sm text-muted">{t('plans.playChange')}</p>
      </Card>
      <div className="flex flex-col gap-2">
        {problem && <Banner tone="bad">{problem}</Banner>}
        <Button busy={busy} onClick={() => void go()}>
          {t('plans.trialSwitchButton', { plan: planName(picked) })}
        </Button>
      </div>
    </>
  )
}
