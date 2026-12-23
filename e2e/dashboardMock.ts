/**
 * The Dashboard as GET /salon/dashboard answers it (SalonDashboardResponses), for the e2e tests: the design's sample
 * salon (round 2), with every date counted from the test's today (11 am India time, e2e/clock.ts). Visits follow
 * `week=`, services and barbers `month=`; the plan decides which sections come (null otherwise), as SalonDashboard.
 */
type Json = Record<string, unknown>
export type Plan = 'START' | 'GROW' | 'PRO'

const IST = 5.5 * 3600_000
const DAY = 86_400_000

/** yyyy-MM-dd in India for an instant. */
const istDate = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10)
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)
const shiftMonth = (month: string, by: number) => {
  const at = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + by, 1))
  return at.toISOString().slice(0, 7)
}

/** Today in India, this week's Monday and this month. */
export function calendar(now = Date.now()) {
  const today = istDate(now)
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7   // 0 = Monday
  return { today, thisWeek: addDays(today, -weekday), thisMonth: today.slice(0, 7), weekday }
}

// Busy hours: whole visits on each weekday's last 4 open days, 10 AM to 9 PM; Sunday closed from 8 PM (the design's sample × 4)
const BUSY_FROM = 10
const BUSY = [
  [3, 5, 4, 3, 2, 3, 4, 6, 9, 10, 6],
  [2, 3, 2, 1, 0, 1, 1, 4, 7, 8, 4],
  [3, 4, 3, 2, 2, 3, 3, 5, 8, 9, 5],
  [3, 4, 4, 3, 3, 4, 4, 6, 9, 10, 5],
  [4, 5, 4, 3, 3, 4, 5, 7, 10, 11, 7],
  [6, 8, 9, 7, 6, 7, 9, 11, 14, 15, 10],
  [9, 11, 10, 8, 7, 8, 9, 10, 9, 6, null],
]

/** The spec's rule (BusyHours on the backend): fewest per hour over 2 to 4 open hours, longer then earlier; busiest 2 hours. */
type Window = { weekday: number; from: number; to: number; visits: number }
function windows(): { emptiest: Window | null; busiest: Window | null } {
  const best: { emptiest: Window | null; busiest: Window | null } = { emptiest: null, busiest: null }
  BUSY.forEach((row, d) => {
    for (let i = 0; i < row.length; i++) {
      let sum = 0
      for (let len = 1; len <= 4 && i + len <= row.length; len++) {
        const v = row[i + len - 1]
        if (v === null) break
        sum += v
        if (len < 2) continue
        const w: Window = { weekday: d + 1, from: BUSY_FROM + i, to: BUSY_FROM + i + len, visits: sum }
        const e = best.emptiest
        if (!e || w.visits * (e.to - e.from) < e.visits * len || (w.visits * (e.to - e.from) === e.visits * len && len > e.to - e.from)) best.emptiest = w
        if (len === 2 && (!best.busiest || w.visits > best.busiest.visits)) best.busiest = w
      }
    }
  })
  return best
}

export interface DashboardState {
  /** New on Clozest (part B). null: a backend from before it (no newOnClozest, customersOnClozest or busy.next). */
  fresh?: { thisMonth: number; lastMonth: number | null; since?: string | null; onClozest: number; customers: number } | null
  /** Over what busy.next answers (a closed day skipped, an offer then); null: none to offer */
  next?: Record<string, unknown> | null
  plan: Plan
  /** No visit and no booking at all: the empty state. */
  empty: boolean
  /** Every active service still on the default 14 days. */
  default14: boolean
  /** Busy hours not ready yet (fewer than 100 visits): its wait line with this many. */
  busyWaiting: number | null
  /** The salon's approval day (null: 1 May of the year before, long ago). */
  approvedOn: string | null
  /** Nobody due in the next 7 days (Due's count 0, no items). */
  dueNone?: boolean
  /** How many saved the salon (default 0); null: a backend from before saving, which sends nothing. */
  saved?: number | null
}

/** BusyHours' next date of the emptiest time: at least a day ahead. */
export function nextQuiet(w: { weekday: number; from: number; to: number }) {
  const cal = calendar()
  const ahead = ((w.weekday - 1 - cal.weekday + 7) % 7) || 7
  const hh = (h: number) => `${String(h).padStart(2, '0')}:00`
  return { date: addDays(cal.today, ahead), from: hh(w.from), until: hh(w.to), closedOn: null as string | null, offerId: null as string | null }
}

export function dashboardView(state: DashboardState, week: string | null, month: string | null): { status: number; body: Json } {
  const cal = calendar()
  const approvedOn = state.approvedOn ?? `${Number(cal.today.slice(0, 4)) - 1}-05-01`
  const approvedMonday = addDays(approvedOn, -((new Date(`${approvedOn}T00:00:00Z`).getUTCDay() + 6) % 7))
  const twelveBack = addDays(cal.thisWeek, -84)
  const earliestWeek = approvedMonday > twelveBack ? approvedMonday : twelveBack
  const shownWeek = week ?? cal.thisWeek
  const monday = (new Date(`${shownWeek}T00:00:00Z`).getUTCDay() + 6) % 7 === 0
  if (!/^\d{4}-\d{2}-\d{2}$/.test(shownWeek) || !monday || shownWeek > cal.thisWeek || shownWeek < earliestWeek) {
    return invalid('week', `a Monday from ${earliestWeek} to ${cal.thisWeek}`)
  }
  const earliestMonth = shiftMonth(cal.thisMonth, -5)
  const shownMonth = month ?? cal.thisMonth
  if (!/^\d{4}-\d{2}$/.test(shownMonth) || shownMonth > cal.thisMonth || shownMonth < earliestMonth) {
    return invalid('month', `a month from ${earliestMonth} to ${cal.thisMonth}`)
  }
  const back = Math.round((Date.parse(`${cal.thisWeek}T00:00:00Z`) - Date.parse(`${shownWeek}T00:00:00Z`)) / (7 * DAY))
  const thisWeek = back === 0
  // This week: earlier days done, today 5 done and 4 booked, later days booked; Sunday is the weekly off.
  // Two weeks back: Thursday a closed day. As the backend: a past week is never closed by today's weekly off (the
  // weekly hours keep no history), so past Sundays show their visits (0 here), and only dated closed days are closed.
  const doneBefore = [9, 6, 8, 7, 10, 12, 0]
  const bookedAfter = [3, 5, 9, 7, 4, 6, 0]
  const past = back === 2 ? [6, 4, 7, null, 9, 12, 0] : [7, 5, 8, 9, 10, 14, 0]
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(shownWeek, i)
    const before = date < approvedOn
    const sunday = i === 6
    let done = 0
    let booked = 0
    if (state.empty || before) done = 0
    else if (thisWeek) {
      if (i < cal.weekday) done = doneBefore[i]
      else if (i === cal.weekday) {
        done = 5
        booked = 4
      } else booked = sunday ? 0 : bookedAfter[i]
    } else done = past[i] ?? 0
    return { date, done, booked, closed: (thisWeek && sunday) || (back === 2 && i === 3), beforeApproval: before }
  })
  const { emptiest, busiest } = windows()
  const busyVisits = BUSY.flat().reduce<number>((a, v) => a + (v ?? 0), 0)
  const grow = state.plan !== 'START'
  const pro = state.plan === 'PRO'
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(cal.thisMonth, i - 5))
  const incomeRupees = [41250, 46800, 44300, 52900, 49600, 28450]
  const monthBack = months.length - 1 - months.indexOf(shownMonth)
  const services = monthBack === 0
    ? [['Haircut', 71, 14200], ['Beard trim', 52, 4150], ['Hair colour', 6, 3600], ['Facial', 5, 3000], ['Head massage', 19, 1900]] as const
    : [['Haircut', 124, 24800], ['Beard trim', 91, 7300], ['Hair colour', 11, 6600], ['Facial', 9, 5400], ['Head massage', 31, 3100]] as const
  const barbers = monthBack === 0
    ? [['Ravi', 58, 12900, null], ['Imran', 44, 9650, null], ['Suresh', 31, 5900, `${cal.thisMonth}-10`]] as const
    : [['Ravi', 101, 21900, null], ['Imran', 80, 17100, null], ['Suresh', 57, 10600, null]] as const
  const fresh = state.fresh ?? { thisMonth: 4, lastMonth: 3, onClozest: 12, customers: 80 }
  return {
    status: 200,
    body: {
      plan: state.plan,
      readAt: new Date().toISOString(),
      approvedOn,
      ...(state.saved === null
        ? {}
        : { saved: (state.saved ?? 0) < 5 ? { count: null, fewerThan5: true } : { count: state.saved! < 10 ? 5 : Math.floor(state.saved! / 10) * 10, fewerThan5: false } }),
      ...(state.fresh === null
        ? {}
        : {
            newOnClozest: { thisMonth: fresh.thisMonth, lastMonth: fresh.lastMonth, since: fresh.since ?? null },
            customersOnClozest: {
              onClozest: fresh.onClozest === 0 ? { count: 0, fewerThan5: false } : fresh.onClozest < 5 ? { count: null, fewerThan5: true } : { count: fresh.onClozest, fewerThan5: false },
              customers: fresh.customers,
            },
          }),
      hasAny: !state.empty,
      default14: grow && state.default14,
      visits: { week: shownWeek, thisWeek: cal.thisWeek, earliestWeek, days },
      busy: state.busyWaiting !== null || state.empty
        ? { ready: false, visits: state.busyWaiting ?? 0, fromHour: BUSY_FROM, toHour: BUSY_FROM + 11, days: [], emptiest: null, busiest: null, even: false }
        : {
            ready: true, visits: busyVisits, fromHour: BUSY_FROM, toHour: BUSY_FROM + 11, days: BUSY, emptiest, busiest, even: false,
            ...(state.fresh === null ? {} : { next: state.next === null ? null : { ...nextQuiet(emptiest!), ...state.next } }),
          },
      customers: grow ? { ready: true, total: 186, fresh: 21, away: 63, regular: 54, other: 48 } : null,
      due: grow && state.dueNone
        ? { count: 0, auto: 0, items: [] }
        : grow
        ? {
            count: 9,
            auto: 6,
            items: [
              // As the backend: no item says whether that customer gets the reminder (only the count does)
              // id: their id on Customers (the first completed visit's), as the backend sends it
              { id: 'due-1', name: 'Srinivas Reddy', service: 'Haircut', dueOn: addDays(cal.today, 1) },
              { id: 'due-2', name: 'Raju', service: 'Haircut', dueOn: addDays(cal.today, 2) },
              { id: 'due-3', name: 'Mohammed Irfan', service: 'Clean shave', dueOn: addDays(cal.today, 2) },
              { id: 'due-4', name: null, service: 'Beard trim', dueOn: addDays(cal.today, 4) },
            ],
          }
        : null,
      back: grow
        ? {
            ready: true,
            months: [
              { month: shiftMonth(cal.thisMonth, -3), back: 11, total: 18 },
              { month: shiftMonth(cal.thisMonth, -4), back: 12, total: 20 },
              { month: shiftMonth(cal.thisMonth, -5), back: 14, total: 22 },
            ],
          }
        : null,
      income: pro
        ? {
            months: months.map((m, i) => ({ month: m, paise: incomeRupees[i] * 100, soFar: i === 5, beforeApproval: false })),
            lastMonthByNowPaise: 26100 * 100,
          }
        : null,
      month: pro
        ? {
            month: shownMonth,
            thisMonth: cal.thisMonth,
            earliestMonth,
            ready: true,
            visits: services.reduce((a, s) => a + s[1], 0) + 14,
            services: services.map(([name, count, rupees]) => ({ name, count, paise: rupees * 100 })),
            other: { name: null, count: monthBack === 0 ? 14 : 21, paise: (monthBack === 0 ? 1600 : 2400) * 100 },
            barbers: barbers.map(([name, visits, rupees, from]) => ({ name, visits, paise: rupees * 100, from })),
          }
        : null,
    },
  }
}

function invalid(field: string, what: string) {
  return { status: 400, body: { code: 'VALIDATION_FAILED', message: 'Some fields are not valid', details: { [field]: what } } }
}

/**
 * GET /salon/dashboard/income-year (SalonDashboardService.incomeYear): a calendar year, January to December (this
 * year up to this month), from the year of approval, at most 5 back (else 400). The same full months against the
 * year before, only months over and that the salon was here for from their first day in both years; null with none.
 * `rupeesOf` gives a month's income (a fixed made-up pattern unless a test sets one).
 */
export function incomeYearView(state: DashboardState, year: number | null, rupeesOf: (month: string) => number = defaultRupees): { status: number; body: Json } {
  const cal = calendar()
  const approvedOn = state.approvedOn ?? `${Number(cal.today.slice(0, 4)) - 1}-05-01`
  const thisYear = Number(cal.thisMonth.slice(0, 4))
  const earliestYear = Math.max(Number(approvedOn.slice(0, 4)), thisYear - 5)
  const y = year ?? thisYear
  if (y > thisYear || y < earliestYear) return invalid('year', `a year from ${earliestYear} to ${thisYear}`)
  const last = y === thisYear ? Number(cal.thisMonth.slice(5)) : 12
  const monthOf = (yy: number, m: number) => `${yy}-${String(m).padStart(2, '0')}`
  const lastDay = (yy: number, m: number) => new Date(Date.UTC(yy, m, 0)).toISOString().slice(0, 10)
  const before = (yy: number, m: number) => lastDay(yy, m) < approvedOn
  const months = Array.from({ length: last }, (_, i) => {
    const month = monthOf(y, i + 1)
    const beforeApproval = before(y, i + 1)
    return { month, paise: beforeApproval || state.empty ? 0 : rupeesOf(month) * 100, soFar: month === cal.thisMonth, beforeApproval }
  })
  const common = months
    .map((_, i) => i + 1)
    .filter((m) => monthOf(y, m) !== cal.thisMonth && `${monthOf(y - 1, m)}-01` >= approvedOn && y - 1 >= earliestYear - 1)
  let compared: Json | null = null
  if (common.length && !state.empty) {
    const paise = common.reduce((s, m) => s + rupeesOf(monthOf(y, m)) * 100, 0)
    const yearBeforePaise = common.reduce((s, m) => s + rupeesOf(monthOf(y - 1, m)) * 100, 0)
    compared = { fromMonth: common[0], toMonth: common.at(-1)!, paise, yearBeforePaise, differencePaise: paise - yearBeforePaise }
  }
  return {
    status: 200,
    body: { year: y, thisYear, earliestYear, totalPaise: months.reduce((s, m) => s + m.paise, 0), months, readAt: new Date().toISOString(), comparedWithYearBefore: compared },
  }
}

const defaultRupees = (month: string) => 30_000 + ((Number(month.slice(5)) * 7919 + Number(month.slice(0, 4))) % 25) * 1_000
