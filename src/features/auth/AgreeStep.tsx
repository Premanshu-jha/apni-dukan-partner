import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { authApi } from '../../api/auth'
import { isApiError, messageOf } from '../../api/errors'
import { numberKey } from '../../api/publicNumber'
import { ContactUs } from '../../components/ContactUs'
import { Banner, Button, Page } from '../../components/ui'
import { useLanguage, useT } from '../../i18n'
import { placeAfter } from '../../store/heldScreen'
import { useSession } from '../../store/session'
import { policyDate } from '../legal/LegalPage'
import { signOutHere } from '../profile/signOut'
import { after } from './flow'

/** How long the yes waits at most for "Number to call", when that very screen is the one to go back to. */
const NUMBER_WAIT_MS = 3000

/**
 * The yes can change what every screen says (the number customers see counts from it), and while it was asked nothing could be read:
 * everything is read again. "Number to call" never shows what was so before the yes, not for a moment.
 */
export async function readAgainAfterYes(qc: QueryClient, wait = NUMBER_WAIT_MS): Promise<void> {
  qc.removeQueries({ queryKey: numberKey, type: 'inactive' })
  void qc.invalidateQueries()
  const open = qc.isFetching({ queryKey: numberKey }) > 0
  if (open) await Promise.race([qc.invalidateQueries({ queryKey: numberKey }, { cancelRefetch: false }), new Promise((r) => setTimeout(r, wait))])
}

/**
 * The tick, kept while this person opens the policy and comes back (the screen is drawn again): for this person and
 * this version of the policy only, and forgotten when the session ends, so it is never ticked for anyone beforehand.
 */
let tickedFor: string | null = null
useSession.subscribe((s) => {
  if (s.status !== 'signedIn') tickedFor = null
})
const tickKey = (userId: string | undefined, version: string | null | undefined) =>
  userId && version ? `${userId}:${version}` : null

/**
 * Agreeing to the partner app's privacy policy, and confirming 18 or over (DPDP Act, sections 6 and 9): the first
 * step after the phone code for a new account (owner, helper or barber), and again for everyone when the policy
 * changes (the backend says so: consentNeeded).
 * Nothing else in the app opens until they agree; "Not now" signs out. What is agreed to is the version the backend
 * gave; 409 POLICY_CHANGED (it changed meanwhile) reads it again and asks again.
 */
export function AgreeStep() {
  const t = useT()
  const lang = useLanguage()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useSession((s) => s.user)
  const setUser = useSession((s) => s.setUser)
  const version = user?.policyVersion ?? null
  const key = tickKey(user?.id, version)
  const [ticked, setTicked] = useState(() => key !== null && tickedFor === key)
  // A new version read meanwhile (409, or the account read again): it isn't ticked for that one
  const [tickedVersion, setTickedVersion] = useState(version)
  if (tickedVersion !== version) {
    setTickedVersion(version)
    setTicked(key !== null && tickedFor === key)
  }
  const [changed, setChanged] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  // Someone who already uses Clozest (the policy changed since they agreed) is told what changed and when
  const returning = Boolean(user?.name)

  function tick(on: boolean) {
    setTicked(on)
    tickedFor = on ? key : null
  }

  async function agree() {
    if (!ticked || !version) return
    setBusy(true)
    setError(null)
    try {
      const updated = await authApi.agree(version)
      tickedFor = null
      await readAgainAfterYes(qc)
      const next = placeAfter(updated)
      setUser(updated)
      navigate(next.to, { replace: true, state: next.state })
    } catch (err) {
      if (isApiError(err, 'POLICY_CHANGED')) {
        // Read the new version and ask again: the tick was for the old one
        tick(false)
        setChanged(true)
        try {
          setUser(await authApi.me())
        } catch (e) {
          setError(messageOf(e))
        }
      } else {
        setError(messageOf(err))
      }
    } finally {
      setBusy(false)
    }
  }

  async function notNow() {
    setLeaving(true)
    setError(null)
    tickedFor = null
    // Never stuck: a sign-out that failed (push couldn't be turned off) can be tapped again
    try {
      await signOutHere(qc)
      navigate('/signin', { replace: true })
    } catch (err) {
      setLeaving(false)
      setError(messageOf(err))
    }
  }

  return (
    <Page title={t(returning ? 'auth.agreeChangedTitle' : 'auth.agreeTitle')}>
      <p className="text-muted">
        {returning && version ? t('auth.agreeChangedIntro', { date: policyDate(version, lang) }) : t('auth.agreeIntro')}
      </p>
      <ul className="flex flex-col gap-2 text-sm leading-relaxed [&_li]:ml-5 [&_li]:list-disc">
        {/* First what is newest and biggest: everyone sees a number to call, and the page is open to anyone, with its full address */}
        <li>{t('number.agreePoint')}</li>
        <li>{t('auth.agreePoint2')}</li>
        <li>{t('auth.agreePoint1')}</li>
        <li>{t('auth.agreeStaff')}</li>
        <li>{t('auth.agreePoint3')}</li>
      </ul>
      <p className="text-sm text-muted">
        {t('auth.agreeReadBefore')}{' '}
        <Link to="/privacy" className="text-link underline">
          {t('auth.agreePrivacyLink')}
        </Link>{' '}
        {t('auth.agreeAnd')}{' '}
        <Link to="/terms" className="text-link underline">
          {t('auth.agreeTermsLink')}
        </Link>
        {after(t('auth.agreeReadAfter'))}
      </p>
      {changed && <Banner tone="warn">{t('auth.agreeChanged')}</Banner>}
      <label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <input
          type="checkbox"
          id="agree-tick"
          checked={ticked}
          onChange={(e) => tick(e.target.checked)}
          className="tick"
        />
        <span className="flex-1">
          <span className="block font-medium">{t('auth.agreeTick')}</span>
          <span className="text-sm text-muted">
            {t('auth.agreeTickHint')}
          </span>
        </span>
      </label>
      {error && <Banner tone="bad">{error}</Banner>}
      <Button busy={busy} missing={ticked ? null : 'agree-tick'} disabled={!version || leaving} onClick={agree}>
        {t('auth.agreeButton')}
      </Button>
      <Button variant="ghost" busy={leaving} disabled={busy} onClick={notNow}>
        {t('auth.agreeNotNow')}
      </Button>
      {/* Never a dead end: a question about the policy, a call or WhatsApp away */}
      <div className="mt-2 border-t border-line pt-4">
        <ContactUs screen={t(returning ? 'auth.agreeChangedTitle' : 'auth.agreeTitle')} />
      </div>
    </Page>
  )
}
