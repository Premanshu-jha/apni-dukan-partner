import { isApiError, messageOf } from '../../api/errors'
import { WA_WORDS, type NumberState } from '../../api/whatsapp'
import { useState } from 'react'
import { useShop } from '../../api/shop'
import { STEP_BACK } from '../../components/movements'
import { Button, Sheet, Spinner } from '../../components/ui'
import { useT } from '../../i18n'
import { BUSINESS } from '../../lib/business'
import { dateOfIst, fullDate } from '../../lib/ist'

/** What the counter shows for the typed number (design W01, W05, W06, W12, W13, W14). */
export type WaView =
  /** Nothing: no number, WhatsApp not set up, or the number's state not read yet */
  | 'NONE'
  /** The tick, unticked unless they say yes (W01; W13 with the old-words line above it) */
  | 'TICK'
  /** Said yes here to the thank-you: a line, no tick (W12) */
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
 * words' version); never false (it would end an older yes). Left out everywhere else: the number keeps what it had at
 * this salon. No birthday is asked at the counter any more: birthday wishes come only in the app (21 Dec).
 */
export function walkInWaFields(state: NumberState | undefined, ticked: boolean): { whatsappOk?: boolean; waWords?: string } {
  return waView(state) === 'TICK' && ticked ? { whatsappOk: true, waWords: WA_WORDS } : {}
}

/**
 * The WhatsApp part of the walk-in form, under the number: the one thank-you, on every plan. Shown only with a typed
 * mobile number. The caller keeps the tick, and clears it when the number changes.
 */
export function WalkInWhatsApp({
  number,
  ticked,
  onTick,
  disabled,
}: {
  number: { data: NumberState | undefined; isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }
  ticked: boolean
  onTick: (ticked: boolean) => void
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
  if (view === 'STOPPED') return <p className="text-sm text-muted">{t('day.walkInWaStopped', { phone: BUSINESS.phone })}</p>
  if (view === 'ALREADY') return <p className="text-sm text-muted">{t('day.walkInWaAlready', { day: s.since ? fullDate(dateOfIst(s.since)) : '' })}</p>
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
          className="tick"
        />
        <span className="flex min-w-0 flex-col gap-1">
          <span className="break-words">{t('day.walkInWaOk')}</span>
          <span id="guest-whatsapp-hint" className="text-sm text-muted">{t('day.walkInWaHint')}</span>
          <span id="guest-whatsapp-from" className="text-sm text-muted">{t('day.walkInWaFrom', { phone: BUSINESS.phone })}</span>
        </span>
      </label>
      <SeeTheMessage />
    </>
  )
}

/** The code the backend puts in the message's link: the salon's link code, or its number when that has no letter (or an older backend sends none). */
export function linkCodeSent(shop: { linkCode?: string | null; shopCode: number }): string {
  return shop.linkCode && /[a-z]/.test(shop.linkCode) ? shop.linkCode : String(shop.shopCode)
}

/**
 * The thank-you exactly as Meta approved it (clozest_thank_you), with this salon's name and link code filled in. Meta approved
 * it in English only, so it is never translated: it goes in English whatever the app's language.
 */
export function thankYouText(salon: string, code: string): { body: string[]; footer: string } {
  return {
    body: [
      `Thank you for visiting ${salon} today!`,
      `Next time, pick your time before you come, in the free Clozest app: https://clozest.in/?from=${code}`,
      'You get this because you said yes at the salon. Privacy: https://clozest.in/privacy',
    ],
    footer: 'From Clozest, for your salon. Reply STOP to stop.',
  }
}

/**
 * "See the message they get" (3.05): to read, or to show the customer who asks. One message only, the thank-you; it
 * goes by itself, the owner sends nothing. No reminders or birthday wishes on WhatsApp any more.
 */
function SeeTheMessage() {
  const t = useT()
  const shop = useShop()
  const [open, setOpen] = useState(false)
  const message = thankYouText(shop.name, linkCodeSent(shop))
  return (
    <>
      <Button variant="ghost" className="self-start px-0 text-link underline" onClick={() => setOpen(true)}>
        {t('remind.seeMessages')}
      </Button>
      <Sheet stepBack={STEP_BACK} open={open} title={t('remind.msgTitle')} onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-3">
          <p className="text-muted">{t('remind.msgAutoOne')}</p>
          <p className="text-sm font-semibold">{t('remind.msgThanks')}</p>
          {/* Like a WhatsApp message, in its own language (English): read out as English too */}
          <div lang="en" className="flex flex-col gap-2 rounded-2xl rounded-tl-sm bg-raised px-4 py-3 text-sm break-words">
            {message.body.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <p className="text-xs text-muted">{message.footer}</p>
          </div>
          <p className="text-sm text-muted">{t('remind.msgEnglishOne')}</p>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            {t('common.close')}
          </Button>
        </div>
      </Sheet>
    </>
  )
}
