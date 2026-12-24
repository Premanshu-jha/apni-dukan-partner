import { useCurrentOffers } from '../../api/offers'
import { messageOf } from '../../api/errors'
import { useSalonHours, useServices } from '../../api/salon'
import { useShop } from '../../api/shop'
import { ServiceCircle, ServicePrice, ServiceText } from '../../components/ServiceRow'
import { Card, EmptyState, ErrorState, Loading, Page, Pill } from '../../components/ui'
import { useT } from '../../i18n'
import { clock12 } from '../../lib/ist'
import { rupees } from '../../lib/money'
import { weekLines } from '../../lib/salonHours'
import { offerPrices, offerTitle, offerWhat, offerWhen } from '../offers/offerText'
import { serviceName } from '../../lib/serviceName'

/**
 * Salon info, for a barber (anyone in the salon can open it): the opening hours, the services with their prices and
 * time, and the offers running or to come, so he can answer a customer. Read only: the owner changes them in the
 * Salon tab.
 */
export function SalonInfo() {
  const t = useT()
  const shop = useShop()
  const services = useServices()
  const hours = useSalonHours()
  const offers = useCurrentOffers()

  if (services.isPending || hours.isPending || offers.isPending) {
    return (
      <Page back="/more" title={t('setup.infoTitle')}>
        <Loading />
      </Page>
    )
  }
  // Only when something never loaded: a failed refresh keeps what is on screen
  const failed = (!services.data && services.error) || (!hours.data && hours.error) || (!offers.data && offers.error)
  if (failed) {
    return (
      <Page back="/more" title={t('setup.infoTitle')}>
        <ErrorState
          message={messageOf(failed)}
          onRetry={() => {
            void services.refetch()
            void hours.refetch()
            void offers.refetch()
          }}
        />
      </Page>
    )
  }

  const active = (services.data ?? []).filter((s) => s.active).sort((a, b) => a.sortOrder - b.sortOrder)
  const names = new Map(active.map((s) => [s.id, serviceName(s.name)]))
  return (
    <Page back="/more" title={t('setup.infoTitle')}>
      <p className="text-sm text-muted">{t('setup.infoIntro', { name: shop.name })}</p>
      <Card className="flex flex-col gap-1">
        <h2 className="font-semibold">{t('setup.offersTitle')}</h2>
        {offers.data?.length ? (
          <ul className="flex flex-col gap-2">
            {offers.data.map(({ offer, state }) => (
              <li key={offer.id} className="flex flex-col">
                <span className="flex items-center gap-2">
                  <span className="font-medium">{offerTitle(offer)}</span>
                  <Pill tone={state === 'RUNNING' ? 'good' : 'brand'}>{state === 'RUNNING' ? t('setup.offerRunning') : t('setup.offerComing')}</Pill>
                </span>
                <span className="text-sm text-muted break-words">
                  {offerPrices(offer) ?? offerWhat(offer, names)} · {offerWhen(offer)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{t('setup.noOffers')}</p>
        )}
      </Card>
      <Card className="flex flex-col gap-1">
        <h2 className="font-semibold">{t('setup.hoursTitle')}</h2>
        {hours.data?.days.length ? (
          weekLines(hours.data.days, clock12).map((line) => (
            <p key={line} className="text-sm">
              {line}
            </p>
          ))
        ) : (
          <p className="text-sm text-muted">{t('setup.hoursNotSet')}</p>
        )}
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="font-semibold">{t('setup.servicesHeading')}</h2>
        {active.length ? (
          <ul className="flex flex-col gap-2">
            {active.map((s) => (
              <li key={s.id} className="flex items-center gap-3">
                <ServiceCircle service={s} />
                <ServiceText name={serviceName(s.name)}>{t('setup.minutesShort', { minutes: s.durationMinutes })}</ServiceText>
                <span className="shrink-0"><ServicePrice>{rupees(s.pricePaise, s.priceIsFrom)}</ServicePrice></span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={t('setup.noServices')} />
        )}
      </Card>
    </Page>
  )
}
