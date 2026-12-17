import type { Answer, Caller, Fail, GrowProPart, Json } from './types'

/**
 * Stream A (Sana owns this file): the walk-in WhatsApp tick and number state, birthdays, the month's count (api.md §1,
 * §7). POST /salon/walk-ins itself stays in MockApi (its new fields whatsappOk, waWords, birthdayMonth, birthdayDay are
 * added there, and to its list of the fields it takes).
 *
 * Endpoints: POST /salon/walk-ins/number; GET /salon/customers/{id}/whatsapp; PUT and DELETE
 * /salon/customers/{id}/birthday; GET /salon/whatsapp/month.
 */
export class WalkInsMock implements GrowProPart {
  /** This month's WhatsApp count (cap: Grow and trial 150, Pro 300, Start 0) */
  used = 0

  async handle(_p: string, _method: string, _url: URL, _body: Json | undefined, _me: Caller, _ok: Answer, _fail: Fail): Promise<boolean> {
    return false
  }
}
