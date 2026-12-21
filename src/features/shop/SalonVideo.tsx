import { useEffect, useRef, useState } from 'react'
import { CameraTroubleSheet, type CameraTrouble } from '../../components/LiveCamera'
import { LiveVideo, VIDEO_KEEP_FROM, type Recorded } from '../../components/LiveVideo'
import { useVideoLink, videoApi } from '../../api/shop'
import { isApiError } from '../../api/errors'
import { useLeaveGuard } from '../../lib/leaveGuard'
import { Banner, Button, Card } from '../../components/ui'
import { useT } from '../../i18n'
import {
  afterCompleteFailure,
  afterSendFailure,
  hold,
  lengthUnknown,
  linkUsable,
  readVideoSeconds,
  refusedForGood,
  sentSeconds,
  VIDEO_MAX_SECONDS,
  VIDEO_MIN_SECONDS,
  videoErrorText,
  videoProblem,
  videoTypeOf,
  type HeldLink,
} from '../../lib/salonVideo'

/** A video picked and checked, kept in memory until it is saved (so "Try again" doesn't need it picked again). */
interface Picked {
  file: Blob
  type: string
  /** null: the phone couldn't read the length and the owner chose to upload anyway. */
  seconds: number | null
  /** Recorded with the app's own camera. */
  fromCamera?: boolean
}

/**
 * Where the upload of the picked video stands, so "Try again" goes on from the step that failed: a PUT that went
 * through is not sent again, a completed upload is not completed again.
 */
interface Progress {
  held: HeldLink | null
  sent: boolean
  fileId: string | null
}

type Phase = 'idle' | 'checking' | 'unknown-length' | 'sending' | 'saving' | 'failed' | 'blocked'

/**
 * Registration step 2's "Salon video" card: how to film it, Record video / Choose from gallery, then the upload
 * straight to R2 with a progress bar, Cancel and Try again; afterwards a small player with "Replace video".
 * save(fileId) sets it on the shop and returns once the backend has it. onBusy tells the page an upload or save is
 * under way (it keeps the owner from leaving meanwhile).
 */
export function SalonVideo({
  fileId,
  save,
  onBusy,
  kirana = false,
  live = false,
}: {
  fileId: string | null
  /** fromCamera: recorded with the app's own camera (a salon's; what the app says, nothing depends on it). */
  save: (fileId: string, signal: AbortSignal, fromCamera?: boolean) => Promise<void>
  onBusy?: (busy: boolean) => void
  /**
   * A salon's sign-up (4.13): recorded in the app only, no gallery, with who sees it first. A kirana keeps the phone's
   * own camera and the gallery, as before.
   */
  live?: boolean
  /** A kirana's shop video: the same upload, its own words (the shelves and the counter). */
  kirana?: boolean
}) {
  const t = useT()
  const recordInput = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLParagraphElement>(null)
  const galleryInput = useRef<HTMLInputElement>(null)
  const [picked, setPicked] = useState<Picked | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [progress, setProgress] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [replacing, setReplacing] = useState(false)
  const [recording, setRecording] = useState(false)
  const [trouble, setTrouble] = useState<CameraTrouble | null>(null)
  const state = useRef<Progress>({ held: null, sent: false, fileId: null })
  const abort = useRef<AbortController | null>(null)

  const busy = phase === 'sending' || phase === 'saving' || phase === 'checking'
  const uploading = phase === 'sending' || phase === 'saving'

  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => onBusy?.(uploading), [uploading, onBusy])
  // Closing or reloading the page mid-upload asks first; so does any link inside the app (the app's router has no
  // way to hold a route change, so a link's click is caught before it is followed)
  useEffect(() => {
    if (!uploading) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = t(kirana ? 'shop.videoLeaveWarningKirana' : 'shop.videoLeaveWarning')
    }
    const link = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.target === '_blank' || new URL(a.href, location.href).origin !== location.origin) return
      if (!window.confirm(t(kirana ? 'shop.videoLeaveWarningKirana' : 'shop.videoLeaveWarning'))) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', link, true)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', link, true)
    }
  }, [uploading, t, kirana])
  // The phone's Back button in the app asks too
  useLeaveGuard(uploading, t(kirana ? 'shop.videoLeaveWarningKirana' : 'shop.videoLeaveWarning'))

  function reset() {
    abort.current?.abort()
    state.current = { held: null, sent: false, fileId: null }
    setPicked(null)
    setMessage(null)
    setPhase('idle')
  }

  async function pickedFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setMessage(null)
    state.current = { held: null, sent: false, fileId: null }
    const type = videoTypeOf(file)
    setPhase('checking')
    const seconds = type ? await readVideoSeconds(file) : null
    const problem = videoProblem({ type, size: file.size, seconds })
    if (problem) {
      setPicked(null)
      setMessage(problem)
      setPhase('idle')
      return
    }
    if (seconds === null) {
      // Not a dead end: the owner checks the length and may send it; the backend still caps the size
      setPicked({ file, type: type!, seconds: null })
      setPhase('unknown-length')
      return
    }
    const next = { file, type: type!, seconds }
    setPicked(next)
    await send(next)
  }

  /** A video recorded in the app: checked like a picked one (the length the backend takes), then sent. */
  async function recordedVideo(r: Recorded) {
    setRecording(false)
    setMessage(null)
    state.current = { held: null, sent: false, fileId: null }
    const type = videoTypeOf({ type: r.type })
    const problem = videoProblem({ type, size: r.blob.size, seconds: r.seconds })
    if (problem) {
      setMessage(problem)
      return
    }
    const next = { file: r.blob, type: type!, seconds: r.seconds, fromCamera: true }
    setPicked(next)
    await send(next)
  }

  async function send(p: Picked) {
    const controller = new AbortController()
    abort.current = controller
    setMessage(null)
    const st = state.current
    try {
      if (!st.fileId) {
        if (!st.sent) {
          setPhase('sending')
          setProgress(0)
          if (!st.held || !linkUsable(st.held, Date.now())) {
            const link = await videoApi.start(p.file.size, p.type, p.seconds === null ? null : sentSeconds(p.seconds))
            st.held = hold(link, Date.now())
          }
          try {
            await videoApi.send(st.held.link, p.file, setProgress, controller.signal)
          } catch (e) {
            if (st.held && !(e instanceof DOMException)) {
              if (afterSendFailure(e, st.held.failures) === 'new-link') st.held = null
              else st.held.failures++
            }
            throw e
          }
          st.sent = true
        }
        setPhase('saving')
        try {
          st.fileId = (await videoApi.complete(st.held!.link.uploadId)).id
          if (controller.signal.aborted) return   // the owner left meanwhile: nothing is set on the shop
        } catch (e) {
          const next = afterCompleteFailure(e)
          if (next === 'start-over') state.current = { held: null, sent: false, fileId: null }
          else if (next === 'send-again') st.sent = false
          throw e
        }
      }
      setPhase('saving')
      await save(st.fileId!, controller.signal, p.fromCamera)
      state.current = { held: null, sent: false, fileId: null }
      setPicked(null)
      setReplacing(false)
      setPhase('idle')
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setPhase('failed')
        setMessage(t('shop.videoUploadCancelled'))
        return
      }
      setMessage(videoErrorText(e, kirana))
      if (isApiError(e, 'UPLOAD_GONE')) {
        // The completed video expired before it was saved on the salon: Try again sends it again from the start
        state.current = { held: null, sent: false, fileId: null }
        setPhase('failed')
      } else if (isApiError(e, 'SHOP_CHANGED')) {
        // Already reloaded and tried once more (RegisterPhotos): only a reload helps now
        setPhase('blocked')
      } else if (refusedForGood(e) || afterCompleteFailure(e) === 'pick-again') {
        reset()
        setMessage(videoErrorText(e, kirana))
      } else {
        setPhase('failed')
      }
    } finally {
      if (abort.current === controller) abort.current = null
    }
  }

  const showPickers = !fileId || replacing
  const percent = Math.round(progress * 100)
  const spoken =
    phase === 'checking'
      ? t('shop.videoChecking')
      : phase === 'sending'
        ? t('shop.videoUploadingSpoken', { percent: Math.floor(percent / 10) * 10 })
        : phase === 'saving'
          ? t('shop.videoSaving')
          : ''
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <p ref={titleRef} tabIndex={-1} className="font-medium outline-none">{live ? t('sign.videoTitle') : t(kirana ? 'shop.videoTitleKirana' : 'shop.videoTitle')}</p>
        {!live && (
          <p className="text-sm text-muted">
            {t('shop.videoLengthNote', { min: VIDEO_MIN_SECONDS, max: VIDEO_MAX_SECONDS })}
          </p>
        )}
      </div>
      {fileId && !replacing && (
        <>
          <Preview fileId={fileId} kirana={kirana} />
          <Button variant="secondary" onClick={() => setReplacing(true)}>
            {t('shop.videoReplace')}
          </Button>
        </>
      )}
      {showPickers && live && (
        <>
          <div className="flex items-start gap-3 rounded-2xl border border-brand/45 bg-surface p-4">
            <svg viewBox="0 0 24 24" className="mt-0.5 h-6 w-6 shrink-0 text-link" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            <div className="min-w-0">
              <p className="font-semibold">{t('sign.videoOnlyUs')}</p>
              <p className="mt-0.5 text-sm text-muted">{t('sign.videoWhy')}</p>
            </div>
          </div>
          <ol className="flex flex-col gap-2">
            {['sign.video1', 'sign.video2', 'sign.video3'].map((k, i) => (
              <li key={k} className="flex items-center gap-3">
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-raised font-semibold text-link">
                  {i + 1}
                </span>
                <span className="min-w-0">{t(k)}</span>
              </li>
            ))}
          </ol>
          <p className="text-sm">{t('sign.videoLength', { min: VIDEO_KEEP_FROM, max: VIDEO_MAX_SECONDS })}</p>
          <p className="text-sm text-muted">{t('shop.videoHowSteady')}</p>
          <p className="text-sm text-muted">{t('shop.videoHowFaces')}</p>
          <Button variant={fileId ? 'secondary' : 'primary'} disabled={busy} onClick={() => setRecording(true)}>
            {t('sign.videoStart')}
          </Button>
          {fileId && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                reset()
                setReplacing(false)
              }}
            >
              {t('shop.videoKeepCurrent')}
            </Button>
          )}
        </>
      )}
      {recording && (
        <LiveVideo
          onKeep={(r) => {
            void recordedVideo(r)
            window.setTimeout(() => titleRef.current?.focus(), 0)
          }}
          onClose={(why) => {
            setRecording(false)
            if (why) setTrouble(why)
            // The camera is gone: focus goes to this video's title, not to the page's top
            else window.setTimeout(() => titleRef.current?.focus(), 0)
          }}
        />
      )}
      <CameraTroubleSheet trouble={trouble} onRetry={() => setRecording(true)} onClose={() => setTrouble(null)} />
      {showPickers && !live && (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>{t('shop.videoHowSideways')}</li>
            <li>{t(kirana ? 'shop.videoHowOutsideKirana' : 'shop.videoHowOutside')}</li>
            <li>{t(kirana ? 'shop.videoHowInsideKirana' : 'shop.videoHowInside')}</li>
            <li>{t('shop.videoHowSteady')}</li>
            <li>{t('shop.videoHowFaces')}</li>
          </ol>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => recordInput.current?.click()}>
              {t('shop.videoRecord')}
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => galleryInput.current?.click()}>
              {t('shop.videoChooseFromGallery')}
            </Button>
          </div>
          <input ref={recordInput} type="file" accept="video/*" capture="environment" className="hidden" tabIndex={-1} aria-label={t('shop.videoRecord')} onChange={pickedFile} disabled={busy} />
          <input ref={galleryInput} type="file" accept="video/*" className="hidden" tabIndex={-1} aria-label={t('shop.videoChooseFromGalleryLabel')} onChange={pickedFile} disabled={busy} />
          {fileId && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                reset()
                setReplacing(false)
              }}
            >
              {t('shop.videoKeepCurrent')}
            </Button>
          )}
        </>
      )}
      <p role="status" aria-live="polite" className="sr-only">
        {spoken}
      </p>
      {phase === 'checking' && <p aria-hidden className="text-sm text-muted">{t('shop.videoChecking')}</p>}
      {phase === 'unknown-length' && picked && (
        <div className="flex flex-col gap-2">
          <Banner tone="warn">{lengthUnknown()}</Banner>
          <Button onClick={() => void send(picked)}>{t('shop.videoUploadAnyway')}</Button>
        </div>
      )}
      {phase === 'sending' && (
        <div className="flex flex-col gap-2">
          <div
            role="progressbar"
            aria-label={t('shop.videoUploadingLabel')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2 w-full overflow-hidden rounded-full bg-line"
          >
            <div className="h-full bg-brand transition-[width]" style={{ width: `${percent}%` }} />
          </div>
          <p aria-hidden className="text-sm text-muted">{t('shop.videoUploadingProgress', { percent })}</p>
          <Button variant="secondary" onClick={() => abort.current?.abort()}>
            {t('common.cancel')}
          </Button>
        </div>
      )}
      {phase === 'saving' && <p aria-hidden className="text-sm text-muted">{t('shop.videoSaving')}</p>}
      {message && <Banner tone={phase === 'blocked' ? 'warn' : 'bad'}>{message}</Banner>}
      {phase === 'failed' && picked && <Button onClick={() => void send(picked)}>{t('common.retry')}</Button>}
    </Card>
  )
}

/**
 * The saved video. Its link lasts 5 minutes and a new one is read every 4, but the player keeps the address it loaded
 * (changing it would stop a video being watched); it takes the newest link only before it loaded, or once after an
 * error (a link that ran out), then says to reload.
 */
function Preview({ fileId, kirana = false }: { fileId: string; kirana?: boolean }) {
  const t = useT()
  const link = useVideoLink(fileId)
  const [src, setSrc] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [retried, setRetried] = useState(false)
  const [broken, setBroken] = useState(false)
  const latest = link.data?.url ?? null

  useEffect(() => {
    if (latest && !loaded) setSrc(latest)
  }, [latest, loaded])

  async function failed() {
    if (retried) {
      setBroken(true)
      return
    }
    setRetried(true)
    setLoaded(false)
    const fresh = await link.refetch()
    if (fresh.data?.url) setSrc(fresh.data.url)
    else setBroken(true)
  }

  if (broken) return <Banner tone="bad">{t('shop.videoCantPlay')}</Banner>
  if (!src) return <p className="text-sm text-muted">{t('shop.videoSaved')}</p>
  return (
    <video
      key={retried ? 'retry' : 'first'}
      src={src}
      controls
      playsInline
      preload="metadata"
      aria-label={t(kirana ? 'shop.videoYoursKirana' : 'shop.videoYours')}
      className="aspect-video w-full rounded-xl bg-scrim/20"
      onLoadedMetadata={() => setLoaded(true)}
      onError={() => void failed()}
    />
  )
}
