import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { isApiError, retryBusy, retryDelay } from './errors'

/** "Which number can customers call?" (GET /salon/public-number), the owner's only, from the first save of the salon on. */
export interface PublicNumber {
  /** Never said, or what was said was never confirmed */
  needsAnswer: boolean
  sameAsSignIn: boolean
  /** The one chosen, confirmed; null: none yet */
  number: string | null
  landline: boolean
  /** Wanted instead, not confirmed yet; customers see `number` until then. A landline: our team calls it once */
  waiting: { number: string; landline: boolean } | null
  /** Our team called the landline and it wasn't the salon's */
  refused: boolean
  signInNumber: string
  /** Customers see it: chosen, and the policy that says so agreed to */
  shown: boolean
  /** New online bookings, as far as the number goes. STOP_ON_A_DAY: on, but from `stopsOn` not without one. STOPPED: off until one shows */
  bookings: 'ON' | 'STOP_ON_A_DAY' | 'STOPPED'
  /** The first day without them, India's (yyyy-MM-dd) */
  stopsOn: string | null
  /** She wrote to us that she wants none, and our team took it off: not asked again; choosing one ends it (missing from an older backend) */
  takenBack?: boolean
}

export const numberKey = ['salon', 'public-number'] as const
const N = '/api/v1/salon/public-number'

export const numberApi = {
  /** null: a backend from before the question, where nothing is asked. */
  get: async (): Promise<PublicNumber | null> => {
    try {
      return await api<PublicNumber>('GET', N)
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null
      throw e
    }
  },
  same: () => api<PublicNumber>('PUT', N, { body: { sameAsSignIn: true } }),
  /** A mobile gets a code by SMS (again when sent again). 400 INVALID_PHONE; 429 TOO_MANY_CODES with Retry-After. */
  other: (number: string, landline: boolean) => api<PublicNumber>('PUT', N, { body: { number, landline } }),
  confirm: (code: string) => api<PublicNumber>('POST', `${N}/confirm`, { body: { code } }),
}

export function usePublicNumber(enabled = true) {
  return useQuery({ queryKey: numberKey, queryFn: numberApi.get, enabled, retry: retryBusy, retryDelay, staleTime: 60_000 })
}
