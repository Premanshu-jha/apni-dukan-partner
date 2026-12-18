import { Link } from 'react-router'
import { useSubscription } from '../../api/subscription'
import { useShop } from '../../api/shop'
import { Banner } from '../../components/ui'
import { useT } from '../../i18n'
import { isApp } from '../../lib/platform'
import { dayIst, daysLeft, payByDay, playRetrying, whatEnded } from './text'
import { priceOf } from './plans'

/**
 * On Today: the owner's reminder in the last week of the trial or paid month (nothing while AutoPay is on), a failed
 * AutoPay payment, and once it has ended. Helpers and barbers see it once it has ended (they can remind the owner).
 */
export function SubscriptionBanner() {
  const t = useT()
  const shop = useShop()
  const sub = useSubscription()
  const s = sub.data
  if (!s || s.state === 'NONE') return null
  const owner = shop.myRole === 'OWNER'
  // Google Play couldn't take a renewal: the owner fixes the payment method in the Play Store (the page links there)
  if (s.state === 'AUTOPAY') {
    return owner && s.googlePlay && s.autoPayFailed ? (
      <Banner tone="warn" live={false}>
        {t('subscription.autoPayFailedGooglePlay')}{' '}
        <Link to="/subscription" className="font-medium underline">
          {t('subscription.details')}
        </Link>
      </Banner>
    ) : null
  }
  const who = shop.ownerName
  // Printed as it is ("₹1500"), not grouped: the plan to pay for (after the trial, the trial's; after a month, its own)
  const price = priceOf(s.plans, s.paidUntil ? s.plans.plan : s.plans.trialPlan)
  // The Play Store app before in-app paying is set up (Google Play's rules), or before its paying starts (the free or
  // paid time is over): the link only shows the details
  // Google Play retrying a failed renewal in the app: no other way to pay there for now (P60), so Details too
  const app = isApp() && (!s.inAppProductId || (s.inAppPayFrom != null && Date.parse(s.inAppPayFrom) > Date.now()) || playRetrying(s))
  const link = (label: string) => (
    <Link to="/subscription" className="font-medium underline">
      {app ? t('subscription.details') : label}
    </Link>
  )
  if (s.state === 'HIDDEN' && s.enforced) {
    return (
      <Banner tone="bad" live={false}>
        {owner
          ? t('subscription.bannerHiddenOwner')
          : who
            ? t('subscription.bannerHiddenStaffNamed', { shop: shop.name, name: who })
            : t('subscription.bannerHiddenStaff', { shop: shop.name })}{' '}
        {link(owner ? t('subscription.payNow') : t('subscription.details'))}
      </Banner>
    )
  }
  if (s.state === 'GRACE' || s.state === 'HIDDEN') {
    if (!owner) {
      return s.enforced ? (
        <Banner tone="warn" live={false}>
          {who ? t('subscription.bannerAskNamed', { name: who, day: payByDay(s) }) : t('subscription.bannerAskOwner', { day: payByDay(s) })} {link(t('subscription.details'))}
        </Banner>
      ) : null
    }
    return (
      <Banner tone={s.enforced ? 'warn' : 'info'} live={false}>
        {s.enforced
          ? t('subscription.bannerEndedPayBy', { what: whatEnded(s), day: payByDay(s) })
          : t('subscription.bannerEndedPay', { what: whatEnded(s), price })}{' '}
        {link(s.paymentsReady ? t('subscription.payNow') : t('subscription.details'))}
      </Banner>
    )
  }
  // TRIAL or PAID: only the owner, a failed AutoPay at once, else in the last week
  if (!owner) return null
  if (s.autoPayFailed) {
    return (
      <Banner tone="warn" live={false}>
        {t(playRetrying(s) ? (isApp() ? 'subscription.bannerPlayRetryingApp' : 'subscription.bannerPlayRetrying') : 'subscription.bannerAutoPayFailed')} {link(t('subscription.details'))}
      </Banner>
    )
  }
  if (daysLeft(s.accessUntil!) > 7) return null
  // The trial's last week asks him to pick his plan (no one price); a paid month's names its own plan's price
  return (
    <Banner tone="info" live={false}>
      {t(
        isApp()
          ? s.state === 'TRIAL'
            ? 'plans.bannerTrialEndsApp'
            : 'subscription.bannerPaidEndsApp'
          : s.state === 'TRIAL'
            ? 'plans.bannerTrialEnds'
            : 'subscription.bannerPaidEnds',
        { day: dayIst(s.accessUntil!), price },
      )}{' '}
      {link(s.paymentsReady ? t('subscription.setUpAutoPay') : t('subscription.details'))}
    </Banner>
  )
}
