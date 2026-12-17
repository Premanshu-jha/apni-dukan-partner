import { ProMock } from './proMock'
import { RosterMock } from './rosterMock'
import type { Answer, Caller, Fail, Json } from './types'
import { WalkInsMock } from './walkInsMock'

export type { Caller, PlanName } from './types'

/**
 * The Grow and Pro endpoints of the fake backend (owner: Kavya): one part per stream, each in its own file, so the
 * three are built side by side without touching the same lines. MockApi asks them first for every salon call; a part
 * answers what it knows and leaves the rest.
 */
export class GrowProMock {
  walkIns = new WalkInsMock()
  roster = new RosterMock()
  pro = new ProMock()

  /** Answered by one of the parts (true), or left to MockApi (false). */
  async handle(p: string, method: string, url: URL, body: Json | undefined, me: Caller, ok: Answer, fail: Fail): Promise<boolean> {
    for (const part of [this.walkIns, this.roster, this.pro]) {
      if (await part.handle(p, method, url, body, me, ok, fail)) return true
    }
    return false
  }
}
