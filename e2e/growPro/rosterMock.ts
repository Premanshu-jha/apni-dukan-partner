import type { Answer, Caller, Fail, GrowProPart, Json } from './types'

/**
 * Stream B (Varun owns this file): Barbers' week and leave requests (api.md §3).
 *
 * Endpoints: GET /salon/week?monday=; POST /salon/leave-requests; GET /salon/leave-requests/mine; DELETE
 * /salon/leave-requests/{id}; POST /salon/leave-requests/{id}/approve and /decline. Messages SALON_LEAVE_REQUESTED,
 * SALON_LEAVE_APPROVED, SALON_LEAVE_DECLINED, SALON_LEAVE_CLOSED go to MockApi's inbox.
 */
export class RosterMock implements GrowProPart {
  /** Leave requests, oldest first (status WAITING, APPROVED, DECLINED, TAKEN_BACK, LAPSED, CLOSED) */
  requests: Json[] = []

  async handle(_p: string, _method: string, _url: URL, _body: Json | undefined, _me: Caller, _ok: Answer, _fail: Fail): Promise<boolean> {
    return false
  }
}
