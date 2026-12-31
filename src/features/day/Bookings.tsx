import { useCallback, useEffect, type RefObject } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { messageOf } from '../../api/errors'
import { atCap, uniqueById } from '../../api/pages'
import { HISTORY_MAX_PAGES, UPCOMING_MAX_PAGES, useHistory, useMoreAfterCap, useStaff, useUpcoming, useUpcomingPoll } from '../../api/salon'
import { useShop } from '../../api/shop'
import type { Appointment } from '../../api/types'
import { OFFSCREEN_CHEAP, ShowMoreFooter, useShowMore } from '../../components/ShowMore'
import { ShapesSwap } from '../../components/motion/ShapesSwap'
import { SHAPES } from '../../components/movements'
import { BookingsShapes } from '../../components/Shapes'
import { Banner, Button, Card, Chip, EmptyState, ErrorState, Field, Loading, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { addDays, dateOfIst, dayLabel, isDate, todayIst } from '../../lib/ist'
import { rupees } from '../../lib/money'
import { can } from '../../lib/roles'
import { AppointmentCard, PAST_DAYS, dayLink } from './Today'
import { statusTextOr } from './status'
import { LineIcon } from '../../components/LineIcon'
import { useServiceIcons } from './serviceIconMap'
import { FirstTimeHint } from '../guide/FirstTimeHint'

/** Groups appointments by India date, keeping their order. */
export function byDate(list: Appointment[]): Array<{ date: string; items: Appointment[] }> {
  const groups: Array<{ date: string; items: Appointment[] }> = []
  for (const a of list) {
    const d = dateOfIst(a.startsAt)
    const last = groups.at(-1)
    if (last && last.date === d) last.items.push(a)
    else groups.push({ date: d, items: [a] })
  }
  return groups
}

/** The address as it is now: two dates changed quickly both count, though the screen was drawn with neither yet. */
const addressNow = () => new URLSearchParams(window.location.search)

/** Coming bookings across days, and (owner and helpers) the history with totals. */
export function Bookings() {
  const t = useT()
  const shop = useShop()
  // In the address (?tab=history&from=&to=): opening a booking and coming Back lands on the same tab and days
  const [params, setParams] = useSearchParams()
  const tab: 'upcoming' | 'history' = params.get('tab') === 'history' && can(shop.myRole).history ? 'history' : 'upcoming'
  const setTab = (next: 'upcoming' | 'history') => {
    // The other list from its top: its grey shapes are as tall as this one
    if (next !== tab) window.scrollTo(0, 0)
    setParams(() => {
      const q = addressNow()
      if (next === 'history') q.set('tab', 'history')
      else q.delete('tab')
      return q
    }, { replace: true })
  }
  return (
    <Page title={t('day.bookingsTitle')}>
      <FirstTimeHint screen="bookings" text={can(shop.myRole).history ? t('guide.hintBookingsHistory', { history: t('guide.quoted', { text: t('day.history') }) }) : t('guide.hintBookings')} />
      {can(shop.myRole).history && (
        <div className="flex gap-2" role="group" aria-label={t('day.show')}>
          <Chip selected={tab === 'upcoming'} onClick={() => setTab('upcoming')}>
            {t('day.comingUp')}
          </Chip>
          <Chip selected={tab === 'history'} onClick={() => setTab('history')}>
            {t('day.history')}
          </Chip>
        </div>
      )}
      {tab === 'upcoming' ? <Upcoming /> : <History />}
    </Page>
  )
}

/**
 * Opens the appointment on its day's board (one function for every card, so the memoised cards aren't drawn again). `from`: this list as
 * it is, for the way back from there.
 */
function useOpenOnBoard(from?: string) {
  const navigate = useNavigate()
  return useCallback((a: Appointment) => navigate(dayLink(a), from ? { state: { from } } : undefined), [navigate, from])
}

/** The first read of each list has grey shapes, which cross into it. An error is there at once, and a refresh never shows them. */
function Upcoming() {
  const list = useUpcoming()
  const staff = useStaff()
  const [params] = useSearchParams()
  // Only when nothing is on screen yet: a failed "Show more" or refresh keeps the list and says so
  if (list.isError && !list.data) return <ErrorState message={messageOf(list.error)} onRetry={() => list.refetch()} />
  return (
    <ShapesSwap loading={list.isPending || (Boolean(params.get('staff')) && staff.isPending)} shapes={<BookingsShapes />} {...SHAPES} className="flex flex-col gap-4">
      <ComingUp list={list} />
    </ShapesSwap>
  )
}

function ComingUp({ list }: { list: ReturnType<typeof useUpcoming> }) {
  const t = useT()
  // One person's only (?staff=, from "Remove" on their profile): chosen from the salon's staff, else everyone's
  const [params, setParams] = useSearchParams()
  const staff = useStaff()
  const only = staff.data?.find((s) => s.id === params.get('staff')) ?? null
  const openOnBoard = useOpenOnBoard(only ? `/salon/bookings?staff=${only.id}` : undefined)
  // Only what changed, every minute and on return to the app (once the pages are on screen)
  // On while anything is listed, also after a failed reload (that is when the next poll matters most)
  const poll = useUpcomingPoll(list.data !== undefined)
  const all = uniqueById((list.data?.pages ?? []).map((p) => p.items))
  const items = only ? all.filter((a) => a.staffId === only.id) : all
  // One person's can be on any page: all of them are read, so that nothing is missing without a word
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = list
  const readingOn = only !== null && hasNextPage && !isFetchNextPageError
  useEffect(() => {
    if (readingOn && !isFetchingNextPage) void fetchNextPage()
  }, [readingOn, isFetchingNextPage, fetchNextPage])
  const pager = useShowMore('upcoming', items.length, list.isFetchingNextPage)
  // At the cap with a full last page: ask whether anything really comes after (exactly 500 left: nothing)
  const pages = list.data?.pages ?? []
  const last = pages[pages.length - 1]
  const full = pages.length >= UPCOMING_MAX_PAGES && last !== undefined && last.next !== null
  const afterCap = useMoreAfterCap(full ? last.next : null)
  const refreshFailed = list.isRefetchError || poll.isError
  const whose = only && (
    <>
      <Link to={`/setup/staff/${only.id}`} className="inline-flex min-h-12 items-center gap-1 self-start text-sm text-link underline">
        <LineIcon name="before" size={18} /> {only.name}
      </Link>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('day.showBarber')}>
        <Chip selected={false} onClick={() => setParams({}, { replace: true })}>
          {t('day.everyone')}
        </Chip>
        <Chip selected onClick={() => undefined}>
          {only.name}
        </Chip>
      </div>
    </>
  )
  if (items.length === 0 && readingOn) return <>{whose}<Loading /></>
  if (items.length === 0) {
    return (
      <>
        {whose}
        {refreshFailed && (
          <>
            <Banner tone="warn">{t('day.listRefreshFailed')}</Banner>
            <Button variant="secondary" onClick={() => void poll.refetch()}>
              {t('common.retry')}
            </Button>
          </>
        )}
        {isFetchNextPageError && only ? (
          <ErrorState message={messageOf(list.error)} onRetry={() => void fetchNextPage()} />
        ) : only && full && afterCap.data !== false ? (
          // The list ends at its last page: theirs may come after it
          <Banner tone="info">{t('day.upcomingCapped', { count: all.length })}</Banner>
        ) : only ? (
          <EmptyState title={t('day.noneLeftWith', { name: only.name })} body={t('day.noneLeftWithBody')} />
        ) : (
          <EmptyState title={t('day.noUpcomingTitle')} body={t('day.noUpcomingBody')} />
        )}
      </>
    )
  }
  const capped = full && afterCap.data === true
  const n = items.length
  return (
    <>
    {whose}
    <section aria-label={t('day.upcomingSection')} className="flex flex-col gap-3">
      <p ref={pager.countRef} tabIndex={-1} className="text-sm text-muted focus:outline-none">
        {list.hasNextPage || capped ? t('day.nextBookings', { count: n }) : t('day.bookingsComingUp', { count: n })}
      </p>
      <p aria-live="polite" className="sr-only">
        {t('day.bookingsShown', { count: n })}
      </p>
      <Grouped
        list={items}
        listRef={pager.listRef}
        busy={list.isFetchingNextPage}
        onOpen={openOnBoard}
      />
      {capped && (
        <Banner tone="info">{t('day.upcomingCapped', { count: n })}</Banner>
      )}
      <ShowMoreFooter
        label={t('day.showMoreBookings')}
        loadingLabel={t('day.loadingMoreBookings')}
        more={list.hasNextPage}
        busy={list.isFetchingNextPage}
        failed={list.isFetchNextPageError}
        offline={pager.offline}
        refreshFailed={refreshFailed}
        error={list.isRefetchError ? list.error : poll.isError ? poll.error : list.error}
        onShowMore={() => pager.showMore(list.fetchNextPage)}
        onRetryRefresh={() => void poll.refetch()}
      />
    </section>
    </>
  )
}

function History() {
  const t = useT()
  const openOnBoard = useOpenOnBoard()
  const today = todayIst()
  const [params, setParams] = useSearchParams()
  const from = params.get('from') ?? addDays(today, -6)
  const to = params.get('to') ?? today
  const setRange = (key: 'from' | 'to', value: string) =>
    setParams(() => {
      const q = addressNow()
      q.set(key, value)
      return q
    }, { replace: true })
  const setFrom = (v: string) => setRange('from', v)
  const setTo = (v: string) => setRange('to', v)
  const valid = isDate(from) && isDate(to) && from <= to && to <= today && to <= addDays(from, 30)
    && from >= addDays(today, -PAST_DAYS)
  const list = useHistory(from, to, valid)
  const items = uniqueById(list.data?.pages.map((p) => p.appointments) ?? [])
  const pager = useShowMore(`history ${from} ${to}`, items.length, list.isFetchingNextPage)
  // The totals cover the whole range and come on the first page only (null on later pages): the first page's stand
  const totals = list.data?.pages[0]
  const pages = list.data?.pages ?? []
  const capped = atCap(pages.length, HISTORY_MAX_PAGES, pages[pages.length - 1]?.next != null)
  const n = items.length
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field id="history-from" label={t('day.historyFrom')} type="date" min={addDays(today, -PAST_DAYS)} max={to} value={from} onChange={(e) => setFrom(e.target.value)} />
        <Field id="history-to" label={t('day.historyTo')} type="date" min={from} max={today} value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {!valid ? (
        <Banner tone="warn">{t('day.historyRange')}</Banner>
      ) : list.isError && !totals ? (
        <ErrorState message={messageOf(list.error)} onRetry={() => list.refetch()} />
      ) : (
        <ShapesSwap loading={list.isPending} shapes={<BookingsShapes total />} {...SHAPES} className="flex flex-col gap-4">
          {totals && (
          <>
            <Card className="flex flex-col gap-2">
              <p className="text-sm text-muted">{t('day.historyDone')}</p>
              <p className="text-2xl font-bold">{rupees(totals.completedPaise ?? 0)}</p>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {Object.entries(totals.counts ?? {}).map(([status, count]) => (
                  <li key={status}>
                    {statusTextOr(status)}: <span className="font-semibold">{count}</span>
                  </li>
                ))}
              </ul>
            </Card>
            {n === 0 ? (
              <EmptyState title={t('day.historyEmpty')} />
            ) : (
              <section aria-label={t('day.history')} className="flex flex-col gap-3">
                <p ref={pager.countRef} tabIndex={-1} className="text-sm text-muted focus:outline-none">
                  {list.hasNextPage || capped ? t('day.historyLatest', { count: n }) : t('day.historyCount', { count: n })}
                </p>
                <p aria-live="polite" className="sr-only">
                  {t('day.historyShown', { count: n })}
                </p>
                <Grouped
                  list={items}
                  listRef={pager.listRef}
                  busy={list.isFetchingNextPage}
                  onOpen={openOnBoard}
                />
              </section>
            )}
            {capped && (
              <Banner tone="info">
                {from === to ? t('day.historyCappedOneDay', { count: n }) : t('day.historyCapped', { count: n })}
                {from === to && (
                  <>
                    {' '}
                    <Link to={`/salon/day?date=${from}`} className="font-semibold text-link underline">
                      {t('day.openThisDay')}
                    </Link>
                  </>
                )}
              </Banner>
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
            />
          </>
          )}
        </ShapesSwap>
      )}
    </>
  )
}

/**
 * The list by day. Every loaded page is drawn (at most 500 or 1,000 cards), each card only near the screen
 * (OFFSCREEN_CHEAP); `data-index` is the card's place in the whole list, for "Show more" focus.
 */
function Grouped({
  list,
  onOpen,
  listRef,
  busy,
}: {
  list: Appointment[]
  onOpen: (a: Appointment) => void
  listRef: RefObject<HTMLDivElement | null>
  busy: boolean
}) {
  const icons = useServiceIcons()
  // Which barber each booking is with (owners and helpers can read the barbers; a barber's own list needs none)
  const staff = useStaff()
  const names = new Map((staff.data ?? []).map((b) => [b.id, b.name]))
  let index = 0
  return (
    <div ref={listRef} aria-busy={busy} className="flex flex-col gap-4">
      {byDate(list).map((g) => (
        <section key={g.date} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-muted">{dayLabel(g.date)}</h2>
          <ul className="flex flex-col gap-2">
            {g.items.map((a) => (
              <li key={a.id} data-index={index++} className={OFFSCREEN_CHEAP}>
                <AppointmentCard a={a} barber={a.staffId ? names.get(a.staffId) ?? null : null} onOpen={onOpen} icons={icons} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
