import { withWalkIns } from './withWalkIns'
import type { ServiceIconName } from '../lib/serviceIcons'
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient, type QueryClient, type QueryKey, useMutation } from '@tanstack/react-query'
import { useEffect } from 'react'
import { api } from './client'
import { isApiError } from './errors'
import { loadDay } from './dayBoard'
import { applyUpcoming, pageOf, type UpcomingChanges, type UpcomingPage } from './upcomingList'
import { priceGroupKey } from './priceGroup'
import { cursorQuery, type AfterCursor } from './pages'
import type {
  CantFindAnswer,
  CantFindCard,
  IncomeYearView,
  Appointment,
  CatalogService,
  CustomerFilter,
  CustomersPage,
  CustomerVisitsPage,
  DashboardStatus,
  DashboardView,
  FreeDays,
  NewCustomersPage,
  OpenDay,
  RatingsPage,
  SalonHours,
  ClosureView,
  DayView,
  HistoryView,
  Member,
  PauseView,
  ServiceItem,
  Settings,
  Shift,
  Staff,
  WalkInOption, WalkInPrice, Registration, PhoneTimes
} from './types'

const S = '/api/v1/salon'

export const salonKeys = {
  all: ['salon'] as const,
  services: ['salon', 'services'] as const,
  staff: ['salon', 'staff'] as const,
  settings: ['salon', 'settings'] as const,
  catalog: ['salon', 'service-catalog'] as const,
  hours: ['salon', 'hours'] as const,
  /** Each service's price for a walk-in now (with the salon's offer). */
  walkInPrices: ['salon', 'walk-in-prices'] as const,
  ratings: ['salon', 'ratings'] as const,
  /** Customers: every search and chip (a prefix, so a new walk-in can mark them all stale). */
  customers: ['salon', 'customers'] as const,
  customerList: (q: string, filter: CustomerFilter) => ['salon', 'customers', 'list', q, filter] as const,
  customerVisits: (id: string) => ['salon', 'customers', 'visits', id] as const,
  /** The Dashboard tab's switch (the owner, with the backend's setting on) and the salon's plan. */
  dashboardStatus: ['salon', 'dashboard-status'] as const,
  /** Every week and month of the Dashboard (a prefix: a change to the salon's day marks them all). */
  dashboard: ['salon', 'dashboard'] as const,
  dashboardView: (week: string | null, month: string | null) => ['salon', 'dashboard', week ?? 'this', month ?? 'this'] as const,
  day: (date: string) => ['salon', 'day', date] as const,
  days: ['salon', 'day'] as const,
  upcoming: ['salon', 'upcoming'] as const,
  /** The `seq` of the coming-up list's last delta (or of its first page), for the next `since=`; null: no deltas. */
  upcomingSeq: ['salon', 'upcoming-seq'] as const,
  /** The seq of a load of the coming-up list still running (it becomes `upcomingSeq` once every page is in). */
  upcomingPendingSeq: ['salon', 'upcoming-pending-seq'] as const,
  /** The 60-second poll of the coming-up list's deltas. */
  upcomingPoll: ['salon', 'upcoming-poll'] as const,
  history: (from: string, to: string) => ['salon', 'history', from, to] as const,
  closures: ['salon', 'closures'] as const,
  pause: ['salon', 'pause'] as const,
  members: ['salon', 'members'] as const,
}

export interface ServiceIn {
  name: string
  durationMinutes: number
  pricePaise: number
  priceIsFrom: boolean
  sortOrder?: number
  /** Days after a visit to remind the customer to come back (0: never); 14 when left out. */
  returnAfterDays?: number
  /** Its picture (lib/serviceIcons), one of those that fit its name. */
  icon?: ServiceIconName
}

// ---------- setup (reads: anyone in the salon; changes: owner only) ----------

export const setupApi = {
  services: () => api<ServiceItem[]>('GET', `${S}/services`),
  addService: (s: ServiceIn & { priceChecked?: boolean }) => api<ServiceItem>('POST', `${S}/services`, { body: s }),
  /** Several at once, all or none (registration). */
  addServices: (services: (ServiceIn & { priceChecked?: boolean })[]) => api<ServiceItem[]>('POST', `${S}/services/batch`, { body: { services } }),
  catalog: () => api<CatalogService[]>('GET', `${S}/service-catalog`),
  hours: () => api<SalonHours>('GET', `${S}/hours`),
  /** The whole week; trimStaffHours cuts barbers' hours outside it (else 409 STAFF_HOURS_OUTSIDE names them). */
  setHours: (version: string | null, days: OpenDay[], trimStaffHours = false) =>
    api<SalonHours>('PUT', `${S}/hours`, { body: { version, days, ...(trimStaffHours ? { trimStaffHours } : {}) } }),
  updateService: (id: string, version: number, change: Partial<ServiceIn> & { active?: boolean; priceChecked?: boolean }) =>
    api<ServiceItem>('PATCH', `${S}/services/${id}`, { body: { version, ...change } }),

  staff: () => api<Staff[]>('GET', `${S}/staff`),
  addStaff: (name: string) => api<Staff>('POST', `${S}/staff`, { body: { name } }),
  /** `samePerson` only with another name, and only where `askSamePerson` asked for it. */
  updateStaff: (id: string, version: number, change: { name?: string; active?: boolean; samePerson?: boolean }) =>
    api<Staff>('PATCH', `${S}/staff/${id}`, { body: { version, ...change } }),
  /** The owner also cuts hair: a barber profile linked to his own sign-in (every service, the salon's hours). 201. */
  addMeAsBarber: () => api<Staff>('POST', `${S}/staff/me`),
  /** Remove a barber for good (owner): out of the list, his sign-in goes; past bookings keep his name. 204. */
  removeStaff: (id: string) => api<void>('DELETE', `${S}/staff/${id}`),
  /** Invites that phone to sign in as him; the same phone still waiting: changes its walk-in choice. */
  linkLogin: (id: string, phone: string, walkIns?: boolean) =>
    withWalkIns(walkIns, (extra) => api<Staff>('PUT', `${S}/staff/${id}/login`, { body: { phone, ...extra } })),
  unlinkLogin: (id: string) => api<Staff>('DELETE', `${S}/staff/${id}/login`),
  setPhoto: (id: string, fileId: string | null) => api<Staff>('PUT', `${S}/staff/${id}/photo`, { body: { fileId } }),
  setServices: (id: string, version: number, serviceIds: string[]) =>
    api<Staff>('PUT', `${S}/staff/${id}/services`, { body: { version, serviceIds } }),
  /** "Best at": up to 3 active services he does, the owner only; the list replaces the one before. 409 STAFF_CHANGED. */
  setBestAt: (id: string, version: number, serviceIds: string[]) =>
    api<Staff>('PUT', `${S}/staff/${id}/best-at`, { body: { version, serviceIds } }),
  setStaffHours: (id: string, version: number, hours: Shift[]) =>
    api<Staff>('PUT', `${S}/staff/${id}/hours`, { body: { version, hours } }),

  settings: () => api<Settings>('GET', `${S}/settings`),
  updateSettings: (version: number | null, change: { minLeadMinutes?: number; maxDaysAhead?: number }) =>
    api<Settings>('PATCH', `${S}/settings`, { body: { version, ...change } }),
}

export const useServices = () => useQuery({ queryKey: salonKeys.services, queryFn: setupApi.services })
export const useStaff = () => useQuery({ queryKey: salonKeys.staff, queryFn: setupApi.staff })
export const useSettings = () => useQuery({ queryKey: salonKeys.settings, queryFn: setupApi.settings })
/** The catalog never changes while the app runs: read once. */
export const useCatalog = () => useQuery({ queryKey: salonKeys.catalog, queryFn: setupApi.catalog, staleTime: Infinity })
export const useSalonHours = () => useQuery({ queryKey: salonKeys.hours, queryFn: setupApi.hours })

export const ratingsApi = {
  page: (after: { afterAt: string; afterId: string } | null) =>
    api<RatingsPage>(
      'GET',
      `${S}/ratings${after ? `?afterAt=${encodeURIComponent(after.afterAt)}&afterId=${encodeURIComponent(after.afterId)}` : ''}`,
    ),
}

/** The salon's ratings, newest first, 30 a page ("Show more"); the summary is on the first page. */
export function useRatings() {
  return useInfiniteQuery({
    queryKey: salonKeys.ratings,
    initialPageParam: null as { afterAt: string; afterId: string } | null,
    queryFn: ({ pageParam }) => ratingsApi.page(pageParam),
    getNextPageParam: (last: RatingsPage) => last.next ?? undefined,
    staleTime: 60_000,
  })
}

const after = (a: { afterAt: string; afterId: string }) =>
  `afterAt=${encodeURIComponent(a.afterAt)}&afterId=${encodeURIComponent(a.afterId)}`

export const customersApi = {
  /** One page of the salon's customers; `q` blank = everyone. */
  page: (q: string, filter: CustomerFilter, next: { afterAt: string; afterId: string } | null) => {
    const params = [q.trim() ? `q=${encodeURIComponent(q.trim())}` : '', filter !== 'ALL' ? `filter=${filter}` : '', next ? after(next) : '']
      .filter(Boolean)
      .join('&')
    return api<CustomersPage>('GET', `${S}/customers${params ? `?${params}` : ''}`)
  },
  visits: (id: string, next: { afterAt: string; afterId: string } | null) =>
    api<CustomerVisitsPage>('GET', `${S}/customers/${encodeURIComponent(id)}/visits${next ? `?${after(next)}` : ''}`),
}

/**
 * The salon's customers for a search and chip, 30 a page ("Show more"). The last list stays on screen while the next
 * search loads (placeholderData), so the field and chips never jump.
 */
export function useCustomers(q: string, filter: CustomerFilter) {
  return useInfiniteQuery({
    queryKey: salonKeys.customerList(q.trim().toLowerCase(), filter),
    initialPageParam: null as { afterAt: string; afterId: string } | null,
    queryFn: ({ pageParam }) => customersApi.page(q, filter, pageParam),
    getNextPageParam: (last: CustomersPage) => last.next ?? undefined,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}

/** One customer's visits, newest first, 30 a page; the customer comes with the first page. */
export function useCustomerVisits(id: string) {
  return useInfiniteQuery({
    queryKey: salonKeys.customerVisits(id),
    initialPageParam: null as { afterAt: string; afterId: string } | null,
    queryFn: ({ pageParam }) => customersApi.visits(id, pageParam),
    getNextPageParam: (last: CustomerVisitsPage) => last.next ?? undefined,
    staleTime: 60_000,
  })
}

// ---------- the business registration (the owner, a live salon) ----------

const registrationKey = ['salon', 'registration'] as const

/** An older backend (404) or a salon not live yet (409): no data, so the row is left out. */
export function useRegistration(enabled: boolean) {
  return useQuery({
    queryKey: registrationKey,
    queryFn: () => api<Registration>('GET', `${S}/registration`),
    enabled,
    retry: false,
  })
}

export function useSaveRegistration() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (answer: { kind: string; number?: string }) => api<Registration>('PUT', `${S}/registration`, { body: answer }),
    onSuccess: (saved) => {
      client.setQueryData(registrationKey, saved)
      // The Dashboard's card that asks goes at once
      void client.invalidateQueries({ queryKey: ['salon', 'dashboard'] })
    },
  })
}

// ---------- the Dashboard (the owner only) ----------

export const dashboardApi = {
  status: () => api<DashboardStatus>('GET', `${S}/dashboard/status`),
  /** A calendar year's income (Pro, owner only; 409 PLAN_FEATURE without Pro). null: this year. */
  incomeYear: (year: number | null) => api<IncomeYearView>('GET', `${S}/dashboard/income-year${year ? `?year=${year}` : ''}`),
  /** month: YYYY-MM (null: this month, or the one before); after: the last one of the page before. */
  newCustomers: (month: string | null, after: AfterCursor | null) => {
    const params = `${month ? `&month=${month}` : ''}${cursorQuery(after)}`
    return api<NewCustomersPage>('GET', `${S}/dashboard/new-customers${params ? `?${params.slice(1)}` : ''}`)
  },
  freeDays: () => api<FreeDays>('GET', `${S}/dashboard/free-days`),
  /** week: a Monday (null: this week); month: YYYY-MM (null: this month). */
  view: (week: string | null, month: string | null) => {
    const params = [week ? `week=${week}` : '', month ? `month=${month}` : ''].filter(Boolean).join('&')
    return api<DashboardView>('GET', `${S}/dashboard${params ? `?${params}` : ''}`)
  },
}

/**
 * Whether the bottom bar has the Dashboard tab: asked only for a salon's owner (`ask`). Off on the backend (the
 * plans aren't out yet), an older backend without it, or no answer: no tab.
 */
export function useDashboardOn(ask: boolean): boolean {
  const status = useQuery({
    queryKey: salonKeys.dashboardStatus,
    queryFn: dashboardApi.status,
    enabled: ask,
    staleTime: 5 * 60_000,
  })
  return ask && status.data?.enabled === true
}

/** The Dashboard is read again at most this often when the salon's day changes (a walk-in, a booking). */
export const DASHBOARD_FRESH_MS = 30_000

/**
 * The Dashboard for a week (Visits) and a month (Best services, Each barber). Read when the tab opens (unless read in
 * the last 30 seconds) and every 5 minutes while open; the backend reads this week's Visits fresh each time and keeps
 * the heavier graphs 5 minutes. Another week or month keeps the graphs on screen until it is in (placeholderData).
 */
export function useDashboard(week: string | null, month: string | null) {
  return useQuery({
    queryKey: salonKeys.dashboardView(week, month),
    queryFn: () => dashboardApi.view(week, month),
    staleTime: DASHBOARD_FRESH_MS,
    refetchInterval: 5 * 60_000,
    placeholderData: keepPreviousData,
  })
}

/** New on Clozest: the month's list, 30 a page. */
export function useNewCustomers(month: string | null) {
  return useInfiniteQuery({
    queryKey: ['salon', 'new-customers', month ?? 'this'] as const,
    queryFn: ({ pageParam }) => dashboardApi.newCustomers(month, pageParam),
    initialPageParam: null as AfterCursor | null,
    getNextPageParam: (last) => {
      const end = last.customers[last.customers.length - 1]
      return last.more && end ? { afterStart: end.at, afterId: end.id } : undefined
    },
  })
}

/** Free days to share: always read fresh (bookings come and go). */
export function useFreeDays() {
  return useQuery({ queryKey: ['salon', 'free-days'] as const, queryFn: dashboardApi.freeDays, staleTime: 0 })
}

/**
 * The yearly income (Months / Year on the income card): its own call, read when Year is chosen. Kept 5 minutes on the
 * backend; another year keeps the one on screen until it is in.
 */
export function useIncomeYear(year: number | null, enabled: boolean) {
  return useQuery({
    queryKey: [...salonKeys.dashboard, 'year', year ?? 'this'],
    queryFn: () => dashboardApi.incomeYear(year),
    enabled,
    staleTime: DASHBOARD_FRESH_MS,
    placeholderData: keepPreviousData,
  })
}

/** A Dashboard re-read waiting for its 30 seconds to pass (one at a time). */
let dashboardLater: ReturnType<typeof setTimeout> | null = null

/**
 * The salon's day changed: the Dashboard on screen reads again, at most once every 30 seconds (one waiting re-read
 * covers every change in between); one not on screen is read when it next opens.
 */
function refreshDashboard(qc: QueryClient) {
  for (const q of qc.getQueryCache().findAll({ queryKey: salonKeys.dashboard })) {
    if (q.getObserversCount() === 0) {
      void qc.invalidateQueries({ queryKey: q.queryKey, exact: true, refetchType: 'none' })
      continue
    }
    const wait = q.state.dataUpdatedAt + DASHBOARD_FRESH_MS - Date.now()
    if (wait <= 0) void qc.refetchQueries({ queryKey: q.queryKey, exact: true })
    else if (dashboardLater === null) {
      const key = q.queryKey
      dashboardLater = setTimeout(() => {
        dashboardLater = null
        void qc.refetchQueries({ queryKey: key, exact: true })
      }, wait)
    }
  }
}

// ---------- the day's work ----------

export const dayApi = {
  /** The whole day (the full form: ETag and 304). */
  day: (date: string) => api<DayView>('GET', `${S}/day?date=${date}`),
  /** Only what changed on this date since `seq` (exactly as received); never kept for If-None-Match. */
  dayChanges: (date: string, seq: string) =>
    api<DayView>('GET', `${S}/day?date=${date}&since=${encodeURIComponent(seq)}`, { keep: false }),
  /** One page of the upcoming list; `after` is where the page before ended (null: the first page). */
  upcoming: (after: AfterCursor | null = null) =>
    api<Appointment[]>('GET', `${S}/upcoming${after ? `?${cursorQuery(after).slice(1)}` : ''}`),
  /**
   * What changed on the coming-up list since `seq` ("start" for a first `seq`). An older backend ignores `since` and
   * answers the first page (an array): then there are no deltas.
   */
  upcomingChanges: (since: string) =>
    api<UpcomingChanges | Appointment[]>('GET', `${S}/upcoming?since=${encodeURIComponent(since)}`, { keep: false }),
  /** One page of the history; `after` is the page before's `next` (null: the first page). */
  history: (from: string, to: string, after: AfterCursor | null = null) =>
    api<HistoryView>('GET', `${S}/history?from=${from}&to=${to}${cursorQuery(after)}`),

  start: (id: string, body: { code?: string; withoutCode?: boolean }) =>
    api<Appointment>('POST', `${S}/appointments/${id}/start`, { body }),
  noShow: (id: string) => api<Appointment>('POST', `${S}/appointments/${id}/no-show`),
  /** Done before the planned end: the rest of the barber's time is free. */
  finish: (id: string) => api<Appointment>('POST', `${S}/appointments/${id}/finish`),
  undoNoShow: (id: string) => api<Appointment>('POST', `${S}/appointments/${id}/undo-no-show`),
  /**
   * `customerSaidYes`: the salon asked, and the customer agreed. Needed when the customer chose a woman and this person isn't shown as
   * one (409 ASK_CUSTOMER_FIRST); sent only then, as an older backend refuses the field.
   */
  reassign: (id: string, staffId: string, customerSaidYes = false) =>
    api<Appointment>('POST', `${S}/appointments/${id}/reassign`, { body: { staffId, ...(customerSaidYes && { customerSaidYes }) } }),
  cancel: (id: string, reason: string) => api<Appointment>('POST', `${S}/appointments/${id}/cancel`, { body: { reason } }),
  /** The card "can't find your salon" is on the screen: the customer reads "Seen". */
  sawCantFind: (id: string) => api<void>('POST', `${S}/appointments/${id}/cant-find/seen`),
  /** The first answer counts: 409 ALREADY_ANSWERED {answer, answeredBy?}; the same one again by the same person is fine. */
  answerCantFind: (id: string, answer: CantFindAnswer) => api<CantFindCard>('POST', `${S}/appointments/${id}/cant-find/answer`, { body: { answer } }),

  /** Every active service's price for a walk-in starting now, with the salon's offer where one applies now. */
  /** Prices now, or at a time kept for later today (an offer may start or end in between). */
  walkInPrices: (at?: string) => api<WalkInPrice[]>('GET', `${S}/walk-ins/prices${at ? `?at=${encodeURIComponent(at)}` : ''}`),
  walkInOptions: (serviceIds: string[]) =>
    api<WalkInOption[]>('GET', `${S}/walk-ins/options?${serviceIds.map((s) => `services=${s}`).join('&')}`),
  /** "Booked by phone": who does all of these, each with the free quarter hours of that day (null: today). */
  phoneTimes: (serviceIds: string[], date: string | null) =>
    api<PhoneTimes>('GET', `${S}/walk-ins/times?${serviceIds.map((s) => `services=${s}`).join('&')}${date ? `&date=${date}` : ''}`),
  /**
   * expectedPricePaise: the total the screen showed; a different price now is 409 PRICE_CHANGED (nothing added).
   * startAt: keep this later time today for the customer (the barber's "free at"); the salon tells them the time.
   */
  addWalkIn: (
    key: string,
    body: {
      serviceIds: string[]
      staffId: string
      name: string | null
      expectedPricePaise?: number
      startAt?: string
      /** The customer's mobile number (10 digits), only when typed; whatsappOk only with it. */
      phone?: string
      /**
       * Only when the tick is shown (api.md 1.1): true ticked, false not ticked; left out, the number keeps what it had
       * at this salon.
       */
      whatsappOk?: boolean
      /** With whatsappOk true: the version of the tick's words on screen (WA_WORDS) */
      waWords?: string
      /** Both or neither, only with the phone and a yes under the current words (ticked now, or the number's yes) */
      birthdayMonth?: number
      birthdayDay?: number
      /** The missed online booking of this same customer: closed as "came late", its missed mark goes. */
      lateBookingId?: string
      /** Written down for somebody who phoned, at startAt on any day there is; needs a name, and never a WhatsApp yes. */
      byPhone?: true
    },
  ) => api<Appointment>('POST', `${S}/walk-ins`, { body, headers: { 'Idempotency-Key': key } }),
  /** The morning and evening day summaries: whether this person gets each. */
  summaries: () => api<{ morning: boolean; evening: boolean }>('GET', `${S}/summaries`),
  setSummaries: (body: { morning?: boolean; evening?: boolean }) =>
    api<{ morning: boolean; evening: boolean }>('PUT', `${S}/summaries`, { body }),

  conflicts: (staffId: string, from: string, to: string) =>
    api<Appointment[]>(
      'GET',
      `${S}/staff/${staffId}/blocks/conflicts?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),
  addBlock: (staffId: string, body: { type: 'BREAK' | 'LEAVE'; startAt: string; endAt: string }) =>
    api<Appointment>('POST', `${S}/staff/${staffId}/blocks`, { body }),
  removeBlock: (staffId: string, blockId: string) => api<void>('DELETE', `${S}/staff/${staffId}/blocks/${blockId}`),

  closures: () => api<ClosureView[]>('GET', `${S}/closures`),
  addClosure: (date: string) => api<ClosureView>('POST', `${S}/closures`, { body: { date } }),
  removeClosure: (id: string) => api<void>('DELETE', `${S}/closures/${id}`),

  pause: () => api<PauseView>('GET', `${S}/pause`),
  pauseUntil: (until: string | null) => api<PauseView>('POST', `${S}/pause`, { body: until ? { until } : {} }),
  resume: () => api<PauseView>('POST', `${S}/resume`),

  members: () => api<Member[]>('GET', `${S}/members`),
  setWalkInAccess: (userId: string, allowed: boolean) =>
    api<Member[]>('PUT', `${S}/members/${userId}/walk-in-access`, { body: { allowed } }),
}

/**
 * The day screen. Refreshed every 30 seconds while open, and on every return to the app: the first read of a date is the
 * whole day, every refresh after only what changed since (see dayBoard.ts). Only the date in view is held: opening
 * another date forgets the boards of dates no screen shows, so paging through days doesn't pile up whole days.
 */
/** The salon's closed days (festival holidays), as the Closed days screen reads them; only fetched when enabled. */
export function useClosures(enabled = true) {
  return useQuery({ queryKey: salonKeys.closures, queryFn: dayApi.closures, enabled })
}

export function useDay(date: string) {
  const qc = useQueryClient()
  const day = useQuery({
    queryKey: salonKeys.day(date),
    queryFn: () =>
      loadDay(date, qc.getQueryData<DayView>(salonKeys.day(date)), { full: dayApi.day, since: dayApi.dayChanges }),
    refetchInterval: 30_000,
  })
  // After useQuery's own effects (declared above), so the screen has already moved off the date it showed before
  useEffect(() => {
    qc.removeQueries({
      queryKey: salonKeys.days,
      predicate: (q) => q.queryKey[2] !== date && q.getObserversCount() === 0,
    })
  }, [qc, date])
  return day
}

/** Appointments per page of the upcoming list and the history (SalonDayService.UPCOMING_PAGE, HISTORY_PAGE). */
export const UPCOMING_PAGE = 100
export const HISTORY_PAGE = 100
/**
 * At most this many pages are loaded (500 upcoming bookings, 1,000 in the history). A refresh of a paged list asks
 * every loaded page again, one after the other (so the pages stay joined without gaps or repeats), so the cap keeps
 * the upcoming list's minute-by-minute refresh to at most 5 small calls, each answered 304 when its page is unchanged
 * (each page has its own ETag). Beyond the cap the screen says where to look instead.
 */
export const UPCOMING_MAX_PAGES = 5
export const HISTORY_MAX_PAGES = 10

/**
 * Online bookings to come, soonest first, 100 a page ("Show more"), each page kept with its keyset cursor. Before the
 * first page a `seq` is asked for (`since=start`), so nothing written while the pages load is missed; the list is then
 * kept up to date by `useUpcomingPoll` (deltas), not by asking every page again. A whole reload (`full: true`, or an
 * older backend without deltas) asks every loaded page again, each with its ETag (304 when unchanged).
 */
export function useUpcoming() {
  const qc = useQueryClient()
  const list = useInfiniteQuery({
    queryKey: salonKeys.upcoming,
    initialPageParam: null as AfterCursor | null,
    queryFn: async ({ pageParam }) => {
      if (pageParam === null) {
        const first = await dayApi.upcomingChanges('start')
        // The new seq counts only once every page of this load is in (see below); until then there is none, so a
        // load that fails leaves the next poll (or Try again) to load the pages again, not to ask a delta from a seq
        // whose list was never shown
        qc.setQueryData(salonKeys.upcomingSeq, null)
        qc.setQueryData<PendingSeq>(salonKeys.upcomingPendingSeq, { seq: Array.isArray(first) ? null : first.seq, at: Date.now() })
      }
      return pageOf(await dayApi.upcoming(pageParam), UPCOMING_PAGE)
    },
    getNextPageParam: (last: UpcomingPage, all: UpcomingPage[]) =>
      all.length >= UPCOMING_MAX_PAGES ? undefined : (last.next ?? undefined),
    // Kept fresh by the deltas below, not by reloading every page; the internet back: only when it was never read
    refetchOnWindowFocus: false,
    refetchOnReconnect: (q) => q.state.data === undefined,
  })
  // The load's pages all came (TanStack updates the data once, after the last page): its seq is the one to go on from
  useEffect(() => {
    const pending = qc.getQueryData<PendingSeq>(salonKeys.upcomingPendingSeq)
    if (!pending || list.isFetching || list.dataUpdatedAt < pending.at) return
    qc.setQueryData(salonKeys.upcomingSeq, pending.seq)
    qc.setQueryData(salonKeys.upcomingPendingSeq, null)
  }, [qc, list.dataUpdatedAt, list.isFetching])
  return list
}

/** A load's seq (`since=start`, null from an older backend) and when it was asked, until its pages are all in. */
interface PendingSeq {
  seq: string | null
  at: number
}

/**
 * The coming-up list's poll: every 60 seconds and on return to the app, only what changed since the last `seq`,
 * applied to the loaded pages (see upcomingList.ts). `full: true`, no `seq` (an older backend) or a list not loaded:
 * every loaded page is asked again. A failed poll keeps the list and its `seq`.
 */
export function useUpcomingPoll(enabled: boolean) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: salonKeys.upcomingPoll,
    queryFn: async () => {
      const seq = qc.getQueryData<string | null>(salonKeys.upcomingSeq)
      const reload = () => qc.refetchQueries({ queryKey: salonKeys.upcoming, exact: true })
      // A page read in flight ("Show more", a reload) was started with the pages as they are and puts them back when
      // it ends: a delta applied now would be lost with its seq already moved on, and a reload would cut it short.
      // Skip this tick (same seq next time).
      const loading = () => qc.isFetching({ queryKey: salonKeys.upcoming, exact: true }) > 0
      if (loading()) return Date.now()
      if (!seq) {
        await reload()
        return Date.now()
      }
      const answer = await dayApi.upcomingChanges(seq)
      if (Array.isArray(answer)) {
        qc.setQueryData(salonKeys.upcomingSeq, null)
        await reload()
      } else if (answer.full) {
        // The reload's first page asks for its own seq (since=start), which counts only once every page is in; if a
        // page fails there is no seq, so the next poll (or Try again) loads the pages again
        await reload()
      } else if (!loading()) {
        qc.setQueryData<{ pages: UpcomingPage[]; pageParams: unknown[] }>(salonKeys.upcoming, (data) =>
          data ? { ...data, pages: applyUpcoming(data.pages, answer) } : data,
        )
        qc.setQueryData(salonKeys.upcomingSeq, answer.seq)
      }
      return Date.now()
    },
    enabled,
    // Not when the screen opens (the pages were just read): every 60 seconds, and on every return to the app
    initialData: 0,
    initialDataUpdatedAt: () => Date.now(),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    retry: false,
  })
}

/**
 * After a change to the salon's day (an action here, or a message about a booking): only what it can affect is read
 * again. The day board in view asks for its delta; the coming-up list, when open, polls its delta once (not every
 * page); the history and the after-the-cap check are marked out of date and read when next shown. `also`: the other
 * queries the change touches (closed days, the setup).
 */
export function refreshSalonWork(qc: QueryClient, also: QueryKey[] = []) {
  for (const key of also) void qc.invalidateQueries({ queryKey: key })
  void qc.invalidateQueries({ queryKey: salonKeys.days })
  refreshDashboard(qc)
  void qc.invalidateQueries({ queryKey: ['salon', 'history'], refetchType: 'none' })
  void qc.invalidateQueries({ queryKey: ['salon', 'upcoming-after-cap'], refetchType: 'none' })
  const poll = qc.getQueryCache().find({ queryKey: salonKeys.upcomingPoll, exact: true })
  if (poll && poll.getObserversCount() > 0) void qc.refetchQueries({ queryKey: salonKeys.upcomingPoll, exact: true })
  else void qc.invalidateQueries({ queryKey: salonKeys.upcoming, exact: true, refetchType: 'none' })
}

/**
 * A barber's invitation was cancelled from Team's waiting list: his card and page stop saying "Invited" at once
 * (the barbers kept from before drop the phone), and the barbers are read again.
 */
export function forgetBarberInvite(qc: QueryClient, staffId: string) {
  qc.setQueryData<Staff[]>(salonKeys.staff, (list) => list?.map((s) => (s.id === staffId ? { ...s, invitedPhone: null } : s)))
  void qc.invalidateQueries({ queryKey: salonKeys.staff, refetchType: 'all' })
}

/**
 * The owner's own barber profile, if he has one: the one signed in with his phone (it keeps his sign-in while switched
 * off, and lets go of it only when removed).
 */
export function ownProfile(staff: Staff[] | undefined, phone: string | null): Staff | undefined {
  return phone === null ? undefined : staff?.find((s) => s.loginPhone === phone)
}

/**
 * Adds the owner as a barber. The barbers are read again whatever the answer, and this ends only once they are, so the
 * question or button can't show again in between; 409 ALREADY_A_BARBER (another tab, a double tap) counts as done.
 * Other errors are thrown.
 */
export async function addOwnerAsBarber(qc: QueryClient) {
  try {
    await setupApi.addMeAsBarber()
  } catch (e) {
    if (!isApiError(e, 'ALREADY_A_BARBER')) {
      await qc.refetchQueries({ queryKey: salonKeys.staff })
      throw e
    }
  }
  refreshSalonWork(qc, SETUP_KEYS.filter((k) => k !== salonKeys.staff))
  await qc.refetchQueries({ queryKey: salonKeys.staff })
}

/** The setup's queries (barbers, services, the price group they give, booking rules, who may add walk-ins): a setup change reads them again. */
export const SETUP_KEYS: QueryKey[] = [salonKeys.services, salonKeys.staff, salonKeys.settings, salonKeys.members, salonKeys.hours, salonKeys.walkInPrices, priceGroupKey]

/**
 * Whether anything comes after the capped coming-up list: the page after the last loaded booking, asked once (not
 * polled; again when the salon's data is refreshed), only to say yes or no. Without it the note at the cap would show
 * when exactly 500 bookings exist and nothing comes after.
 */
export function useMoreAfterCap(after: AfterCursor | null) {
  return useQuery({
    queryKey: ['salon', 'upcoming-after-cap', after?.afterStart ?? null, after?.afterId ?? null],
    queryFn: () => dayApi.upcoming(after),
    enabled: after !== null,
    select: (page: Appointment[]) => page.length > 0,
  })
}

/**
 * The history of a range of days, latest first, 100 a page with the backend's `next`. The totals are on every page
 * (the screen takes them from the first). Not polled: re-read on return to the app once a minute old.
 */
export function useHistory(from: string, to: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: salonKeys.history(from, to),
    initialPageParam: null as AfterCursor | null,
    queryFn: ({ pageParam }) => dayApi.history(from, to, pageParam),
    getNextPageParam: (last: HistoryView, all: HistoryView[]) =>
      all.length >= HISTORY_MAX_PAGES ? undefined : (last.next ?? undefined),
    enabled,
    staleTime: 60_000,
  })
}

export const usePause = () => useQuery({ queryKey: salonKeys.pause, queryFn: dayApi.pause })
