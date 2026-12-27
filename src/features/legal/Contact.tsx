import { Link } from 'react-router'
import { CopyRow } from '../../components/ContactUs'
import { LineIcon } from '../../components/LineIcon'
import { spaceBefore, useT } from '../../i18n'
import { BUSINESS } from '../../lib/business'
import { missingSteps, useSession } from '../../store/session'
import { chatLink } from '../help/links'
import { LegalPage, Section } from './LegalPage'

/**
 * How to reach Clozest, for anyone (the law asks for it, also of someone who can't sign in): the number and the email as
 * text, each with Copy, never a button that calls or opens another app; then the address and the grievance contact under the
 * privacy policy. Signed in, the chat first: it is quicker. The words are in the reader's language; the number, email and
 * addresses are data, the same in every language.
 */
export function Contact() {
  const t = useT()
  const signedIn = useSession((s) => s.status === 'signedIn' && s.user !== null && missingSteps(s.user).length === 0)
  const plain = (label: string, value: string) => (
    <div className="border-t border-line py-2.5 first:border-t-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  )
  return (
    <LegalPage path="/contact" title={t('about.contactTitle')}>
      <p className="leading-snug">{t(signedIn ? 'help.signedIn' : 'help.cantSignIn')}</p>
      {signedIn && (
        <Link to={chatLink({ from: '/contact' })} className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-action px-5 font-semibold text-action-ink active:bg-action-deep">
          <LineIcon name="chat" />
          {t('help.writeToUs')}
        </Link>
      )}
      <section aria-label={t('help.customerCare')} className="rounded-2xl border border-line bg-surface px-4 py-1">
        <CopyRow label={t('help.customerCare')} value={BUSINESS.phone} sub={t('help.hours')} />
        <CopyRow label={t('about.contactEmail')} value={BUSINESS.email} />
      </section>
      <dl className="rounded-2xl border border-line bg-surface px-4 py-1">
        {plain(t('about.contactAddress'), `${BUSINESS.operator} (${BUSINESS.brand}), ${BUSINESS.address}`)}
        {plain(t('about.contactCin'), BUSINESS.cin)}
        {plain(t('about.contactRegisteredOffice'), BUSINESS.registeredOffice)}
      </dl>
      <Section title={t('about.contactGrievanceTitle')}>
        <p>
          {t('about.contactGrievanceBefore')}{' '}
          <Link to="/privacy" className="text-link underline">
            {t('about.contactGrievanceLink')}
          </Link>
          {spaceBefore(t('about.contactGrievanceMiddle', { officer: BUSINESS.grievanceOfficer }))}
          {t('about.contactGrievanceMiddle', { officer: BUSINESS.grievanceOfficer })}{' '}
          <span className="text-ink select-all [overflow-wrap:anywhere]">{BUSINESS.email}</span>
          {spaceBefore(t('about.contactGrievanceOr'))}
          {t('about.contactGrievanceOr')} <span className="whitespace-nowrap text-ink select-all">{BUSINESS.phone}</span>
          {spaceBefore(t('about.contactGrievanceAfter'))}
          {t('about.contactGrievanceAfter')}
        </p>
        <p className="mt-2">{t('about.contactGrievanceTimes')}</p>
      </Section>
    </LegalPage>
  )
}
