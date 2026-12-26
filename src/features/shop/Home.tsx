import { dateTimeIst } from '../../lib/ist'
import { kindDone } from './SalonKind'
import { useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useEffect } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useSalonHours, useServices, useStaff } from '../../api/salon'
import { shopAsk } from './TeamReasons'
import { useOffersWaiting, useShop } from '../../api/shop'
import { Button, Card, Chevron, EmptyState, Loading, Page, RowIcon } from '../../components/ui'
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
import { LineIcon } from '../../components/LineIcon'
import { AlertsLine } from '../day/DayGlance'
import { useSeen } from '../guide/storage'
import { waitedKey } from '../share/ApprovedCard'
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
  // A salon's kind, staff number and brand come right after its details (step 1)
  if (shop.type === 'SALON' && !kindDone(shop)) return <Navigate to="/register/salon" replace />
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
export function WaitingForVisit({ onAlertsOff }: { onAlertsOff?: (off: boolean) => void } = {}) {
  const t = useT()
  const shop = useShop()
  if (shop.type === 'SALON') return <SalonBeingChecked onAlertsOff={onAlertsOff} />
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
      {/* Not called yet: a person to ask, the shop code already in the message */}
      <ContactUs screen={t('shop.visitNextTitle')} shopCode={shop.shopCode} heading={t('shop.notCalledYet')} />
    </Card>
  )
}

/**
 * A salon sent to our team (4.18): the screen's one blue card. Where it stands, that nobody can book yet, and that a
 * notification says when it's done (no time is promised). Right under it, only while they are off, the booking alerts: without
 * them she misses the very news she waits for. Then what is worth doing meanwhile, staff first, and when her QR code comes.
 */
function SalonBeingChecked({ onAlertsOff }: { onAlertsOff?: (off: boolean) => void }) {
  const t = useT()
  const shop = useShop()
  const staff = useStaff()
  const [, markWaited] = useSeen(waitedKey(shop.id))
  // This phone saw it waiting: the day it is approved, Today says so (ApprovedCard)
  useEffect(markWaited, [markWaited])
  // When it was sent: the shop's last change (nothing else changes it while our team checks it)
  const steps = [t('sign.sentDone', { when: dateTimeIst(shop.updatedAt) }), t('sign.nowChecking'), t('sign.thenLive')]
  const staffAdded = Boolean(staff.data?.some((s) => s.active))
  return (
    <>
      <section aria-labelledby="being-checked" className="ticket flex flex-col gap-4 rounded-3xl p-4">
        <div>
          <h2 id="being-checked" className="font-display text-[1.625rem] leading-tight font-bold text-balance">
            {t('sign.waitTitle')}
          </h2>
          <p className="mt-1.5 leading-snug">
            <b className="font-semibold">{t('sign.waitCant')}</b> {t('sign.waitBody')}
          </p>
        </div>
        <ol className="flex flex-col">
          {steps.map((text, i) => (
            <li key={i} aria-current={i === 1 ? 'step' : undefined} className="relative flex items-start gap-3.5 pb-4 last:pb-0">
              {i < 2 && <span aria-hidden className={`absolute top-8 left-[15px] h-[calc(100%-32px)] w-0.5 ${i < 1 ? 'bg-white' : 'bg-white/40'}`} />}
              <span
                aria-hidden
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${i < 1 ? 'bg-white text-bg' : i === 1 ? 'border-[3px] border-white' : 'border-2 border-white/50'}`}
              >
                {i < 1 ? <LineIcon name="check" size={18} /> : i + 1}
              </span>
              <span className={`min-w-0 pt-1 break-words ${i === 1 ? 'font-bold' : ''}`}>{text}</span>
            </li>
          ))}
        </ol>
      </section>
      <AlertsLine main onOff={onAlertsOff} />
      <h2 className="-mb-1.5 font-display text-lg font-bold">{t('sign.meanwhile')}</h2>
      <Link
        to="/setup/staff"
        state={{ from: '/' }}
        className={`flex min-h-16 items-center gap-3.5 rounded-2xl border bg-surface p-3 ${staffAdded ? 'border-line' : 'border-edge'}`}
      >
        <RowIcon name="people" done={staffAdded} />
        <span className={`min-w-0 flex-1 text-[1.0625rem] leading-snug font-semibold break-words ${staffAdded ? 'text-muted' : ''}`}>{t('sign.meanBarbers')}</span>
        <Chevron size={22} />
      </Link>
      <p className="flex items-center gap-3 rounded-2xl bg-raised p-3.5 leading-snug font-medium">
        <span className="shrink-0 text-link">
          <LineIcon name="qr" size={26} />
        </span>
        <span className="min-w-0 break-words">{t('sign.qrWhenApproved')}</span>
      </p>
    </>
  )
}

/** Under the rest of Today while a salon waits: the shop code to quote, and a person to ask. */
export function WaitingFoot() {
  const t = useT()
  const shop = useShop()
  return (
    <>
      <p className="text-[0.9375rem]">
        {t('shop.yourShopCode')} <b className="tracking-wide">{shop.shopCode}</b> <CopyCode code={String(shop.shopCode)} />
      </p>
      <ContactUs screen={t('sign.waitTitle')} shopCode={shop.shopCode} />
    </>
  )
}
