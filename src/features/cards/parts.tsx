import { lazy, Suspense, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useDashboard } from '../../api/salon'
import type { CardLink } from '../../api/cards'
import { DESIGN, lineText, type CardInput } from '../../cards'
import { useT } from '../../i18n'
import { PeopleIcon, PlayIcon } from './icons'
import { SITE_NAME, shortUrl } from './model'

// The drawing and its letters are a separate download: only the card screens need them
const SalonCard = lazy(() => import('../../cards/SalonCard').then((m) => ({ default: m.SalonCard })))

/** A card, keeping its 4:5 room while the drawing loads. */
export function Art({ card, quiet = true, className = '', small }: { card: CardInput; quiet?: boolean; className?: string; small?: boolean }) {
  return (
    <Suspense fallback={<span className={`block aspect-[4/5] w-full bg-raised ${className}`} />}>
      <SalonCard card={card} quiet={quiet} className={className} small={small} />
    </Suspense>
  )
}

/** His own photo on a small picture, as the customer app draws it: 4:5, cut to fit, the short "AI" across its foot. */
export const SMALL_OWN =
  '[&_[data-card=own]]:relative [&_[data-card=own]]:aspect-[4/5] [&_[data-card=own]>img]:h-full [&_[data-card=own]>img]:object-cover ' +
  '[&_[data-card=own]>*+span]:absolute [&_[data-card=own]>*+span]:inset-x-0 [&_[data-card=own]>*+span]:bottom-0'

/** The words under his own picture (a drawn card carries its words itself). */
export function OwnSaid({ input, words, className }: { input: CardInput; words?: string | null; className: string }) {
  if (input.design !== DESIGN.own) return null
  const said = words || (input.line ? lineText(input.line, input.lang, input.services ?? []) : null)
  return said ? <span className={`block max-w-full break-words ${className}`}>{said}</span> : null
}

/** The dark stage the big card stands on. */
export const Stage = ({ children }: { children: ReactNode }) => (
  <div className="-mx-4 -mt-4 flex flex-col items-center gap-3 bg-[radial-gradient(ellipse_at_50%_40%,#24467e_0%,#0a1f44_72%)] px-4 pt-4 pb-3">{children}</div>
)

/** The card, large and whole; smaller on a short phone, so what comes under it is seen. */
export function Big({ card, width = 204, room = '30rem' }: { card: CardInput; width?: number; room?: string }) {
  return (
    <div className="overflow-hidden rounded-2xl shadow-[0_12px_32px_rgb(2_8_24/0.7)] ring-1 ring-line" style={{ width: `max(136px, min(${width}px, calc((100dvh - ${room}) * .8)))` }}>
      <Art card={card} quiet={false} />
    </div>
  )
}

/**
 * "12 of your 80 customers use Clozest": the reminders and wishes reach only them. The numbers are the Dashboard's;
 * an older backend sends none, and then nothing shows.
 */
export function Reach() {
  const t = useT()
  const dashboard = useDashboard(null, null)
  const users = dashboard.data?.customersOnClozest
  if (!users) return null
  const n = users.onClozest.fewerThan5 ? null : users.onClozest.count
  return (
    <section className="rounded-2xl bg-raised p-3 pl-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-36 flex-1 text-sm">
          {n ? (
            <>
              <p className="font-semibold">{t('cards.reachSome', { count: n, all: users.customers })}</p>
              <p className="text-muted">{t('cards.reachOnly')}</p>
            </>
          ) : (
            <p className="font-semibold">{t('cards.reachFew')}</p>
          )}
        </div>
        <Link to="/salon/share" state={{ from: '/salon/cards' }} className="inline-flex min-h-12 max-w-full items-center rounded-xl border border-brand px-3 text-sm font-semibold text-link">
          {t('cards.sendOthers')}
        </Link>
      </div>
      {n && users.customers > 0 ? (
        <div aria-hidden className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, Math.round((n / users.customers) * 100))}%` }} />
        </div>
      ) : null}
    </section>
  )
}

/** A link as a row: a picture-sized tile with a mark, the site's name and the address. Nothing is fetched from the site. */
export function VideoCard({ link }: { link: CardLink }) {
  const t = useT()
  const site = SITE_NAME[link.site] ?? link.site
  const title = link.site === 'YOUTUBE' ? site : t(link.page === 'VIDEO' ? 'cards.yourVideo' : link.page === 'POST' ? 'cards.yourPost' : 'cards.yourPage', { site })
  return (
    <span className="flex items-center gap-3 text-left">
      <span aria-hidden className="flex h-16 w-26 shrink-0 items-center justify-center rounded-lg bg-[linear-gradient(135deg,#24467e,#15305f)]">
        {link.page === 'PAGE' ? <PeopleIcon /> : <PlayIcon />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-snug font-semibold">{title}</span>
        <span className="block truncate text-sm text-muted">{shortUrl(link.url)}</span>
      </span>
    </span>
  )
}

/** Advice under a link: we never open it, so we say what to do, not what it is. */
export const adviceKey = (link: CardLink) => (link.site === 'INSTAGRAM' ? 'cards.privateInstagram' : link.site === 'FACEBOOK' ? 'cards.publicFacebook' : 'cards.publicPage')
