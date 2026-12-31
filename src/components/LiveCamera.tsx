import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { isApp } from '../lib/platform'
import { openAppDetails } from '../lib/appSettings'
import { fitInside } from '../lib/image'
import { judgeImage, type PhotoVerdict } from '../lib/photoCheck'
import { Button, Sheet } from './ui'
import { useStepBack } from './useStepBack'

/** Why the camera didn't open: refused (by the person or the phone), used by another app, or none at all. */
export type CameraTrouble = 'denied' | 'busy' | 'none'

/** What getUserMedia's refusal means for the person (DOMException names, the same on Android's WebView and browsers). */
export function cameraTrouble(e: unknown): CameraTrouble {
  const name = e instanceof DOMException || e instanceof Error ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'TypeError') return 'none'
  return 'busy'
}

/** Opens the phone's camera in the app (no gallery: sign-up photos are taken now). Rejects with a DOMException. */
export async function openCamera(facing: 'user' | 'environment', audio = false): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('No camera', 'NotFoundError')
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    audio,
  })
}

export function stopStream(stream: MediaStream | null) {
  for (const track of stream?.getTracks() ?? []) track.stop()
}

/** A photo taken with the app's own camera, checked on the phone. */
export interface Taken {
  blob: Blob
  /** A link to show it until it is uploaded (revoked by whoever keeps it). */
  url: string
  verdict: PhotoVerdict
}

/**
 * The app's own camera, full screen (4.06, 4.04c): the picture from the camera, a frame showing where to put the board or
 * the face, one line saying what to do, the torch when the phone has one, and the shutter. No gallery. After the shutter
 * the phone checks it at once (4.07 too dark, 4.08 shaky, 4.09 good): "Use it anyway" always stays, because the check can
 * be wrong. Nothing leaves this screen until the owner keeps the photo.
 */
export function LiveCamera({
  title,
  line,
  facing,
  check,
  darkText,
  onKeep,
  onClose,
}: {
  /** Read out when it opens (a hidden heading): "The front of your salon". */
  title: string
  /** The one line over the picture: "Fit the whole board in the frame". */
  line: string
  facing: 'user' | 'environment'
  /** The question for a good photo: "Can you read the board? Is the whole front in?" (none for the owner's face). */
  check?: string
  /** What a dark photo says: the salon's words, or the face's. */
  darkText: { title: string; fix: string }
  onKeep: (taken: Taken) => void
  onClose: (trouble?: CameraTrouble) => void
}) {
  const t = useT()
  const video = useRef<HTMLVideoElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const result = useRef<HTMLHeadingElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [torch, setTorch] = useState<boolean | null>(null)
  const [taken, setTaken] = useState<Taken | null>(null)
  const [opened, setOpened] = useState(0)

  useEffect(() => {
    let gone = false
    setReady(false)
    openCamera(facing)
      .then((s) => {
        if (gone) return stopStream(s)
        stream.current = s
        const el = video.current
        if (el) {
          el.srcObject = s
          void el.play().catch(() => undefined)
        }
        const track = s.getVideoTracks()[0]
        const caps = (track?.getCapabilities?.() ?? {}) as { torch?: boolean }
        setTorch(caps.torch ? false : null)
        // The call or another app took the camera: the screen says so instead of a frozen picture
        track?.addEventListener('ended', () => onClose('busy'))
      })
      .catch((e: unknown) => {
        if (!gone) onClose(cameraTrouble(e))
      })
    return () => {
      gone = true
      stopStream(stream.current)
      stream.current = null
    }
    // onClose is the caller's: a new one each render must not reopen the camera
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing, opened])

  useEffect(() => {
    ;(taken ? result : heading).current?.focus()
  }, [taken])

  // Escape (a keyboard) and the phone's Back close it, as on any sheet
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])

  async function shoot() {
    const el = video.current
    if (!el || !el.videoWidth) return
    const size = fitInside(el.videoWidth, el.videoHeight)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    // The selfie camera shows a mirror; the photo is kept the right way round, as people see the owner
    ctx.drawImage(el, 0, 0, size.width, size.height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
    if (!blob) return
    const verdict = judgeImage(canvas, size.width, size.height)
    stopStream(stream.current)
    stream.current = null
    setTaken({ blob, url: URL.createObjectURL(blob), verdict })
  }

  function again() {
    if (taken) URL.revokeObjectURL(taken.url)
    setTaken(null)
    setOpened((n) => n + 1)
  }

  async function flipTorch() {
    const track = stream.current?.getVideoTracks()[0]
    if (!track || torch === null) return
    try {
      await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] })
      setTorch(!torch)
    } catch {
      setTorch(null)
    }
  }

  const round = 'flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-scrim/70 text-white'
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex flex-col bg-scrim text-white">
      {!taken ? (
        <>
          <h1 ref={heading} tabIndex={-1} className="sr-only">
            {title}
          </h1>
          <video
            ref={video}
            playsInline
            muted
            autoPlay
            onLoadedData={() => setReady(true)}
            className={`absolute inset-0 h-full w-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`}
          />
          <span
            aria-hidden
            className={
              facing === 'user'
                ? 'pointer-events-none absolute top-[21%] left-1/2 aspect-[4/5] w-[78%] -translate-x-1/2 rounded-full border-[3px] border-dashed border-white'
                : 'pointer-events-none absolute inset-x-3 top-1/2 aspect-[4/3] -translate-y-1/2 rounded-3xl border-[3px] border-dashed border-white'
            }
          />
          <div className="relative z-10 flex items-center justify-between gap-2 p-3">
            <button type="button" aria-label={t('common.close')} className={round} onClick={() => onClose()}>
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
            <span className="rounded-full bg-scrim/80 px-4 py-2 text-center text-sm leading-snug font-semibold">{line}</span>
            {torch !== null ? (
              <button type="button" aria-label={t('sign.flash')} aria-pressed={torch} className={`${round} ${torch ? 'bg-brand text-brand-ink' : ''}`} onClick={() => void flipTorch()}>
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
                </svg>
              </button>
            ) : (
              <span className="w-14 shrink-0" />
            )}
          </div>
          <div className="relative z-10 mt-auto flex items-center justify-center bg-scrim/70 py-6">
            <button
              type="button"
              aria-label={t('sign.takeIt')}
              disabled={!ready}
              onClick={() => void shoot()}
              className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white disabled:opacity-50"
            >
              <span className="block h-[60px] w-[60px] rounded-full bg-white" />
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col">
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <img src={taken.url} alt="" className="max-h-full w-full object-contain" />
          </div>
          <div className="rounded-t-3xl border-t border-line bg-surface p-5 text-ink">
            <div className="mb-4 flex items-start gap-3">
              <span aria-hidden className={taken.verdict === 'good' ? 'text-good' : 'text-warn'}>
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
                  {taken.verdict === 'good' ? <path d="m5 12 5 5 9-10" /> : <path d="M12 3 2 21h20zM12 10v5M12 18v.5" />}
                </svg>
              </span>
              <div className="min-w-0">
                <h1 ref={result} tabIndex={-1} className="font-display text-xl leading-snug font-semibold outline-none">
                  {taken.verdict === 'dark' ? darkText.title : taken.verdict === 'shaky' ? t('sign.blurTitle') : t('sign.goodTitle')}
                </h1>
                {(taken.verdict !== 'good' || check) && (
                  <p className="mt-1 text-muted">
                    {taken.verdict === 'dark' ? darkText.fix : taken.verdict === 'shaky' ? t('sign.blurFix') : check}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {taken.verdict === 'good' ? (
                <>
                  <Button onClick={() => onKeep(taken)}>{t('sign.usePhoto')}</Button>
                  <Button variant="secondary" onClick={again}>
                    {t('sign.takeAgain')}
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={again}>{t('sign.takeAgain')}</Button>
                  <Button variant="ghost" onClick={() => onKeep(taken)}>
                    {t('sign.useAnyway')}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * The camera couldn't open (4.15): refused, with the same steps as for the microphone in the app (Open settings), or what
 * to do in a browser; used by a call or another app; or no camera at all. What is done so far is saved.
 */
export function CameraTroubleSheet({ trouble, onRetry, onClose }: { trouble: CameraTrouble | null; onRetry: () => void; onClose: () => void }) {
  const t = useT()
  const stepBack = useStepBack()
  const steps = trouble === 'denied' && isApp()
  return (
    <Sheet stepBack={stepBack} open={trouble !== null} title={t(trouble === 'denied' ? 'sign.camTitle' : trouble === 'busy' ? 'sign.camBusyTitle' : 'sign.camTitle')} onClose={onClose}>
      {steps ? (
        <>
          <p className="mb-4 text-muted">{t('sign.camBody')}</p>
          <ol className="flex flex-col gap-3">
            {['chat.mic1', 'sign.cam2', 'chat.mic3'].map((step, i) => (
              <li key={step} className="flex items-center gap-3">
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-raised font-semibold text-link">
                  {i + 1}
                </span>
                <span className="min-w-0">{t(step)}</span>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="text-muted">{t(trouble === 'denied' ? 'sign.camWeb' : trouble === 'busy' ? 'sign.camBusyBody' : 'sign.camNone')}</p>
      )}
      <div className="mt-5 flex flex-col gap-2">
        {steps ? (
          <Button
            onClick={() => {
              onClose()
              void openAppDetails()
            }}
          >
            {t('chat.openSettings')}
          </Button>
        ) : (
          trouble !== 'none' && (
            <Button
              onClick={() => {
                onClose()
                onRetry()
              }}
            >
              {t('common.retry')}
            </Button>
          )
        )}
        <Button variant="secondary" onClick={onClose}>
          {t('sign.later')}
        </Button>
      </div>
    </Sheet>
  )
}
