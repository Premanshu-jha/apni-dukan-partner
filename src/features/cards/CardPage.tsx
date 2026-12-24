import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { cardsApi, cardsKey, useSalonCards, type CardKind, type OwnerCard, type Rounded, type SalonCards, type SavedCard } from '../../api/cards'
import { messageOf } from '../../api/errors'
import { usePause } from '../../api/salon'
import { useShop } from '../../api/shop'
import { Button, ErrorBanner, Page, Pill, Sheet, Switch } from '../../components/ui'
import { useLanguage, useT } from '../../i18n'
import { dateTimeIst } from '../../lib/ist'
import { useOnline } from '../../lib/useOnline'
import { CardsFailed, CardsLoading, HIDDEN_KEY } from './CardsPage'
import { EyeIcon } from './icons'
import { atLeast, cardOfKind, kindOf, savedInput, shortDay, SLUG, TITLE_KEY } from './model'
import { Big, OwnSaid, Reach, Stage } from './parts'
import { StatusButton } from './status'

/** The two pages of a card that is on: its own page, and the one right after "Use this". */
function useOnCard() {
  const kind = kindOf(useParams().kind)
  const cards = useSalonCards()
  const card = kind && cards.data ? cardOfKind(cards.data, kind) : undefined
  return { kind, cards, card }
}

function Waiting({ title, cards }: { title: string; cards: ReturnType<typeof useSalonCards> }) {
  return (
    <Page back="/salon/cards" title={title}>
      {cards.isError ? <CardsFailed error={cards.error} onRetry={() => void cards.refetch()} /> : <CardsLoading />}
    </Page>
  )
}

export function CardPage() {
  const t = useT()
  const { kind, cards, card } = useOnCard()
  if (!kind || cards.data === null) return <Navigate to="/salon/cards" replace />
  const title = t(TITLE_KEY[kind])
  if (!cards.data) return <Waiting title={title} cards={cards} />
  // A card that is paused, hidden or has nobody to book keeps its page, so that it can be stopped
  const has = card?.state === 'ON' || card?.state === 'PAUSED' || card?.state === 'HIDDEN' || card?.state === 'NOT_BOOKABLE'
  if (!has || !card?.card) return <Navigate to="/salon/cards" replace />
  return <Own kind={kind} title={title} cards={cards.data} card={card} saved={card.card} />
}

function Own({ kind, title, cards, card, saved }: { kind: CardKind; title: string; cards: SalonCards; card: OwnerCard; saved: SavedCard }) {
  const t = useT()
  const lang = useLanguage()
  const shop = useShop()
  const navigate = useNavigate()
  const birthday = kind === 'BIRTHDAY'
  const ad = kind === 'NEW_PEOPLE'
  const path = `/salon/cards/${SLUG[kind]}`
  const input = savedInput(shop, cards, lang, kind, saved)
  const pause = usePause()
  const [stopping, setStopping] = useState(false)
  const counts = card.last30Days
  const numbers: [Rounded | null, string][] = counts
    ? [
        [counts.shownTo, 'cards.shownTo'],
        [counts.opened, 'cards.opened'],
        ...(ad && saved.showPhone ? ([[counts.tappedCall, 'cards.tappedCall']] as [Rounded | null, string][]) : []),
        ...(!birthday && saved.link ? ([[counts.openedLink, 'cards.openedLink']] as [Rounded | null, string][]) : []),
        ...(!birthday ? ([[counts.booked, 'cards.thenBooked']] as [Rounded | null, string][]) : []),
      ]
    : []
  const from = { state: { from: path } }
  return (
    <Page back="/salon/cards" title={title}>
      <Stage>
        <Big card={input} width={196} room="29rem" />
        <OwnSaid input={input} words={saved.words} className="text-center" />
        {card.state !== 'ON' && <Pill tone="warn">{t(card.state === 'HIDDEN' ? 'cards.hiddenPill' : 'cards.notShowing')}</Pill>}
        {card.state === 'PAUSED' && pause.data?.pausedUntil && <p className="text-center text-sm">{t('cards.pausedUntil', { time: dateTimeIst(pause.data.pausedUntil) })}</p>}
        {card.state === 'NOT_BOOKABLE' && <p className="text-center text-sm">{t('cards.notBookable')}</p>}
        {card.state === 'HIDDEN' && <p className="text-center text-sm">{t(HIDDEN_KEY[kind])}</p>}
        {card.state === 'ON' && card.onSince && (
          <div>
            <Pill tone="good">
              <span aria-hidden>✓&nbsp;</span>
              {t('cards.onSince', { date: shortDay(card.onSince) })}
            </Pill>
          </div>
        )}
      </Stage>
      {counts && (
        <section aria-labelledby="card-counts" className="rounded-3xl border border-line bg-surface p-4">
          <h2 id="card-counts" className="mb-3 font-semibold">
            {t('cards.last30')}
          </h2>
          <dl className="flex flex-wrap justify-center gap-y-3 text-center">
            {numbers.map(([n, label]) => (
              <div key={label} className={`flex flex-col-reverse justify-end gap-1 px-1 ${birthday ? 'w-1/2' : 'w-1/3'}`}>
                <dt className="text-xs leading-tight break-words text-muted">{t(label)}</dt>
                {atLeast(n) === null ? (
                  <dd className="text-sm leading-8 font-semibold">{t('cards.fewerThan5')}</dd>
                ) : (
                  <dd className={`font-display text-2xl font-bold ${label === 'cards.thenBooked' ? 'text-good' : ''}`}>{atLeast(n)}</dd>
                )}
              </div>
            ))}
          </dl>
        </section>
      )}
      {kind === 'NEXT_VISIT' && card.state === 'ON' && shop.status === 'APPROVED' && (
        <>
          <StatusButton card={input} label={t('cards.status')} />
          <p className="-mt-2 text-center text-sm text-muted">{t('cards.how')}</p>
        </>
      )}
      <Button variant="secondary" onClick={() => navigate(`${path}/look`, from)}>
        <EyeIcon />
        {t('cards.see')}
      </Button>
      {card.tryAnother && (
        <div className="flex flex-col gap-1">
          <Button variant="secondary" onClick={() => navigate(`${path}/choose`, from)}>
            {t('cards.tryAnother')}
          </Button>
          <p className="text-center text-sm text-balance text-muted">{t('cards.tryAnotherWhy')}</p>
        </div>
      )}
      <div className="grid grid-cols-2">
        <Button variant="ghost" onClick={() => navigate(`${path}/choose`, from)}>
          <span className="text-link">{t('cards.change')}</span>
        </Button>
        <Button variant="ghost" onClick={() => setStopping(true)}>
          <span className="text-link">{t('cards.stop')}</span>
        </Button>
      </div>
      {!ad && <Reach />}
      <StopSheet kind={kind} saved={saved} open={stopping} onClose={() => setStopping(false)} />
    </Page>
  )
}

function StopSheet({ kind, saved, open, onClose }: { kind: CardKind; saved: SavedCard; open: boolean; onClose: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const online = useOnline()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const birthday = kind === 'BIRTHDAY'
  // Stopping leaves his number on cards already sent: said, with the switch that takes it off right here
  const [hadNumber] = useState(saved.showPhone && kind !== 'NEW_PEOPLE')
  async function hideNumber() {
    setBusy(true)
    setError(null)
    try {
      qc.setQueryData(cardsKey, await cardsApi.setPhone(kind, false))
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }
  async function stop() {
    setBusy(true)
    setError(null)
    try {
      const next = await cardsApi.setOn(kind, false)
      navigate('/salon/cards', { replace: true })
      qc.setQueryData(cardsKey, next)
    } catch (e) {
      setError(e)
      setBusy(false)
    }
  }
  return (
    <Sheet open={open} title={t(birthday ? 'cards.stopTitleBirthday' : 'cards.stopTitle')} onClose={onClose} busy={busy}>
      <div className="flex flex-col gap-3">
        <p>{t(birthday ? 'cards.stopBodyBirthday' : kind === 'NEW_PEOPLE' ? 'cards.stopBodyAd' : 'cards.stopBody')}</p>
        {hadNumber && !saved.showPhone && <p role="status" className="rounded-2xl border border-line bg-raised p-3 text-sm">{t('cards.numberIsOff')}</p>}
        {hadNumber && saved.showPhone && (
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-raised p-3">
            <p className="min-w-0 flex-1 text-sm">{t('cards.stopKeepsNumber')}</p>
            <Switch label={t('cards.showNumber')} checked={saved.showPhone} disabled={!online || busy} onChange={(on) => !on && void hideNumber()} />
          </div>
        )}
        {error !== null && <ErrorBanner message={messageOf(error)} />}
        <Button variant="danger" busy={busy} disabled={!online} onClick={() => void stop()}>
          {t('cards.stopConfirm')}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          <span className="text-link">{t('cards.keepOn')}</span>
        </Button>
      </div>
    </Sheet>
  )
}

/** Right after "Use this": the card is on. For the next visit, the one thing left is his WhatsApp Status. */
export function DonePage() {
  const t = useT()
  const lang = useLanguage()
  const shop = useShop()
  const navigate = useNavigate()
  const location = useLocation()
  const { kind, cards, card } = useOnCard()
  const [shared, setShared] = useState(false)
  const [stopping, setStopping] = useState(false)
  if (!kind || cards.data === null) return <Navigate to="/salon/cards" replace />
  if (!cards.data) return <Waiting title={t('cards.title')} cards={cards} />
  if (card?.state !== 'ON' || !card.card) return <Navigate to="/salon/cards" replace />
  const birthday = kind === 'BIRTHDAY'
  const path = `/salon/cards/${SLUG[kind]}`
  const input = savedInput(shop, cards.data, lang, kind, card.card)
  const ad = kind === 'NEW_PEOPLE'
  const status = kind === 'NEXT_VISIT' && shop.status === 'APPROVED'
  const done = () => navigate('/salon/cards', { replace: true })
  return (
    <Page back="/salon/cards" title={t('cards.title')}>
      <Stage>
        <Big card={input} width={258} room="27rem" />
        <OwnSaid input={input} words={card.card.words} className="text-center" />
      </Stage>
      <div role="status" className="flex flex-col gap-1 text-center">
        <h2 className="flex items-center justify-center gap-2.5 font-display text-2xl font-bold text-good">
          <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-good text-bg">
            ✓
          </span>
          {t('cards.on')}
        </h2>
        <p className="text-balance text-muted">{t(birthday ? 'cards.onBirthday' : ad ? 'cards.onAd' : 'cards.onNext')}</p>
      </div>
      {ad ? (
        <>
          {/* He won't come across it himself: looking at it is the main thing to do now */}
          <div className="flex flex-col gap-2 rounded-2xl bg-raised p-3 pl-4">
            <p className="text-sm">{t('cards.ownAppNote')}</p>
            <Button onClick={() => navigate(`${path}/look`)}>
              <EyeIcon />
              {t('cards.see')}
            </Button>
          </div>
          {card.fewPeople && <p className="rounded-xl bg-raised px-3 py-2.5 text-sm">{t('cards.fewPeople')}</p>}
          <Button variant="secondary" onClick={done}>
            {t('cards.done')}
          </Button>
        </>
      ) : status ? (
        <>
          <div className="flex flex-col gap-2">
            {/* One button throughout: the picture it shares is drawn once */}
            <StatusButton card={input} label={t(shared ? 'cards.openAgain' : 'cards.status')} variant={shared ? 'secondary' : 'primary'} onShared={() => setShared(true)} />
            <p className="text-center text-sm text-balance text-muted">{t(shared ? 'cards.posted' : 'cards.howReady')}</p>
          </div>
          {shared ? (
            <Button onClick={done}>{t('cards.done')}</Button>
          ) : (
            <Button variant="secondary" onClick={() => navigate(`${path}/look`)}>
              <EyeIcon />
              {t('cards.see')}
            </Button>
          )}
        </>
      ) : (
        <div className="flex flex-col gap-2">
          <Button onClick={done}>{t('cards.done')}</Button>
          <Button variant="secondary" onClick={() => navigate(`${path}/look`, { state: location.state })}>
            <EyeIcon />
            {t('cards.see')}
          </Button>
        </div>
      )}
      <div className="mt-auto grid grid-cols-2">
        <Button variant="ghost" onClick={() => navigate(`${path}/choose`)}>
          <span className="text-link">{t('cards.change')}</span>
        </Button>
        <Button variant="ghost" onClick={() => setStopping(true)}>
          <span className="text-link">{t('cards.stop')}</span>
        </Button>
      </div>
      <StopSheet kind={kind} saved={card.card} open={stopping} onClose={() => setStopping(false)} />
    </Page>
  )
}
