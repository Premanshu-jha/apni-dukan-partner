import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router'
import { salonKeys, usePause, useServices, useStaff } from '../../api/salon'
import { useShop } from '../../api/shop'
import { useSubscription } from '../../api/subscription'
import { Banner, Button, Chevron, Page, Pair, RowIcon } from '../../components/ui'
import { useLanguage, useT } from '../../i18n'
import { savePngInApp, shareTextInApp, sharePngInApp } from '../../lib/appShare'
import { dateTimeIst } from '../../lib/ist'
import { isApp } from '../../lib/platform'
import { can } from '../../lib/roles'
import { useNow } from '../../lib/useNow'
import { useNotKnown } from '../../lib/useReadAgain'
import { SubscriptionBanner } from '../subscription/SubscriptionBanner'
import { linkState, posterFileName, salonLink, whatsMissing, whatsappHref, type Missing } from './link'
import { drawPoster, posterBlob } from './poster'
import { shareWords } from './words'
import './share.css'
import { CUSTOMER_APP_ON_PLAY } from '../../lib/config'
import { LineIcon } from '../../components/LineIcon'
import { useSeen } from '../guide/storage'
import { MyQr } from './MyQr'
import { QrCode } from './QrCode'
import { useWriteToUsHref } from '../help/HelpButton'
import { cameFrom } from '../shop/Register'

/**
 * "Share your salon": one thing first, the code in front of a customer ("Show my QR", as large as the phone). Then the salon's
 * own link on WhatsApp, in the phone's share sheet or copied; the poster with the same code; what iPhone customers can do;
 * and the link on the salon's Google profile. Anyone in the salon (owner, helper, barber: a barber shares with his own
 * regulars too); the link is the salon's public page, nothing private.
 *
 * Before the salon is live (or while it is suspended) the link answers "No such salon." in the customer app, so the
 * page says so and offers nothing to send or print: a poster put up early, or a message sent now, would only show
 * customers a dead page, which is worse than waiting a few days.
 */
export function SharePage() {
  const t = useT()
  const shop = useShop()
  const state = linkState(shop.status)
  const writeToUs = useWriteToUsHref()
  const location = useLocation()
  return (
    // Back where it was opened from (the Salon tab, Today's setup card, More), else More
    <Page back={cameFrom(location, '/more')} title={t('share.title')}>
      {state === 'live' ? (
        <Live />
      ) : state === 'suspended' ? (
        <Banner tone="bad" live={false}>
          <span className="flex flex-col gap-2">
            <span className="font-semibold">{t('share.suspendedTitle')}</span>
            <span>{t('share.suspendedBody')}</span>
            <span className="flex flex-wrap gap-x-4">
              <Link to="/" className="inline-flex min-h-12 items-center font-medium underline">
                {t('share.suspendedHome')}
              </Link>
              <Link to={writeToUs} className="inline-flex min-h-12 items-center font-medium underline">
                {t('share.writeToUs')}
              </Link>
            </span>
          </span>
        </Banner>
      ) : (
        <div className="flex flex-col items-center gap-4 py-8 text-center">
          <span className="flex h-40 w-40 items-center justify-center rounded-3xl bg-raised text-muted">
            <span className="relative">
              <LineIcon name="qr" size={112} />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-brand-ink">
                  <LineIcon name="clock" size={32} />
                </span>
              </span>
            </span>
          </span>
          <h2 className="font-display text-[1.375rem] leading-snug font-bold">{t('sign.qrWhenApproved')}</h2>
          <p className="leading-snug text-muted">{t('share.notLiveBody')}</p>
        </div>
      )}
    </Page>
  )
}

function Live() {
  const t = useT()
  const shop = useShop()
  const location = useLocation()
  const navigate = useNavigate()
  const link = salonLink(shop)
  // Two branches of a brand each have their own code: which one is said on it
  const area = shop.branchName || shop.area
  const showing = new URLSearchParams(location.search).get('qr') === '1'
  const [, markShown] = useSeen(`shared.${shop.id}`)
  useEffect(() => {
    if (showing) markShown()
  }, [showing, markShown])
  const from = (location.state as { from?: unknown } | null)?.from
  // Closed, however it was: back to the button it came from
  const wasShowing = useRef(showing)
  useEffect(() => {
    if (wasShowing.current && !showing) document.getElementById('show-qr')?.focus({ preventScroll: true })
    wasShowing.current = showing
  }, [showing])
  return (
    <>
      <WhatCustomersSee />
      <section aria-label={t('share.showQr')} className="ticket flex flex-col gap-4 rounded-3xl p-4">
        <div className="flex items-center gap-4">
          <QrCode link={link} label={t('share.qrLabel', { salon: shop.name })} className="w-28 shrink-0 rounded-2xl" />
          <div className="min-w-0">
            <p className="font-display text-xl leading-tight font-bold break-words">{shop.name}</p>
            <p className="mt-1 flex items-center gap-1">
              <LineIcon name="pin" size={18} />
              <span className="min-w-0 break-words">{area}</span>
            </p>
          </div>
        </div>
        {/* Its own step in the history, so the phone's Back closes it */}
        <Button id="show-qr" className="min-h-14 text-lg!" onClick={() => navigate('/salon/share?qr=1', { state: { from, here: true } })}>
          <LineIcon name="qr" />
          {t('share.showQr')}
        </Button>
        <p className="-mt-1.5 text-center text-sm text-ink">{t('share.showQrSub')}</p>
      </section>
      {showing && (
        <MyQr
          link={link}
          salon={shop.name}
          area={area}
          onClose={() => ((location.state as { here?: boolean } | null)?.here ? navigate(-1) : navigate('/salon/share', { replace: true, state: { from } }))}
        />
      )}
      <SendLink link={link} salon={shop.name} />
      <PosterCard link={link} salon={shop.name} area={area} />
      <p className="flex gap-3 leading-snug">
        <span className="mt-0.5 shrink-0 text-link">
          <LineIcon name="help" />
        </span>
        <span>
          {CUSTOMER_APP_ON_PLAY ? (
            <>
              <b>{t('share.iphoneWho')}</b> {t('share.iphone')}
            </>
          ) : (
            t('share.soon')
          )}
        </span>
      </p>
      {can(shop.myRole).editSetup && (
        <Link to="/salon/google" state={{ from: '/salon/share' }} className="flex min-h-[4.75rem] items-center gap-3.5 rounded-2xl border border-edge bg-surface p-3 hover:bg-raised">
          <RowIcon name="pin" />
          <span className="min-w-0 flex-1">
            <span className="block text-[1.0625rem] font-semibold break-words">{t('share.google')}</span>
            <span className="mt-0.5 block text-sm leading-snug text-muted">{t('share.googleSub')}</span>
          </span>
          <Chevron size={22} />
        </Link>
      )}
    </>
  )
}

/**
 * Whether a customer opening the link today can book: the salon's subscription (its own banner, as on Today: the same
 * rule and words) and the pause (Today's "Pause online bookings"). The link still opens the salon's page in both, so
 * sharing stays on; the owner is told what customers will see and what to do.
 */
function WhatCustomersSee() {
  const t = useT()
  const shop = useShop()
  const sub = useSubscription()
  const pause = usePause()
  const now = useNow()
  const until = useNotKnown(salonKeys.pause) ? null : pause.data?.pausedUntil
  const paused = Boolean(until && Date.parse(until) > now)
  // As SubscriptionBanner's own "hidden" case (state HIDDEN while enforced): out of search, the page can't book
  const hidden = sub.data?.state === 'HIDDEN' && sub.data.enforced
  return (
    <>
      <NotBookable />
      <SubscriptionBanner />
      {hidden && <p className="text-sm text-bad">{t('share.hiddenNow')}</p>}
      {paused && (
        <Banner tone="warn" live={false}>
          {t('share.paused', { time: dateTimeIst(until!) })}{' '}
          {can(shop.myRole).pause && (
            // A full-size tap target (44 px), not a line of small text
            <Link to="/salon/day" className="inline-flex min-h-12 items-center font-medium underline">
              {t('share.resumeLink')}
            </Link>
          )}
        </Banner>
      )}
    </>
  )
}

const FIX: Record<Missing, { text: string; button: string; to: string }> = {
  services: { text: 'share.notReadyServices', button: 'share.fixServices', to: '/setup/services' },
  barbers: { text: 'share.notReadyBarbers', button: 'share.fixBarbers', to: '/setup/staff' },
  hours: { text: 'share.notReadyHours', button: 'share.fixBarbers', to: '/setup/staff' },
}

/**
 * A live salon customers still can't book (no service, no barber, or no barber with hours and services: Today's
 * checklist rule): said, with the owner's way to fix it in one tap (helpers and barbers: ask the owner, who alone
 * edits the setup). Sharing stays: the link works as soon as it is fixed. The services and barbers are the lists the
 * app already reads (Today, Setup): cached, no extra request when they are in; nothing is said until both are.
 */
function NotBookable() {
  const t = useT()
  const shop = useShop()
  const services = useServices()
  const staff = useStaff()
  if (!services.data || !staff.data) return null
  const missing = whatsMissing(services.data, staff.data)
  if (!missing) return null
  const fix = FIX[missing]
  return (
    <Banner tone="warn" live={false}>
      <span className="flex flex-col gap-2">
        <span>{t(fix.text)}</span>
        {can(shop.myRole).editSetup ? (
          <>
            <span>{t('share.notReadyShareAnyway')}</span>
            <Link to={fix.to} className="inline-flex min-h-12 items-center justify-center self-start rounded-xl border border-warn/60 px-4 font-medium">
              {t(fix.button)}
            </Link>
          </>
        ) : (
          <span>{t('share.notReadyAskOwner', { name: shop.ownerName })}</span>
        )}
      </span>
    </Banner>
  )
}

function WhatsAppIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.2.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.6-.3Z" />
    </svg>
  )
}

/** The salon's own link: on WhatsApp in one tap, through the phone's share sheet, or copied. */
function SendLink({ link, salon }: { link: string; salon: string }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const message = shareWords().message(salon, link)
  useEffect(() => {
    if (!copyFailed) return
    input.current?.focus()
    input.current?.select()
  }, [copyFailed])
  // The phone's own share sheet (Android, iPhone; in the Play Store app Android's, through Capacitor); a computer's
  // browser often has none, and then no button
  const app = isApp()
  const canShare = app || (typeof navigator !== 'undefined' && typeof navigator.share === 'function')

  async function copy() {
    setCopyFailed(false)
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // No clipboard (an old browser, or not allowed): the link is selected, to copy by hand
      setCopyFailed(true)
    }
  }

  async function share() {
    if (app) return shareTextInApp(t('share.shareTitle', { salon }), message)
    try {
      await navigator.share({ title: t('share.shareTitle', { salon }), text: message })
    } catch {
      // Closed without sending (AbortError), or the phone refused: nothing to say, the buttons are still here
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <a
        href={whatsappHref(message)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-xl border border-edge bg-raised px-4 text-lg font-semibold hover:bg-line"
      >
        <WhatsAppIcon />
        {t('share.sendWhatsApp')}
      </a>
      <Pair>
        {canShare && (
          <Button variant="secondary" className="px-3! font-semibold" onClick={() => void share()}>
            <LineIcon name="share" />
            {t('share.share')}
          </Button>
        )}
        <Button variant="secondary" className="px-3! font-semibold" onClick={() => void copy()}>
          <LineIcon name={copied ? 'check' : 'copy'} />
          <span aria-live="polite">{copied ? t('share.copied') : t('share.copy')}</span>
        </Button>
      </Pair>
      {copyFailed && (
        <>
          <p role="alert" className="text-sm text-warn">
            {t('share.copyFailed')}
          </p>
          <input
            ref={input}
            readOnly
            value={link}
            aria-label={t('share.linkLabel')}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-12 w-full rounded-xl border border-edge bg-bg px-3 text-ink"
          />
        </>
      )}
      <p className="text-sm leading-snug text-muted">{shareWords().customersSee()}</p>
    </div>
  )
}

type Drawn = { url: string; file: string; blob: Blob } | 'drawing' | 'failed'

function PosterCard({ link, salon, area }: { link: string; salon: string; area: string }) {
  const t = useT()
  const lang = useLanguage()
  const [drawn, setDrawn] = useState<Drawn>('drawing')
  const [attempt, setAttempt] = useState(0)
  // Tapped: the whole poster, as wide as the phone; any tap or Escape closes it
  const [big, setBig] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const wasBig = useRef(false)
  useEffect(() => {
    if (wasBig.current && !big) opener.current?.focus({ preventScroll: true })
    wasBig.current = big
  }, [big])
  useEffect(() => {
    if (!big) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setBig(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [big])

  // Drawn again for another language or name; the last picture's memory is given back
  useEffect(() => {
    let live = true
    let url: string | null = null
    setDrawn('drawing')
    const canvas = document.createElement('canvas')
    drawPoster(canvas, link, {
      salon,
      area,
      scan: t('share.posterScanLook'),
      book: shareWords().posterBook(),
      pay: t('share.notPayment'),
      link: link.replace(/^https:\/\//, ''),
    })
      .then(() => posterBlob(canvas))
      .then((blob) => {
        if (!live) return
        url = URL.createObjectURL(blob)
        setDrawn({ url, file: posterFileName(salon), blob })
      })
      .catch(() => live && setDrawn('failed'))
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
    // t changes with the language (lang), not on its own
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link, salon, area, lang, attempt])

  const alt = t('share.posterAltLook', { salon })
  return (
    <section aria-labelledby="poster" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      {/* A word too long to stand beside the picture (Tamil, large text) takes them all under it: never past the edge */}
      <div className="flex flex-wrap gap-4">
        {typeof drawn === 'object' ? (
          <button ref={opener} type="button" aria-label={alt} onClick={() => setBig(true)} className="shrink-0 self-start rounded-lg">
            <img src={drawn.url} alt={alt} className="w-32 rounded-lg" />
          </button>
        ) : (
          <span className="flex aspect-[1/1.414] w-32 shrink-0 items-center justify-center rounded-lg bg-white px-2 text-center text-sm text-black/70">
            {drawn === 'failed' ? t('share.posterFailed') : t('share.posterDrawing')}
          </span>
        )}
        <div className="max-w-full min-w-min flex-[1_1_7rem] break-words">
          <h2 id="poster" className="font-display text-lg leading-snug font-bold break-words">
            {t('share.posterTitle')}
          </h2>
          <p className="mt-1.5 text-[0.9375rem] leading-snug">{t('share.where')}</p>
        </div>
      </div>
      <p className="flex gap-3 text-[0.9375rem] leading-snug">
        <span className="shrink-0 text-link">
          <LineIcon name="whatsapp" />
        </span>
        {t('share.printHow')}
      </p>
      {big && typeof drawn === 'object' && (
        <div role="dialog" aria-modal="true" aria-label={alt} className="fixed inset-0 z-40 overflow-y-auto bg-scrim p-3">
          <button type="button" autoFocus aria-label={t('common.close')} onClick={() => setBig(false)} className="mx-auto block w-full max-w-lg">
            <img src={drawn.url} alt={alt} className="w-full rounded-lg" />
          </button>
        </div>
      )}
      {drawn === 'failed' ? (
        <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
          {t('share.posterTryAgain')}
        </Button>
      ) : (
        // Side by side while both fit; "Download poster" is three words in Tamil or Kannada, then one under the other
        <Pair>
          {typeof drawn === 'object' ? (
            <SharePosterButton blob={drawn.blob} file={drawn.file} link={link} salon={salon} />
          ) : (
            // The app: the buttons are there (greyed) while the poster draws, as on the website
            isApp() && (
              <Button variant="secondary" disabled>
                {t('share.sharePoster')}
              </Button>
            )
          )}
          {/* In the app: saved to the phone's pictures, to print from there (a web view can't download or print) */}
          {isApp() ? (
            <SavePosterButton blob={typeof drawn === 'object' ? drawn.blob : null} file={typeof drawn === 'object' ? drawn.file : ''} />
          ) : typeof drawn === 'object' ? (
            <a
              href={drawn.url}
              download={drawn.file}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-edge bg-raised px-3 font-semibold text-ink hover:bg-line"
            >
              {t('share.download')}
            </a>
          ) : (
            <Button variant="secondary" className="flex-1" disabled>
              {t('share.download')}
            </Button>
          )}
          {!isApp() && (
            <Button variant="secondary" className="flex-1 font-semibold" disabled={typeof drawn !== 'object'} onClick={() => window.print()}>
              {t('share.print')}
            </Button>
          )}
        </Pair>
      )}
      {/* What the printer gets: only this, straight under <body> (share.css) */}
      {typeof drawn === 'object' &&
        createPortal(
          <div className="share-print" data-testid="print-poster" aria-hidden>
            <img src={drawn.url} alt={alt} />
          </div>,
          document.body,
        )}
    </section>
  )
}

/**
 * The poster itself through the phone's share sheet (WhatsApp status, a customers' group), where the phone can share
 * files (Android Chrome, iPhone Safari): no download to find in a folder first. Hidden where it can't. The message goes
 * with it as the caption, so the link comes along for anyone who can't scan from a screen.
 */
function SharePosterButton({ blob, file, link, salon }: { blob: Blob; file: string; link: string; salon: string }) {
  const t = useT()
  // Asked once per poster drawn (canShare can be slow-ish on some phones)
  const app = isApp()
  const [png, able] = useMemo(() => {
    const f = new File([blob], file, { type: 'image/png' })
    if (app) return [f, true] as const
    try {
      return [f, typeof navigator.share === 'function' && navigator.canShare?.({ files: [f] }) === true] as const
    } catch {
      return [f, false] as const
    }
  }, [blob, file, app])
  const [failed, setFailed] = useState(false)
  if (!able) return null
  async function share() {
    setFailed(false)
    if (app) {
      setFailed((await sharePngInApp(blob, file, t('share.shareTitle', { salon }), shareWords().message(salon, link))) === 'failed')
      return
    }
    try {
      await navigator.share({ files: [png], title: t('share.shareTitle', { salon }), text: shareWords().message(salon, link) })
    } catch {
      // Closed without sending, or refused: the other buttons are still here
    }
  }
  return (
    <>
      <Button variant="secondary" onClick={() => void share()}>
        {t('share.sharePoster')}
      </Button>
      {failed && <Banner tone="warn">{t('share.shareFailed')}</Banner>}
    </>
  )
}

/**
 * The app only: the poster saved in the phone's Pictures › Clozest, to print from the gallery (many cheap phones'
 * share sheets have no "save"). Greyed while the poster draws; on Android 9 and older (no saving there) the share
 * sheet opens instead.
 */
function SavePosterButton({ blob, file }: { blob: Blob | null; file: string }) {
  const t = useT()
  const [said, setSaid] = useState<'saved' | 'failed' | null>(null)
  const [busy, setBusy] = useState(false)
  async function save() {
    if (!blob) return
    setBusy(true)
    setSaid(null)
    const r = await savePngInApp(blob, file)
    if (r === 'unsupported') {
      setSaid((await sharePngInApp(blob, file, t('share.savePoster'), '')) === 'failed' ? 'failed' : null)
    } else {
      setSaid(r)
    }
    setBusy(false)
  }
  return (
    <>
      <Button variant="secondary" disabled={!blob} busy={busy} onClick={() => void save()}>
        {t('share.savePoster')}
      </Button>
      {said === 'saved' && <Banner tone="good">{t('share.posterSaved')}</Banner>}
      {said === 'failed' && <Banner tone="warn">{t('share.saveFailed')}</Banner>}
    </>
  )
}
