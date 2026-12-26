import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { explain, isApiError, messageOf } from '../../api/errors'
import { dayApi, salonKeys, refreshSalonWork } from '../../api/salon'
import type { InTheWay } from '../../api/types'
import { AHEAD_DAYS, dayLink } from './Today'
import { Banner, Button, Card, ErrorState, Field, Loading, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { addDays, dateTimeIst, dayLabel, isDate, timeIst, todayIst } from '../../lib/ist'
import { cameFrom } from '../shop/Register'

/** Close the whole salon for a day (a festival, a family function). Owner only. */
export function Closures() {
  const t = useT()
  const location = useLocation()
  return (
    // Back where it was opened from (the Salon tab, More), else More
    <Page back={cameFrom(location, '/more')} title={t('day.closedDays')}>
      <ClosedDaysEditor />
    </Page>
  )
}

/**
 * The salon's closed days (festival holidays): the whole salon, every barber, even before any barber is added
 * (the registration review step uses it too). The weekly off is set in the opening hours; leave is per barber.
 */
export function ClosedDaysEditor({ optional = false }: { optional?: boolean }) {
  const t = useT()
  const qc = useQueryClient()
  const list = useQuery({ queryKey: salonKeys.closures, queryFn: dayApi.closures })
  const today = todayIst()
  const asked = useSearchParams()[0].get('date')
  const [date, setDate] = useState(() => (isDate(asked) && asked >= today ? asked : ''))   // picked on purpose: one tap mustn't close tomorrow; or back from a booking in the way
  const Heading = optional ? 'h3' : 'h2'
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [inTheWay, setInTheWay] = useState<InTheWay[] | null>(null)

  async function act(id: string, call: () => Promise<unknown>) {
    setBusy(id)
    setError(null)
    setInTheWay(null)
    try {
      await call()
    } catch (e) {
      setError(explain(e))
      if (isApiError(e, 'BLOCK_CONFLICTS')) {
        const l = e.details.appointments
        setInTheWay(Array.isArray(l) ? (l as InTheWay[]) : [])
      }
    } finally {
      setBusy(null)
      refreshSalonWork(qc, [salonKeys.closures])
    }
  }

  return (
    <>
      <Card className="flex flex-col gap-3">
        <Field id="closed-date" label={t('day.closeSalonOn')} type="date" min={today} max={addDays(today, AHEAD_DAYS)} value={date} onChange={(e) => setDate(e.target.value)} />
        <p className="text-sm text-muted">
          {t('day.closeExplain')}
        </p>
        <Button
          variant={optional ? 'secondary' : 'primary'}
          busy={busy === 'add'}
          missing={date && date >= today ? null : 'closed-date'}
          onClick={() => act('add', () => dayApi.addClosure(date).then(() => setDate('')))}
        >
          {date ? t('day.closeDay', { day: dayLabel(date) }) : t('day.pickDayToClose')}
        </Button>
      </Card>
      {error && <Banner tone="bad">{error}</Banner>}
      {inTheWay && inTheWay.length > 0 && (
        <Card className="flex flex-col gap-2 border-warn/50">
          <p className="font-semibold">{t('day.alreadyOnDay', { count: inTheWay.length })}</p>
          <ul className="flex flex-col gap-1 text-sm">
            {inTheWay.map((a) => (
              <li key={a.id}>
                <Link className="text-link underline" to={dayLink(a)} state={{ from: `/salon/closures?date=${date}` }}>
                  {t(a.kind === 'BLOCK' ? 'day.inWayBreak' : a.kind === 'WALK_IN' ? 'day.inWayWalkIn' : 'day.inWayBooking', { from: dateTimeIst(a.startsAt), to: timeIst(a.endsAt) })}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Heading className="text-sm font-semibold text-muted">{t('day.comingClosedDays')}</Heading>
      {list.isPending ? (
        <Loading />
      ) : list.isError ? (
        <ErrorState message={messageOf(list.error)} onRetry={() => list.refetch()} />
      ) : list.data.length === 0 ? (
        <p className="text-muted">{t('day.noClosedDays')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.data.map((c) => (
            <li key={c.closureId}>
              <Card className="flex items-center justify-between gap-3">
                <span>{dayLabel(c.date)}</span>
                <Button variant="secondary" busy={busy === c.closureId} onClick={() => act(c.closureId, () => dayApi.removeClosure(c.closureId))}>
                  {t('day.openAgain')}
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
