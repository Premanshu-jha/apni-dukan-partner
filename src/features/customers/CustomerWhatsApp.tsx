import { type ReactNode } from 'react'
import { isApiError, messageOf } from '../../api/errors'
import type { CustomerWhatsApp } from '../../api/whatsapp'
import { Spinner } from '../../components/ui'
import { useT } from '../../i18n'
import { dateOfIst, fullDate } from '../../lib/ist'
import { birthdayText } from './Birthday'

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
 * The Customer page's WhatsApp and Birthday rows (design C01–C07, api.md 1.3). Rows go into the summary's list
 * (`rows`), lines under it (`actions`). No salon-side stop: the customer replies STOP. Since 21 Dec no birthday is
 * kept for a walk-in (birthday wishes come only in the app): only an online customer's own birthday shows, read-only.
 */
export function useCustomerWhatsAppParts(_id: string, _name: string, w: { data: CustomerWhatsApp | undefined; isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown },
  /** Grow or Pro: an online customer's own birthday shows (Start: only the WhatsApp row). */
  birthdays = true,
) {
  const t = useT()
  const rows: { label: string; value: ReactNode }[] = []
  const actions: ReactNode[] = []
  const sheetNode: ReactNode = null
  if (w.isPending) {
    actions.push(<Spinner key="loading" small label={t('common.loading')} />)
    return { rows, actions, sheetNode }
  }
  if (w.isError) {
    // A customer whose visits are gone has nothing here either
    if (isApiError(w.error, 'CUSTOMER_NOT_FOUND')) return { rows, actions, sheetNode }
    actions.push(
      <p key="error" className="text-sm text-warn">
        {messageOf(w.error)}{' '}
        <button type="button" className="inline-flex min-h-12 items-center font-medium text-link underline" onClick={() => void w.refetch()}>
          {t('common.retry')}
        </button>
      </p>,
    )
    return { rows, actions, sheetNode }
  }
  const d = w.data
  if (!d) return { rows, actions, sheetNode }
  const waText = waRowText(d, t)
  if (waText) rows.push({ label: t('customers.waLabel'), value: waText })
  if (birthdays && d.online && d.birthday) {
    rows.push({
      label: t('customers.birthdayLabel'),
      value: (
        <>
          <span>{birthdayText(d.birthday)}</span>
          {d.wishedOn && <span className="block text-muted">{t('customers.birthdayWished', { day: fullDate(dateOfIst(d.wishedOn)) })}</span>}
        </>
      ),
    })
    actions.push(<p key="online" className="text-sm text-muted">{t('customers.birthdayOnline')}</p>)
  }
  return { rows, actions, sheetNode }
}
