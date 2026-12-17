import { t, useT } from '../../i18n'
import { daysIn, type Birthday } from '../../api/whatsapp'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "15 Dec": day and month only, never the year, in the app's month words. */
export function birthdayText(b: Birthday): string {
  return t('shop.dayMonth', { day: b.day, month: t(`shop.monthShort${MONTHS[b.month - 1]}`) })
}

/** A pick of the pickers: either may still be empty (null). */
export interface BirthdayPick {
  month: number | null
  day: number | null
}

export const NO_PICK: BirthdayPick = { month: null, day: null }

/** Both picked: the birthday to send; else none (both or neither). */
export function picked(p: BirthdayPick): Birthday | null {
  return p.month != null && p.day != null ? { month: p.month, day: p.day } : null
}

const selectClass = 'min-h-12 min-w-0 rounded-xl border border-edge bg-surface px-3 text-base text-ink disabled:opacity-50'

/**
 * The birthday pickers (design W02, W03, W14, C03): the month first, then the day (only that month's days, 29 February
 * allowed), never the year. A month with fewer days clears a day it doesn't have.
 */
export function BirthdayPickers({
  id,
  value,
  onChange,
  disabled = false,
  heading = true,
}: {
  id: string
  value: BirthdayPick
  onChange: (p: BirthdayPick) => void
  disabled?: boolean
  /** "Birthday (day and month, optional)" above (the counter); the sheet has its own title */
  heading?: boolean
}) {
  const t = useT()
  const days = value.month ? daysIn(value.month) : 0
  return (
    <div className="flex flex-col gap-2" role="group" aria-labelledby={heading ? `${id}-h` : undefined}>
      {heading && (
        <p id={`${id}-h`} className="text-sm font-medium text-muted">
          {t('day.walkInBirthday')}
        </p>
      )}
      <div className="flex gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label htmlFor={`${id}-month`} className="text-sm font-medium text-muted">
            {t('day.walkInBirthdayMonth')}
          </label>
          <select
            id={`${id}-month`}
            className={selectClass}
            // Reached with Tab inside a sheet too (the sheet's focus loop counts tabindex 0)
            tabIndex={0}
            value={value.month ?? ''}
            disabled={disabled}
            onChange={(e) => {
              const month = e.target.value ? Number(e.target.value) : null
              onChange({ month, day: month && value.day != null && value.day <= daysIn(month) ? value.day : null })
            }}
          >
            <option value="">–</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {t(`shop.monthShort${m}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label htmlFor={`${id}-day`} className="text-sm font-medium text-muted">
            {t('day.walkInBirthdayDay')}
          </label>
          <select
            id={`${id}-day`}
            className={selectClass}
            tabIndex={0}
            value={value.day ?? ''}
            // The month first: its days only
            disabled={disabled || !value.month}
            onChange={(e) => onChange({ month: value.month, day: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">–</option>
            {Array.from({ length: days }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="text-sm text-muted">{t('day.walkInBirthdayHint')}</p>
      {value.month === 2 && value.day === 29 && <p className="text-sm text-muted">{t('day.walkInBirthdayLeap')}</p>}
    </div>
  )
}
