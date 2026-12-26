import { CodeInput } from '../../../../src/components/CodeInput'
import { Logo } from '../../../../src/components/Logo'
import { Page } from '../../../../src/components/ui'
import { Mine, Ours } from '../../../../src/features/chat/Bubbles'
import { Stars } from '../../../../src/features/ratings/Ratings'
import { LegalLinks } from '../../../../src/features/legal/LegalPage'
import { salonLink } from '../../../../src/features/share/link'
import { PLAN_TEXT, planName } from '../../../../src/features/subscription/plans'
import type { PlanName } from '../../../../src/api/types'
import { rupees } from '../../../../src/lib/money'
import { BUSINESS } from '../../../../src/lib/business'
import { SHOP } from '../data'
import type { Scene } from '../main'
import { Icon, Lead, Main, Quiet, Round, TextButton, Tick, useWords } from '../parts'

/** P12. Four steps, the link to copy on top. Google's own words are from its help page; Tanvi confirms them on a phone. */
function Google() {
  const [t, w] = useWords()
  const steps = [[w('google.step1'), w('google.step1How')], [w('google.step2')], [w('google.step3')], [w('google.step4'), w('google.later')]]
  return (
    <Page back="/salon/share" title={w('google.title')}>
      <Lead>{w('google.lead')}</Lead>
      <section className="ticket flex flex-col gap-3 rounded-3xl border border-edge/60 p-4"><p className="font-semibold text-white">{w('google.first')}</p><p className="font-display text-lg font-bold break-all text-white">{salonLink(SHOP).replace('https://', '')}</p><Main icon="copy">{t('share.copy')}</Main></section>
      <ol className="flex flex-col gap-4">{steps.map(([a, b], i) => <li key={a} className="flex gap-3.5"><span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-raised font-display text-lg font-bold text-link">{i + 1}</span><span className="min-w-0 pt-1.5"><span className="block text-[1.0625rem] leading-snug font-semibold">{a}</span>{b && <span className="mt-0.5 block text-[0.9375rem] leading-snug text-muted">{b}</span>}</span></li>)}</ol>
      <button type="button" className="flex min-h-16 items-center gap-3.5 rounded-2xl border border-edge bg-surface p-3 text-left"><Round icon="pin" /><span className="min-w-0 flex-1"><span className="block font-semibold">{w('google.none')}</span><span className="block text-sm text-muted">{w('google.noneDo')}</span></span><span className="text-link"><Icon name="chevron" /></span></button>
    </Page>
  )
}
const CopyRow = ({ label, value, sub }: { label: string; value: string; sub?: string }) => { const [t] = useWords(); return <div className="flex items-center gap-3 border-t border-line py-2 first:border-t-0"><div className="min-w-0 flex-1"><p className="text-sm text-muted">{label}</p><p className="text-lg font-semibold break-words select-all">{value}</p>{sub && <p className="text-sm text-muted">{sub}</p>}</div><TextButton><span className="mr-2"><Icon name="copy" size={20} /></span>{t('ui.copyCopy')}</TextButton></div> }
/** P13. Contact (legal/Contact.tsx): the number and email as text, for anyone. */
function ContactPage({ signedIn }: { signedIn?: boolean }) {
  const [t, w] = useWords()
  const plain = (a: string, b: string) => <div className="border-t border-line py-2.5 first:border-t-0"><p className="text-sm text-muted">{a}</p><p className="break-words">{b}</p></div>
  return <Page back="/" title={t('about.contactTitle')}><p className="leading-snug">{w(signedIn ? 'help.signedIn' : 'help.cantSignIn')}</p>{signedIn && <Main icon="chat">{t('help.writeToUs')}</Main>}<section className="rounded-2xl border border-line bg-surface px-4 py-1"><CopyRow label={w('help.customerCare')} value={BUSINESS.phone} sub={w('help.hours')} /><CopyRow label={t('about.contactEmail')} value={BUSINESS.email} /></section><section className="rounded-2xl border border-line bg-surface px-4 py-1">{plain(t('about.contactAddress'), `${BUSINESS.operator}, ${BUSINESS.address}`)}{plain(t('about.contactCin'), BUSINESS.cin)}{plain(t('about.contactRegisteredOffice'), BUSINESS.registeredOffice)}</section><section><h2 className="font-display font-bold">{t('about.contactGrievanceTitle')}</h2><p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">{t('about.contactGrievanceBefore')} <u className="text-link">{t('about.contactGrievanceLink')}</u>{t('about.contactGrievanceMiddle', { officer: BUSINESS.grievanceOfficer })} <span className="text-ink select-all">{BUSINESS.email}</span> {t('about.contactGrievanceOr')} <span className="whitespace-nowrap text-ink select-all">{BUSINESS.phone}</span>. {t('about.contactGrievanceTimes')}</p></section><div className="border-t border-line pt-4"><LegalLinks current="/contact" /></div></Page>
}
function Code() { const [t, w] = useWords(); return <Page back="/signin" title={t('auth.codeTitle')}><p className="text-muted">{t('auth.codeSentBefore')}<span className="text-ink">+91{'\u00a0'}98480{'\u00a0'}12345</span>{t('auth.codeSentAfter')}</p><CodeInput id="code" label={t('auth.codeLabel')} value="4827" onChange={() => undefined} autoFocus={false} /><Quiet>{t('auth.codeSendNew')}</Quiet><TextButton className="self-center">{t('auth.codeWrongNumber')}</TextButton><div className="mt-2 flex flex-col gap-1 border-t border-line pt-4 text-[0.9375rem] text-muted"><p className="leading-snug">{w('help.noSms')}</p><p>{w('help.stillNothing')} <TextButton>{w('help.contactUs')}</TextButton></p></div></Page> }
function Help() {
  const [t, w] = useWords()
  return (
    <Page back="/" title={t('help.title')}>
      <section className="ticket flex flex-col gap-4 rounded-3xl border border-edge/60 p-5"><div className="flex items-center gap-4"><span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-brand-deep"><Icon name="chat" size={30} /></span><div className="min-w-0"><h2 className="font-display text-xl leading-snug font-bold text-white">{t('chat.cardTitle')}</h2><p className="mt-1 text-sm leading-snug text-white">{t('chat.cardBody')}</p></div></div><Main>{t('chat.start')}</Main></section>
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"><p className="font-semibold">{t('help.proFirst')}</p><Quiet icon="phone">{t('help.callMeBack')}</Quiet><p className="text-sm text-muted">{t('help.callBackHint', { phone: '+91 98480 12345' })}</p></section>
      <h2 className="-mb-1 font-display text-lg font-bold">{t('help.howToTitle')}</h2><ul className="flex flex-col gap-2">{['walkInQ', 'photosQ', 'hoursQ'].map((k) => { const q = t(`howto.${k}`); return q.startsWith('howto.') ? null : <li key={k}><button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-edge bg-surface px-4 text-left font-medium">{q}<Icon name="chevron" size={20} /></button></li> })}</ul>
      <TextButton className="self-center">{w('help.contact')}</TextButton>
    </Page>
  )
}
function Broken() { const [t, w] = useWords(); return <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-4 px-6 text-center"><Logo name="Clozest Partner" className="h-9" /><span className="mt-3 text-warn"><Icon name="warn" size={48} /></span><h1 className="font-display text-xl leading-snug font-bold">{t('ui.errorTitle')}</h1><p className="text-muted">{t('ui.errorBody')}</p><Main>{t('ui.errorStartAgain')}</Main><div className="mt-4 w-full rounded-2xl border border-line bg-surface p-4"><p className="text-sm text-muted">{t('help.stillNotWorking')} {w('help.customerCare')}</p><p className="mt-1 text-xl font-semibold select-all">{BUSINESS.phone}</p><p className="text-sm text-muted">{w('help.hours')}</p><p className="mt-2 break-words select-all">{BUSINESS.email}</p></div></div> }
function Ratings() {
  const [t, w] = useWords()
  const row = (stars: number, name: string, what: string, comment: string | null, when: string) => <li className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-4"><div className="flex items-center justify-between"><span className="text-xl"><Stars stars={stars} /></span><span className="text-xs text-muted">{when}</span></div><p className="text-sm text-muted">{name} · {what}</p>{comment && <><p className="mt-1 leading-snug">“{comment}”</p>{stars <= 3 && <p className="mt-1 border-t border-line pt-1 text-sm text-muted">{w('ratings.notRight')} <TextButton>{w('ratings.tellChat')}</TextButton></p>}</>}</li>
  return <Page back="/setup" title={t('ratings.title')}><div className="ticket flex items-center gap-4 rounded-3xl border border-edge/60 p-4 text-white"><p className="font-display text-5xl font-bold">4.6 <span aria-hidden className="text-3xl text-accent">★</span></p><p>{t('ratings.count', { count: 120 })}</p></div><ul className="flex flex-col gap-2.5">{row(2, 'Mahesh', 'Haircut', 'I waited 40 minutes and paid more than the app said.', '24 Dec')}{row(5, 'Deepa', 'Facial', 'Very gentle. Lakshmi explained everything first.', '23 Dec')}{row(4, 'Kiran', 'Beard trim', null, '22 Dec')}</ul></Page>
}
/** The prices the fake backend sells at (e2e/mockApi.ts), as he gave them (plans.ts): Start ₹499, Grow ₹999, Pro ₹1,999. */
const PRICE: Record<PlanName, number> = { START: 499, GROW: 999, PRO: 1999 }
/** The plan opened on Change plan: name, lines and features from the app's own plans.ts, without the ad (it goes this round). */
function Plans({ plan, yours }: { plan: PlanName; yours?: boolean }) {
  const [t, w] = useWords(), p = PLAN_TEXT[plan]
  // The app's own line, "₹{price} a month", in two sizes: the amount first, the rest beside it
  const [, month] = t('subscription.priceAMonth', { price: '|' }).split('|')
  return (
    <Page back="/subscription" title={t('plans.changePlan')}>
      <section className="ticket flex flex-col rounded-3xl border border-edge/60 p-5">
        <div className="flex items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold text-white">{planName(plan)}</h2>{yours && <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-brand-deep">{t('plans.yourPlan')}</span>}</div>
        <p className="mt-1 text-white"><span className="font-display text-[2.125rem] leading-tight font-bold">{rupees(PRICE[plan] * 100)}</span> <span className="font-medium">{month.trim()}</span></p>
        <p className="mt-1 text-[0.9375rem] leading-snug text-white">{t(p.for)}</p>
        <div className="mt-4 border-t border-white/35 pt-4">
          {p.lead && <p className="mb-3 font-semibold text-white">{t(p.lead)}</p>}
          <ul className="flex flex-col gap-4">{p.features.filter((f) => f !== 'plans.fFeatured').map((f) => <li key={f} className="flex gap-3"><span className="mt-0.5 text-good"><Icon name="check" size={20} /></span><span className="min-w-0"><span className="block text-[1.0625rem] leading-snug font-semibold text-white">{t(f)}</span><span className="mt-0.5 block text-[0.9375rem] leading-snug text-ink">{t(`${f}How`)}</span></span></li>)}</ul>
        </div>
      </section>
      {!yours && <Main tall>{w('plans.choosePlan', { plan: planName(plan) })}</Main>}
      <p className="text-[0.9375rem] text-muted">{t('plans.noGst')}</p>
    </Page>
  )
}
function Agree() { const [t, w] = useWords(); return <Page title={t('auth.agreeChangedTitle')}><p className="leading-snug">{t('auth.agreeChangedIntro', { date: '26 December 2026' })}</p><ul className="flex flex-col gap-3"><li className="flex gap-3.5 rounded-2xl border border-brand/60 bg-brand/10 p-3.5"><span className="text-link"><Icon name="phone" size={26} /></span><span className="leading-snug font-semibold">{w('number.agreePoint')}</span></li>{['agreePoint2', 'agreePoint1', 'agreePoint3'].map((k) => <li key={k} className="flex gap-3.5 px-3.5 text-[0.9375rem] leading-snug"><span className="text-link"><Icon name="check" size={20} /></span>{k === 'agreePoint3' ? t(`auth.${k}`) : w(`auth.${k}`)}</li>)}</ul><p className="text-[0.9375rem] text-muted">{t('auth.agreeReadBefore')} <TextButton>{t('auth.agreePrivacyLink')}</TextButton> {t('auth.agreeAnd')} <TextButton>{t('auth.agreeTermsLink')}</TextButton></p><Tick>{t('auth.agreeTick')}<span className="mt-1 block text-sm font-normal text-muted">{t('auth.agreeTickHint')}</span></Tick><Main>{t('auth.agreeButton')}</Main><TextButton className="self-center">{t('auth.agreeNotNow')}</TextButton><TextButton className="self-center">{w('help.contactUs')}</TextButton></Page> }
function Chat() { const [t, w] = useWords(); return <Page back="/help" title={t('chat.title')}><div className="flex flex-1 flex-col justify-end gap-3"><Ours name="Meera">{w('chat.paidMore')}</Ours><Mine foot={<span className="text-xs text-muted">11:20 AM</span>}>Long hair takes more colour. I will write “from” before that price.</Mine></div></Page> }
export const restScenes: Scene[] = [
  { id: 'p12-01-google', at: '/salon/google', el: <Google />, tall: true },
  { id: 'p13-01-code', at: '/signin/code', out: true, el: <Code /> },
  { id: 'p13-02-contact-signed-out', at: '/contact', out: true, el: <ContactPage />, tall: true },
  { id: 'p13-03-contact-signed-in', at: '/contact', el: <ContactPage signedIn />, tall: true },
  { id: 'p13-04-help', at: '/help', el: <Help /> },
  { id: 'p13-05-something-broke', at: '/', bare: true, el: <Broken /> },
  { id: 'p13-06-ratings', at: '/salon/ratings', el: <Ratings /> },
  { id: 'p13-07-pro-plan', at: '/subscription/plan', el: <Plans plan="PRO" />, tall: true },
  { id: 'p13-10-your-plan', at: '/subscription/plan', el: <Plans plan="GROW" yours />, tall: true },
  { id: 'p13-08-agree-again', at: '/agree', shop: null, el: <Agree />, tall: true },
  { id: 'p13-09-price-question', at: '/chat', el: <Chat /> },
]
