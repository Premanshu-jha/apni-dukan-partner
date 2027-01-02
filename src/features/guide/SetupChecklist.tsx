import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useState } from 'react'
import { CUSTOMER_APP_ON_PLAY } from '../../lib/config'
import { Link, useLocation } from 'react-router'
import { turnOnPush } from '../../api/push'
import { addOwnerAsBarber, ownProfile } from '../../api/salon'
import { useShop } from '../../api/shop'
import { Banner, Button, Card, TextButton } from '../../components/ui'
import { t, useT } from '../../i18n'
import { PushProblem, pushErrorText, resultText } from '../profile/Notifications'
import type { Step, StepId } from './setupSteps'
import { useSeen } from './storage'
import { useSetupState } from './useSetupState'
import { LineIcon } from '../../components/LineIcon'
import { MY_QR } from '../share/link'
import { stepLink } from './stepLinks'

/** The salon's QR code, as large as the phone, on its share page (share/SharePage.tsx); this card only links to it. */
export const SHARE_PATH = MY_QR

/**
 * "Get your salon ready" on Today, for the owner and helpers (barbers don't see it): how far along the salon is
 * ("3 of 7 done") and the one step to do next with its button. The rest is a tap away ("See all steps"): the day's bookings are what
 * Today is for, and "+ Walk-in" stays in sight.
 *
 * Needed steps (customers can't book without them: services, barbers, each barber's services and weekly hours,
 * opening hours) stay until done. Good-to-do steps (notifications on this phone, the team's sign-ins, sharing the
 * salon, a first offer) stay until done or skipped; a skip is remembered for this account in this salon. When all are
 * done the card says "Your salon is ready" once, then is gone. A helper sees what's left with "Only the owner can do
 * this" where it is the owner's, and can turn on notifications on his own phone. Skipped steps that still aren't done
 * are counted at the bottom ("2 steps skipped · Show them"), which brings them back. What it reads: useSetupState.
 */
/** What the card holds: still loading, a needed step left, only good-to-do steps left, or nothing (all done). */
export type ChecklistState = 'loading' | 'needed' | 'good' | 'none'

/**
 * @param hidden worked out but not drawn (Today shows the first-time tips in its place: one guide card at a time)
 * @param brief only the "Next step" box: while the salon waits for our team, after she thought she was done
 * @param onState told what the card holds, so Today can choose what to show first
 */
export function SetupChecklist({ hidden = false, brief = false, onState }: { hidden?: boolean; brief?: boolean; onState?: (state: ChecklistState) => void }) {
  const t = useT()
  const qc = useQueryClient()
  const shop = useShop()
  const { waiting, failed, retry, steps, next, skipped, skip, showSkipped, setPushOn, live, extras, owner, myPhone, staff } = useSetupState()
  // Each step's screen comes back here with its back arrow (not to the Salon tab)
  const location = useLocation()
  const from = location.pathname + location.search
  const [readySeen, markReady] = useSeen(`ready.${shop.id}`)
  const [busy, setBusy] = useState<StepId | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [readyNow, setReadyNow] = useState(false)
  const [all, setAll] = useState(false)

  const allDone = !waiting && steps.length > 0 && next === null
  // Taken off the app by our team: nothing is "ready" (customers can't book, approval isn't what it waits for)
  const suspended = shop.status === 'SUSPENDED'
  // The moment it is ready: said once (on this phone, for this account), and kept on screen for this visit
  // (not while hidden: the moment would pass unseen; not while suspended: it isn't true then)
  if (allDone && owner && !hidden && !brief && !suspended && !readySeen && !readyNow) setReadyNow(true)
  useEffect(() => {
    if (readyNow) markReady()
  }, [readyNow, markReady])
  const state: ChecklistState = failed ? 'none' : waiting ? 'loading' : next === null ? 'none' : next.needed ? 'needed' : 'good'
  // (before it is drawn: Today makes room for it in the same frame)
  useLayoutEffect(() => onState?.(state), [state, onState])

  if (hidden) return null
  // A list the card needs couldn't be read: said, with a way to try again (never a card that just isn't there)
  if (failed) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted" role="status">
        {t('day.setupCheckFailed')}
        <button type="button" className="min-h-12 px-1 font-medium text-link underline" onClick={retry}>
          {t('common.retry')}
        </button>
      </p>
    )
  }
  if (brief && next === null) return null
  if (readyNow && !suspended) {
    return (
      <Banner tone="good">
        {live ? t(CUSTOMER_APP_ON_PLAY ? 'day.setupReady' : 'share.soon') : t(CUSTOMER_APP_ON_PLAY ? 'day.setupReadyWaiting' : 'day.setupReadyWaitingSoon', { name: shop.name })}
      </Banner>
    )
  }
  if (waiting || next === null) return null

  const done = steps.filter((s) => s.done).length
  const needed = steps.filter((s) => s.needed)
  const good = steps.filter((s) => !s.needed)
  const ownerAddsMe = owner && !ownProfile(staff, myPhone)

  const turnOn = () =>
    run('notifications', async () => {
      const r = await turnOnPush()
      if (r === 'on') setPushOn(true)
      else setError(resultText(r))
    })

  async function run(id: StepId, call: () => Promise<void>) {
    setBusy(id)
    setError(null)
    try {
      await call()
    } catch (e) {
      setError(pushErrorText(e))
    } finally {
      setBusy(null)
    }
  }

  // The one thing to do now, with its button
  const box = (
    <section aria-label={t('day.setupNext')} className="flex flex-col gap-2 rounded-xl border border-brand/40 bg-brand/10 p-3">
      <p className="text-xs font-medium tracking-wide text-link uppercase">{t(next.needed && !brief ? 'day.setupNeeded' : 'day.setupNext')}</p>
      <p className="font-semibold">{stepText(next)}</p>
      {next.id === 'allBarbers' && (next.barbersLeft ?? 0) > 1 && (
        <p className="text-sm text-muted">{t('day.setupBarbersLeft', { count: next.barbersLeft ?? 0 })}</p>
      )}
      {next.id === 'team' && <p className="text-sm text-muted">{t('day.setupTeamBody')}</p>}
      {error && <PushProblem text={error} />}
      {next.needed && !owner ? (
        <p className="text-sm text-muted">{t('day.setupOwnerOnly')}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <NextButtons
            step={next}
            from={from}
            busy={busy}
            ownerAddsMe={ownerAddsMe}
            onAddMe={() => run('barbers', () => addOwnerAsBarber(qc))}
            onPush={turnOn}
          />
          {!next.needed && (
            <Button
              variant="ghost"
              onClick={() => {
                setError(null)
                skip(next.id)
              }}
            >
              {t('day.setupSkip')}
            </Button>
          )}
        </div>
      )}
    </section>
  )
  if (brief) {
    return (
      <>
        <h2 className="-mb-1.5 font-display text-lg font-bold">{t('sign.meanwhile')}</h2>
        {box}
      </>
    )
  }

  return (
    <Card className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{t('day.setupTitle')}</h2>
        <span className="shrink-0 text-sm text-muted">{t('day.setupProgress', { done, total: steps.length })}</span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-label={t('day.setupTitle')}
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        aria-valuetext={t('day.setupProgress', { done, total: steps.length })}
      >
        <div className="h-full rounded-full bg-brand" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      {box}

      {all && (
        <>
          <p className="text-sm leading-snug text-muted">
            {!owner ? t('day.setupIntroHelper') : live ? t(CUSTOMER_APP_ON_PLAY ? 'day.setupIntro' : 'day.setupIntroSoon') : t(CUSTOMER_APP_ON_PLAY ? 'day.setupIntroWaiting' : 'day.setupIntroWaitingSoon', { name: shop.name })}
          </p>
          <StepList title={t('day.setupNeeded')} steps={needed} next={next} owner={owner} from={from} />
          {good.length > 0 && (
            <StepList
              title={t('day.setupGood')}
              steps={good}
              next={next}
              owner={owner}
              from={from}
              // A helper's own step, notifications, can be done from its row too (his next step is the owner's then)
              push={!owner ? { busy: busy === 'notifications', onPush: turnOn } : undefined}
            />
          )}
          {owner && !live && extras && <p className="text-xs text-muted">{t('day.setupLaterWaiting')}</p>}
          {/* A skip is never a dead end: the skipped steps can come back from here (and from the Salon tab once the card is gone) */}
          {skipped.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-1 text-sm text-muted">
              {t('day.setupSkippedCount', { count: skipped.length })} ·
              <button type="button" className="min-h-12 px-1 font-medium text-link underline" onClick={() => showSkipped(skipped)}>
                {t('day.setupShowSkipped')}
              </button>
            </p>
          )}
        </>
      )}
      <TextButton className="-my-3 self-start" aria-expanded={all} onClick={() => setAll((v) => !v)}>
        {t(all ? 'day.setupOnlyNext' : 'day.setupAll')}
      </TextButton>
    </Card>
  )
}

/** A step's line, as the person reads it. */
function stepText(s: Step): string {
  switch (s.id) {
    case 'services':
      return t('day.setupServices')
    case 'barbers':
      return t('day.setupBarbers')
    case 'barberSetup':
      return s.barber ? t('day.setupBarberHoursNamed', { name: s.barber.name }) : t('day.setupBarberOne')
    case 'hours':
      return t('day.setupOpeningHours')
    case 'allBarbers':
      return s.barber && !s.done ? t('day.setupBarberHoursNamed', { name: s.barber.name }) : t('day.setupBarberHours')
    case 'notifications':
      return t('day.setupNotifications')
    case 'page':
      return t('sign.tellCustomers')
    case 'team':
      return t('day.setupTeam')
    case 'share':
      return t('share.showQr')
    case 'offer':
      return t('day.setupOffer')
  }
}

/** The button words: what tapping does. */
const linkClass = 'inline-flex min-h-12 items-center justify-center rounded-xl px-4 font-semibold'
// Secondary like the rest: they sit beside Today's one main button (+ Walk-in)
const primary = `${linkClass} border border-line bg-raised text-ink`
const secondary = `${linkClass} border border-line bg-raised text-ink`

function NextButtons({
  step,
  from,
  busy,
  ownerAddsMe,
  onAddMe,
  onPush,
}: {
  step: Step
  /** This screen (Today): where the step's screen goes back to */
  from: string
  busy: StepId | null
  ownerAddsMe: boolean
  onAddMe: () => void
  onPush: () => void
}) {
  const t = useT()
  const state = { from }
  switch (step.id) {
    case 'services':
      return <Link to="/setup/services" state={state} className={primary}>{t('day.setupGoServices')}</Link>
    case 'barbers':
      return (
        <>
          <Link to="/setup/staff" state={state} className={primary}>{t('day.setupGoBarbers')}</Link>
          {/* The owner who cuts hair too: one tap, without leaving Today */}
          {ownerAddsMe && (
            <Button variant="secondary" className="min-h-12" busy={busy === 'barbers'} onClick={onAddMe}>
              {t('setup.addMe')}
            </Button>
          )}
        </>
      )
    case 'barberSetup':
    case 'allBarbers':
      return (
        <Link to={stepLink(step) ?? '/setup/staff'} state={state} className={primary}>
          {step.barber ? t('day.setupOpenBarber', { name: step.barber.name }) : t('day.setupGoBarbers')}
        </Link>
      )
    case 'hours':
      return <Link to="/setup/hours" state={state} className={primary}>{t('day.setupGoHours')}</Link>
    case 'notifications':
      return (
        <Button variant="secondary" busy={busy === 'notifications'} onClick={onPush}>
          {t('profile.turnOn')}
        </Button>
      )
    case 'page':
      return <Link to="/setup/page" state={state} className={primary}>{t('page.open')}</Link>
    case 'team':
      return (
        <>
          <Link to="/setup/staff" state={state} className={primary}>{t('day.setupGoBarbersSignIn')}</Link>
          <Link to="/team" state={state} className={secondary}>{t('day.setupGoHelper')}</Link>
        </>
      )
    case 'share':
      return (
        <Link to={SHARE_PATH} state={state} className={primary}>
          {t('share.showQr')}
        </Link>
      )
    case 'offer':
      return <Link to="/salon/offers/new" state={state} className={primary}>{t('day.setupGoOffer')}</Link>
  }
}

/** One group of steps: done ones ticked (still tappable, to change them), the next one in bold. */
function StepList({
  title,
  steps,
  next,
  owner,
  from,
  push,
}: {
  title: string
  steps: Step[]
  next: Step
  owner: boolean
  from: string
  /** The notifications row gets its own Turn on (a helper's, whose next step is the owner's) */
  push?: { busy: boolean; onPush: () => void }
}) {
  const t = useT()
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-medium text-muted">{title}</p>
      <ul className="flex flex-col">
        {steps.map((s) => {
          const to = stepLink(s)
          // A helper can't change the owner's steps: plain text (the owner-only note is on the next step)
          const linked = to !== null && (owner || !s.needed)
          const inner = (
            <>
              <span className={`shrink-0 ${s.done ? 'text-good' : 'text-link'}`}>
                <LineIcon name={s.done ? 'check' : 'chevron'} size={20} />
              </span>
              <span className={s.done ? 'text-muted line-through' : s === next ? 'font-semibold text-ink' : linked ? 'text-link underline' : ''}>
                {stepText(s)}
              </span>
              <span className="sr-only">{s.done ? t('day.setupDone') : t('day.setupToDo')}</span>
            </>
          )
          return (
            <li key={s.id}>
              {linked ? (
                <Link to={to} state={{ from }} className="flex min-h-12 items-center gap-2 text-sm">
                  {inner}
                </Link>
              ) : push && s.id === 'notifications' && !s.done && s !== next ? (
                <span className="flex min-h-12 flex-wrap items-center gap-2 text-sm">
                  {inner}
                  <Button variant="secondary" className="ml-auto min-h-12" busy={push.busy} onClick={push.onPush}>
                    {t('profile.turnOn')}
                  </Button>
                </span>
              ) : (
                <span className="flex min-h-12 items-center gap-2 text-sm">{inner}</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
