import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { authApi } from '../../api/auth'
import { isApiError, messageOf } from '../../api/errors'
import { Banner, Button, Field, Page } from '../../components/ui'
import { Turnstile } from '../../components/Turnstile'
import { keepShownLanguage, useT } from '../../i18n'
import { LanguageLine } from '../../i18n/LanguageFirst'
import { TURNSTILE_SITE_KEY } from '../../lib/config'
import { formatPhone, normalizePhone } from '../../lib/phone'
import { listenForSmsCode } from '../../lib/smsCode'
import { keepTypedPhone, rememberPhoneMove, takePhoneMove, takeTypedPhone } from '../../lib/phoneMoved'
import { LegalLinks } from '../legal/LegalPage'
import { Brand } from './Brand'
import { after } from './flow'

export function PhoneStep() {
  const t = useT()
  const navigate = useNavigate()
  const deleted = Boolean((useLocation().state as { deleted?: boolean } | null)?.deleted)
  // A phone change whose answer was lost and which ended the session: it most likely went through
  const [movedTo] = useState(takePhoneMove)
  // Back from the language screen (Change): what was typed is still there
  const [phone, setPhone] = useState(() => takeTypedPhone() ?? movedTo ?? '')
  const [captcha, setCaptcha] = useState<string | null>(null)
  const [resetKey, setResetKey] = useState(0)
  // What went wrong, worded when drawn (so it follows a language change)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  const normalized = normalizePhone(phone)
  const needsCaptcha = Boolean(TURNSTILE_SITE_KEY)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!normalized) {
      setError('phoneInvalid')
      return
    }
    setBusy(true)
    setError(null)
    // Signing in with the language on screen keeps it: the app doesn't offer the languages again afterwards
    keepShownLanguage()
    try {
      // The Android app watches for the SMS before it is sent (one that came before listening is never offered)
      await listenForSmsCode()
      await authApi.sendCode(normalized, captcha)
      navigate('/signin/code', { state: { phone: normalized } })
    } catch (err) {
      setError(err)
      // A robot-check token works once; any failure needs a fresh one.
      if (needsCaptcha || isApiError(err, 'CAPTCHA_FAILED') || isApiError(err, 'CAPTCHA_REQUIRED')) setResetKey((k) => k + 1)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page>
      <Brand subtitle={t('auth.phoneSubtitle')} />
      {/* The language was chosen on the screen before this one (LanguageFirst); here it can be changed */}
      <LanguageLine
        onLeave={() => {
          // The sign-in screen closes for the language screen: keep the number typed and the moved notice for its return
          keepTypedPhone(phone)
          if (movedTo) rememberPhoneMove(movedTo)
        }}
      />
      {deleted && <Banner tone="info">{t('auth.phoneDeleted')}</Banner>}
      {movedTo && (
        <Banner tone="info">
          {t('auth.phoneMoved', { phone: formatPhone(movedTo) })}
        </Banner>
      )}
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field
          id="phone"
          label={t('auth.phoneLabel')}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder={t('auth.phonePlaceholder')}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          hint={t('auth.phoneHint')}
        />
        <Turnstile onToken={setCaptcha} resetKey={resetKey} />
        {error !== null && (
          <Banner tone="bad">{error === 'phoneInvalid' ? t('auth.phoneInvalid') : messageOf(error)}</Banner>
        )}
        <Button type="submit" busy={busy} missing={normalized ? null : 'phone'} disabled={Boolean(normalized) && needsCaptcha && !captcha}>
          {t('auth.phoneSendCode')}
        </Button>
      </form>
      <p className="mt-2 text-center text-sm text-muted">
        {t('auth.phoneLost')}{' '}
        <Link to="/signin/recover" className="text-link underline">
          {t('auth.phoneRecoverLink')}
        </Link>
      </p>
      {/* Before the account exists: who it is for, and the policy it is asked to agree to next (AgreeStep) */}
      <p className="text-center text-sm text-muted">
        {t('auth.phoneNoticeBefore')}{' '}
        <Link to="/privacy" className="text-link underline">
          {t('auth.agreePrivacyLink')}
        </Link>
        {after(t('auth.phoneNoticeAfter'))}
      </p>
      <div className="mt-auto pt-6">
        <LegalLinks />
      </div>
    </Page>
  )
}
