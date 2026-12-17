import { isApiError, messageOf } from '../../api/errors'
import { nextMonthStart, WA_WORDS, type NumberState } from '../../api/whatsapp'
import { Banner, Spinner } from '../../components/ui'
import { useT } from '../../i18n'
import { BUSINESS } from '../../lib/business'
import { dateOfIst, fullDate, todayIst } from '../../lib/ist'
import { BirthdayPickers, birthdayText, picked, type BirthdayPick } from '../customers/Birthday'

/** What the counter shows for the typed number (design W01, W05, W06, W12, W13, W14). */
export type WaView =
  /** Nothing: no number, Start, the plan or the number's state not read yet */
  | 'NONE'
  /** The tick, unticked unless they say yes (W01; W13 with the old-words line above it) */
  | 'TICK'
  /** Said yes here under the current words: a line, no tick; the birthday, or the pickers if none (W12, W14) */
  | 'ALREADY'
  /** Replied STOP: one line, no tick (W05) */
  | 'STOPPED'

export function waView(state: NumberState | undefined): WaView {
  if (!state || !state.available) return 'NONE'
  switch (state.whatsApp) {
    case 'YES':
      return 'ALREADY'
    case 'STOPPED':
      return 'STOPPED'
    case 'YES_OLD_WORDS':
    case 'NO':
      return 'TICK'
    default:
      return 'NONE'
  }
}

/**
 * The walk-in body's WhatsApp fields (api.md 1.1). `whatsappOk: true` only when the tick is shown and ticked (with the
 * words' version); never false (it would end an old-words yes, W13). Left out everywhere else (W05, W12, W14, Start, nothing read yet): the number
 * keeps what it had at this salon. The birthday only with a yes: ticked now, or the number's yes without a birthday
 * (W14); both or neither.
 */
export function walkInWaFields(
  state: NumberState | undefined,
  ticked: boolean,
  pick: BirthdayPick,
): { whatsappOk?: boolean; waWords?: string; birthdayMonth?: number; birthdayDay?: number } {
  const b = picked(pick)
  const birthday = b ? { birthdayMonth: b.month, birthdayDay: b.day } : {}
  switch (waView(state)) {
    case 'TICK':
      // Not ticked: left out, so an old-words yes (W13) stays as it was (backend 488f4df, Kavya's review)
      return ticked ? { whatsappOk: true, waWords: WA_WORDS, ...birthday } : {}
    case 'ALREADY':
      return state?.birthday ? {} : birthday
    default:
      return {}
  }
}

/**
 * The WhatsApp part of the walk-in form, under the number (Grow and Pro; `sees('WHATSAPP')`). Shown only with a typed
 * mobile number. The caller keeps the tick and the pick, and clears both when the number changes.
 */
export function WalkInWhatsApp({
  number,
  ticked,
  onTick,
  pick,
  onPick,
  disabled,
}: {
  number: { data: NumberState | undefined; isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }
  ticked: boolean
  onTick: (ticked: boolean) => void
  pick: BirthdayPick
  onPick: (p: BirthdayPick) => void
  disabled: boolean
}) {
  const t = useT()
  if (number.isError) {
    // Not known: no tick (an untouched tick would end a yes the number may have); the walk-in goes without the fields
    return (
      <p className="text-sm text-warn">
        {isApiError(number.error, 'SERVICE_BUSY') ? t('day.numberBusy') : messageOf(number.error)}{' '}
        <button type="button" className="inline-flex min-h-12 items-center font-medium text-link underline" onClick={() => void number.refetch()}>
          {t('common.retry')}
        </button>
      </p>
    )
  }
  if (number.isPending) return <Spinner small label={t('common.loading')} />
  const s = number.data
  const view = waView(s)
  if (!s || view === 'NONE') return null
  const usedUp = s.capUsedUp ? (
    <Banner tone="info">{t('day.walkInWaUsedUp', { day: fullDate(nextMonthStart(todayIst())) })}</Banner>
  ) : null
  if (view === 'STOPPED') return <p className="text-sm text-muted">{t('day.walkInWaStopped', { phone: BUSINESS.phone })}</p>
  if (view === 'ALREADY') {
    return (
      <>
        <p className="text-sm text-muted">{t('day.walkInWaAlready', { day: s.since ? fullDate(dateOfIst(s.since)) : '' })}</p>
        {s.birthday ? (
          <p className="text-sm text-muted">{t('day.walkInBirthdayKnown', { day: birthdayText(s.birthday) })}</p>
        ) : (
          <BirthdayPickers id="guest-birthday" value={pick} onChange={onPick} disabled={disabled} />
        )}
        {usedUp}
      </>
    )
  }
  return (
    <>
      {s.whatsApp === 'YES_OLD_WORDS' && (
        <p className="text-sm text-muted">{t('day.walkInWaOld', { day: s.since ? fullDate(dateOfIst(s.since)) : '' })}</p>
      )}
      <label className="flex min-h-12 items-start gap-3 py-1">
        <input
          type="checkbox"
          checked={ticked}
          disabled={disabled}
          onChange={(e) => onTick(e.target.checked)}
          aria-describedby="guest-whatsapp-hint guest-whatsapp-from"
          className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
        />
        <span className="flex min-w-0 flex-col gap-1">
          <span className="break-words">{t('day.walkInWaOk')}</span>
          <span id="guest-whatsapp-hint" className="text-sm text-muted">{t('day.walkInWaHint')}</span>
          <span id="guest-whatsapp-from" className="text-sm text-muted">{t('day.walkInWaFrom', { phone: BUSINESS.phone })}</span>
        </span>
      </label>
      {usedUp}
      {/* Only after the tick: no birthday is kept without the yes */}
      {ticked && <BirthdayPickers id="guest-birthday" value={pick} onChange={onPick} disabled={disabled} />}
    </>
  )
}
