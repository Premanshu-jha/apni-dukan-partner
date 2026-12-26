import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSubscription } from '../../api/subscription'
import { summary as subscriptionSummary } from '../subscription/text'
import { Link, useNavigate } from 'react-router'
import { authApi } from '../../api/auth'
import { useAddressRequest, useShop } from '../../api/shop'
import { can } from '../../lib/roles'
import { fieldError, messageOf } from '../../api/errors'
import { Banner, Button, Card, ErrorBanner, Field, LinkRow, Page, Sheet } from '../../components/ui'
import { CopyCode } from '../../components/CopyCode'
import { SalonMap } from '../../components/SalonMap'
import { formatPhone } from '../../lib/phone'
import { takePhoneChanged } from '../../lib/phoneMoved'
import { GOOGLE_MAPS_KEY, SUPPORT_EMAIL } from '../../lib/config'
import { LegalLinks } from '../legal/LegalPage'
import { useSession } from '../../store/session'
import { NotificationsRow, SummariesRow } from './Notifications'
import { signOutHere } from './signOut'
import { ShownAsWomanRow } from '../page/ShownAsWoman'
import { LeaveShop } from './LeaveShop'
import { helpHref, topicFor } from '../help/links'
import { lastScreen } from '../help/lastScreen'
import { useT } from '../../i18n'
import { LanguagePicker } from '../../i18n/LanguagePicker'


/** More: the person's profile, the shop's other screens (a salon's or a kirana's), help and signing out. */
export function Profile() {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [phoneChanged] = useState(takePhoneChanged)
  const user = useSession((s) => s.user)!
  const shop = useShop()
  const rights = can(shop.myRole)
  const setUser = useSession((s) => s.setUser)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user.name ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmAll, setConfirmAll] = useState(false)
  const [showPin, setShowPin] = useState(false)
  const owner = shop.myRole === 'OWNER'
  const kirana = shop.type === 'KIRANA'
  const addressAsked = useAddressRequest(owner && Boolean(shop.addressLocked))

  async function saveName() {
    setBusy(true)
    setError(null)
    try {
      setUser(await authApi.rename(name.trim()))
      setEditing(false)
    } catch (e) {
      setError(fieldError(e, 'name') ?? messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  const [outError, setOutError] = useState<string | null>(null)

  async function out(everywhere: boolean) {
    setBusy(true)
    setOutError(null)
    try {
      await signOutHere(qc, { everywhere })
      navigate('/signin', { replace: true })
    } catch (e) {
      // Not signed out anywhere: say so, so nobody believes a lost phone is signed out
      setOutError(t('profile.signOutAllFailed', { message: messageOf(e) }))
      setBusy(false)
    }
  }

  const links = (kirana ? [
    owner && { to: '/kirana/team', text: t('profile.linkKiranaTeam') },
    { to: '/kirana/day', text: t('profile.linkKiranaDay') },
    owner && { to: '/kirana/upi', text: t('profile.linkKiranaUpi') },
    owner && { to: '/kirana/licences', text: t('profile.linkKiranaLicences') },
    { to: '/notifications', text: t('profile.linkMessages') },
  ] : [
    // The salon's own pages are in the Salon tab (owner and helpers) and the everyday ones on Today: this tab ("You")
    // keeps only what is rare. A barber has no Salon tab: his salon's details and its link to share are here.
    !rights.seeSetup && { to: '/salon/info', text: t('profile.linkSalonInfo') },
    !rights.seeSetup && { to: '/salon/share', text: t('share.moreLink') },
    // For whoever looked for them here before: where the salon's pages are now
    rights.seeSetup && { to: '/setup', text: t('profile.linkSalonTab', { salon: t('app.tabSalon') }) },
    { to: '/notifications', text: t('profile.linkMessages') },
  ]).filter(Boolean) as Array<{ to: string; text: string }>

  // Help right under the shop card, a salon's and a kirana's. Writing from here is about the screen they were on
  // before More (its subject filled in, which they can change), and comes back to More after sending.
  const before = lastScreen()
  const aboutBefore = before ? topicFor(before, shop.type) ?? undefined : undefined
  const helpCard = (
    <Card className="flex flex-col gap-1">
      <p className="font-medium">{t('profile.needHelp')}</p>
      <p className="text-sm text-muted">
        {t(kirana ? 'profile.needHelpBodyKirana' : 'profile.needHelpBody')}
      </p>
      <div className="flex flex-wrap gap-x-4">
        <Link to={helpHref({ from: '/more', write: true, about: aboutBefore })} className="inline-flex min-h-12 items-center text-sm text-link underline">
          {t('profile.writeToSupport')}
        </Link>
        {/* The how-to answers: a salon's, and a kirana's */}
        <Link to={helpHref({ from: '/more' })} className="inline-flex min-h-12 items-center text-sm text-link underline">
          {t('profile.howToAnswers')}
        </Link>
      </div>
      <p className="text-sm text-muted">
        {t('profile.orEmailBefore')}{' '}
        <span className="text-ink select-all [overflow-wrap:anywhere]">{SUPPORT_EMAIL}</span>
      </p>
    </Card>
  )

  return (
    <Page title={t('profile.title')}>
      {/* The language: the globe in the top bar opens it, and its card is below */}
      {phoneChanged && (
        <Banner tone="good">
          {t('profile.phoneChanged', { phone: formatPhone(phoneChanged) })}
        </Banner>
      )}
      {/* The salon as registered, in full: what the owner can check and, if wrong, change in one tap */}
      <Card className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 font-semibold break-words">{shop.name}</p>
          {owner && (
            <Link to="/setup/details" state={{ from: '/more', edit: true }} className="inline-flex min-h-12 min-w-12 shrink-0 items-center justify-end text-sm text-link" aria-label={t(kirana ? 'profile.editShopAriaKirana' : 'profile.editSalonAria')}>
              {t('common.edit')}
            </Link>
          )}
        </div>
        <p className="text-sm text-muted break-words">
          {shop.addressLine}, {shop.area}, {shop.city} {shop.pincode}
        </p>
        {owner && shop.addressLocked && shop.status !== 'SUSPENDED' && shop.status !== 'CLOSED' && (
          <p className="text-sm break-words">
            {addressAsked.data?.status === 'PENDING' && (
              <span className="text-muted">
                {t('profile.addressWaiting', { addressLine: addressAsked.data.addressLine, area: addressAsked.data.area })}{' '}
              </span>
            )}
            <Link to="/setup/address" state={{ from: '/more' }} className="inline-flex min-h-12 items-center text-link underline">
              {addressAsked.data?.status === 'PENDING' ? t('profile.seeAddressRequest') : t('profile.requestAddressChange')}
            </Link>
          </p>
        )}
        <p className="text-sm text-muted break-words">{t('profile.owner', { name: shop.ownerName })}</p>
        {/* No trade licence is asked for any more: only one stored from before, to remove it */}
        {owner && !kirana && shop.registrationDocFileId && (
          <p className="text-sm break-words">
            <Link to="/setup/document" state={{ from: '/more' }} className="inline-flex min-h-12 items-center text-link underline">
              {t('shop.licenceRemove')}
            </Link>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
          <span>{t('profile.shopCode', { code: String(shop.shopCode) })}</span>
          <CopyCode code={String(shop.shopCode)} />
          <span>{owner ? t('profile.youAreOwner') : shop.myRole === 'HELPER' ? t('profile.youAreHelper') : t('profile.youAreBarber')}</span>
        </div>
        {shop.recheckSince && (
          <p className="text-sm text-muted">{t(kirana ? 'profile.recheckKirana' : 'profile.recheck')}</p>
        )}
        {owner && (
          <p className="flex flex-wrap gap-x-4 text-sm">
            <Link to="/setup/photos" state={{ from: '/more' }} className="inline-flex min-h-12 items-center text-link underline">
              {t('profile.photosAndVideo')}
            </Link>
          </p>
        )}
        {/* No map in this build: nothing to look at */}
        {GOOGLE_MAPS_KEY && (
          <button type="button" className="min-h-12 self-start text-sm text-link underline" aria-expanded={showPin} onClick={() => setShowPin((v) => !v)}>
            {showPin ? t('profile.hideMap') : t('profile.seePin')}
          </button>
        )}
        {showPin && (
          <SalonMap lat={shop.latitude} lng={shop.longitude} />
        )}
      </Card>

      {/* Help right under the shop card: seen without scrolling, the shop card still first */}
      {helpCard}

      <ul className="flex flex-col gap-2">
        {links.map((l) => (
          <li key={l.to}>
            {/* Each screen's back arrow comes back to More (the same screens open from the Salon tab too) */}
            <LinkRow to={l.to} state={{ from: '/more' }}>
              {l.text}
            </LinkRow>
          </li>
        ))}
        {!kirana && shop.status === 'APPROVED' && <ShownAsWomanRow />}
      </ul>

      <Card className="flex flex-col gap-4">
        {editing ? (
          <div className="flex flex-col gap-3">
            <Field id="profile-name" label={t('profile.yourName')} hint={t(kirana ? 'profile.yourNameHintKirana' : 'profile.yourNameHint')} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            {error && <Banner tone="bad">{error}</Banner>}
            <div className="flex gap-2">
              <Button busy={busy} missing={name.trim().length < 2 ? 'profile-name' : null} onClick={saveName} className="flex-1">
                {t('common.save')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setEditing(false)
                  setName(user.name ?? '')
                  setError(null)
                }}
              >
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <Row label={t('profile.yourName')} value={user.name ?? ''} action={<button type="button" className="inline-flex min-h-12 min-w-12 items-center justify-end text-link" aria-label={t('profile.editNameAria')} onClick={() => setEditing(true)}>{t('common.edit')}</button>} />
        )}
        <Row
          label={t('profile.mobile')}
          value={`+91 ${formatPhone(user.phone)}`}
          action={
            <Link to="/profile/phone" className="inline-flex min-h-12 min-w-12 items-center justify-end text-link" aria-label={t('profile.changeMobileAria')}>
              {t('common.change')}
            </Link>
          }
        />
        <Row
          label={t('profile.email')}
          value={user.email ?? ''}
          action={
            <Link to="/profile/email" className="inline-flex min-h-12 min-w-12 items-center justify-end text-link">
              {t('common.change')}
            </Link>
          }
        />
      </Card>

      <Card className="flex flex-col gap-3">
        <NotificationsRow />
        {/* The 8 am and 8 pm messages about the day (a salon's) */}
        {!kirana && <SummariesRow />}
      </Card>

      <Card id="language" className="flex scroll-mt-20 flex-col gap-2">
        <p className="font-medium">{t('language.title')}</p>
        <LanguagePicker />
        <p className="text-xs text-muted">{t('language.profileHint')}</p>
      </Card>

      {!kirana && <SubscriptionRow />}


      <div className="flex flex-col gap-2">
        <Button variant="secondary" busy={busy} onClick={() => out(false)}>
          {t('profile.signOut')}
        </Button>
        <Button variant="ghost" onClick={() => setConfirmAll(true)}>
          {t('profile.signOutAll')}
        </Button>
        <LeaveShop />
        {shop.myRole === 'OWNER' && (
          <>
            <Link to="/shop/handover" className="flex min-h-12 items-center justify-center text-center text-sm text-link underline">
              {t('profile.handOverShop', { name: shop.name })}
            </Link>
            <Link to="/shop/close" className="flex min-h-12 items-center justify-center text-center text-sm text-bad underline">
              {t('profile.closeShop', { name: shop.name })}
            </Link>
          </>
        )}
        {rights.deleteAccount ? (
          <Link to="/profile/delete" className="flex min-h-12 items-center justify-center text-center text-sm text-bad underline">
            {t('profile.deleteMyAccount')}
          </Link>
        ) : (
          <p className="py-3 text-center text-sm text-muted">
            {t('profile.deleteFirstBefore')} <Link to="/shop/close" className="underline">{t('profile.deleteFirstCloseLink')}</Link> {t('profile.deleteFirstOr')}{' '}
            <Link to="/shop/handover" className="underline">{t('profile.deleteFirstHandOverLink')}</Link> {t('profile.deleteFirstAfter')}
          </p>
        )}
      </div>

      <LegalLinks />

      <Sheet open={confirmAll} title={t('profile.signOutEverywhereTitle')} onClose={() => setConfirmAll(false)}>
        <div className="flex flex-col gap-3">
          <p className="text-muted">{t('profile.signOutEverywhereBody')}</p>
          {outError && <ErrorBanner message={outError} />}
          <Button busy={busy} onClick={() => out(true)}>
            {t('profile.signOutEverywhere')}
          </Button>
          <Button variant="secondary" onClick={() => setConfirmAll(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </Page>
  )
}

function Row({ label, value, action }: { label: string; value: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        <p className="break-all">{value}</p>
      </div>
      {action}
    </div>
  )
}

/** The salon's subscription in one line, the whole card opening its page (not for a suspended salon). */
function SubscriptionRow() {
  const t = useT()
  const shop = useShop()
  const sub = useSubscription()
  if (!sub.data || shop.status === 'SUSPENDED') return null
  return (
    // Named by its own words (the plan and the line), so a screen reader reads them too
    <Link to="/subscription" className="block">
      <Card className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{t('profile.subscription')}</p>
          <p className="text-sm text-muted">{subscriptionSummary(sub.data)}</p>
        </div>
        <span aria-hidden="true" className="shrink-0 text-link">
          {t('profile.open')}
        </span>
      </Card>
    </Link>
  )
}
