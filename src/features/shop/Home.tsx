import { kindDone } from './SalonKind'
import { useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useSalonHours, useServices } from '../../api/salon'
import { shopAsk } from './TeamReasons'
import { useOffersWaiting, useShop } from '../../api/shop'
import { Button, Card, EmptyState, Loading, Page } from '../../components/ui'
import { CopyCode } from '../../components/CopyCode'
import { useT } from '../../i18n'
import { withKiranaTexts } from '../../i18n/kirana'
import { readyForVisit } from '../../lib/salonVideo'
import { signOutHere } from '../profile/signOut'
import { HandoverOffers } from './HandoverOffers'
import { InviteOffers } from './InviteOffers'
import { useRecheckShop } from './ShopGate'
import { useWriteToUsHref } from '../help/HelpButton'
import { ContactUs } from '../../components/ContactUs'
import { LeaveShop } from '../profile/LeaveShop'

/** Where "/" goes: registration for a draft owner, a wait screen for staff of a salon not live yet, else today. */
export function Home() {
  const shop = useShop()
  const location = useLocation()
  const kirana = shop.type === 'KIRANA'
  if (shop.myRole === 'OWNER' && shop.status === 'DRAFT') {
    return kirana ? (
      <Suspense fallback={<Loading />}>
        <ResumeKiranaRegistration />
      </Suspense>
    ) : (
      <ResumeRegistration />
    )
  }
  if (shop.myRole !== 'OWNER' && (shop.status === 'DRAFT' || (shop.status === 'PENDING_VISIT' && !kirana))) return <NotLiveYet />
  // What brought them here goes along (a screen their role can't open, a message with no screen): Today says it
  // A tapped push with no screen of its own (`?message=` its title, lib/messageLinks.ts noScreenTarget) too
  const message = new URLSearchParams(location.search).get('message')?.slice(0, 200)
  const state = message ? { ...(location.state as object | null), aboutMessage: message } : location.state
  return <Navigate to={kirana ? '/kirana/counter' : '/salon/day'} replace state={state} />
}

/** A kirana's owner back to his registration (KiranaRegister): its own download, kirana switch on only. */
const ResumeKiranaRegistration = lazy(() =>
  withKiranaTexts(import('./KiranaRegister')).then((m) => ({ default: m.ResumeKiranaRegistration })),
)

/**
 * An owner coming back to a registration he started: straight to the first step not done yet (photos and video,
 * services, hours), or the review when all are (also after the field team sent it back: it shows their reason and
 * links to every step), instead of step 1 and tapping Continue through the rest.
 */
function ResumeRegistration() {
  const shop = useShop()
  const photosDone = readyForVisit(shop)
  const services = useServices()
  const hours = useSalonHours()
  // Sent back by the field team: the review shows their reason, with a link to each step
  if (shopAsk(shop)) return <Navigate to="/register/review" replace />
  // A salon's kind, staff number and level come right after its details (step 1)
  if (shop.type === 'SALON' && !kindDone(shop)) return <Navigate to={shop.category && shop.staffCount ? '/register/salon?part=level' : '/register/salon'} replace />
  if (!photosDone) return <Navigate to="/register/photos" replace />
  if (services.isError || hours.isError) return <Navigate to="/register/review" replace />
  if (!services.data || !hours.data) return <Loading />
  if (!services.data.some((s) => s.active)) return <Navigate to="/register/services" replace />
  if (hours.data.days.length === 0) return <Navigate to="/register/hours" replace />
  return <Navigate to="/register/review" replace />
}

/** A helper or barber of a salon the field team hasn't approved yet: nothing to do until then. */
function NotLiveYet() {
  const writeToUs = useWriteToUsHref()
  const t = useT()
  const shop = useShop()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const recheck = useRecheckShop()
  const offers = useOffersWaiting()
  return (
    <Page title={shop.name} language>
      {/* One main-orange button: an Accept while a request or invitation shows (the hand-over's only if no invitation) */}
      <HandoverOffers quiet={offers.invites > 0 || !offers.invitesKnown} />
      <InviteOffers />
      <EmptyState
        title={
          shop.status === 'PENDING_VISIT'
            ? t('shop.notLiveWaitingTitle')
            : t(shop.type === 'KIRANA' ? 'shop.notLiveTitleKirana' : 'shop.notLiveTitle')
        }
        body={
          shop.status === 'PENDING_VISIT'
            ? t(shop.type === 'KIRANA' ? 'shop.notLiveRegisteredBodyKirana' : 'shop.notLiveRegisteredBody', { ownerName: shop.ownerName, name: shop.name })
            : t(shop.type === 'KIRANA' ? 'shop.notLiveRegisteringBodyKirana' : 'shop.notLiveRegisteringBody', { ownerName: shop.ownerName, name: shop.name })
        }
        action={<Button variant={offers.stepBack ? 'secondary' : 'primary'} onClick={() => recheck()}>{t('shop.checkAgain')}</Button>}
      />
      {/* Joined by mistake, or another salon's invitation to accept: More can't be opened yet, so Leave is here */}
      <LeaveShop />
      <Button variant="ghost" onClick={() => signOutHere(qc).then(() => navigate('/signin', { replace: true }))}>
        {t('shop.signOut')}
      </Button>
      <Link to={writeToUs} className="py-2 text-center text-sm text-link underline">
        {t('shop.needHelpWriteSupport')}
      </Link>
      <Link to="/profile/delete" className="py-2 text-center text-sm text-bad underline">
        {t('shop.deleteMyAccount')}
      </Link>
    </Page>
  )
}

/** On Today for an owner waiting for the visit: what happens next, and the shop code to quote. */
export function WaitingForVisit() {
  const t = useT()
  const shop = useShop()
  return (
    <Card className="flex flex-col gap-2 border-brand/40">
      <p className="text-lg font-semibold">{t('shop.visitNextTitle')}</p>
      <p className="text-sm text-muted">
        {t(shop.type === 'KIRANA' ? 'shop.visitNextBodyKirana' : 'shop.visitNextBody', { name: shop.name })}
      </p>
      <p className="text-sm">
        {t('shop.yourShopCode')} <span className="font-bold tracking-wide">{shop.shopCode}</span>{' '}
        <CopyCode code={String(shop.shopCode)} />
      </p>
      <p className="text-xs text-muted">{t('shop.quoteShopCode')}</p>
      {/* Not called yet: a person to ask, the shop code already in the WhatsApp message */}
      <ContactUs screen={t('shop.visitNextTitle')} shopCode={shop.shopCode} heading={t('shop.notCalledYet')} />
    </Card>
  )
}
