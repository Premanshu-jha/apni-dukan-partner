import { memo, useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useCustomers } from '../../api/salon'
import { messageOf } from '../../api/errors'
import type { Customer, CustomerFilter, CustomersPage } from '../../api/types'
import { Card, Chip, EmptyState, ErrorState, Field, LinkRow, Loading, Page, Pill } from '../../components/ui'
import { OFFSCREEN_CHEAP, ShowMoreFooter, useShowMore } from '../../components/ShowMore'
import { useT } from '../../i18n'
import { shortDateIst } from '../../lib/ist'
import { formatPhone } from '../../lib/phone'
import { serviceName } from '../../lib/serviceName'
import { cameFrom } from '../shop/Register'

/** The chips, in the order drawn, with their words and the count each shows. */
const FILTERS: { filter: CustomerFilter; label: string; count: keyof CustomersPage['counts'] }[] = [
  { filter: 'ALL', label: 'customers.filterAll', count: 'all' },
  { filter: 'REGULAR', label: 'customers.filterRegular', count: 'regular' },
  { filter: 'NEW', label: 'customers.filterNew', count: 'newCustomer' },
  { filter: 'AWAY', label: 'customers.filterAway', count: 'away' },
]
/**
 * Due (opened from the Dashboard's Due card, "N more"): no chip of its own; while it is shown, a plain label with the
 * card's title says what the list is (not a button). Tapping a chip leaves it.
 */
const DUE = { filter: 'DUE' as const, label: 'dash.dueTitle', count: 'due' as const }
/** Which count is the chip's. */
const COUNT = Object.fromEntries([...FILTERS, DUE].map((f) => [f.filter, f.count])) as Record<CustomerFilter, keyof CustomersPage['counts']>
/** What an empty chip says (no search typed). */
const NONE: Record<Exclude<CustomerFilter, 'DUE'>, string> = {
  ALL: 'customers.emptyTitle',
  REGULAR: 'customers.noneRegular',
  NEW: 'customers.noneNew',
  AWAY: 'customers.noneAway',
}
/** The longest search the backend takes (as the longest name). */
const MAX_SEARCH = 60

/** The search as typed, once typing has paused (one request per pause, not per letter). */
function useSettled(value: string, ms = 350): string {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}

function isFilter(value: string | null): value is CustomerFilter {
  return value === 'ALL' || value === 'REGULAR' || value === 'NEW' || value === 'AWAY' || value === 'DUE'
}

/**
 * Customers (owner and helpers): who came to the salon, latest visit first, with search by name and the chips All /
 * Regulars / New / Haven't come lately. The search and the chip are kept in the address, so coming back from a
 * customer (or a reload) shows the same list with what was typed. No phone number of an online customer is shown
 * (the backend sends none unless that is switched on); a walk-in's number typed at the counter is.
 */
export function Customers() {
  const t = useT()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  // What is typed lives here, so no letter is lost however fast they type; it goes into the address (for Back and a
  // reload) once typing pauses, together with the search itself
  const [typed, setTyped] = useState(() => params.get('q') ?? '')
  const chosen = params.get('filter')
  const filter: CustomerFilter = isFilter(chosen) ? chosen : 'ALL'
  const settled = useSettled(typed)
  const inAddress = params.get('q') ?? ''
  const list = useCustomers(settled, filter)
  const pages = list.data?.pages ?? []
  const items = pages.flatMap((p) => p.items)
  const first = pages[0]
  const pager = useShowMore(`customers ${settled} ${filter}`, items.length, list.isFetchingNextPage)
  // Where a customer's Back comes back to: this list as it is (search and chip)
  const here = location.pathname + location.search
  const set = (key: 'q' | 'filter', value: string) =>
    setParams(
      (p) => {
        const q = new URLSearchParams(p)
        if (value && !(key === 'filter' && value === 'ALL')) q.set(key, value)
        else q.delete(key)
        return q
      },
      { replace: true },
    )
  useEffect(() => {
    if (settled !== inAddress) set('q', settled)
  })
  // What an empty answer says: nobody by that name, or nobody on this chip
  const emptyText = settled.trim()
    ? t('customers.noMatch', { query: settled.trim() })
    : filter === 'DUE' ? t('dash.dueNone') : t(NONE[filter])
  // A brand-new salon (nothing typed, every customer): no search or chips, one way to bring customers in
  const empty = first !== undefined && settled.trim() === '' && filter === 'ALL' && first.counts.all === 0
  const top = (
    <>
      <Field
        id="customer-search"
        type="search"
        label={t('customers.search')}
        value={typed}
        maxLength={MAX_SEARCH}
        autoComplete="off"
        onChange={(e) => setTyped(e.target.value)}
      />
      <div role="group" aria-label={t('customers.show')} className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Chip key={f.filter} selected={filter === f.filter} onClick={() => set('filter', f.filter)}>
            {t(f.label)}
          </Chip>
        ))}
        {/* Not a button (it has no chip to tap): a label saying what this list is; another chip leaves it */}
        {filter === 'DUE' && (
          <span data-due-label className="inline-flex min-h-12 shrink-0 items-center rounded-xl border border-brand bg-brand-deep px-4 text-sm font-semibold text-brand-deep-ink">
            {t(DUE.label)}
          </span>
        )}
      </div>
    </>
  )
  return (
    // Back where it was opened from (the Salon tab), else the Salon tab
    <Page back={cameFrom(location, '/setup')} title={t('customers.title')}>
      {list.isPending ? (
        <>
          {top}
          <Loading />
        </>
      ) : list.isError && !list.data ? (
        <>
          {top}
          <ErrorState message={messageOf(list.error)} onRetry={() => list.refetch()} />
        </>
      ) : empty ? (
        <>
          <EmptyState
            title={t('customers.emptyTitle')}
            body={t('customers.emptyBody')}
            action={
              <Link
                to="/salon/share"
                state={{ from: here }}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-action px-5 font-semibold text-action-ink active:bg-action-deep"
              >
                {t('share.title')}
              </Link>
            }
          />
          {first.unnamedWalkInVisits > 0 && <Unnamed visits={first.unnamedWalkInVisits} />}
        </>
      ) : (
        <>
          {top}
          {/* Said to screen readers whatever the result, nothing found included (it stays in the page, so each new
              answer is read out) */}
          <p aria-live="polite" className="sr-only">
            {items.length > 0 ? t('customers.shown', { count: items.length }) : emptyText}
          </p>
          {items.length === 0 ? (
            <EmptyState title={emptyText} />
          ) : (
            <section aria-label={t('customers.title')} className="flex flex-col gap-3">
              <p ref={pager.countRef} tabIndex={-1} className="text-sm text-muted focus:outline-none">
                {t('customers.count', { count: first ? (first.counts[COUNT[filter]] ?? items.length) : items.length })}
              </p>
              <div ref={pager.listRef} aria-busy={list.isFetchingNextPage}>
                <ul className="flex flex-col gap-2">
                  {items.map((c, i) => (
                    <Row key={c.id} customer={c} index={i} from={here} />
                  ))}
                </ul>
              </div>
            </section>
          )}
          <ShowMoreFooter
            label={t('day.showMore')}
            loadingLabel={t('day.loadingMore')}
            more={list.hasNextPage}
            busy={list.isFetchingNextPage}
            failed={list.isFetchNextPageError}
            offline={pager.offline}
            refreshFailed={list.isRefetchError}
            error={list.error}
            onShowMore={() => pager.showMore(list.fetchNextPage)}
            onRetryRefresh={() => void list.refetch()}
          />
          {/* Walk-ins nobody wrote a name or number for: only counted (they can't be told apart) */}
          {!list.hasNextPage && filter === 'ALL' && settled.trim() === '' && first && first.unnamedWalkInVisits > 0 && (
            <Unnamed visits={first.unnamedWalkInVisits} />
          )}
        </>
      )}
    </Page>
  )
}

function Unnamed({ visits }: { visits: number }) {
  const t = useT()
  return (
    <Card className="flex flex-col gap-1">
      <p className="text-sm">{t('customers.unnamedWalkIns', { count: visits })}</p>
      <p className="text-sm text-muted">{t('customers.unnamedHint')}</p>
    </Card>
  )
}

/** One customer: name and pills, last visit and how many, their usual services, a walk-in's number. */
const Row = memo(function Row({ customer: c, index, from }: { customer: Customer; index: number; from: string }) {
  const t = useT()
  const services = c.usual.map(serviceName).join(', ')
  return (
    <li data-index={index} className={OFFSCREEN_CHEAP}>
      <LinkRow to={`/salon/customers/${c.id}`} state={{ from, name: c.name }}>
        <span className="flex flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 font-semibold break-words">{c.name ?? t('ratings.customer')}</span>
            {c.regular && <Pill tone="brand">{t('customers.pillRegular')}</Pill>}
            {c.newCustomer && <Pill tone="good">{t('customers.pillNew')}</Pill>}
            {c.kind === 'WALK_IN' && <Pill tone="muted">{t('day.kindWalkIn')}</Pill>}
          </span>
          <span className="text-sm text-muted">
            {t('customers.lastVisit', { day: shortDateIst(c.lastVisitAt) })} · {t('customers.visits', { count: c.visits })}
          </span>
          {services && (
            <span className="text-sm text-muted">
              {/* One visit isn't a habit: "Last time" then */}
              {t(c.visits === 1 ? 'customers.lastTime' : 'customers.usually', { services })}
            </span>
          )}
          {c.phone && <span className="text-sm text-muted">{formatPhone(c.phone)}</span>}
        </span>
      </LinkRow>
    </li>
  )
})
