import { useLocation } from 'react-router'
import { useMyPhotos, useShop } from '../../api/shop'
import type { Shop } from '../../api/types'
import { LinkRow, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { cameFrom } from './Register'
import { CATEGORY_WORD, LEVEL_WORD, levelShown, STAFF_TEXT } from './SalonKind'
import { INSIDE_MIN } from './SalonPhotos'

/** A live salon from before this round, whose owner hasn't given its kind, level or inside photos yet (4.22). */
export function needsCompleting(shop: Shop): boolean {
  return shop.type === 'SALON' && shop.myRole === 'OWNER' && shop.status === 'APPROVED'
}

/**
 * One slim row on Today, under the day's bookings, for the owner of a salon already on Clozest: customers can now search
 * by kind and level, and see inside photos. It opens the three things (4.22b) and is gone once they are done; always in
 * the Salon tab too. Never beside the setup card (one such row at a time).
 */
export function CompleteSalonRow() {
  const t = useT()
  const shop = useShop()
  const ask = needsCompleting(shop)
  const photos = useMyPhotos(ask)
  if (!ask || !photos.data) return null
  const inside = photos.data.photos.filter((p) => p.kind === 'INSIDE').length
  if (shop.category && shop.staffCount && levelShown(shop) && inside >= INSIDE_MIN) return null
  return (
    <LinkRow to="/setup/complete" state={{ from: '/' }}>
      <span className="flex flex-col">
        <span className="font-semibold">{t('sign.oldTitle')}</span>
        <span className="text-sm text-muted">{t('sign.oldRowSub')}</span>
      </span>
    </LinkRow>
  )
}

/** What the row opens (4.22b): the kind and people, the level, the inside photos; each opens its sign-up step. */
export function CompleteSalonPage() {
  const t = useT()
  const shop = useShop()
  const location = useLocation()
  const photos = useMyPhotos()
  const inside = photos.data?.photos.filter((p) => p.kind === 'INSIDE').length ?? 0
  const level = levelShown(shop)
  const rows = [
    {
      to: '/setup/kind',
      title: t('sign.kindRow'),
      sub: shop.category && shop.staffCount ? `${t(CATEGORY_WORD[shop.category])} · ${STAFF_TEXT[shop.staffCount]}` : t('sign.notPicked'),
      done: Boolean(shop.category && shop.staffCount),
    },
    { to: '/setup/kind?part=level', title: t('sign.levelRow'), sub: level ? t(LEVEL_WORD[level]) : t('sign.notPicked'), done: Boolean(level) },
    {
      to: '/setup/photos',
      title: t('sign.insideTitle'),
      sub: !photos.data ? '…' : inside ? t('sign.insideCount', { count: inside }) : t('sign.atLeast2'),
      done: inside >= INSIDE_MIN,
    },
  ]
  return (
    <Page back={cameFrom(location, '/')} title={t('sign.oldTitle')}>
      <p className="text-muted">{t('sign.oldIntro')}</p>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.to}>
            <LinkRow to={r.to} state={{ from: '/setup/complete' }}>
              <span className="flex flex-col">
                <span className="font-semibold">{r.title}</span>
                <span className={`text-sm ${r.done ? 'text-good' : 'text-muted'}`}>{r.sub}</span>
              </span>
            </LinkRow>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">{t('sign.shownAfter')}</p>
    </Page>
  )
}
