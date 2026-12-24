import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { offersApi, refreshOffers, useOffers, type OwnerOffer } from '../../api/offers'
import { useServices } from '../../api/salon'
import type { OfferMessage } from '../../api/offers'
import type { ServiceItem as Service } from '../../api/types'
import { rupees } from '../../lib/money'
import { cardMessageText, endText, publishedText } from './messageText'
import { useShop } from '../../api/shop'
import { messageOf } from '../../api/errors'
import { Banner, Button, Card, EmptyState, ErrorState, Loading, Page, Pill } from '../../components/ui'
import { can } from '../../lib/roles'
import { useLanguage, useT } from '../../i18n'
import { offerPrice, offerPrices, offerTitle, offerWhat, offerWhen } from './offerText'
import { serviceName } from '../../lib/serviceName'
import { FirstTimeHint } from '../guide/FirstTimeHint'
import { OfferResultLine } from '../pro/OfferResult'
import { cameFrom } from '../shop/Register'
import { NeedOlder } from '../help/NeedOlder'

/** How many offers the backend lists (SalonOfferService.LIST_SIZE). */
const OFFERS_LISTED = 100

/** Each state's words as a key (translated where shown, so they follow the language) and its colour. */
const STATE: Record<OwnerOffer['state'], { text: string; tone: 'good' | 'brand' | 'muted' }> = {
  RUNNING: { text: 'offers.stateRunning', tone: 'good' },
  UPCOMING: { text: 'offers.stateUpcoming', tone: 'brand' },
  ENDED: { text: 'offers.stateEnded', tone: 'muted' },
}

/**
 * Offers (owner and helpers see them; the owner makes and ends them): each offer with its state, how many customers
 * the message went to and the bookings it brought.
 */
export function Offers() {
  const t = useT()
  const offers = useOffers()
  const services = useServices()
  const owner = can(useShop().myRole).editSetup
  const location = useLocation()
  const state = location.state as { published?: number; message?: OfferMessage } | null
  // "Published…" is about the offer just made: gone once an offer is ended here
  const [endedOne, setEndedOne] = useState(false)
  const published = endedOne ? undefined : state?.published
  // An older backend's offers carry no message: its rules (the message straight away) are the ones then
  const oldRules = !!offers.data?.length && offers.data.every((o) => !o.message)
  // Catalog names are shown in the app's language: worded again when it changes
  const language = useLanguage()
  const names = useMemo(
    () => new Map((services.data ?? []).map((s) => [s.id, serviceName(s.name)])),
    [services.data, language], // serviceName reads the language
  )
  return (
    // Back where it was opened from (the Salon tab, More), else More
    <Page back={cameFrom(location, '/more')} title={t('offers.title')}>
      <FirstTimeHint screen="offers" text={owner ? t('guide.hintMakeOffer', { new: t('guide.quoted', { text: t('offers.newOffer') }) }) : t('guide.hintOffersHelper')} />
      <p className="text-sm text-muted">
        {t(oldRules ? 'offers.intro' : 'offers.msgIntro')}
      </p>
      {published !== undefined && (
        <Banner tone="good">
          {state?.message
            ? publishedText(t, state.message)
            : published === 0 ? t('offers.publishedNoMessage') : t('offers.published', { count: published })}
        </Banner>
      )}
      {owner && (
        <Link to="/salon/offers/new" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-action active:bg-action-deep px-5 font-semibold text-action-ink">
          {t('offers.newOffer')}
        </Link>
      )}
      {offers.isPending ? (
        <Loading />
      ) : offers.isError && !offers.data ? (
        <ErrorState message={messageOf(offers.error)} onRetry={() => offers.refetch()} />
      ) : offers.data.length === 0 ? (
        <EmptyState title={t('offers.noOffers')} body={owner ? t('offers.noOffersOwner') : undefined} />
      ) : (
        <ul className="flex flex-col gap-2" aria-label={t('offers.title')}>
          {offers.data.map((o) => (
            <OfferItem key={o.offer.id} o={o} names={names} owner={owner} services={services.data ?? []} onEnded={() => setEndedOne(true)} />
          ))}
        </ul>
      )}
      {/* The backend lists the latest 100 (running and coming first, then the newest ended) */}
      {offers.data && offers.data.length >= OFFERS_LISTED && (
        <NeedOlder note={t('offers.latest100')} about={t('offers.title')} />
      )}
    </Page>
  )
}

function OfferItem({ o, names, owner, services, onEnded }: { o: OwnerOffer; names: Map<string, string>; owner: boolean; services: Service[]; onEnded: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ended, setEnded] = useState(false)
  // Each step's buttons replace the last ones: the focus moves to what replaced them, never to the page top
  const endButton = useRef<HTMLButtonElement>(null)
  const question = useRef<HTMLDivElement>(null)
  const done = useRef<HTMLParagraphElement>(null)
  const [focus, setFocus] = useState<'question' | 'end' | 'done' | null>(null)
  useEffect(() => {
    const el = focus === 'question' ? question.current : focus === 'end' ? endButton.current : focus === 'done' ? done.current : null
    el?.focus()
  }, [focus, asking, ended])
  const state = STATE[o.state]
  async function end() {
    setBusy(true)
    setError(null)
    try {
      await offersApi.end(o.offer.id)
      setAsking(false)
      setEnded(true)
      onEnded()
      setFocus('done')
    } catch (e) {
      setError(messageOf(e))
      setFocus('question')   // the buttons were disabled while busy: back to them, with the reason below
    } finally {
      await refreshOffers(qc)   // ended meanwhile (409 OFFER_OVER) shows as ended too
      setBusy(false)
    }
  }
  return (
    <li>
      <Card className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className={`text-lg font-semibold ${o.state === 'ENDED' || o.endedAt || ended ? '' : 'text-accent'}`}>{offerTitle(o.offer)}</p>
          <Pill tone={state.tone} wrap>{o.endedAt ? t('offers.endedEarly') : t(state.text)}</Pill>
        </div>
        <p className="text-sm">{offerPrices(o.offer) ?? offerWhat(o.offer, names)}</p>
        <p className="text-sm text-muted">{offerWhen(o.offer)}</p>
        <p className="text-sm text-muted">
          {o.message
            ? cardMessageText(t, o.message)
            : o.notified === 0 ? t('offers.noMessage') : t('offers.sentTo', { count: o.notified })} · {t('offers.bookings', { count: o.bookings })}
        </p>
        {/* A price changed since publishing: the offer price was fixed then, so say what customers still see */}
        {o.state !== 'ENDED' && !ended && o.offer.prices?.map((p) => {
          const s = services.find((x) => x.id === p.serviceId && x.active)
          if (!s || offerPrice(s.pricePaise, o.offer.percentOff) === p.offerPricePaise) return null
          const values = { name: serviceName(s.name), price: rupees(s.pricePaise, s.priceIsFrom), offer: rupees(p.offerPricePaise, p.priceIsFrom) }
          const line = p.lowestPricePaise == null
            ? null
            : t(p.lowestPeriod === 'BEFORE_OFFER' ? 'offers.lowestBefore' : 'offers.lowest30', { price: rupees(p.lowestPricePaise, p.lowestPriceIsFrom) })
          return (
            <p key={p.serviceId} className="rounded-xl bg-raised p-3 text-sm">
              {line ? t('offers.msgPriceChangedSee', { ...values, line }) : t('offers.msgPriceChanged', values)}
            </p>
          )
        })}
        {/* Pro: "Did my offer work?" on an ended offer (O01, O02) */}
        {o.state === 'ENDED' && <OfferResultLine offerId={o.offer.id} />}
        {owner && o.state !== 'ENDED' && !asking && (
          <Button
            ref={endButton}
            variant="secondary"
            onClick={() => {
              setAsking(true)
              setFocus('question')
            }}
          >
            {t('offers.endNow')}
          </Button>
        )}
        {ended && (
          <p ref={done} tabIndex={-1} role="status" className="text-sm outline-none">
            {t('offers.ended')}
          </p>
        )}
        {asking && (
          <div ref={question} tabIndex={-1} className="flex flex-col gap-2 outline-none" role="group" aria-label={t('offers.endQuestion')}>
            <p className="text-sm">{endText(t, o.message)}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="danger" busy={busy} onClick={end}>
                {t('offers.endYes')}
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setAsking(false)
                  setFocus('end')
                }}
              >
                {t('offers.endKeep')}
              </Button>
            </div>
          </div>
        )}
        {error && <Banner tone="bad">{error}</Banner>}
      </Card>
    </li>
  )
}
