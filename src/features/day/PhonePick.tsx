import { useEffect, useRef, type ReactNode } from 'react'
import { explain } from '../../api/errors'
import type { PhoneTimes } from '../../api/types'
import { Banner, Button, Chip, ErrorState, Loading } from '../../components/ui'
import { useT } from '../../i18n'
import { addDays, dayLabel, timeIst } from '../../lib/ist'
import { tick } from '../../lib/tick'
import { byPart, startsOf, type PhoneWho } from './phoneTimes'

/** The time that isn't free any more (somebody booked it, or it passed), and with whom it was. */
export interface GoneTime {
  start: string
  staffId: string
  name: string
}

/**
 * "Booked by phone": which day, who, and which time, each one tap, for somebody with the phone at his ear. Nobody has to be picked:
 * whoever is free gets it, and the button below says who. A time taken meanwhile is said here, over the times as they are now.
 */
export function PhonePick({
  times,
  today,
  day,
  onDay,
  who,
  onWho,
  start,
  onStart,
  gone,
  dayGone,
  instead,
  held,
}: {
  times: { data?: PhoneTimes; isPending: boolean; isPlaceholderData: boolean; error: unknown; refetch: () => unknown }
  /** Today in India: moves on at midnight, with the screen open */
  today: string
  day: string
  onDay: (day: string) => void
  who: PhoneWho
  onWho: (who: PhoneWho) => void
  start: string | null
  /** null: the other times again */
  onStart: (start: string | null) => void
  gone: GoneTime | null
  /** The day he had picked, which can't be booked any more */
  dayGone: string | null
  /** Somebody else is free at the time that is gone */
  instead: string | null
  held: boolean
}) {
  const t = useT()
  const goneLine = useRef<HTMLDivElement>(null)
  const what = gone ?? dayGone
  // The button he tapped is at the bottom of the screen: what happened, and the times, come to him
  useEffect(() => {
    if (!what) return
    goneLine.current?.focus({ preventScroll: true })
    goneLine.current?.scrollIntoView({ block: 'start' })
  }, [what])
  const data = times.data
  if (times.isPending) return <Loading />
  // (a day still to come from the server keeps the days on the screen; a refresh that failed keeps the times: the server checks again)
  if (!data) return <ErrorState message={explain(times.error)} onRetry={() => void times.refetch()} />
  const days: string[] = []
  for (let d = today; d <= data.lastDate; d = addDays(d, 1)) days.push(d)
  const starts = startsOf(data.people, who)
  const whoChips = [
    <Chip key="" selected={who === null} disabled={held} onClick={() => onWho(null)}>
      {t('day.phoneAnyone')}
    </Chip>,
    ...data.people.map((p) => (
      <Chip key={p.staffId} selected={who === p.staffId} disabled={held} onClick={() => onWho(p.staffId)}>
        {p.name}
      </Chip>
    )),
  ]
  return (
    <>
      <section className="flex flex-col gap-2" aria-label={t('day.phoneDay')}>
        {dayGone && (
          <div ref={goneLine} tabIndex={-1} className="scroll-mt-20 outline-none">
            <Banner tone="warn">{t('day.phoneDayGone', { day: dayLabel(dayGone) })}</Banner>
          </div>
        )}
        <p className="text-sm font-medium text-muted">{t('day.phoneDay')}</p>
        {/* One line, however many days: the next one shows that it goes on */}
        <OneLine shows={day}>
          {days.map((d) => (
            <Chip key={d} selected={d === day} disabled={held} onClick={() => onDay(d)}>
              <span className="whitespace-nowrap">{dayLabel(d)}</span>
            </Chip>
          ))}
        </OneLine>
      </section>
      {data.people.length > 1 && (
        <section className="flex flex-col gap-2" aria-label={t('day.barber')}>
          <p className="text-sm font-medium text-muted">{t('day.walkInWho')}</p>
          {data.people.length > MANY_PEOPLE ? <OneLine shows={who}>{whoChips}</OneLine> : <div className="flex flex-wrap gap-2">{whoChips}</div>}
        </section>
      )}
      <section className="flex flex-col gap-2" aria-label={t('day.phoneTime')}>
        {gone && (
          <div ref={goneLine} tabIndex={-1} className="scroll-mt-20 outline-none">
            <Banner tone="warn">
              {instead
                ? t('day.phoneGoneOther', { time: timeIst(gone.start), name: gone.name, other: instead })
                : t('day.phoneGone', { time: timeIst(gone.start), name: gone.name })}
            </Banner>
          </div>
        )}
        <p className="text-sm font-medium text-muted">{t('day.phoneTime')}</p>
        {times.isPlaceholderData ? (
          <Loading />
        ) : start !== null ? (
          // Picked: the rest folds away, so that the name is right under it
          <div className="flex items-center gap-2">
            <button id="picked-time" type="button" aria-pressed disabled={held} onClick={() => onStart(null)} className="min-h-12 rounded-xl border border-brand bg-brand-deep px-4 font-semibold text-brand-deep-ink">
              {timeIst(start)}
            </button>
            <Button variant="ghost" disabled={held} className="text-link underline" onClick={() => onStart(null)}>
              {t('day.phoneOtherTime')}
            </Button>
          </div>
        ) : starts.length === 0 ? (
          <Banner tone="info">{t('day.phoneNoTime')}</Banner>
        ) : (
          byPart(starts).map(({ part, starts: these }) => (
            <div key={part} role="group" aria-label={t(PART[part])} className="flex flex-col gap-1.5">
              <p className="text-sm text-muted">{t(PART[part])}</p>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-2">
                {these.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={false}
                    disabled={held}
                    onClick={() => {
                      onStart(s)
                      tick()
                    }}
                    className="min-h-12 rounded-xl border border-edge bg-surface px-1 text-sm text-ink transition hover:bg-raised disabled:opacity-40"
                  >
                    {timeIst(s)}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </section>
    </>
  )
}

/** With more people than this their names go on one line to push, like the days: fifty of them in rows would hide the times. */
const MANY_PEOPLE = 6

/** Choices on one line to push sideways. The one chosen (`shows`) is brought into sight, as it may be thirty days along; the page itself never moves. */
function OneLine({ shows, children }: { shows: string | null; children: ReactNode }) {
  const line = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = line.current
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!row || !chosen) return
    const [r, c] = [row.getBoundingClientRect(), chosen.getBoundingClientRect()]
    if (c.left < r.left + 16 || c.right > r.right - 16) row.scrollLeft += c.left - r.left - (r.width - c.width) / 2
  }, [shows])
  return (
    <div ref={line} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-scroll-x>
      {children}
    </div>
  )
}

const PART = { morning: 'day.phoneMorning', afternoon: 'day.phoneAfternoon', evening: 'day.phoneEvening' } as const
