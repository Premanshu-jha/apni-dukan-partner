import { useEffect, useRef } from 'react'
import { LineIcon } from '../../components/LineIcon'
import { Logo } from '../../components/Logo'
import { useT } from '../../i18n'
import { QrCode } from './QrCode'

/**
 * "Show my QR": the code as large as the phone, for a customer to scan from it. Dark around it, white only where the camera
 * needs it; "Not for payment", so nobody opens a payment app. The screen stays on while it shows, where the phone allows it.
 * Closed with the X, Escape or the phone's Back.
 */
export function MyQr({ link, salon, area, onClose }: { link: string; salon: string; area: string; onClose: () => void }) {
  const t = useT()
  const heading = useRef<HTMLHeadingElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  }, [onClose])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
      // The X is the only thing to tap here: Tab stays on it
      if (e.key === 'Tab') {
        e.preventDefault()
        panel.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  useScreenOn()
  return (
    <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="my-qr" className="fixed inset-0 z-40 overflow-y-auto bg-scrim">
      <div className="mx-auto flex min-h-full max-w-lg flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between pt-2">
          <Logo name={t('register.appName')} className="h-8" />
          <button type="button" aria-label={t('common.close')} onClick={onClose} className="-mr-2 flex h-14 w-14 items-center justify-center rounded-full text-ink">
            <LineIcon name="x" size={30} />
          </button>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <div className="max-w-full">
            <h1 id="my-qr" ref={heading} tabIndex={-1} className="font-display text-[1.75rem] leading-tight font-bold break-words">
              {salon}
            </h1>
            <p className="mt-1 flex items-center justify-center gap-1.5 text-lg">
              <LineIcon name="pin" size={20} />
              <span className="min-w-0 break-words">{area}</span>
            </p>
          </div>
          <QrCode link={link} label={t('share.qrLabel', { salon })} className="w-full max-w-md rounded-3xl" />
          <p className="font-display text-xl leading-snug font-bold">{t('share.seePrices')}</p>
          <p className="rounded-full border-2 border-white px-5 py-1.5 text-lg font-bold">{t('share.notPayment')}</p>
        </div>
      </div>
    </div>
  )
}

/** Keeps the screen from going dark while a customer scans it; asked again when the app comes back to the front. */
function useScreenOn() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let live = true
    const ask = () => {
      if (document.visibilityState !== 'visible') return
      // Not on this phone, or refused (battery saver): the code still shows
      navigator.wakeLock?.request('screen').then(
        (l) => {
          if (live) lock = l
          else void l.release()
        },
        () => {},
      )
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', ask)
      void lock?.release()
    }
  }, [])
}
