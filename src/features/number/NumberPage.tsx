import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { messageOf } from '../../api/errors'
import { cardsApi, cardsKey, useSalonCards } from '../../api/cards'
import { numberKey, usePublicNumber, type PublicNumber } from '../../api/publicNumber'
import { useShop } from '../../api/shop'
import { Button, Card, ErrorState, Loading, Note, Page, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { useLeaveGuard } from '../../lib/leaveGuard'
import { helpHref } from '../help/links'
import { useMessageNews } from '../../lib/useMessageNews'
import { cameFrom } from '../shop/Register'
import { NumberPart, useNumberChoice } from './NumberPart'
import { bookingsText, numberText } from './words'

/** "Number to call" (/setup/number): the number customers can call, any time later. */
export function NumberPage() {
  const t = useT()
  const location = useLocation()
  const number = usePublicNumber()
  // From "Your number is off your salon's page" or "Customers see your new number": as it is now, not as this phone kept it
  const off = useMessageNews('off', number.refetch)
  const changed = useMessageNews('changed', number.refetch)
  const asked = off.asked || changed.asked
  const read = off.read && changed.read
  if (number.data && read && !(asked && number.isError)) return <TheNumber view={number.data} />
  return (
    <Page back={cameFrom(location, '/setup')} title={t('number.title')}>
      {number.isPending || !read ? <Loading /> : <ErrorState message={number.isError ? messageOf(number.error) : t('number.loadFailed')} onRetry={() => void number.refetch()} />}
    </Page>
  )
}

function TheNumber({ view }: { view: PublicNumber }) {
  const t = useT()
  const location = useLocation()
  const shop = useShop()
  const live = shop.status === 'APPROVED'
  const n = useNumberChoice(view)
  const [saved, setSaved] = useState(false)
  useLeaveGuard(n.dirty, t('register.unsaved'))
  // Said once it is really so: customers see it now, or once the salon is live; a landline first gets our call
  const done = saved && n.settled && !view.waiting ? t(view.shown && live ? 'number.changed' : live ? 'register.saved' : 'page.savedLater', { phone: numberText(view.number ?? '') }) : null
  const stops = live ? bookingsText(view) : null
  // Saved: its button is gone, so what is said about it takes the focus; nothing said: the question
  useEffect(() => {
    if (saved && n.settled) (document.getElementById('number-said') ?? document.getElementById('public-number-title'))?.focus()
  }, [saved, n.settled])
  const canSave = (n.pick === 'same' && !n.settled) || (n.kind === 'landline' && !n.settled)
  return (
    <Page
      back={cameFrom(location, '/setup')}
      title={t('number.title')}
      leaveWarning={n.dirty ? t('register.unsaved') : null}
      footer={
        canSave ? (
          <Button
            className="w-full"
            busy={n.busy}
            onClick={async () => {
              const next = await n.save()
              if (next) setSaved(true)
            }}
          >
            {t('common.save')}
          </Button>
        ) : undefined
      }
    >
      {done ? (
        <div id="number-said" tabIndex={-1} className="scroll-mt-20 rounded-xl outline-none">
          <Note tone="good" icon="check">
            {done}
          </Note>
        </div>
      ) : (
        <>
          {view.takenBack && <Note icon="phone">{t('number.takenBack')}</Note>}
          {stops && (
            <Note tone="warn" icon="warn">
              {stops}
            </Note>
          )}
          {view.refused && (
            <Note tone="warn" icon="phone">
              {t('number.refused')}
            </Note>
          )}
          {view.waiting && view.number && view.shown && <Note icon="phone">{t('number.oldShows', { phone: numberText(view.number) })}</Note>}
        </>
      )}
      <NumberPart n={n} signIn={view.signInNumber} sendHere onDone={() => setSaved(true)} />
      {view.needsAnswer && live && !view.takenBack && <OldSwitch />}
      {!view.takenBack && <NoNumber />}
    </Page>
  )
}

/** Taking the number back is ours to do: without one, new online bookings stop. What it costs is said before he writes. */
function NoNumber() {
  const t = useT()
  const [before, after = ''] = t('number.none').split('{write}')
  return (
    <p className="text-[0.9375rem] leading-relaxed text-muted">
      {before}
      <Link to={helpHref({ from: '/setup/number', about: t('number.title'), text: t('number.noneText'), write: true })} className="font-semibold whitespace-nowrap text-link underline underline-offset-4">
        {t('help.writeToUs')}
      </Link>
      {after}
    </p>
  )
}

/**
 * "Show my number" from an earlier card, still on: until she answers above, a salon from before goes on showing it because of that
 * switch, which isn't on the cards any more. Turned off here, on any plan. Once she answers, the number above is the only one.
 */
function OldSwitch() {
  const t = useT()
  const qc = useQueryClient()
  const cards = useSalonCards()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const card = cards.data?.cards.find((c) => c.kind === 'NEXT_VISIT')
  if (!card?.card?.showPhone && !card?.next?.card.showPhone) return null
  return (
    <Card className="flex flex-col gap-1">
      <p className="leading-snug">{t('number.oldSwitch')}</p>
      {error && (
        <Note tone="bad" icon="warn">
          {error}
        </Note>
      )}
      <TextButton
        className="self-start"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setError(null)
          try {
            qc.setQueryData(cardsKey, await cardsApi.hidePhone('NEXT_VISIT'))
            void qc.invalidateQueries({ queryKey: numberKey })
          } catch (e) {
            setError(messageOf(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        {t('number.oldSwitchOff')}
      </TextButton>
    </Card>
  )
}
