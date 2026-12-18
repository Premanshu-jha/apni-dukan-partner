import { useId } from 'react'
import { Link } from 'react-router'
import type { PlanName, PlansView } from '../../api/types'
import { messageOf } from '../../api/errors'
import { Banner, Card } from '../../components/ui'
import { LineIcon } from '../../components/LineIcon'
import { useLanguage, useT } from '../../i18n'
import { above, PLAN_ORDER, PLAN_TEXT, planName, priceOf, shownPlans } from './plans'
import { nextMonthStart, useWhatsAppLive, useWhatsAppMonth } from '../../api/whatsapp'
import { fullDate } from '../../lib/ist'

type Pill = { tone: 'brand' | 'muted'; label: string }

const pillTones = { brand: 'bg-brand/15 text-link', muted: 'bg-raised text-muted' }

type Caps = PlansView['whatsAppCaps']

/** A plan's WhatsApp messages a month from the backend's plans view; 0 when it has none or the view doesn't say. */
function capOf(caps: Caps, plan: PlanName): number {
  return caps?.[plan] ?? 0
}

/**
 * The plain line under each of the plan's words: what it gives, as the code has it (backend SalonFeatures, the
 * Dashboard's sections per plan, the loyalty rule). Smart reminders names WhatsApp only once it goes out (`live`).
 */
export function featureHow(feature: string, live: boolean): string {
  if (feature === 'plans.fReminders') return live ? 'plans.fRemindersHowWa' : 'plans.fRemindersHow'
  return `${feature}How`
}

/**
 * The WhatsApp caps in one line (S01, S03): Pooja's line, the numbers from the backend; only once WhatsApp goes out
 * (backend #132: while it isn't set up, nothing is promised), and only when the trial's cap is Grow's (its line names
 * the trial with Grow).
 */
function CapsLine({ caps, trialCap: trialCapIn, on }: { caps: Caps; trialCap?: number | null; on: boolean }) {
  const t = useT()
  const live = useWhatsAppLive(on) === true
  // The free trial's cap (backend #142's trialWhatsAppCap); its line names it with Grow's when they are the same (150)
  const trialCap = trialCapIn ?? capOf(caps, 'GROW')
  if (!(on && live && capOf(caps, 'GROW') > 0 && capOf(caps, 'PRO') > 0 && trialCap === capOf(caps, 'GROW'))) return null
  return <p className="text-sm text-muted">{t('plans.fWhatsAppCaps', { grow: capOf(caps, 'GROW'), pro: capOf(caps, 'PRO') })}</p>
}

/**
 * @param inList the plan stands in the list of plans (`listed`: those shown): its "All of Start, plus:" points up to
 *               that plan's card when it is there; the caps line then shows once, under the list, not in each card
 */
function Features({ plan, caps, trialCap, listed }: { plan: PlanName; caps: Caps; trialCap?: number | null; listed?: PlanName[] }) {
  const t = useT()
  const live = useWhatsAppLive(capOf(caps, plan) > 0) === true
  const p = PLAN_TEXT[plan]
  const leadPlan: PlanName | null = plan === 'GROW' ? 'START' : plan === 'PRO' ? 'GROW' : null
  // In the list with that plan's card above: "(see above)" (Ananya's review); elsewhere (What's in…) the plain lead
  const lead = p.lead && leadPlan && listed?.includes(leadPlan) ? `${p.lead}Above` : p.lead
  return (
    <>
      {lead && <p className="text-sm text-muted">{t(lead)}</p>}
      <ul className="ml-5 flex list-disc flex-col gap-1 text-sm">
        {p.features.map((f) => (
          <li key={f}>
            {/* His words as the heading, and under each what it really gives (from the code) */}
            {t(f)}
            <span className="block text-xs text-muted">{t(featureHow(f, live))}</span>
          </li>
        ))}
      </ul>
      {/* The everyday tools are in every plan (none of them depends on the plan) */}
      {plan === 'START' && <p className="text-xs text-muted">{t('plans.fEveryPlan')}</p>}
      {/* A single plan's card (What's in…): its caps line here; in the list of plans, once under it */}
      {!listed && <CapsLine caps={caps} trialCap={trialCap} on={capOf(caps, plan) > 0} />}
    </>
  )
}

/** A plan's name, pills, price, "for" line and features (inside a radio or a plain card). */
function PlanHead({ plan, p, pills, ids }: { plan: PlanName; p: PlansView; pills: Pill[]; ids: { name: string; price: string; desc: string } }) {
  const listed = shownPlans(p)
  const t = useT()
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="font-semibold" id={ids.name}>{planName(plan)}</p>
        {pills.map((x, i) => (
          <span key={x.label} id={`${ids.desc}-pill${i}`} className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${pillTones[x.tone]}`}>
            {x.label}
          </span>
        ))}
      </div>
      <p className="text-lg font-bold" id={ids.price}>{t('subscription.priceAMonth', { price: priceOf(p, plan) })}</p>
      <div id={ids.desc} className="flex flex-col gap-1">
        <p className="text-sm text-muted">{t(PLAN_TEXT[plan].for)}</p>
        <Features plan={plan} caps={p.whatsAppCaps} trialCap={p.trialWhatsAppCap} listed={listed} />
      </div>
    </>
  )
}

/**
 * The plans as one radio group (the trial's pick and Change plan alike): one name for the three, so arrow keys move
 * between them; each radio is named by its plan and price, its "for" line and features are its description.
 */
export function PlanChoice({
  p,
  picked,
  onPick,
  pills,
  intro = true,
  above: line,
}: {
  p: PlansView
  picked: PlanName | null
  onPick: (plan: PlanName) => void
  pills: (plan: PlanName) => Pill[]
  intro?: boolean
  above?: string
}) {
  const t = useT()
  const group = useId()
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-medium">{t('plans.choose')}</legend>
      {intro && <p className="-mt-1 text-sm text-muted">{t('plans.everyPlan')}</p>}
      {line && <p className="text-sm text-muted">{line}</p>}
      {shownPlans(p).map((k) => (
        <PlanRadio key={k} plan={k} p={p} group={group} checked={k === picked} onPick={() => onPick(k)} pills={pills(k)} />
      ))}
      {/* The WhatsApp caps, once under the plans (Ananya's review: not under both Grow and Pro) */}
      <CapsLine caps={p.whatsAppCaps} trialCap={p.trialWhatsAppCap} on={shownPlans(p).some((k) => capOf(p.whatsAppCaps, k) > 0)} />
      {/* Pooja's L1: the prices are what is paid */}
      <p className="text-sm text-muted">{t('plans.noGst')}</p>
    </fieldset>
  )
}

function PlanRadio({ plan, p, group, checked, onPick, pills }: { plan: PlanName; p: PlansView; group: string; checked: boolean; onPick: () => void; pills: Pill[] }) {
  const id = useId()
  const ids = { name: `${id}n`, price: `${id}p`, desc: `${id}d` }
  return (
    <label
      className={`relative flex min-h-16 cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${
        checked ? 'border-brand bg-brand/10' : 'border-line bg-surface hover:bg-raised'
      }`}
    >
      {/* Invisible over the whole card: a tap anywhere on it is a tap on the choice itself */}
      <input
        type="radio"
        name={group}
        value={plan}
        checked={checked}
        onChange={onPick}
        aria-labelledby={`${ids.name} ${ids.price}`}
        // The pills ("Your plan", "From 29 Dec") first, then the "for" line and the features
        aria-describedby={[...pills.map((_, i) => `${ids.desc}-pill${i}`), ids.desc].join(' ')}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      <span aria-hidden className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${checked ? 'border-brand' : 'border-muted'}`}>
        {checked && <span className="h-3 w-3 rounded-full bg-brand" />}
      </span>
      {/* Read through the radio's name and description only, not a second time as text */}
      <span aria-hidden className="flex min-w-0 flex-1 flex-col gap-1 break-words">
        <PlanHead plan={plan} p={p} pills={pills} ids={ids} />
      </span>
    </label>
  )
}

/** The plans to read, without radios (nothing to choose yet). */
export function ReadOnlyPlans({ p }: { p: PlansView }) {
  const t = useT()
  const id = useId()
  return (
    <section aria-labelledby={`${id}h`} className="flex flex-col gap-3">
      <h2 id={`${id}h`} className="font-medium">{t('plans.planLabel')}</h2>
      <p className="-mt-1 text-sm text-muted">{t('plans.everyPlan')}</p>
      {shownPlans(p).map((k) => (
        <Card key={k}>
          <div className="flex min-w-0 flex-col gap-1 break-words">
            <PlanHead plan={k} p={p} pills={[]} ids={{ name: `${id}${k}n`, price: `${id}${k}p`, desc: `${id}${k}d` }} />
          </div>
        </Card>
      ))}
      <CapsLine caps={p.whatsAppCaps} trialCap={p.trialWhatsAppCap} on={shownPlans(p).some((k) => capOf(p.whatsAppCaps, k) > 0)} />
    </section>
  )
}

/** What's in the salon's plan now. */
export function WhatsIn({ plan, caps }: { plan: PlanName; caps: Caps }) {
  const t = useT()
  return (
    <Card className="flex flex-col gap-1">
      <p className="font-medium">{t('plans.whatsIn', { plan: planName(plan) })}</p>
      <Features plan={plan} caps={caps} />
      {capOf(caps, plan) > 0 && <WhatsAppThisMonth />}
    </Card>
  )
}

/** This month's WhatsApp count (S01), or used up (S02): said here, never as a pop-up. */
function WhatsAppThisMonth() {
  const t = useT()
  const month = useWhatsAppMonth(true)
  if (month.isPending) return null
  // Not set up yet: said plainly, never a count of messages that don't go
  if (month.data?.live === false) return <p className="text-sm text-muted">{t('plans.waNotLive')}</p>
  if (month.isError) {
    return (
      <p className="text-sm text-warn">
        {messageOf(month.error)}{' '}
        <button type="button" className="inline-flex min-h-12 items-center font-medium text-link underline" onClick={() => void month.refetch()}>
          {t('common.retry')}
        </button>
      </p>
    )
  }
  const m = month.data
  if (m.cap <= 0) return null
  return m.used >= m.cap ? (
    <Banner tone="warn">{t('plans.waUsedUp', { cap: m.cap, day: fullDate(nextMonthStart(m.month)) })}</Banner>
  ) : (
    <p className="text-sm font-medium">{t('plans.waUsed', { used: m.used, cap: m.cap })}</p>
  )
}

/**
 * The bigger plans' features: one plain card at the end, owner only, never a pop-up (the Dashboard's More graphs
 * look). {@code changeTo}: where Change plan goes (none: no link, e.g. a month to pay first). {@code comes}: a bigger
 * plan already set up from a day: says when it comes instead.
 */
export function LockedCard({ plan, changeTo, onChange, comes }: { plan: PlanName; changeTo?: string; onChange?: () => void; comes?: { plan: PlanName; day: string } }) {
  const t = useT()
  const id = useId()
  const bigger = PLAN_ORDER.filter((g) => above(g, plan) && (!comes || g === comes.plan))
  if (bigger.length === 0) return null
  const linkClass = 'inline-flex min-h-12 items-center self-start text-sm text-link underline'
  return (
    <section aria-labelledby={id} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
      <span className="mt-0.5 shrink-0 text-muted"><LineIcon name="lock" size={20} /></span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 break-words">
        <h2 id={id} className="font-medium">{t('plans.moreHigher')}</h2>
        {bigger.map((g) => (
          <div key={g}>
            <p className="text-sm text-muted">
              {comes ? t('plans.comesWithFrom', { plan: planName(g), day: comes.day }) : t('customers.availableOn', { plan: planName(g) })}
            </p>
            <p className="text-sm">{PLAN_TEXT[g].features.map((f) => t(f)).join(' · ')}</p>
          </div>
        ))}
        {!comes && changeTo && <Link to={changeTo} className={linkClass}>{t('plans.changePlan')}</Link>}
        {!comes && !changeTo && onChange && (
          <button type="button" onClick={onChange} className={`${linkClass} text-left`}>{t('plans.changePlan')}</button>
        )}
      </div>
    </section>
  )
}

/** A refusal or failure, its lines as paragraphs. */
export function Problem({ text }: { text: string }) {
  return (
    <Banner tone="bad">
      {text.split('\n').map((line) => (
        <p key={line}>{line}</p>
      ))}
    </Banner>
  )
}

/** Razorpay's screen has no Indian languages: say what to tap there before it opens. */
export function EnglishNext() {
  const t = useT()
  const lang = useLanguage()
  return lang !== 'en' ? <p className="text-sm">{t('subscription.nextScreenEnglish')}</p> : null
}

