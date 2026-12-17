import type { Answer, Caller, Fail, GrowProPart, Json } from './types'

/**
 * Stream C (Megha owns this file): loyalty, the offer result, the Monday summary choice, priority support (api.md §4,
 * §5, §6).
 *
 * Endpoints: GET and PUT /salon/loyalty; GET /salon/loyalty/rewards; POST /salon/loyalty/number; GET
 * /salon/offers/{id}/result; `weekly` in GET and PUT /salon/summaries (in MockApi's own summaries handler); GET and
 * POST /help/callback.
 */
export class ProMock implements GrowProPart {
  /** The loyalty rule (from the day the salon is on Pro): every 6th visit 50% off */
  loyalty: Json = { every: 6, percent: 50 }

  async handle(_p: string, _method: string, _url: URL, _body: Json | undefined, _me: Caller, _ok: Answer, _fail: Fail): Promise<boolean> {
    return false
  }
}
