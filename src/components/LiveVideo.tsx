import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { VIDEO_MAX_SECONDS } from '../lib/salonVideo'
import { cameraTrouble, openCamera, stopStream, type CameraTrouble } from './LiveCamera'
import { Button } from './ui'

/** Stop opens at this length (the backend takes 15 to 45 seconds; 20 leaves room for a shaky start). */
export const VIDEO_KEEP_FROM = 20

/** The recording's type: MP4 where the phone makes it, else WebM (both are taken by the backend). */
export function recorderType(supported: (type: string) => boolean): string {
  return ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find(supported) ?? ''
}

/** How far the bar is (0–100) at this many seconds: full at the longest the backend takes. */
export function barPercent(seconds: number): number {
  return Math.min(100, Math.round((seconds / VIDEO_MAX_SECONDS) * 100))
}

export interface Recorded {
  blob: Blob
  /** The type sent to the backend, without codecs. */
  type: string
  seconds: number
}

type Phase = 'ready' | 'recording' | 'review'

/**
 * The salon video, recorded in the app (4.14, 4.14b, 4.14c): no gallery. It asks to hold the phone sideways; a mark at 20
 * seconds, and Stop turns red there; it stops by itself at the longest the backend takes. A call or leaving the app stops
 * it: from 20 seconds it can be kept, else it is recorded again. Nothing is sent until the owner keeps it.
 */
export function LiveVideo({ onKeep, onClose }: { onKeep: (r: Recorded) => void; onClose: (trouble?: CameraTrouble) => void }) {
  const t = useT()
  const live = useRef<HTMLVideoElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const check = useRef<HTMLParagraphElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const startedAt = useRef(0)
  /** When Stop was tapped (or the longest was reached): the length is taken then. */
  const stoppedAt = useRef<number | null>(null)
  const [phase, setPhase] = useState<Phase>('ready')
  const [seconds, setSeconds] = useState(0)
  const [recorded, setRecorded] = useState<(Recorded & { url: string }) | null>(null)
  const [stopped, setStopped] = useState(false)
  const [upright, setUpright] = useState(() => window.matchMedia?.('(orientation: portrait)').matches ?? false)
  const [opened, setOpened] = useState(0)
  /** Stop was tapped before the mark: said for a few seconds, so the tap isn't silent. */
  const [tooSoon, setTooSoon] = useState(false)
  /** The camera is on: Start waits for it (a tap before would find no picture to record). */
  const [live_, setLive] = useState(false)

  useEffect(() => {
    const q = window.matchMedia?.('(orientation: portrait)')
    const change = () => setUpright(q.matches)
    q?.addEventListener('change', change)
    return () => q?.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    let gone = false
    openCamera('environment', true)
      .then((s) => {
        if (gone) return stopStream(s)
        stream.current = s
        setLive(true)
        if (live.current) {
          live.current.srcObject = s
          void live.current.play().catch(() => undefined)
        }
        s.getVideoTracks()[0]?.addEventListener('ended', () => finish(true))
      })
      .catch((e: unknown) => {
        if (!gone) onClose(cameraTrouble(e))
      })
    heading.current?.focus()
    return () => {
      gone = true
      setLive(false)
      if (recorder.current?.state === 'recording') recorder.current.stop()
      stopStream(stream.current)
      stream.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened])

  // The review: focus goes to its question (the camera's controls are gone, so it would fall to the page's top)
  useEffect(() => {
    if (phase === 'review') check.current?.focus()
  }, [phase])

  useEffect(() => {
    if (!tooSoon) return
    const id = window.setTimeout(() => setTooSoon(false), 3000)
    return () => window.clearTimeout(id)
  }, [tooSoon])

  // The time, and the stop at the longest
  useEffect(() => {
    if (phase !== 'recording') return
    const tick = window.setInterval(() => {
      const s = (Date.now() - startedAt.current) / 1000
      setSeconds(s)
      if (s >= VIDEO_MAX_SECONDS) finish(false)
    }, 250)
    // Leaving the app (a call, another app) stops it
    const hidden = () => {
      if (document.visibilityState === 'hidden') finish(true)
    }
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', hidden)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  function start() {
    const s = stream.current
    if (!s || typeof MediaRecorder === 'undefined') return onClose('none')
    const type = recorderType((x) => MediaRecorder.isTypeSupported(x))
    const r = new MediaRecorder(s, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 2_500_000 })
    chunks.current = []
    r.ondataavailable = (e) => {
      if (e.data.size) chunks.current.push(e.data)
    }
    r.onstop = () => {
      // The length at the moment Stop was tapped (or the longest was reached), not when the phone has finished writing
      // the file, which comes a moment later
      const length = ((stoppedAt.current ?? Date.now()) - startedAt.current) / 1000
      const kind = (r.mimeType || type || 'video/webm').split(';')[0]
      stopStream(stream.current)
      stream.current = null
      if (length < VIDEO_KEEP_FROM) {
        // Cut off early (a call): recorded again, and said so
        setStopped(true)
        setPhase('ready')
        setSeconds(0)
        setOpened((n) => n + 1)
        return
      }
      const blob = new Blob(chunks.current, { type: kind })
      setRecorded({ blob, type: kind, seconds: Math.min(length, VIDEO_MAX_SECONDS), url: URL.createObjectURL(blob) })
      setPhase('review')
    }
    recorder.current = r
    startedAt.current = Date.now()
    stoppedAt.current = null
    setStopped(false)
    setSeconds(0)
    r.start(1000)
    setPhase('recording')
  }

  function finish(interrupted: boolean) {
    const r = recorder.current
    if (!r || r.state !== 'recording') return
    // Stop by hand only from the mark; a call or the longest stop it any time
    if (!interrupted && (Date.now() - startedAt.current) / 1000 < VIDEO_KEEP_FROM) return
    stoppedAt.current = Date.now()
    r.stop()
  }

  function again() {
    if (recorded) URL.revokeObjectURL(recorded.url)
    setRecorded(null)
    setSeconds(0)
    setPhase('ready')
    setOpened((n) => n + 1)
  }

  const canStop = seconds >= VIDEO_KEEP_FROM
  const clock = `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
  const round = 'flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-scrim/70 text-white'
  const close = (
    <button type="button" aria-label={t('common.close')} className={round} onClick={() => onClose()}>
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  )
  return (
    <div role="dialog" aria-modal="true" aria-label={t('sign.videoTitle')} className="fixed inset-0 z-50 flex bg-scrim text-white">
      <h1 ref={heading} tabIndex={-1} className="sr-only">
        {t('sign.videoTitle')}
      </h1>
      {phase !== 'review' ? (
        <>
          <video ref={live} playsInline muted autoPlay className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-y-0 left-0 z-10 flex flex-col items-center justify-between p-3">{close}</div>
          <div className="absolute inset-x-20 top-3 z-10 flex flex-col items-center gap-2" aria-live="polite">
            {phase === 'recording' ? (
              <span className="flex items-center gap-3 rounded-full bg-scrim/85 px-4 py-2 text-lg font-semibold">
                <span aria-hidden className="h-3 w-3 shrink-0 rounded-full bg-bad motion-safe:animate-pulse" />
                <span className="tabular-nums">{clock}</span>
                <span className="text-base">{tooSoon && !canStop ? t('sign.stopAt20') : canStop ? t('sign.canStopNow') : t('sign.videoNow')}</span>
              </span>
            ) : (
              <>
                {upright && <span className="rounded-full bg-scrim/85 px-4 py-2 text-center font-semibold">{t('sign.turnSideways')}</span>}
                {stopped && <span className="rounded-2xl bg-scrim/85 px-4 py-2 text-center text-sm">{t('sign.videoStopped', { seconds: VIDEO_KEEP_FROM })}</span>}
              </>
            )}
          </div>
          <div className="absolute inset-y-0 right-0 z-10 flex w-28 items-center justify-center bg-scrim/60">
            {phase === 'recording' ? (
              <button
                type="button"
                aria-label={t('chat.stop')}
                aria-disabled={!canStop}
                onClick={() => (canStop ? finish(false) : setTooSoon(true))}
                className={`flex h-20 w-20 items-center justify-center rounded-full border-4 ${canStop ? 'border-white' : 'border-white/45'}`}
              >
                <span className={`h-8 w-8 rounded-lg ${canStop ? 'bg-bad' : 'bg-white/45'}`} />
              </button>
            ) : (
              <button type="button" aria-label={t('sign.videoStart')} disabled={!live_} onClick={start} className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white disabled:opacity-50">
                <span className="h-14 w-14 rounded-full bg-bad" />
              </button>
            )}
          </div>
          {phase === 'recording' && (
            <div className="absolute inset-x-20 bottom-3 z-10 mr-10 rounded-2xl bg-scrim/80 px-4 py-2">
              <div className="relative pt-6" role="progressbar" aria-label={t('chat.recording')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={barPercent(seconds)}>
                <span className="absolute top-0 -translate-x-1/2 text-xs font-semibold" style={{ left: `${barPercent(VIDEO_KEEP_FROM)}%` }}>
                  {t('sign.mark20')}
                </span>
                <span className="absolute top-5 h-4 w-0.5 bg-white" style={{ left: `${barPercent(VIDEO_KEEP_FROM)}%` }} />
                <span className="block h-2 overflow-hidden rounded-full bg-white/30">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${barPercent(seconds)}%` }} />
                </span>
              </div>
            </div>
          )}
        </>
      ) : (
        recorded && (
          <>
            <div className="relative min-w-0 flex-1">
              <video src={recorded.url} controls playsInline aria-label={t('sign.videoTitle')} className="absolute inset-0 h-full w-full object-contain" />
            </div>
            <div className="flex w-[300px] max-w-[45%] flex-col justify-center gap-3 bg-surface p-5 text-ink">
              <p ref={check} tabIndex={-1} className="font-display text-lg leading-snug font-semibold outline-none">
                {t('sign.videoCheck')}
              </p>
              <Button onClick={() => onKeep(recorded)}>{t('sign.keepVideo')}</Button>
              <Button variant="secondary" onClick={again}>
                {t('sign.takeAgain')}
              </Button>
            </div>
          </>
        )
      )}
    </div>
  )
}
