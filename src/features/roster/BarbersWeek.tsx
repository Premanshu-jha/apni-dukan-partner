import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { explain, isApiError, messageOf } from '../../api/errors'
import { refreshLeave, rosterApi, useWeek, type LeaveRequest, type WeekDay, type WeekView } from '../../api/roster'
import { refreshSalonWork } from '../../api/salon'
import { useShop } from '../../api/shop'
import { subscriptionKeys } from '../../api/subscription'
import type { InTheWay } from '../../api/types'
import { Banner, Button, Card, EmptyState, ErrorBanner, ErrorState, Loading, Page, Pill, Chevron } from '../../components/ui'
import { useT } from '../../i18n'
import { addDays, dateOfIst, dateTimeIst, isDate, timeIst } from '../../lib/ist'
import { can } from '../../lib/roles'
import { useTodayIst } from '../../lib/useNow'
import { usePlanFeatures } from '../subscription/features'
import { cameFrom } from '../shop/Register'
import { barberLine, busyLine, mondayOf, shortDay, weekName, weekRange } from './week'
import { LineIcon } from '../../components/LineIcon'

/**
 * Barbers' week (R01–R06): a card per day, a line per barber, ‹ › a week at a time (12 weeks back to 90 days ahead,
 * as the backend says), past weeks only leave and breaks, the busy-hour line, and the oldest waiting leave request at the top for whoever answers
 * leave (the owner). Owner and helpers, Grow and Pro (the route's PlanOnly). The week shown is kept in the address
 * (?monday=), so coming back from a day on Today shows the same week. "This week" follows the India date: at Monday
 * 00:00 it is the new week.
 */
export function BarbersWeek() {
  const t = useT()
  const shop = useShop()
  const features = usePlanFeatures()
  const answers = features.sees('ANSWER_LEAVE')
  const today = useTodayIst()
  const thisMonday = mondayOf(today)
  const [params, setParams] = useSearchParams()
  const asked = params.get('monday')
  // Only a real Monday from the address; anything else is this week
  const monday = isDate(asked) && mondayOf(asked) === asked && asked !== thisMonday ? asked : null
  const week = useWeek(monday, thisMonday)
  // Back goes where it was opened from (a message in Notifications, Today's card), else the Salon tab
  const back = cameFrom(useLocation(), '/setup')
  // The week's heading: where focus goes once the last leave request is answered
  const weekHeading = useRef<HTMLHeadingElement>(null)

  function show(m: string) {
    setParams(m === thisMonday ? {} : { monday: m }, { replace: true })
  }

  if (week.isPending) return <Page title={t('roster.title')} back={back}><Loading /></Page>
  if (week.isError && !week.data) {
    return (
      <Page title={t('roster.title')} back={back}>
        <ErrorState message={messageOf(week.error)} onRetry={() => week.refetch()} />
      </Page>
    )
  }
  const v = week.data
  const noBarbers = v.days.every((d) => d.barbers.length === 0)
  const busy = busyLine(v.busy)
  return (
    <Page title={t('roster.title')} back={back}>
      {answers && <Requests requests={v.requests} onNoneLeft={() => weekHeading.current?.focus()} />}
      <WeekSwitch v={v} thisMonday={thisMonday} loading={week.isPlaceholderData} onShow={show} heading={weekHeading} />
      {week.isError && <Banner tone="warn">{t('day.refreshFailed', { message: messageOf(week.error) })}</Banner>}
      {noBarbers ? (
        <EmptyState
          title={t('day.noBarbersTitle')}
          body={can(shop.myRole).editSetup ? t('day.noBarbersOwner') : t('day.noBarbersOther')}
          action={
            can(shop.myRole).editSetup ? (
              <Link to="/setup/staff" className="text-link underline">
                {t('day.addBarbers')}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          {busy && <Banner tone="info" live={false}>{busy}</Banner>}
          <ul className="flex flex-col gap-2">
            {v.days.map((d) => (
              <li key={d.day}>
                <DayCard d={d} past={v.past} today={d.day === today} />
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  )
}

/** ‹ the week's name and dates › : the arrows grey at the backend's first and last Monday; the dates are read out. */
function WeekSwitch({ v, thisMonday, loading, onShow, heading }: { v: WeekView; thisMonday: string; loading: boolean; onShow: (m: string) => void; heading: React.Ref<HTMLHeadingElement> }) {
  const t = useT()
  const name = weekName(v.monday, thisMonday)
  // While a week loads, and at the backend's first and last Monday, the arrows stay focusable (aria-disabled): a tap
  // does nothing, and focus never drops to the page
  const prevOff = loading || v.monday <= v.earliestMonday
  const nextOff = loading || v.monday >= v.latestMonday
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="secondary"
        className="w-12 shrink-0 px-0 text-xl aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        aria-label={t('dash.weekPrev')}
        aria-disabled={prevOff || undefined}
        onClick={() => !prevOff && onShow(addDays(v.monday, -7))}
      >
        <LineIcon name="before" size={20} />
      </Button>
      {/* The week shown, read out when it changes (polite), and a heading focus can be sent to */}
      <div className="min-w-0 flex-1 text-center" aria-live="polite">
        <h2 ref={heading} tabIndex={-1} className="outline-none">
          {name && <span className="block font-semibold">{name}</span>}
          <span className={name ? 'block text-sm font-normal text-muted' : 'block font-semibold'}>{weekRange(v)}</span>
        </h2>
      </div>
      <Button
        variant="secondary"
        className="w-12 shrink-0 px-0 text-xl aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        aria-label={t('dash.weekNext')}
        aria-disabled={nextOff || undefined}
        onClick={() => !nextOff && onShow(addDays(v.monday, 7))}
      >
        <LineIcon name="chevron" size={20} />
      </Button>
    </div>
  )
}

/** One day: the whole card opens that day on Today. */
function DayCard({ d, past, today }: { d: WeekDay; past: boolean; today: boolean }) {
  const t = useT()
  return (
    <Link
      to={`/salon/day?date=${d.day}`}
      className={`flex flex-col gap-2 rounded-2xl border bg-surface p-4 ${today ? 'border-brand' : 'border-line'}`}
    >
      <span className="flex items-center gap-2">
        <span className="font-semibold">{shortDay(d.day)}</span>
        {today && <Pill tone="brand">{t('day.dayToday')}</Pill>}
        <span className="ml-auto">
          <Chevron />
        </span>
      </span>
      {d.closed ? (
        <p className="text-sm text-muted">{t('dash.closed')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {d.barbers.map((b) => {
            const line = barberLine(b, past)
            return (
              <li key={b.staffId} className="flex flex-wrap justify-between gap-x-3 text-sm">
                <span className="font-medium [overflow-wrap:anywhere]">{b.name}</span>
                <span className="ml-auto min-w-0 text-right break-words">
                  {line.kind === 'leave' ? (
                    <span className="text-warn">{t('day.kindLeave')}</span>
                  ) : line.kind === 'off' ? (
                    <span className="text-muted">{t('roster.off')}</span>
                  ) : (
                    <>
                      {line.times.map((r, i) => (
                        <span key={i}>
                          {i > 0 && ', '}
                          {/* A time range never breaks inside itself (Telugu included); two shifts wrap between them */}
                          <span className="whitespace-nowrap">{r}</span>
                        </span>
                      ))}
                      {line.breaks > 0 && (
                        <span className="text-muted">
                          {line.times.length > 0 && ' · '}
                          {t('roster.breaks', { count: line.breaks })}
                        </span>
                      )}
                    </>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Link>
  )
}

/** What happened to a request answered here, until the screen is left. */
type Said = { id: string; tone: 'good' | 'info'; text: string }

/**
 * The oldest waiting leave request (R02), one at a time, so the screen has one main button: Approve makes the same
 * leave as today's (whole days); bookings in the way are listed as today's leave lists them (R03); a request the
 * barber took back meanwhile says so (R06). The next request shows once this one is answered.
 */
function Requests({ requests, onNoneLeft }: { requests: LeaveRequest[]; onNoneLeft: () => void }) {
  const t = useT()
  // After an answer, focus goes to the next request's heading (it names the barber), or to the week when none is left
  const title = useRef<HTMLHeadingElement>(null)
  const [moveFocus, setMoveFocus] = useState(false)
  const qc = useQueryClient()
  const [said, setSaid] = useState<Said[]>([])
  const [busy, setBusy] = useState<'approve' | 'decline' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [inTheWay, setInTheWay] = useState<{ id: string; list: InTheWay[] } | null>(null)
  const answered = new Set(said.map((s) => s.id))
  const r = requests.find((x) => !answered.has(x.id)) ?? null
  useEffect(() => {
    if (!moveFocus) return
    setMoveFocus(false)
    if (r) title.current?.focus()
    else onNoneLeft()
  }, [moveFocus, r, onNoneLeft])

  async function answer(how: 'approve' | 'decline') {
    if (!r || busy) return
    setBusy(how)
    setError(null)
    try {
      if (how === 'approve') await rosterApi.approve(r.id)
      else await rosterApi.decline(r.id)
      setSaid((s) => [...s, { id: r.id, tone: 'good', text: t(how === 'approve' ? 'roster.approved' : 'roster.declined', { name: r.name }) }])
      setMoveFocus(true)
      setInTheWay(null)
      refreshLeave(qc)
      if (how === 'approve') refreshSalonWork(qc)
    } catch (e) {
      if (isApiError(e, 'BLOCK_CONFLICTS')) {
        const list = e.details.appointments
        setInTheWay({ id: r.id, list: Array.isArray(list) ? (list as InTheWay[]) : [] })
      } else if (isApiError(e, 'WRONG_STATUS')) {
        // Taken back by the barber, or answered on another phone: nothing saved here
        const gone = e.details.status === 'TAKEN_BACK'
        setSaid((s) => [...s, { id: r.id, tone: 'info', text: gone ? t('roster.requestGone', { name: r.name }) : t('roster.requestDone', { name: r.name }) }])
        setMoveFocus(true)
        setInTheWay(null)
        refreshLeave(qc)
      } else {
        if (isApiError(e, 'PLAN_FEATURE')) void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
        setError(explain(e))
      }
    } finally {
      setBusy(null)
    }
  }

  const way = inTheWay && r && inTheWay.id === r.id ? inTheWay.list : null
  return (
    <>
      {said.map((s) => (
        <Banner key={s.id} tone={s.tone}>
          {s.text}
        </Banner>
      ))}
      {r && (
        <Card className="flex flex-col gap-2">
          <h2 ref={title} tabIndex={-1} className="font-semibold outline-none [overflow-wrap:anywhere]">{t('roster.requestTitle', { name: r.name })}</h2>
          <p className="text-sm">{t('roster.requestDays', { count: r.days, from: shortDay(r.from), to: shortDay(r.to) })}</p>
          <p className="text-sm text-muted">{t('roster.requestAsked', { day: shortDay(dateOfIst(r.askedAt)) })}</p>
          {way && (
            <Banner tone="warn">
              <p>{way.length ? t('day.alreadyBooked', { count: way.length }) : t('day.somethingBooked')}</p>
              <p className="mt-1">{t('day.moveThenSave')}</p>
              {way.length > 0 && (
                <ul className="mt-2 flex flex-col gap-1">
                  {way.map((a) => (
                    <li key={a.id}>
                      <Link className="text-link underline" to={`/salon/day?date=${dateOfIst(a.startsAt)}`}>
                        {dateTimeIst(a.startsAt)}–{timeIst(a.endsAt)}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Banner>
          )}
          {error && <ErrorBanner message={error} />}
          <div className="grid grid-cols-2 gap-2">
            <Button busy={busy === 'approve'} disabled={busy === 'decline'} onClick={() => answer('approve')}>
              {t('roster.approve')}
            </Button>
            <Button variant="secondary" busy={busy === 'decline'} disabled={busy === 'approve'} onClick={() => answer('decline')}>
              {t('roster.sayNo')}
            </Button>
          </div>
        </Card>
      )}
    </>
  )
}
