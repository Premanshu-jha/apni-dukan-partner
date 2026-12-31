import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { isApiError, messageOf } from '../../api/errors'
import { priceGroupApi, priceGroupKey, type GroupChange, type PriceGroupName, type PriceGroupView, type PriceSuggestion } from '../../api/priceGroup'
import { refreshSalonWork, SETUP_KEYS } from '../../api/salon'
import { useShop } from '../../api/shop'
import { LineIcon } from '../../components/LineIcon'
import { ServiceCircle } from '../../components/ServiceRow'
import { STEP_BACK } from '../../components/movements'
import { Button, Chevron, Note, Pair, Sheet, TextArea, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { rupees } from '../../lib/money'
import { useTypedText } from '../../lib/drafts'
import { serviceName } from '../../lib/serviceName'
import { useSeen } from '../guide/storage'
import { countedName, groupName, groupText, middleOf, moveDay, rangeText, SIGN, whatToAdd } from './priceGroupWords'

/** The rupee signs, big: price only, no medal, no star, the same look for every group. */
const Sign = ({ group }: { group: PriceGroupName }) => <span className="font-display text-2xl font-bold tracking-wide whitespace-nowrap">{SIGN[group]}</span>

/** Her words are with our team: said where she wrote them. `review`: before the salon is sent, which she still can. */
function Told({ review = false }: { review?: boolean }) {
  const t = useT()
  return (
    <p role="status" className="flex min-h-12 items-center gap-2.5 font-semibold text-good">
      <LineIcon name="check" />
      <span className="min-w-0 break-words">{t(review ? 'group.sent' : 'group.sentHere')}</span>
    </p>
  )
}

/** No group, as a "from" price doesn't count: which service needs one fixed price, and straight to it (`onService`: here; else on `to`). */
function FixedPrice({ service: s, to, onService }: { service: { serviceId: string; serviceName: string }; to: string | null; onService?: (id: string) => void }) {
  const t = useT()
  const navigate = useNavigate()
  const name = serviceName(s.serviceName)
  return (
    <>
      <p className="leading-snug break-words">
        {t('group.fromDont')} {t('group.fromFix', { service: name })}
      </p>
      <Button
        variant="secondary"
        className="mt-1.5 mb-1 font-semibold"
        onClick={() => (onService ? onService(s.serviceId) : navigate(`${to}${to?.includes('?') ? '&' : '?'}edit=${encodeURIComponent(s.serviceId)}`, { state: { from: window.location.pathname } }))}
      >
        {t('group.fromOpen', { service: name })}
      </Button>
    </>
  )
}

/** No group yet: exactly what to add, for this kind of salon, named as in the service list. */
function WhatToAdd({ view }: { view: PriceGroupView }) {
  const shop = useShop()
  const add = whatToAdd(view, shop.category)
  return (
    <>
      <p className="leading-snug">{add.text}</p>
      {add.list.length > 0 && (
        <ul className="my-1.5 flex flex-col gap-2">
          {add.list.map((name) => (
            <li key={name} className="flex items-center gap-2 font-semibold">
              <ServiceCircle service={{ name }} small />
              <span className="min-w-0 break-words">{serviceName(name)}</span>
            </li>
          ))}
        </ul>
      )}
      {add.after && <p className="leading-snug">{add.after}</p>}
    </>
  )
}

/** Straight to where they are added, and back here after. */
function AddServices({ to }: { to: string }) {
  const t = useT()
  const navigate = useNavigate()
  return (
    <Button variant="secondary" className="mt-1.5 mb-1 font-semibold" onClick={() => navigate(to, { state: { from: window.location.pathname } })}>
      <LineIcon name="plus" />
      {t('day.setupGoServices')}
    </Button>
  )
}

type Open = 'how' | 'wrong' | null

/** "How?" and "Is this wrong? Tell us", opened from any of the places that show the group. */
function GroupSheets({ view, open, onOpen, prices }: { view: PriceGroupView; open: Open; onOpen: (o: Open) => void; prices: string | null }) {
  if (open === 'how') return <HowSheet view={view} onClose={() => onOpen(null)} onWrong={prices === null && !waiting(view) ? () => onOpen('wrong') : undefined} />
  if (open === 'wrong') return <WrongSheet prices={prices} onClose={() => onOpen(null)} />
  return null
}

/** Told, and our team hasn't answered yet. */
const waiting = (view: PriceGroupView) => view.note !== null && view.note.answer === null

/**
 * The group before the salon is sent (Check and send), and wherever there is none yet: what it is, that it comes from her
 * own prices, and the two questions she will have. `prices`: where a price typed wrong is put right; null: this screen.
 */
export function GroupCard({ view, prices, review = false, onService }: { view: PriceGroupView; prices: string | null; review?: boolean; /** Opens one of the services here (Services and prices) */ onService?: (id: string) => void }) {
  const t = useT()
  const [open, setOpen] = useState<Open>(null)
  const { now, bridalOnly } = view
  const from = view.fromPrices?.[0]
  return (
    <section aria-label={t('group.label')} className="flex flex-col gap-1 rounded-2xl border border-brand/60 bg-brand/10 p-4 pb-2">
      <p className="text-sm font-semibold text-link">{t('group.label')}</p>
      {now ? (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2.5">
            <Sign group={now} />
            <span className="font-display text-xl font-bold break-words">{groupName(now)}</span>
          </p>
          <p className="text-[0.9375rem] leading-snug text-muted">{t('group.fromPrices')}</p>
        </>
      ) : (
        <>
          <p className="font-display text-lg leading-snug font-bold">{t(bridalOnly ? 'group.bridal' : 'group.none')}</p>
          {from ? <FixedPrice service={from} to={prices} onService={onService} /> : !bridalOnly && <WhatToAdd view={view} />}
          {!from && !bridalOnly && prices && <AddServices to={prices} />}
        </>
      )}
      {bridalOnly ? (
        <span className="pb-2" />
      ) : waiting(view) ? (
        <Told review={review} />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          {now && <TextButton onClick={() => setOpen('how')}>{t('group.how')}</TextButton>}
          <TextButton onClick={() => setOpen('wrong')}>{t('group.wrong')}</TextButton>
        </div>
      )}
      <GroupSheets view={view} open={open} onOpen={setOpen} prices={prices} />
    </section>
  )
}

/**
 * On Services and prices: the group in one line with "How?" (the card, while there is none); a coming move with its date as
 * long as it is coming; what the last save did; and what our team answered, until it is closed.
 * @param news opened from a message: our team settled something, or the group moved
 */
export function GroupOnServices({ view, change, news = null, onService }: { view: PriceGroupView; change: GroupChange | null; news?: 'settled' | 'moved' | null; onService: (id: string) => void }) {
  const t = useT()
  const [open, setOpen] = useState<Open>(null)
  const { now, next } = view
  return (
    <>
      {change && (
        <Note tone={change.kind === 'stays' ? 'good' : 'info'} icon={change.kind === 'stays' ? 'check' : 'clock'}>
          {t(`group.${change.kind}`, { group: groupText(change.group) })}
        </Note>
      )}
      {next && (
        <Note icon="clock">{next.group ? t('group.willMove', { group: groupText(next.group), date: moveDay(next.on) }) : t('group.willLeave', { date: moveDay(next.on) })}</Note>
      )}
      {news === 'moved' && !change && <Note icon="clock">{now ? t('group.movedNow', { group: groupText(now) }) : t('group.noneNow')}</Note>}
      <TeamAnswer view={view} again={news === 'settled'} />
      {news === 'settled' && <Note tone="good" icon="check">{t('group.settled')}</Note>}
      {now ? (
        <div className="flex min-h-14 items-center gap-3 rounded-2xl border border-brand/60 bg-brand/10 pr-2 pl-4">
          <p className="min-w-0 flex-1 leading-snug font-semibold">{t('group.line', { group: groupText(now) })}</p>
          <TextButton onClick={() => setOpen('how')}>{t('group.how')}</TextButton>
        </div>
      ) : (
        <GroupCard view={view} prices={null} onService={onService} />
      )}
      {now && waiting(view) && <Told />}
      <GroupSheets view={view} open={open} onOpen={setOpen} prices={null} />
    </>
  )
}

/** Our team looked at what she told us: said once on this phone, with our reason; `again`: she came from the message about it. */
function TeamAnswer({ view, again }: { view: PriceGroupView; again: boolean }) {
  const t = useT()
  const note = view.note
  const [seen, markSeen] = useSeen(`group.answer.${note?.at ?? ''}`)
  const [closed, setClosed] = useState(false)
  if (!note?.answer || (again ? closed : seen)) return null
  return (
    <Note icon="chat">
      <span className="flex items-start gap-2">
        <span className="min-w-0 flex-1 py-1 break-words">{t(note.answer === 'RIGHT' ? 'group.weLooked' : 'group.weCorrected', { reason: note.reason ?? '' })}</span>
        <button type="button" aria-label={t('common.close')} onClick={() => { markSeen(); setClosed(true) }} className="-mr-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full">
          <LineIcon name="x" size={20} />
        </button>
      </span>
    </Note>
  )
}

/** "How?": her own services, each with its price and why, then all their signs in a row with the middle one ringed. */
function HowSheet({ view, onClose, onWrong }: { view: PriceGroupView; onClose: () => void; onWrong?: () => void }) {
  const t = useT()
  const shop = useShop()
  const { groups, at } = middleOf(view.counted)
  return (
    <Sheet stepBack={STEP_BACK} open title={t('group.howTitle')} onClose={onClose} help={false}>
      <div className="flex flex-col gap-3">
        <ul className="flex flex-col divide-y divide-line">
          {view.counted.map((s) => (
            <li key={s.serviceId} className="flex items-center gap-3 py-2.5">
              <ServiceCircle service={{ name: s.serviceName }} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap justify-between gap-x-3 font-semibold">
                  <span className="min-w-0 break-words">{countedName(s, shop.category)}</span>
                  <span>{rupees(s.pricePaise, s.priceIsFrom)}</span>
                </p>
                <p className="text-[0.9375rem] leading-snug text-muted">{rangeText(s)}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2.5 rounded-2xl bg-bg p-4">
          <p aria-hidden className="flex flex-wrap items-center justify-between gap-1">
            {groups.map((g, i) => (
              <span
                key={i}
                data-middle={i === at || undefined}
                className={`flex h-12 min-w-14 items-center justify-center rounded-full px-3 font-display text-lg font-bold ${i === at ? 'bg-white text-bg ring-2 ring-brand' : 'text-muted'}`}
              >
                {SIGN[g]}
              </span>
            ))}
          </p>
          <p className="leading-snug">{t('group.middle')}</p>
        </div>
        {Boolean(view.fromPrices?.length) && <p className="leading-snug text-muted">{t('group.fromDont')}</p>}
        {onWrong && (
          <TextButton className="self-center" onClick={onWrong}>
            {t('group.wrong')}
          </TextButton>
        )}
        <Button variant="secondary" className="font-semibold" onClick={onClose}>
          {t('common.close')}
        </Button>
      </div>
    </Sheet>
  )
}

/**
 * "What's wrong?": a price typed wrong is hers to put right (her services and prices open); the group itself, with one box,
 * is for our team. Not sent (offline): her words stay in the box.
 */
function WrongSheet({ prices, onClose }: { prices: string | null; onClose: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [writing, setWriting] = useState(false)
  const [words, setWords] = useTypedText('group-wrong', useShop().id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function send() {
    setBusy(true)
    setError(null)
    try {
      qc.setQueryData(priceGroupKey, await priceGroupApi.tellUs(words.trim()))
      setWords('')
      onClose()
    } catch (e) {
      setError(isApiError(e, 'NETWORK') ? t('group.notSent') : messageOf(e))
      setBusy(false)
    }
  }
  const choice = (label: string, sub: string | null, onClick: () => void) => (
    <button type="button" onClick={onClick} className="flex min-h-16 items-center gap-3 rounded-2xl border border-edge bg-raised px-4 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-[1.0625rem] leading-snug font-semibold break-words">{label}</span>
        {sub && <span className="block text-sm text-muted">{sub}</span>}
      </span>
      <Chevron size={22} />
    </button>
  )
  return writing ? (
    <Sheet stepBack={STEP_BACK} key="write" open title={t('group.groupWrong')} onClose={() => !busy && onClose()} help={false} busy={busy}>
      <div className="flex flex-col gap-3">
        <TextArea id="tell-why" label={t('group.tellWhy')} maxLength={500} value={words} onChange={(e) => setWords(e.target.value)} />
        {error && (
          <Note tone="bad" icon="warn">
            {error}
          </Note>
        )}
        <Button busy={busy} missing={words.trim().length < 2 ? 'tell-why' : null} onClick={() => void send()}>
          {!busy && <LineIcon name="send" />}
          {t('common.send')}
        </Button>
      </div>
    </Sheet>
  ) : (
    <Sheet stepBack={STEP_BACK} key="what" open title={t('group.whatWrong')} onClose={onClose} help={false}>
      <div className="flex flex-col gap-3">
        {choice(t('group.typedWrong'), prices ? t('group.typedWrongSub') : null, () => {
          onClose()
          if (prices) navigate(prices, { state: { from: window.location.pathname } })
        })}
        {choice(t('group.groupWrong'), null, () => setWriting(true))}
        <TextButton className="self-center" onClick={onClose}>
          {t('common.cancel')}
        </TextButton>
      </div>
    </Sheet>
  )
}

/**
 * Our team's question about a price, one at a time: only her yes changes it. Gone once answered, with a line that says what
 * it is now; answered elsewhere meanwhile, that is said. Not sent: the question stays. "It's another price" opens that service
 * (`onAnother`: here; else on Services): the server closes the question by itself once another price is saved, and not before.
 * @param hidden no question now (Today shows other news first); what the last answer did is still said
 */
export function PriceQuestions({ view, hidden = false, onAnother }: { view: PriceGroupView | null | undefined; hidden?: boolean; onAnother?: (serviceId: string) => void }) {
  const t = useT()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null)
  const [said, setSaid] = useState<{ tone: 'good' | 'info'; text: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const line = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (said) line.current?.focus()
  }, [said])
  const s: PriceSuggestion | undefined = view?.suggestions[0]
  async function answer(q: PriceSuggestion, yes: boolean) {
    setBusy(yes ? 'yes' : 'no')
    setError(null)
    setSaid(null)
    const name = serviceName(q.serviceName)
    try {
      qc.setQueryData(priceGroupKey, await priceGroupApi.answer(q.id, yes))
      if (yes) refreshSalonWork(qc, SETUP_KEYS)
      setSaid({ tone: 'good', text: yes ? t('group.changed', { name, price: rupees(q.suggestedPaise) }) : t('group.kept', { name, price: rupees(q.pricePaise) }) })
    } catch (e) {
      if (isApiError(e, 'SUGGESTION_OVER') || isApiError(e, 'SUGGESTION_NOT_FOUND')) {
        setSaid({ tone: 'info', text: messageOf(e) })
        refreshSalonWork(qc, SETUP_KEYS)
        await qc.invalidateQueries({ queryKey: priceGroupKey })
      } else setError(messageOf(e))
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      {said && (
        <div ref={line} tabIndex={-1} className="rounded-xl">
          <Note tone={said.tone} icon="check">
            {said.text}
          </Note>
        </div>
      )}
      {s && !hidden && (
        <section aria-labelledby="price-question" className="flex flex-col gap-3 rounded-2xl border border-l-4 border-accent/45 border-l-accent bg-surface p-4">
          <h2 id="price-question" tabIndex={-1} className="scroll-mt-20 font-display text-lg leading-snug font-bold break-words outline-none">
            {t('group.teamAsks', { name: serviceName(s.serviceName), price: rupees(s.pricePaise), better: rupees(s.suggestedPaise) })}
          </h2>
          {error && (
            <Note tone="bad" icon="warn">
              {error}
            </Note>
          )}
          <Button busy={busy === 'yes'} disabled={busy === 'no'} onClick={() => void answer(s, true)}>
            {t('group.yesChange')}
          </Button>
          <Button variant="secondary" className="font-semibold" busy={busy === 'no'} disabled={busy === 'yes'} keepFocus onClick={() => void answer(s, false)}>
            {t('group.noRight')}
          </Button>
          <TextButton
            className="-my-1 self-center"
            disabled={busy !== null}
            onClick={() => (onAnother ? onAnother(s.serviceId) : navigate(`/setup/services?edit=${encodeURIComponent(s.serviceId)}`, { state: { from: window.location.pathname } }))}
          >
            {t('group.anotherPrice')}
          </TextButton>
        </section>
      )}
    </>
  )
}

/**
 * Once, on Today, for an owner who had picked a level: levels are gone, and what customers see now. It stays until it is
 * closed. Closed offline, it comes back with the next visit: then it is really remembered.
 */
export function LevelsGone({ view }: { view: PriceGroupView }) {
  const t = useT()
  const qc = useQueryClient()
  const [open, setOpen] = useState<Open>(null)
  const [closed, setClosed] = useState(false)
  if (!view.levelsGone || closed) return null
  async function close() {
    setClosed(true)
    try {
      await priceGroupApi.levelsGoneSeen()
      qc.setQueryData<PriceGroupView | null>(priceGroupKey, (v) => (v ? { ...v, levelsGone: false } : v))
    } catch {
      // Not remembered: asked again next time, which is better than never having said it
    }
  }
  return (
    <section aria-labelledby="levels-gone" className="ticket flex flex-col gap-2 rounded-3xl px-4 py-3">
      <div className="flex items-start gap-2">
        <h2 id="levels-gone" className="min-w-0 flex-1 font-display text-[1.375rem] leading-snug font-bold">
          {t('group.levelsGone')}
        </h2>
        <button type="button" aria-label={t('common.close')} onClick={() => void close()} className="-mt-2 -mr-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full">
          <LineIcon name="x" />
        </button>
      </div>
      {view.now ? (
        <p className="text-lg leading-snug">{t('group.levelsGoneBody', { group: groupText(view.now) })}</p>
      ) : (
        <>
          <p className="text-lg leading-snug">{t('group.levelsNone')}</p>
          {view.bridalOnly ? (
            <p className="leading-snug">{t('group.bridal')}</p>
          ) : (
            <>
              {view.fromPrices?.[0] ? (
                <FixedPrice service={view.fromPrices[0]} to="/setup/services" />
              ) : (
                <>
                  <WhatToAdd view={view} />
                  <AddServices to="/setup/services" />
                </>
              )}
            </>
          )}
        </>
      )}
      {view.now && view.correctsUntil && <p className="leading-snug">{t('group.levelsFix')}</p>}
      {waiting(view) ? (
        <Told />
      ) : (
        !view.bridalOnly && (
          <Pair>
            {view.now && (
              <Button variant="secondary" className="font-semibold" onClick={() => setOpen('how')}>
                {t('group.how')}
              </Button>
            )}
            <Button variant="secondary" className="font-semibold" onClick={() => setOpen('wrong')}>
              {t('group.wrong')}
            </Button>
          </Pair>
        )
      )}
      <GroupSheets view={view} open={open} onOpen={setOpen} prices="/setup/services" />
    </section>
  )
}

/** While the group is read (the size of what comes), and when it couldn't be: a line and Try again; the screen goes on. */
export function GroupPending({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const t = useT()
  if (!failed) {
    return (
      <div className="h-14 animate-pulse rounded-2xl bg-raised motion-reduce:animate-none">
        <span role="status" className="sr-only">
          {t('common.loading')}
        </span>
      </div>
    )
  }
  return (
    <div role="status" className="flex min-h-14 flex-wrap items-center gap-x-3 rounded-2xl border border-line bg-surface px-4">
      <p className="min-w-0 flex-1 leading-snug text-muted">{t('group.failed')}</p>
      <TextButton onClick={onRetry}>{t('common.retry')}</TextButton>
    </div>
  )
}
