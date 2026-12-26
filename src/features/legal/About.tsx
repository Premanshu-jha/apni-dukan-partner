import { Link } from 'react-router'
import { spaceBefore, useT } from '../../i18n'
import { LanguagePicker } from '../../i18n/LanguagePicker'
import { BUSINESS, planPrice } from '../../lib/business'
import { Card, RowIcon } from '../../components/ui'
import { useSession } from '../../store/session'
import { Brand } from '../auth/Brand'
import { LegalPage, Section } from './LegalPage'

/**
 * Clozest for salon owners: what they get and the price. The front page for first-time visitors to partner.clozest.in
 * (`/` comes here), and what Razorpay's website check reads: salons pay the subscription in this app. In the reader's
 * language (a visitor can pick one here, as on the sign-in screen); the amounts are data, the same in every language.
 */
export function About() {
  const t = useT()
  const status = useSession((s) => s.status)
  const signedIn = status === 'signedIn'
  const start = signedIn
    ? { to: '/', label: t('about.openSalon') }
    : { to: '/signin', label: t('about.signInOrUp') }
  return (
    <LegalPage path="/about" title={t('about.title')}>
      <Brand />
      {/* A first-time visitor picks a language here: a real choice, kept on this phone and by the sign-in screen */}
      {status === 'signedOut' && <LanguagePicker heading compact />}
      <p className="text-ink">{t('about.intro')}</p>
      {/* While the session is still starting, no button yet: it would say "Sign in" to someone signed in */}
      {status !== 'starting' && (
        <Link
          to={start.to}
          className="flex min-h-12 items-center justify-center rounded-xl py-2 text-center bg-action px-4 font-semibold text-action-ink active:bg-action-deep"
        >
          {start.label}
        </Link>
      )}

      <Section title={t('about.getTitle')}>
        <div role="list" className="flex flex-col gap-3 text-base leading-snug text-ink">
          {([['bookings', 'getBookings'], ['people', 'getOneApp'], ['check', 'getVisit']] as const).map(([icon, line]) => (
            <div key={line} role="listitem" className="flex items-center gap-3.5">
              <RowIcon name={icon} small />
              <span className="min-w-0 flex-1 break-words">{t(`about.${line}`)}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title={t('about.priceTitle')}>
        <Card className="flex flex-col gap-1 text-base text-ink">
          <h3 className="text-lg leading-snug font-semibold break-words">{t('about.priceFree', { days: BUSINESS.trialDays })}</h3>
          <p className="text-sm text-muted">{t('about.priceThen')}</p>
          <dl className="-mb-2 flex flex-col divide-y divide-line">
            {(['start', 'grow', 'pro'] as const).map((plan) => (
              <div key={plan} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 py-2">
                <dt className="font-medium">{t(`plans.${plan}`)}</dt>
                <dd className="font-display text-[1.0625rem] font-bold">{t('subscription.priceAMonth', { price: planPrice(plan) })}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <ul>
          <li>{t('about.priceTrialStarts')}</li>
          <li>{t('about.pricePay')}</li>
          <li>{t('about.priceCancel')}</li>
          <li>{t('about.priceChange')}</li>
          <li>{t('about.priceNoGst')}</li>
          <li>{t('about.priceWhen')}</li>
        </ul>
        <p>
          <strong>{t('about.helpersBold')}</strong>
          {spaceBefore(t('about.helpersAfter'))}
          {t('about.helpersAfter')}
        </p>
        <p>
          {t('about.customersBefore')}{' '}
          <Link to="/refunds" className="text-link underline">
            {t('about.customersRefundLink')}
          </Link>
          {spaceBefore(t('about.customersAnd'))}
          {t('about.customersAnd')}{' '}
          <Link to="/terms" className="text-link underline">
            {t('about.customersTermsLink')}
          </Link>
          {spaceBefore(t('about.customersAfter'))}
          {t('about.customersAfter')}
        </p>
      </Section>

      <Section title={t('about.whereTitle')}>
        <p>{t('about.where')}</p>
      </Section>

      <p className="text-sm">
        {t('about.questionsBefore')}{' '}
        <Link to="/contact" className="text-link underline">
          {t('about.questionsLink')}
        </Link>
        {spaceBefore(t('about.questionsAfter'))}
        {t('about.questionsAfter')}
      </p>
    </LegalPage>
  )
}
