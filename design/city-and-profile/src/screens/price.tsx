import type { ReactNode } from 'react'
import { ServiceCircle } from '../../../../src/components/ServiceRow'
import { Field, Page, Pill, Switch, TextArea } from '../../../../src/components/ui'
import { comeBackText } from '../../../../src/features/setup/Services'
import { Steps } from '../../../../src/features/shop/Register'
import { CodeInput } from '../../../../src/components/CodeInput'
import { useT } from '../../../../src/i18n'
import { duration, rupees } from '../../../../src/lib/money'
import { serviceName } from '../serviceName'
import type { ServiceItem, SalonCategory } from '../../../../src/api/types'
import { front, inside, MANY, OWNER_FACE, PHONE_TEXT, SERVICES, SHOP } from '../data'
import type { Scene } from '../main'
import { Choice, Icon, Lead, Main, Note, Pair, Quiet, Sheet, TextButton, useWords } from '../parts'
import { TodayWith } from './lost'

type G = 'pocket' | 'mid' | 'higher'
/** A group's name, a price or a number never breaks inside: "₹₹₹ Higher-priced" stays on one line. */
const whole = (s: string) => s.replaceAll(' ', '\u00a0').replaceAll('-', '\u2011').replaceAll('₹₹', '₹\u2060₹').replaceAll('₹₹', '₹\u2060₹')
/** The rupee signs, big: price only, no medal, no star. */
const Sign = ({ g }: { g: G }) => <span className="font-display text-2xl font-bold tracking-wide whitespace-nowrap">{{ pocket: '₹', mid: '₹₹', higher: '₹₹₹' }[g]}</span>
/** No group yet: exactly what to add, for this kind of salon. The names are the service list's own. */
function NoneDo({ kind }: { kind: SalonCategory }) {
  const [, w] = useWords()
  if (kind !== 'BEAUTY_PARLOUR' && kind !== 'SPA_WELLNESS') return <p className="leading-snug">{w('group.noneHaircut')}</p>
  const list = [...(kind === 'SPA_WELLNESS' ? ['Body massage, 60 minutes'] : []), "Women's haircut", 'Eyebrow threading', 'Face clean-up', 'Facial']
  return <><p className="leading-snug">{w('group.noneTwo')}</p><ul className="my-1.5 flex flex-col gap-2">{list.map((name) => <li key={name} className="flex items-center gap-2 font-semibold"><ServiceCircle service={{ name }} small />{serviceName(name)}</li>)}</ul><p className="leading-snug">{w('group.noneThen')}</p></>
}
/** P4, P9. Her price group, and the two questions she will have. */
export function GroupCard({ g = 'mid', none, bridal, sent, plain }: { g?: G; none?: SalonCategory; bridal?: boolean; sent?: boolean; plain?: boolean }) {
  const [, w] = useWords()
  const name = w(`group.${g}`).replace(/^₹+ /, '')
  return (
    <section className={plain ? 'flex flex-col gap-1' : 'flex flex-col gap-1 rounded-2xl border border-brand/60 bg-brand/10 p-4 pb-2'}>
      <p className="text-sm font-semibold text-link">{w('group.label')}</p>
      {none || bridal ? <><p className="font-display text-lg leading-snug font-bold">{w(bridal ? 'group.bridal' : 'group.none')}</p>{none && <NoneDo kind={none} />}</> : <><p className="flex flex-wrap items-baseline gap-x-2.5"><Sign g={g} /><span className="font-display text-xl font-bold">{name}</span></p><p className="text-[0.9375rem] leading-snug text-muted">{w('group.fromPrices')}</p></>}
      {sent ? <p role="status" className="flex min-h-12 items-center gap-2.5 font-semibold text-good"><Icon name="check" />{w('group.sent')}</p> : !bridal && <div className="flex flex-wrap items-center justify-between gap-x-4">{!none && <TextButton>{w('group.how')}</TextButton>}<TextButton>{w('group.wrong')}</TextButton></div>}
    </section>
  )
}
/** How? Her own services, each with its price and why; then the row of signs with the middle one ringed. */
function HowSheet() {
  const [, w] = useWords()
  const r = (n: number) => rupees(n * 100, false)
  const rows: [ServiceItem, G, string][] = [
    [SERVICES[2], 'pocket', w('group.upTo', { price: r(999), group: whole(w('group.pocket')) })],
    [SERVICES[0], 'mid', w('group.between', { from: r(200), to: r(499), group: whole(w('group.mid')) })],
    [SERVICES[1], 'mid', w('group.between', { from: r(150), to: r(249), group: whole(w('group.mid')) })],
    [SERVICES[3], 'mid', w('group.between', { from: r(50), to: r(99), group: whole(w('group.mid')) })],
  ]
  return (
    <Sheet title={w('group.howTitle')}>
      <ul className="flex flex-col divide-y divide-line">{rows.map(([s, , why]) => <li key={s.id} className="flex items-center gap-3 py-2.5"><ServiceCircle service={s} /><div className="min-w-0 flex-1"><p className="flex justify-between gap-3 font-semibold"><span>{s.id === 'v1' ? w('group.mensHaircut') : serviceName(s.name)}</span><span>{rupees(s.pricePaise, false)}</span></p><p className="text-[0.9375rem] leading-snug text-muted">{why}</p></div></li>)}</ul>
      <div className="flex flex-col gap-2.5 rounded-2xl bg-bg p-4"><p aria-hidden className="flex items-center justify-between">{rows.map(([s, g], i) => <span key={s.id} className={`flex h-11 min-w-14 items-center justify-center rounded-full px-3 font-display text-lg font-bold ${i === 1 ? 'bg-white text-brand-deep ring-2 ring-brand' : 'text-muted'}`}>{{ pocket: '₹', mid: '₹₹', higher: '₹₹₹' }[g]}</span>)}</p><p className="leading-snug">{w('group.middle')}</p></div>
      <Quiet>{useT()('common.close')}</Quiet>
    </Sheet>
  )
}
function WrongSheet({ write }: { write?: boolean }) {
  const [t, w] = useWords()
  if (write) return <Sheet title={w('group.groupWrong')}><TextArea id="why" label={w('group.tellWhy')} defaultValue="My facial is a small one, 30 minutes. Most people come for haircuts." /><Main icon="send">{t('common.send')}</Main></Sheet>
  const row = (a: string, b?: string) => <button type="button" className="flex min-h-16 items-center gap-3 rounded-2xl border border-edge bg-raised px-4 py-3 text-left"><span className="min-w-0 flex-1"><span className="block text-[1.0625rem] leading-snug font-semibold">{a}</span>{b && <span className="block text-sm text-muted">{b}</span>}</span><span className="text-link"><Icon name="chevron" /></span></button>
  return <Sheet title={w('group.whatWrong')}>{row(w('group.typedWrong'), w('group.typedWrongSub'))}{row(w('group.groupWrong'))}<TextButton>{t('common.cancel')}</TextButton></Sheet>
}
/** Step 5 (shop/Register.tsx, SalonReview): what customers see, with the group and the number they can call. */
function Review({ none, bridal, sent, sheet }: { none?: SalonCategory; bridal?: boolean; sent?: boolean; sheet?: ReactNode }) {
  const [t, w] = useWords()
  const change = <TextButton>{t('chat.change')}</TextButton>
  const row = (a: string, b: ReactNode) => <div className="flex items-center gap-3 border-t border-line py-1.5"><div className="min-w-0 flex-1"><p className="text-sm text-muted">{a}</p><div className="break-words">{b}</div></div>{change}</div>
  return (
    <Page language back="/register/hours" title={t('register.reviewTitle')}>
      <Steps at={5} />
      <Lead sub={t('sign.sendHint')}>{t('sign.checkSend')}</Lead>
      <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4 pb-1">
        <p className="text-sm font-semibold text-link">{t('sign.customersSee')}</p>
        <div className="-mt-1 flex items-start gap-3"><div className="min-w-0 flex-1"><p className="font-display text-xl leading-snug font-bold break-words">{SHOP.name}</p><p className="text-muted">{t(bridal || none === 'BEAUTY_PARLOUR' ? 'kind.beauty' : none === 'SPA_WELLNESS' ? 'kind.spa' : 'kind.unisex')}</p></div>{change}</div>
        <GroupCard none={none} bridal={bridal} sent={sent} />
        <div className="flex gap-2 overflow-hidden">{[front, ...inside].map((u) => <img key={u.length + u.slice(-40)} src={u} alt="" className="h-20 w-28 shrink-0 rounded-xl object-cover" />)}</div>
        <div>{row(w('group.number'), <span className="text-lg font-semibold whitespace-nowrap">{PHONE_TEXT}</span>)}{row(t('sign.rowAddress'), `${SHOP.addressLine}, ${SHOP.area}, ${SHOP.city} ${SHOP.pincode}`)}{row(t('sign.rowServices'), t('register.reviewServicesAdded', { count: none ? 3 : 6 }))}</div>
      </section>
      <section className="rounded-3xl border border-line bg-surface p-4 pb-1"><p className="mb-2 text-sm font-semibold text-link">{t('sign.teamSees')}</p><div className="flex items-center gap-3"><img src={OWNER_FACE} alt="" className="h-12 w-12 rounded-full object-cover" /><div className="min-w-0 flex-1"><p className="text-sm text-muted">{t('sign.rowOwner')}</p><p>{SHOP.ownerName}</p></div>{change}</div></section>
      <Main tall icon="send">{t('sign.sendNow')}</Main>
      {sheet}
    </Page>
  )
}
/** A row's price, at the right of the name: the number big, "from" small beside it (before or after, as the language has it). */
function RowPrice({ s }: { s: ServiceItem }) {
  const t = useT(), price = rupees(s.pricePaise, false)
  const [before, after] = s.priceIsFrom ? t('day.priceFrom', { price: '|' }).split('|') : ['', '']
  const small = (x: string) => x && <span className="text-sm font-medium">{x}</span>
  return <span className="shrink-0 text-right whitespace-nowrap">{small(before)}<span className="font-display text-[1.0625rem] font-bold">{price}</span>{small(after)}</span>
}
/** P9. Services and prices (setup/Services.tsx), the group on top. */
function Prices({ g = 'mid', none, note, sheet, list = SERVICES, ask }: { g?: G; none?: SalonCategory; note?: ReactNode; sheet?: ReactNode; list?: ServiceItem[]; ask?: ReactNode }) {
  const [t, w] = useWords()
  return (
    <Page back="/setup" title={t('setup.servicesTitle')}>
      {note}{ask}
      {none ? <GroupCard none={none} /> : <div className="flex min-h-14 items-center gap-3 rounded-2xl border border-brand/60 bg-brand/10 pr-2 pl-4"><p className="min-w-0 flex-1 leading-snug font-semibold">{w('group.line', { group: whole(w(`group.${g}`)) })}</p><TextButton>{w('group.how')}</TextButton></div>}
      <ul className="flex flex-col gap-2">{list.map((s) => <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-edge bg-surface p-3"><button type="button" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"><ServiceCircle service={s} /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-baseline justify-between gap-x-2"><span className="min-w-min flex-[1_1_0%] leading-tight font-semibold break-words">{serviceName(s.name)}</span><RowPrice s={s} /></span><span className="mt-0.5 block text-sm leading-snug text-muted">{duration(s.durationMinutes)} · {comeBackText(21)}</span></span></button><Switch label={t('setup.serviceOnOffer', { name: s.name })} checked onChange={() => undefined} /></li>)}</ul>
      {ask ? <Quiet className="w-full">{t('setup.addService')}</Quiet> : <Main>{t('setup.addService')}</Main>}
      <p className="text-sm text-muted">{t('setup.offServicesNote')}</p>
      {sheet}
    </Page>
  )
}
/** "Is this price right?" (setup/PriceRight.tsx), now also for a big jump and an odd first price. */
function PriceAsk({ jump }: { jump?: boolean }) {
  const [t, w] = useWords()
  const price = '₹1,500'
  return <Sheet title={t(jump ? 'setup.editService' : 'setup.newService')}><div className="flex items-center gap-3 rounded-2xl bg-bg p-4"><ServiceCircle service={SERVICES[0]} /><p className="flex-1 text-lg font-semibold">{serviceName('Haircut')}</p>{jump && <span className="text-muted line-through">₹250</span>}<span className="font-display text-2xl font-bold">{price}</span></div><p role="alert" className="font-display text-xl leading-snug font-bold">{w('group.firstPrice', { name: serviceName('Haircut'), price })}</p><Main>{w('group.yesPrice', { price })}</Main><Quiet>{w('group.changeIt')}</Quiet></Sheet>
}
/** Our team's question, never our own change. */
function TeamAsks() { const [, w] = useWords(); return <section role="alert" className="flex flex-col gap-3 rounded-2xl border border-l-4 border-accent/45 border-l-accent bg-surface p-4"><p className="font-display text-lg leading-snug font-bold">{w('group.teamAsks', { name: serviceName('Haircut'), price: '₹2,000', better: '₹200' })}</p><Main>{w('group.yesChange')}</Main><Quiet>{w('group.noRight')}</Quiet></section> }
function BridalTrial() { const [t, w] = useWords(); return <Sheet title={w('group.bridalTrial')}><p className="leading-snug">{w('group.trialTip')}</p><Main icon="plus">{w('group.addBreak')}</Main><Quiet>{t('common.close')}</Quiet></Sheet> }
/** Once, on Today, for owners who had picked a level. */
function LevelsGone({ sent }: { sent?: boolean }) {
  const [t, w] = useWords()
  return <section className="ticket flex flex-col gap-2 rounded-3xl border border-edge/60 p-4"><div className="flex items-start gap-2"><h2 className="min-w-0 flex-1 font-display text-[1.375rem] leading-snug font-bold text-white">{w('group.levelsGone')}</h2><button type="button" aria-label={t('common.close')} className="-mt-2 -mr-2 flex h-12 w-12 items-center justify-center rounded-full text-white"><Icon name="x" /></button></div><p className="text-lg leading-snug text-white">{w('group.levelsGoneBody', { group: whole(w('group.mid')) })}</p><p className="leading-snug text-white">{w('group.levelsFix')}</p>{sent ? <p role="status" className="flex min-h-12 items-center gap-2.5 font-semibold text-good"><Icon name="check" />{w('page.replySent')}</p> : <Pair><Quiet>{w('group.how')}</Quiet><Quiet>{w('group.wrong')}</Quiet></Pair>}</section>
}
type Num = { pick?: 'same' | 'other'; state?: 'typing' | 'code' | 'wrong' | 'many' | 'offline' | 'confirmed' | 'land' | 'need' }
/** P3. The number customers can call: two choices, nothing chosen for her. */
function NumberPart({ pick, state }: Num) {
  const [t, w] = useWords()
  const other = pick === 'other', land = state === 'land'
  return (
    <section className={`flex flex-col gap-3 rounded-2xl border p-4 ${state === 'need' ? 'border-warn' : 'border-line'} bg-surface`}>
      <Lead sub={w('number.explain')}>{w('number.question')}</Lead>
      <div role="radiogroup" aria-label={w('number.question')} className="flex flex-col gap-2.5"><Choice on={pick === 'same'} sub={w('number.same')}><span className="text-lg whitespace-nowrap">{PHONE_TEXT}</span></Choice><Choice on={other}>{w('number.another')}</Choice></div>
      {state === 'need' && <p role="alert" className="flex items-center gap-2 font-semibold text-warn"><Icon name="warn" size={20} />{w('number.need')}</p>}
      {other && state !== 'confirmed' && <Field id="pub" label={w('number.anotherLabel')} inputMode="tel" defaultValue={land ? '040 2345 6789' : '98480 54321'} />}
      {other && state === 'typing' && <Main>{w('number.sendCode')}</Main>}
      {state === 'offline' && <><Note tone="bad" icon="wifi">{w('number.offline')}</Note><Quiet>{w('number.sendCode')}</Quiet></>}
      {state === 'many' && <Note tone="warn" icon="clock">{w('number.tooMany', { time: '11:40 AM' })}</Note>}
      {(state === 'code' || state === 'wrong') && <><p className="-mb-1 leading-snug">{w('number.codeSent', { phone: whole('+91 98480 54321') })}</p><CodeInput id="c" label={t('auth.codeLabel')} value={state === 'wrong' ? '' : '4827'} onChange={() => undefined} autoFocus={false} error={state === 'wrong' ? w('number.wrongCode') : undefined} /><TextButton className="self-start">{t('auth.codeSendNew')}</TextButton></>}
      {state === 'confirmed' && <div className="flex items-center gap-3 rounded-2xl border border-good/60 bg-good/10 px-4 py-3"><p className="min-w-0 flex-1 text-lg font-semibold whitespace-nowrap">+91 98480 54321</p><Pill tone="good">{w('number.confirmed')}</Pill></div>}
      {land && <Note icon="phone">{w('number.landline')}</Note>}
    </section>
  )
}
const Details = (n: Num) => { const [t, w] = useWords(); const ready = n.pick === 'same' || n.state === 'confirmed' || n.state === 'land' || !n.pick; return <Page language back="/start" title={w('sign.yourSalon')}><Steps at={1} /><section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4"><Field id="n" label={t('register.salonName')} defaultValue={SHOP.name} /><Field id="o" label={t('register.ownerName')} defaultValue={SHOP.ownerName} /></section><NumberPart {...n} />{ready && <Main>{t('register.saveAndContinue')}</Main>}</Page> }
/** The same choice on its own page: from Setup, and from the card on Today. */
function NumberPage({ note, save, ...n }: Num & { note?: ReactNode; save?: boolean }) { const [t, w] = useWords(); return <Page back="/setup" title={w('number.title')} footer={save ? <Main>{t('common.save')}</Main> : undefined}>{note}<NumberPart {...n} /></Page> }
function NumberCard() { const [, w] = useWords(); return <section className="flex flex-col gap-3 rounded-3xl border border-l-4 border-accent/45 border-l-accent bg-surface p-4"><Lead sub={w('number.explain')}>{w('number.question')}</Lead><Main icon="phone">{w('number.choose')}</Main></section> }
const Old = () => { const [, w] = useWords(); return <Note icon="phone">{w('number.oldShows', { phone: whole(PHONE_TEXT) })}</Note> }
const Changed = () => { const [, w] = useWords(); return <Note tone="good" icon="check">{w('number.changed', { phone: whole('+91 98480 54321') })}</Note> }
const Moves = ({ k, g = 'higher' }: { k: 'willMove' | 'movedNow' | 'stays'; g?: G }) => { const [, w] = useWords(); return <Note icon={k === 'stays' ? 'check' : 'clock'} tone={k === 'stays' ? 'good' : 'info'}>{w(`group.${k}`, { group: whole(w(`group.${g}`)), date: useDate() })}</Note> }
function useDate() { const t = useT(); void t; return new Date('2027-01-25T12:00:00+05:30').toLocaleDateString(`${document.documentElement.lang}-IN-u-nu-latn`, { day: 'numeric', month: 'long' }) }
const R = '/register/review', S = '/setup/services', T = { at: '/salon/day', tab: true }, L = ['te', 'hi'], D = { shop: { status: 'DRAFT' } } as Partial<Scene>
const dear = SERVICES.map((s, i) => (i < 4 ? { ...s, pricePaise: [60000, 30000, 260000, 12000][i] } : s))
export const priceScenes: Scene[] = [
  { id: 'p4-01-review', at: R, ...D, el: <Review />, langs: L, tall: true },
  { id: 'p4-02-how', at: R, ...D, el: <Review sheet={<HowSheet />} />, langs: L },
  { id: 'p4-03-whats-wrong', at: R, ...D, el: <Review sheet={<WrongSheet />} />, langs: L },
  { id: 'p4-04-tell-us', at: R, ...D, el: <Review sheet={<WrongSheet write />} /> },
  { id: 'p4-05-sent', at: R, ...D, el: <Review sent /> },
  { id: 'p4-06-no-group', at: R, ...D, el: <Review none="UNISEX_SALON" />, langs: L },
  { id: 'p4-08-no-group-parlour', at: R, ...D, el: <Review none="BEAUTY_PARLOUR" />, langs: L },
  { id: 'p4-09-no-group-spa', at: R, ...D, el: <Review none="SPA_WELLNESS" /> },
  { id: 'p4-07-bridal', at: R, ...D, el: <Review bridal /> },
  { id: 'p9-01-prices', at: S, el: <Prices />, langs: L },
  { id: 'p9-02-how', at: S, el: <Prices sheet={<HowSheet />} /> },
  { id: 'p9-03-will-move', at: S, el: <Prices list={dear} note={<Moves k="willMove" />} /> },
  { id: 'p9-04-moved-at-once', at: S, el: <Prices list={dear} g="higher" note={<Moves k="movedNow" />} /> },
  { id: 'p9-05-stays', at: S, el: <Prices note={<Moves k="stays" g="mid" />} /> },
  { id: 'p9-06-odd-first-price', at: S, el: <Prices sheet={<PriceAsk />} /> },
  { id: 'p9-07-big-jump', at: S, el: <Prices sheet={<PriceAsk jump />} /> },
  { id: 'p9-08-our-team-asks', at: S, el: <Prices list={[{ ...SERVICES[0], pricePaise: 200000 }, ...SERVICES.slice(1)]} ask={<TeamAsks />} /> },
  { id: 'p9-09-no-group', at: S, el: <Prices none="UNISEX_SALON" list={SERVICES.slice(4)} /> },
  { id: 'p9-13-no-group-parlour', at: S, el: <Prices none="BEAUTY_PARLOUR" list={MANY.slice(7, 11)} />, langs: L },
  { id: 'p9-14-our-team-asks-on-today', ...T, el: <TodayWith quiet><TeamAsks /></TodayWith>, langs: L },
  { id: 'p9-10-bridal-trial', at: S, el: <Prices sheet={<BridalTrial />} /> },
  { id: 'p9-11-levels-are-gone', ...T, el: <TodayWith><LevelsGone /></TodayWith>, langs: L },
  { id: 'p9-12-levels-told-us', ...T, el: <TodayWith><LevelsGone sent /></TodayWith> },
  { id: 'p3-01-nothing-chosen', at: '/register', shop: null, el: <Details />, tall: true, langs: L },
  { id: 'p3-02-same', at: '/register', shop: null, el: <Details pick="same" />, tall: true },
  { id: 'p3-03-another', at: '/register', shop: null, el: <Details pick="other" state="typing" />, tall: true },
  { id: 'p3-04-code', at: '/register', shop: null, el: <Details pick="other" state="code" />, tall: true },
  { id: 'p3-05-wrong-code', at: '/register', shop: null, el: <Details pick="other" state="wrong" />, tall: true },
  { id: 'p3-06-confirmed', at: '/register', shop: null, el: <Details pick="other" state="confirmed" />, tall: true },
  { id: 'p3-07-landline', at: '/register', shop: null, el: <Details pick="other" state="land" />, tall: true },
  { id: 'p3-08-too-many-codes', at: '/register', shop: null, el: <Details pick="other" state="many" />, tall: true },
  { id: 'p3-09-offline', at: '/register', shop: null, el: <Details pick="other" state="offline" />, tall: true },
  { id: 'p3-10-tapped-too-early', at: '/register', shop: null, el: <Details state="need" />, tall: true },
  { id: 'p3-11-card-on-today', ...T, el: <TodayWith quiet><NumberCard /></TodayWith> },
  { id: 'p3-12-changing-later', at: '/setup/number', el: <NumberPage pick="other" state="code" note={<Old />} /> },
  { id: 'p3-13-changed', at: '/setup/number', el: <NumberPage pick="other" state="confirmed" note={<Changed />} /> },
]
