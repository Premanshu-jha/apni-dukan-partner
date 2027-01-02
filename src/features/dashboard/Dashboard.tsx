import { LeaveRequestsCard } from '../roster/LeaveRequestsCard'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useDashboard, useIncomeYear } from '../../api/salon'
import { useShop } from '../../api/shop'
import { isApiError, messageOf } from '../../api/errors'
import type { BusyWindow, DashboardDay, DashboardView, IncomeYearView, SalonPlan } from '../../api/types'
import { LineIcon } from '../../components/LineIcon'
import { RollingAmount } from '../../components/motion/RollingAmount'
import { ShapesSwap } from '../../components/motion/ShapesSwap'
import { ROLL_MS, SHAPES } from '../../components/movements'
import { DashboardShapes } from '../../components/Shapes'
import { Banner, Button, Card, EmptyState, ErrorBanner, ErrorState, Loading, Page, Chevron } from '../../components/ui'
import { useT } from '../../i18n'
import { addDays, dateOfIst, isDate, timeIst, todayIst } from '../../lib/ist'
import { rupees } from '../../lib/money'
import { serviceName } from '../../lib/serviceName'
import { storage } from '../../lib/storage'
import {
  amount, backShare, dayMonthLong, longDate, shortClock, dayMonth, dayShort, hourClock, hourShort, monthLong, monthMark, monthName, monthShort, niceTop, partOfDay, shiftMonth,
  shortRupees, weekdayFull, weekdayShort, weekName, windowText, yearFacts,
} from './dashText'

/**
 * Chart colours, checked on the app's surface (#0f2752) in the design (dataviz): one blue series, a muted blue for the
 * months not compared, the ring's groups told apart for colour-blind readers too (worst ΔE 11.1), and a sequential
 * blue for the heat strip. Colour is never the only signal: bars carry their numbers, booked is an outline, the
 * emptiest hours a white outline, closed hours hatched, and every value is in the table under the graph.
 */
const C = {
  bar: '#3d9bff',
  barMuted: '#2b4f8a',
  axis: '#24467e',
  ink: '#eef3ff',
  muted: '#a9b9da',
  surface: '#0f2752',
  regular: '#3d9bff',
  fresh: '#00a888',
  away: '#d28e05',
  other: '#4d6491',
}
// Step 0 a little lighter than the card (#0f2752) so an hour with few visits still reads as a cell
const HEAT = ['#1b3d6e', '#1f4f90', '#2667b8', '#3d8ae6', '#7ab8ff', '#c4e0ff']

/**
 * How much the phone's text is scaled (the root font size over 16 px: 1.3 at 130%). The graphs' own words and numbers
 * are drawn this much bigger, with room made for them, so they follow the phone's text size like the rest of the app.
 */
function rootScale(): number {
  if (typeof document === 'undefined') return 1
  const px = parseFloat(getComputedStyle(document.documentElement).fontSize)
  return Number.isFinite(px) && px > 0 ? px / 16 : 1
}

const isMonth = (s: string | null): s is string => s !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(s)

/**
 * The salon owner's Dashboard (a tab only while the backend has it on): this week's visits and earlier weeks, busy
 * hours, and on the higher plans the customers, income, services and barbers. Which graphs come is the backend's
 * (the salon's plan); the ones a higher plan adds show as blurred previews where they would stand, then one See plans. The week (Visits) and the
 * month (Best services and Each barber) are kept in the address, so Back from a day on Today returns to them.
 */
export function Dashboard() {
  const t = useT()
  const shop = useShop()
  const [params, setParams] = useSearchParams()
  const week = isDate(params.get('week')) ? params.get('week') : null
  const month = isMonth(params.get('month')) ? params.get('month') : null
  const dash = useDashboard(week, month)
  // The last graphs read: kept on screen when another week or month can't be read (offline), as a failed refresh
  // keeps its own
  const [kept, setKept] = useState<DashboardView | null>(null)
  useEffect(() => {
    if (dash.data && !dash.isPlaceholderData) setKept(dash.data)
  }, [dash.data, dash.isPlaceholderData])
  const data = dash.data ?? (dash.isError ? kept : null) ?? undefined
  // A week or month the backend no longer takes (a link kept from weeks ago): this week and month instead
  const refused = isApiError(dash.error, 'VALIDATION_FAILED') && (week !== null || month !== null)
  useEffect(() => {
    if (refused) setParams({}, { replace: true })
  }, [refused, setParams])

  const head = (
    <div className="min-w-0">
      <p className="truncate text-sm text-muted">{shop.name}</p>
      <h1 className="font-display text-xl font-bold">{t('dash.title')}</h1>
      {data ? <p className="text-sm text-muted">{t('dash.updated', { time: timeIst(data.readAt) })}</p> : dash.isPending && <p aria-hidden className="text-sm">{'\u00a0'}</p>}
    </div>
  )
  // Grow: leave requests waiting for an answer, one tap to Barbers' week (on every state of the page)
  const next = (
    <>
      <LeaveRequestsCard />
      {/* Until he has answered about the business registration */}
      {data?.registrationWaiting && (
        <section aria-labelledby="g-reg" className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
          <h2 id="g-reg" className="font-display text-lg font-semibold break-words">{t('setup.regQuestion')}</h2>
          <p className="text-sm text-muted">{t('setup.regWhy')}</p>
          <Link to="/setup/registration" state={{ from: '/salon/dashboard' }} className="inline-flex min-h-12 items-center self-start font-semibold text-link">
            {t('setup.regAnswer')}
          </Link>
        </section>
      )}
    </>
  )
  // New on Clozest holds the saved line too; a backend from before it keeps the line on its own
  const saved = data?.newOnClozest
    ? <NewCard data={data} />
    : data?.saved && <SavedLine saved={data.saved} />
  // The first read only: another week or month keeps the graphs, and so does a refresh
  const shapes = { shapes: <DashboardShapes />, ...SHAPES, className: 'flex flex-col gap-4' }
  if (dash.isPending) {
    return (
      <Page>
        {head}
        {next}
        <ShapesSwap key="read" loading {...shapes} />
      </Page>
    )
  }
  if (!data) {
    return (
      <Page>
        {head}
        {next}
        <ErrorState message={messageOf(dash.error)} onRetry={() => void dash.refetch()} />
      </Page>
    )
  }
  if (!data.hasAny) {
    return (
      <Page>
        {head}
        {next}
        <ShapesSwap key="read" loading={false} {...shapes}>
          {saved}
          <EmptyState
            title={t('dash.emptyTitle')}
            body={t('dash.emptyBody')}
            action={<ShareButton />}
          />
        </ShapesSwap>
      </Page>
    )
  }
  const set = (key: 'week' | 'month', value: string | null) => {
    const next = new URLSearchParams(params)
    if (value === null) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }
  // A read that failed with the graphs kept: offline says so with their time (the header says the same time)
  const failed = dash.isError && !dash.isFetching
  // The arrows go on from the week and month asked for (a second tap while one loads goes one further), or from the
  // ones on screen when that read failed
  const askedWeek = failed ? data.visits.week : week
  const askedMonth = failed ? (data.month?.month ?? null) : month
  const plan = data.plan
  return (
    <Page>
      {head}
      {next}
      <ShapesSwap key="read" loading={false} {...shapes}>
      {failed && (isApiError(dash.error, 'NETWORK')
        ? <Banner tone="warn">{t('dash.offlineKept', { time: timeIst(data.readAt) })}</Banner>
        : <ErrorBanner message={messageOf(dash.error)} />)}
      {saved}
      <VisitsCard data={data} asked={askedWeek} onWeek={(w) => set('week', w === data.visits.thisWeek ? null : w)} />
      <BusyCard busy={data.busy} />
      {data.customers && <RingCard ring={data.customers} default14={data.default14} />}
      {data.due && <DueCard due={data.due} />}
      {data.back && <BackCard back={data.back} />}
      {data.income && (
        <IncomeSection
          pro={plan === 'PRO'}
          income={data.income}
          onMonth={data.month
            ? (m) => {
              set('month', m === data.month?.thisMonth ? null : m)
              // The month bar below shows it: bring it into view (no animation when motion is reduced)
              const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
              document.getElementById('month-bar')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
            }
            : null}
        />
      )}
      {data.month && (
        <MonthPart month={data.month} asked={askedMonth} onMonth={(m) => set('month', m === data.month?.thisMonth ? null : m)} />
      )}
      <MoreGraphs plan={plan} />
      </ShapesSwap>
    </Page>
  )
}

/**
 * New on Clozest this month (every plan): who booked here in the app for the first time and came, how many of the
 * salon's customers use Clozest, and the saved line.
 */
function NewCard({ data }: { data: DashboardView }) {
  const t = useT()
  const fresh = data.newOnClozest!
  const users = data.customersOnClozest
  const count = users && !users.onClozest.fewerThan5 ? users.onClozest.count : null
  const all = users?.customers ?? 0
  const here = '/salon/dashboard'
  const link = 'flex min-h-12 items-center gap-3'
  return (
    <section aria-labelledby="g-new" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <h2 id="g-new" className="font-display text-lg font-semibold break-words">{t('dash.newTitle')}</h2>
      {fresh.thisMonth > 0 ? (
        <Link to="/salon/new-customers" className={link}>
          <span className="font-display text-4xl font-bold">
            <Rolls of={dateOfIst(data.readAt).slice(0, 7)} value={String(fresh.thisMonth)} />
          </span>{' '}
          <span className="min-w-0 flex-1 text-base font-semibold break-words">{t('dash.newCame', { count: fresh.thisMonth })}</span>
          <Chevron />
        </Link>
      ) : (
        <>
          <p className="text-base font-semibold break-words">{t('dash.newNone')}</p>
          {/* With nothing at all yet, the empty state below has its own Share your salon */}
          {data.hasAny && <ShareButton />}
        </>
      )}
      {fresh.lastMonth !== null ? (
        <Link to="/salon/new-customers?month=last" className="inline-flex min-h-12 items-center self-start text-sm text-muted">
          {t('dash.newLast', { count: fresh.lastMonth })}
        </Link>
      ) : fresh.since && <p className="text-sm text-muted">{t('dash.newFirstMonth', { date: dayMonthLong(fresh.since) })}</p>}
      {all > 0 && (
        <div className="flex flex-col items-start gap-2 border-t border-line pt-3">
          <p className="text-sm font-semibold break-words">
            {count === null ? t('dash.useFew') : count === 0 ? t('dash.useNone', { customers: all }) : t('dash.useSome', { count, customers: all })}
          </p>
          {(count === null || count < all) && (
            <Link to="/salon/share" state={{ from: here }} className="inline-flex min-h-12 items-center rounded-xl border border-brand px-3 text-sm font-semibold text-link">
              {t('dash.sendOthers')}
            </Link>
          )}
          {count !== null && (
            <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, Math.round((count / all) * 100))}%` }} />
            </div>
          )}
        </div>
      )}
      {data.saved && (
        <Link to="/salon/share" state={{ from: here }} className={`${link} border-t border-line pt-3`}>
          <SavedWords saved={data.saved} />
          <Chevron />
        </Link>
      )}
    </section>
  )
}

function SavedWords({ saved }: { saved: NonNullable<DashboardView['saved']> }) {
  const t = useT()
  const counted = !saved.fewerThan5 && saved.count !== null
  return (
    <>
      <span className="shrink-0 text-link">
        <LineIcon name="heart" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold break-words">{counted ? t('dash.savedCount', { count: saved.count! }) : t('dash.savedFew')}</span>
        {counted && <span className="text-sm text-muted break-words">{t('dash.savedStays')}</span>}
      </span>
    </>
  )
}

/** How many people saved the salon (never who). Under 5 there is no number. */
function SavedLine({ saved }: { saved: NonNullable<DashboardView['saved']> }) {
  return (
    <Card className="flex items-center gap-3">
      <SavedWords saved={saved} />
    </Card>
  )
}

function ShareButton() {
  const t = useT()
  const navigate = useNavigate()
  return <Button onClick={() => navigate('/salon/share')}>{t('share.title')}</Button>
}

// ---------- the parts every card has ----------

/** A number of this month or this year whose changed digits roll when it is read again. `of`: its month or year; another one's is simply there. */
function Rolls({ of, value }: { of: string; value: string }) {
  // (every change of the same number rolls: none of them is a price)
  return <RollingAmount key={of} value={value} turn={Number(value.replace(/\D/g, ''))} ms={ROLL_MS} />
}

/** Where the amount goes in a sentence, in whatever order the language has it. */
const PLACE = '\u0001'

/** An income sentence as one text, its first amount (with its ₹, never broken over two lines) rolling. `say`: the sentence with this for `{amount}`. */
export function WithAmount({ say, of, paise }: { say: (amount: string) => string; of: string; paise: number }) {
  const [before, after = ''] = say(PLACE).split(PLACE)
  return (
    <>
      {before.replace(/₹$/, '')}
      <Rolls of={of} value={`${before.endsWith('₹') ? '₹' : ''}${amount(paise)}`} />
      {after}
    </>
  )
}

/** One graph card: its title, the plain sentence, the graph and what it counts, then its table. */
function GraphCard({ id, title, sentence, lead, top, children, table }: {
  id: string
  title: string
  sentence: ReactNode
  /** Above the rest, not read out when it changes (the income card's Months / Year) */
  lead?: ReactNode
  /** The week bar: with the sentence in one polite live region, so a new week is read with its sentence */
  top?: ReactNode
  children?: ReactNode
  table?: ReactNode
}) {
  const said = <p className="text-base font-semibold break-words [text-wrap:pretty]">{sentence}</p>
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <h2 id={id} className="font-display text-lg font-semibold break-words">{title}</h2>
      {lead}
      {top ? <div aria-live="polite" className="flex flex-col gap-3">{top}{said}</div> : said}
      {children}
      {table}
    </section>
  )
}

/** A card that isn't ready yet: its title and what it waits for. */
function WaitCard({ title, text }: { title: string; text: string }) {
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-semibold break-words">{title}</h2>
      <p className="text-sm text-muted">{text}</p>
    </Card>
  )
}

/** "See the numbers": a real table under every graph (sighted readers in sunlight use it too). */
function Numbers({ id, caption, head, rows }: { id: string; caption?: string; head: string[]; rows: { key: string; cells: ReactNode[]; strong?: boolean }[] }) {
  const t = useT()
  return (
    <details className="rounded-xl border border-line bg-raised/40 px-3">
      <summary className="flex min-h-12 cursor-pointer items-center text-sm font-medium text-link">{t('dash.seeNumbers')}</summary>
      <table className="mb-3 w-full text-sm" aria-labelledby={id}>
        {caption && <caption className="py-1 text-left text-muted">{caption}</caption>}
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={`py-1 font-medium text-muted ${i ? 'text-right' : 'text-left'}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-line">
              {r.cells.map((c, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className={`py-1.5 text-left ${r.strong ? 'font-semibold' : 'font-normal'}`}>{c}</th>
                ) : (
                  <td key={i} className="py-1.5 text-right tabular-nums">{c}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

/**
 * ‹ [name] ›, as Today's date bar. An arrow at its end is aria-disabled and its taps do nothing; it stays focusable,
 * so focus never drops to the page when it turns off under the finger. Offline, an arrow says so and stays put (an
 * earlier week needs the network; the graphs on screen stay).
 */
function PeriodBar({ name, prevLabel, nextLabel, prevOff, nextOff, onPrev, onNext }: {
  name: string
  prevLabel: string
  nextLabel: string
  prevOff: boolean
  nextOff: boolean
  onPrev: () => void
  onNext: () => void
}) {
  const t = useT()
  const [offline, setOffline] = useState<string | null>(null)
  const press = (label: string, off: boolean, go: () => void) => () => {
    if (off) return
    if (!navigator.onLine) {
      setOffline(label)
      return
    }
    setOffline(null)
    go()
  }
  const arrow = (label: string, icon: 'before' | 'chevron', off: boolean, go: () => void) => (
    <button
      type="button"
      aria-label={label}
      aria-disabled={off || undefined}
      onClick={press(label, off, go)}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-raised px-5 text-base text-ink transition ${off ? 'cursor-not-allowed opacity-60' : 'hover:bg-line'}`}
    >
      <LineIcon name={icon} size={20} />
    </button>
  )
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {arrow(prevLabel, 'before', prevOff, onPrev)}
        <p className="min-w-0 flex-1 text-center font-semibold break-words">{name}</p>
        {arrow(nextLabel, 'chevron', nextOff, onNext)}
      </div>
      {offline && <Banner tone="warn" live={false}>{t('ui.moreOffline', { label: offline })}</Banner>}
    </div>
  )
}

// ---------- Visits ----------

/** A day with nothing to draw or open: before approval, or closed with nothing recorded. */
const blank = (d: DashboardDay) => d.beforeApproval || (d.closed && d.done === 0 && d.booked === 0)

function VisitsCard({ data, asked, onWeek }: { data: DashboardView; asked: string | null; onWeek: (week: string) => void }) {
  const t = useT()
  const navigate = useNavigate()
  const { week, thisWeek, earliestWeek, days } = data.visits
  const isThisWeek = week === thisWeek
  // The arrows follow the week asked for (a second tap while the first week loads goes one further)
  const current = asked ?? thisWeek
  const done = days.reduce((a, d) => a + d.done, 0)
  const booked = days.reduce((a, d) => a + d.booked, 0)
  const sentence = isThisWeek
    ? `${t('dash.visitsDone', { count: done })}, ${t('dash.visitsBooked', { count: booked })}`
    : t('dash.visitsThatWeek', { count: done })
  const today = todayIst()
  const location = useLocation()
  // Today on that day, with "‹ Dashboard" back to this week (Today reads state.from)
  const from = { from: location.pathname + location.search }
  const open = (d: DashboardDay) => navigate(`/salon/day?date=${d.date}`, { state: from })
  const k = rootScale()

  const W = 300
  const base = 118
  const H = base + 32 * k
  const max = Math.max(4, ...days.map((d) => d.done + d.booked))
  const colW = W / 7
  const bw = 24
  const y = (v: number) => (v / max) * (base - 22)
  const svg = (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', overflow: 'visible' }}>
      <line x1="0" x2={W} y1={base + 0.5} y2={base + 0.5} stroke={C.axis} />
      {days.map((d, i) => {
        const cx = colW * i + colW / 2
        const x = cx - bw / 2
        const hd = y(d.done)
        const hb = y(d.booked)
        const isToday = d.date === today
        const label = blank(d) ? '—' : String(d.done + d.booked)
        const labelY = base - hd - hb - (d.done && d.booked ? 2 : 0) - 6
        return (
          <g key={d.date} data-day={d.date}>
            {d.done > 0 && <path d={`M${x} ${base}v${-(hd - 4)}a4 4 0 0 1 4-4h${bw - 8}a4 4 0 0 1 4 4v${hd - 4}z`} fill={C.bar} />}
            {d.booked > 0 && (
              <rect x={x + 0.75} y={base - hd - (d.done ? 2 : 0) - hb + 0.75} width={bw - 1.5} height={Math.max(0, hb - 1.5)} rx="4"
                fill={C.bar} fillOpacity="0.12" stroke={C.bar} strokeWidth="1.5" />
            )}
            <text x={cx} y={labelY} textAnchor="middle" fontSize={13 * k} fontWeight={d.done ? 600 : 400} fill={d.done ? C.ink : C.muted}>{label}</text>
            <text x={cx} y={base + 18 * k} textAnchor="middle" fontSize={12 * k} fontWeight={isToday ? 700 : 400} fill={isToday ? C.ink : C.muted}>
              {weekdayShort(i + 1)}
            </text>
            {isToday && <rect x={cx - 10} y={base + 25 * k} width="20" height="3" rx="1.5" fill={C.ink} />}
            {/* The whole column opens that day on Today (the table's links do the same for screen readers) */}
            {!blank(d) && (
              <rect x={colW * i} y="0" width={colW} height={H} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => open(d)} />
            )}
          </g>
        )
      })}
    </svg>
  )
  const legend = isThisWeek && (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted" aria-hidden="true">
      <span className="inline-flex items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-sm" style={{ background: C.bar }} />
        {t('day.statusCompleted')}
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-sm border-[1.5px]" style={{ borderColor: C.bar, background: `${C.bar}1f` }} />
        {t('day.statusConfirmed')}
      </span>
    </div>
  )
  const rows = days.map((d) => {
    const name = dayShort(d.date)
    const cells: ReactNode[] = [
      blank(d) ? name : <Link to={`/salon/day?date=${d.date}`} state={from} className="inline-flex min-h-12 items-center text-link underline">{name}</Link>,
      d.beforeApproval ? '—' : d.closed && d.done === 0 ? t('dash.closed') : String(d.done),
    ]
    if (isThisWeek) cells.push(d.beforeApproval ? '—' : String(d.booked))
    return { key: d.date, cells }
  })
  const head = [t('dash.colDay'), t('day.statusCompleted'), ...(isThisWeek ? [t('day.statusConfirmed')] : [])]
  return (
    <GraphCard
      id="g-visits"
      title={t('dash.visitsTitle')}
      sentence={sentence}
      top={
        <PeriodBar
          name={weekName(week, thisWeek)}
          prevLabel={t('dash.weekPrev')}
          nextLabel={t('dash.weekNext')}
          prevOff={current <= earliestWeek}
          nextOff={current >= thisWeek}
          onPrev={() => onWeek(addDays(current, -7))}
          onNext={() => onWeek(addDays(current, 7))}
        />
      }
      table={<Numbers id="g-visits" head={head} rows={rows} />}
    >
      {legend}
      <div aria-hidden="true" className="w-full">{svg}</div>
      <p className="text-sm text-muted">{t('dash.visitsNote')}</p>
    </GraphCard>
  )
}

// ---------- Busy hours ----------

function BusyCard({ busy }: { busy: DashboardView['busy'] }) {
  const t = useT()
  const navigate = useNavigate()
  // The cell tapped: one plain line under the strip says its hour and visits (no pop-up)
  const [picked, setPicked] = useState<{ d: number; i: number } | null>(null)
  if (!busy.ready || busy.fromHour === null || busy.toHour === null) {
    return <WaitCard title={t('dash.busyTitle')} text={t('dash.waitBusy', { count: busy.visits })} />
  }
  const from = busy.fromHour
  const hours = Array.from({ length: busy.toHour - from }, (_, i) => from + i)
  const emptiest = busy.even ? null : busy.emptiest
  const busiest = busy.busiest
  const k = rootScale()
  const W = 300
  const labelW = 40 * k
  const cw = (W - labelW) / hours.length
  const ch = 24
  const top = 18 * k
  const max = Math.max(1, ...busy.days.flat().map((v) => v ?? 0))
  const inWindow = (w: BusyWindow | null, weekday: number, hour: number) => w !== null && w.weekday === weekday && hour >= w.from && hour < w.to
  const hatch = (id: string) => (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill={C.surface} />
      <line x1="0" y1="0" x2="0" y2="6" stroke={C.axis} strokeWidth="2" />
    </pattern>
  )
  const svg = (
    <svg viewBox={`0 0 ${W} ${top + 7 * (ch + 2)}`} width="100%" style={{ display: 'block' }}>
      <defs>{hatch('busy-closed')}</defs>
      {hours.map((h, i) => (i % 2 === 0 ? (
        <text key={h} x={labelW + i * cw + cw / 2} y={11 * k} textAnchor="middle" fontSize={11 * k} fill={C.muted}>{hourShort(h)}</text>
      ) : null))}
      {busy.days.map((row, d) => (
        <g key={d}>
          <text x="0" y={top + d * (ch + 2) + ch / 2 + 4 * k} fontSize={12 * k} fill={C.muted}>{weekdayShort(d + 1)}</text>
          {row.map((v, i) => {
            const x = labelW + i * cw + 1
            const yy = top + d * (ch + 2)
            if (v === null) return <rect key={i} x={x} y={yy} width={cw - 2} height={ch} rx="3" fill="url(#busy-closed)" />
            const step = Math.min(HEAT.length - 1, Math.floor((v / max) * HEAT.length))
            return (
              <g key={i} data-cell={`${d + 1}-${hours[i]}`} style={{ cursor: 'pointer' }} onClick={() => setPicked({ d, i })}>
                <rect x={x} y={yy} width={cw - 2} height={ch} rx="3" fill={HEAT[step]} />
                {inWindow(emptiest, d + 1, hours[i]) && (
                  <rect x={x + 1} y={yy + 1} width={cw - 4} height={ch - 2} rx="2.5" fill="none" stroke={C.ink} strokeWidth="2" />
                )}
                {picked?.d === d && picked.i === i && (
                  <rect x={x + 0.5} y={yy + 0.5} width={cw - 3} height={ch - 1} rx="3" fill="none" stroke={C.ink} strokeWidth="1" strokeDasharray="3 2" />
                )}
              </g>
            )
          })}
        </g>
      ))}
    </svg>
  )
  const scale = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted" aria-hidden="true">
      {/* "Fewer ■■■ More" stays on one line (smaller squares at 360 px); the Closed key may go under it */}
      <span className="inline-flex min-w-0 flex-nowrap items-center gap-x-1.5 whitespace-nowrap">
        <span>{t('dash.busyFewer')}</span>
        {HEAT.map((c) => <span key={c} className="inline-block h-3 w-3.5 shrink-0 rounded-sm" style={{ background: c }} />)}
        <span>{t('dash.busyMore')}</span>
      </span>
      <span className="ml-auto inline-flex items-center gap-1">
        <svg width="14" height="12"><defs>{hatch('busy-closed-key')}</defs><rect width="14" height="12" rx="2" fill="url(#busy-closed-key)" /></svg>
        {t('dash.closed')}
      </span>
    </div>
  )
  const sentence = emptiest
    ? t('dash.busyEmptiest', { day: weekdayFull(emptiest.weekday), part: partOfDay(emptiest) })
    : t('dash.busyEven')
  const rows: { key: string; cells: ReactNode[]; strong?: boolean }[] = []
  if (emptiest) rows.push({ key: 'emptiest', cells: [t('dash.busyQuietest', { when: windowText(emptiest) }), emptiest.visits], strong: true })
  if (busiest) rows.push({ key: 'busiest', cells: [t('dash.busyBusiest', { when: windowText(busiest) }), busiest.visits], strong: true })
  busy.days.forEach((row, d) =>
    row.forEach((v, i) =>
      rows.push({ key: `${d}-${i}`, cells: [`${weekdayShort(d + 1)} ${hourClock(hours[i])}`, v === null ? t('dash.closed') : v] }),
    ),
  )
  return (
    <GraphCard
      id="g-busy"
      title={t('dash.busyTitle')}
      sentence={sentence}
      table={<Numbers id="g-busy" caption={t('dash.busyTotalNote')} head={[t('dash.colHour'), t('dash.colVisits')]} rows={rows} />}
    >
      {busy.next && <QuietActions next={busy.next} />}
      <div aria-hidden="true" className="w-full">{svg}</div>
      {/* The tapped cell's line (every cell's number is in the table for screen readers) */}
      <p aria-live="polite" className="min-h-6 text-sm font-medium empty:hidden">
        {picked && busy.days[picked.d][picked.i] !== null
          ? t('dash.busyCell', {
            when: windowText({ weekday: picked.d + 1, from: hours[picked.i], to: hours[picked.i] + 1, visits: 0 }),
            count: busy.days[picked.d][picked.i] ?? 0,
          })
          : ''}
      </p>
      {scale}
      <ul className="flex flex-col gap-1 text-sm">
        {emptiest && (
          <li className="flex items-start gap-2">
            <span aria-hidden="true" className="mt-1 inline-block h-3 w-3 shrink-0 rounded-sm border-2" style={{ borderColor: C.ink }} />
            <span>{t('dash.busyQuietest', { when: windowText(emptiest) })}</span>
          </li>
        )}
        {busiest && (
          <li className="flex items-start gap-2">
            <span aria-hidden="true" className="mt-1 inline-block h-3 w-3 shrink-0 rounded-sm" style={{ background: HEAT[HEAT.length - 1] }} />
            <span>{t('dash.busyBusiest', { when: windowText(busiest) })}</span>
          </li>
        )}
      </ul>
      <p className="text-sm text-muted">{t('dash.busyWhat')}</p>
      {/* A backend from before the next quiet time: New offer as it is (no prefill); none when equally busy */}
      {emptiest && busy.next === undefined && (
        <div className="flex flex-col gap-1">
          <Button className="w-full" onClick={() => navigate('/salon/offers/new')}>{t('dash.runOffer')}</Button>
          <p className="text-center text-sm text-muted">{t('dash.runOfferSub')}</p>
        </div>
      )}
    </GraphCard>
  )
}

/**
 * Under the emptiest time: when it comes next, share that morning's free times (no discount), or make an offer with
 * the day and hours filled in at 10%.
 */
function QuietActions({ next }: { next: NonNullable<DashboardView['busy']['next']> }) {
  const t = useT()
  const navigate = useNavigate()
  const times = { date: longDate(next.date), from: shortClock(next.from), to: shortClock(next.until) }
  const offered = next.offerId !== null
  return (
    <div className="flex flex-col gap-2">
      <p className="text-base font-semibold break-words">
        {offered
          ? t('dash.haveOffer', times)
          : next.closedOn
            ? t('dash.closedNext', { date: longDate(next.closedOn), next: longDate(next.date) })
            : t('dash.nextQuiet', times)}
      </p>
      <Button className="w-full" onClick={() => navigate('/salon/free-times')}>{t('dash.shareFree')}</Button>
      <p className="text-center text-sm text-muted">{offered ? t('dash.shareOfferSub') : t('dash.shareFreeSub')}</p>
      {offered ? (
        <Button variant="secondary" className="w-full" onClick={() => navigate('/salon/offers')}>{t('dash.seeOffer')}</Button>
      ) : (
        <>
          <Button variant="secondary" className="w-full"
            onClick={() => navigate('/salon/offers/new', { state: { from: '/salon/dashboard', prefill: { date: next.date, from: next.from, until: next.until } } })}>
            {t('dash.makeOffer')}
          </Button>
          <p className="text-center text-sm text-muted">{t('dash.makeOfferSub')}</p>
        </>
      )}
    </div>
  )
}

// ---------- Grow ----------

function RingCard({ ring, default14 }: { ring: NonNullable<DashboardView['customers']>; default14: boolean }) {
  const t = useT()
  const navigate = useNavigate()
  const location = useLocation()
  // Customers on a group's chip, and Back comes here again ("Now and then" has no chip: not a link)
  const from = { from: location.pathname + location.search }
  const k = rootScale()
  if (!ring.ready) return <WaitCard title={t('dash.customersTitle')} text={t('dash.waitCustomers', { count: ring.total })} />
  // The order each customer is placed in (one group each)
  const parts = [
    { key: 'fresh', label: t('customers.filterNew'), n: ring.fresh, colour: C.fresh, chip: 'NEW' },
    { key: 'away', label: t('dash.ringAway'), n: ring.away, colour: C.away, chip: 'AWAY' },
    { key: 'regular', label: t('dash.ringRegular'), n: ring.regular, colour: C.regular, chip: 'REGULAR' },
    { key: 'other', label: t('dash.ringOther'), n: ring.other, colour: C.other, chip: null },
  ]
  const R = 52
  const L = 2 * Math.PI * R
  const gap = 3
  let off = 0
  const arcs = parts.map((p) => {
    const len = (p.n / ring.total) * L
    const arc = p.n > 0 && (
      <circle key={p.key} cx="70" cy="70" r={R} fill="none" stroke={p.colour} strokeWidth="18"
        strokeDasharray={`${Math.max(0, len - gap)} ${L}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />
    )
    off += len
    return arc
  })
  const totalWords = t('dash.ringTotal', { count: ring.total }).replace(String(ring.total), '').trim()
  return (
    <GraphCard
      id="g-ring"
      title={t('dash.customersTitle')}
      sentence={t('dash.ringAwayCount', { count: ring.away })}
      table={
        <Numbers id="g-ring" caption={t('dash.ringTableNote')} head={[t('dash.colGroup'), t('customers.title')]}
          rows={parts.map((p) => ({ key: p.key, cells: [p.label, p.n] }))} />
      }
    >
      <div className="flex flex-col gap-4">
        <div aria-hidden="true" className="mx-auto shrink-0">
          <svg viewBox="0 0 140 140" width="140" height="140" style={{ display: 'block' }}>
            {arcs}
            <text x="70" y={72 + 3 * (k - 1)} textAnchor="middle" fontSize={26 * k} fontWeight="700" fill={C.ink}>{ring.total}</text>
            <text x="70" y={90 + 6 * (k - 1)} textAnchor="middle" fontSize={11 * k} fill={C.muted}>{totalWords}</text>
          </svg>
        </div>
        <ul className="flex min-w-0 flex-col gap-2 text-sm">
          {parts.map((p) => {
            const row = (
              <>
                <span aria-hidden="true" className="mt-1 inline-block h-3 w-3 shrink-0 rounded-sm" style={{ background: p.colour }} />
                <span className="min-w-0 flex-1 break-words">{p.label}</span>
                <span className="shrink-0 font-semibold tabular-nums">{p.n}</span>
              </>
            )
            return (
              <li key={p.key}>
                {p.chip ? (
                  <Link to={`/salon/customers?filter=${p.chip}`} state={from}
                    className="flex min-h-12 items-start gap-2 rounded-lg py-2 text-link underline-offset-2 hover:underline">
                    {row}
                  </Link>
                ) : (
                  <div className="flex min-h-12 items-start gap-2 py-2">{row}</div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      {/* Once, here (not on Due): every service still has the default "come back after 14 days" */}
      {default14 && (
        <div className="flex flex-col text-sm">
          <p className="text-muted">{t('dash.default14')}</p>
          <Link to="/setup/services" className="inline-flex min-h-12 items-center self-start text-link underline">
            {t('dash.default14Set', { place: t('setup.servicesTitle') })}
          </Link>
        </div>
      )}
      <Button variant="secondary" className="w-full" onClick={() => navigate('/salon/customers?filter=AWAY', { state: from })}>{t('dash.seeThem')}</Button>
    </GraphCard>
  )
}

/**
 * Due this week: how many, the first few (name, service, day), and how many Clozest reminds by itself. Who among them
 * is reminded is never shown (the backend doesn't send it): it would tell that a customer turned the reminders off.
 */
function DueCard({ due }: { due: NonNullable<DashboardView['due']> }) {
  const t = useT()
  const location = useLocation()
  const here = location.pathname + location.search
  const more = due.count - due.items.length
  return (
    <GraphCard id="g-due" title={t('dash.dueTitle')} sentence={due.count === 0 ? t('dash.dueNone') : t('dash.dueCount', { count: due.count })}>
      {due.items.length > 0 && (
        <ul className="flex flex-col gap-2">
          {due.items.map((d, i) => (
            <li key={`${d.id}-${i}`}>
              {/* Their page (visits, number), and Back comes here again */}
              <Link to={`/salon/customers/${d.id}`} state={{ from: here, name: d.name }}
                className="flex min-h-12 flex-col gap-0.5 rounded-xl border border-line bg-raised/40 px-3 py-2 hover:bg-raised">
                <span className="font-semibold text-link break-words">{d.name ?? t('day.customer')}</span>
                <span className="text-sm text-muted">
                  {[d.service ? serviceName(d.service) : null, t('dash.dueOn', { day: dayShort(d.dueOn) })].filter(Boolean).join(' · ')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {/* The due people on Customers (the same rule as this card), and Back comes here again */}
      {more > 0 && (
        <Link to="/salon/customers?filter=DUE" state={{ from: here }} className="inline-flex min-h-12 min-w-12 items-center self-start text-sm text-link underline">
          {t('dash.dueMore', { count: more })}
        </Link>
      )}
      {/* No number: it would tell who stopped the reminders */}
      <p className="text-sm text-muted">{t('dash.dueReminds')}</p>
    </GraphCard>
  )
}

function BackCard({ back }: { back: NonNullable<DashboardView['back']> }) {
  const t = useT()
  if (!back.ready) return <WaitCard title={t('dash.backTitle')} text={t('dash.waitBack')} />
  // Oldest first, as the months read
  const months = [...back.months].reverse()
  return (
    <GraphCard
      id="g-back"
      title={t('dash.backTitle')}
      sentence={t('dash.backSentence', { share: backShare(months) })}
      table={
        <Numbers id="g-back" head={[t('dash.colMonth'), t('dash.colBack')]}
          rows={months.map((m) => ({ key: m.month, cells: [monthShort(m.month), t('dash.backRow', { back: m.back, total: m.total })] }))} />
      }
    >
      <ul className="flex flex-col gap-3">
        {months.map((m) => (
          <li key={m.month} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span>{monthShort(m.month)}</span>
              <span className="font-semibold tabular-nums">{t('dash.backRow', { back: m.back, total: m.total })}</span>
            </div>
            <div aria-hidden="true" className="h-3 w-full rounded-full" style={{ background: C.barMuted }}>
              <div className="h-3 rounded-full" style={{ width: `${m.total ? ((m.back / m.total) * 100).toFixed(1) : 0}%`, background: C.bar }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">{t('dash.backWhat')}</p>
    </GraphCard>
  )
}

// ---------- Pro ----------

/**
 * onMonth: a tap on a month's bar sets Best services and Each barber to that month (null: no month view on this plan).
 */
/** Months or Year on the income card, remembered on this phone. */
const INCOME_VIEW = 'adp.dashIncomeView'

/**
 * Recorded income, with Months (today's card) or Year (design 6.05 to 6.07, Pro only). Year is its own call, made only
 * when chosen; a plan that has no Year (PLAN_FEATURE: the trial ended meanwhile) goes back to Months.
 */
function IncomeSection({ pro, income, onMonth }: { pro: boolean; income: NonNullable<DashboardView['income']>; onMonth: ((m: string) => void) | null }) {
  const t = useT()
  const [view, setView] = useState<'months' | 'year'>(() => (storage.getJson<string>(INCOME_VIEW) === 'year' ? 'year' : 'months'))
  const [year, setYear] = useState<number | null>(null)
  const yearly = useIncomeYear(year, pro && view === 'year')
  const choose = (v: 'months' | 'year') => {
    setView(v)
    storage.setJson(INCOME_VIEW, v)
  }
  const showYear = pro && view === 'year' && !isApiError(yearly.error, 'PLAN_FEATURE')
  const switcher = pro ? (
    <div role="group" aria-label={t('dash.incomeTitle')} className="grid grid-cols-2 gap-1 rounded-2xl bg-bg p-1">
      {(['months', 'year'] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={(v === 'year') === showYear}
          onClick={() => choose(v)}
          className={`min-h-12 rounded-xl px-2 text-sm ${(v === 'year') === showYear ? 'border border-brand bg-brand-deep font-semibold text-brand-deep-ink' : 'text-muted'}`}
        >
          {t(v === 'year' ? 'year.year' : 'year.month')}
        </button>
      ))}
    </div>
  ) : null
  if (!showYear) return <IncomeCard income={income} onMonth={onMonth} switcher={switcher} />
  if (!yearly.data) {
    return (
      <GraphCard id="g-income" title={t('dash.incomeTitle')} sentence="" lead={switcher}>
        {yearly.isError ? <ErrorState message={messageOf(yearly.error)} onRetry={() => void yearly.refetch()} /> : <Loading />}
      </GraphCard>
    )
  }
  return (
    <YearCard
      y={yearly.data}
      switcher={switcher}
      failed={yearly.isError && !yearly.isFetching ? yearly.error : null}
      onYear={(n) => setYear(n === yearly.data!.thisYear ? null : n)}
      onMonth={onMonth}
    />
  )
}

/** The year: its total, the same months against last year, twelve bars, Best month and A usual month. */
function YearCard({ y, switcher, failed, onYear, onMonth }: {
  y: IncomeYearView
  switcher: ReactNode
  failed: unknown
  onYear: (year: number) => void
  onMonth: ((m: string) => void) | null
}) {
  const t = useT()
  const k = rootScale()
  const facts = yearFacts(y)
  const bar = (
    <PeriodBar
      name={String(y.year)}
      prevLabel={t('year.prev')}
      nextLabel={t('year.next')}
      prevOff={y.year <= y.earliestYear}
      nextOff={y.year >= y.thisYear}
      onPrev={() => onYear(y.year - 1)}
      onNext={() => onYear(y.year + 1)}
    />
  )
  if (facts.few) {
    return (
      <GraphCard id="g-income" title={t('dash.incomeTitle')} sentence={t('year.few')} lead={switcher} top={bar}>
        <p className="text-sm text-muted">{t('dash.incomeWhat')}</p>
      </GraphCard>
    )
  }
  const sentence = y.year === y.thisYear
    ? <WithAmount say={(a) => t('year.so', { amount: a, year: String(y.year) })} of={String(y.year)} paise={y.totalPaise} />
    : t('year.whole', { amount: amount(y.totalPaise), year: String(y.year) })
  const c = y.comparedWithYearBefore
  // The backend's own difference, as it comes (never added up here); none when it is nothing
  const compared = c && c.differencePaise !== 0
    ? t(c.differencePaise > 0 ? 'year.moreSame' : 'year.lessSame', { from: monthLong(c.fromMonth), to: monthLong(c.toMonth), diff: amount(Math.abs(c.differencePaise)) })
    : null
  const W = 300
  const left = 30 * k
  const base = 128
  const shown = y.months.filter((m) => !m.beforeApproval)
  const topRupees = niceTop(Math.max(0, ...shown.map((m) => m.paise / 100)))
  const colW = (W - left - 6) / 12
  const bw = Math.min(16, colW - 4)
  const h = (paise: number) => (paise / 100 / topRupees) * (base - 26)
  const svg = (
    <svg viewBox={`0 0 ${W} ${base + 22 * k}`} width="100%" style={{ display: 'block' }}>
      {[topRupees / 3, (2 * topRupees) / 3].map((v) => (
        <g key={v}>
          <line x1={left} x2={W} y1={base - h(v * 100) + 0.5} y2={base - h(v * 100) + 0.5} stroke={C.axis} strokeOpacity="0.6" />
          <text x={left - 6} y={base - h(v * 100) + 4} textAnchor="end" fontSize={11 * k} fill={C.muted}>{shortRupees(v)}</text>
        </g>
      ))}
      <line x1={left} x2={W} y1={base + 0.5} y2={base + 0.5} stroke={C.axis} />
      <text x={left - 6} y={base + 4} textAnchor="end" fontSize={11 * k} fill={C.muted}>0</text>
      {y.months.map((m, i) => {
        const cx = left + colW * i + colW / 2
        const x = cx - bw / 2
        const hh = h(m.paise)
        const hi = facts.best?.month === m.month
        return (
          <g key={m.month} data-month={m.month}>
            {!m.beforeApproval && hh > 0 && (m.soFar
              ? <rect x={x + 0.75} y={base - hh} width={bw - 1.5} height={hh} rx="3" fill={C.bar} fillOpacity="0.12" stroke={C.bar} strokeWidth="1.5" />
              : <rect x={x} y={base - hh} width={bw} height={hh} rx="3" fill={hi ? C.bar : C.barMuted} />)}
            <text x={cx} y={base + 15 * k} textAnchor="middle" fontSize={10 * k} fill={hi ? C.ink : C.muted}>{monthMark(m.month)}</text>
            {onMonth && !m.beforeApproval && (
              <rect x={left + colW * i} y="0" width={colW} height={base + 22 * k} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => onMonth(m.month)} />
            )}
          </g>
        )
      })}
    </svg>
  )
  return (
    <GraphCard
      id="g-income"
      title={t('dash.incomeTitle')}
      sentence={sentence}
      lead={switcher}
      top={bar}
      table={
        <Numbers id="g-income" head={[t('dash.colMonthPlain'), t('dash.colIncome')]}
          rows={y.months.map((m) => ({
            key: m.month,
            cells: [`${monthShort(m.month)}${m.soFar ? ` (${t('dash.incomeSoFar')})` : ''}`, m.beforeApproval ? '—' : `₹${amount(m.paise)}`],
          }))} />
      }
    >
      {failed !== null && (isApiError(failed, 'NETWORK')
        ? <Banner tone="warn">{t('dash.offlineKept', { time: timeIst(y.readAt) })}</Banner>
        : <ErrorBanner message={messageOf(failed)} />)}
      {compared && <p className={`break-words ${c!.differencePaise > 0 ? 'text-good' : 'text-ink'}`}>{compared}</p>}
      <div aria-hidden="true" className="w-full">{svg}</div>
      {(facts.best || facts.usual !== null) && (
        <div className="grid grid-cols-2 gap-2">
          {facts.best && (
            <div className="min-w-0 rounded-xl bg-raised p-3">
              <p className="text-sm text-muted">{t('year.best')}</p>
              <p className="font-semibold break-words">{`${monthLong(Number(facts.best.month.slice(5)))} · ₹${amount(facts.best.paise)}`}</p>
            </div>
          )}
          {facts.usual !== null && (
            <div className="min-w-0 rounded-xl bg-raised p-3">
              <p className="text-sm text-muted">{t('year.avg')}</p>
              <p className="font-semibold break-words">₹{amount(facts.usual)}</p>
            </div>
          )}
        </div>
      )}
      {facts.joined && (
        <p className="flex items-start gap-2 text-sm">
          <span className="mt-0.5 text-link"><LineIcon name="clock" size={18} /></span>
          <span className="min-w-0">{t('year.since', { month: monthLong(Number(facts.joined.slice(5))) })}</span>
        </p>
      )}
      <p className="text-sm text-muted">{t('dash.incomeWhat')}</p>
    </GraphCard>
  )
}

function IncomeCard({ income, onMonth, switcher }: { income: NonNullable<DashboardView['income']>; onMonth: ((m: string) => void) | null; switcher?: ReactNode }) {
  const t = useT()
  const k = rootScale()
  const months = income.months
  const now = months[months.length - 1]
  const byNow = income.lastMonthByNowPaise
  const sentence = (
    <WithAmount
      of={now.month}
      paise={now.paise}
      say={(a) => byNow === null
        ? t('dash.incomeThisMonth', { amount: a })
        : t(now.paise >= byNow ? 'dash.incomeMore' : 'dash.incomeLess', { amount: a, diff: amount(Math.abs(now.paise - byNow)) })}
    />
  )
  const W = 300
  // The axis words' column grows with the text size, so "40K" is never cut at 130%
  const left = 30 * k
  const base = 128
  const topRupees = niceTop(Math.max(...months.map((m) => m.paise / 100)))
  const colW = (W - left - 14) / months.length
  const bw = 24
  const y = (rupeesValue: number) => (rupeesValue / topRupees) * (base - 26)
  const svg = (
    <svg viewBox={`0 0 ${W} ${base + 36 * k}`} width="100%" style={{ display: 'block' }}>
      {[topRupees / 3, (2 * topRupees) / 3].map((v) => (
        <g key={v}>
          <line x1={left} x2={W} y1={base - y(v) + 0.5} y2={base - y(v) + 0.5} stroke={C.axis} strokeOpacity="0.6" />
          <text x={left - 6} y={base - y(v) + 4} textAnchor="end" fontSize={11 * k} fill={C.muted}>{shortRupees(v)}</text>
        </g>
      ))}
      <line x1={left} x2={W} y1={base + 0.5} y2={base + 0.5} stroke={C.axis} />
      <text x={left - 6} y={base + 4} textAnchor="end" fontSize={11 * k} fill={C.muted}>0</text>
      {months.map((m, i) => {
        const cx = left + colW * i + colW / 2
        const x = cx - bw / 2
        const h = y(m.paise / 100)
        // The two months compared are labelled and bright; the rest muted (every value is in the table)
        const hi = i >= months.length - 2
        const last = i === months.length - 1
        const lx = last ? W : cx
        const anchor = last ? 'end' : 'middle'
        return (
          <g key={m.month} data-month={m.month}>
            {!m.beforeApproval && h > 0 && (m.soFar
              ? <path d={`M${x + 0.75} ${base}v${-Math.max(0, h - 4.75)}a4 4 0 0 1 4-4h${bw - 9.5}a4 4 0 0 1 4 4v${Math.max(0, h - 4.75)}`} fill={C.bar} fillOpacity="0.12" stroke={C.bar} strokeWidth="1.5" />
              : <path d={`M${x} ${base}v${-Math.max(0, h - 4)}a4 4 0 0 1 4-4h${bw - 8}a4 4 0 0 1 4 4v${Math.max(0, h - 4)}z`} fill={hi ? C.bar : C.barMuted} />)}
            {hi && !m.beforeApproval && (
              <text x={lx} y={base - h - 7} textAnchor={anchor} fontSize={12 * k} fontWeight="600" fill={C.ink}>{rupees(Math.round(m.paise / 100) * 100)}</text>
            )}
            <text x={cx} y={base + 17 * k} textAnchor="middle" fontSize={12 * k} fontWeight={m.soFar ? 700 : 400} fill={hi ? C.ink : C.muted}>{monthShort(m.month)}</text>
            {m.soFar && <text x={lx} y={base + 31 * k} textAnchor={anchor} fontSize={11 * k} fill={C.muted}>{t('dash.incomeSoFar')}</text>}
            {/* The whole column sets the month below (the month bar's arrows do the same for screen readers) */}
            {onMonth && (
              <rect x={left + colW * i} y="0" width={colW} height={base + 36 * k} fill="transparent" style={{ cursor: 'pointer' }}
                onClick={() => onMonth(m.month)} />
            )}
          </g>
        )
      })}
    </svg>
  )
  return (
    <GraphCard
      id="g-income"
      title={t('dash.incomeTitle')}
      sentence={sentence}
      lead={switcher}
      table={
        <Numbers id="g-income" head={[t('dash.colMonthPlain'), t('dash.colIncome')]}
          rows={months.map((m) => ({
            key: m.month,
            cells: [`${monthShort(m.month)}${m.soFar ? ` (${t('dash.incomeSoFar')})` : ''}`, m.beforeApproval ? '—' : `₹${amount(m.paise)}`],
          }))} />
      }
    >
      <div aria-hidden="true" className="w-full">{svg}</div>
      <p className="text-sm text-muted">{t('dash.incomeWhat')}</p>
    </GraphCard>
  )
}

/** Ranked bars, one number at each bar's end (recorded income). */
function RankedBars({ items }: { items: { key: string; label: string; paise: number; muted?: boolean }[] }) {
  const max = Math.max(1, ...items.map((i) => i.paise))
  return (
    <ul className="flex flex-col gap-3">
      {items.map((i) => (
        <li key={i.key} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 break-words">{i.label}</span>
            <span className="shrink-0 font-semibold tabular-nums">₹{amount(i.paise)}</span>
          </div>
          <div aria-hidden="true" className="h-3 w-full">
            <div className="h-3 rounded-r-[4px]" style={{ width: `${((i.paise / max) * 100).toFixed(1)}%`, background: i.muted ? C.barMuted : C.bar }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/**
 * One month bar (above Best services, outside the cards, like Today's date bar) sets the month of Best services and
 * Each barber together. Its live region holds the month and both cards' sentences, read when the month changes.
 */
function MonthPart({ month, asked, onMonth }: { month: NonNullable<DashboardView['month']>; asked: string | null; onMonth: (m: string) => void }) {
  const t = useT()
  const now = month.month === month.thisMonth
  const current = asked ?? month.thisMonth
  const top = month.services[0]
  const best = month.barbers[0]
  const servicesSentence = top
    ? t(now ? 'dash.servicesSentence' : 'dash.servicesSentenceThat', { name: top.name ? serviceName(top.name) : t('dash.servicesOther'), amount: amount(top.paise) })
    : t('dash.waitMonth')
  const barbersSentence = best
    ? t(now ? 'dash.barbersSentence' : 'dash.barbersSentenceThat', { name: best.name, count: best.visits })
    : t('dash.waitMonth')
  return (
    <>
      <div id="month-bar" aria-live="polite" className="scroll-mt-4">
        <PeriodBar
          name={monthName(month.month, month.thisMonth)}
          prevLabel={t('dash.monthPrev')}
          nextLabel={t('dash.monthNext')}
          prevOff={current <= month.earliestMonth}
          nextOff={current >= month.thisMonth}
          onPrev={() => onMonth(shiftMonth(current, -1))}
          onNext={() => onMonth(shiftMonth(current, 1))}
        />
        <p className="sr-only">{month.ready ? `${servicesSentence}. ${barbersSentence}.` : t('dash.waitMonth')}</p>
      </div>
      {!month.ready ? (
        <>
          <WaitCard title={t('dash.servicesTitle')} text={t('dash.waitMonth')} />
          <WaitCard title={t('dash.barbersTitle')} text={t('dash.waitMonth')} />
        </>
      ) : (
        <>
          <GraphCard id="g-services" title={t('dash.servicesTitle')} sentence={servicesSentence}>
            <RankedBars
              items={[
                ...month.services.map((s, i) => ({
                  key: `s${i}`,
                  label: t('dash.servicesRow', { name: s.name ? serviceName(s.name) : t('dash.servicesOther'), count: s.count }),
                  paise: s.paise,
                })),
                ...(month.other
                  ? [{ key: 'other', label: t('dash.servicesRow', { name: t('dash.servicesOther'), count: month.other.count }), paise: month.other.paise, muted: true }]
                  : []),
              ]}
            />
            <p className="text-sm text-muted">{t('dash.servicesWhat')}</p>
          </GraphCard>
          <GraphCard id="g-barbers" title={t('dash.barbersTitle')} sentence={barbersSentence}>
            <RankedBars
              items={month.barbers.map((b, i) => ({
                key: `b${i}`,
                label: `${t('dash.barbersRow', { name: b.name, count: b.visits })}${b.from ? ` · ${t('dash.barberFrom', { day: dayMonth(b.from) })}` : ''}`,
                paise: b.paise,
              }))}
            />
            <p className="text-sm text-muted">{t('dash.barbersWhat')}</p>
          </GraphCard>
        </>
      )}
    </>
  )
}

// ---------- the graphs a higher plan adds: previews ----------

type PreviewShape = 'ring' | 'list' | 'back' | 'months' | 'ranked'

/** The graphs each higher plan adds, in the order they stand on that plan's Dashboard. */
const LOCKED: { plan: 'GROW' | 'PRO'; name: string; graphs: { title: string; shape: PreviewShape; views?: string[] }[] }[] = [
  {
    plan: 'GROW',
    name: 'plans.grow',
    graphs: [
      { title: 'dash.customersTitle', shape: 'ring' },
      { title: 'dash.dueTitle', shape: 'list' },
      { title: 'dash.backTitle', shape: 'back' },
    ],
  },
  {
    plan: 'PRO',
    name: 'plans.pro',
    graphs: [
      // Pro's income has Months and Year: both named on the locked card (design 6, row 9)
      { title: 'dash.incomeTitle', shape: 'months', views: ['year.month', 'year.year'] },
      { title: 'dash.servicesTitle', shape: 'ranked' },
      { title: 'dash.barbersTitle', shape: 'ranked' },
    ],
  },
]

/** The higher plans' graphs this plan doesn't have (none on Pro). */
function lockedGroups(plan: SalonPlan) {
  return LOCKED.filter((g) => (plan === 'START' ? true : plan === 'GROW' ? g.plan === 'PRO' : false))
}

/**
 * The shape of a graph, drawn from fixed made-up proportions that are never this salon's: no number, name or label is
 * drawn, and it is blurred and dimmed, so nothing in it can be read as the salon's own figures.
 */
function PreviewArt({ shape }: { shape: PreviewShape }) {
  const W = 300
  if (shape === 'ring') {
    // Four groups in fixed shares (the real ring's colours), as a donut
    const shares = [0.4, 0.25, 0.2, 0.15]
    const colours = [C.regular, C.fresh, C.away, C.other]
    const r = 42
    const len = 2 * Math.PI * r
    let at = 0
    return (
      <svg viewBox={`0 0 ${W} 120`} width="100%" style={{ display: 'block' }}>
        <g transform="translate(70 60) rotate(-90)">
          {shares.map((sh, i) => {
            const dash = `${sh * len - 3} ${len}`
            const el = <circle key={i} r={r} fill="none" stroke={colours[i]} strokeWidth="18" strokeDasharray={dash} strokeDashoffset={-at * len} />
            at += sh
            return el
          })}
        </g>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect x="140" y={22 + i * 22} width="12" height="12" rx="3" fill={colours[i]} />
            <rect x="160" y={24 + i * 22} width={110 - i * 14} height="8" rx="4" fill={C.barMuted} />
          </g>
        ))}
      </svg>
    )
  }
  if (shape === 'list') {
    return (
      <svg viewBox={`0 0 ${W} 120`} width="100%" style={{ display: 'block' }}>
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x="0" y={4 + i * 40} width={W} height="32" rx="10" fill={C.barMuted} fillOpacity="0.5" />
            <rect x="12" y={12 + i * 40} width={120 - i * 18} height="8" rx="4" fill={C.muted} />
            <rect x="12" y={24 + i * 40} width={70 + i * 12} height="6" rx="3" fill={C.barMuted} />
          </g>
        ))}
      </svg>
    )
  }
  if (shape === 'back') {
    const parts = [0.55, 0.4, 0.7]
    return (
      <svg viewBox={`0 0 ${W} 100`} width="100%" style={{ display: 'block' }}>
        {parts.map((p, i) => (
          <g key={i}>
            <rect x="0" y={8 + i * 32} width="60" height="8" rx="4" fill={C.muted} />
            <rect x="0" y={20 + i * 32} width={W} height="10" rx="5" fill={C.barMuted} />
            <rect x="0" y={20 + i * 32} width={W * p} height="10" rx="5" fill={C.bar} />
          </g>
        ))}
      </svg>
    )
  }
  if (shape === 'months') {
    const heights = [0.45, 0.6, 0.5, 0.75, 0.9, 0.55]
    const base = 110
    const colW = W / heights.length
    return (
      <svg viewBox={`0 0 ${W} 120`} width="100%" style={{ display: 'block' }}>
        <line x1="0" x2={W} y1={base + 0.5} y2={base + 0.5} stroke={C.axis} />
        {heights.map((h, i) => (
          <rect key={i} x={colW * i + colW / 2 - 12} y={base - h * 96} width="24" height={h * 96} rx="4"
            fill={i >= heights.length - 2 ? C.bar : C.barMuted} />
        ))}
      </svg>
    )
  }
  const widths = [1, 0.75, 0.55, 0.4]
  return (
    <svg viewBox={`0 0 ${W} 110`} width="100%" style={{ display: 'block' }}>
      {widths.map((w, i) => (
        <g key={i}>
          <rect x="0" y={4 + i * 27} width={90 - i * 10} height="8" rx="4" fill={C.muted} />
          <rect x="0" y={15 + i * 27} width={W * w} height="10" rx="4" fill={C.bar} />
        </g>
      ))}
    </svg>
  )
}

/** A graph of a higher plan: its title, its shape blurred and dimmed, and a plain link with a lock and its plan. */
function PreviewCard({ id, title, plan, shape, views }: { id: string; title: string; plan: string; shape: PreviewShape; views?: string }) {
  const t = useT()
  return (
    <section aria-labelledby={id} data-preview={shape} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <h2 id={id} className="font-display text-lg font-semibold break-words">{title}</h2>
      {views && <p className="-mt-2 text-sm text-muted">{views}</p>}
      <div className="relative">
        <div aria-hidden="true" className="pointer-events-none select-none opacity-40 blur-[3px]">
          <PreviewArt shape={shape} />
        </div>
        {/* A plain link to the plans (no pop-up); the subscription until the Plan screen exists */}
        <p className="absolute inset-0 flex items-center justify-center px-2 text-center text-sm font-medium break-words">
          <Link to="/subscription" className="inline-flex min-h-12 items-center gap-2 text-link underline">
            <span className="shrink-0"><LineIcon name="lock" size={18} /></span>
            <span>{t('customers.availableOn', { plan })}</span>
          </Link>
        </p>
      </div>
    </section>
  )
}

/**
 * The graphs a higher plan adds, each as a preview where it would stand, then one plain card with "See plans" (no
 * pop-up). None on Pro.
 */
function MoreGraphs({ plan }: { plan: SalonPlan }) {
  const t = useT()
  const groups = lockedGroups(plan)
  if (groups.length === 0) return null
  return (
    <>
      {groups.flatMap((g) =>
        g.graphs.map((graph) => (
          <PreviewCard key={graph.title} id={`p-${graph.title.slice(5)}`} title={t(graph.title)} plan={t(g.name)} shape={graph.shape} views={graph.views?.map((v) => t(v)).join(' · ')} />
        )),
      )}
      <section aria-labelledby="more-graphs" className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
        <span className="mt-0.5 shrink-0 text-muted"><LineIcon name="lock" size={20} /></span>
        <div className="flex min-w-0 flex-1 flex-col gap-2 break-words">
          <h2 id="more-graphs" className="font-medium">{t('dash.moreGraphs')}</h2>
          {/* No Plan screen yet: the subscription is where the plans will be */}
          <Link to="/subscription" className="inline-flex min-h-12 min-w-12 items-center self-start text-sm text-link underline">{t('customers.seePlans')}</Link>
        </div>
      </section>
    </>
  )
}
