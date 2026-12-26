import type { ReactNode } from 'react'
import { Page, TextArea } from '../../../../src/components/ui'
import { serviceName } from '../serviceName'
import { MANY, SERVICES, WORK } from '../data'
import type { Scene } from '../main'
import { ErrorPage, Grey, Icon, Lead, Loader, Main, Note, Pair, Quiet, ServiceTiles, Sheet, TextButton, Tick, useWords, type IconName } from '../parts'

type State = 'CHECKING' | 'ON' | 'GOING' | 'PHONE' | 'FAILED'
interface Pic { id: string; service: string; url: string; state?: State }
/** A photo on her page: square, its service on it, and what is happening to it. */
function Tile({ p, first, tag }: { p: Pic; first?: boolean; tag?: ReactNode }) {
  const [, w] = useWords()
  const wait = p.state && p.state !== 'ON'
  const mark: Partial<Record<State, [IconName, string]>> = { CHECKING: ['clock', w('work.checking')] }
  const m = tag ?? (p.state && mark[p.state] ? <><Icon name={mark[p.state]![0]} size={15} />{mark[p.state]![1]}</> : first ? w('work.shownFirst') : null)
  return (
    <button type="button" className="relative block aspect-square w-full overflow-hidden rounded-xl border border-edge text-left">
      <img src={p.url} alt="" className={`h-full w-full object-cover ${wait ? 'opacity-55' : ''}`} />
      {m && <span className="absolute inset-x-1 top-1 flex min-h-6 items-center justify-center gap-1 rounded-lg bg-scrim/85 px-1 py-0.5 text-center text-[0.8125rem] leading-tight font-semibold text-ink">{m}</span>}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-scrim via-scrim/70 to-transparent px-1.5 pt-5 pb-1.5 text-[0.8125rem] leading-tight font-semibold break-words text-ink">{serviceName(p.service).replaceAll('-', '\u2011')}</span>
    </button>
  )
}
const Grid = ({ list, first = true, tag }: { list: Pic[]; first?: boolean; tag?: ReactNode }) => <ul className="grid grid-cols-3 gap-2">{list.map((p, i) => <li key={p.id}><Tile p={p} first={first && i === 0} tag={tag} /></li>)}</ul>
/** A photo that needs her: big, on top, with why and what she can do. Never who told us. */
function Trouble({ p, why, kind, sent }: { p: Pic; why: string; kind: 'refused' | 'hidden' | 'back'; sent?: boolean }) {
  const [, w] = useWords()
  const back = kind === 'back'
  return (
    <section className={`flex flex-col gap-3 rounded-2xl border p-3.5 ${back ? 'border-good/60 bg-good/10' : 'border-warn bg-surface'}`}>
      <div className="flex flex-wrap gap-3.5"><img src={p.url} alt="" className={`h-[96px] w-[96px] shrink-0 rounded-xl object-cover ${back ? '' : 'opacity-60'}`} /><div className="min-w-0 flex-[1_1_9.5rem]"><p className={`flex items-center gap-1.5 text-sm font-semibold ${back ? 'text-good' : 'text-warn'}`}><Icon name={back ? 'check' : 'warn'} size={18} />{kind === 'refused' ? w('work.notUsed') : serviceName(p.service)}</p><p className="mt-1 leading-snug break-words">{why}</p></div></div>
      {sent ? <p role="status" className="flex items-center gap-2.5 font-semibold text-good"><Icon name="check" />{w('page.replySent')}</p> : !back && <Pair><Quiet icon="chat">{w('page.reply')}</Quiet><Quiet icon="x">{w('work.remove')}</Quiet></Pair>}
    </section>
  )
}
const Shell = ({ children, footer, count, offline }: { children: ReactNode; footer?: ReactNode; count?: number; offline?: boolean }) => { const [, w] = useWords(); return <Page back="/setup/page" title={w('page.ourWork')} footer={footer}>{offline && <Note tone="warn" icon="wifi">{w('page.offline')}</Note>}{count !== undefined && <p className="-mb-1.5 font-display text-lg font-bold">{w('work.countOf', { count })}</p>}{children}</Page> }
const Add = ({ quiet }: { quiet?: boolean }) => { const [, w] = useWords(); return quiet ? <Quiet icon="camera" className="w-full">{w('work.add')}</Quiet> : <Main icon="camera">{w('work.add')}</Main> }
function Empty({ sheet }: { sheet?: ReactNode }) {
  const [, w] = useWords()
  return <Shell footer={<Add />}><Lead sub={w('work.leadSub')}>{w('work.lead')}</Lead><div aria-hidden className="grid grid-cols-3 gap-2">{[WORK[1], WORK[3], WORK[0]].map((p) => <span key={p.id} className="relative"><img src={p.url} alt="" className="aspect-[3/4] w-full rounded-2xl object-cover" /><span className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-bg bg-good text-brand-ink"><Icon name="check" size={16} /></span></span>)}</div><p className="flex gap-3 leading-snug"><span className="text-link"><Icon name="camera" /></span>{w('work.tip')}</p>{sheet}</Shell>
}
/** Take one, or pick several; the tip stands here again, where it counts. */
function AddSheet() {
  const [, w] = useWords()
  const row = (icon: IconName, a: string, b?: string) => <button type="button" className="flex min-h-[4.5rem] w-full items-center gap-4 rounded-2xl border border-edge bg-raised px-4 py-3 text-left"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-deep text-white"><Icon name={icon} size={26} /></span><span><span className="block text-lg leading-snug font-semibold">{a}</span>{b && <span className="block text-sm text-muted">{b}</span>}</span></button>
  return <Sheet title={w('work.add')} small={w('work.tip')}>{row('image', w('work.choose'), w('work.chooseSub'))}{row('camera', w('work.take'))}</Sheet>
}
/** One photo at a time, big; the tap on its service brings the next. So 4 photos are 4 taps. */
function Which({ at = 0, many, back, picked }: { at?: number; many?: boolean; back?: boolean; /** Back at a photo she already answered: her answer still stands */ picked?: string }) {
  const [t, w] = useWords()
  const list = WORK.slice(0, 4)
  return (
    <Page back="/setup/page" title={back ? w('work.changeService') : w('work.nOf', { n: at + 1, count: 4 })}>
      {!back && <ol aria-hidden className="grid grid-cols-4 gap-2">{list.map((p, i) => <li key={p.id} className={`relative h-14 overflow-hidden rounded-xl border-2 ${i === at ? 'border-brand' : 'border-transparent'}`}><img src={p.url} alt="" className={`h-full w-full object-cover ${i > at ? 'opacity-50' : ''}`} />{i < at && <span className="absolute inset-0 flex items-center justify-center bg-scrim/40"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-good text-brand-ink"><Icon name="check" size={17} /></span></span>}</li>)}</ol>}
      <img src={list[at].url} alt={w('work.nOf', { n: at + 1, count: 4 })} className="h-52 w-full rounded-2xl object-cover object-[50%_35%]" />
      <Lead>{w('work.which')}</Lead>
      <ServiceTiles list={many ? MANY : SERVICES} picked={back ? ['v1'] : picked ? [picked] : []} />
      <span className="sr-only">{t('common.back')}</span>
    </Page>
  )
}
function Ready({ tick, ask, sheet }: { tick?: boolean; ask?: boolean; sheet?: ReactNode }) {
  const [, w] = useWords()
  return <Page back="/setup/page" title={w('page.ourWork')} footer={<Main icon="send">{w('work.send', { count: 4 })}</Main>}><Lead sub={w('work.tapToChange')}>{w('work.readyToSend', { count: 4 })}</Lead><ul className="grid grid-cols-3 gap-2">{WORK.slice(0, 4).map((p) => <li key={p.id}><Tile p={p} /></li>)}</ul><Tick on={tick} ask={ask ? w('page.tickFirst') : undefined}>{w('work.tick')}</Tick>{sheet}</Page>
}
/** A photo tapped before it is sent: two things to do with it, nothing else. */
function OneReady() { const [, w] = useWords(), p = WORK[2]; return <Sheet title={serviceName(p.service)}><img src={p.url} alt="" className="h-44 w-full rounded-2xl object-cover object-[50%_35%]" /><Quiet icon="salon">{w('work.changeService')}</Quiet><Quiet icon="x">{w('work.takeOut')}</Quiet></Sheet> }
function Large({ sheet }: { sheet?: ReactNode }) {
  const [t, w] = useWords(), p = WORK[2]
  return (
    <div className="flex min-h-dvh flex-col bg-scrim">
      <header className="flex min-h-14 items-center px-2"><button type="button" aria-label={t('common.close')} className="flex h-12 w-12 items-center justify-center rounded-full"><Icon name="x" size={26} /></button><h1 className="min-w-0 flex-1 text-lg font-semibold">{serviceName(p.service)}</h1></header>
      <img src={p.url} alt={serviceName(p.service)} className="min-h-0 w-full flex-1 object-cover" />
      <div className="grid grid-cols-2 gap-2.5 p-4"><Quiet>{w('work.showFirst')}</Quiet><Quiet>{w('work.changeService')}</Quiet><button type="button" className="col-span-2 inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl border border-bad bg-bad/15 font-semibold text-bad"><Icon name="x" />{w('work.remove')}</button></div>
      {sheet}
    </div>
  )
}
function RemoveSheet() { const [, w] = useWords(); return <Sheet title={w('work.removeAsk')}><button type="button" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-bad bg-bad/15 font-semibold text-bad">{w('work.remove')}</button><Quiet>{w('work.keep')}</Quiet></Sheet> }
function ReplySheet() { const [t, w] = useWords(); return <Sheet title={w('page.reply')} small={w('work.whyWhose')}><TextArea id="reply" label={w('page.yourAnswer')} defaultValue="Fatima did this on 20 December. I can send the photo from before." /><Main icon="send">{t('common.send')}</Main></Sheet> }
/** Photos on their way: one bar, and the words that she can put the phone down. */
function Sending({ phone, failed }: { phone?: boolean; failed?: boolean }) {
  const [t, w] = useWords()
  const going: Pic[] = WORK.slice(0, 3).map((p, i) => ({ ...p, state: i === 0 && !phone ? 'CHECKING' : phone ? 'PHONE' : 'GOING' }))
  return (
    <Shell count={phone || failed ? 5 : 8} footer={<Add quiet />}>
      {phone ? <Note icon="check" tone="good">{w('work.savedPhone')}</Note> : failed ? <Note tone="bad" icon="warn" act={<TextButton className="text-bad!">{t('common.retry')}</TextButton>}>{w('work.failed')}</Note> : <section role="status" className="flex flex-col gap-2 rounded-2xl border border-brand/60 bg-brand/10 p-3.5"><p className="font-display text-lg font-bold">{w('work.sending', { n: 2, count: 3 })}</p><span aria-hidden className="block h-2 overflow-hidden rounded-full bg-line"><span className="block h-full w-1/2 rounded-full bg-brand" /></span><p className="text-sm text-muted">{w('work.canLeave')}</p></section>}
      <Grid first={false} list={[...(failed ? [] : going), ...WORK.slice(3, 8)]} />
    </Shell>
  )
}
const Lots = ({ state = 'ON', n = 8, full, note, offline, children }: { state?: State; n?: number; full?: boolean; note?: boolean; offline?: boolean; children?: ReactNode }) => { const [, w] = useWords(); const list: Pic[] = WORK.slice(0, n).map((p, i) => ({ ...p, state: i < 3 ? state : 'ON' })); return <Shell count={n} offline={offline} footer={full ? undefined : <Add />}>{children}{note && <Note icon="clock">{w('work.checkingNote')}</Note>}{full && <Note icon="image">{w('work.full')}</Note>}<Grid list={list} first={state === 'ON'} /></Shell> }
const Hid = ({ why, sent, i = 10 }: { why: 'hiddenMe' | 'hiddenYoung' | 'hiddenNotRight'; sent?: boolean; i?: number }) => { const [, w] = useWords(); return <Trouble p={WORK[i]} kind="hidden" why={w(`work.${why}`)} sent={sent} /> }
const Refused = ({ why, i = 9 }: { why: string; i?: number }) => { const [, w] = useWords(); return <Trouble p={WORK[i]} kind="refused" why={w(`work.${why}`)} /> }
const Back = () => { const [, w] = useWords(); return <Trouble p={WORK[2]} kind="back" why={w('work.backOn')} /> }
const Load = () => { const [t] = useWords(); return <Shell><Loader label={t('common.loading')} /><div className="grid grid-cols-3 gap-2">{Array.from({ length: 9 }, (_, i) => <Grey key={i} className="aspect-square" />)}</div></Shell> }
const Err = () => { const [, w] = useWords(); return <Shell><ErrorPage title={w('page.loadFailed')} /></Shell> }
const P = '/setup/page', L = ['te', 'hi']
export const workScenes: Scene[] = [
  { id: 'p7d-01-first-time', at: P, el: <Empty />, langs: L },
  { id: 'p7d-02-add', at: P, el: <Empty sheet={<AddSheet />} />, langs: L },
  { id: 'p7d-03-which-1', at: P, el: <Which />, langs: L },
  { id: 'p7d-04-which-3', at: P, el: <Which at={2} many />, tall: true },
  { id: 'p7d-05-ready', at: P, el: <Ready />, langs: L },
  { id: 'p7d-06-too-early', at: P, el: <Ready ask /> },
  { id: 'p7d-24-tap-a-photo', at: P, el: <Ready sheet={<OneReady />} />, langs: L },
  { id: 'p7d-25-one-photo-back', at: P, el: <Which at={1} picked="v5" /> },
  { id: 'p7d-07-sending', at: P, el: <Sending />, langs: L },
  { id: 'p7d-08-checking', at: P, el: <Lots state="CHECKING" note />, langs: L },
  { id: 'p7d-09-on', at: P, el: <Lots /> },
  { id: 'p7d-10-twelve', at: P, el: <Lots n={12} full />, tall: true, langs: L },
  { id: 'p7d-11-refused', at: P, el: <Lots n={5}><Refused why="whyWhose" /><Refused why="whyAi" i={11} /></Lots>, tall: true, langs: L },
  { id: 'p7d-12-refused-young', at: P, el: <Lots n={5}><Refused why="whyYoung" /><Refused why="whyCopied" i={11} /></Lots>, tall: true },
  { id: 'p7d-13-hidden', at: P, el: <Lots n={5}><Hid why="hiddenMe" /></Lots>, langs: L },
  { id: 'p7d-14-hidden-other-reasons', at: P, el: <Lots n={5}><Hid why="hiddenYoung" /><Hid why="hiddenNotRight" i={7} sent /></Lots>, tall: true },
  { id: 'p7d-15-back-again', at: P, el: <Lots n={6}><Back /></Lots> },
  { id: 'p7d-16-reply', at: P, el: <Lots n={5}><Refused why="whyWhose" /><ReplySheet /></Lots> },
  { id: 'p7d-17-one-photo', at: P, bare: true, el: <Large /> },
  { id: 'p7d-18-remove', at: P, bare: true, el: <Large sheet={<RemoveSheet />} /> },
  { id: 'p7d-19-change-service', at: P, el: <Which back /> },
  { id: 'p7d-20-offline', at: P, el: <Sending phone /> },
  { id: 'p7d-21-not-sent', at: P, el: <Sending failed /> },
  { id: 'p7d-22-loading', at: P, el: <Load /> },
  { id: 'p7d-23-error', at: P, el: <Err /> },
]
