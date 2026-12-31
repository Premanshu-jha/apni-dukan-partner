import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { isApiError, messageOf } from '../../api/errors'
import { useServices } from '../../api/salon'
import { useWorkPhotos, workApi, workKey, type WorkPhoto, type WorkPhotos } from '../../api/salonPage'
import { useShop } from '../../api/shop'
import type { ServiceItem } from '../../api/types'
import { LineIcon } from '../../components/LineIcon'
import { photoFormatText } from '../../components/PhotoPicker'
import { DIM_ONLY, STEP_BACK } from '../../components/movements'
import { Button, ErrorState, Loading, Note, Page, Pair, Sheet } from '../../components/ui'
import { useT } from '../../i18n'
import { shrinkPhoto } from '../../lib/image'
import { forChildren, serviceName } from '../../lib/serviceName'
import { goBack } from '../../lib/nav'
import { useFocusNext } from '../../lib/focus'
import { useOnline } from '../../lib/useOnline'
import { useSaidOnce, WriteToTeam } from './GoodToKnow'
import { readyPhoto } from '../../components/motion/PhotoGrow'
import { growFrom, useGrownPhoto, useReturningPhoto } from './growing'
import { HUB, Lead, NotSaved, ServiceTiles, Tick } from './parts'
import { backAgain, forgetTrouble, rememberTrouble } from './workTrouble'
import { useWorkBatch, useWorkDraft, useWorkJobs, workDraft, workOutbox, type WorkJob } from './workOutbox'
import { explainCheck, photoRefused } from './words'
import bob from './examples/bob.svg'
import bun from './examples/bun.svg'
import mehendi from './examples/mehendi.svg'

const WORK = `${HUB}/work`
const USABLE = ['image/jpeg', 'image/png']

/**
 * "Our work" (P7d): up to 12 photos, each with a service. Added in steps of their own address, so the phone's Back goes one
 * photo back and loses nothing: `?step=1…` which service, `?step=ready` look once more, tick and send; `?photo=<id>` one of
 * them, large.
 */
export function WorkPage() {
  const t = useT()
  const shop = useShop()
  const [params] = useSearchParams()
  const work = useWorkPhotos(true, shop.status === 'APPROVED')
  const services = useServices()
  const draft = useWorkDraft()
  const step = params.get('step')
  const at = Number(step)
  // Steps of one screen: its title doesn't take the focus again, so the list says where she is now (the other steps do it themselves)
  const photo = params.get('photo')
  const here = step ?? photo
  const before = useRef<{ here: string | null; photo: string | null } | null>(null)
  useEffect(() => {
    const was = before.current
    before.current = { here, photo }
    if (!was || was.here === null || here !== null) return
    if (document.activeElement && document.activeElement !== document.body) return
    ;(document.getElementById(`photo-${was.photo}`) ?? document.getElementById('work-top'))?.focus()
  }, [here, photo])
  if (!work.data || !services.data) {
    const failed = work.isError ? work : services.isError ? services : null
    return (
      <Page back={HUB} title={t('page.ourWork')}>
        {failed || work.data === null ? (
          <ErrorState message={failed ? messageOf(failed.error) : t('page.loadFailed')} onRetry={() => void Promise.all([work.refetch(), services.refetch()])} />
        ) : (
          <Loading />
        )}
      </Page>
    )
  }
  // Nobody under 18 is shown, so no photo can be of a kids' haircut
  const active = services.data.filter((s) => s.active && !forChildren(s.name))
  const noKids = services.data.find((s) => s.active && forChildren(s.name))?.name ?? null
  // An address without its photos (a reload, sent meanwhile): the page itself
  if (step === 'ready' && draft.length > 0 && draft.every((d) => d.serviceId)) return <Ready services={services.data} />
  if (Number.isInteger(at) && at >= 1 && at <= draft.length) return <WhichService key={at} at={at - 1} services={active} noKids={noKids} />
  const open = work.data.photos.find((p) => p.id === params.get('photo'))
  if (open?.url && (open.state === 'ON' || open.state === 'CHECKING')) return <Large photo={open} services={services.data} active={active} noKids={noKids} first={firstOn(work.data) === open.id} />
  return <WorkList work={work.data} services={services.data} active={active} noKids={noKids} stale={work.isError} />
}

/** The one customers see first. */
const firstOn = (w: WorkPhotos) => w.photos.find((p) => p.state === 'ON')?.id

function useSteps() {
  const navigate = useNavigate()
  const location = useLocation()
  const depth = (location.state as { depth?: number } | null)?.depth ?? 0
  return {
    go: (query: string) => navigate(`${WORK}?${query}`, { state: { depth: depth + 1 } }),
    /** One step back: the entry before, or the list when this one was opened by its address */
    back: () => (depth > 0 ? navigate(-1) : navigate(WORK, { replace: true })),
    /** All the way to the list, so Back there doesn't go through the steps again */
    list: () => (depth > 0 ? navigate(-depth) : navigate(WORK, { replace: true })),
  }
}

/** A photo on her page: square, its service on it, and what is happening to it. */
function Tile({ id, url, service, mark, dim = false, label, onTap }: { id?: string; url: string; service: string; mark?: ReactNode; dim?: boolean; label: string; onTap?: (tile: HTMLElement) => void }) {
  const inner = (
    <>
      <img src={url} alt="" className={`h-full w-full object-cover ${dim ? 'opacity-55' : ''}`} />
      {mark && <span className="absolute inset-x-1 top-1 flex min-h-6 items-center justify-center gap-1 rounded-lg bg-scrim/85 px-1 py-0.5 text-center text-[0.8125rem] leading-tight font-semibold text-ink">{mark}</span>}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-scrim via-scrim/70 to-transparent px-1.5 pt-5 pb-1.5 text-left text-[0.8125rem] leading-tight font-semibold break-words text-ink">{service.replaceAll('-', '\u2011')}</span>
    </>
  )
  const look = 'relative block aspect-square w-full overflow-hidden rounded-xl border'
  return onTap ? (
    <button id={id} type="button" aria-label={label} onPointerDown={(e) => readyPhoto(e.currentTarget.querySelector('img'))} onClick={(e) => onTap(e.currentTarget)} className={`${look} border-edge`}>
      {inner}
    </button>
  ) : (
    <div role="img" aria-label={label} className={`${look} border-line`}>
      {inner}
    </div>
  )
}

function WorkList({ work, services, active, noKids, stale }: { work: WorkPhotos; services: ServiceItem[]; active: ServiceItem[]; noKids: string | null; stale: boolean }) {
  const t = useT()
  const navigate = useNavigate()
  const shop = useShop()
  const online = useOnline()
  const steps = useSteps()
  const jobs = useWorkJobs()
  const batch = useWorkBatch()
  const draft = useWorkDraft()
  const focusNext = useFocusNext()
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const name = (id: string) => serviceName(services.find((s) => s.id === id)?.name ?? '')
  // Looked at and put back since this phone last saw it hidden or refused
  const [back, setBack] = useState<string[]>(() => backAgain(shop.id, work.photos))
  useEffect(() => {
    rememberTrouble(shop.id, work.photos)
    setBack(backAgain(shop.id, work.photos))
  }, [shop.id, work.photos])

  const going = jobs.filter((j) => j.state !== 'failed')
  const failed = jobs.filter((j) => j.state === 'failed')
  const waiting = going.length > 0 && going.every((j) => j.state === 'waiting')
  const count = work.photos.length + jobs.length
  const room = Math.max(0, work.max - count - draft.length)
  const trouble = work.photos.filter((p) => p.state === 'HIDDEN' || p.state === 'REFUSED')
  const fine = work.photos.filter((p) => p.state === 'ON' || p.state === 'CHECKING')
  const first = firstOn(work)
  useReturningPhoto()

  async function picked(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    if (!files.length) return
    setAdding(false)
    setBusy(true)
    setProblem(null)
    try {
      const chosen = []
      let unusable = false
      for (const file of files.slice(0, room)) {
        const small = file.type && !file.type.startsWith('image/') ? null : await shrinkPhoto(file)
        // The phone couldn't redraw it as a JPEG, and the backend doesn't take it as it is
        if (!small || (small === file && !USABLE.includes(file.type))) {
          unusable = true
          continue
        }
        chosen.push({ key: crypto.randomUUID(), blob: small, url: URL.createObjectURL(small), serviceId: null })
      }
      // Never fewer without a word: more than fit, or one we can't read
      if (files.length > room) setProblem(t('work.onlySome', { count: room }))
      else if (unusable) setProblem(photoFormatText())
      if (!chosen.length) return
      const from = workDraft.get().length
      workDraft.set([...workDraft.get(), ...chosen])
      if (files.length <= room && !unusable) steps.go(`step=${from + 1}`)
    } finally {
      setBusy(false)
    }
  }
  const resumeAt = draft.findIndex((d) => !d.serviceId)
  const add = active.length ? () => setAdding(true) : () => navigate('/setup/services', { state: { from: WORK } })
  const empty = count === 0 && draft.length === 0
  const quietAdd = going.length > 0 || draft.length > 0 || failed.length > 0
  return (
    <Page
      back
      onBack={() => goBack(navigate, HUB)}
      title={t('page.ourWork')}
      footer={
        room > 0 ? (
          <Button variant={quietAdd ? 'secondary' : 'primary'} className="w-full font-semibold" busy={busy} onClick={add}>
            {!busy && <LineIcon name="camera" />}
            {t(active.length ? 'work.add' : 'day.setupGoServices')}
          </Button>
        ) : undefined
      }
    >
      {(stale || !online) && !waiting && (
        <Note tone="warn" icon="wifi">
          {t('page.offline')}
        </Note>
      )}
      {problem && (
        <Note tone="warn" icon="warn">
          {problem}
        </Note>
      )}
      {empty ? (
        <>
          <Lead id="work-top" sub={t('work.leadSub')}>{t('work.lead')}</Lead>
          {/* Drawn, no real person: hair and hands, no face */}
          <div aria-hidden className="grid grid-cols-3 gap-2">
            {[bun, mehendi, bob].map((src) => (
              <span key={src} className="relative">
                <img src={src} alt="" className="aspect-[3/4] w-full rounded-2xl object-cover" />
                <span className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-bg bg-good text-brand-ink">
                  <LineIcon name="check" size={16} />
                </span>
              </span>
            ))}
          </div>
          {!active.length && <Note icon="best">{t('page.servicesFirst')}</Note>}
          {!active.length && noKids && <NoKids name={noKids} />}
          <Tip />
        </>
      ) : (
        <p id="work-top" tabIndex={-1} className="-mb-1.5 font-display text-lg font-bold outline-none">{t('work.countOf', { count })}</p>
      )}
      {draft.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-brand/60 bg-brand/10 p-3.5">
          <p className="font-semibold">{t(resumeAt < 0 ? 'work.readyToSend' : 'work.chosen', { count: draft.length })}</p>
          <span className="flex gap-1.5 overflow-x-auto" data-scroll-x>
            {draft.map((d) => (
              <img key={d.key} src={d.url} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
            ))}
          </span>
          <Button onClick={() => steps.go(resumeAt < 0 ? 'step=ready' : `step=${resumeAt + 1}`)}>{t('common.continue')}</Button>
        </section>
      )}
      {waiting ? (
        <Note tone="good" icon="check">
          {t('work.savedPhone')}
        </Note>
      ) : (
        going.length > 0 && (
          <section role="status" className="flex flex-col gap-2 rounded-2xl border border-brand/60 bg-brand/10 p-3.5">
            <p className="font-display text-lg font-bold">{t('work.sending', { n: Math.min(batch, batch - going.length + 1), count: batch })}</p>
            <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-line">
              <span className="block h-full rounded-full bg-brand transition-[width] motion-reduce:transition-none" style={{ width: `${Math.max(8, ((batch - going.length) / Math.max(1, batch)) * 100)}%` }} />
            </span>
            <p className="text-sm text-muted">{t('work.canLeave')}</p>
          </section>
        )
      )}
      {failed.map((j) => (
        <NotUp key={j.key} job={j} service={name(j.serviceId)} />
      ))}
      {back
        .flatMap((id) => work.photos.find((p) => p.id === id) ?? [])
        .map((p) => (
          <Back key={p.id} photo={p} service={name(p.serviceId)} onClose={() => { forgetTrouble(shop.id, p.id); setBack((b) => b.filter((x) => x !== p.id)) }} />
        ))}
      {trouble.map((p) => (
        <Trouble key={p.id} photo={p} service={name(p.serviceId)} onRemoved={() => focusNext('work-top')} />
      ))}
      {fine.some((p) => p.state === 'CHECKING') && <Note icon="clock">{t(shop.status === 'APPROVED' ? 'work.checkingNote' : 'page.savedLater')}</Note>}
      {room === 0 && draft.length === 0 && <Note icon="image">{t('work.full')}</Note>}
      {going.length + fine.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {going.map((j) => (
            <li key={j.key}>
              <Tile url={j.url} service={name(j.serviceId)} dim label={`${name(j.serviceId)}. ${t(j.state === 'waiting' ? 'sign.savedPhone' : 'sign.tileSending')}`} />
            </li>
          ))}
          {fine.map((p) => {
            const checking = p.state === 'CHECKING'
            const mark = checking ? t('work.checking') : p.id === first ? t('work.shownFirst') : null
            return (
              <li key={p.id}>
                <Tile
                  id={`photo-${p.id}`}
                  url={p.smallUrl ?? p.url ?? ''}
                  service={name(p.serviceId)}
                  dim={checking}
                  mark={
                    mark && (
                      <>
                        {checking && <LineIcon name="clock" size={15} />}
                        {mark}
                      </>
                    )
                  }
                  label={mark ? `${name(p.serviceId)}. ${mark}` : name(p.serviceId)}
                  onTap={(tile) => {
                    growFrom(tile, p.id)
                    steps.go(`photo=${encodeURIComponent(p.id)}`)
                  }}
                />
              </li>
            )
          })}
        </ul>
      )}
      <input ref={gallery} type="file" accept="image/*" multiple className="hidden" aria-label={t('work.choose')} tabIndex={-1} onChange={(e) => void picked(e)} />
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" aria-label={t('work.take')} tabIndex={-1} onChange={(e) => void picked(e)} />
      {adding && (
        <Sheet stepBack={STEP_BACK} open title={t('work.add')} onClose={() => setAdding(false)} help={false}>
          <p className="-mt-3 mb-4 text-sm leading-snug text-muted">{t('work.tip')}</p>
          <div className="flex flex-col gap-3">
            {(
              [
                ['image', 'work.choose', gallery, t('work.chooseSub')],
                ['camera', 'work.take', camera, null],
              ] as const
            ).map(([icon, key, input, sub]) => (
              <button key={key} type="button" onClick={() => input.current?.click()} className="flex min-h-[4.5rem] w-full items-center gap-4 rounded-2xl border border-edge bg-raised px-4 py-3 text-left">
                <span aria-hidden className="row-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-full">
                  <LineIcon name={icon} size={26} />
                </span>
                <span className="min-w-0">
                  <span className="block text-lg leading-snug font-semibold">{t(key)}</span>
                  {sub && <span className="block text-sm text-muted">{sub}</span>}
                </span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </Page>
  )
}

/** Why "Kids haircut" isn't among the services. */
function NoKids({ name }: { name: string }) {
  const t = useT()
  return <p className="mt-3 text-sm leading-snug text-muted">{t('work.noKids', { service: serviceName(name) })}</p>
}

function Tip() {
  const t = useT()
  return (
    <p className="flex gap-3 leading-snug">
      <span className="shrink-0 text-link">
        <LineIcon name="camera" />
      </span>
      {t('work.tip')}
    </p>
  )
}

/** One photo at a time, big; a tap on its service brings the next one. */
function WhichService({ at, services, noKids }: { at: number; services: ServiceItem[]; noKids: string | null }) {
  const t = useT()
  const steps = useSteps()
  const draft = useWorkDraft()
  const change = (useLocation().state as { change?: boolean } | null)?.change === true
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  const d = draft[at]
  function pick(id: string) {
    const next = workDraft.get().map((x, i) => (i === at ? { ...x, serviceId: id } : x))
    workDraft.set(next)
    if (change) return navigate(-1)
    const open = next.findIndex((x, i) => i > at && !x.serviceId)
    const any = open >= 0 ? open : next.findIndex((x) => !x.serviceId)
    steps.go(any >= 0 ? `step=${any + 1}` : 'step=ready')
  }
  const which = t('work.nOf', { n: at + 1, count: draft.length })
  return (
    <Page back onBack={steps.back} title={change ? t('work.changeService') : which}>
      {!change && draft.length > 1 && (
        <ol aria-hidden className="flex gap-2 overflow-x-auto" data-scroll-x>
          {draft.map((x, i) => (
            <li key={x.key} className={`relative h-14 min-w-14 flex-1 overflow-hidden rounded-xl border-2 ${i === at ? 'border-brand' : 'border-transparent'}`}>
              <img src={x.url} alt="" className={`h-full w-full object-cover ${x.serviceId || i === at ? '' : 'opacity-50'}`} />
              {x.serviceId && i !== at && (
                <span className="absolute inset-0 flex items-center justify-center bg-scrim/40">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-good text-brand-ink">
                    <LineIcon name="check" size={17} />
                  </span>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      <img src={d.url} alt={which} className="h-52 w-full rounded-2xl object-cover object-[50%_35%]" />
      <h2 ref={heading} tabIndex={-1} className="font-display text-[1.375rem] leading-snug font-bold outline-none">
        {t('work.which')}
      </h2>
      <ServiceTiles list={services} picked={d.serviceId ? [d.serviceId] : []} label={t('work.which')} onTap={pick} />
      {noKids && <NoKids name={noKids} />}
    </Page>
  )
}

/** All of them once more, the one tick, and Send. */
function Ready({ services }: { services: ServiceItem[] }) {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const steps = useSteps()
  const draft = useWorkDraft()
  const [agreed, setAgreed] = useState(false)
  const [ask, setAsk] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const name = (id: string | null) => serviceName(services.find((s) => s.id === id)?.name ?? '')
  const one = draft.find((d) => d.key === open)
  useEffect(() => document.getElementById('work-ready')?.focus({ preventScroll: true }), [])
  function send() {
    if (!agreed) {
      setAsk(true)
      document.getElementById('work-agreed')?.focus()
      return
    }
    workOutbox.add(qc, draft.map((d) => ({ key: d.key, blob: d.blob, url: d.url, serviceId: d.serviceId! })))
    workDraft.set([])
    steps.list()
  }
  return (
    <Page
      back
      onBack={steps.back}
      title={t('page.ourWork')}
      footer={
        <Button className="w-full" onClick={send}>
          <LineIcon name="send" />
          {t('work.send', { count: draft.length })}
        </Button>
      }
    >
      <Lead id="work-ready" sub={t('work.tapToChange')}>{t('work.readyToSend', { count: draft.length })}</Lead>
      <ul className="grid grid-cols-3 gap-2">
        {draft.map((d) => (
          <li key={d.key}>
            <Tile url={d.url} service={name(d.serviceId)} label={name(d.serviceId)} onTap={() => setOpen(d.key)} />
          </li>
        ))}
      </ul>
      <Tick
        id="work-agreed"
        on={agreed}
        ask={ask ? t('page.tickFirst') : null}
        onChange={(on) => {
          setAgreed(on)
          setAsk(false)
        }}
      >
        {t('work.tick')}
      </Tick>
      {one && (
        <Sheet stepBack={STEP_BACK} open title={name(one.serviceId)} onClose={() => setOpen(null)} help={false}>
          <div className="flex flex-col gap-3">
            <img src={one.url} alt="" className="h-44 w-full rounded-2xl object-cover object-[50%_35%]" />
            <Button
              variant="secondary"
              className="font-semibold"
              onClick={() => {
                setOpen(null)
                navigate(`${WORK}?step=${draft.indexOf(one) + 1}`, { state: { depth: ((location.state as { depth?: number } | null)?.depth ?? 0) + 1, change: true } })
              }}
            >
              <LineIcon name="salon" />
              {t('work.changeService')}
            </Button>
            <Button
              variant="secondary"
              className="font-semibold"
              onClick={() => {
                setOpen(null)
                const left = draft.filter((d) => d !== one)
                workDraft.set(left)
                if (!left.length) steps.list()
              }}
            >
              <LineIcon name="x" />
              {t('work.takeOut')}
            </Button>
          </div>
        </Sheet>
      )}
    </Page>
  )
}

/** A call about one photo: its answer is all of them; not there any more (another phone): read again. */
function useWorkCall() {
  const qc = useQueryClient()
  const t = useT()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<{ offline: boolean; text: string } | null>(null)
  return {
    busy,
    error,
    async run(what: string, call: () => Promise<WorkPhotos>): Promise<boolean> {
      setBusy(what)
      setError(null)
      try {
        qc.setQueryData(workKey, await call())
        return true
      } catch (e) {
        const offline = isApiError(e, 'NETWORK')
        setError({ offline, text: offline ? t('error.NETWORK') : explainCheck(e) })
        if (isApiError(e, 'PHOTO_NOT_FOUND') || isApiError(e, 'NOTHING_TO_ANSWER')) await qc.invalidateQueries({ queryKey: workKey })
        return false
      } finally {
        setBusy(null)
      }
    },
  }
}

/** One photo, as large as the phone: show it first, change its service, or take it off the page (asked once). */
function Large({ photo: p, services, active, noKids, first }: { photo: WorkPhoto; services: ServiceItem[]; active: ServiceItem[]; noKids: string | null; first: boolean }) {
  const t = useT()
  const steps = useSteps()
  const call = useWorkCall()
  const [sheet, setSheet] = useState<'service' | 'remove' | null>(null)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => close.current?.focus(), [])
  const page = useRef<HTMLDivElement>(null)
  const { tooSoon } = useGrownPhoto(p.id, page)
  const early = useRef(false)
  const name = serviceName(services.find((s) => s.id === p.serviceId)?.name ?? '')
  return (
    <div ref={page} className="flex min-h-dvh flex-col bg-scrim">
      <header className="flex min-h-14 items-center px-2">
        <button ref={close} type="button" aria-label={t('common.close')} onClick={steps.back} className="flex h-12 w-12 items-center justify-center rounded-full">
          <LineIcon name="x" size={26} />
        </button>
        <h1 className="min-w-0 flex-1 text-lg font-semibold break-words">{name}</h1>
      </header>
      <div data-large className="relative min-h-60 w-full flex-1">
        <img src={p.url!} alt={name} className="absolute inset-0 h-full w-full object-contain" />
      </div>
      <div
        className="flex flex-col gap-2.5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        // While the photo grows: the second tap of a double tap on its tile must not land on "Remove"
        onPointerDownCapture={() => {
          early.current = tooSoon()
        }}
        onClickCapture={(e) => {
          if (e.detail === 0 || !(early.current || tooSoon())) return
          early.current = false
          e.preventDefault()
          e.stopPropagation()
        }}
      >
        <NotSaved failure={call.error} />
        <Pair>
          {!first && (
            <Button variant="secondary" className="font-semibold" busy={call.busy === 'first'} disabled={call.busy !== null} keepFocus onClick={async () => { if (await call.run('first', () => workApi.first(p.id))) steps.back() }}>
              {t('work.showFirst')}
            </Button>
          )}
          <Button variant="secondary" className="font-semibold" disabled={call.busy !== null} onClick={() => setSheet('service')}>
            {t('work.changeService')}
          </Button>
        </Pair>
        <Button variant="danger" className="font-semibold" disabled={call.busy !== null} onClick={() => setSheet('remove')}>
          <LineIcon name="x" />
          {t('work.remove')}
        </Button>
      </div>
      {sheet === 'service' && (
        <Sheet stepBack={DIM_ONLY} open title={t('work.which')} onClose={() => setSheet(null)} help={false}>
          <NotSaved failure={call.error} />
          <ServiceTiles
            list={active}
            picked={[p.serviceId]}
            label={t('work.which')}
            onTap={async (id) => {
              if (call.busy) return
              if (id === p.serviceId || (await call.run('service', () => workApi.service(p.id, id)))) setSheet(null)
            }}
          />
          {noKids && <NoKids name={noKids} />}
        </Sheet>
      )}
      {sheet === 'remove' && <RemoveSheet overPhoto busy={call.busy === 'remove'} failure={call.error} onClose={() => setSheet(null)} onRemove={async () => { if (await call.run('remove', () => workApi.remove(p.id))) steps.back() }} />}
    </div>
  )
}

function RemoveSheet({ busy, failure, overPhoto = false, onClose, onRemove }: { busy: boolean; overPhoto?: boolean; failure: { offline: boolean; text: string } | null; onClose: () => void; onRemove: () => void }) {
  const t = useT()
  return (
    <Sheet stepBack={overPhoto ? DIM_ONLY : STEP_BACK} open title={t('work.removeAsk')} onClose={() => !busy && onClose()} help={false} busy={busy}>
      <div className="flex flex-col gap-3">
        <NotSaved failure={failure} />
        <Button variant="danger" className="font-semibold" busy={busy} keepFocus onClick={onRemove}>
          {t('work.remove')}
        </Button>
        <Button variant="secondary" className="font-semibold" disabled={busy} onClick={onClose}>
          {t('work.keep')}
        </Button>
      </div>
    </Sheet>
  )
}

const Thumb = ({ url, dim }: { url: string | null; dim?: boolean }) =>
  url ? (
    <img src={url} alt="" className={`h-24 w-24 shrink-0 rounded-xl object-cover ${dim ? 'opacity-60' : ''}`} />
  ) : (
    <span aria-hidden className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-raised text-muted">
      <LineIcon name="lock" size={30} />
    </span>
  )

/** A photo that needs her: big, on top, with why, and what she can do. Never who told us. */
function Trouble({ photo: p, service, onRemoved }: { photo: WorkPhoto; service: string; onRemoved: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  const call = useWorkCall()
  const [sheet, setSheet] = useState<'reply' | 'remove' | null>(null)
  const hidden = p.state === 'HIDDEN'
  const sent = useSaidOnce(Boolean(p.reply))
  const why = hidden ? t(p.hiddenFor === 'PERSON' ? 'work.hiddenMe' : p.hiddenFor === 'UNDER_18' ? 'work.hiddenYoung' : 'work.hiddenNotRight') : photoRefused(p.reason)
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-warn bg-surface p-3.5">
      <div className="flex flex-wrap gap-3.5">
        <Thumb url={p.smallUrl ?? p.url} dim />
        <div className="min-w-0 flex-[1_1_9.5rem]">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-warn">
            <LineIcon name="warn" size={18} />
            {hidden ? service : t('work.notUsed')}
          </p>
          <p className="mt-1 leading-snug break-words">{why}</p>
        </div>
      </div>
      {hidden && p.reply && (
        <p ref={sent} tabIndex={-1} role="status" className="flex items-center gap-2.5 font-semibold text-good outline-none">
          <LineIcon name="check" />
          {t('page.replySent')}
        </p>
      )}
      <Pair>
        {p.canReply && !p.reply && (
          <Button variant="secondary" className="font-semibold" onClick={() => setSheet('reply')}>
            <LineIcon name="chat" />
            {t('page.reply')}
          </Button>
        )}
        <Button variant="secondary" className="font-semibold" onClick={() => setSheet('remove')}>
          <LineIcon name="x" />
          {t('work.remove')}
        </Button>
      </Pair>
      {sheet === 'reply' && (
        <WriteToTeam
          about={`photo-${p.id}`}
          why={why}
          onClose={() => setSheet(null)}
          send={async (words) => {
            try {
              qc.setQueryData(workKey, await workApi.reply(p.id, words))
            } catch (e) {
              if (isApiError(e, 'NOTHING_TO_ANSWER') || isApiError(e, 'PHOTO_NOT_FOUND')) void qc.invalidateQueries({ queryKey: workKey })
              throw e
            }
          }}
        />
      )}
      {sheet === 'remove' && <RemoveSheet busy={call.busy === 'remove'} failure={call.error} onClose={() => setSheet(null)} onRemove={async () => { if (await call.run('remove', () => workApi.remove(p.id))) onRemoved() }} />}
    </section>
  )
}

/** One that didn't go up: why, and try again or take it out. It is still on the phone. */
function NotUp({ job: j, service }: { job: WorkJob; service: string }) {
  const t = useT()
  return (
    <section role="alert" className="flex flex-col gap-3 rounded-2xl border border-bad/50 bg-bad/10 p-3.5">
      <div className="flex flex-wrap gap-3.5">
        <Thumb url={j.url} dim />
        <div className="min-w-0 flex-[1_1_9.5rem]">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-bad">
            <LineIcon name="warn" size={18} />
            {j.final ? t('work.notUsed') : t('work.failed')}
          </p>
          <p className="mt-1 leading-snug break-words">{j.error ?? service}</p>
        </div>
      </div>
      <Pair>
        {!j.final && (
          <Button variant="secondary" className="font-semibold" onClick={() => workOutbox.retry([j.key])}>
            {t('common.retry')}
          </Button>
        )}
        <Button variant="secondary" className="font-semibold" onClick={() => workOutbox.drop(j.key)}>
          <LineIcon name="x" />
          {t('work.takeOut')}
        </Button>
      </Pair>
    </section>
  )
}

/** Our team looked, and it is on her page again. */
function Back({ photo: p, service, onClose }: { photo: WorkPhoto; service: string; onClose: () => void }) {
  const t = useT()
  return (
    <section role="status" className="flex items-start gap-3.5 rounded-2xl border border-good/60 bg-good/10 p-3.5">
      <Thumb url={p.smallUrl ?? p.url} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-good">
          <LineIcon name="check" size={18} />
          {service}
        </p>
        <p className="mt-1 leading-snug break-words">{t('work.backOn')}</p>
      </div>
      <button type="button" aria-label={t('common.close')} onClick={onClose} className="-mt-2 -mr-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full">
        <LineIcon name="x" size={20} />
      </button>
    </section>
  )
}
