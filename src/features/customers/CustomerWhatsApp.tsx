import { useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { isApiError, messageOf } from '../../api/errors'
import { subscriptionKeys } from '../../api/subscription'
import { whatsAppApi, whatsAppKeys, type CustomerWhatsApp } from '../../api/whatsapp'
import { Button, ErrorBanner, Sheet, Spinner } from '../../components/ui'
import { useT } from '../../i18n'
import { dateOfIst, fullDate } from '../../lib/ist'
import { BirthdayPickers, birthdayText, NO_PICK, picked, type BirthdayPick } from './Birthday'

/** The WhatsApp row's words for a walk-in's number (design C01, C05, C06; "No" for a number without a yes). */
export function waRowText(w: CustomerWhatsApp, t: (key: string, vars?: Record<string, string | number>) => string): string | null {
  const day = w.since ? fullDate(dateOfIst(w.since)) : ''
  switch (w.whatsApp) {
    case 'YES':
      return t('customers.waYes', { day })
    case 'YES_OLD_WORDS':
      return t('customers.waYesOld', { day })
    case 'STOPPED':
      return t('customers.waStopped', { day })
    case 'NO':
      return t('customers.waNo')
    default:
      return null
  }
}

/**
 * The Customer page's WhatsApp and Birthday rows and their buttons (Grow and Pro; design C01–C07, api.md 1.3, 1.4).
 * Rows go into the summary's list (`rows`), the buttons and lines under it (`actions`). No salon-side stop: the customer
 * replies STOP. A walk-in's birthday is added only with their yes under the current words; an online customer's own
 * birthday is read-only.
 */
export function useCustomerWhatsAppParts(id: string, name: string, w: { data: CustomerWhatsApp | undefined; isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }) {
  const t = useT()
  const qc = useQueryClient()
  const [sheet, setSheet] = useState(false)
  const [pick, setPick] = useState<BirthdayPick>(NO_PICK)
  const [busy, setBusy] = useState<'add' | 'remove' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function save(call: () => Promise<CustomerWhatsApp>, which: 'add' | 'remove') {
    if (busy) return
    setBusy(which)
    setError(null)
    try {
      const rows = await call()
      qc.setQueryData(whatsAppKeys.customer(id), rows)
      // The counter reads the number again next time
      void qc.invalidateQueries({ queryKey: whatsAppKeys.numbers })
      if (which === 'add') {
        setSheet(false)
        setPick(NO_PICK)
      }
    } catch (e) {
      // The number's yes ended, or the plan changed meanwhile: read the rows (and the plan) again, so the screen says why
      if (isApiError(e, 'BIRTHDAY_NEEDS_YES') || isApiError(e, 'PLAN_FEATURE') || isApiError(e, 'CUSTOMER_NOT_FOUND')) {
        void w.refetch()
        if (isApiError(e, 'PLAN_FEATURE')) void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
      }
      setError(isApiError(e, 'BIRTHDAY_NEEDS_YES') ? t('customers.birthdayNeedsYes') : messageOf(e))
    } finally {
      setBusy(null)
    }
  }

  const rows: { label: string; value: ReactNode }[] = []
  const actions: ReactNode[] = []
  if (w.isPending) {
    actions.push(<Spinner key="loading" small label={t('common.loading')} />)
    return { rows, actions, sheetNode: null }
  }
  if (w.isError) {
    // A customer whose visits are gone has nothing here either
    if (isApiError(w.error, 'CUSTOMER_NOT_FOUND')) return { rows, actions, sheetNode: null }
    actions.push(
      <p key="error" className="text-sm text-warn">
        {messageOf(w.error)}{' '}
        <button type="button" className="inline-flex min-h-12 items-center font-medium text-link underline" onClick={() => void w.refetch()}>
          {t('common.retry')}
        </button>
      </p>,
    )
    return { rows, actions, sheetNode: null }
  }
  const d = w.data
  if (!d) return { rows, actions, sheetNode: null }

  const waText = waRowText(d, t)
  if (waText) rows.push({ label: t('customers.waLabel'), value: waText })
  if (d.birthday) {
    rows.push({
      label: t('customers.birthdayLabel'),
      value: (
        <>
          {birthdayText(d.birthday)}
          {d.wishedOn && <span className="block text-muted">{t('customers.birthdayWished', { day: fullDate(dateOfIst(d.wishedOn)) })}</span>}
        </>
      ),
    })
  } else if (d.whatsApp) {
    rows.push({ label: t('customers.birthdayLabel'), value: t('customers.birthdayNone') })
  }

  if (d.online) {
    if (d.birthday) actions.push(<p key="online" className="text-sm text-muted">{t('customers.birthdayOnline')}</p>)
  } else if (d.whatsApp === 'YES' && d.birthday) {
    actions.push(
      <Button key="remove" variant="secondary" busy={busy === 'remove'} onClick={() => void save(() => whatsAppApi.removeBirthday(id), 'remove')}>
        {t('customers.birthdayRemove')}
      </Button>,
    )
  } else if (d.canAddBirthday) {
    actions.push(
      <Button
        key="add"
        variant="secondary"
        onClick={() => {
          setError(null)
          setSheet(true)
        }}
      >
        {t('customers.birthdayAdd')}
      </Button>,
    )
  } else if (d.whatsApp === 'YES_OLD_WORDS' || d.whatsApp === 'NO') {
    // Why there's no Add birthday: it needs their yes at the counter (C06)
    actions.push(<p key="needs" className="text-sm text-muted">{t('customers.birthdayNeedsYes')}</p>)
  }
  if (error && !sheet) actions.push(<ErrorBanner key="err" message={error} />)

  const chosen = picked(pick)
  const sheetNode = (
    <Sheet open={sheet} title={t('customers.birthdaySheetTitle', { name })} onClose={() => !busy && setSheet(false)} busy={busy === 'add'}>
      <div className="flex flex-col gap-4">
        <BirthdayPickers id="customer-birthday" value={pick} onChange={setPick} disabled={busy === 'add'} heading={false} />
        {error && <ErrorBanner message={error} />}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" disabled={busy === 'add'} onClick={() => setSheet(false)}>
            {t('common.cancel')}
          </Button>
          {/* Off until both are picked */}
          <Button busy={busy === 'add'} disabled={!chosen} onClick={() => chosen && void save(() => whatsAppApi.setBirthday(id, chosen), 'add')}>
            {t('common.save')}
          </Button>
        </div>
      </div>
    </Sheet>
  )
  return { rows, actions, sheetNode }
}
