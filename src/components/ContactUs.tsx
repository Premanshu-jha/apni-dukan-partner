import { useState } from 'react'
import { Link } from 'react-router'
import { helpHref } from '../features/help/links'
import { useT } from '../i18n'
import { BUSINESS } from '../lib/business'
import { missingSteps, useSession } from '../store/session'
import { LineIcon } from './LineIcon'

/**
 * A person to ask, never a dead end: signed in, our chat ("Write to us", with the screen and, when known, the shop code in its
 * box); signed out or sign-up not finished, the Contact page, whose number and email are text for anyone. The app never calls
 * us or opens WhatsApp for it (our websites do).
 */
export function ContactUs({ screen, shopCode, heading }: { screen: string; shopCode?: number | string | null; heading?: string }) {
  const t = useT()
  const chat = useSession((s) => s.status === 'signedIn' && s.user !== null && missingSteps(s.user).length === 0)
  const text = shopCode ? t('help.whatsappTextShop', { screen, code: String(shopCode) }) : t('help.whatsappText', { screen })
  const from = window.location.pathname + window.location.search
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      {heading && <p className="text-sm text-muted">{heading}</p>}
      {chat ? (
        <Link
          to={helpHref({ write: true, from, text })}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-edge bg-raised px-4 font-semibold hover:bg-line"
        >
          <LineIcon name="chat" />
          {t('help.writeToUs')}
        </Link>
      ) : (
        <Link to="/contact" className="inline-flex min-h-12 items-center px-2 font-semibold text-link underline underline-offset-4">
          {t('help.contactUs')}
        </Link>
      )}
    </div>
  )
}

/** A number or an email as text: marked with one tap to copy by hand, and Copy beside it, which says "Copied". */
export function CopyRow({ label, value, sub }: { label: string; value: string; sub?: string }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // No clipboard (an old browser, or not allowed): one tap on the text marks it all
    }
  }
  return (
    <div className="flex items-center gap-3 border-t border-line py-2 first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">{label}</p>
        <p className="text-lg font-semibold break-words select-all">{value}</p>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
      <button
        type="button"
        aria-label={`${t('ui.copyCopy')}: ${label}`}
        onClick={() => void copy()}
        className="inline-flex min-h-12 shrink-0 items-center gap-2 font-semibold text-link underline underline-offset-4"
      >
        <LineIcon name={copied ? 'check' : 'copy'} size={20} />
        <span aria-live="polite">{t(copied ? 'ui.copyCopied' : 'ui.copyCopy')}</span>
      </button>
    </div>
  )
}

/**
 * Our customer care's number and email as text only, for the screens where the app itself is broken or can't be updated:
 * links may not work there. The number and the email are data (lib/business.ts), the same in every language.
 */
export function ContactText() {
  const t = useT()
  return (
    <section aria-label={t('help.customerCare')} className="w-full rounded-2xl border border-line bg-surface p-4 text-center">
      <p className="text-sm text-muted">
        {t('help.stillNotWorking')} {t('help.customerCare')}
      </p>
      <p className="mt-1 text-xl font-semibold select-all">{BUSINESS.phone}</p>
      <p className="text-sm text-muted">{t('help.hours')}</p>
      <p className="mt-2 break-words select-all">{BUSINESS.email}</p>
    </section>
  )
}
