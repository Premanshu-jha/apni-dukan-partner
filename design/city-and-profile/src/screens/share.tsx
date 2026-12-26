import qrcode from 'qrcode'
import { useEffect, useState, type ReactNode } from 'react'
import { Logo } from '../../../../src/components/Logo'
import { Banner, Page } from '../../../../src/components/ui'
import { useLanguage } from '../../../../src/i18n'
import { salonLink } from '../../../../src/features/share/link'
import { SHOP } from '../data'
import type { Scene } from '../main'
import { Icon, Lead, Main, Note, Pair, Quiet, Round, TextButton, useWords } from '../parts'
import { drawPoster } from '../poster'
import { TodayWith } from './lost'

const LINK = salonLink(SHOP), SHORT = LINK.replace('https://', '')
/** The code as crisp squares (error correction Q, 4 modules of white), as on the poster. */
function Code({ className = '' }: { className?: string }) {
  const m = qrcode.create(LINK, { errorCorrectionLevel: 'Q' }).modules, n = m.size
  let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m.get(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`
  return <svg viewBox={`0 0 ${n + 8} ${n + 8}`} role="img" aria-label={SHORT} shapeRendering="crispEdges" className={`bg-white ${className}`}><path d={d} fill="#000" /></svg>
}
const WhatsApp = () => <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.600 15.100L2 22l5-1.300A10 10 0 1 0 12 2Zm0 18.200a8.200 8.200 0 0 1-4.200-1.200l-.3-.2-3 .8.8-2.900-.2-.3A8.200 8.200 0 1 1 12 20.200Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.2-.4.7-1.400.1-.2 0-.3 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.200s.9 2.500 1 2.700c.2.2 1.800 2.800 4.400 3.900 1.600.7 2.300.8 3.100.6.5-.1 1.500-.6 1.700-1.200.2-.6.2-1.100.1-1.200l-.6-.3Z" /></svg>
/** P11, first tap: the code as big as the phone. Dark around it, white only where the camera needs it. */
function QrFull() {
  const [t, w] = useWords()
  return (
    <div className="flex min-h-dvh flex-col bg-scrim px-4 pb-6">
      <div className="flex items-center justify-between pt-2"><Logo name="Clozest" className="h-8" /><button type="button" aria-label={t('common.close')} className="-mr-2 flex h-14 w-14 items-center justify-center rounded-full text-ink"><Icon name="x" size={30} /></button></div>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <div><h1 className="font-display text-[1.75rem] leading-tight font-bold break-words">{SHOP.name}</h1><p className="mt-1 flex items-center justify-center gap-1.5 text-lg"><Icon name="pin" size={20} />{SHOP.area}</p></div>
        <Code className="w-full max-w-md rounded-3xl" />
        <p className="font-display text-xl leading-snug font-bold">{w('share.seePrices')}</p>
        <p className="rounded-full border-2 border-white px-5 py-1.5 text-lg font-bold">{w('share.notPayment')}</p>
      </div>
    </div>
  )
}
function Poster({ big, name = SHOP.name }: { big?: boolean; name?: string }) {
  const [t, w] = useWords(), lang = useLanguage()
  const [src, setSrc] = useState('')
  useEffect(() => {
    const c = document.createElement('canvas')
    void drawPoster(c, LINK, { salon: name, area: SHOP.area, scan: t('share.posterScanLook'), book: w('share.posterBook'), pay: w('share.notPayment'), link: SHORT }).then(() => setSrc(c.toDataURL('image/png')))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, name])
  return src ? <img src={src} alt={t('share.posterAltLook', { salon: name })} className={big ? 'w-full' : 'w-32 rounded-lg'} data-poster /> : <span className="h-44 w-32 rounded-lg bg-white" />
}
/** P11. One thing first: the code in front of a customer. */
function Share({ note, hidden }: { note?: ReactNode; hidden?: boolean }) {
  const [t, w] = useWords()
  return (
    <Page back="/more" title={t('share.title')}>
      {note}
      <section className="ticket flex flex-col gap-4 rounded-3xl border border-edge/60 p-4">
        <div className="flex items-center gap-4"><Code className="w-28 shrink-0 rounded-2xl" /><div className="min-w-0"><p className="font-display text-xl leading-tight font-bold break-words text-white">{SHOP.name}</p><p className="mt-1 flex items-center gap-1 text-white"><Icon name="pin" size={18} />{SHOP.area}</p></div></div>
        <Main tall icon="qr">{w('share.showQr')}</Main>
        <p className="-mt-1.5 text-center text-sm text-ink">{w('share.showQrSub')}</p>
      </section>
      <button type="button" className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-xl border border-edge bg-raised px-4 text-lg font-semibold"><WhatsApp />{w('share.sendWhatsApp')}</button>
      <Pair><Quiet icon="share">{t('share.share')}</Quiet><Quiet icon="copy">{t('share.copy')}</Quiet></Pair>
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex gap-4"><Poster /><div className="min-w-0 flex-1"><h2 className="font-display text-lg leading-snug font-bold">{w('share.posterTitle')}</h2><p className="mt-1.5 text-[0.9375rem] leading-snug">{w('share.where')}</p></div></div>
        <p className="flex gap-3 text-[0.9375rem] leading-snug"><span className="text-link"><Icon name="whatsapp" /></span>{w('share.print')}</p>
        <Pair><Quiet className="px-2!">{t('share.savePoster')}</Quiet><Quiet className="px-2!">{t('share.sharePoster')}</Quiet></Pair>
      </section>
      {!hidden && <p className="flex gap-3 leading-snug"><span className="mt-0.5 text-link"><Icon name="help" /></span><span><b>{w('share.iphoneWho')}</b> {w('share.iphone')}</span></p>}
      <button type="button" className="flex min-h-[4.75rem] items-center gap-3.5 rounded-2xl border border-edge bg-surface p-3 text-left"><Round icon="pin" /><span className="min-w-0 flex-1"><span className="block text-[1.0625rem] font-semibold">{w('share.google')}</span><span className="mt-0.5 block text-sm leading-snug text-muted">{w('share.googleSub')}</span></span><span className="text-link"><Icon name="chevron" /></span></button>
    </Page>
  )
}
const NotLive = () => { const [t, w] = useWords(); return <Page back="/more" title={t('share.title')}><div className="flex flex-col items-center gap-4 py-8 text-center"><span className="relative"><Code className="w-40 rounded-3xl opacity-25" /><span aria-hidden className="absolute inset-0 flex items-center justify-center"><span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-brand-ink"><Icon name="clock" size={32} /></span></span></span><Lead>{w('sign.qrWhenApproved')}</Lead><p className="leading-snug text-muted">{t('share.notLiveBody')}</p></div></Page> }
const Suspended = () => { const [t] = useWords(); return <Page back="/more" title={t('share.title')}><Banner tone="bad"><p className="font-display text-lg font-bold">{t('share.suspendedTitle')}</p><p className="mt-1">{t('share.suspendedBody')}</p></Banner><Quiet icon="chat">{t('share.writeToUs')}</Quiet></Page> }
const Paused = () => { const [t] = useWords(); return <Note tone="warn" icon="pause">{t('share.paused', { time: '6:00 PM' })} <TextButton className="text-warn!">{t('share.resumeLink')}</TextButton></Note> }
const Hidden = () => { const [t] = useWords(); return <Note tone="bad" icon="warn">{t('share.hiddenNow')}</Note> }
const PosterPage = ({ name }: { name?: string }) => <div className="bg-bg"><button type="button" className="block w-full p-3"><Poster big name={name} /></button></div>
/** P5, the day it is approved: a moment, then one tap to the code. */
export function Approved() {
  const [, w] = useWords()
  return <section className="ticket flex flex-col gap-4 rounded-3xl border border-edge/60 p-4"><div className="flex items-center gap-4"><span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-good text-brand-ink"><Icon name="check" size={34} /></span><h2 className="font-display text-[1.5rem] leading-tight font-bold break-words text-white">{w('sign.nowOn', { salon: SHOP.name })}</h2></div><p className="text-lg text-white">{w('sign.qrReady')}</p><Main tall icon="qr">{w('share.showQr')}</Main><TextButton className="-my-2 self-center">{w('sign.laterButton')}</TextButton></section>
}
const P = '/salon/share', L = ['te', 'hi']
export const shareScenes: Scene[] = [
  { id: 'p11-01-share', at: P, el: <Share />, langs: L, tall: true },
  { id: 'p11-02-my-qr', at: P, bare: true, el: <QrFull />, langs: L },
  { id: 'p11-03-poster', at: P, bare: true, el: <PosterPage />, langs: L },
  { id: 'p11-04-poster-long-name', at: P, bare: true, el: <PosterPage name="Sri Venkateswara Unisex Salon and Beauty Parlour" /> },
  { id: 'p11-09-poster-long-telugu-name', at: P, bare: true, el: <PosterPage name="శ్రీ వెంకటేశ్వర యూనిసెక్స్ సెలూన్ అండ్ బ్యూటీ పార్లర్" />, langs: ['te'] },
  { id: 'p11-05-not-approved-yet', at: P, shop: { status: 'PENDING_VISIT' }, el: <NotLive />, langs: L },
  { id: 'p11-06-off-the-app', at: P, shop: { status: 'SUSPENDED' }, el: <Suspended /> },
  { id: 'p11-07-paused', at: P, el: <Share note={<Paused />} /> },
  { id: 'p11-08-plan-ended', at: P, el: <Share note={<Hidden />} hidden /> },
  { id: 'p5-03-approved', at: '/salon/day', tab: true, el: <TodayWith quiet><Approved /></TodayWith>, langs: L },
]
