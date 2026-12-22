import { Fragment } from 'react'
import { useLocation, useParams } from 'react-router'
import { useCustomerVisits } from '../../api/salon'
import { isApiError, messageOf } from '../../api/errors'
import { useShop } from '../../api/shop'
import type { Customer, CustomerVisit } from '../../api/types'
import { Card, EmptyState, ErrorState, Loading, Page, Pill } from '../../components/ui'
import { OFFSCREEN_CHEAP, ShowMoreFooter, useShowMore } from '../../components/ShowMore'
import { useT } from '../../i18n'
import { dateOfIst, dateTimeIst, fullDate } from '../../lib/ist'
import { formatPhone } from '../../lib/phone'
import { serviceName } from '../../lib/serviceName'
import { cameFrom } from '../shop/Register'
import { featureRoles, usePlanFeatures } from '../subscription/features'
import { useCustomerWhatsApp } from '../../api/whatsapp'
import { useCustomerWhatsAppParts } from './CustomerWhatsApp'
import { CustomerLoyaltyRow } from '../loyalty/counter'

/**
 * One customer (owner and helpers): how often and when they came, their usual services, and every visit, newest first,
 * with the services and the barber. There is nothing to do here on the Start plan, so no main button. A walk-in's
 * number typed at the counter can be called; an online customer's number isn't shown.
 */
export function CustomerDetail() {
  const t = useT()
  const { id = '' } = useParams()
  const location = useLocation()
  // The name the list showed: the title at once, while the visits load
  const listed = (location.state as { name?: unknown } | null)?.name
  const visits = useCustomerVisits(id)
  const pages = visits.data?.pages ?? []
  const customer = pages[0]?.customer ?? null
  const items = pages.flatMap((p) => p.items)
  const pager = useShowMore(`customer ${id}`, items.length, visits.isFetchingNextPage)
  const name = customer ? (customer.name ?? t('ratings.customer')) : typeof listed === 'string' ? listed : t('customers.title')
  // Every visit of theirs is gone (an account deleted, a walk-in renamed), or it was never this salon's
  const gone = isApiError(visits.error, 'CUSTOMER_NOT_FOUND')
  return (
    <Page back={cameFrom(location, '/salon/customers')} title={name}>
      {visits.isPending ? (
        <Loading />
      ) : gone && !customer ? (
        <EmptyState title={t('customers.noVisits')} />
      ) : visits.isError && !visits.data ? (
        <ErrorState message={messageOf(visits.error)} onRetry={() => visits.refetch()} />
      ) : (
        <>
          {customer && <Summary id={id} customer={customer} />}
          <h2 className="font-display text-lg font-semibold">{t('customers.visitsTitle')}</h2>
          <div ref={pager.listRef} aria-busy={visits.isFetchingNextPage}>
            <ul className="flex flex-col gap-2">
              {items.map((v, i) => (
                <Visit key={v.id} visit={v} index={i} />
              ))}
            </ul>
          </div>
          <ShowMoreFooter
            label={t('ratings.showMore')}
            loadingLabel={t('day.loadingMore')}
            more={visits.hasNextPage}
            busy={visits.isFetchingNextPage}
            failed={visits.isFetchNextPageError}
            offline={pager.offline}
            refreshFailed={visits.isRefetchError}
            error={visits.error}
            onShowMore={() => pager.showMore(visits.fetchNextPage)}
            onRetryRefresh={() => void visits.refetch()}
          />
          {/* Why there's no number: a walk-in nobody wrote one for, or a customer who books on Clozest (not shown) */}
          {customer && !customer.phone && (
            <p className="text-sm text-muted">
              {t(customer.kind === 'WALK_IN' ? 'customers.noPhoneWalkIn' : 'customers.noPhoneOnline')}
            </p>
          )}
        </>
      )}
    </Page>
  )
}

function Summary({ id, customer: c }: { id: string; customer: Customer }) {
  const t = useT()
  // The number's WhatsApp row (yes, an older yes, STOP) is on every plan: the thank-you goes on every plan, so the salon
  // can see who said yes or STOP (21 Dec, Neha N8). An online customer's own birthday (Grow and Pro) only with the plan
  // known and Grow or more.
  const shop = useShop()
  const plan = usePlanFeatures()
  const wa = featureRoles('WHATSAPP').includes(shop.myRole)
  const rows = useCustomerWhatsApp(id, wa)
  const parts = useCustomerWhatsAppParts(id, c.name ?? t('ratings.customer'), rows, plan.sees('WHATSAPP'))
  const shown = wa ? parts : { rows: [], actions: [], sheetNode: null }
  return (
    <Card className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="text-2xl font-bold">{t('customers.visits', { count: c.visits })}</p>
        {c.regular && <Pill tone="brand">{t('customers.pillRegular')}</Pill>}
        {c.newCustomer && <Pill tone="good">{t('customers.pillNew')}</Pill>}
        {c.kind === 'WALK_IN' && <Pill tone="muted">{t('day.kindWalkIn')}</Pill>}
      </div>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted">{t('customers.lastLabel')}</dt>
        <dd className="font-medium">{fullDate(dateOfIst(c.lastVisitAt))}</dd>
        <dt className="text-muted">{t('customers.firstLabel')}</dt>
        <dd>{fullDate(dateOfIst(c.firstVisitAt))}</dd>
        {shown.rows.map((r) => (
          <Fragment key={r.label}>
            <dt className="text-muted">{r.label}</dt>
            <dd className="min-w-0 break-words">{r.value}</dd>
          </Fragment>
        ))}
        <CustomerLoyaltyRow customer={c} />
      </dl>
      {c.usual.length > 0 && (
        <p className="text-sm">
          {t(c.visits === 1 ? 'customers.lastTime' : 'customers.usually', { services: c.usual.map(serviceName).join(', ') })}
        </p>
      )}
      {c.phone && (
        <a
          href={`tel:+91${c.phone}`}
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-raised px-5"
        >
          {t('day.callPhone', { phone: formatPhone(c.phone) })}
        </a>
      )}
      {shown.actions}
      {shown.sheetNode}
    </Card>
  )
}

function Visit({ visit: v, index }: { visit: CustomerVisit; index: number }) {
  const t = useT()
  return (
    <li data-index={index} className={`flex flex-col gap-1 rounded-2xl border border-line bg-surface p-3 ${OFFSCREEN_CHEAP}`}>
      <span className="text-xs text-muted">{dateTimeIst(v.at)}</span>
      <p>{v.services.map(serviceName).join(', ')}</p>
      {v.barber && <p className="text-sm text-muted">{t('customers.withBarber', { name: v.barber })}</p>}
    </li>
  )
}
