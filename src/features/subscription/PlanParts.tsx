import { Fragment, useId } from 'react'
import { Link } from 'react-router'
import type { PlanName, PlansView } from '../../api/types'
import { Banner, Button, Card } from '../../components/ui'
import { LineIcon } from '../../components/LineIcon'
import { useLanguage, useT } from '../../i18n'
import { above, PLAN_ORDER, PLAN_TEXT, planName, priceOf, shownPlans } from './plans'
import { useWhatsAppLive, useWhatsAppMonth } from '../../api/whatsapp'

type Pill = { tone: 'brand' | 'muted'; label: string }

const pillTones = { brand: 'bg-brand/15 text-link', muted: 'bg-raised text-muted' }

type Caps = PlansView['whatsAppCaps']

/**
 * The plain line under each of the plan's words: what it gives, as the code has it (backend SalonFeatures, the
 * Dashboard's sections per plan, the loyalty rule). Reminders and birthday wishes come in the app only (21 Dec), so
 * no plan's line names WhatsApp: the one thank-you is in every plan's line (`fEveryPlanWa`).
 */
export function featureHow(feature: string): string {
  return `${feature}How`
}

/**
 * @param inList the plan stands in the list of plans (`listed`: those shown): its "All of Start, plus:" points up to
 *               that plan's card when it is there
 */
function Features({ plan, listed }: { plan: PlanName; caps?: Caps; trialCap?: number | null; listed?: PlanName[] }) {
  const t = useT()
  // The WhatsApp thank-you is on every plan, named once WhatsApp goes out (until then the line promises nothing)
  const live = useWhatsAppLive(true) === true
  const p = PLAN_TEXT[plan]
  const leadPlan: PlanName | null = plan === 'GROW' ? 'START' : plan === 'PRO' ? 'GROW' : null
  // In the list with that plan's card above: "(see above)" (Ananya's review); elsewhere (What's in…) the plain lead
  const lead = p.lead && leadPlan && listed?.includes(leadPlan) ? `${p.lead}Above` : p.lead
  return (
    <>
      {lead && <p className="text-sm text-muted">{t(lead)}</p>}
      {/* His words as the heading, and under each what it really gives (from the code) */}
      <FeatureList features={p.features} how="text-sm text-muted" />
      {/* The everyday tools are in every plan (none of them depends on the plan) */}
      {plan === 'START' && <p className="mt-2 text-sm text-muted">{t(live ? 'plans.fEveryPlanWa' : 'plans.fEveryPlan')}</p>}
      {/* A single plan's card (What's in…): its caps line here; in the list of plans, once under it */}
    </>
  )
}

/** Each benefit with a green tick, and under it what it gives. `open`: the picked plan's, a size larger. */
function FeatureList({ features, how, open = false }: { features: readonly string[]; how: string; open?: boolean }) {
  const t = useT()
  return (
    <ul className={`flex flex-col ${open ? 'gap-4' : 'mt-2 gap-3'}`}>
      {features.map((f) => (
        <li key={f} className="flex gap-3">
          <span className="mt-0.5 shrink-0 text-good">
            <LineIcon name="check" size={20} />
          </span>
          <span className="min-w-0">
            <span className={`block leading-snug font-semibold break-words ${open ? 'text-[1.0625rem]' : ''}`}>{t(f)}</span>
            <span className={`mt-0.5 block leading-snug ${how}`}>{t(featureHow(f))}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** The app's own line, "₹{price} a month", in two sizes: the amount big, the words before or after it small. */
function PlanPrice({ id, price, size }: { id: string; price: string; size: string }) {
  const t = useT()
  const [before, after] = t('subscription.priceAMonth', { price: '|' }).split('|')
  return (
    <p id={id}>
      {before.replace('₹', '').trim() && <span className="font-medium">{before.replace('₹', '').trim()}</span>}{' '}
      <span className={`font-display leading-tight font-bold ${size}`}>{`₹${price}`}</span>
      {' '}
      {after.trim() && <span className="font-medium">{after.trim()}</span>}
    </p>
  )
}

/** The plan opened (picked): the screen's one blue card, its price big and each benefit in full. */
function OpenPlan({ plan, p, pills, ids }: { plan: PlanName; p: PlansView; pills: Pill[]; ids: { name: string; price: string; desc: string } }) {
  const t = useT()
  const live = useWhatsAppLive(true) === true
  const text = PLAN_TEXT[plan]
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="font-display text-lg font-semibold" id={ids.name}>
          {planName(plan)}
        </p>
        {pills.map((x, i) => (
          <span key={x.label} id={`${ids.desc}-pill${i}`} className="shrink-0 rounded-full bg-white px-3 py-1 text-sm font-semibold whitespace-nowrap text-bg">
            {x.label}
          </span>
        ))}
      </div>
      <PlanPrice id={ids.price} price={priceOf(p, plan)} size="text-[2.125rem]" />
      <div id={ids.desc}>
        <p className="mt-1 text-[0.9375rem] leading-snug">{t(text.for)}</p>
        <div className="mt-4 border-t border-white/35 pt-4">
          {text.lead && <p className="mb-3 font-semibold">{t(text.lead)}</p>}
          <FeatureList open features={text.features} how="text-[0.9375rem] text-ink" />
          {/* The everyday tools are in every plan */}
          {plan === 'START' && <p className="mt-4 text-[0.9375rem] leading-snug text-ink">{t(live ? 'plans.fEveryPlanWa' : 'plans.fEveryPlan')}</p>}
        </div>
      </div>
    </>
  )
}

function PlanHead({ plan, p, pills, ids }: { plan: PlanName; p: PlansView; pills: Pill[]; ids: { name: string; price: string; desc: string } }) {
  const listed = shownPlans(p)
  const t = useT()
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="font-display text-lg font-semibold" id={ids.name}>{planName(plan)}</p>
        {pills.map((x, i) => (
          <span key={x.label} id={`${ids.desc}-pill${i}`} className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${pillTones[x.tone]}`}>
            {x.label}
          </span>
        ))}
      </div>
      <PlanPrice id={ids.price} price={priceOf(p, plan)} size="text-[1.75rem]" />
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
  choose,
}: {
  p: PlansView
  picked: PlanName | null
  onPick: (plan: PlanName) => void
  pills: (plan: PlanName) => Pill[]
  intro?: boolean
  above?: string
  /** Change plan: "Choose Clozest Pro" under the opened plan (it only brings the summary); none: nothing to choose now */
  choose?: () => void
}) {
  const t = useT()
  const group = useId()
  return (
    <fieldset id="pick-plan" className="flex min-w-0 flex-col gap-3 rounded-2xl">
      <legend className="mb-2 font-medium">{t('plans.choose')}</legend>
      {intro && <p className="-mt-1 text-sm text-muted">{t('plans.everyPlan')}</p>}
      {line && <p className="text-sm text-muted">{line}</p>}
      {shownPlans(p).map((k) => (
        <Fragment key={k}>
          <PlanRadio plan={k} p={p} group={group} checked={k === picked} onPick={() => onPick(k)} pills={pills(k)} />
          {k === picked && choose && (
            <Button className="min-h-14 text-lg!" onClick={choose}>
              {t('plans.choosePlan', { plan: planName(k) })}
            </Button>
          )}
        </Fragment>
      ))}
      {/* The WhatsApp caps, once under the plans (Ananya's review: not under both Grow and Pro) */}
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
        checked ? 'ticket p-5!' : 'border-edge bg-surface hover:bg-raised'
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
      {!checked && <span aria-hidden className="mt-0.5 h-6 w-6 shrink-0 rounded-full border-2 border-muted" />}
      {/* Read through the radio's name and description only, not a second time as text */}
      <span aria-hidden className="flex min-w-0 flex-1 flex-col gap-1 break-words">
        {checked ? <OpenPlan plan={plan} p={p} pills={pills} ids={ids} /> : <PlanHead plan={plan} p={p} pills={pills} ids={ids} />}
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
      {/* As under the plans he can choose */}
      <p className="text-sm text-muted">{t('plans.noGst')}</p>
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
      <WhatsAppNotLive />
    </Card>
  )
}

/** WhatsApp not set up yet: said plainly (no monthly count any more: one thank-you per new walk-in, 21 Dec). */
function WhatsAppNotLive() {
  const t = useT()
  const month = useWhatsAppMonth(true)
  if (month.data?.live !== false) return null
  return <p className="text-sm text-muted">{t('plans.waNotLive')}</p>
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

