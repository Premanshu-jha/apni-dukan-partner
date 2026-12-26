import type { ReactNode } from 'react'
import { Brand } from '../../../../src/features/auth/Brand'
import { Steps } from '../../../../src/features/shop/Register'
import { STAFF_TEXT } from '../../../../src/features/shop/SalonKind'
import { STAFF_COUNTS } from '../../../../src/api/types'
import { Field, Page } from '../../../../src/components/ui'
import { VIDEO_KEEP_FROM } from '../../../../src/components/LiveVideo'
import { VIDEO_MAX_SECONDS } from '../../../../src/lib/salonVideo'
import { dateTimeIst } from '../../../../src/lib/ist'
import { SHOP, PHONE_TEXT } from '../data'
import type { Scene } from '../main'
import { Icon, Lead, Main, Note, Quiet, Round, Sheet, TextButton, useWords, type IconName } from '../parts'

/** P1. Said before anyone starts: a parlour in a home waits, a shop of its own comes in. */
function HomeParlour({ listed }: { listed?: boolean }) {
  const [, w] = useWords()
  return (
    <div className="flex flex-col gap-1.5">
      <button type="button" className="flex min-h-16 w-full items-center gap-3.5 rounded-2xl border border-edge bg-bg p-3 text-left"><span className="text-link"><Icon name={listed ? 'check' : 'home'} size={26} /></span><span className="min-w-0 flex-1 text-[0.9375rem] leading-snug font-medium">{w(listed ? 'home.onList' : 'home.cant')}</span><span className="text-link"><Icon name="chevron" size={20} /></span></button>
      <p className="px-1 text-sm leading-snug text-muted">{w('home.ownDoor')}</p>
    </div>
  )
}
function Start({ sheet, listed }: { sheet?: ReactNode; listed?: boolean }) {
  const [t] = useWords()
  return (
    <Page language>
      <Brand subtitle={t('register.welcome', { name: 'Anitha' })} />
      <section className="flex flex-col gap-3 rounded-3xl border border-brand/60 bg-surface p-4"><Lead sub={t('register.ownSalonBody')}>{t('register.ownSalonTitle')}</Lead><Main tall>{t('register.registerMySalon')}</Main><HomeParlour listed={listed} /></section>
      <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4"><Lead sub={t('register.workAtSalonBody')}>{t('register.workAtSalonTitle')}</Lead><Quiet>{t('register.workAtSalonButton')}</Quiet></section>
      <TextButton className="self-center">{t('register.signOut')}</TextButton><TextButton className="-my-3 self-center text-sm">{t('register.needHelp')}</TextButton><TextButton className="self-center text-sm text-bad!">{t('register.deleteMyAccount')}</TextButton>
      {sheet}
    </Page>
  )
}
function TellSheet({ state }: { state?: 'done' | 'listed' | 'failed' }) {
  const [t, w] = useWords()
  if (state === 'done' || state === 'listed') return <Sheet title={w(state === 'done' ? 'home.done' : 'home.onList')}><p className="leading-snug">{w('home.noDate')} {w('home.tellBody')}</p><Quiet>{t('common.close')}</Quiet><TextButton>{w('home.takeMeOff')}</TextButton></Sheet>
  return <Sheet title={w('home.tellTitle')}><p className="text-lg leading-snug">{w('home.tellBody')}</p><p className="leading-snug text-muted">{w('home.forAccount', { phone: PHONE_TEXT.replaceAll(' ', '\u00a0') })} · {w('home.noDate')}</p>{state === 'failed' && <Note tone="bad" icon="wifi">{w('home.notSaved')}</Note>}<Main icon="bell">{w('home.tellMe')}</Main><Quiet>{t('common.cancel')}</Quiet></Sheet>
}
function Ready() {
  const [t] = useWords()
  const row = (icon: IconName, a: string, b: string) => <li className="flex gap-3.5"><Round icon={icon} /><span className="min-w-0"><span className="block font-semibold">{a}</span><span className="block text-[0.9375rem] leading-snug text-muted">{b}</span></span></li>
  return <Page language back="/start" title={t('register.readyTitle')}><Lead>{t('sign.readyIntro')}</Lead><ul className="flex flex-col gap-4">{row('pin', t('register.readyBeThere'), t('register.readyBeThereBody'))}{row('camera', t('sign.readyPhotos'), t('sign.readyPhotosBody', { min: VIDEO_KEEP_FROM, max: VIDEO_MAX_SECONDS }))}{row('file', t('sign.readyNoVisit'), t('sign.readyNoVisitBody'))}</ul><HomeParlour /><Main tall>{t('register.readyStart')}</Main><Quiet>{t('register.readyNotThere')}</Quiet></Page>
}
/** The people of shop/SalonKind.tsx's KindIcon, as it draws them. */
const Head = ({ x, w }: { x: number; w?: boolean }) => <g><circle cx={x} cy="20" r="9" fill="#e2a982" />{w ? <path d={`M${x - 10} 30c-2-14 3-22 10-22s12 8 10 22c-2-6-5-10-10-10s-8 4-10 10z`} fill="#2b2420" /> : <path d={`M${x - 9} 18c1-7 5-10 9-10s8 3 9 10c-3-3-6-4-9-4s-6 1-9 4z`} fill="#2b2420" />}<path d={`M${x - 15} 52c1-14 7-21 15-21s14 7 15 21z`} fill="#3d5a8c" /></g>
const KINDS: [string, ReactNode][] = [['kind.mens', <Head x={40} />], ['kind.beauty', <Head x={40} w />], ['kind.unisex', <><Head x={26} /><Head x={54} w /></>], ['kind.spa', <><ellipse cx="40" cy="48" rx="22" ry="5" fill="#8a8f9c" /><ellipse cx="40" cy="40" rx="16" ry="5" fill="#a9aeb8" /><path d="M40 34c-10-6-10-20 0-26 10 6 10 20 0 26z" fill="#3fa76b" /></>], ['kind.other', <g fill="none" stroke="#3d9bff" strokeWidth="3"><circle cx="30" cy="40" r="7" /><circle cx="50" cy="40" r="7" /><path d="M35 35 54 10M45 35 26 10" /></g>]]
/** P2. Three questions, one after the other; the third brings the brand's sheet. */
function Kind({ kind, staff, brand, ask, sheet, edit }: { kind?: number; staff?: number; brand?: boolean; ask?: boolean; sheet?: ReactNode; edit?: boolean }) {
  const [t, w] = useWords()
  return (
    <Page language={!edit} back={edit ? '/setup' : '/register'} title={t(edit ? 'sign.kindRow' : 'register.registerTitle')}>
      {!edit && <Steps at={1} />}
      <Lead>{t('sign.kindQ')}</Lead>
      <div role="radiogroup" className="flex flex-wrap gap-2.5">{KINDS.map(([k, art], i) => <button key={k} type="button" role="radio" aria-checked={kind === i} className={`relative flex flex-col overflow-hidden rounded-2xl border-2 text-left flex-[1_1_6.2rem] ${kind === i ? 'border-brand bg-brand-deep text-white' : 'border-edge bg-surface'}`}><span className="block bg-raised pt-2"><svg viewBox="0 0 80 56" aria-hidden className="h-14 w-full">{art}</svg></span><span className="flex min-h-12 flex-1 items-center px-2.5 py-1.5 leading-tight font-semibold">{t(k)}</span>{kind === i && <span aria-hidden className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-brand-ink"><Icon name="check" size={18} /></span>}</button>)}</div>
      <Lead sub={t('sign.staffHint')}>{t('sign.staffQ')}</Lead>
      <div role="radiogroup" className="grid grid-cols-4 gap-2.5">{STAFF_COUNTS.map((s, i) => <button key={s} type="button" role="radio" aria-checked={staff === i} className={`min-h-14 rounded-2xl border-2 font-display text-lg font-bold ${staff === i ? 'border-brand bg-brand-deep text-white' : 'border-edge bg-surface'}`}>{STAFF_TEXT[s]}</button>)}</div>
      <Lead>{w('sign.brandQ')}</Lead>
      <div role="radiogroup" className={`grid grid-cols-2 gap-2.5 ${ask ? 'rounded-2xl outline-2 outline-offset-4 outline-warn' : ''}`}>{[w('sign.no'), w('sign.yes')].map((x, i) => <button key={x} type="button" role="radio" aria-checked={brand === Boolean(i)} className={`min-h-14 rounded-2xl border-2 text-lg font-semibold ${brand === Boolean(i) ? 'border-brand bg-brand-deep text-white' : 'border-edge bg-surface'}`}>{x}</button>)}</div>
      {ask && <p role="alert" className="flex items-center gap-2 font-semibold text-warn"><Icon name="warn" size={20} />{w('sign.answerThis')}</p>}
      <p className="flex gap-3 text-[0.9375rem] leading-snug text-muted"><span className="font-display font-bold text-link">₹</span>{w('sign.priceGroupLater')}</p>
      <Main>{t(edit ? 'common.save' : 'register.saveAndContinue')}</Main>
      {sheet}
    </Page>
  )
}
function BrandSheet() { const [t] = useWords(); return <Sheet title={t('sign.brandTitle')}><Field id="b" label={t('sign.brandName')} defaultValue="Mint & Rose" /><Field id="c" label={t('sign.brandBranch')} defaultValue="AS Rao Nagar" /><p className="text-[0.9375rem] leading-snug text-muted">{t('sign.brandEach')} {t('sign.brandCheck')}</p><Main>{t('register.saveAndContinue')}</Main><Quiet>{t('common.cancel')}</Quiet></Sheet> }
/** P5. While our team looks: what is going on in one line of steps, then two things worth doing, staff first. */
function Waiting({ staffDone }: { staffDone?: boolean }) {
  const [t, w] = useWords()
  const steps = [t('sign.sentDone', { when: dateTimeIst(SHOP.updatedAt) }), t('sign.nowChecking'), t('sign.thenLive')]
  const row = (icon: IconName, a: string, on: boolean, done?: boolean) => <li><button type="button" className={`flex min-h-16 w-full items-center gap-3.5 rounded-2xl border p-3 text-left ${done ? 'border-line bg-surface' : 'border-edge bg-surface'}`}><Round icon={done ? 'check' : icon} tone={done ? 'bg-good/15 text-good' : on ? 'bg-brand text-brand-ink' : undefined} /><span className={`min-w-0 flex-1 text-[1.0625rem] leading-snug font-semibold ${done ? 'text-muted' : ''}`}>{a}</span><span className="text-link"><Icon name="chevron" /></span></button></li>
  return (
    <Page ownHelp>
      <section className="ticket flex flex-col gap-4 rounded-3xl border border-edge/60 p-4"><div><h1 className="font-display text-[1.625rem] leading-tight font-bold text-white">{t('sign.waitTitle')}</h1><p className="mt-1.5 leading-snug text-white">{t('sign.waitBody')}</p></div><ol className="flex flex-col">{steps.map((x, i) => <li key={x} aria-current={i === 1 ? 'step' : undefined} className="relative flex items-start gap-3.5 pb-4 last:pb-0">{i < 2 && <span aria-hidden className={`absolute top-8 left-[15px] h-[calc(100%-32px)] w-0.5 ${i < 1 ? 'bg-white' : 'bg-white/40'}`} />}<span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${i < 1 ? 'bg-white text-brand-deep' : i === 1 ? 'border-[3px] border-white text-white' : 'border-2 border-white/50 text-white'}`}>{i < 1 ? <Icon name="check" size={18} /> : i + 1}</span><span className={`pt-1 text-white ${i === 1 ? 'font-bold' : ''}`}>{x}</span></li>)}</ol></section>
      <h2 className="-mb-1.5 font-display text-lg font-bold">{t('sign.meanwhile')}</h2>
      <ul className="flex flex-col gap-2.5">{row('people', t('sign.meanBarbers'), true, staffDone)}{row('chat', w('sign.tellCustomers'), Boolean(staffDone))}</ul>
      <p className="flex items-center gap-3 rounded-2xl bg-raised p-3.5 leading-snug font-medium"><span className="text-link"><Icon name="qr" size={26} /></span>{w('sign.qrWhenApproved')}</p>
      <p className="text-[0.9375rem]">{t('shop.yourShopCode')} <b className="tracking-wide">{SHOP.shopCode}</b></p>
      <Quiet icon="chat">{t('help.writeToUs')}</Quiet>
    </Page>
  )
}
/** The checklist (guide/SetupChecklist.tsx) with its two new good-to-do steps; the QR one goes once "Show my QR" was tapped. */
function Checklist({ qrDone }: { qrDone?: boolean }) {
  const [t, w] = useWords()
  const good = [t('day.setupNotifications'), w('sign.tellCustomers'), ...(qrDone ? [] : [w('share.showQr')]), t('day.setupOffer')]
  return <Page ownHelp><div><p className="text-sm text-muted">{SHOP.name}</p><h1 className="text-xl font-bold">{t('day.todayButton')}</h1></div><section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4"><div className="flex items-baseline justify-between gap-3"><h2 className="font-display text-lg font-bold">{t('day.setupTitle')}</h2><span className="text-sm text-muted">{t('day.setupProgress', { done: 4, total: 3 + good.length })}</span></div><div className="rounded-2xl border border-brand/50 bg-brand/10 p-4"><p className="text-sm font-semibold text-link">{t('day.setupNext')}</p><p className="mt-1 font-display text-lg leading-snug font-bold">{w('sign.tellCustomers')}</p><div className="mt-3 flex gap-2.5"><Quiet className="flex-1">{w('page.title')}</Quiet><TextButton className="px-3">{t('day.setupSkip')}</TextButton></div></div><p className="text-sm font-semibold text-muted">{t('day.setupGood')}</p><ul className="-mt-2">{good.map((g, i) => <li key={g}><button type="button" className="flex min-h-12 w-full items-center gap-3 text-left"><span className={i === 0 ? 'text-good' : 'text-link'}>{i === 0 ? <Icon name="check" size={20} /> : <Icon name="chevron" size={20} />}</span><span className={i === 0 ? 'text-muted line-through' : 'font-medium'}>{g}</span></button></li>)}</ul></section></Page>
}
const S = { at: '/start', shop: null } as const, W = { at: '/salon/day', tab: true, shop: { status: 'PENDING_VISIT' } } as Partial<Scene> & { at: string }
export const signScenes: Scene[] = [
  { id: 'p1-01-start', ...S, el: <Start /> },
  { id: 'p1-02-before-you-start', ...S, at: '/register/ready', el: <Ready />, tall: true },
  { id: 'p1-03-tell-me', ...S, el: <Start sheet={<TellSheet />} /> },
  { id: 'p1-04-done', ...S, el: <Start listed sheet={<TellSheet state="done" />} /> },
  { id: 'p1-05-on-the-list', ...S, el: <Start listed /> },
  { id: 'p1-06-take-me-off', ...S, el: <Start listed sheet={<TellSheet state="listed" />} /> },
  { id: 'p1-07-not-saved', ...S, el: <Start sheet={<TellSheet state="failed" />} /> },
  { id: 'p2-01-nothing-yet', ...S, at: '/register/salon', el: <Kind />, tall: true },
  { id: 'p2-02-all-answered', ...S, at: '/register/salon', el: <Kind kind={2} staff={3} brand={false} />, tall: true },
  { id: 'p2-03-tapped-too-early', ...S, at: '/register/salon', el: <Kind kind={2} staff={3} ask />, tall: true },
  { id: 'p2-04-brand', ...S, at: '/register/salon', el: <Kind kind={2} staff={3} brand sheet={<BrandSheet />} /> },
  { id: 'p2-05-later-in-setup', at: '/setup/kind', el: <Kind edit kind={2} staff={3} brand={false} />, tall: true },
  { id: 'p5-01-waiting', ...W, el: <Waiting />, tall: true },
  { id: 'p5-02-waiting-staff-added', ...W, el: <Waiting staffDone />, tall: true },
  { id: 'p5-04-checklist', at: '/salon/day', tab: true, el: <Checklist /> },
  { id: 'p5-05-checklist-qr-shown', at: '/salon/day', tab: true, el: <Checklist qrDone /> },
]
