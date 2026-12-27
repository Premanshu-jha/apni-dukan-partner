import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { isApiError } from '../../api/errors'
import { dayApi, refreshSalonWork, salonKeys } from '../../api/salon'
import type { CantFindAnswer, CantFindCard, DayView } from '../../api/types'
import { LineIcon, type LineIconName } from '../../components/LineIcon'
import { Button, Note, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { timeIst } from '../../lib/ist'
import { serviceName } from '../../lib/serviceName'
import { useNow } from '../../lib/useNow'
import { lostKey, wantsAnswer } from './lostKeys'

/** What became of a tap here, until the server's own state says it. */
type Tried = { sending: CantFindAnswer } | { failed: true } | { first: CantFindAnswer; by: string | null }

/**
 * "Kiran can't find your salon", at the top of Today: a customer stands outside, so one tap answers. The server decides every state;
 * the first answer counts, whoever gives it. Several at once: those still waiting first, the longest wait on top, and only its button
 * is orange; what is answered stands under them. After an answer she goes on with the next one waiting, in sight and with the focus.
 */
export function LostCards({ cards, date, barberOf, onOpen, onPutAway }: { cards: CantFindCard[]; date: string; /** Who the booking is with */ barberOf: (id: string) => string | null; onOpen: (id: string) => void; onPutAway: (c: CantFindCard) => void }) {
  const t = useT()
  const qc = useQueryClient()
  const [tried, setTried] = useState<Record<string, Tried | undefined>>({})
  /** Tapped, but the booking wasn't as it was any more: the card is gone, so it is said in its place. */
  const [changed, setChanged] = useState<CantFindCard[]>([])
  /** Answered (the first part is which): the focus goes on from what was tapped */
  const [goOn, setGoOn] = useState<{ key: string; from: Element | null; here: boolean } | null>(null)
  const waits = (c: CantFindCard) => wantsAnswer(c) && !(tried[lostKey(c)] && 'first' in tried[lostKey(c)]!)
  const inOrder = [...cards.filter(waits), ...cards.filter((c) => !waits(c))]
  const oldest = inOrder.find(waits)

  // A card that has just moved up lies where the finger still is: a quick second tap was meant for the one before
  const movedAt = useRef(new Map<string, { above: string; at: number }>())
  const order = [...changed, ...inOrder].map(lostKey)
  useLayoutEffect(() => {
    order.forEach((key, i) => {
      const above = order.slice(0, i).join()
      const was = movedAt.current.get(key)
      if (!was || was.above !== above) movedAt.current.set(key, { above, at: was ? Date.now() : 0 })
    })
  })
  const justMoved = (c: CantFindCard) => Date.now() - (movedAt.current.get(lostKey(c))?.at ?? 0) < SECOND_TAP_MS

  useEffect(() => {
    if (!goOn) return
    const now = document.activeElement
    if (now && now !== document.body && now !== goOn.from) return setGoOn(null)
    // Its own answer isn't drawn yet: the others still stand where they were
    if (cards.some((c) => lostKey(c) === goOn.key && waits(c))) return
    const next = goOn.here ? undefined : inOrder.find((c) => waits(c) && lostKey(c) !== goOn.key)
    const place = document.getElementById(next ? `waits ${lostKey(next)}` : `lost ${goOn.key}`)
    if (!place) return
    setGoOn(null)
    place.focus({ preventScroll: true })
    const r = place.getBoundingClientRect()
    if (r.top < TOP_BAR || r.bottom > window.innerHeight - TOP_BAR) (place.closest('section') ?? place).scrollIntoView({ block: 'start' })
  })

  // The kept time ends: what it is then is the server's to say
  const next = cards.map((c) => Date.parse(c.keptUntil)).filter((at) => at > Date.now()).sort((a, b) => a - b)[0]
  useEffect(() => {
    if (!next) return
    const wait = window.setTimeout(() => void qc.invalidateQueries({ queryKey: salonKeys.day(date) }), next - Date.now() + 1000)
    return () => window.clearTimeout(wait)
  }, [next, date, qc])

  async function answer(c: CantFindCard, a: CantFindAnswer) {
    const key = lostKey(c)
    const mine = tried[key]
    if (mine && 'sending' in mine) return
    const from = document.activeElement
    /** Its buttons go: on to the next one waiting; nobody waits, or `here`: to what became of this one */
    const on = (here = false) => setGoOn({ key, from, here })
    setTried((m) => ({ ...m, [key]: { sending: a } }))
    const put = (cards: (old: CantFindCard[]) => CantFindCard[]) =>
      qc.setQueryData<DayView>(salonKeys.day(date), (old) => (old ? { ...old, cantFind: cards(old.cantFind ?? []) } : old))
    try {
      const now = await dayApi.answerCantFind(c.appointmentId, a)
      // A read that began before the answer would bring the question back
      await qc.cancelQueries({ queryKey: salonKeys.day(date) })
      put((old) => old.map((x) => (x.appointmentId === now.appointmentId ? now : x)))
      setTried((m) => ({ ...m, [key]: undefined }))
      on()
    } catch (e) {
      const over = isApiError(e, 'WRONG_STATUS') && e.details.reason === 'HELD_OVER'
      if (isApiError(e, 'ALREADY_ANSWERED')) {
        const by = e.details.answeredBy
        setTried((m) => ({ ...m, [key]: { first: e.details.answer === 'WILL_CALL' ? 'WILL_CALL' : 'COMING_OUT', by: typeof by === 'string' ? by : null } }))
        on()
      } else if (over) {
        setTried((m) => ({ ...m, [key]: undefined }))   // "nobody answered" comes with the next read
        on()
      } else if (isApiError(e, 'WRONG_STATUS') || isApiError(e, 'NOT_FOUND')) {
        await qc.cancelQueries({ queryKey: salonKeys.day(date) })
        put((old) => old.filter((x) => lostKey(x) !== key))
        setTried((m) => ({ ...m, [key]: undefined }))
        setChanged((list) => [...list, c])
        on(true)
      } else {
        setTried((m) => ({ ...m, [key]: { failed: true } }))
      }
    } finally {
      refreshSalonWork(qc)
    }
  }

  return (
    <>
      {changed.map((c) => (
        <div key={lostKey(c)} id={`lost ${lostKey(c)}`} tabIndex={-1} className="scroll-mt-20 rounded-xl outline-none">
          <Note tone="warn" icon="warn">
            {t('lost.changed', { name: c.customerName })}
          </Note>
        </div>
      ))}
      {inOrder.map((c) => (
        <LostCard
          key={lostKey(c)}
          card={c}
          tried={tried[lostKey(c)]}
          main={c === oldest}
          barber={barberOf(c.appointmentId)}
          onAnswer={(a) => { if (justMoved(c)) return false; void answer(c, a); return true }}
          onOpen={() => onOpen(c.appointmentId)}
          onPutAway={() => onPutAway(c)}
        />
      ))}
    </>
  )
}

/** How long after a card moved a tap on it can still be the second one meant for the card before. */
const SECOND_TAP_MS = 800
/** The app's bars, at the top and at the bottom. */
const TOP_BAR = 64

/** `false`: not taken as an answer. */
type OnAnswer = (a: CantFindAnswer) => boolean

function LostCard({ card: c, tried, main, barber, onAnswer, onOpen, onPutAway }: { card: CantFindCard; tried: Tried | undefined; /** Its button is the screen's orange one */ main: boolean; barber: string | null; onAnswer: OnAnswer; onOpen: () => void; onPutAway: () => void }) {
  const t = useT()
  const name = c.customerName
  const phone = c.canCall ? c.customerPhone : null
  const id = `lost ${lostKey(c)}`
  const see = <TextButton onClick={onOpen}>{t('lost.seeBooking')}</TextButton>
  /** `onClick`: it is an answer too, and as tall as the other one */
  const call = (words: string, onClick?: () => boolean) =>
    phone && (
      <a href={`tel:+91${phone}`} onClick={(e) => onClick?.() === false && e.preventDefault()} className={`inline-flex items-center justify-center gap-2.5 rounded-xl border border-edge bg-raised px-4 py-1.5 text-center font-semibold break-words text-ink ${onClick ? 'min-h-14 text-lg' : 'min-h-12'}`}>
        <LineIcon name="phone" />
        <span className="min-w-0">{words}</span>
      </a>
    )

  if (c.state === 'NOBODY_ANSWERED') {
    return (
      <Box id={id} tone="warn" icon="clock" title={t('lost.nobody', { name, time: timeIst(c.sentAt) })} sub={c.countsAsMissed ? null : t('lost.notCounted', { name })}>
        {call(t('lost.call', { name }))}
        <TextButton className="-my-2 self-start" onClick={onPutAway}>
          {t('common.close')}
        </TextButton>
      </Box>
    )
  }
  const first = tried && 'first' in tried ? tried : null
  if (!wantsAnswer(c) || first) {
    const who = (first ? first.by : c.answeredBy) ?? t('lost.someone')
    const calls = (first ? first.first : c.state) === 'WILL_CALL'
    const other = t(calls ? 'lost.otherCalling' : 'lost.otherGoing', { who, name })
    // Answered by the same person on another phone: his own answer, not somebody else's
    if (c.answeredByMe && !wantsAnswer(c)) {
      return (
        <Box id={id} tone="good" icon="check" title={t('lost.knows', { name })} sub={t(calls ? 'lost.youCall' : 'lost.youGoing')}>
          {calls && call(t('lost.call', { name }))}
          <div className="-my-2">{see}</div>
        </Box>
      )
    }
    return (
      <Box id={id} tone="good" icon={calls && !first ? 'phone' : 'you'} title={first ? t('lost.firstAnswer', { who }) : other} sub={first ? other : t('lost.knows', { name })}>
        <div className="-my-2">{see}</div>
      </Box>
    )
  }
  return <Waiting card={c} tried={tried} main={main} barber={barber} call={call} see={see} onAnswer={onAnswer} />
}

/** Answered, or nobody did: what it is, and what is left to do. */
function Box({ id, tone, icon, title, sub, children }: { id: string; tone: 'good' | 'warn'; icon: LineIconName; title: string; sub: string | null; children: ReactNode }) {
  return (
    <section aria-label={title} className={`flex scroll-mt-20 flex-col gap-3 rounded-3xl border p-4 ${tone === 'good' ? 'border-good/60 bg-good/10' : 'border-warn/70 bg-surface'}`}>
      <div id={id} tabIndex={-1} role="status" className={`flex gap-3.5 outline-none ${tone === 'good' ? 'items-center' : 'items-start'}`}>
        <span aria-hidden className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-brand-ink ${tone === 'good' ? 'bg-good' : 'bg-warn'}`}>
          <LineIcon name={icon} size={26} />
        </span>
        <div className="min-w-0">
          <p className={`font-display leading-snug font-bold break-words ${tone === 'good' ? 'text-xl' : 'text-lg'}`}>{title}</p>
          {sub && <p className={`mt-0.5 leading-snug break-words ${tone === 'good' ? '' : 'text-muted'}`}>{sub}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

function Waiting({ card: c, tried, main, barber, call, see, onAnswer }: { card: CantFindCard; tried: Tried | undefined; main: boolean; barber: string | null; call: (words: string, onClick?: () => boolean) => ReactNode; see: ReactNode; onAnswer: OnAnswer }) {
  const t = useT()
  const box = useRef<HTMLElement>(null)
  const name = c.customerName
  // Past the time by this phone's clock, and not told by the server yet (no internet): said as over, but the buttons stay
  const over = useNow(5_000) >= Date.parse(c.keptUntil)
  const failed = Boolean(tried && 'failed' in tried)
  const sending = tried && 'sending' in tried ? tried.sending : null
  useSeen(box, c)
  return (
    <section ref={box} id={main ? 'lost' : undefined} data-lost-waits={lostKey(c)} data-lost-name={name} tabIndex={-1} aria-label={t('lost.title', { name })} className="ticket flex scroll-mt-20 flex-col gap-3 rounded-3xl p-4 outline-none">
      <div role="alert">
        <h2 id={`waits ${lostKey(c)}`} tabIndex={-1} className="font-display text-[1.625rem] leading-[1.2] font-bold break-words outline-none">{t('lost.title', { name })}</h2>
        <p className="mt-2 text-lg leading-snug font-semibold">{t(over ? 'lost.wasKept' : 'lost.kept', { time: timeIst(c.keptUntil) })}</p>
      </div>
      <p className="break-words">{[timeIst(c.startsAt), c.services.map((s) => serviceName(s)).join(', '), barber].filter(Boolean).join(' · ')}</p>
      {failed && (
        <p role="alert" className="flex items-center gap-2.5 rounded-xl border border-bad bg-bg px-3 py-2.5 leading-snug font-semibold text-bad">
          <span className="shrink-0">
            <LineIcon name="wifi" />
          </span>
          <span className="min-w-0 break-words">{c.canCall && c.customerPhone ? t('lost.notSent', { name }) : t('lost.notSentBarber')}</span>
        </p>
      )}
      <Button variant={main ? 'primary' : 'secondary'} className="min-h-14 text-lg!" busy={sending === 'COMING_OUT'} disabled={sending === 'WILL_CALL'} onClick={() => onAnswer('COMING_OUT')}>
        <LineIcon name="arrow" />
        {t('lost.comingOut')}
      </Button>
      {/* The phone opens at once, whatever the network does; the answer goes beside it */}
      {call(t(failed ? 'lost.call' : 'lost.willCall', { name }), () => onAnswer('WILL_CALL'))}
      <div className="-my-2 self-center">{see}</div>
    </section>
  )
}

/** How often to look whether it is on the screen, and how long to wait after a "seen" that didn't get through. */
const LOOK_MS = 1_000
const AGAIN_MS = 10_000

/** Tells the customer "Seen" once the card is really on the screen: the app in front, scrolled to it, nothing over it. Each sending once. */
function useSeen(box: React.RefObject<HTMLElement | null>, c: CantFindCard) {
  const id = c.appointmentId
  useEffect(() => {
    let notBefore = 0
    const look = () => {
      const r = box.current?.getBoundingClientRect()
      if (!r || document.visibilityState !== 'visible' || Date.now() < notBefore) return
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 60))
      if (!top || !box.current!.contains(top)) return
      notBefore = Infinity
      void dayApi.sawCantFind(id).catch(() => {
        notBefore = Date.now() + AGAIN_MS
      })
    }
    const every = window.setInterval(look, LOOK_MS)
    return () => window.clearInterval(every)
  }, [box, id, c.sentAt])
}
