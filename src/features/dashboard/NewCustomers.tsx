import { Link, useSearchParams } from 'react-router'
import { useNewCustomers } from '../../api/salon'
import { messageOf } from '../../api/errors'
import { uniqueById } from '../../api/pages'
import { Button, ErrorState, Loading, Page, Chevron } from '../../components/ui'
import { useT } from '../../i18n'
import { dateOfIst, todayIst } from '../../lib/ist'
import { serviceName } from '../../lib/serviceName'
import { dayShort, shiftMonth } from './dashText'
import { LineIcon } from '../../components/LineIcon'

/** Who booked the salon in the app for the first time and came, this month or the one before (owner). */
export function NewCustomers() {
  const t = useT()
  const [params, setParams] = useSearchParams()
  const last = params.get('month') === 'last'
  const list = useNewCustomers(last ? shiftMonth(todayIst().slice(0, 7), -1) : null)
  const rows = uniqueById(list.data?.pages.map((p) => p.customers) ?? [])
  const here = `/salon/new-customers${last ? '?month=last' : ''}`
  const arrow = 'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-xl disabled:opacity-40'
  return (
    <Page back="/salon/dashboard" title={t('dash.newListTitle')}>
      <div className="flex items-center justify-between gap-3">
        <button type="button" className={arrow} disabled={last} aria-label={t('dash.monthLast')} onClick={() => setParams({ month: 'last' }, { replace: true })}><LineIcon name="before" size={20} /></button>
        <p className="min-w-0 text-center font-semibold break-words" aria-live="polite">{t(last ? 'dash.monthLast' : 'dash.monthThis')}</p>
        <button type="button" className={arrow} disabled={!last} aria-label={t('dash.monthThis')} onClick={() => setParams({}, { replace: true })}><LineIcon name="chevron" size={20} /></button>
      </div>
      <p className="text-sm text-muted">{t('dash.newListNote')}</p>
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState message={messageOf(list.error)} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <p className="font-medium">{t(last ? 'dash.newNoneLast' : 'dash.newNone')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((c) => (
            <li key={c.id}>
              <Link to={`/salon/customers/${c.id}`} state={{ from: here, name: c.name }}
                className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 hover:bg-raised">
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold break-words">{c.name ?? t('day.customer')}</span>
                  <span className="text-sm text-muted break-words">
                    {[c.services.map(serviceName).join(', '), dayShort(dateOfIst(c.at))].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <Chevron />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {list.hasNextPage && (
        <Button variant="secondary" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>{t('day.showMore')}</Button>
      )}
      {list.isFetchNextPageError && <p role="alert" className="text-sm text-bad">{messageOf(list.error)}</p>}
    </Page>
  )
}
