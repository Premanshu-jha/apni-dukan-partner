import { useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { isApiError, messageOf, noAnswer } from '../../api/errors'
import { salonKeys } from '../../api/salon'
import { LOYALTY_EVERY, LOYALTY_PERCENT, loyaltyApi, proKeys, useLoyalty, type LoyaltyReward, type LoyaltyView } from '../../api/pro'
import { STEP_BACK } from '../../components/movements'
import { Banner, Button, Card, ErrorBanner, ErrorState, Field, Loading, Page, Sheet } from '../../components/ui'
import { OFFSCREEN_CHEAP, ShowMoreFooter, useShowMore } from '../../components/ShowMore'
import { useOneAtATime, useSavedTick } from '../../components/useSavedTick'
import { useLanguage, useT } from '../../i18n'
import { ordinal } from './ordinal'
import { dayLabel, fullDate, todayIst, wholeDay } from '../../lib/ist'
import { unsavedWarning } from '../../lib/unsaved'
import { useReadAgain } from '../../lib/useReadAgain'
import { cameFrom } from '../shop/Register'
import { usePlanFeatures } from '../subscription/features'

/** A typed number within the rule's limits, or null (empty, not a whole number, outside them). */
export function ruleNumber(text: string, limits: { min: number; max: number }): number | null {
  if (!/^\d{1,3}$/.test(text)) return null
  const n = Number(text)
  return n >= limits.min && n <= limits.max ? n : null
}

/** "1,250" for a reward's rupees off (rewardRow puts the ₹ in front). */
function amount(paise: number): string {
  const digits = paise % 100 === 0 ? 0 : 2
  return (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** "Today", "Wed 16 Dec", or "16 Dec 2025" in another year. */
function rewardDay(day: string): string {
  return day.slice(0, 4) === todayIst().slice(0, 4) ? dayLabel(day) : fullDate(day)
}

/**
 * Loyalty (Y01–Y06), Pro (the route's PlanOnly): the rule (every Nth visit P% off: on from the first day of Pro, 6th
 * visit 50% by default), what customers see (their terms, before any visit counts), and the rewards given, newest
 * first, 30 a page (the owner's check: who, how much, which day, which barber). The owner changes the two numbers
 * (`sees('LOYALTY_EDIT')`); helpers read. A change not saved asks before leaving.
 *
 * He can switch it off, right under the two numbers, and on again on the same screen. An answer lost on the way: read again, and until then
 * the screen says neither on nor off. Off: until when
 * rewards already earned are good (the server's day), and those given. A server from before the switch: no switch.
 */
export function Loyalty() {
  const t = useT()
  const location = useLocation()
  const q = useLoyalty()
  const first = q.data?.pages[0]
  const back = cameFrom(location, '/setup')
  if (first && (first.available || first.off) && first.every != null && first.percent != null) {
    return <LoyaltyBody view={{ ...first, every: first.every, percent: first.percent }} rewards={q} back={back} />
  }
  return (
    <Page back={back} title={t('loyalty.title')}>
      {q.isPending ? (
        <Loading />
      ) : q.isError && !q.data ? (
        <ErrorState message={messageOf(q.error)} onRetry={() => void q.refetch()} />
      ) : (
        // The salon left Pro meanwhile: the screen goes with the plan (as PlanOnly does)
        <Navigate to="/setup" replace />
      )}
    </Page>
  )
}

function LoyaltyBody({
  view,
  rewards,
  back,
}: {
  view: LoyaltyView & { every: number; percent: number }
  rewards: ReturnType<typeof useLoyalty>
  back: string
}) {
  const t = useT()
  const lang = useLanguage()
  const qc = useQueryClient()
  const features = usePlanFeatures()
  const owner = features.sees('LOYALTY_EDIT')
  const [every, setEvery] = useState(String(view.every))
  const [percent, setPercent] = useState(String(view.percent))
  // A rule saved meanwhile on another phone (read again on focus): taken while nothing is typed here; what the owner
  // typed is never overwritten (React's "adjust state while rendering")
  const [base, setBase] = useState({ every: view.every, percent: view.percent })
  if (base.every !== view.every || base.percent !== view.percent) {
    setBase({ every: view.every, percent: view.percent })
    if (every === String(base.every) && percent === String(base.percent)) {
      setEvery(String(view.every))
      setPercent(String(view.percent))
    }
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<{ every?: string; percent?: string }>({})
  const [saved, setSaved] = useState<{ every: number; percent: number } | null>(null)
  const savedRef = useRef<HTMLDivElement>(null)
  const off = view.off === true
  const offRef = useRef<HTMLHeadingElement>(null)
  const [asking, setAsking] = useState(false)
  const [focusOn, setFocusOn] = useState<'off' | 'saved' | null>(null)
  const [switchError, setSwitchError] = useState<string | null>(null)
  // Off by now (perhaps on another phone): the question is over, and doesn't come back when it is on again
  if (asking && off) setAsking(false)
  /** What was tapped when the answer was lost */
  const tried = useRef<'off' | 'save'>('save')
  const truth = useReadAgain(proKeys.loyalty, readOnTop, () => {
    const now = qc.getQueryData<InfiniteData<LoyaltyView, unknown>>(proKeys.loyalty)?.pages[0]
    if (!now) return
    if (tried.current === 'off') {
      if (now.off) isOff()
    } else if (!now.off && now.every != null && now.percent != null && (numbersAsSeen || (every === String(now.every) && percent === String(now.percent)))) {
      isSaved({ every: now.every, percent: now.percent })
    }
  })
  const everyN = ruleNumber(every, LOYALTY_EVERY)
  const percentN = ruleNumber(percent, LOYALTY_PERCENT)
  const numbersAsSeen = every === String(view.every) && percent === String(view.percent)
  const changed = owner && !numbersAsSeen
  // Two buttons save: the rule's, and "Switch loyalty on", in whose place "Switch loyalty off" comes after it
  const form = `${every} ${percent}`
  const ruleTick = useSavedTick(form, changed, true)
  const onTick = useSavedTick(form, changed, true)
  const one = useOneAtATime()
  // What happened is where the focus goes, once it is on the screen (the new state is drawn a moment after the answer)
  useEffect(() => {
    if (!focusOn) return
    const frame = requestAnimationFrame(() => {
      const line = focusOn === 'off' ? offRef.current : savedRef.current
      if (!line) return
      line.focus()
      setFocusOn(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [focusOn, off, saved, changed])
  const everyError = fieldError.every ?? (changed && everyN === null ? t('loyalty.badEvery') : undefined)
  const percentError = fieldError.percent ?? (changed && percentN === null ? t('loyalty.badPercent') : undefined)
  // The terms customers see: the typed rule once it is a valid one, else the saved rule (Y04)
  const shownEvery = changed && everyN !== null && percentN !== null ? everyN : view.every
  const shownPercent = changed && everyN !== null && percentN !== null ? percentN : view.percent

  /** The rule, on or off, and the first page of rewards, as the backend now has them; what hangs on it is read again. */
  async function take(answer: LoyaltyView) {
    await truth.answered()
    qc.setQueryData<InfiniteData<LoyaltyView, unknown>>(proKeys.loyalty, { pages: [answer], pageParams: [null] })
    readOnTop()
  }

  function readOnTop() {
    void qc.invalidateQueries({ queryKey: ['salon', 'loyalty', 'number'] })
    void qc.invalidateQueries({ queryKey: ['salon', 'customers', 'loyalty'] })
    void qc.invalidateQueries({ queryKey: salonKeys.walkInPrices })
  }

  function isSaved(rule: { every: number; percent: number }) {
    setError(null)
    setEvery(String(rule.every))
    setPercent(String(rule.percent))
    setSaved(rule)
    setFocusOn('saved')
  }

  function isOff() {
    setAsking(false)
    setSaved(null)
    setError(null)
    setSwitchError(null)
    setFocusOn('off')
  }

  async function save() {
    if (everyN === null || percentN === null || !one.start()) return
    ruleTick.over()
    onTick.over()
    setBusy(true)
    setError(null)
    setFieldError({})
    try {
      // Off: on again, in one save with the numbers he typed. Untouched, they aren't sent: another phone may have saved newer ones
      const answer = await (off ? loyaltyApi.on(numbersAsSeen ? null : { every: everyN, percent: percentN }) : loyaltyApi.set(everyN, percentN))
      await take(answer)
      isSaved({ every: answer.every ?? everyN, percent: answer.percent ?? percentN })
      ;(off ? onTick : ruleTick).show(form)
    } catch (e) {
      refused(e)
      if (noAnswer(e)) {
        tried.current = 'save'
        truth.lost(e)
      }
    } finally {
      one.end()
      setBusy(false)
    }
  }

  function refused(e: unknown) {
    if (isApiError(e, 'VALIDATION_FAILED') && (e.details.every !== undefined || e.details.percent !== undefined)) {
      setFieldError({
        ...(e.details.every !== undefined ? { every: t('loyalty.badEvery') } : {}),
        ...(e.details.percent !== undefined ? { percent: t('loyalty.badPercent') } : {}),
      })
    } else {
      setError(messageOf(e))
      // Not on Pro any more: the screen goes with the plan
      if (isApiError(e, 'PLAN_FEATURE')) features.retry()
      // Switched off on another phone: the screen as it is now, with what he typed
      if (isApiError(e, 'LOYALTY_OFF')) void rewards.refetch()
    }
  }

  async function switchOff() {
    if (busy) return
    setBusy(true)
    setSwitchError(null)
    try {
      await take(await loyaltyApi.off())
      isOff()
    } catch (e) {
      setSwitchError(messageOf(e))
      if (noAnswer(e)) {
        tried.current = 'off'
        truth.lost(e)
      }
      if (isApiError(e, 'PLAN_FEATURE')) features.retry()
    } finally {
      setBusy(false)
    }
  }

  const items = rewards.data?.pages.flatMap((p) => p.rewards) ?? []
  const pager = useShowMore('loyalty rewards', items.length, rewards.isFetchingNextPage)

  return (
    <Page
      back={back}
      title={t('loyalty.title')}
      leaveWarning={unsavedWarning(changed)}
      footer={
        (changed || ruleTick.done) && !off ? (
          <div className="flex flex-col gap-2">
            {/* A refusal says why next to the button, not under the list */}
            {error && <ErrorBanner message={error} />}
            <Button className="w-full" busy={busy} progress={ruleTick.progress} missing={everyN === null ? 'loyalty-every' : percentN === null ? 'loyalty-percent' : null} onClick={() => void save()}>
              {t('loyalty.save')}
            </Button>
          </div>
        ) : undefined
      }
    >
      {saved && !changed && !off && (
        <div ref={savedRef} tabIndex={-1} className="outline-none">
          <Banner tone="good">{t('loyalty.saved', { nth: ordinal(saved.every, lang), percent: saved.percent })}</Banner>
        </div>
      )}
      {truth.notKnown ? (
        // (a save's error stands beside its button). Also when he left meanwhile and came back
        !error && !asking && <ErrorBanner message={messageOf(truth.notKnown.error)} />
      ) : off ? (
        <div className="flex flex-col gap-1">
          <h2 ref={offRef} tabIndex={-1} className="font-display text-xl font-bold outline-none">
            {t('loyalty.offTitle')}
          </h2>
          <p role="status">{view.lastDay ? t('loyalty.offUntil', { day: wholeDay(view.lastDay) }) : t('loyalty.offOver')}</p>
        </div>
      ) : (
        <p className="text-sm text-muted">{t('loyalty.intro')}</p>
      )}
      {off && owner && <p className="text-sm text-muted">{t('loyalty.onAgain')}</p>}
      {owner ? (
        <Card className="flex flex-col gap-3">
          <Field
            id="loyalty-every"
            label={t('loyalty.everyLabel')}
            inputMode="numeric"
            maxLength={3}
            value={every}
            hint={t('loyalty.everyHint')}
            error={everyError}
            onChange={(e) => {
              setEvery(e.target.value.replace(/\D/g, ''))
              setFieldError((f) => ({ ...f, every: undefined }))
              setSaved(null)
            }}
          />
          <Field
            id="loyalty-percent"
            label={t('loyalty.percentLabel')}
            inputMode="numeric"
            maxLength={3}
            value={percent}
            hint={t('loyalty.percentHint')}
            error={percentError}
            onChange={(e) => {
              setPercent(e.target.value.replace(/\D/g, ''))
              setFieldError((f) => ({ ...f, percent: undefined }))
              setSaved(null)
            }}
          />
          {changed && !off && <p className="text-sm text-muted">{t('loyalty.changeNote')}</p>}
          {off || onTick.done ? (
            <>
              {error && <ErrorBanner message={error} />}
              <Button busy={busy} progress={onTick.progress} missing={everyN === null ? 'loyalty-every' : percentN === null ? 'loyalty-percent' : null} onClick={() => void save()}>
                {t('loyalty.switchOn')}
              </Button>
            </>
          ) : (
            view.off === false &&
            view.lastDayIfOff && (
              <Button variant="secondary" onClick={() => { setSwitchError(null); setAsking(true) }}>
                {t('loyalty.switchOff')}
              </Button>
            )
          )}
        </Card>
      ) : (
        <Card className="flex flex-col gap-1">
          {!off && <p className="text-lg font-semibold">{t('loyalty.rule', { nth: ordinal(view.every, lang), percent: view.percent })}</p>}
          <p className="text-sm text-muted">{t('setup.ownerOnlyChange')}</p>
        </Card>
      )}
      {/* Off, or not known: no rule stands for anybody, so none is told */}
      {!off && !truth.notKnown && (
        <>
          <p className="text-sm text-muted">{t('loyalty.startsFrom')}</p>
          {/* What happens after Pro (the trial is Pro too): honest before anything counts */}
          <p className="text-sm text-muted">{t('loyalty.afterPro')}</p>
          <Card className="flex flex-col gap-1">
            <p className="font-medium">{t('loyalty.customersSee')}</p>
            <p className="text-sm">{t('loyalty.terms', { nth: ordinal(shownEvery, lang), every: shownEvery, percent: shownPercent })}</p>
          </Card>
        </>
      )}
      <h2 className="font-display text-lg font-semibold">{t('loyalty.rewardsTitle')}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{t('loyalty.rewardsNone')}</p>
      ) : (
        <div ref={pager.listRef} aria-busy={rewards.isFetchingNextPage}>
          <ul className="flex flex-col gap-2" aria-label={t('loyalty.rewardsTitle')}>
            {items.map((r, i) => (
              <Reward key={`${r.day}-${i}`} reward={r} index={i} />
            ))}
          </ul>
        </div>
      )}
      <ShowMoreFooter
        label={t('ratings.showMore')}
        loadingLabel={t('day.loadingMore')}
        more={rewards.hasNextPage}
        busy={rewards.isFetchingNextPage}
        failed={rewards.isFetchNextPageError}
        offline={pager.offline}
        refreshFailed={rewards.isRefetchError}
        error={rewards.error}
        onShowMore={() => pager.showMore(rewards.fetchNextPage)}
        onRetryRefresh={() => void rewards.refetch()}
      />
      {error && !changed && !off && <ErrorBanner message={error} />}
      <Sheet stepBack={STEP_BACK} open={asking && !off} title={t('loyalty.offAsk')} onClose={() => setAsking(false)} busy={busy}>
        <div className="flex flex-col gap-3">
          <p>{t('loyalty.offWhat', { day: wholeDay(view.lastDayIfOff ?? todayIst()) })}</p>
          <p>{t('loyalty.offTold')}</p>
          {switchError && <ErrorBanner message={switchError} />}
          {/* Side by side where both fit: with large text neither is under the edge */}
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" className="flex-1" busy={busy} onClick={() => void switchOff()}>
              {t('loyalty.offYes')}
            </Button>
            <Button variant="secondary" className="flex-1" disabled={busy} onClick={() => setAsking(false)}>
              {t('loyalty.offNo')}
            </Button>
          </div>
        </div>
      </Sheet>
    </Page>
  )
}

function Reward({ reward: r, index }: { reward: LoyaltyReward; index: number }) {
  return (
    <li data-index={index} className={`rounded-2xl border border-line bg-surface ${OFFSCREEN_CHEAP}`}>
      {/* The customer's page when the backend names them (Ananya's review); a walk-in without one: the row as it was */}
      {r.customerId ? (
        <Link to={`/salon/customers/${encodeURIComponent(r.customerId)}`} className="flex min-h-12 flex-col gap-1 rounded-2xl p-3 hover:bg-raised">
          <RewardText r={r} />
        </Link>
      ) : (
        <div className="flex flex-col gap-1 p-3">
          <RewardText r={r} />
        </div>
      )}
    </li>
  )
}

function RewardText({ r }: { r: LoyaltyReward }) {
  const t = useT()
  return (
    <>
      <p className="break-words">{t('loyalty.rewardRow', { name: r.name ?? t('ratings.customer'), percent: r.percent, amount: amount(r.offPaise) })}</p>
      <p className="text-sm text-muted">
        {rewardDay(r.day)}
        {r.barber ? ` · ${t('customers.withBarber', { name: r.barber })}` : ''}
      </p>
    </>
  )
}
