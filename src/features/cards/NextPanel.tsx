import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { cardsApi, cardsKey, type NextCard, type OwnerCard } from '../../api/cards'
import { isApiError, messageOf } from '../../api/errors'
import { Button, ErrorBanner } from '../../components/ui'
import type { CardInput } from '../../cards'
import { useT } from '../../i18n'
import { useOnline } from '../../lib/useOnline'
import { useWriteToUsHref } from '../help/HelpButton'
import { SLUG } from './model'
import { Art } from './parts'
import { reasonKey, sameKey } from './reasons'

/** What waits beside the card he has: being checked, or refused with the way out. */
export function NextPanel({ card, next, live, refused, newPhoto, main, onAnswered }: {
  card: OwnerCard
  next: NextCard
  live: CardInput | null
  /** The card that was refused, drawn small beside the reason; null when its picture is gone */
  refused: CardInput | null
  newPhoto: boolean
  main: boolean
  onAnswered: () => void
}) {
  const t = useT()
  const qc = useQueryClient()
  const online = useOnline()
  const navigate = useNavigate()
  const writeToUs = useWriteToUsHref()
  const [busy, setBusy] = useState<'ask' | 'drop' | null>(null)
  const [error, setError] = useState<unknown>(null)
  const { kind } = card
  const birthday = kind === 'BIRTHDAY'
  const ad = kind === 'NEW_PEOPLE'
  const words = next.refused?.part === 'WORDS'
  // Not this picture or these words by themselves: a card with the same was taken off
  const whole = next.refused?.part === 'CARD'
  const part = next.refused?.part === 'WORDS' ? 'WORDS' : 'PICTURE'

  const picture = refused && (
    <span className="w-11 shrink-0 self-start overflow-hidden rounded-md" data-testid="refused-card">
      <Art card={refused} />
    </span>
  )

  async function call(what: 'ask' | 'drop') {
    setBusy(what)
    setError(null)
    try {
      qc.setQueryData(cardsKey, await (what === 'ask' ? cardsApi.askNext(kind) : cardsApi.dropNext(kind)))
      onAnswered()
    } catch (e) {
      // Decided meanwhile (or another phone put it away): read how it stands now
      if (!isApiError(e, 'NOTHING_REFUSED')) setError(e)
      void qc.invalidateQueries({ queryKey: cardsKey })
    } finally {
      setBusy(null)
    }
  }

  const dontUse = (
    <Button variant="ghost" className="self-start px-0!" busy={busy === 'drop'} disabled={!online} onClick={() => void call('drop')}>
      <span className="text-link">{t(whole ? 'cards.dontUseCard' : newPhoto || next.refused?.part === 'PICTURE' ? 'cards.dontUsePhoto' : 'cards.dontUseWords')}</span>
    </Button>
  )

  return (
    <>
      {next.state === 'CHECKING' ? (
        <div className="flex items-center gap-3 rounded-2xl bg-raised p-3 text-sm">
          {live && (
            <span className="w-11 shrink-0 overflow-hidden rounded-md">
              <Art card={live} />
            </span>
          )}
          <p className="min-w-0">
            {t(!next.goesOn ? 'cards.wontGo' : live ? 'cards.earlierStays' : birthday ? 'cards.untilThenWish' : ad ? 'cards.untilThenAd' : 'cards.untilThen')}
          </p>
        </div>
      ) : whole ? (
        <>
          <div role="status" className="flex gap-3 rounded-2xl border border-warn/40 bg-warn/10 p-3 text-sm">
            {picture}
            <div className="min-w-0">
              <p className="font-semibold">{t('cards.cardRefused')}</p>
              <p>{t(sameKey(next.refused?.reason))}</p>
            </div>
          </div>
          <Button variant={main ? 'primary' : 'secondary'} onClick={() => navigate(`/salon/cards/${SLUG[kind]}/choose`, { state: { from: '/salon/cards' } })}>
            {t('cards.chooseAnother')}
          </Button>
          <Button variant="secondary" onClick={() => navigate(writeToUs)}>
            {t('share.writeToUs')}
          </Button>
        </>
      ) : (
        <>
          <div role="status" className="flex gap-3 rounded-2xl border border-warn/40 bg-warn/10 p-3 text-sm">
          {picture}
          <p className="min-w-0">
            {t(words ? 'cards.refusedWords' : live ? 'cards.refusedNewPhoto' : 'cards.refusedPhoto')}{' '}
            <span className="font-semibold">{t(reasonKey(part, next.refused?.reason))}</span>
            {!live && !card.card && <span> {t(birthday ? 'cards.thenWish' : ad ? 'cards.untilThenAd' : 'cards.thenWords')}</span>}
          </p>
          </div>
          {next.refused?.reason === 'PRICE' && (
            <Button variant="secondary" onClick={() => navigate('/salon/offers/new', { state: { from: '/salon/cards' } })}>
              {t('dash.makeOffer')}
            </Button>
          )}
          <Button variant={main ? 'primary' : 'secondary'} onClick={() => navigate(`/salon/cards/${SLUG[kind]}/choose`, { state: { from: '/salon/cards' } })}>
            {t(words ? 'cards.writeOther' : 'cards.pickAnother')}
          </Button>
          {next.canAsk && (
            <Button variant="ghost" busy={busy === 'ask'} disabled={!online} onClick={() => void call('ask')}>
              <span className="text-link">{t('cards.mistake')}</span>
            </Button>
          )}
        </>
      )}
      {error !== null && <ErrorBanner message={messageOf(error)} />}
      {dontUse}
    </>
  )
}
