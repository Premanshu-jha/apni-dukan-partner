import { useQuery } from '@tanstack/react-query'
import { isApiError } from './errors'
import { walkInPricing } from './pro'
import { salonKeys } from './salon'
import { useShop } from './shop'

/**
 * Whether this person may add walk-ins: the owner always, others once the owner turned it on. No answer of the backend
 * says it for oneself, so its refusal of the walk-in prices does (403 WALK_INS_NOT_ALLOWED; the same read New walk-in
 * starts with, so an allowed person's prices are there already). Not known yet: no. Read again every minute while
 * refused: the owner may be turning it on right now. Any other failure doesn't take the button away: the backend has
 * the final say.
 */
export function useMayAddWalkIns(): boolean {
  const owner = useShop().myRole === 'OWNER'
  const prices = useQuery({
    queryKey: [...salonKeys.walkInPrices, 'now', ''],
    queryFn: () => walkInPricing(null, undefined),
    enabled: !owner,
    staleTime: 60_000,
    retry: false,
    refetchInterval: (q) => (q.state.error ? 60_000 : false),
  })
  if (owner) return true
  if (prices.isError) return !isApiError(prices.error, 'WALK_INS_NOT_ALLOWED')
  return prices.data !== undefined
}
