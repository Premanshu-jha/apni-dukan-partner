import { useT } from '../../i18n'
import { rupees } from '../../lib/money'
import type { totalPaise } from './status'

/**
 * The price of an appointment, with the full price struck through when the salon's offer applied ("₹300 ₹240 offer"),
 * so whoever takes the money charges the offer price.
 */
export function PriceLine({ total, className = '' }: { total: ReturnType<typeof totalPaise>; className?: string }) {
  const t = useT()
  return (
    <span className={className}>
      {total.listPaise != null && (
        <>
          <s className="text-muted">
            <span className="sr-only">{t('day.srWas')} </span>
            {rupees(total.listPaise, total.from)}
          </s>{' '}
          <span className="sr-only">{t('day.srNow')} </span>
        </>
      )}
      <span className={total.listPaise != null ? 'font-semibold text-accent' : 'text-muted'}>{rupees(total.paise, total.from)}</span>
      {total.listPaise != null && <span className="text-accent"> · {t('day.offerPrice')}</span>}
    </span>
  )
}
