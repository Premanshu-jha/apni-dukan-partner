import type { ReactNode } from 'react'
import { ServiceCircle } from '../../../../src/components/ServiceRow'
import { Page, TextArea } from '../../../../src/components/ui'
import { useLanguage } from '../../../../src/i18n'
import { serviceName } from '../serviceName'
import { front, MANY, PEOPLE, SERVICES, SHOP, WORK } from '../data'
import type { Scene } from '../main'
import { BigBox, Choice, ErrorPage, Face, Grey, Icon, Lead, Loader, Main, Note, PinIcon, Quiet, Round, ServiceTiles, Sheet, SwitchMark, TextButton, Tick, useWords, type IconName } from '../parts'
import fullEn from '../pics/page-full.en.webp'
import fullHi from '../pics/page-full.hi.webp'
import fullTe from '../pics/page-full.te.webp'
import littleEn from '../pics/page-little.en.webp'

const LANDMARK = 'Opposite the water tank, above the medical shop'
const LONG = 'మీ ఇంటి దగ్గర 20 ఏళ్లుగా నమ్మకమైన సెలూన్. పిల్లలకు, పెద్దలకు సమయం ఇస్తాం.'

/** One row of the page: what it is, and what customers see there now. */
function Row({ icon, title, children, add, start, warn }: { icon: IconName; title: string; children?: ReactNode; add?: string; start?: boolean; warn?: boolean }) {
  return (
    <button type="button" className={`flex min-h-[4.75rem] w-full items-center gap-3.5 rounded-2xl border bg-surface p-3 text-left active:bg-raised ${warn ? 'border-warn' : 'border-edge'}`}>
      <Round icon={icon} />
      <span className="min-w-0 flex-1"><span className="block text-[1.0625rem] leading-snug font-semibold">{title}</span>{children && <span className={`mt-1 block text-[0.9375rem] leading-snug break-words ${warn ? 'text-warn' : 'text-muted'}`}>{children}</span>}</span>
      {add ? <span className={`shrink-0 rounded-xl px-4 py-2.5 font-semibold ${start ? 'bg-action text-action-ink' : 'text-link'}`}>{add}</span> : <span className="text-link"><Icon name="chevron" /></span>}
    </button>
  )
}
type Hub = { fill?: 'none' | 'half' | 'full' | 'long'; note?: ReactNode; trouble?: boolean }
/** P6. The owner's page: on top, what a customer reads first; under it, the five things to add. */
function PageHub({ fill = 'full', note, trouble }: Hub) {
  const [t, w] = useWords()
  const some = fill !== 'none', full = fill === 'full' || fill === 'long'
  const known = fill === 'long' ? [MANY[12], MANY[11], MANY[13]] : fill === 'half' ? SERVICES.slice(1, 3) : [SERVICES[1], SERVICES[2], SERVICES[4]]
  const line = fill === 'long' ? LONG : w('page.ready2')
  return (
    <Page back="/setup" title={w('page.title')}>
      {note}
      <section className="ticket overflow-hidden rounded-3xl border border-edge/60">
        <img src={front} alt="" className="h-[7.5rem] w-full object-cover object-[50%_24%]" />
        <div className="flex flex-col gap-3 p-4">
          <p className="-mb-2 font-semibold text-white">{SHOP.name}</p>
          {full ? <p className="font-display text-[1.375rem] leading-snug font-bold break-words text-white">{line}</p> : <p className="font-display text-lg leading-snug font-semibold text-balance text-white">{w('page.intro')}</p>}
          <button type="button" className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl border-2 border-white/80 px-4 py-1.5 leading-tight font-semibold text-white active:bg-white/10"><Icon name="people" />{t('sign.seeAsCustomer')}</button>
        </div>
      </section>
      <ul className="flex flex-col gap-2.5">
        <li><Row icon="best" title={w('page.knownFor')} start={!some} add={some ? undefined : t('common.add')}>{some && <span className="flex flex-col gap-1.5">{<span className="flex gap-1.5">{known.map((s) => <ServiceCircle key={s.id} service={s} small />)}</span>}<span>{known.map((s) => serviceName(s.name)).join(' · ')}</span></span>}</Row></li>
        <li><Row icon="chat" title={w('page.standFor')} add={full ? undefined : t('common.add')}>{full && (fill === 'long' ? line : w('page.ready2'))}</Row></li>
        <li><Row icon="check" warn={trouble} title={w('page.goodToKnow')} add={full ? undefined : t('common.add')}>{trouble ? `${w('page.womenStaff')}: ${w('page.womenHidden')}` : full && ['womenStaff', 'ac', 'parking', 'children'].map((k) => w(`page.${k}`)).join(' · ')}</Row></li>
        <li><Row icon="image" warn={trouble} title={w('page.ourWork')} add={full ? undefined : t('common.add')}>{full && <span className="flex flex-col gap-1.5"><span className="flex gap-1.5">{WORK.slice(0, 4).map((p) => <img key={p.id} src={p.url} alt="" className="h-12 w-12 rounded-lg object-cover" />)}</span><span>{trouble ? w('page.photosHidden', { count: 1 }) : w('page.photos', { count: fill === 'long' ? 12 : 8 })}</span></span>}</Row></li>
        <li><Row icon="pin" title={w('page.findUs')} add={full ? undefined : t('common.add')}>{full && LANDMARK}</Row></li>
      </ul>
      <p className="text-center text-sm text-muted">{w('page.noOrder')}</p>
    </Page>
  )
}
function HubLoading() {
  const [t, w] = useWords()
  return <Page back="/setup" title={w('page.title')}><Loader label={t('common.loading')} /><Grey className="h-60 rounded-3xl!" />{[1, 2, 3, 4, 5].map((i) => <Grey key={i} className="h-[4.75rem] rounded-2xl!" />)}</Page>
}
/** See it as a customer: the customer app's own page in a frame of ours, so nobody takes it for the real one. */
function AsCustomer({ little, tapped }: { little?: boolean; tapped?: boolean }) {
  const [t, w] = useWords(), lang = useLanguage()
  const pic = little ? littleEn : ({ te: fullTe, hi: fullHi } as Record<string, string>)[lang] ?? fullEn
  return (
    <div className="flex min-h-dvh flex-col bg-brand">
      <header className="sticky top-0 z-10 flex min-h-16 items-center gap-3 bg-brand pr-2 pl-4 text-brand-ink">
        <h1 className="min-w-0 flex-1 leading-tight font-bold whitespace-normal!">{w('page.seeBar')}</h1>
        <button type="button" className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-brand-ink px-4 font-semibold text-ink"><Icon name="x" size={20} />{t('common.close')}</button>
      </header>
      <div className="mx-1.5 flex-1 overflow-hidden rounded-t-2xl bg-bg"><img src={pic} alt="" className="block w-full" /></div>
      {tapped && <p role="status" className="fixed inset-x-4 bottom-6 z-20 flex min-h-14 items-center gap-3 rounded-2xl border border-edge bg-raised px-4 py-3 font-semibold shadow-bar"><span className="text-link"><Icon name="help" /></span>{w('page.lookOnly')}</p>}
    </div>
  )
}
/** P7a. One line, picked or typed. */
function StandFor({ pick, own, problem, checking, refused, saved, offline }: { pick?: number; own?: string; problem?: string; checking?: boolean; refused?: boolean; saved?: boolean; offline?: boolean }) {
  const [t, w] = useWords()
  const save = (pick || own) && !saved ? <Main busy={checking}>{t('common.save')}</Main> : undefined
  // Writing: the ready lines step aside, so the box, what it looks like and Save all fit above the keyboard
  if (own !== undefined) return (
    <Page back="/setup/page" title={w('page.standFor')} footer={save}>
      <Lead>{w('page.ownLabel')}</Lead>
      <BigBox label={w('page.ownLabel')} text={own} max={80} error={problem && w(`page.${problem}`)} hint={w('page.ownHint')} />
      {checking && <Note icon="clock">{w('page.checking')}</Note>}
      {refused && <Note tone="warn" icon="warn">{w('page.refused', { reason: w('page.refusedOther') })}</Note>}
      {own && !problem && !refused && <section className="flex flex-col gap-2"><p className="text-sm font-semibold text-link">{t('sign.customersSee')}</p><p className="ticket rounded-2xl border border-edge/60 p-4 font-display text-[1.375rem] leading-snug font-bold break-words text-white">{own}</p></section>}
      <TextButton className="self-start">{w('page.pickReady')}</TextButton>
    </Page>
  )
  return (
    <Page back="/setup/page" title={w('page.standFor')} footer={save}>
      <Lead>{w('page.pickLine')}</Lead>
      {offline && <Note tone="bad" icon="wifi">{w('page.offlineSave')}</Note>}
      <div role="radiogroup" aria-label={w('page.standFor')} className="flex flex-col gap-2.5">
        {[1, 2, 3, 4, 5].map((i) => <Choice key={i} on={pick === i}>{w(`page.ready${i}`)}</Choice>)}
        <Choice>{w('page.writeOwn')}</Choice>
      </div>
      {saved && <TextButton className="self-center">{w('page.takeOff')}</TextButton>}
    </Page>
  )
}
/** P7b. */
function KnownFor({ picked = [], many, full, none }: { picked?: string[]; many?: boolean; full?: boolean; none?: boolean }) {
  const [t, w] = useWords()
  if (none) return <Page back="/setup/page" title={w('page.knownFor')}><div className="flex flex-1 flex-col items-center justify-center gap-5 pb-24 text-center"><Round icon="best" size={72} /><h2 className="font-display text-[1.375rem] font-bold">{w('page.servicesFirst')}</h2><Main icon="plus">{t('day.setupGoServices')}</Main></div></Page>
  return (
    <Page back="/setup/page" title={w('page.knownFor')} footer={picked.length > 0 ? <Main>{t('common.save')}</Main> : undefined}>
      <div className="flex items-baseline justify-between gap-3"><Lead>{full ? w('page.takeOneOff') : w('page.tapUpTo3')}</Lead><span role="status" className={`font-semibold whitespace-nowrap ${full || picked.length === 3 ? 'text-link' : 'text-muted'}`}>{t('barber.bestCount', { count: picked.length })}</span></div>
      <ServiceTiles list={many ? MANY : SERVICES} picked={picked} full={picked.length === 3} />
    </Page>
  )
}
/** A switch with its words: the whole row is the target. */
function SwitchRow({ label, on, dim, children }: { label: string; on?: boolean; /** Hidden by us: customers don't see it now */ dim?: boolean; children?: ReactNode }) {
  return <li className="border-b border-line last:border-b-0"><button type="button" role="switch" aria-checked={Boolean(on)} className="flex min-h-[3.75rem] w-full items-center gap-3 text-left"><span className={`min-w-0 flex-1 text-[1.0625rem] leading-snug break-words ${on ? 'font-semibold' : ''}`}>{label}</span><span className={`flex shrink-0 ${dim ? 'opacity-45' : ''}`}><SwitchMark on={on} /></span></button>{children && <div className="pb-3.5">{children}</div>}</li>
}
const People = ({ names }: { names: string[] }) => <span className="flex flex-wrap gap-x-4 gap-y-2">{PEOPLE.filter((p) => names.includes(p.name)).map((p) => <span key={p.id} className="flex items-center gap-2"><Face p={p} className="h-10 w-10 rounded-full text-lg!" /><span className="font-semibold">{p.name}</span></span>)}</span>
/** P7c. */
function GoodToKnow({ on = [], women = [], mens, state, sheet, save }: { on?: string[]; women?: string[]; mens?: boolean; state?: 'hidden' | 'replied' | 'off'; sheet?: ReactNode; save?: boolean }) {
  const [t, w] = useWords()
  return (
    <Page back="/setup/page" title={w('page.goodToKnow')} footer={save ? <Main>{t('common.save')}</Main> : undefined}>
      <p className="leading-snug text-muted">{w('page.trueOnly')}</p>
      {state === 'off' && <Note tone="warn" icon="warn">{w('page.offBecause', { name: 'Lakshmi' })}</Note>}
      <ul className="rounded-2xl border border-edge bg-surface px-4">
        <SwitchRow label={w('page.womenStaff')} on={women.length > 0} dim={state === 'hidden' || state === 'replied'}>
          {(women.length > 0 || state === 'hidden' || state === 'replied') && <div className="flex flex-col gap-3">
            {women.length > 0 && <div className="flex flex-wrap items-center justify-between gap-x-2"><People names={women} />{!state && <TextButton>{t('chat.change')}</TextButton>}</div>}
            {(state === 'hidden' || state === 'replied') && <div className="flex flex-col gap-3 rounded-2xl border border-warn/60 bg-warn/10 p-3.5"><div className="flex gap-3"><span className="text-warn"><Icon name="warn" /></span><div><p className="font-semibold text-warn">{w('page.womenHidden')}</p><p className="mt-0.5 leading-snug">{w('page.womenHiddenWhy')}</p></div></div>{state === 'hidden' ? <Quiet icon="chat">{w('page.reply')}</Quiet> : <p role="status" className="flex items-center gap-2.5 font-semibold text-good"><Icon name="check" />{w('page.replySent')}</p>}</div>}
          </div>}
        </SwitchRow>
        {(mens ? ['ac', 'parking', 'children', 'noSteps'] : ['womenOnly', 'womenRoom', 'ac', 'parking', 'children', 'noSteps']).map((k) => <SwitchRow key={k} label={w(`page.${k}`)} on={on.includes(k)} />)}
      </ul>
      {sheet}
    </Page>
  )
}
function WhoSheet({ picked = [], tick, ask, none }: { picked?: string[]; tick?: boolean; ask?: 'tick'; none?: boolean }) {
  const [t, w] = useWords()
  if (none) return <Sheet title={w('page.staffFirst')}><Main icon="plus">{t('day.setupGoBarbers')}</Main><Quiet>{t('common.cancel')}</Quiet></Sheet>
  return (
    <Sheet title={w('page.who')} small={w('page.womenStaff')}>
      <div role="group" className="grid grid-cols-3 gap-2.5">
        {PEOPLE.map((p) => { const on = picked.includes(p.name); return <button key={p.id} type="button" aria-pressed={on} className={`relative overflow-hidden rounded-2xl border-2 bg-bg text-center ${on ? 'border-brand' : 'border-edge'}`}><Face p={p} className="h-[4.75rem] w-full" /><span className={`block px-1 py-1.5 leading-tight font-semibold break-words ${on ? 'bg-brand-deep text-white' : ''}`}>{p.name}</span>{on && <span aria-hidden className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-brand-ink"><Icon name="check" size={18} /></span>}</button> })}
      </div>
      {picked.length > 0 && <><Tick on={tick} ask={ask && w('page.tickFirst')}>{w('page.saidYes')}</Tick><Main>{t('common.done')}</Main></>}
    </Sheet>
  )
}
function ReplySheet() { const [t, w] = useWords(); return <Sheet title={w('page.reply')} small={w('page.womenHiddenWhy')}><TextArea id="reply" label={w('page.yourAnswer')} defaultValue="Lakshmi was on leave that day. She is back from Monday." /><Main icon="send">{t('common.send')}</Main></Sheet> }
/** Leaving with changes: asked once, as on the cards' page. */
function LeaveSheet() { const [t, w] = useWords(); return <Sheet title={t('cards.leaveTitle')}><p className="leading-snug">{w('page.leaveBody')}</p><Main>{t('cards.stay')}</Main><Quiet>{t('cards.leave')}</Quiet></Sheet> }
/** P7e. The box, and right under it how a customer reads it. */
function FindUs({ text = '', problem, saved, offline }: { text?: string; problem?: string; saved?: boolean; offline?: boolean }) {
  const [t, w] = useWords()
  return (
    <Page back="/setup/page" title={w('page.findUs')} footer={text && !saved ? <Main>{t('common.save')}</Main> : undefined}>
      <Lead>{w('page.nearDoor')}</Lead>
      {offline && <Note tone="bad" icon="wifi">{w('page.offlineSave')}</Note>}
      <BigBox label={w('page.nearDoor')} text={text} max={60} error={problem && w(`page.${problem}`)} />
      {!text && <p className="leading-snug text-muted"><span className="block text-sm">{w('page.example')}</span><span className="text-ink">{w('page.nearExample')}</span></p>}
      {text && !problem && <section className="flex flex-col gap-2"><p className="text-sm font-semibold text-link">{w('page.withDirections')}</p><div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-4"><p className="text-muted">{SHOP.addressLine}, {SHOP.area}</p><p className="flex items-start gap-2.5 text-lg leading-snug font-semibold"><span className="text-link"><PinIcon /></span><span className="min-w-0 break-words">{text}</span></p></div></section>}
      {saved && <TextButton className="self-center">{w('page.takeOff')}</TextButton>}
    </Page>
  )
}
const Saved = ({ later }: { later?: boolean }) => { const [, w] = useWords(); return <Note tone="good" icon="check">{w(later ? 'page.savedLater' : 'page.savedNow')}</Note> }
const Off = () => { const [, w] = useWords(); return <Note tone="warn" icon="wifi">{w('page.offline')}</Note> }
const HubError = () => { const [, w] = useWords(); return <Page back="/setup" title={w('page.title')}><ErrorPage title={w('page.loadFailed')} /></Page> }
/** The Salon tab, with the new row first (setup/SetupHub.tsx). */
function Hub() {
  const [t, w] = useWords()
  const rows: [string, string][] = [[t('share.title'), t('share.setupRowSub')], [t('cards.title'), w('cards.rowSub')], [t('customers.title'), t('customers.rowSub')], [t('setup.rowDetails'), `${SHOP.name} · ${SHOP.area}`], [t('setup.rowPhotos'), t('setup.rowPhotosSub')], [t('setup.servicesTitle'), t('setup.servicesOnOffer', { count: 6 })], [t('setup.barbersTitle'), t('setup.barbersWorking', { count: 5 })]]
  return (
    <Page title={t('setup.hubTitle')}>
      <button type="button" className="ticket flex w-full items-center gap-3.5 rounded-2xl border border-edge p-3 text-left text-white"><img src={front} alt="" className="h-16 w-20 rounded-xl object-cover object-[50%_40%]" /><span className="min-w-0 flex-1"><span className="block font-display text-lg leading-snug font-bold">{w('page.title')}</span><span className="mt-0.5 block text-sm leading-snug">{w('page.rowSub')}</span></span><Icon name="chevron" /></button>
      <ul className="-mt-1 flex flex-col gap-2">{rows.map(([a, b]) => <li key={a}><button type="button" className="flex w-full items-center gap-3 rounded-2xl border border-edge bg-surface p-4 text-left"><span className="min-w-0 flex-1"><span className="block font-semibold">{a}</span><span className="block text-sm text-muted">{b}</span></span><span className="text-link"><Icon name="chevron" size={20} /></span></button></li>)}</ul>
    </Page>
  )
}
const P = '/setup/page', L = ['te', 'hi']
export const pageScenes: Scene[] = [
  { id: 'p6-00-salon-tab', at: '/setup', tab: true, el: <Hub /> },
  { id: 'p6-01-first-time', at: P, el: <PageHub fill="none" />, langs: L, tall: true },
  { id: 'p6-02-half-done', at: P, el: <PageHub fill="half" note={<Saved />} />, tall: true },
  { id: 'p6-03-everything', at: P, el: <PageHub />, langs: L, tall: true },
  { id: 'p6-04-long', at: P, el: <PageHub fill="long" />, tall: true },
  { id: 'p6-05-trouble', at: P, el: <PageHub trouble />, tall: true },
  { id: 'p6-06-before-approval', at: P, shop: { status: 'PENDING_VISIT' }, el: <PageHub fill="half" note={<Saved later />} />, tall: true },
  { id: 'p6-07-loading', at: P, el: <HubLoading /> },
  { id: 'p6-08-error', at: P, el: <HubError /> },
  { id: 'p6-09-offline', at: P, el: <PageHub note={<Off />} /> },
  { id: 'p6-10-as-a-customer', at: P, bare: true, el: <AsCustomer />, langs: L },
  { id: 'p6-11-as-a-customer-tapped', at: P, bare: true, el: <AsCustomer tapped /> },
  { id: 'p6-12-as-a-customer-little', at: P, bare: true, el: <AsCustomer little /> },
  { id: 'p7a-01-nothing-yet', at: P, el: <StandFor /> },
  { id: 'p7a-02-picked', at: P, el: <StandFor pick={2} /> },
  { id: 'p7a-03-own-words', at: P, el: <StandFor own={LONG} />, tall: true },
  { id: 'p7a-04-phone-number', at: P, el: <StandFor own="Call Anitha 98480 12345 for bridal" problem="noPhone" />, tall: true },
  { id: 'p7a-05-checking', at: P, el: <StandFor own="Good work, no hurry, since 2004." checking />, tall: true },
  { id: 'p7a-06-refused', at: P, el: <StandFor refused own="Better than Lotus next door!" />, tall: true },
  { id: 'p7a-07-saved', at: P, el: <StandFor pick={2} saved /> },
  { id: 'p7a-08-offline', at: P, el: <StandFor pick={2} offline />, tall: true },
  { id: 'p7b-01-nothing-yet', at: P, el: <KnownFor /> },
  { id: 'p7b-02-two', at: P, el: <KnownFor picked={['v2', 'v3']} /> },
  { id: 'p7b-03-fourth-tap', at: P, el: <KnownFor picked={['v2', 'v3', 'v5']} full /> },
  { id: 'p7b-04-many', at: P, el: <KnownFor picked={['v12']} many />, tall: true },
  { id: 'p7b-05-no-services', at: P, el: <KnownFor none /> },
  { id: 'p7c-01-nothing-yet', at: P, el: <GoodToKnow />, langs: L },
  { id: 'p7c-02-who', at: P, el: <GoodToKnow sheet={<WhoSheet />} /> },
  { id: 'p7c-03-ticked', at: P, el: <GoodToKnow sheet={<WhoSheet picked={['Lakshmi', 'Fatima']} tick />} />, langs: L },
  { id: 'p7c-04-too-early', at: P, el: <GoodToKnow sheet={<WhoSheet picked={['Lakshmi']} ask="tick" />} /> },
  { id: 'p7c-05-chosen', at: P, el: <GoodToKnow women={['Lakshmi', 'Fatima']} on={['ac', 'parking', 'children']} save />, langs: L, tall: true },
  { id: 'p7c-06-no-staff', at: P, el: <GoodToKnow sheet={<WhoSheet none />} /> },
  { id: 'p7c-07-hidden', at: P, el: <GoodToKnow women={['Lakshmi']} on={['ac', 'parking']} state="hidden" />, langs: L, tall: true },
  { id: 'p7c-08-reply', at: P, el: <GoodToKnow women={['Lakshmi']} on={['ac']} state="hidden" sheet={<ReplySheet />} /> },
  { id: 'p7c-09-replied', at: P, el: <GoodToKnow women={['Lakshmi']} on={['ac', 'parking']} state="replied" /> },
  { id: 'p7c-10-she-is-off', at: P, el: <GoodToKnow on={['ac', 'parking']} state="off" /> },
  { id: 'p7c-11-mens-salon', at: P, shop: { category: 'MENS_SALON' }, el: <GoodToKnow mens on={['ac']} /> },
  { id: 'p7c-12-leaving', at: P, el: <GoodToKnow women={['Lakshmi', 'Fatima']} on={['ac', 'parking', 'children']} save sheet={<LeaveSheet />} /> },
  { id: 'p7e-01-nothing-yet', at: P, el: <FindUs /> },
  { id: 'p7e-02-typed', at: P, el: <FindUs text={LANDMARK} /> },
  { id: 'p7e-03-phone-number', at: P, el: <FindUs text="Near water tank, call 98480 12345" problem="noPhone" /> },
  { id: 'p7e-04-saved', at: P, el: <FindUs text={LANDMARK} saved /> },
  { id: 'p7e-05-offline', at: P, el: <FindUs text={LANDMARK} offline /> },
]
