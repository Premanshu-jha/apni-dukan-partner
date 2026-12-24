import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { cardsApi, cardsKey, useSalonCards, type OwnerCard, type SalonCards } from '../../api/cards'
import { messageOf } from '../../api/errors'
import { usePause } from '../../api/salon'
import { useShop } from '../../api/shop'
import { useSubscription } from '../../api/subscription'
import { Banner, Button, ErrorBanner, ErrorSupportLink, Page, Pill } from '../../components/ui'
import { useLanguage, useT } from '../../i18n'
import { dateTimeIst, timeIst } from '../../lib/ist'
import { useNow } from '../../lib/useNow'
import { useOnline } from '../../lib/useOnline'
import { cameFrom } from '../shop/Register'
import { inTrial } from '../subscription/plans'
import { dayIst } from '../subscription/text'
import { EyeIcon, WifiOffIcon } from './icons'
import { adOf, atLeast, canChooseCard, cardInput, firstDesign, firstLine, savedInput, SLUG, TITLE_KEY, toSave } from './model'
import { adviceKey, Art, OwnSaid, Reach } from './parts'
import { NextPanel } from './NextPanel'
import { readDraft } from './ownDraft'
import { takenKey } from './reasons'
import { StatusButton } from './status'

/** A card that stops here until its owner does something: that button is the screen's main one. */
const wantsAction = (c: OwnerCard) => c.state === 'NONE' || c.state === 'REMINDERS_OFF' || c.state === 'TAKEN_OFF'

export function CardsLoading() {
  const t = useT()
  const bar = (c: string) => <span className={`block animate-pulse rounded-lg bg-raised ${c}`} />
  return (
    <>
      <p role="status" className="sr-only">
        {t('cards.loading')}
      </p>
      {bar('h-20 w-full rounded-2xl')}
      {[0, 1].map((i) => (
        <div key={i} aria-hidden className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4">
          <div className="flex gap-3.5">
            {bar('h-[145px] w-[116px] rounded-xl')}
            <div className="flex flex-1 flex-col gap-3">
              {bar('h-6 w-4/5')}
              {bar('h-4 w-full')}
              {bar('h-4 w-3/5')}
            </div>
          </div>
          {bar('h-12 w-full rounded-xl')}
        </div>
      ))}
    </>
  )
}

export function CardsFailed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useT()
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 pb-16 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-raised text-link">
        <WifiOffIcon size={38} />
      </span>
      <h2 className="font-display text-xl font-semibold">{t('cards.failedTitle')}</h2>
      <p className="text-balance text-muted">{t('cards.failedBody')}</p>
      <Button className="w-full" onClick={onRetry}>
        {t('common.retry')}
      </Button>
      <ErrorSupportLink message={messageOf(error)} />
    </div>
  )
}

/** "My own card" (the owner): the two cards, what each is doing now, and what did it. */
export function CardsPage() {
  const t = useT()
  const location = useLocation()
  const back = cameFrom(location, '/setup')
  const cards = useSalonCards()
  return (
    <Page back={back} title={t('cards.title')}>
      {cards.data ? (
        <Cards cards={cards.data} readAt={cards.dataUpdatedAt} />
      ) : cards.data === null ? (
        <Navigate to="/" replace />
      ) : cards.isError ? (
        <CardsFailed error={cards.error} onRetry={() => void cards.refetch()} />
      ) : (
        <CardsLoading />
      )}
    </Page>
  )
}

function Cards({ cards, readAt }: { cards: SalonCards; readAt: number }) {
  const t = useT()
  const online = useOnline()
  const first = cards.cards.every((c) => c.state === 'NONE')
  // One orange button on the screen: a refusal's way out first, else the first card that waits for him
  const can = cards.cards.filter((c) => canChooseCard(cards, c.kind))
  const main = (can.find((c) => c.next?.state === 'REFUSED') ?? can.find(wantsAction))?.kind
  return (
    <>
      {!online && <Banner tone="warn">{t('cards.offline', { time: timeIst(new Date(readAt).toISOString()) })}</Banner>}
      {first && <p className="text-muted">{t('cards.intro')}</p>}
      <SalonState cards={cards} />
      {cards.canChoose && <Reach />}
      {cards.cards.map((c) => (
        <Slot key={c.kind} cards={cards} card={c} main={c.kind === main} />
      ))}
      <TrialNote cards={cards} at="under" />
      {cards.cards.some((c) => c.state === 'ON') && <p className="text-sm text-muted">{t('cards.countsNote')}</p>}
    </>
  )
}

/** Why cards may not be going out, or what customers will find, said once above both. */
function SalonState({ cards }: { cards: SalonCards }) {
  const t = useT()
  const shop = useShop()
  const pause = usePause()
  const now = useNow()
  const navigate = useNavigate()
  const until = pause.data?.pausedUntil
  const paused = shop.status === 'APPROVED' && Boolean(until && Date.parse(until) > now)
  if (!cards.canChoose || !cards.sends) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-raised p-4">
        <p>
          <span className="font-semibold">{t('cards.startBanner')}</span> <span className="text-muted">{t('cards.startBannerRest')}</span>
        </p>
        <Button onClick={() => navigate('/subscription/plan')}>{t('plans.changePlan')}</Button>
      </div>
    )
  }
  return (
    <>
      {shop.status === 'SUSPENDED' ? (
        <Banner tone="warn" live={false}>
          <span className="font-semibold">{t('cards.offBanner')}</span> {t('cards.offBannerRest')}
        </Banner>
      ) : shop.status !== 'APPROVED' ? (
        <Banner tone="warn" live={false}>
          <span className="font-semibold">{t('share.notLiveTitle')}.</span> {t('cards.notLiveBanner')}
        </Banner>
      ) : null}
      {paused && (
        <Banner tone="warn" live={false}>
          {t('share.paused', { time: dateTimeIst(until!) })}{' '}
          <Link to="/salon/day" className="inline-flex min-h-11 items-center font-medium underline">
            {t('share.resumeLink')}
          </Link>
        </Banner>
      )}
      <TrialNote cards={cards} at="top" />
    </>
  )
}

/** When the free trial ends and what stops then: under the cards, and on top in its last 7 days. */
function TrialNote({ cards, at }: { cards: SalonCards; at: 'top' | 'under' }) {
  const t = useT()
  const sub = useSubscription()
  const now = useNow()
  if (!cards.canChoose || !cards.sends || !sub.data || !inTrial(sub.data, now)) return null
  const soon = Date.parse(sub.data.trialEndsAt!) - now <= 7 * 24 * 3600_000
  if (soon !== (at === 'top')) return null
  return (
    <Banner tone="info" live={false}>
      {t('cards.trialBanner', { date: dayIst(sub.data.trialEndsAt!) })}
      {cards.cards.some((c) => c.kind === 'NEW_PEOPLE') && ` ${t('cards.trialAd')}`}
    </Banner>
  )
}

const PILLS: Partial<Record<OwnerCard['state'], { tone: 'good' | 'brand' | 'warn' | 'muted'; key: string }>> = {
  ON: { tone: 'good', key: 'cards.on' },
  OFF: { tone: 'muted', key: 'cards.stopped' },
  NOT_LIVE: { tone: 'brand', key: 'cards.ready' },
  OFF_THE_APP: { tone: 'muted', key: 'cards.savedNotGoing' },
  PLAN: { tone: 'muted', key: 'cards.savedNotGoing' },
  REMINDERS_OFF: { tone: 'warn', key: 'cards.readyNotGoing' },
  TAKEN_OFF: { tone: 'warn', key: 'cards.takenOff' },
  CHECKING: { tone: 'muted', key: 'cards.savedNotGoing' },
  REFUSED: { tone: 'muted', key: 'cards.savedNotGoing' },
  HIDDEN: { tone: 'muted', key: 'cards.hiddenPill' },
  PAUSED: { tone: 'warn', key: 'cards.notShowing' },
  NOT_BOOKABLE: { tone: 'warn', key: 'cards.notShowing' },
}
/** What a card our team is checking means for what goes out. */
export const HIDDEN_KEY: Record<OwnerCard['kind'], string> = { NEXT_VISIT: 'cards.hiddenNext', BIRTHDAY: 'cards.hiddenBirthday', NEW_PEOPLE: 'cards.hiddenAd' }
const DIM: ReadonlySet<OwnerCard['state']> = new Set(['OFF', 'OFF_THE_APP', 'PLAN', 'TAKEN_OFF', 'CHECKING', 'REFUSED', 'HIDDEN', 'PAUSED', 'NOT_BOOKABLE'])

function Slot({ cards, card, main }: { cards: SalonCards; card: OwnerCard; main: boolean }) {
  const t = useT()
  const shop = useShop()
  const lang = useLanguage()
  const qc = useQueryClient()
  const online = useOnline()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const { kind, state } = card
  const birthday = kind === 'BIRTHDAY'
  const path = `/salon/cards/${SLUG[kind]}`
  // The ad to new people: seen in the customer app by people who haven't booked, never sent with a message
  const ad = kind === 'NEW_PEOPLE'
  const can = canChooseCard(cards, kind)
  const locked = ad && !can && (state === 'NONE' || state === 'PLAN')
  const honest = ad && card.fewPeople
  const pause = usePause()
  const name = t(TITLE_KEY[kind])
  const saved = card.card
  const next = card.next ?? null
  // While something new is checked it is shown (with the wheel); refused, the card he has stays
  const shown = next?.state === 'CHECKING' ? next.card : saved
  const input = shown ? savedInput(shop, cards, lang, kind, shown) : cardInput(shop, cards.services, lang, kind, defaultCard(cards, kind), adOf(cards, kind))
  // What goes out today
  const live = saved ? savedInput(shop, cards, lang, kind, saved) : null
  const newPhoto = next !== null && next.card.design === 0 && next.card.photoFileId !== saved?.photoFileId
  const pill = next
    ? next.state === 'CHECKING'
      ? { tone: 'brand' as const, key: next.withOurTeam ? 'cards.withTeamPill' : newPhoto ? 'cards.checkingPhoto' : 'cards.checkingWords' }
      : saved && state === 'ON'
        ? { tone: 'good' as const, key: 'cards.earlierOn' }
        : saved
          ? PILLS[state]
          : { tone: 'muted' as const, key: ad ? 'cards.hiddenPill' : 'cards.wordsOnly' }
    : PILLS[state]
  // Not sent yet: the photo he picked is still on this phone
  // What he chose and has not sent is still on this phone
  const draft = next?.state === 'CHECKING' ? null : readDraft(shop.id, kind)
  const unsent = !next && cards.own !== 'OFF' && Boolean(draft?.sending)
  const started = Boolean(draft) && !unsent && can
  // Something was answered or put away here: the eye and the screen reader go to this card's name
  const heading = useRef<HTMLSpanElement>(null)
  const [answered, setAnswered] = useState(0)
  useEffect(() => {
    if (answered) heading.current?.focus()
  }, [answered])
  // Said only while it is going out, or will once there is a card
  const goes = !ad && cards.canChoose && cards.sends && (state === 'ON' || state === 'NONE' || state === 'NOT_LIVE')
  const counts = card.last30Days
  const from = { state: { from: '/salon/cards' } }

  async function turnOn() {
    setBusy(true)
    setError(null)
    try {
      qc.setQueryData(cardsKey, await cardsApi.setOn(kind, true))
      setAnswered((n) => n + 1)
    } catch (e) {
      setError(e)
      void qc.invalidateQueries({ queryKey: cardsKey })
    } finally {
      setBusy(false)
    }
  }

  // Its own page, where it can also be stopped
  const opens = state === 'ON' || state === 'PAUSED' || ((state === 'HIDDEN' || state === 'NOT_BOOKABLE') && saved !== null)
  const top = (
    <>
      <span className="relative block w-[116px] shrink-0 self-start overflow-hidden rounded-xl shadow-[0_6px_18px_rgb(2_8_24/0.5)] ring-1 ring-line">
        <span className={`block ${next?.state === 'CHECKING' || DIM.has(state) ? 'opacity-45' : ''}`}>
          <Art card={input} />
        </span>
        {next?.state === 'CHECKING' && !next.withOurTeam && (
          <span aria-hidden className="absolute top-1/2 left-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 animate-spin motion-reduce:animate-none rounded-full border-4 border-ink/20 border-t-brand" />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <span ref={heading} tabIndex={-1} className="font-display text-lg leading-snug font-semibold">
          {name}
        </span>
        {pill && (
          <Pill tone={pill.tone} wrap>
            {pill.tone === 'good' && <span aria-hidden>✓&nbsp;</span>}
            {t(pill.key)}
          </Pill>
        )}
        {goes && <span className="text-sm text-muted">{t(birthday ? 'cards.birthdayWith' : 'cards.nextWith')}</span>}
        <OwnSaid input={input} words={shown?.words} className="text-sm" />
        {state === 'NONE' && !ad && <span className="text-sm text-muted">{t(cards.canChoose && shop.status === 'APPROVED' ? 'cards.plain' : 'cards.noCard')}</span>}
        {ad && state === 'PLAN' && <span className="text-sm text-muted">{t('cards.proOnly')}</span>}
        {state === 'HIDDEN' && !next && <span className="text-sm">{t(HIDDEN_KEY[kind])}</span>}
        {state === 'PAUSED' && pause.data?.pausedUntil && <span className="text-sm">{t('cards.pausedUntil', { time: dateTimeIst(pause.data.pausedUntil) })}</span>}
        {state === 'NOT_BOOKABLE' && <span className="text-sm">{t('cards.notBookable')}</span>}
        {state === 'NOT_LIVE' && <span className="text-sm text-muted">{t('cards.startsWhenLive')}</span>}
        {state === 'REMINDERS_OFF' && <span className="text-sm">{t('cards.remindersOff')}</span>}
        {state === 'OFF' && <span className="text-sm text-muted">{t(birthday ? 'cards.stoppedBirthday' : ad ? 'cards.stoppedAd' : 'cards.stoppedNext')}</span>}
        {state === 'TAKEN_OFF' && <span className="text-sm">{t(takenKey(card.takenOff?.reason))}</span>}
        {state === 'ON' && !next && counts && <Counted counts={counts} birthday={birthday} />}
        {next?.state === 'CHECKING' && <span className="text-sm text-muted">{t(next.afterApproval ? 'cards.checkWhenLive' : next.withOurTeam ? 'cards.withOurTeam' : 'cards.checkingNote')}</span>}
        {opens && <span className="text-sm font-semibold text-link">{t('cards.seeMore')}</span>}
      </span>
      {opens && (
        <span aria-hidden className="self-center text-xl text-muted">
          ›
        </span>
      )}
    </>
  )

  const choose = () => navigate(`${path}/choose`, from)
  const secondaryChange = (
    <Button variant="secondary" onClick={choose}>
      {t('cards.change')}
    </Button>
  )
  return (
    <section aria-label={name} className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4">
      {opens ? (
        <Link to={path} {...from} className="flex w-full gap-3.5 text-left">
          {top}
        </Link>
      ) : (
        <div className="flex gap-3.5">{top}</div>
      )}
      {/* Longer than the room beside the picture: the whole width */}
      {ad && (state === 'NONE' || locked) && (
        <>
          <p className="text-sm">{t('cards.newPeopleWhat')}</p>
          <p className="-mt-1.5 text-sm text-muted">{t('cards.newPeopleTurns')}</p>
        </>
      )}
      {locked && (
        <>
          {state === 'NONE' && (
            <p className="text-sm">
              <span className="font-semibold">{t('cards.comesWithPro')}</span> {honest && t('cards.fewPeople')}
            </p>
          )}
          <Button variant="secondary" onClick={() => navigate('/subscription/plan', from)}>
            {t('cards.seePro')}
          </Button>
          <p className="-mt-1 text-center text-sm text-muted">{t('cards.planSame')}</p>
        </>
      )}
      {honest && !locked && (state === 'NONE' || state === 'ON') && <p className="rounded-xl bg-raised px-3 py-2.5 text-sm">{t('cards.fewPeople')}</p>}
      {!next && can && state === 'NONE' && (
        <Button variant={main ? 'primary' : 'secondary'} onClick={choose}>
          {t('cards.choose')}
        </Button>
      )}
      {!next && can && state === 'HIDDEN' && secondaryChange}
      {!next && state === 'PAUSED' && (
        <Button variant="secondary" onClick={() => navigate('/salon/day', from)}>
          {t('cards.startBookings')}
        </Button>
      )}
      {!next && state === 'NOT_BOOKABLE' && (
        <Button variant="secondary" onClick={() => navigate('/setup/staff', from)}>
          {t('cards.setUpStaff')}
        </Button>
      )}
      {!next && can && state === 'TAKEN_OFF' && (
        <Button variant={main ? 'primary' : 'secondary'} onClick={choose}>
          {t('cards.chooseAnother')}
        </Button>
      )}
      {!next && cards.canChoose && state === 'REMINDERS_OFF' && (
        <>
          <Button variant={main ? 'primary' : 'secondary'} onClick={() => navigate('/setup/services', from)}>
            {t('cards.turnOnReminders')}
          </Button>
          {secondaryChange}
        </>
      )}
      {!next && can && (state === 'NOT_LIVE' || state === 'OFF_THE_APP') && secondaryChange}
      {!next && can && state === 'OFF' && (
        <>
          <Button variant="secondary" busy={busy} disabled={!online} onClick={() => void turnOn()}>
            {t('cards.turnOnAgain')}
          </Button>
          {secondaryChange}
        </>
      )}
      {!next && state === 'ON' && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="px-4!" onClick={choose}>
              {t('cards.change')}
            </Button>
            {birthday || ad || shop.status !== 'APPROVED' ? (
              <Button variant="secondary" className="flex-1 px-3!" onClick={() => navigate(`${path}/look`, from)}>
                <EyeIcon />
                {t('cards.seeShort')}
              </Button>
            ) : (
              <StatusButton card={input} label={t('cards.statusShort')} variant="secondary" className="flex-1 px-3!" />
            )}
          </div>
          {!birthday && !ad && shop.status === 'APPROVED' && <p className="-mt-1 text-sm text-muted">{t('cards.how')}</p>}
          {saved?.link && <LinkAdvice cards={cards} card={card} />}
        </>
      )}
      {next && <NextPanel refused={next.state === 'REFUSED' && !(next.card.design === 0 && !next.card.photoUrl) ? savedInput(shop, cards, lang, kind, next.card) : null} card={card} next={next} live={live && state === 'ON' ? live : null} newPhoto={newPhoto} main={main} onAnswered={() => setAnswered((n) => n + 1)} />}
      {started && (
        <>
          <p className="text-sm font-medium">{t('cards.started')}</p>
          <Button variant="secondary" onClick={choose}>
            {t('cards.finishIt')}
          </Button>
        </>
      )}
      {unsent && (
        <>
          <p role="status" className="text-sm font-medium text-warn">
            {t('cards.didNotSend')}
          </p>
          <Button variant="secondary" onClick={choose}>
            {t('cards.sendAgain')}
          </Button>
        </>
      )}
      {error !== null && <ErrorBanner message={messageOf(error)} />}
    </section>
  )
}

const defaultCard = (cards: SalonCards, kind: OwnerCard['kind']) => {
  const design = firstDesign(cards, kind)
  return { design, line: firstLine(cards, kind, design), photo: (cards.photos.find((p) => p.front) ?? cards.photos[0])?.url }
}

function Counted({ counts, birthday }: { counts: NonNullable<OwnerCard['last30Days']>; birthday: boolean }) {
  const t = useT()
  const shown = atLeast(counts.shownTo)
  const opened = atLeast(counts.opened)
  const booked = atLeast(counts.booked)
  return (
    <>
      <span className="text-sm">{shown === null ? t('cards.shownFew') : t(opened === null ? 'cards.openedFew' : 'cards.shownOpened', { shown, opened: opened ?? '' })}</span>
      {!birthday && shown !== null && <span className="text-sm text-muted">{booked === null ? t('cards.bookedFew') : t('cards.booked', { count: booked })}</span>}
    </>
  )
}

/** The link can go private after he pasted it, and we never open it: the advice stays, with the way to take it off. */
function LinkAdvice({ cards, card }: { cards: SalonCards; card: OwnerCard }) {
  const t = useT()
  const qc = useQueryClient()
  const online = useOnline()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const saved = card.card!
  async function takeOff() {
    setBusy(true)
    setError(null)
    try {
      qc.setQueryData(cardsKey, await cardsApi.put(card.kind, toSave(cards, saved, { link: null })))
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-line bg-raised p-3 text-sm">
      <p>{t(adviceKey(saved.link!))}</p>
      <Button variant="ghost" className="self-start px-0! text-sm!" busy={busy} disabled={!online} onClick={() => void takeOff()}>
        <span className="text-link">{t('cards.takeLinkOff')}</span>
      </Button>
      {error !== null && <ErrorBanner message={messageOf(error)} />}
    </div>
  )
}
