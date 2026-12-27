import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useShop } from '../../api/shop'
import { LineIcon } from '../../components/LineIcon'
import { Button, Card, Chevron, Page, RowIcon } from '../../components/ui'
import { useT } from '../../i18n'
import { GoogleSteps, useGoogleCard } from '../day/DayGlance'
import { cameFrom } from '../shop/Register'
import { linkState, salonLink } from './link'

/**
 * "Put your link on Google" (the owner, from Share your salon): the link to copy on top, then Google's four steps, their
 * button names in English as Google's app shows them. No Google profile yet: how to add the salon there first (Today's
 * steps). Nothing here needs the internet but Google itself.
 */
export function GooglePage() {
  const t = useT()
  const shop = useShop()
  const location = useLocation()
  const link = salonLink(shop)
  const [copied, setCopied] = useState<boolean | null>(null)
  const [adding, setAdding] = useState(false)
  const google = useGoogleCard(adding)
  const steps = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (adding) steps.current?.focus()
  }, [adding])
  const list: [string, string | null][] = [
    [t('google.step1'), t('google.step1How')],
    // The Website field only: Google keeps its booking links for pages where the booking itself is finished
    [t('google.step2'), t('google.ownSite')],
    [t('google.step3'), t('google.later')],
  ]
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(null), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <Page back={cameFrom(location, '/salon/share')} title={t('google.title')}>
      <h2 className="font-display text-[1.375rem] leading-snug font-bold">{t('google.lead')}</h2>
      {linkState(shop.status) !== 'live' ? (
        <p className="leading-snug text-muted">{t('sign.qrWhenApproved')}</p>
      ) : (
        <section aria-label={t('google.first')} className="ticket flex flex-col gap-3 rounded-3xl p-4">
          <p className="font-semibold">{t('google.first')}</p>
          <p className="font-display text-lg font-bold break-all select-all">{link.replace(/^https:\/\//, '')}</p>
          <Button onClick={() => void copy()}>
            <LineIcon name={copied ? 'check' : 'copy'} />
            <span aria-live="polite">{t(copied ? 'share.copied' : 'share.copy')}</span>
          </Button>
          {/* One tap on the link above marks it all */}
          {copied === false && <p role="alert">{t('share.copyFailed')}</p>}
        </section>
      )}
      <p className="flex items-center gap-3 leading-snug font-semibold">
        <span className="shrink-0 text-link">
          <LineIcon name="help" />
        </span>
        <span className="min-w-0 break-words">{t('google.verified')}</span>
      </p>
      <ol className="flex flex-col gap-4">
        {list.map(([what, how], i) => (
          <li key={i} className="flex gap-3.5">
            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-raised font-display text-lg font-bold text-link">
              {i + 1}
            </span>
            <span className="min-w-0 pt-1.5">
              <span className="block text-[1.0625rem] leading-snug font-semibold break-words">{what}</span>
              {how && <span className="mt-0.5 block text-[0.9375rem] leading-snug text-muted">{how}</span>}
            </span>
          </li>
        ))}
      </ol>
      {adding ? (
        <div ref={steps} tabIndex={-1} className="rounded-2xl">
          <Card className="flex flex-col gap-3">
            <h2 className="font-semibold">{t('google.noneDo')}</h2>
            <GoogleSteps name={shop.name} address={`${shop.addressLine}, ${shop.area}`} city={shop.city} pincode={shop.pincode} addUrl={google.data?.addUrl ?? null} />
          </Card>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="flex min-h-16 items-center gap-3.5 rounded-2xl border border-edge bg-surface p-3 text-left hover:bg-raised">
          <RowIcon name="pin" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold break-words">{t('google.none')}</span>
            <span className="block text-sm text-muted">{t('google.noneDo')}</span>
          </span>
          <Chevron size={22} />
        </button>
      )}
    </Page>
  )
}
