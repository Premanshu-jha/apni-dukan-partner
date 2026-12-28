import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { authApi } from '../../api/auth'
import { ApiError, messageOf, noAnswer } from '../../api/errors'
import { shopKeys, useMyShop } from '../../api/shop'
import { CodeInput } from '../../components/CodeInput'
import { Banner, Button, Loading, Page } from '../../components/ui'
import { formatPhone } from '../../lib/phone'
import { listenForSmsCode, useSmsCode } from '../../lib/smsCode'
import { useSession } from '../../store/session'
import { signOutHere } from './signOut'
import { useT } from '../../i18n'
import { goBack } from '../../lib/nav'

/** The code waits at most this long for whether online booking is paused, when that couldn't be read. */
const ASKED_AGAIN_MS = 3000

/**
 * Delete account, for helpers, barbers and anyone without a shop (e.g. after closing theirs): a code by SMS to their own phone, then delete. The backend refuses an
 * owner (409 SHOP_OWNER: close or hand over the shop first), a booking of theirs starting within the hour or in
 * progress (409 BOOKING_SOON); its message is shown as it is. Whoever also books as a customer, and is paused: the pause stays on the number,
 * said before the code goes out. (A server from before the next round also while their online booking is
 * paused: 409 BOOKING_BLOCKED.)
 */
export function DeleteAccount() {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  // Outside the shop gate: someone without a shop deletes their account here too
  const mine = useMyShop()
  const shop = mine.data ?? null
  // Staff of a salon not live yet, and a draft's owner, have no More: back to their own screen
  const back = !shop ? '/start' : shop.status === 'DRAFT' && shop.myRole === 'OWNER' ? '/register' : shop.myRole !== 'OWNER' && shop.status !== 'APPROVED' && shop.status !== 'SUSPENDED' ? '/' : '/more'
  const phone = useSession((s) => s.user?.phone)
  const userId = useSession((s) => s.user?.id)
  // Asked each time the screen opens, never kept. Not read: the line is there too (it says "if"). A server from before it: a clear no, no line
  const before = useQuery({
    queryKey: ['before-delete', userId],
    queryFn: ({ signal }) => authApi.beforeDelete(signal),
    enabled: !mine.isPending && shop?.myRole !== 'OWNER',
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
  const pauseStays = before.isError ? noAnswer(before.error) : Boolean(before.data?.bookingPausedUntilDay)
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // The Android app: the code from the SMS goes into the box; deleting still needs the tap. A full code typed stays
  useSmsCode(6, (sms) => setCode((typed) => (typed.length === 6 ? typed : sms)))

  function refused(e: unknown) {
    setError(messageOf(e))
    // Made the owner meanwhile: the shop is read again, and this screen says what to do instead
    if (e instanceof ApiError && e.code === 'SHOP_OWNER') void qc.invalidateQueries({ queryKey: shopKeys.mine })
  }

  async function send() {
    setBusy(true)
    setError(null)
    try {
      // (An answer that doesn't come stops nobody from deleting)
      if (!before.data) await Promise.race([before.refetch(), new Promise((r) => setTimeout(r, ASKED_AGAIN_MS))])
      await listenForSmsCode()
      await authApi.sendDeleteCode()
      setSent(true)
    } catch (e) {
      refused(e)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setError(null)
    try {
      await authApi.deleteAccount(code)
      // The backend has already ended every session; just forget everything here.
      await signOutHere(qc, { skipBackend: true })
      navigate('/signin', { replace: true, state: { deleted: true } })
    } catch (e) {
      refused(e)
      setBusy(false)
    }
  }

  if (mine.isPending) return <Loading />

  if (shop?.myRole === 'OWNER') {
    return (
      <Page back={back} title={t('profile.deleteAccountTitle')}>
        <Banner tone="warn">{t('profile.deleteOwnerFirst')}</Banner>
        <Link to="/shop/handover" className="flex min-h-12 items-center justify-center rounded-xl border border-line text-link">
          {t('profile.handOverShop', { name: shop.name })}
        </Link>
        <Link to="/shop/close" className="flex min-h-12 items-center justify-center rounded-xl border border-line text-bad">
          {t('profile.closeShop', { name: shop.name })}
        </Link>
        <Button variant="secondary" onClick={() => goBack(navigate, back)}>
          {t('common.back')}
        </Button>
      </Page>
    )
  }

  return (
    <Page back={back} title={t('profile.deleteAccountTitle')}>
      <Banner tone="warn">
        {shop ? t('profile.deleteWarningWithShop', { name: shop.name }) : t('profile.deleteWarningNoShop')}
      </Banner>
      {pauseStays && <Banner tone="warn">{t('profile.deletePauseStays')}</Banner>}
      {!sent ? (
        <Button variant="danger" busy={busy} onClick={send}>
          {t('profile.sendCodeToPhone', { phone: formatPhone(phone) })}
        </Button>
      ) : (
        <div className="flex flex-col gap-4">
          <CodeInput id="delete-code" label={t('profile.smsCode')} value={code} onChange={setCode} />
          <Button variant="danger" busy={busy} disabled={code.length !== 6} onClick={remove}>
            {t('profile.deleteMyAccount')}
          </Button>
        </div>
      )}
      {error && <Banner tone="bad">{error}</Banner>}
      <Button variant="secondary" onClick={() => goBack(navigate, back)}>
        {t('profile.keepMyAccount')}
      </Button>
    </Page>
  )
}
