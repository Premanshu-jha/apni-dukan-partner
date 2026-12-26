import type { ReactNode } from 'react'
import { LineIcon } from '../../../../src/components/LineIcon'
import { Page, Button, Banner } from '../../../../src/components/ui'
import { AppointmentCard } from '../../../../src/features/day/Today'
import { DaySummary } from '../../../../src/features/day/DayGlance'
import { serviceName } from '../serviceName'
import { clock12 } from '../../../../src/lib/ist'
import { COLUMNS, DAY, PEOPLE, SHOP } from '../data'
import type { Scene } from '../main'
import { Face, Icon, Main, Quiet, Sheet, TextButton, Tick, useWords, type IconName } from '../parts'

const names = (s: string) => s.split(', ').map(serviceName).join(', ')
export type Lost = 'waiting' | 'sending' | 'coming' | 'willCall' | 'other' | 'otherCalls' | 'tooLate' | 'nobody' | 'nobodyCounts' | 'notSent' | 'barber' | 'notSentBarber'
/** P8. A customer stands outside. The name and the clock are the biggest things on the phone; one tap answers. */
export function LostCard({ state = 'waiting', name = 'Kiran', at = '17:00', until = '17:10', service = 'Haircut, Beard trim', who = 'Ravi', second }: { state?: Lost; name?: string; at?: string; until?: string; service?: string; who?: string; /** Not the oldest: its button waits its turn for the orange */ second?: boolean }) {
  const [, w] = useWords()
  const facts = <p className="text-white">{clock12(at)} · {names(service)} · {who}</p>
  if (state === 'nobody' || state === 'nobodyCounts') return (
    <section className="flex flex-col gap-3 rounded-3xl border border-warn/70 bg-surface p-4">
      <div role="status" className="flex items-start gap-3.5"><span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-warn text-brand-ink"><Icon name="clock" size={26} /></span><div className="min-w-0"><p className="font-display text-lg leading-snug font-bold break-words">{w('lost.nobody', { name, time: clock12('16:58') })}</p>{state === 'nobody' && <p className="mt-1 leading-snug text-muted">{w('lost.notCounted', { name })}</p>}</div></div>
      <Quiet icon="phone" className="w-full">{w('lost.call', { name })}</Quiet>
    </section>
  )
  const done: Partial<Record<Lost, [IconName, string, string | null]>> = { coming: ['check', w('lost.knows', { name }), w('lost.youGoing')], willCall: ['check', w('lost.knows', { name }), w('lost.youCall')], other: ['you', w('lost.otherGoing', { who: 'Suresh' }), w('lost.knows', { name })], otherCalls: ['phone', w('lost.otherCalling', { who: 'Suresh', name }), w('lost.knows', { name })], tooLate: ['you', w('lost.firstAnswer', { who: 'Suresh' }), w('lost.otherGoing', { who: 'Suresh' })] }
  const d = done[state]
  if (d) return (
    <section className="flex flex-col gap-3 rounded-3xl border border-good/60 bg-good/10 p-4">
      <div role="status" className="flex items-center gap-3.5"><span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-good text-brand-ink"><Icon name={d[0]} size={26} /></span><div className="min-w-0"><p className="font-display text-xl leading-snug font-bold break-words">{d[1]}</p>{d[2] && <p className="mt-0.5">{d[2]}</p>}</div></div>
      {state === 'willCall' && <Quiet icon="phone" className="w-full">{w('lost.call', { name })}</Quiet>}
      <TextButton className="-my-2 self-start">{w('lost.seeBooking')}</TextButton>
    </section>
  )
  const barber = state === 'barber' || state === 'notSentBarber', failed = state === 'notSent' || state === 'notSentBarber'
  return (
    <section aria-label={w('lost.title', { name })} className="ticket flex flex-col gap-3 rounded-3xl border border-edge p-4">
      <div role="alert"><h2 className="font-display text-[1.625rem] leading-[1.2] font-bold break-words text-white">{w('lost.title', { name })}</h2><p className="mt-2 text-lg leading-snug font-semibold text-white">{w('lost.kept', { time: clock12(until) })}</p></div>
      {facts}
      {failed && <p role="alert" className="flex items-center gap-2.5 rounded-xl border border-bad bg-bg px-3 py-2.5 font-semibold text-bad"><Icon name="wifi" />{barber ? w('lost.notSentBarber') : w('lost.notSent', { name })}</p>}
      {second ? <Quiet tall icon="arrow" className="w-full">{w('lost.comingOut')}</Quiet> : <Main tall icon="arrow" busy={state === 'sending'}>{w('lost.comingOut')}</Main>}
      {!barber && <Quiet tall icon="phone" className="w-full">{failed ? w('lost.call', { name }) : w('lost.willCall', { name })}</Quiet>}
      <TextButton className="-my-2 self-center">{w('lost.seeBooking')}</TextButton>
    </section>
  )
}
/** Today's own controls: the day, a walk-in, a break. */
export function DayControls({ quiet }: { quiet?: boolean }) {
  const [t] = useWords()
  return (
    <>
      <div className="flex items-center gap-2"><Button variant="secondary" aria-label={t('day.previousDay')}><span className="rotate-180"><Icon name="chevron" size={20} /></span></Button><Button variant="secondary" className="flex-1">{t('day.todayButton')}</Button><Button variant="secondary" aria-label={t('day.nextDay')}><Icon name="chevron" size={20} /></Button></div>
      <div className="flex flex-wrap gap-2"><Button variant={quiet ? 'secondary' : 'primary'} className="min-w-[11rem] flex-[2] flex-col gap-0! py-1 text-center leading-tight"><span className="font-semibold whitespace-nowrap">{t('day.addWalkIn')}</span><span className="text-xs font-normal">{t('day.addWalkInSub')}</span></Button><Button variant="secondary" className="min-w-[7rem] flex-1 px-3!">{t('day.addBreak')}</Button></div>
    </>
  )
}
/** Today (day/Today.tsx) with a card on top. While it waits, "+ Walk-in" is outlined: one orange on the screen. */
export function TodayWith({ children, quiet, top }: { children?: ReactNode; quiet?: boolean; top?: ReactNode }) {
  const [t] = useWords()
  return (
    <Page ownHelp>
      <div className="min-w-0"><p className="truncate text-sm text-muted">{SHOP.name}</p><h1 className="text-xl font-bold">{t('day.todayButton')}</h1></div>
      {top}{children}
      <DaySummary columns={COLUMNS} own={false} onTomorrow={() => undefined} />
      <DayControls quiet={quiet} />
      <ul className="flex flex-col gap-2">{DAY.map((a) => <li key={a.id}><AppointmentCard a={a} barber={COLUMNS.find((c) => c.staffId === a.staffId)!.name} onOpen={() => undefined} /></li>)}</ul>
    </Page>
  )
}
/** The alert as the phone shows it with the screen off: Android's own lock screen, not ours. */
function Lock({ two }: { two?: boolean }) {
  const [, w] = useWords()
  const one = (name: string, until: string, ago: string) => (
    <div key={name} className="rounded-[1.75rem] bg-[#232b3a]/95 p-4 text-left"><p className="flex items-center gap-2 text-[0.8125rem] text-[#c3cbdb]"><img src="/icon.svg" alt="" className="h-5 w-5 rounded-full" />Clozest Partner · {ago}</p><p className="mt-2 text-[1.0625rem] leading-snug font-bold text-white">{w('lost.push', { name })}</p><p className="mt-0.5 leading-snug text-[#e4e9f3]">{w('lost.pushSub', { time: clock12(until) })}</p></div>
  )
  return (
    <button type="button" aria-label={w('lost.push', { name: 'Kiran' })} className="flex min-h-dvh w-full flex-col bg-[radial-gradient(130%_70%_at_80%_8%,#5c4a86,transparent_60%),radial-gradient(120%_80%_at_0_100%,#0f5a6b,transparent_55%),linear-gradient(#141a34,#0a0f20)] px-3.5 pt-3 pb-6 text-white">
      <span className="flex w-full items-center justify-between px-2 text-xs font-semibold"><span>4G</span><span className="flex items-center gap-1.5"><svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden><path d="M12 19.500 2.500 8.500a14.500 14.500 0 0 1 19 0z" /></svg><svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden><path d="M21 3v18H3z" /></svg><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden><rect x="7" y="4" width="10" height="17" rx="2" /><rect x="10" y="2" width="4" height="3" /></svg>62%</span></span>
      <span className="mt-12 block w-full text-center"><span className="block text-[5rem] leading-none font-light tracking-tight">{two ? '5:02' : '4:58'}</span><span className="mt-2 block text-lg">Sat, 26 December</span></span>
      <span className="mt-9 flex w-full flex-col gap-2.5">{two && one('Arjun', '17:15', 'now')}{one('Kiran', '17:10', two ? '4 min' : 'now')}</span>
      <span className="mt-auto flex w-full items-center justify-between px-3"><span className="flex h-13 w-13 items-center justify-center rounded-full bg-white/12 p-3.5"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden><path d="M7 3h10v4l-2.500 4v10h-5V11L7 7zM7 7h10M12 13v2.500" /></svg></span><span className="flex h-13 w-13 items-center justify-center rounded-full bg-white/12 p-3.5"><LineIcon name="camera" size={24} /></span></span>
    </button>
  )
}
function InboxRow() {
  const [t, w] = useWords()
  const row = (name: string, read: boolean, when: string) => <li><button type="button" className={`flex w-full gap-3 rounded-2xl border p-4 text-left ${read ? 'border-edge bg-surface' : 'border-accent/45 border-l-4 border-l-accent bg-surface'}`}><span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-deep text-white"><Icon name="pin" size={20} /></span><span className="flex min-w-0 flex-1 flex-col gap-1"><span className={read ? 'font-medium' : 'font-semibold'}>{w('lost.push', { name })}</span><span className="text-sm text-muted">{read ? w('lost.otherGoing', { who: 'Suresh' }) : w('lost.pushSub', { time: clock12('17:10') })}</span><span className="text-xs text-muted">{when}</span></span></button></li>
  return <Page back="/salon/day" title={t('notifications.title')}><ul className="flex flex-col gap-2">{row('Kiran', false, clock12('16:58'))}{row('Mahesh', true, '24 Dec, 6:05 PM')}</ul></Page>
}
const CUSTOMER = 'Meena'
/** The booking's sheet (day/AppointmentSheet.tsx), its head as today. */
const Head = ({ no = 'P4T8RW', at = '5:15 PM – 5:30 PM', what = 'Eyebrow threading', with: by = 'Lakshmi' }: { no?: string; at?: string; what?: string; with?: string }) => <p className="-mt-2 text-sm text-muted">{at} · {serviceName(what)} · {by} · {no}</p>
/** Give to someone else, when the customer chose a woman: women who said yes first; a man only after asking. */
function Give({ none }: { none?: boolean }) {
  const [t, w] = useWords()
  const row = (names: string[]) => <div className="flex flex-col gap-2">{PEOPLE.filter((p) => names.includes(p.name)).map((p) => <button key={p.id} type="button" className="flex min-h-16 items-center gap-3.5 rounded-2xl border border-edge bg-raised py-2 pr-3 pl-2 text-left"><Face p={p} className="h-12 w-12 rounded-xl text-xl!" /><span className="min-w-0 flex-1 text-lg font-semibold">{p.name}</span><span className="text-link"><Icon name="chevron" /></span></button>)}</div>
  return <Sheet title={t('day.giveToAnother')}><Head /><p className="rounded-2xl border border-l-4 border-accent/45 border-l-accent bg-bg p-3.5 font-semibold">{w('lost.choseWoman', { customer: CUSTOMER })}</p><h3 className="mt-1 text-sm font-semibold text-link">{w('lost.womenFirst')}</h3>{none ? <p className="-mt-1 text-muted">{w('lost.noWoman')}</p> : row(['Fatima'])}<h3 className="mt-1 text-sm font-semibold text-link">{w('lost.askFirst', { customer: CUSTOMER })}</h3>{row(['Ravi', 'Suresh'])}<TextButton className="self-center">{t('common.back')}</TextButton></Sheet>
}
function Ask({ ticked, ask }: { ticked?: boolean; ask?: boolean }) {
  const [t, w] = useWords()
  return (
    <Sheet title={w('lost.askFirst', { customer: CUSTOMER })}>
      <Head />
      <p className="leading-snug">{w('lost.askBefore', { customer: CUSTOMER })}</p>
      {ticked ? <Quiet icon="phone">{w('lost.call', { name: CUSTOMER })}</Quiet> : <Main icon="phone">{w('lost.call', { name: CUSTOMER })}</Main>}
      <Tick on={ticked} ask={ask ? w('page.tickFirst') : undefined}>{w('lost.askedYes')}</Tick>
      {ticked && <div className="flex flex-col gap-1.5"><p className="text-sm font-semibold text-link">{w('lost.sheGets', { customer: CUSTOMER })}</p><p className="rounded-2xl rounded-bl-md bg-raised px-4 py-3 text-[0.9375rem] leading-snug">{w('lost.told', { salon: SHOP.name, name: 'Ravi' })}</p></div>}
      {ticked ? <Main>{t('day.giveTo', { name: 'Ravi' })}</Main> : <><p className="text-[0.9375rem] leading-snug text-muted">{w('lost.ifNo', { customer: CUSTOMER })}</p><Quiet>{t('common.back')}</Quiet></>}
    </Sheet>
  )
}
function NoShow() { const [t, w] = useWords(); return <Sheet title={t('day.markNoShow')}><Head no="K7M2QX" at="5:00 PM – 5:50 PM" what="Haircut" with="Kiran · Ravi" /><p className="text-lg leading-snug">{w('lost.noShowFree')}</p><button type="button" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-bad bg-bad/15 font-semibold text-bad">{t('day.markNoShow')}</button><Quiet>{t('common.back')}</Quiet></Sheet> }
const Given = () => { const [, w] = useWords(); return <TodayWith top={<Banner tone="good">{w('lost.givenTold', { name: 'Ravi', customer: CUSTOMER })}</Banner>} /> }
const Two = () => <TodayWith quiet><LostCard /><LostCard second name="Arjun" at="17:05" until="17:15" service="Beard trim" who="Suresh" /></TodayWith>
const card = (state: Lost, over: Partial<Scene> = {}): Omit<Scene, 'id'> => ({ at: '/salon/day', tab: true, el: <TodayWith quiet={['waiting', 'sending', 'notSent', 'barber', 'notSentBarber'].includes(state)}><LostCard state={state} /></TodayWith>, ...over })
const L = ['te', 'hi'], B = { at: '/salon/day', tab: true }
export const lostScenes: Scene[] = [
  { id: 'p8-01-lock-screen', at: '/', bare: true, el: <Lock />, langs: L },
  { id: 'p8-02-lock-screen-two', at: '/', bare: true, el: <Lock two /> },
  { id: 'p8-03-waiting', ...card('waiting'), langs: L },
  { id: 'p8-04-sending', ...card('sending') },
  { id: 'p8-05-coming-out', ...card('coming'), langs: L },
  { id: 'p8-06-will-call', ...card('willCall') },
  { id: 'p8-07-someone-else', ...card('other'), langs: L },
  { id: 'p8-08-someone-else-calls', ...card('otherCalls') },
  { id: 'p8-09-too-late', ...card('tooLate') },
  { id: 'p8-10-nobody', ...card('nobody'), langs: L },
  { id: 'p8-11-nobody-counts', ...card('nobodyCounts') },
  { id: 'p8-12-not-sent', ...card('notSent') },
  { id: 'p8-13-barber', ...card('barber', { shop: { myRole: 'BARBER' } }) },
  { id: 'p8-14-barber-not-sent', ...card('notSentBarber', { shop: { myRole: 'BARBER' } }) },
  { id: 'p8-15-two-at-once', ...B, el: <Two />, tall: true },
  { id: 'p8-16-inbox', at: '/notifications', el: <InboxRow /> },
  { id: 'p8-17-no-show', ...B, el: <TodayWith><LostCard state="nobody" /><NoShow /></TodayWith> },
  { id: 'p8-18-give', ...B, el: <TodayWith><Give /></TodayWith>, langs: L },
  { id: 'p8-19-give-no-woman', ...B, el: <TodayWith><Give none /></TodayWith> },
  { id: 'p8-20-ask-first', ...B, el: <TodayWith><Ask /></TodayWith>, langs: L },
  { id: 'p8-21-ask-first-too-early', ...B, el: <TodayWith><Ask ask /></TodayWith> },
  { id: 'p8-22-asked', ...B, el: <TodayWith><Ask ticked /></TodayWith>, langs: L },
  { id: 'p8-23-given', ...B, el: <Given /> },
]
