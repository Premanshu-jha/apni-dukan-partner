/**
 * Loyalty's row on the Salon tab (H04): its sub line, the salon's rule (`loyalty.rule`). Null when the row isn't
 * shown ({@code shown}: the plan and role have Loyalty).
 * Stream C (Megha) owns this file: the rule comes from GET /salon/loyalty; until then the row says "…".
 */
export function useLoyaltyRow(shown: boolean): { sub: string } | null {
  if (!shown) return null
  return { sub: '…' }
}
