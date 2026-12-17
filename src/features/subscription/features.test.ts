import { featurePlan, planHas, sees } from './features'

describe('which plan and role sees a Grow or Pro feature (api.md §8)', () => {
  it('Grow features on Grow and Pro (the trial is Grow), never on Start or before the plan is known', () => {
    for (const f of ['WHATSAPP', 'OWN_GAP', 'BARBERS_WEEK', 'ANSWER_LEAVE', 'ASK_LEAVE'] as const) {
      expect(featurePlan(f)).toBe('GROW')
      expect(planHas('GROW', f)).toBe(true)
      expect(planHas('PRO', f)).toBe(true)
      expect(planHas('START', f)).toBe(false)
      expect(planHas(null, f)).toBe(false)
    }
  })

  it('Pro features only on Pro', () => {
    for (const f of ['LOYALTY', 'LOYALTY_COUNTER', 'LOYALTY_EDIT', 'OFFER_RESULT', 'WEEK_SUMMARY', 'PRO_HELP'] as const) {
      expect(planHas('PRO', f)).toBe(true)
      expect(planHas('GROW', f)).toBe(false)
      expect(planHas('START', f)).toBe(false)
    }
  })

  it('by role, as the table: owner, helper, barber', () => {
    expect(['OWNER', 'HELPER', 'BARBER'].map((r) => sees('GROW', r as 'OWNER', 'BARBERS_WEEK'))).toEqual([true, true, false])
    expect(['OWNER', 'HELPER', 'BARBER'].map((r) => sees('GROW', r as 'OWNER', 'ANSWER_LEAVE'))).toEqual([true, false, false])
    expect(['OWNER', 'HELPER', 'BARBER'].map((r) => sees('GROW', r as 'OWNER', 'ASK_LEAVE'))).toEqual([false, false, true])
    expect(['OWNER', 'HELPER', 'BARBER'].map((r) => sees('GROW', r as 'OWNER', 'WHATSAPP'))).toEqual([true, true, true])
    expect(['OWNER', 'HELPER', 'BARBER'].map((r) => sees('PRO', r as 'OWNER', 'LOYALTY'))).toEqual([true, true, false])
    expect(['OWNER', 'HELPER', 'BARBER'].map((r) => sees('PRO', r as 'OWNER', 'LOYALTY_EDIT'))).toEqual([true, false, false])
    expect(['OWNER', 'HELPER', 'BARBER'].map((r) => sees('PRO', r as 'OWNER', 'LOYALTY_COUNTER'))).toEqual([true, true, true])
    expect(['OWNER', 'HELPER', 'BARBER'].map((r) => sees('PRO', r as 'OWNER', 'OFFER_RESULT'))).toEqual([true, true, false])
    expect(['OWNER', 'HELPER', 'BARBER'].map((r) => sees('PRO', r as 'OWNER', 'WEEK_SUMMARY'))).toEqual([true, false, false])
    expect(['OWNER', 'HELPER', 'BARBER'].map((r) => sees('PRO', r as 'OWNER', 'PRO_HELP'))).toEqual([true, false, false])
  })
})
