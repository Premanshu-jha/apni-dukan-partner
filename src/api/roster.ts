import { keepPreviousData, useQuery, type QueryClient } from '@tanstack/react-query'
import { api } from './client'

/**
 * Barbers' week and leave requests (Grow and Pro): backend feat/grow-pro docs/grow-pro/api.md §3. Stream B (Varun).
 * Only the fields the backend lists are sent (it refuses unknown ones).
 */

/** A barber's line on one day (api.md 3.1). */
export interface WeekBarber {
  staffId: string
  name: string
  /** His hours that day; [] when off; null in a past week (weekly hours keep no history) */
  hours: Array<{ from: string; to: string }> | null
  /** Off by his weekly hours; null in a past week (who was off isn't kept) */
  off: boolean | null
  leave: boolean
  breaks: number
}

export interface WeekDay {
  day: string
  closed: boolean
  closedReason: 'WEEKLY_OFF' | 'HOLIDAY' | null
  barbers: WeekBarber[]
}

export type Weekday = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY'

export type LeaveStatus = 'WAITING' | 'APPROVED' | 'DECLINED' | 'TAKEN_BACK' | 'LAPSED' | 'CLOSED'

/** A leave request (api.md 3.2). */
export interface LeaveRequest {
  id: string
  staffId: string
  name: string
  from: string
  to: string
  days: number
  status: LeaveStatus
  askedAt: string
  decidedAt: string | null
}

/** GET /salon/week (api.md 3.1). */
export interface WeekView {
  monday: string
  sunday: string
  earliestMonday: string
  latestMonday: string
  past: boolean
  days: WeekDay[]
  /** The Dashboard's busiest time, only when fewer than all barbers work then; else null */
  busy: { day: Weekday; from: string; to: string; working: number; total: number } | null
  /** The waiting leave requests, oldest first */
  requests: LeaveRequest[]
}

const S = '/api/v1/salon'

export const rosterKeys = {
  /** Every week (a prefix: an answered request or a new leave marks them all) */
  weeks: ['salon', 'week'] as const,
  /** One week: its Monday, or this week ("this:" and this week's Monday, so midnight on Sunday makes a new key) */
  week: (monday: string | null, thisMonday: string) => ['salon', 'week', monday ?? `this:${thisMonday}`] as const,
  /** The barber's own latest request */
  mine: ['salon', 'leave-requests', 'mine'] as const,
}

export const rosterApi = {
  /** This week when {@code monday} is null (the backend's this week, from Monday 00:00 India time) */
  week: (monday: string | null) => api<WeekView>('GET', `${S}/week${monday ? `?monday=${monday}` : ''}`),
  mine: () => api<LeaveRequest | null>('GET', `${S}/leave-requests/mine`),
  ask: (from: string, to: string) => api<LeaveRequest>('POST', `${S}/leave-requests`, { body: { from, to } }),
  takeBack: (id: string) => api<void>('DELETE', `${S}/leave-requests/${encodeURIComponent(id)}`),
  approve: (id: string) => api<LeaveRequest>('POST', `${S}/leave-requests/${encodeURIComponent(id)}/approve`),
  decline: (id: string) => api<LeaveRequest>('POST', `${S}/leave-requests/${encodeURIComponent(id)}/decline`),
}

/**
 * One week of Barbers' week. The week shown stays while the next one loads (‹ › don't blank the screen); read again
 * each time the screen opens, so a break or leave added on Today shows when coming back.
 */
export function useWeek(monday: string | null, thisMonday: string, enabled = true) {
  return useQuery({
    queryKey: rosterKeys.week(monday, thisMonday),
    queryFn: () => rosterApi.week(monday),
    enabled,
    placeholderData: keepPreviousData,
    refetchInterval: 5 * 60_000,
  })
}

/** The barber's latest leave request (null: none yet). */
export function useMyLeaveRequest(enabled = true) {
  return useQuery({ queryKey: rosterKeys.mine, queryFn: rosterApi.mine, enabled, staleTime: 30_000 })
}

/** A request was answered, asked or taken back: every week and the barber's own request are read again. */
export function refreshLeave(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: rosterKeys.weeks })
  void qc.invalidateQueries({ queryKey: rosterKeys.mine })
}
