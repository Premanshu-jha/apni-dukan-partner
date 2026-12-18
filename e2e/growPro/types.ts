/**
 * The shared shapes of the Grow and Pro fake backend (owner: Kavya). Each stream answers its own endpoints in its own
 * file, as backend feat/grow-pro docs/grow-pro/api.md says (paths, fields, codes, who may, which plan).
 */
export type Json = Record<string, unknown>
export type Answer = (status: number, json?: unknown) => Promise<void>
export type Fail = (status: number, code: string, message: string, details?: Json) => Promise<void>
export type PlanName = 'START' | 'GROW' | 'PRO'
export type Role = 'OWNER' | 'HELPER' | 'BARBER'

/** Who asks, and the salon's plan in effect, as MockApi knows them at the call. */
export interface Caller {
  userId: string
  role: Role
  /** The barber's own staff id (a barber with his own sign-in), else null */
  staffId: string | null
  /** May add walk-ins (owner; a helper or barber given walk-in access) */
  walkIns: boolean
  /** The plan in effect (MockApi.plansView().plan: the trial is PRO) */
  plan: PlanName
  /** In the free trial: Pro's features with Grow's WhatsApp cap (150; decided 18 Dec) */
  trial?: boolean
  shopName: string
}

/** A stream's part: answers a call it knows (true), or leaves it (false) for the next part and MockApi. */
export interface GrowProPart {
  handle(p: string, method: string, url: URL, body: Json | undefined, me: Caller, ok: Answer, fail: Fail): Promise<boolean>
}

/** Whether {@code plan} has what {@code need} brings (Plan.includes). */
export function includes(plan: PlanName, need: PlanName): boolean {
  const order: PlanName[] = ['START', 'GROW', 'PRO']
  return order.indexOf(plan) >= order.indexOf(need)
}

/** api.md §0: a write that needs a higher plan. */
export function planFeature(fail: Fail): Promise<void> {
  return fail(409, 'PLAN_FEATURE', 'This is part of Clozest Grow and Pro.')
}
