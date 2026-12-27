import { NotBookableYet, useNotBookable } from './NotBookableYet'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import {
  confirmDifference,
  confirmGooglePlay,
  confirmPayment,
  confirmPlanApproval,
  type PaymentAnswer,
  startCheckout,
  subscriptionKeys,
  useSubscription,
} from '../../api/subscription'
import { isApiError, messageOf } from '../../api/errors'
import type { PlanName, SubscriptionView } from '../../api/types'
import { useShop } from '../../api/shop'
import { Banner, Button, Card, ErrorState, Loading, Page } from '../../components/ui'
import { spaceBefore, t, useT } from '../../i18n'
import { CheckoutStopped, payWithRazorpay } from '../../lib/razorpay'
import { screensBehind } from '../../lib/nav'
import { isApp } from '../../lib/platform'
import { chooseInApp, inAppErrorCode, onLatePurchase, playSubscriptionsUrl, unconfirmedPurchases } from '../../lib/playBilling'
import { dayIst, daysLeft, payByDay, playRetrying, whatEnded } from './text'
import { useWriteToUsHref } from '../help/HelpButton'
import { AskedHere } from '../help/HowTo'
import { above, cheapest, inTrial, nextPlan, planName, priceOf, timeIst, grouped } from './plans'
import { EnglishNext, LockedCard, PlanChoice, Problem, ReadOnlyPlans, WhatsIn } from './PlanParts'
import { StopAutoPay } from './StopAutoPay'
import { doneText, droppedText, type PlanOutcome, refusalText, settled, usePlanChange } from './planChange'

/** After a checkout, the page reads the subscription every 5 seconds for this long (Razorpay's word may lag). */
const WATCH_MS = 90_000
/** The server's first reminder before a trial or a paid month ends (SubscriptionNoticeJob.REMIND_DAYS). */
const REMINDED_DAYS_BEFORE = 7

/**
 * The salon's subscription: what it costs, until when it is paid, and (the owner) the button that opens Razorpay's
 * checkout: approve AutoPay once with the UPI PIN (or pay by card or netbanking).
 */
export function SubscriptionPage() {
  const t = useT()
  const shop = useShop()
  const [watchUntil, setWatchUntil] = useState(0)
  const watching = watchUntil > 0
  const sub = useSubscription(watching)
  // Stop watching once the time is up (or AutoPay showed up)
  useEffect(() => {
    if (!watching) return
    if (sub.data?.state === 'AUTOPAY' && !sub.data.plans?.change) {
      setWatchUntil(0)
      return
    }
    const t = setTimeout(() => setWatchUntil(0), Math.max(0, watchUntil - Date.now()))
    return () => clearTimeout(t)
  }, [watching, watchUntil, sub.data?.state, sub.data?.plans?.change])
  return (
    <Page title={t('subscription.title')} back={screensBehind() > 0 ? true : '/more'}>
      {sub.isPending ? (
        <Loading />
      ) : sub.isError ? (
        <ErrorState message={messageOf(sub.error)} onRetry={() => void sub.refetch()} />
      ) : (
        <Details
          s={sub.data}
          shopId={shop.id}
          owner={shop.myRole === 'OWNER'}
          ownerName={shop.ownerName}
          suspended={shop.status === 'SUSPENDED'}
          onWatch={() => setWatchUntil(Date.now() + WATCH_MS)}
        />
      )}
    </Page>
  )
}

/** What the owner just did, for the line at the top. */
type Outcome =
  | { kind: 'autopay'; firstOn: string | null; price: string }
  | { kind: 'checking'; answer: PaymentAnswer }
  | { kind: 'googlePlay' }
  // Google Play took the money but we couldn't confirm it yet (network): never "pay again", check this same purchase
  | { kind: 'checkingPlay'; purchaseToken: string; change?: boolean }
  // A slow payment Google Play is still waiting for
  | { kind: 'playPending' }

/**
 * What the owner may do here (the first branch that holds, as before the plans): NONE (not approved), AUTOPAY, NOT_OPEN
 * (the Play Store app before Google Play is set up for that plan), NOT_READY (payments not set up), LATER (the app
 * before its paying opens), PAY_APP, PAY_WEB.
 */
type Mode = 'NONE' | 'AUTOPAY' | 'NOT_OPEN' | 'NOT_READY' | 'LATER' | 'PAY_APP' | 'PAY_WEB'

function modeOf(s: SubscriptionView, productId: string | null): Mode {
  if (s.state === 'NONE') return 'NONE'
  if (s.state === 'AUTOPAY') return 'AUTOPAY'
  if (isApp() && !productId) return 'NOT_OPEN'
  if (!s.paymentsReady) return 'NOT_READY'
  if (isApp() && s.inAppPayFrom && Date.parse(s.inAppPayFrom) > Date.now()) return 'LATER'
  return isApp() ? 'PAY_APP' : 'PAY_WEB'
}

function Details({
  s,
  shopId,
  owner,
  ownerName,
  suspended,
  onWatch,
}: {
  s: SubscriptionView
  shopId: string
  owner: boolean
  ownerName: string
  suspended: boolean
  onWatch: () => void
}) {
  const t = useT()
  const navigate = useNavigate()
  const location = useLocation()
  const writeToUs = useWriteToUsHref()
  const p = s.plans
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // A change of plan just made on Change plan (handed over when it replaced this screen)
  const handed = (location.state as { planOutcome?: PlanOutcome } | null)?.planOutcome ?? null
  // Google Play charged for a change and our confirm didn't go through: "checking" with that same purchase
  const [outcome, setOutcome] = useState<Outcome | null>(() => (handed?.kind === 'playChecking' ? { kind: 'checkingPlay', purchaseToken: handed.purchaseToken, change: true } : null))
  const [planOutcome, setPlanOutcome] = useState<PlanOutcome | null>(() => (handed?.kind === 'playChecking' ? null : handed))
  const step2 = usePlanChange(s, shopId, onWatch)
  // Stop AutoPay tapped and confirmed here (M2)
  const [stopped, setStopped] = useState(false)
  // The plan to pay for. A paid month that ended unpaid: the plan that month was on. In the trial and after it: none
  // until the owner taps one (no plan is preselected for them, so the choice is the owner's own), and the pay
  // button waits for that tap
  const [picked, setPicked] = useState<PlanName | null>(() => (s.paidUntil && s.state !== 'TRIAL' ? (p.autoPayPlan ?? p.plan) : null))
  // Left the page meanwhile: don't open Razorpay's sheet over another screen
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  // A change approved just now: read the subscription until Razorpay's word comes
  useEffect(() => {
    if (planOutcome?.kind === 'approved' || planOutcome?.kind === 'checking') onWatch()
    // once, for the change handed over
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The Play Store app pays through Google Play's products: none set up yet, nothing can be paid there
  const mode = modeOf(s, Object.values(p.inAppProducts).find(Boolean) ?? s.inAppProductId ?? null)
  // Which plan a payment here is for: the radios' pick where they show, else the plan AutoPay or the month is on
  const chooses = owner && !suspended && (mode === 'PAY_APP' || mode === 'PAY_WEB') && s.state !== 'PAID'
  const payPlan: PlanName | null = chooses ? picked : (p.autoPayPlan ?? p.plan)
  // Printed as it is ("₹1500"), not grouped; null until a plan is picked
  const price = payPlan ? priceOf(p, payPlan) : null

  function productFor(plan: PlanName): string | null {
    return p.inAppProducts[plan] ?? null
  }

  function afterwards() {
    void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
    onWatch()
  }

  async function confirm(answer: PaymentAnswer, firstOn: string | null, paidPrice: string) {
    try {
      const view = await confirmPayment(answer)
      qc.setQueryData(subscriptionKeys.mine, view)
      setOutcome({ kind: 'autopay', firstOn, price: paidPrice })
      setProblem(null)
    } catch (e) {
      if (isApiError(e, 'PAYMENT_NOT_CONFIRMED')) {
        setOutcome(null)
        setProblem(messageOf(e))
      } else {
        // Approved at Razorpay but not confirmed here (network): never ask to pay again; check this same answer
        setOutcome({ kind: 'checking', answer })
      }
      afterwards()
    }
  }

  /**
   * A Google Play purchase to tell the backend about (just bought, found unconfirmed on the phone, or finished
   * later). Done: the page shows it; still pending at Google: says so and watches; not confirmed (network, Google
   * slow): "checking" with Check again, never "pay again". {@code found}: one found on the phone when the page opened,
   * not just paid: if the backend doesn't take it (a purchase the salon replaced or dropped), nothing is said. Never
   * throws.
   */
  async function confirmPlay(purchaseToken: string, pending: boolean, found = false) {
    if (pending) {
      setOutcome({ kind: 'playPending' })
      afterwards()
      return
    }
    try {
      const view = await confirmGooglePlay(purchaseToken)
      qc.setQueryData(subscriptionKeys.mine, view)
      setProblem(null)
      if (view.state === 'AUTOPAY' || view.googlePlay) {
        setOutcome({ kind: 'googlePlay' })
      } else {
        setOutcome({ kind: 'playPending' })
        afterwards()
      }
    } catch (e) {
      if (isApiError(e, 'PLAY_PURCHASE_INVALID') || isApiError(e, 'PLAY_PURCHASE_TAKEN')) {
        setOutcome(null)
        if (!found) setProblem(messageOf(e))
      } else if (!found) {
        setOutcome({ kind: 'checkingPlay', purchaseToken })
      }
    }
  }

  // The Play Store app: a Google Play purchase the backend doesn't have yet (paid while the network dropped, the app
  // closed, or a slow payment that finished later) is sent again when the page opens, and when it finishes later.
  // Any plan's product (one per plan)
  const productIds = isApp() && owner ? [...new Set([...Object.values(p.inAppProducts), s.inAppProductId].filter((x): x is string => Boolean(x)))] : []
  const productKey = productIds.join(',')
  useEffect(() => {
    if (!productKey) return
    let live = true
    void (async () => {
      for (const id of productKey.split(',')) {
        const found = await unconfirmedPurchases(id)
        if (!live) return
        if (found[0]) {
          void confirmPlay(found[0].purchaseToken, false, true)
          return
        }
      }
    })()
    const stop = onLatePurchase((x) => {
      if (live) void confirmPlay(x.purchaseToken, Boolean(x.pending))
    })
    return () => {
      live = false
      stop()
    }
    // confirmPlay only sets state: once per set of products
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productKey])

  async function pay() {
    setBusy(true)
    setProblem(null)
    setOutcome(null)
    const plan = payPlan
    const paidPrice = price
    if (!plan || !paidPrice) {
      setBusy(false)
      return
    }
    try {
      // The Play Store app: Google's choice screen first (user choice billing). Google Play picked: Google charged,
      // the backend checks it; Razorpay picked: Razorpay's checkout as on the website, with Google's token
      let token: string | undefined
      if (isApp()) {
        const product = productFor(plan)
        if (!product) {
          setProblem(t('subscription.couldntOpenPayment'))
          return
        }
        const choice = await chooseInApp(product, shopId)
        if (choice.choice === 'CANCELLED') return
        if (choice.choice === 'GOOGLE_PLAY') {
          // Paid at Google: confirmed even if the owner left the page meanwhile (the next visit would find it too)
          await confirmPlay(choice.purchaseToken, Boolean(choice.pending))
          return
        }
        if (!here.current) return
        token = choice.externalTransactionToken
      }
      const checkout = await startCheckout(token, plan)
      if (!here.current) return
      const answer = await payWithRazorpay(checkout, () => here.current)
      await confirm(
        {
          razorpayPaymentId: answer.razorpay_payment_id,
          razorpaySubscriptionId: answer.razorpay_subscription_id,
          razorpaySignature: answer.razorpay_signature,
        },
        checkout.firstChargeAt,
        paidPrice,
      )
    } catch (e) {
      if (e instanceof CheckoutStopped) {
        if (e.reason === 'FAILED') {
          setProblem(t('subscription.failedMoneyTaken', { reason: e.message }))
        } else if (e.reason === 'LOAD') {
          setProblem(t('subscription.couldntOpenPayment'))
        }
        // CLOSED: the owner closed it; nothing to say (a payment approved in the UPI app still shows up)
      } else if (inAppErrorCode(e) && !isApiError(e)) {
        const code = inAppErrorCode(e)
        if (code === 'ALREADY_OWNED') {
          // Paid with Google Play before, and we never heard: that purchase is confirmed now (no second payment)
          const found = await unconfirmedPurchases(productFor(plan)!)
          if (found[0]) await confirmPlay(found[0].purchaseToken, false)
          else setProblem(t('subscription.googlePlayAlreadyOwned'))
        } else if (code === 'BILLING_UNAVAILABLE') {
          setProblem(t('subscription.inAppUnavailable'))
        } else if (code === 'UNAVAILABLE' || code === 'NO_PRODUCT' || code === 'BUSY') {
          // Google's choice screen didn't open (Google not answering, the product not set up)
          setProblem(t('subscription.couldntOpenPayment'))
        } else {
          // The sheet opened and Google's payment failed
          setProblem(t('subscription.googlePlayFailed'))
        }
      } else if (isApiError(e, 'PAY_IN_APP_LATER')) {
        // The free or paid time isn't over yet (another phone, an old page): the page shows from when
        void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
      } else if (isApiError(e, 'PLAN_CHANGE_WAITING')) {
        // A change of plan is in progress (another phone): the page shows it
        void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
      } else if (!isApiError(e, 'ALREADY_SUBSCRIBED')) {
        setProblem(refusalText(e, s) ?? messageOf(e))
      }
      afterwards()
    } finally {
      setBusy(false)
    }
  }

  async function checkPlayAgain(purchaseToken: string) {
    setBusy(true)
    try {
      await confirmPlay(purchaseToken, false)
    } finally {
      setBusy(false)
    }
  }

  async function checkAgain(answer: PaymentAnswer) {
    setBusy(true)
    try {
      await confirm(answer, null, price ?? '')
    } finally {
      setBusy(false)
    }
  }

  /** A change's answer that didn't reach us: sent again (the same answer, never a new payment or approval). */
  async function checkChangeAgain(o: Extract<PlanOutcome, { kind: 'checking' | 'diffChecking' }>) {
    setBusy(true)
    try {
      const view = o.kind === 'checking' ? await confirmPlanApproval(o.approval) : await confirmDifference(o.answer)
      qc.setQueryData(subscriptionKeys.mine, view)
      setPlanOutcome(o.kind === 'checking' ? { kind: 'approved', change: o.change } : null)
      onWatch()
    } catch (e) {
      if (isApiError(e, 'PAYMENT_NOT_CONFIRMED')) {
        setPlanOutcome(null)
        setProblem(t('plans.errNotConfirmed'))
      }
    } finally {
      setBusy(false)
    }
  }

  const notBookable = useNotBookable() !== null
  const autoPayNow = s.state === 'AUTOPAY'
  const trial = inTrial(s)
  // Over, and no plan was ever chosen: not paid for a month, no AutoPay
  const over = (s.state === 'GRACE' || s.state === 'HIDDEN') && !s.paidUntil && !p.autoPayPlan && !s.autoPayFailed && cheapest(p) !== ''
  const waiting = p.change
  // The new AutoPay approved, Razorpay's word still coming: no second change meanwhile
  const confirming = waiting?.status === 'APPROVED'
  // Step 1 (the difference) paid, step 2 (the new AutoPay) still to do
  const step2Due = waiting?.status === 'PAID' && !waiting.card && Date.parse(waiting.approveBy) > Date.now()
  const inFlight = confirming || step2Due
  // The backend's price when it gave another for step 2 than was shown (a new price): shown, the tap asked again
  const step2Price = waiting && step2.served?.plan === waiting.plan ? step2.served.priceRupees : waiting ? (p.prices[waiting.plan] ?? 0) : 0
  const blocked = p.changeBlocked
  // Google Play retrying a failed renewal (backend #149): no change of plan here meanwhile (a Razorpay change would be
  // a second AutoPay beside Google's); paying another way comes first
  const retrying = playRetrying(s)
  const canChange =
    owner && !suspended && !inFlight && !retrying && (s.state === 'AUTOPAY' || s.state === 'PAID') &&
    (blocked == null || (blocked === 'PLAN_CHANGE_TOO_CLOSE' && autoPayNow) || (blocked === 'PLAN_CHANGE_IN_GOOGLE_PLAY' && isApp()))
  const changeLine = owner && !suspended && !s.googlePlay && !retrying && !trial && (s.state === 'AUTOPAY' || s.state === 'PAID') && blocked !== 'PLAN_CHANGE_UNPAID'
  const listed = owner && !suspended && (chooses || mode === 'NONE' || mode === 'NOT_OPEN' || mode === 'NOT_READY' || mode === 'LATER')
  // A change made here: its result, once the view says it is through (or that it didn't go through)
  const result =
    planOutcome?.kind === 'done' ? doneText(planOutcome.change) : planOutcome?.kind === 'approved' && !waiting ? settled(planOutcome.change, s) : null
  const resultGood = planOutcome?.kind === 'done' || (planOutcome?.kind === 'approved' && result === doneText(planOutcome.change))
  return (
    <div className="flex flex-col gap-4">
      {outcome?.kind === 'autopay' && autoPayNow && (
        <Banner tone="good">
          {outcome.firstOn
            ? t('subscription.autoPayOnFirst', { price: outcome.price, day: dayIst(outcome.firstOn) })
            : t(notBookable ? 'subscription.autoPayOnNowOnly' : 'subscription.autoPayOnNow', { price: outcome.price })}
        </Banner>
      )}
      {outcome?.kind === 'googlePlay' && <Banner tone="good">{t('subscription.googlePlayDone')}</Banner>}
      {stopped && <Banner tone="info">{t('subscription.stopAutoPayDone')}</Banner>}
      {outcome?.kind === 'playPending' && !autoPayNow && <Banner tone="info">{t('subscription.googlePlayPending')}</Banner>}
      {/* A change of plan's purchase is checked while AutoPay is already on */}
      {outcome?.kind === 'checkingPlay' && (!autoPayNow || outcome.change) && (
        <Banner tone="info">
          <p>{t('subscription.googlePlayChecking')}</p>
          <Button variant="secondary" busy={busy} onClick={() => void checkPlayAgain(outcome.purchaseToken)}>
            {t('subscription.checkAgain')}
          </Button>
        </Banner>
      )}
      {outcome?.kind === 'checking' && !autoPayNow && (
        <Banner tone="info">
          <p>{t('subscription.checking')}</p>
          <Button variant="secondary" busy={busy} onClick={() => void checkAgain(outcome.answer)}>
            {t('subscription.checkAgain')}
          </Button>
        </Banner>
      )}
      {result && <Banner tone={resultGood ? 'good' : planOutcome?.kind === 'approved' && Date.now() >= Date.parse(planOutcome.change.approveBy) ? 'warn' : 'info'}>{result}</Banner>}
      {owner && (planOutcome?.kind === 'checking' || planOutcome?.kind === 'diffChecking') && (
        <Banner tone="info">
          <p>{planOutcome.kind === 'checking' ? t('plans.changingTo', { plan: planName(planOutcome.change.plan) }) : t('subscription.checking')}</p>
          <Button variant="secondary" className="mt-2" busy={busy} onClick={() => void checkChangeAgain(planOutcome)}>
            {t('subscription.checkAgain')}
          </Button>
        </Banner>
      )}
      {owner && confirming && planOutcome?.kind !== 'checking' && (
        <Banner tone="info">{t('plans.changingTo', { plan: planName(waiting.plan) })}</Banner>
      )}
      {owner && !suspended && step2Due && planOutcome?.kind !== 'diffChecking' && (
        <>
          <Banner tone="info" live={false}>
            <p>{t('plans.step2Waiting', { amount: grouped(waiting.amountRupees), plan: planName(waiting.plan), day: dayIst(waiting.from) })}</p>
            <p className="mt-1 font-medium">{t('plans.approveBy', { time: timeIst(waiting.approveBy), day: dayIst(waiting.approveBy) })}</p>
          </Banner>
          <div className="flex flex-col gap-2">
            {step2.note && <Banner tone="info">{step2.note}</Banner>}
            {step2.problem && <Problem text={step2.problem} />}
            <EnglishNext />
            {/* Step 2's AutoPay starts on the next payment day: Razorpay's ₹5 check before the button (Pooja's H1) */}
            <p className="text-sm">{t('subscription.approveOnce', { price: grouped(step2Price), day: dayIst(waiting.from) })}</p>
            <Button busy={step2.busy} onClick={() => void step2.start(waiting.plan, { amount: 0, price: step2Price })}>
              {t('plans.fallbackStep2', { price: grouped(step2Price) })}
            </Button>
          </div>
        </>
      )}
      {owner && !suspended && p.dropped && !waiting && (
        // A change dropped with money on it: what was paid, and what happens now (or that it goes back)
        <Banner tone="info" live={false}>
          {droppedText(s)}
        </Banner>
      )}
      {suspended && (
        <Banner tone="warn" live={false}>
          {t('subscription.suspendedBefore')} <Link to={writeToUs} className="underline">{t('subscription.suspendedLink')}</Link>
          {spaceBefore(t('subscription.suspendedAfter'))}{t('subscription.suspendedAfter')}
        </Banner>
      )}
      {s.autoPayStopPending && (
        // Razorpay was asked to cancel the AutoPay and hasn't said it did (it is asked again until it does): not "stopped"
        <Banner tone="info" live={false}>
          {t('subscription.autoPayStopPending')}
        </Banner>
      )}
      {s.googlePlayStopPending && (
        // The same for a Google Play renewal: Google hasn't confirmed the stop yet
        <Banner tone="info" live={false}>
          {t('subscription.googlePlayStopPending')}
        </Banner>
      )}
      {s.state === 'HIDDEN' && s.enforced && (
        <Banner tone="bad" live={false}>
          {t('subscription.hiddenUntilPaid')}
        </Banner>
      )}
      {s.state === 'GRACE' && (
        <Banner tone={s.enforced ? 'warn' : 'info'} live={false}>
          {s.enforced
            ? t('subscription.gracePayBy', { what: whatEnded(s), day: payByDay(s) })
            : t('subscription.gracePlease', { what: whatEnded(s) })}
        </Banner>
      )}
      {s.autoPayFailed && s.googlePlay ? (
        <Banner tone="warn" live={false}>
          {t('subscription.autoPayFailedGooglePlay')}
        </Banner>
      ) : retrying ? (
        // Never the bank-or-UPI advice of a Razorpay AutoPay: Google's payment method, or paying another way here
        <Banner tone="warn" live={false}>
          <p>
            {/* In the Play Store app no other way to pay is offered meanwhile (Google may refuse it while it holds the
                subscription: to verify on the Play test track), so the line ends at the Play Store */}
            {s.state === 'PAID' || s.state === 'TRIAL'
              ? t(isApp() ? 'subscription.playRetryingPaidApp' : 'subscription.playRetryingPaid', { day: dayIst(s.accessUntil!) })
              : t(isApp() ? 'subscription.playRetryingApp' : 'subscription.playRetrying')}
          </p>
          {s.inAppProductId && (
            // A plain link: the app hands play.google.com to the Play Store app
            <a href={playSubscriptionsUrl(p.inAppProducts[p.plan] ?? s.inAppProductId)} className="inline-flex min-h-12 items-center font-medium underline">
              {t('subscription.googlePlayManageButton')}
            </a>
          )}
        </Banner>
      ) : (
        s.autoPayFailed && (s.state === 'TRIAL' || s.state === 'PAID') && (
          <Banner tone="warn" live={false}>
            {t('subscription.autoPayFailedLong')}
          </Banner>
        )
      )}

      <Card className="flex flex-col gap-2">
        <p className="text-sm text-muted">{t('subscription.forYourSalon')}</p>
        {s.state === 'NONE' ? (
          <>
            <p className="text-2xl font-bold">{t('plans.fromPrice', { price: cheapest(p) })}</p>
            <p className="text-sm text-muted">{t('plans.noGst')}</p>
            <p className="text-sm text-muted">{t('subscription.freeOnceApproved')}</p>
          </>
        ) : trial && (s.state === 'TRIAL' || autoPayNow) ? (
          // The free trial: until when it is free, then what it costs at least and that the plan is the owner's to choose. Never the
          // price of the plan the trial gives, which nobody chose. With AutoPay set up it is chosen: that plan and its price
          <>
            <p className="text-2xl leading-tight font-bold">{t('plans.freeUntil', { day: dayIst(s.trialEndsAt!) })}</p>
            {autoPayNow ? (
              <p>{t('plans.thenPlan', { plan: planName(nextPlan(p)), price: priceOf(p, nextPlan(p)) })}</p>
            ) : (
              cheapest(p) && <p>{t('plans.thenFrom', { price: cheapest(p) })}</p>
            )}
            {/* Beside the first price he sees (Neha's S4) */}
            {(autoPayNow || cheapest(p)) && <p className="text-sm text-muted">{t('plans.noGst')}</p>}
            <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted">{t('subscription.now')}</dt>
              <dd className="font-medium">
                {planName(p.plan)} · {t('subscription.stateTrial')}
                {autoPayNow && ` · ${stateWords(s)}`}
              </dd>
            </dl>
          </>
        ) : over ? (
          // The trial is over and no plan was chosen: what it costs from, not the plan whose features the salon has meanwhile
          <>
            <p className="text-2xl leading-tight font-bold">{t('plans.fromPrice', { price: cheapest(p) })}</p>
            <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted">{t('subscription.now')}</dt>
              <dd className="font-medium">{stateWords(s)}</dd>
              <dt className="text-muted">{t('subscription.freeTrialLabel')}</dt>
              <dd>{t('subscription.untilDay', { day: dayIst(s.trialEndsAt!) })}</dd>
            </dl>
            <p className="text-sm text-muted">{t('plans.afterTrialStart', { plan: planName(p.plan) })}</p>
          </>
        ) : (
          <>
            {/* The plan the backend says is in effect, never one worked out here */}
            <p className="text-2xl font-bold">{planName(p.plan)}</p>
            <p className="text-sm text-muted">
              {(s.state === 'GRACE' || s.state === 'HIDDEN') && p.plan === 'START'
                ? t('plans.afterTrialStart', { plan: planName('START') })
                : t('subscription.priceAMonth', { price: priceOf(p, p.plan) })}
            </p>
            <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted">{t('subscription.now')}</dt>
              <dd className="font-medium">{stateWords(s)}</dd>
              {/* A salon that has paid past its trial no longer needs the trial's day */}
              {!(s.paidUntil && Date.parse(s.paidUntil) > Date.parse(s.trialEndsAt!)) && (
                <>
                  <dt className="text-muted">{t('subscription.freeTrialLabel')}</dt>
                  <dd>{t('subscription.untilDay', { day: dayIst(s.trialEndsAt!) })}</dd>
                </>
              )}
              {s.paidUntil && (
                <>
                  <dt className="text-muted">{t('subscription.paidUntilLabel')}</dt>
                  <dd className="font-medium">{dayIst(s.paidUntil)}</dd>
                </>
              )}
              {p.scheduledPlan && p.scheduledFrom && p.scheduledPlan !== p.plan && (
                <>
                  <dt className="text-muted">{t('plans.fromDayLabel', { day: dayIst(p.scheduledFrom) })}</dt>
                  <dd>{t('plans.planAndPrice', { plan: planName(p.scheduledPlan), price: priceOf(p, p.scheduledPlan) })}</dd>
                </>
              )}
            </dl>
          </>
        )}
      </Card>

      {/* What owners ask before they pay for the first time, under the plan they see on top */}
      {owner && !suspended && (s.state === 'NONE' || s.state === 'TRIAL') && <AskedHere ids={['notPaying', 'mustPro']} />}
      {/* Before he pays: what he pays for doesn't start bookings while this stands */}
      {owner && !suspended && <NotBookableYet />}
      {/* Google Play retrying, in the Play Store app: no pay card until a Play test-track run shows paying another way
          works then (P60); the website keeps it */}
      {suspended || (owner && retrying && isApp()) ? null : owner ? (
        (outcome?.kind === 'checking' || outcome?.kind === 'checkingPlay' || outcome?.kind === 'playPending') && !autoPayNow ? null : step2Due ? null : (
          <OwnerActions
            s={s}
            mode={mode}
            price={price}
            busy={busy}
            problem={problem}
            onPay={() => void pay()}
            canChange={canChange}
            onChange={() => navigate('/subscription/plan')}
            onStopped={() => setStopped(true)}
            choice={
              chooses ? (
                <PlanChoice
                  p={p}
                  picked={picked}
                  onPick={setPicked}
                  above={s.state === 'TRIAL' ? t('plans.trialPick', { day: dayIst(s.accessUntil!), plan: planName(p.trialPlan) }) : undefined}
                  pills={(k) =>
                    s.state === 'TRIAL'
                      ? k === p.trialPlan ? [{ tone: 'brand', label: t('plans.inTrial') }] : []
                      : s.paidUntil
                        ? k === p.plan ? [{ tone: 'brand', label: t('plans.yourPlan') }] : []
          // After the trial: muted, so the one accent across the cards never reads as a push to Pro
                        : k === p.trialPlan ? [{ tone: 'muted', label: t('plans.trialPlan') }] : []
                  }
                />
              ) : null
            }
          />
        )
      ) : (
        <Card>
          <p className="text-sm text-muted">{ownerName ? t('plans.onlyOwnerNamed', { name: ownerName }) : t('plans.onlyOwner')}</p>
        </Card>
      )}
      {/* Google Play retrying (backend: changeBlocked PLAN_CHANGE_NEEDS_PAYMENT): why there is no Change plan, said
          before anything is tapped; on the website (the Play Store app offers no other way to pay meanwhile, P60) */}
      {owner && !suspended && blocked === 'PLAN_CHANGE_NEEDS_PAYMENT' && !isApp() && (
        <p className="text-sm text-muted">{t('plans.errNeedsPayment')}</p>
      )}
      {/* A Razorpay AutoPay that can still charge while the page isn't AUTOPAY (a failed charge Razorpay retries, or one
          overdue): Stop AutoPay here too, as Good to know says (Pooja). AUTOPAY has it on its own card */}
      {owner && !suspended && mode !== 'AUTOPAY' && s.state !== 'NONE' && !s.googlePlay && ['PENDING', 'AUTHENTICATED', 'ACTIVE'].includes(s.razorpayStatus ?? '') && (
        <StopAutoPay s={s} onStopped={() => setStopped(true)} />
      )}
      {listed && !chooses && <ReadOnlyPlans p={p} />}
      {s.state !== 'NONE' && !listed && <WhatsIn plan={p.plan} caps={p.whatsAppCaps} />}

      <Card className="flex flex-col gap-1 text-sm">
        <p className="font-medium">{t('subscription.goodToKnow')}</p>
        <ul className="ml-5 list-disc text-muted">
          <li>{t('subscription.goodFree')}</li>
          {changeLine && <li>{t('plans.goodChange')}</li>}
          <li>{t('subscription.goodTold')}</li>
          {/* A Google Play renewal is stopped in the Play Store, never in a UPI app (also while Google retries it) */}
          {/* How to stop it: the owner's (only the owner has Stop AutoPay); helpers and barbers: only the owner pays (Deepak) */}
          <li>{owner ? t(s.googlePlay || (retrying && s.inAppProductId) ? 'subscription.goodStopGooglePlay' : retrying ? 'subscription.googlePlayManage' : 'subscription.goodStop') : t('plans.onlyOwner')}</li>
          <li>{t('subscription.goodNoRefund')}</li>
        </ul>
        <div className="mt-1 flex flex-wrap gap-x-4">
          <Link to="/refunds" className="inline-flex min-h-12 min-w-12 items-center justify-center text-link underline">{t('subscription.refundPolicy')}</Link>
          <Link to="/terms" className="inline-flex min-h-12 min-w-12 items-center justify-center text-link underline">{t('subscription.terms')}</Link>
          <Link to={writeToUs} className="inline-flex min-h-12 min-w-12 items-center justify-center text-link underline">{t('subscription.askUs')}</Link>
        </div>
      </Card>
      {/* The bigger plans: one plain card at the end, the owner only */}
      {owner && !suspended && !listed && !inFlight && s.state !== 'NONE' && (
        <LockedCard
          plan={p.plan}
          changeTo={canChange && !(s.googlePlay && !isApp()) ? '/subscription/plan' : undefined}
          comes={trial && p.scheduledPlan && p.scheduledFrom && above(p.scheduledPlan, p.plan) ? { plan: p.scheduledPlan, day: dayIst(p.scheduledFrom) } : undefined}
        />
      )}
    </div>
  )
}

/** The state in words, for the card. */
function stateWords(s: SubscriptionView): string {
  switch (s.state) {
    case 'AUTOPAY':
      return t('subscription.stateAutoPay')
    case 'TRIAL':
      return t('subscription.stateTrial')
    case 'PAID':
      return t('subscription.statePaid')
    case 'GRACE':
      return s.enforced ? t('subscription.stateNotPaidPayBy', { day: payByDay(s) }) : t('subscription.stateNotPaid')
    case 'HIDDEN':
      return s.enforced ? t('subscription.stateHidden') : t('subscription.stateNotPaid')
    default:
      return ''
  }
}

function OwnerActions({
  s,
  mode,
  price,
  busy,
  problem,
  onPay,
  canChange,
  onChange,
  onStopped,
  choice,
}: {
  s: SubscriptionView
  mode: Mode
  /** The price of the plan a payment here is for; null until one is picked (the button waits) */
  price: string | null
  busy: boolean
  problem: string | null
  onPay: () => void
  canChange: boolean
  onChange: () => void
  /** AutoPay stopped here (M2): the page says so */
  onStopped: () => void
  /** The plans to pick from, above the button */
  choice: React.ReactNode
}) {
  const t = useT()
  const p = s.plans
  const changeButton = canChange ? (
    <Button variant="secondary" onClick={onChange}>
      {t('plans.changePlan')}
    </Button>
  ) : null
  if (mode === 'NONE') {
    return (
      <Card>
        <p className="text-sm text-muted">{t('subscription.nothingToPayYet')}</p>
      </Card>
    )
  }
  if (mode === 'AUTOPAY') {
    // The next charge's plan (a waiting downgrade: the lower one)
    const next = priceOf(p, nextPlan(p))
    return (
      <Card className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          {s.accessUntil ? t('subscription.autoPayNothingToDoNext', { price: next, day: dayIst(s.accessUntil) }) : t('subscription.autoPayNothingToDo')}
        </p>
        {/* Bought with Google Play: changed on Google Play's own sheet in the app; the website can't */}
        {s.googlePlay ? (
          <>
            {isApp() ? (
              <>
                <p className="text-sm text-muted">{t('plans.playChange')}</p>
                {changeButton}
              </>
            ) : (
              <p className="text-sm text-muted">{t('plans.playOnWeb')}</p>
            )}
            {s.inAppProductId && (
              <>
                <p className="text-sm text-muted">{t('subscription.googlePlayManage')}</p>
                {/* A plain link: the app hands play.google.com to the Play Store app */}
                <a href={playSubscriptionsUrl(p.inAppProducts[p.autoPayPlan ?? p.plan] ?? s.inAppProductId)} className="inline-flex min-h-12 items-center text-link font-medium underline">
                  {t('subscription.googlePlayManageButton')}
                </a>
              </>
            )}
          </>
        ) : (
          changeButton
        )}
        {/* M2: the owner stops it here (Razorpay's after asking; Google Play's on the Play Store's page) */}
        <StopAutoPay s={s} onStopped={onStopped} />
      </Card>
    )
  }
  // The Play Store app takes the payment only through Google's choice screen (user choice billing); until Google Play
  // is set up on the server it says so, with the way to ask us
  if (mode === 'NOT_OPEN') {
    return (
      <Card>
        <p className="text-sm text-muted">{t('subscription.inAppNotOpen')}</p>
      </Card>
    )
  }
  if (mode === 'NOT_READY') {
    return <Banner tone="info">{t('subscription.payingNotReady')}</Banner>
  }
  // The app: paying (Google Play, or Razorpay from the app) starts once the free or paid time is over
  if (mode === 'LATER') {
    // The free trial without AutoPay (never set up, or our team stopped it to give more free days): that it is off, that there is
    // nothing to do now, and that we remind him; in the last week, when the reminder has gone, only from when he can pay
    const reminded = s.state === 'TRIAL' && !s.autoPayFailed && !s.autoPayStopPending && !s.googlePlayStopPending && daysLeft(s.accessUntil!) > REMINDED_DAYS_BEFORE
    return (
      <Card>
        <p className="text-sm text-muted">{t(reminded ? 'subscription.inAppFromReminded' : 'subscription.inAppFrom', { day: dayIst(s.inAppPayFrom!) })}</p>
      </Card>
    )
  }
  if (mode === 'PAY_APP') {
    return (
      <>
        {choice}
        <div className="flex flex-col gap-2">
          {problem && <Banner tone="bad">{problem}</Banner>}
          {/* Google's choice screen comes next: say what it asks before it opens */}
          {price ? (
            <>
              <p className="text-sm">{t('subscription.inAppChoiceGuide', { price })}</p>
              <Button busy={busy} onClick={onPay}>
                {t('subscription.payPrice', { price })}
              </Button>
              <p className="text-center text-sm text-muted">{t('subscription.payNowThenMonthlyApp', { price })}</p>
            </>
          ) : (
            <PickFirst label={t('subscription.payNow')} />
          )}
          {s.testMode && <p className="text-center text-xs text-muted">{t('subscription.testMode')}</p>}
          {changeButton}
        </div>
      </>
    )
  }
  const later = (s.state === 'TRIAL' || s.state === 'PAID') && Date.parse(s.accessUntil!) > Date.now() + 15 * 60_000
  return (
    <>
      {choice}
      <div className="flex flex-col gap-2">
        {problem && <Banner tone="bad">{problem}</Banner>}
        {price ? (
          <>
            <EnglishNext />
            {/* AutoPay starting on a later day (the trial, or early before a paid month ends): Razorpay's ₹5 check, said
                before the button (Pooja's H1); paying now takes the month at once, no check */}
            {later && <p className="text-sm">{t('subscription.approveOnce', { price, day: dayIst(s.accessUntil!) })}</p>}
            <Button busy={busy} onClick={onPay}>
              {later ? t('plans.setUpAutoPayPrice', { price }) : t('subscription.payPrice', { price })}
            </Button>
            {!later && <p className="text-center text-sm text-muted">{t('subscription.payNowThenMonthly', { price })}</p>}
          </>
        ) : (
          // Nothing picked yet: the button waits for the owner's own pick
          <PickFirst label={later ? t('subscription.setUpAutoPay') : t('subscription.payNow')} />
        )}
        {s.testMode && <p className="text-center text-xs text-muted">{t('subscription.testMode')}</p>}
        {changeButton}
      </div>
    </>
  )
}

/**
 * Nothing picked yet (P56): what to do, as plain text at full contrast right above the button, and the button itself, which
 * then leads to the plans (never a faded label inside a disabled button).
 */
function PickFirst({ label }: { label: string }) {
  const t = useT()
  const id = useId()
  return (
    <>
      <p id={id} className="text-sm">
        {t('plans.pickFirst')}
      </p>
      <Button missing="pick-plan" aria-describedby={id}>
        {label}
      </Button>
    </>
  )
}
