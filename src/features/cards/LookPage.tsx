import { useEffect, useRef, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { useSalonCards, type CardKind, type SalonCards, type SavedCard } from '../../api/cards'
import { useServices } from '../../api/salon'
import { useShop } from '../../api/shop'
import { Page } from '../../components/ui'
import { DESIGN, lineText, type CardInput } from '../../cards'
import { useLanguage, useT } from '../../i18n'
import { rupees } from '../../lib/money'
import { serviceName } from '../../lib/serviceName'
import { CardsFailed, CardsLoading } from './CardsPage'
import { CrossIcon, EyeIcon, PhoneIcon, PlayIcon, ShareIcon } from './icons'
import { cardOfKind, kindOf, knownLine, savedInput, SITE_NAME } from './model'
import { Art, SMALL_OWN } from './parts'

/**
 * The ad: first Home with "Featured nearby", then the ad opened. It shows only what is his; no other salons, distance
 * or rating are made up for the look.
 */
function HomeWithAd({ saved, input }: { saved: SavedCard; input: CardInput }) {
  const t = useT()
  const lang = useLanguage()
  const shop = useShop()
  const line = knownLine(saved.line, 'new')
  const said = saved.design === DESIGN.prices ? t('cards.namePrices') : saved.words || (line ? lineText(line, lang, input.services ?? []) : null)
  return (
    <main className="flex flex-col gap-3 px-4 py-4">
      <h2 className="font-display text-lg font-semibold">
        <AdPill />
        {t('cards.featured')}
      </h2>
      <div className="flex gap-3 rounded-2xl border border-edge bg-raised p-2.5">
        <span className={`flex w-28 shrink-0 flex-col self-start overflow-hidden rounded-xl ${SMALL_OWN}`}>
          <Art card={input} small />
          <span className="block bg-bg py-1 text-center text-sm leading-tight font-bold">{t('cards.ad')}</span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          <span className="font-display text-lg leading-snug font-semibold break-words">{shop.name}</span>
          {said && <span className="text-sm break-words">{said}</span>}
          {shop.area && <span className="text-sm text-muted">{shop.area}</span>}
        </span>
      </div>
    </main>
  )
}

const AdPill = () => {
  const t = useT()
  return <span className="mr-2 inline-block rounded-md bg-ink px-1.5 text-lg leading-[1.35] font-bold text-bg">{t('cards.ad')}</span>
}

/**
 * "See it as a customer": what the card looks like in the customer app, only a look. Nothing here does anything, and
 * nothing is counted. The next-visit card: first the salon's page, then the card full screen; a birthday card: full
 * screen at once.
 */
export function LookPage() {
  const t = useT()
  const navigate = useNavigate()
  const kind = kindOf(useParams().kind)
  const cards = useSalonCards()
  const saved = kind && cards.data ? cardOfKind(cards.data, kind)?.card : null
  // The full card is its own step, so the phone's Back returns to the salon page
  const location = useLocation()
  const full = Boolean((location.state as { full?: boolean } | null)?.full)
  const openFull = () => navigate(location.pathname, { state: { ...(location.state as object | null), full: true } })
  if (!kind || cards.data === null || (cards.data && !saved)) return <Navigate to="/salon/cards" replace />
  if (!cards.data || !saved) {
    return (
      <Page back="/salon/cards" title={t('cards.title')}>
        {cards.isError ? <CardsFailed error={cards.error} onRetry={() => void cards.refetch()} /> : <CardsLoading />}
      </Page>
    )
  }
  return <Look kind={kind} cards={cards.data} saved={saved} full={full || kind === 'BIRTHDAY'} onFull={openFull} onClose={() => navigate(-1)} />
}

function Look({ kind, cards, saved, full, onFull, onClose }: { kind: CardKind; cards: SalonCards; saved: SavedCard; full: boolean; onFull: () => void; onClose: () => void }) {
  const t = useT()
  const lang = useLanguage()
  const shop = useShop()
  const input = savedInput(shop, cards, lang, kind, saved)
  const bar = useRef<HTMLParagraphElement>(null)
  useEffect(() => bar.current?.focus(), [full])
  // The preview does nothing and is inert, so what the card says is said here for a screen reader
  const line = knownLine(saved.line, input.occasion ?? 'visit')
  const link = saved.link
  const says = [shop.name, saved.words || (line ? lineText(line, lang, input.services ?? []) : null), saved.showPhone ? t('cards.call') : null, link ? t('cards.opens', { site: SITE_NAME[link.site] ?? link.site }) : null]
  return (
    <div className="flex min-h-dvh flex-col">
      <p className="sr-only">{says.filter(Boolean).join('. ')}</p>
      <div className="sticky top-0 z-30 border-b-2 border-brand bg-raised pl-4 text-ink">
        <div className="flex min-h-14 items-center gap-2">
          <EyeIcon />
          <p ref={bar} tabIndex={-1} className="min-w-0 flex-1 py-1.5 leading-tight">
            <span className="block font-semibold">{t('cards.lookTitle')}</span>
            <span className="block text-sm">{t('cards.lookSub')}</span>
          </p>
          <button type="button" aria-label={t('cards.close')} onClick={onClose} className="flex h-14 w-14 shrink-0 items-center justify-center">
            <CrossIcon />
          </button>
        </div>
        {!full && (
          <button type="button" onClick={onFull} className="mb-1 min-h-12 pr-4 text-sm font-semibold underline underline-offset-4">
            {t('cards.whenTap')} ›
          </button>
        )}
      </div>
      <div inert className="flex flex-1 flex-col">
        {full ? <Viewer kind={kind} saved={saved} input={input} /> : kind === 'NEW_PEOPLE' ? <HomeWithAd saved={saved} input={input} /> : <SalonPage cards={cards} input={input} />}
      </div>
    </div>
  )
}

/** The customer's salon page, as far as the card changes it: the card first among the photos, and the video tile. */
function SalonPage({ cards, input }: { cards: SalonCards; input: CardInput }) {
  const t = useT()
  const shop = useShop()
  const services = useServices()
  const card = cardOfKind(cards, 'NEXT_VISIT')?.card
  const link = card?.link
  return (
    <main className="flex flex-col gap-4 py-4">
      <h1 className="px-4 font-display text-lg font-semibold break-words">{shop.name}</h1>
      <div className="relative flex justify-center bg-[radial-gradient(ellipse_at_50%_40%,#24467e_0%,#0a1f44_72%)] py-2">
        <span className="absolute top-3 left-3 max-w-20 rounded-lg bg-bg/90 px-2 py-1 text-center text-xs font-semibold">{t('cards.fromSalonBadge')}</span>
        <div className="w-48 overflow-hidden rounded-xl">
          <Art card={input} quiet={false} />
        </div>
      </div>
      <div className="flex gap-2 overflow-hidden px-4">
        <span className="w-14 shrink-0 self-start overflow-hidden rounded-lg ring-3 ring-brand">
          <Art card={input} />
        </span>
        {cards.photos.slice(0, 3).map((p) => (
          <img key={p.fileId} src={p.url} alt="" className="h-18 w-14 shrink-0 rounded-lg object-cover" />
        ))}
        {link && (
          <span className="flex h-18 w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-lg bg-raised text-xs font-semibold text-link">
            <PlayIcon size={22} />
            {t(link.page === 'VIDEO' ? 'cards.video' : link.page === 'POST' ? 'cards.tilePost' : 'cards.tilePage')}
          </span>
        )}
      </div>
      <p className="px-4 text-sm text-muted">{[shop.addressLine, shop.area, shop.city].filter(Boolean).join(', ')}</p>
      {card?.showPhone && <p className="px-4 text-center font-semibold text-link">{t('cards.call')}</p>}
      <section className="flex flex-col gap-2 px-4">
        <h2 className="font-semibold">{t('cards.services')}</h2>
        {services.data
          ?.filter((s) => s.active)
          .slice(0, 3)
          .map((s) => (
            <p key={s.id} className="flex justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
              <span className="min-w-0 break-words">{serviceName(s.name)}</span>
              <span className="shrink-0 font-semibold">{rupees(s.pricePaise)}</span>
            </p>
          ))}
      </section>
      <p className="px-4 font-semibold text-link">{t('cards.stopMessages')}</p>
    </main>
  )
}

const Row = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <span className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-2 text-center ${className}`}>{children}</span>
)

/** The card full screen, as the customer app shows it. */
function Viewer({ kind, saved, input }: { kind: CardKind; saved: SavedCard; input: CardInput }) {
  const t = useT()
  const lang = useLanguage()
  const shop = useShop()
  const birthday = kind === 'BIRTHDAY'
  const ad = kind === 'NEW_PEOPLE'
  const line = knownLine(saved.line, input.occasion ?? 'visit')
  // His own picture: the words stand under it, as in the customer app
  const said = saved.words || (line ? lineText(line, lang, input.services) : null)
  const own = input.design === DESIGN.own
  const heading = ad ? t('cards.adFrom', { salon: shop.name }) : birthday ? t('cards.happyBirthday') : (!own && said) || t('cards.comeBackTitle')
  const link = saved.link
  return (
    <main className={`flex flex-1 flex-col gap-3 px-4 py-3 ${birthday ? 'bg-[radial-gradient(ellipse_at_50%_40%,#4a2c12_0%,#0a1f44_72%)]' : 'bg-[radial-gradient(ellipse_at_50%_40%,#1c3f7d_0%,#0a1f44_72%)]'}`}>
      <div className="flex items-start gap-3">
        <span className="pt-1">
          <CrossIcon />
        </span>
        <p className="min-w-0 break-words">
          <span className="block font-semibold">
            {ad && <AdPill />}
            {heading}
          </span>
          <span className="block text-sm text-muted">{ad ? t('cards.adWhy', { place: shop.area || shop.city }) : t('cards.fromSalon', { salon: shop.name })}</span>
        </p>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <div className="overflow-hidden rounded-2xl ring-1 ring-line" style={{ width: `max(150px, min(328px, calc((100dvh - ${birthday ? '21rem' : '28.5rem'}) * .8)))` }}>
          <Art card={input} quiet={false} />
        </div>
        {own && said && <p className="max-w-full text-center font-display text-lg font-semibold break-words">{said}</p>}
      </div>
      {birthday ? (
        <>
          <Row className="border border-line bg-raised">
            <ShareIcon />
            {t('cards.share')}
          </Row>
          <Row className="text-sm font-semibold text-link">{t('cards.seeSalon')}</Row>
        </>
      ) : (
        <>
          <Row className="bg-action font-semibold text-action-ink">{t('cards.book')}</Row>
          {(link || saved.showPhone) && (
            <div className="flex gap-2">
              {link && (
                <Row className="flex-1 border border-line bg-raised text-sm">
                  <PlayIcon size={20} />
                  <span>
                    <span className="block font-semibold text-link">{t(link.page === 'VIDEO' ? 'cards.watchVideo' : link.page === 'POST' ? 'cards.seePost' : 'cards.seePage')}</span>
                    <span className="block text-xs text-muted">{t('cards.opens', { site: SITE_NAME[link.site] ?? link.site })}</span>
                  </span>
                </Row>
              )}
              {saved.showPhone && (
                <Row className="flex-1 border border-line bg-raised text-sm">
                  <PhoneIcon />
                  {t('cards.call')}
                </Row>
              )}
            </div>
          )}
        </>
      )}
      <p className="flex flex-wrap justify-center gap-x-4 gap-y-2 pb-2 text-sm text-link">
        <span>{ad ? t('cards.share') : t('cards.stopMessages')}</span>
        <span>{t('cards.tellUs')}</span>
      </p>
    </main>
  )
}
