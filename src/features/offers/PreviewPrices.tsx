import type { OfferPreview } from '../../api/offers'
import { useT } from '../../i18n'
import { rupees } from '../../lib/money'
import { serviceName } from '../../lib/serviceName'
import { shortDate } from './offerText'

/**
 * The preview's prices as customers will see them: a price is crossed out only when it is really lower, with the
 * lowest price of the 30 days before under it. Then, when there is no shared "% off", why.
 */
export function PreviewPrices({ preview, percentOff }: { preview: OfferPreview; percentOff: number }) {
  const t = useT()
  // What nobody does, customers don't see: said by name, and left out of what follows
  const services = preview.services.filter((s) => s.bookable !== false)
  const unseen = preview.services.filter((s) => s.bookable === false)
  const none = preview.lowerServices === 0 && services.length > 0
  const each = preview.percentShown === null && preview.lowerServices !== 0
  // "You already had these prices on {date}" is true only when every one of them did, and all on that date
  const day = services[0]?.lowestOn
  const sameDay = day && services.every((s) => s.lowestOn === day && s.offerPrice?.lowestPricePaise === s.offerPricePaise) ? day : null
  const lowestOf = (s: (typeof services)[number]) => rupees(s.offerPrice!.lowestPricePaise!, s.offerPrice!.lowestPriceIsFrom)
  return (
    <>
      <ul className="flex flex-col gap-2" aria-label={t('offers.pricesInOffer')}>
        {services.map((s) => {
          const p = s.offerPrice
          const cut = p?.lower && p.lowestPricePaise != null
          return (
            <li key={s.serviceId} className="flex flex-col text-sm">
              <span className="flex flex-wrap justify-between gap-x-2">
                <span className="min-w-0 break-words">{serviceName(s.name)}</span>
                {cut ? (
                  <span className="ml-auto">
                    <span aria-hidden="true">
                      <s className="text-muted">{rupees(p.lowestPricePaise!, p.lowestPriceIsFrom)}</s>{' '}
                      <strong className="text-accent">{rupees(s.offerPricePaise, s.priceIsFrom)}</strong>
                    </span>
                    <span className="sr-only">
                      {t('offers.wasNow', { was: rupees(p.lowestPricePaise!, p.lowestPriceIsFrom), now: rupees(s.offerPricePaise, s.priceIsFrom) })}
                    </span>
                  </span>
                ) : (
                  <strong className="ml-auto">{rupees(s.offerPricePaise, s.priceIsFrom)}</strong>
                )}
              </span>
              {cut && (
                <span className="text-right text-xs text-muted">
                  {t(p.lowestPeriod === 'BEFORE_OFFER' ? 'offers.lowestBefore' : 'offers.lowest30', { price: rupees(p.lowestPricePaise!, p.lowestPriceIsFrom) })}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {none && (
        <p className="rounded-xl bg-raised p-3 text-sm">
          {sameDay ? t('offers.alreadyHad', { date: shortDate(sameDay) }) : t('offers.noLowerPrice')}
        </p>
      )}
      {unseen.map((s) => (
        <p key={s.serviceId} className="rounded-xl bg-raised p-3 text-sm">
          {t('offers.nobodyDoes', { name: serviceName(s.name) })}
        </p>
      ))}
      {each && (
        <div className="flex flex-col gap-1 rounded-xl bg-raised p-3 text-sm">
          {/* Why there is no shared "% off": a service that isn't cheaper, or is by less than the offer's percent */}
          {services.map((s) => {
            const p = s.offerPrice
            if (p?.lowestPricePaise == null) return null
            const enough = (p.lowestPricePaise - s.offerPricePaise) * 100 >= percentOff * p.lowestPricePaise
            if (p.lower && enough) return null
            return (
              <p key={s.serviceId}>
                {t(p.lower ? 'offers.wasPriced' : 'offers.alreadyThisMonth', { name: serviceName(s.name), price: lowestOf(s) })}
              </p>
            )
          })}
          <p>{t('offers.eachPrice', { percent: percentOff })}</p>
        </div>
      )}
    </>
  )
}
