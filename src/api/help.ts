import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { HelpTicket, MyRequest, MyRequestDetail } from './types'

export const helpKeys = {
  mine: ['help', 'mine'] as const,
  /** Every open request of theirs (Write to us's picker). */
  open: ['help', 'open'] as const,
  one: (id: string) => ['help', 'one', id] as const,
}

/** "Need help": a support ticket from this partner (owner, helper or barber); support sees their salon with it. */
export const helpApi = {
  /** A new request; `about` is the screen it was written from (a key such as "salon/day"), or null. */
  ask: (message: string, subject?: string, fileIds: string[] = [], about: string | null = null) =>
    api<HelpTicket>('POST', '/api/v1/helpdesk/tickets', { body: { app: 'PARTNER', subject: subject?.trim() || null, message, fileIds, about } }),
  /** Every open request of theirs, newest first (up to 100), from any app, WhatsApp, email or our team. */
  openMine: (signal?: AbortSignal) => api<MyRequest[]>('GET', '/api/v1/helpdesk/tickets?open=true', { signal }),
  /** My requests, newest activity first (the latest 30). */
  mine: () => api<MyRequest[]>('GET', '/api/v1/helpdesk/tickets'),
  /** One of my requests with its messages. 404 when it isn't mine. A follow-up read passes `signal` (its own timeout). */
  one: (id: string, signal?: AbortSignal) =>
    api<MyRequestDetail>('GET', `/api/v1/helpdesk/tickets/${encodeURIComponent(id)}`, { signal }),
  /**
   * Adds to my request (2 to 5,000 characters, or none with files); it goes back to support, reopened if resolved.
   * 429 TOO_MANY_MESSAGES; 400 FILE_NOT_FOUND / 409 FILE_ALREADY_SENT for a file that must be added again.
   */
  /** `app`: which app the screen (`about`) is in, so support sees the right one (backend V116). */
  add: (id: string, message: string, fileIds: string[] = [], about: string | null = null) =>
    api<MyRequestDetail>('POST', `/api/v1/helpdesk/tickets/${encodeURIComponent(id)}/messages`, { body: { message, fileIds, about, app: 'PARTNER' } }),
}

/**
 * Write to us's picker: every open request, read when the form opens (never polled; again when the app comes back to
 * the front). The form doesn't wait for it longer than a moment (openRequests.CHECKING_MS).
 */
export function useOpenRequests(enabled: boolean) {
  return useQuery({ queryKey: helpKeys.open, queryFn: ({ signal }) => helpApi.openMine(signal), enabled, staleTime: 30_000 })
}

export function useMyRequests() {
  return useQuery({ queryKey: helpKeys.mine, queryFn: helpApi.mine })
}

/** How long the Help button's "Support replied" dot trusts what it has before a focus or app return reads again. */
export const REPLIED_STALE_MS = 2 * 60_000

/**
 * The same list as My requests (one cache entry, one request), for the Help button in every screen's header. Read once
 * when the app opens, then again only when the app comes back to the front (window focus, or the phone's app switcher)
 * after two minutes: never on a timer, and moving between screens never asks again (each screen's Help button
 * mounts a new observer, but refetchOnMount is off). Sending a question or a reply refreshes it (they invalidate
 * helpKeys.mine). `enabled` is false when nobody is signed in, or the profile isn't finished (the backend answers
 * PROFILE_INCOMPLETE then): no call at all.
 */
export function useRequestsForBadge(enabled: boolean) {
  return useQuery({
    queryKey: helpKeys.mine,
    queryFn: helpApi.mine,
    enabled,
    staleTime: REPLIED_STALE_MS,
    refetchOnMount: false,
    refetchOnWindowFocus: true,
    // A failed read just shows no dot; it is not worth retrying for a dot
    retry: false,
  })
}

/**
 * Re-read every 30 s while open and not resolved, so support's reply shows without leaving the page. A resolved one
 * isn't polled (thousands of open pages would otherwise keep asking); it is read again when you come back to the tab.
 * A tab in the background never polls.
 */
export function useMyRequest(id: string) {
  return useQuery({
    queryKey: helpKeys.one(id),
    queryFn: () => helpApi.one(id),
    refetchInterval: (q) => (q.state.data?.ticket.status === 'RESOLVED' ? false : 30_000),
    refetchIntervalInBackground: false,
  })
}

export function useAddToRequest(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ message, fileIds }: { message: string; fileIds: string[] }) => helpApi.add(id, message, fileIds),
    // A 30 s re-read started before the send must not land after it and hide the message just sent
    onMutate: () => qc.cancelQueries({ queryKey: helpKeys.one(id) }),
    onSuccess: (detail) => {
      void qc.cancelQueries({ queryKey: helpKeys.one(id) })
      qc.setQueryData(helpKeys.one(id), detail)
      void qc.invalidateQueries({ queryKey: helpKeys.mine })
      void qc.invalidateQueries({ queryKey: helpKeys.open })
    },
  })
}
