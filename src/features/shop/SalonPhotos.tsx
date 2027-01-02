import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { explain, isApiError, messageOf } from '../../api/errors'
import { shopApi, shopKeys, useMyPhotos, useShop } from '../../api/shop'
import type { PhotoKind, Shop, ShopPhoto } from '../../api/types'
import { CameraTroubleSheet, LiveCamera, type CameraTrouble } from '../../components/LiveCamera'
import { STEP_BACK } from '../../components/movements'
import { Banner, Button, Card, ErrorState, Page, Sheet } from '../../components/ui'
import { useT } from '../../i18n'
import { backTo } from '../../lib/nav'
import { useLeaveGuard } from '../../lib/leaveGuard'
import { useSession } from '../../store/session'
import { INSIDE_MAX, INSIDE_MIN } from './insidePhotos'
import { photoOutbox, usePhotoJobs, type PhotoJob } from './photoOutbox'
import { photoReasonText } from './photoReasons'
import { RecheckWaiting } from './RecheckWaiting'
import { cameFrom, SentBack, Steps } from './Register'
import { LiveOnly, SalonExamples } from './SalonExamples'
import { SalonVideo } from './SalonVideo'
import { shopAsk } from './TeamReasons'

/** The photos step's parts, one at a time while signing up (4.04b, 4.05, 4.10, 4.13). */
export const PARTS = ['owner', 'front', 'inside', 'video'] as const
export type Part = (typeof PARTS)[number]
const IDEAS = ['sign.ideaChairs', 'sign.ideaWash', 'sign.ideaWait', 'sign.ideaRoom']

/** What is done of each part: the backend's photos, or one taken and still on its way (it counts: only Send waits). One that failed doesn't count: it is still to be taken or sent again. */
export function partsDone(shop: Pick<Shop, 'ownerPhotoFileId' | 'shopPhotoFileId' | 'shopVideoFileId'>, inside: number, jobs: Pick<PhotoJob, 'kind' | 'replaces' | 'state'>[]) {
  return {
    owner: Boolean(shop.ownerPhotoFileId) || jobs.some((j) => j.kind === 'OWNER' && j.state !== 'failed'),
    front: Boolean(shop.shopPhotoFileId) || jobs.some((j) => j.kind === 'FRONT' && j.state !== 'failed'),
    inside: inside + jobs.filter((j) => j.kind === 'INSIDE' && !j.replaces && j.state !== 'failed').length >= INSIDE_MIN,
    video: Boolean(shop.shopVideoFileId),
  }
}

/** The part to open: the one asked for, else the first not done (coming back opens at the same step). */
export function partToOpen(asked: string | null, done: Record<Part, boolean>): Part {
  if (asked && (PARTS as readonly string[]).includes(asked)) return asked as Part
  return PARTS.find((p) => !done[p]) ?? 'video'
}

interface Shot {
  kind: PhotoKind
  /** An inside photo taken again (or a sent-back one); null: a new one. */
  replaces: string | null
  idea?: string
}

/**
 * Registration step 2 for a salon, and the Salon tab's "Photos and video" (edit, 4.23). Every photo is taken with the
 * app's own camera, after its good and bad examples; the phone checks it for dark and shaky at once. A photo our team
 * sent back shows its reason and the camera, the rest stays as it is.
 */
export function SalonRegisterPhotos({ edit = false }: { edit?: boolean }) {
  const t = useT()
  const qc = useQueryClient()
  const userId = useSession((s) => s.user?.id ?? null)
  // Opening the step looks again for photos left on the phone (the start may have had no internet); safe to repeat
  useEffect(() => {
    if (userId) void photoOutbox.resume(qc, userId)
  }, [qc, userId])
  const navigate = useNavigate()
  const location = useLocation()
  const shop = useShop()
  const photos = useMyPhotos()
  const jobs = usePhotoJobs()
  const params = new URLSearchParams(location.search)
  const fromReview = !edit && params.get('from') === 'review'
  const [shot, setShot] = useState<Shot | null>(null)
  const [trouble, setTrouble] = useState<CameraTrouble | null>(null)
  const [lastShot, setLastShot] = useState<Shot | null>(null)
  const [videoBusy, setVideoBusy] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)

  const list = photos.data?.photos ?? []
  const inside = list.filter((p) => p.kind === 'INSIDE')
  const done = partsDone(shop, inside.length, jobs)
  const part = partToOpen(params.get('part'), done)
  const busy = jobs.some((j) => j.state !== 'failed') || videoBusy
  const leaveWarning = videoBusy ? t('register.leaveDuringVideo') : busy ? t('register.leaveDuringPhoto') : null
  useLeaveGuard(Boolean(leaveWarning), leaveWarning ?? '')
  useEffect(() => {
    if (!leaveWarning) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = leaveWarning
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [leaveWarning])

  // Opened without a part (coming back, a step pill): the first part not done is written into the address once, so a
  // photo just taken doesn't move the page on by itself
  const asked = params.get('part')
  useEffect(() => {
    if (edit || asked) return
    navigate(`/register/photos?part=${part}${fromReview ? '&from=review' : ''}`, { replace: true })
  }, [edit, asked, part, fromReview, navigate])

  useEffect(() => {
    if (!edit) heading.current?.focus()
  }, [part, edit])

  function go(p: Part | 'next') {
    const at = PARTS.indexOf(part)
    if (p === 'next') {
      if (fromReview) return backTo(navigate, '/register/review')
      if (at === PARTS.length - 1) return navigate('/register/services')
      p = PARTS[at + 1]
    }
    navigate(`/register/photos?part=${p}`)
  }

  /** What opened the camera, so focus goes back there when it closes (a screen reader would start again at the top). */
  const opener = useRef<{ el: HTMLElement | null; section: Element | null }>({ el: null, section: null })
  /** "Try again" on the camera's trouble sheet closes the sheet and opens the camera again: focus stays with the camera. */
  const reopening = useRef(false)
  function open(s: Shot) {
    const el = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null
    opener.current = { el, section: el?.closest('section') ?? null }
    setLastShot(s)
    setShot(s)
  }
  /**
   * The camera has closed: focus goes to what opened it, or, when that is gone (the photo is taken: the button became a
   * picture), to the heading of the step or of its section.
   */
  function backToStep(kept = false) {
    const { el, section } = opener.current
    window.setTimeout(() => {
      if (reopening.current) {
        reopening.current = false
        return
      }
      // A photo was kept: the heading, which a screen reader reads before the new picture; else what opened the camera
      const head = (section?.isConnected ? section.querySelector<HTMLElement>('h2') : null) ?? heading.current
      const target = kept ? head : el?.isConnected ? el : head
      target?.focus()
    }, 0)
  }

  /** The salon video, after any photo save under way (each needs the version the last left). */
  async function setVideo(fileId: string, signal: AbortSignal, fromCamera?: boolean) {
    const attempt = async () => {
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
      const latest = qc.getQueryData<Shop>(shopKeys.mine) ?? shop
      qc.setQueryData(shopKeys.mine, await shopApi.setVideo(latest.version, fileId, fromCamera))
    }
    try {
      await attempt()
    } catch (e) {
      if (!isApiError(e, 'SHOP_CHANGED')) throw e
      await qc.refetchQueries({ queryKey: shopKeys.mine, exact: true })
      await attempt()
    }
  }

  const waiting = jobs.some((j) => j.state === 'waiting')
  const sections: Record<Part, React.ReactNode> = {
    owner: <OneShot kind="OWNER" photo={list.find((p) => p.kind === 'OWNER')} fileId={shop.ownerPhotoFileId} jobs={jobs} edit={edit} onCamera={open} headingRef={!edit ? heading : undefined} />,
    front: <OneShot kind="FRONT" photo={list.find((p) => p.kind === 'FRONT')} fileId={shop.shopPhotoFileId} jobs={jobs} edit={edit} onCamera={open} headingRef={!edit ? heading : undefined} />,
    inside: <Inside photos={inside} jobs={jobs} edit={edit} everApproved={Boolean(shop.addressLocked)} onCamera={open} headingRef={!edit ? heading : undefined} />,
    video: (
      <section className="flex flex-col gap-3" aria-labelledby={!edit ? 'part-video' : undefined}>
        {!edit && (
          <h2 id="part-video" ref={heading} tabIndex={-1} className="font-display text-xl leading-snug font-semibold outline-none">
            {t('sign.videoTitle')}
          </h2>
        )}
        <SalonVideo fileId={shop.shopVideoFileId ?? null} save={setVideo} onBusy={setVideoBusy} live />
      </section>
    ),
  }

  return (
    <Page back={edit ? cameFrom(location, '/setup') : part === 'owner' ? (fromReview ? '/register/review' : '/register') : `/register/photos?part=${PARTS[PARTS.indexOf(part) - 1]}`} title={t('register.photosVideoTitle')} leaveWarning={leaveWarning}>
      {!edit && <Steps at={2} leaveWarning={leaveWarning} />}
      {!edit && shopAsk(shop) && <SentBack ask={shopAsk(shop)!} shop={shop} />}
      {edit && shop.status === 'APPROVED' && <Banner tone="info">{t('sign.newChecked')}</Banner>}
      {edit && <RecheckWaiting />}
      {waiting && <Banner tone="warn">{t('sign.upWait')}</Banner>}
      {photos.isError && !photos.data ? (
        <ErrorState message={messageOf(photos.error)} onRetry={() => photos.refetch()} />
      ) : edit ? (
        PARTS.map((p) => <Card key={p} className="flex flex-col gap-3">{sections[p]}</Card>)
      ) : (
        <>
          {sections[part]}
          {part === 'inside' && !done.inside ? (
            // The camera's button is the one to tap now; Continue comes with the first photo
            <p role="status" className="text-center text-muted">
              {t('sign.atLeast1')}
            </p>
          ) : (
            done[part] && (
              <Button disabled={part === 'video' && videoBusy} onClick={() => go('next')}>
                {fromReview ? t('register.backToReview') : part === 'video' ? t('common.continue') : t('register.saveAndContinue')}
              </Button>
            )
          )}
        </>
      )}
      {shot && (
        <LiveCamera
          title={t(shot.kind === 'OWNER' ? 'register.yourPhoto' : shot.kind === 'FRONT' ? 'sign.frontTitle' : 'sign.insideTitle')}
          line={t(shot.kind === 'OWNER' ? 'sign.selfieFit' : shot.kind === 'FRONT' ? 'sign.fitBoard' : (shot.idea ?? 'sign.ideaChairs'))}
          facing={shot.kind === 'OWNER' ? 'user' : 'environment'}
          check={shot.kind === 'FRONT' ? t('sign.goodCheck') : undefined}
          darkText={shot.kind === 'OWNER' ? { title: t('sign.badDark'), fix: t('sign.faceDark') } : { title: t('sign.darkTitle'), fix: t('sign.darkFix') }}
          onKeep={(taken) => {
            setShot(null)
            photoOutbox.add(qc, shot.kind, taken.blob, taken.url, shot.replaces)
            backToStep(true)
          }}
          onClose={(why) => {
            setShot(null)
            if (why) setTrouble(why)
            else backToStep()
          }}
        />
      )}
      <CameraTroubleSheet trouble={trouble} onRetry={() => {
          if (!lastShot) return
          reopening.current = true
          setShot(lastShot)
        }} onClose={() => { setTrouble(null); backToStep() }} />
    </Page>
  )
}

/** "Photo 2 of 3. Saved on this phone": which photo, and its state, for a screen reader. */
export function tileLabel(which: string, state: string | null): string {
  return state ? `${which}. ${state}` : which
}

/** A photo's picture, with a tag at the bottom ("Shown first", "Saved on this phone", "Being checked"). */
function Tile({ url, tag, bad = false, alt }: { url: string; tag?: string | null; bad?: boolean; alt: string }) {
  return (
    <span className={`relative block aspect-square min-w-0 overflow-hidden rounded-2xl ${bad ? 'ring-[3px] ring-bad' : 'ring-1 ring-line'}`}>
      <img src={url} alt={alt} className="absolute inset-0 h-full w-full object-cover" />
      {tag && <span className="absolute inset-x-2 bottom-2 rounded-lg bg-scrim/85 px-2 py-1 text-center text-xs leading-tight font-semibold text-white">{tag}</span>}
    </span>
  )
}

/** A photo our team sent back: its reasons and how to fix each, with the camera one tap away (4.19, 4.19b). */
function Fix({ photo, onCamera }: { photo: ShopPhoto; onCamera: () => void }) {
  const t = useT()
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-bad/40 bg-bad/10 p-3">
      <div className="flex items-start gap-3">
        <span className="w-20 shrink-0">
          <Tile url={photo.url} bad alt={t('sign.managePhoto')} />
        </span>
        <ul className="flex min-w-0 flex-col gap-1 text-sm">
          {photo.reasons.map((r) => {
            const w = photoReasonText(photo.kind, r)
            return (
              <li key={r}>
                {w.title && <span className="block font-semibold">{w.title}</span>}
                <span>{w.fix}</span>
              </li>
            )
          })}
        </ul>
      </div>
      <Button onClick={onCamera}>{t('sign.takeAgain')}</Button>
    </div>
  )
}

/** A failed or waiting photo still on this phone: try again, or take it back. */
function JobLine({ job }: { job: PhotoJob }) {
  const t = useT()
  if (job.state !== 'failed') return null
  return (
    <div className="flex flex-col gap-2">
      <Banner tone="bad">{job.error ?? t('sign.photoFailed')}</Banner>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => photoOutbox.retry(job.key)}>
          {t('common.retry')}
        </Button>
        <Button variant="ghost" onClick={() => photoOutbox.drop(job.key)}>
          {t('sign.remove')}
        </Button>
      </div>
    </div>
  )
}

/** The owner's photo (4.04b; only our team sees it) or the front (4.05). */
function OneShot({
  kind,
  photo,
  fileId,
  jobs,
  edit,
  onCamera,
  headingRef,
}: {
  kind: 'OWNER' | 'FRONT'
  photo: ShopPhoto | undefined
  fileId: string | null
  jobs: PhotoJob[]
  edit: boolean
  onCamera: (s: Shot) => void
  headingRef?: React.Ref<HTMLHeadingElement>
}) {
  const t = useT()
  const job = jobs.filter((j) => j.kind === kind).at(-1)
  const owner = kind === 'OWNER'
  const url = job?.url ?? (photo && photo.id === fileId ? photo.url : null)
  const tag = job ? (job.state === 'waiting' ? t('sign.savedPhone') : null) : edit && photo?.state === 'CHECKING' ? t('sign.checking') : null
  const camera = () => onCamera({ kind, replaces: null })
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="font-display text-xl leading-snug font-semibold outline-none">
          {owner ? t('register.yourPhoto') : t('sign.frontTitle')}
        </h2>
        <p className="mt-1 text-sm text-muted">{owner ? t('register.yourPhotoHint') : t('sign.frontHint')}</p>
      </div>
      {!job && photo?.state === 'SENT_BACK' ? (
        <Fix photo={photo} onCamera={camera} />
      ) : url ? (
        <>
          <span className={owner ? 'mx-auto w-48' : 'w-full'}>
            <Tile url={url} tag={tag} alt={owner ? t('register.yourPhoto') : t('sign.frontTitle')} />
          </span>
          {job && <JobLine job={job} />}
          <Button variant="secondary" onClick={camera}>
            {t('sign.takeAgain')}
          </Button>
        </>
      ) : fileId && !photo ? (
        <p className="text-sm text-muted">…</p>
      ) : (
        <>
          <SalonExamples kind={owner ? 'face' : 'front'} />
          <LiveOnly />
          <Button onClick={camera}>{t('sign.openCamera')}</Button>
        </>
      )}
    </section>
  )
}

/** The inside photos (4.10, 4.10b, 4.11): 1 to 3, the first shown first; tap one to show it first, take it again or remove it. */
function Inside({
  photos,
  jobs,
  edit,
  everApproved,
  onCamera,
  headingRef,
}: {
  photos: ShopPhoto[]
  jobs: PhotoJob[]
  edit: boolean
  everApproved: boolean
  onCamera: (s: Shot) => void
  headingRef?: React.Ref<HTMLHeadingElement>
}) {
  const t = useT()
  const qc = useQueryClient()
  const [managing, setManaging] = useState<ShopPhoto | null>(null)
  const [arranging, setArranging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fresh = jobs.filter((j) => j.kind === 'INSIDE' && !j.replaces)
  const going = fresh.filter((j) => j.state !== 'failed')
  const count = photos.length + going.length
  const total = photos.length + fresh.length
  const sentBack = photos.filter((p) => p.state === 'SENT_BACK' && !jobs.some((j) => j.replaces === p.id))
  // A salon from before the limit of 3 may have more: they all stay, and there is no box to add another
  const empties = Math.max(0, INSIDE_MAX - total)

  async function arrange(next: (ids: string[]) => string[]) {
    setArranging(true)
    setError(null)
    try {
      await photoOutbox.arrange(qc, next)
      setManaging(null)
    } catch (e) {
      setError(explain(e))
    } finally {
      setArranging(false)
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="font-display text-xl leading-snug font-semibold outline-none">
          {t('sign.insideTitle')}
        </h2>
        <p className="mt-1 text-sm text-muted">{t('sign.insideHint')}</p>
      </div>
      {count > INSIDE_MAX ? (
        <div>
          <p className="font-semibold">{t('page.photos', { count })}</p>
          <p className="text-sm text-muted">{t('sign.insideFirst3')}</p>
        </div>
      ) : (
        count > 0 && <p className="font-semibold text-good">{t('sign.insideCount', { count })}</p>
      )}
      {sentBack.map((p) => (
        <Fix key={p.id} photo={p} onCamera={() => onCamera({ kind: 'INSIDE', replaces: p.id })} />
      ))}
      <div role="group" aria-label={t('sign.insideTitle')} className="grid grid-cols-2 gap-3">
        {photos.map((p, i) => {
          const replacing = jobs.find((j) => j.replaces === p.id)
          const tag = replacing ? (replacing.state === 'waiting' ? t('sign.savedPhone') : null) : i === 0 ? t('sign.firstShown') : edit && p.state === 'CHECKING' ? t('sign.checking') : null
          // What a screen reader says: which photo it is, and what is going on with it
          const state = replacing ? (replacing.state === 'failed' ? t('sign.photoFailed') : replacing.state === 'waiting' ? t('sign.savedPhone') : t('sign.tileSending')) : p.state === 'SENT_BACK' ? t('sign.takeAgain') : tag
          return (
            <button key={p.id} type="button" aria-label={tileLabel(t('sign.photoOf', { n: i + 1, count: total }), state)} className="block min-w-0 rounded-2xl text-left" onClick={() => setManaging(p)}>
              <Tile url={replacing?.url ?? p.url} tag={tag} bad={p.state === 'SENT_BACK' && !replacing} alt="" />
            </button>
          )
        })}
        {fresh.map((j, k) => {
          const state = j.state === 'waiting' ? t('sign.savedPhone') : j.state === 'failed' ? t('sign.photoFailed') : t('sign.tileSending')
          return <Tile key={j.key} url={j.url} tag={j.state === 'waiting' ? t('sign.savedPhone') : j.state === 'failed' ? t('sign.photoFailed') : null} alt={tileLabel(t('sign.photoOf', { n: photos.length + k + 1, count: total }), state)} />
        })}
        {empties > 0 &&
          Array.from({ length: empties }, (_, k) => {
            const idea = IDEAS[(count + k) % IDEAS.length]
            return (
              <button
                key={`empty${k}`}
                type="button"
                onClick={() => onCamera({ kind: 'INSIDE', replaces: null, idea })}
                className="relative flex aspect-square min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed border-edge bg-surface p-2 text-center text-sm"
              >
                <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-full bg-raised text-link">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                    <circle cx="12" cy="13" r="3.5" />
                  </svg>
                </span>
                <span className="max-w-full leading-tight [overflow-wrap:anywhere]">{t(idea)}</span>
              </button>
            )
          })}
      </div>
      {fresh.map((j) => (
        <JobLine key={j.key} job={j} />
      ))}
      {count === 0 && <SalonExamples kind="inside" />}
      <LiveOnly />
      <Sheet stepBack={STEP_BACK} open={managing !== null} title={t('sign.managePhoto')} onClose={() => !arranging && setManaging(null)}>
        {managing && (
          <div className="flex flex-col gap-2">
            <img src={managing.url} alt="" className="mb-2 aspect-[4/3] w-full rounded-2xl object-cover" />
            {photos[0]?.id !== managing.id && (
              <Button variant="secondary" busy={arranging} onClick={() => void arrange((ids) => [managing.id, ...ids.filter((x) => x !== managing.id)])}>
                {t('sign.makeFirst')}
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={arranging}
              onClick={() => {
                const p = managing
                setManaging(null)
                onCamera({ kind: 'INSIDE', replaces: p.id })
              }}
            >
              {t('sign.takeAgain')}
            </Button>
            {/* A live salon keeps 1 (the backend refuses none) */}
            {!(everApproved && photos.length <= INSIDE_MIN) && (
              <Button variant="danger" busy={arranging} onClick={() => void arrange((ids) => ids.filter((x) => x !== managing.id))}>
                {t('sign.remove')}
              </Button>
            )}
            {error && <Banner tone="bad">{error}</Banner>}
          </div>
        )}
      </Sheet>
    </section>
  )
}
