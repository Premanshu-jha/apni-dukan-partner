import { Link } from 'react-router'
import { BUSINESS } from '../../lib/business'
import { useT } from '../../i18n'
import { LegalPage, Section } from './LegalPage'

/**
 * The privacy policy for salon owners, helpers and staff (Digital Personal Data Protection Act, 2023, and the DPDP
 * Rules, 2025), in the reader's language (privacy.json): the Act asks for a notice people can read in their own
 * language. The English text is the one that applies, and the page says so at the bottom. Its date
 * (BUSINESS.policiesUpdated) is the version people agree to (AgreeStep): change it with the text, and the backend's
 * app.policy.partner-version with it.
 */
export function Privacy() {
  const t = useT()
  const who = {
    brand: BUSINESS.brand,
    operator: BUSINESS.operator,
    earlierOperator: BUSINESS.earlierOperator,
    cin: BUSINESS.cin,
    office: BUSINESS.registeredOffice,
  }
  // Where to find it, in the words the app itself shows
  const where = { tab: t('app.tabMore'), delete: t('profile.deleteMyAccount') }
  return (
    <LegalPage path="/privacy" title={t('about.privacyTitle')} updated={BUSINESS.policiesUpdated}>
      <p className="text-sm text-muted">{t('privacy.intro', who)}</p>
      <p className="text-sm text-muted">{t('privacy.whoWeAre', who)}</p>
      <p className="text-sm text-muted">{t('privacy.earlierData', who)}</p>

      <Section title={t('privacy.collectTitle')}>
        <ul>
          <li>{t('privacy.collectAccount')}</li>
          <li>{t('privacy.collectSalon')}</li>
          <li>{t('privacy.collectCards')}</li>
          <li>{t('privacy.ownerSees')}</li>
          <li>{t('privacy.collectWork')}</li>
          <li>{t('privacy.collectPayments')}</li>
          <li>{t('privacy.collectDays')}</li>
          <li>{t('privacy.collectTechnical')}</li>
        </ul>
        <p>{t('privacy.noCards')}</p>
      </Section>

      <Section title={t('privacy.whyTitle')}>
        <ul>
          <li>{t('privacy.why1')}</li>
          <li>{t('privacy.why2')}</li>
          <li>{t('privacy.why3')}</li>
          <li>{t('privacy.why4')}</li>
        </ul>
        <p>{t('privacy.whyCustomers')}</p>
        <p>{t('privacy.publicPage')}</p>
        <p>{t('privacy.adLine')}</p>
      </Section>

      <Section title={t('privacy.shareTitle')}>
        <p>{t('privacy.shareIntro')}</p>
        <ul>
          <li>{t('privacy.shareSms')}</li>
          <li>{t('privacy.shareHosting')}</li>
          <li>{t('privacy.shareGoogle')}</li>
          <li>{t('privacy.shareGoogleMaps')}</li>
          <li>{t('privacy.shareAi')}</li>
          <li>{t('privacy.shareWhatsApp')}</li>
          <li>{t('privacy.sharePayments')}</li>
        </ul>
        <p>{t('privacy.shareAbroad')}</p>
        <p>{t('privacy.shareLaw')}</p>
      </Section>

      <Section title={t('privacy.customersTitle')}>
        <p>{t('privacy.customers')}</p>
        <p>{t('privacy.cardTotals')}</p>
      </Section>

      <Section title={t('privacy.keepTitle')}>
        <p>{t('privacy.keepOpen')}</p>
        <p>{t('privacy.keepClose', where)}</p>
        <p>{t('privacy.keepLocked')}</p>
        <p>{t('privacy.keepCards')}</p>
        <p>{t('privacy.keepWork')}</p>
        <p>{t('privacy.keepChat')}</p>
        <p>{t('privacy.keepDirect')}</p>
        <p>{t('privacy.keepLog')}</p>
      </Section>

      <Section title={t('privacy.rightsTitle')}>
        <ul>
          <li>{t('privacy.rights1')}</li>
          <li>{t('privacy.rights2')}</li>
          <li>{t('privacy.rights3')}</li>
          <li>{t('privacy.rights4')}</li>
        </ul>
        <p>
          {t('privacy.rightsWriteBefore', who)} <span className="[overflow-wrap:anywhere]">{BUSINESS.email}</span>{' '}
          {t('privacy.rightsWriteSee')}{' '}
          <Link to="/contact" className="text-link underline">
            {t('privacy.rightsWriteContact')}
          </Link>
          {t('privacy.rightsWriteAfter')}
        </p>
      </Section>

      <Section title={t('privacy.childrenTitle')}>
        <p>{t('privacy.children')}</p>
      </Section>

      <Section title={t('privacy.breachTitle')}>
        <p>{t('privacy.breach')}</p>
      </Section>

      <Section title={t('privacy.changesTitle')}>
        <p>{t('privacy.changes')}</p>
      </Section>

      <p role="note" className="text-xs text-muted">
        {t('privacy.languageNote')}
      </p>
    </LegalPage>
  )
}
