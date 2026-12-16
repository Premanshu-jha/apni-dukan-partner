import { nextAfterSignIn } from '../features/auth/flow'
import { missingSteps, useSession } from './session'
import { RESUME_KEY } from '../lib/resumeKey'

const base = { id: 'u', phone: '9848012345', admin: false }

describe('missingSteps', () => {
  it('asks for email first and name last', () => {
    expect(missingSteps({ ...base, name: null, email: null, emailVerified: false })).toEqual(['email', 'name'])
  })
  it('counts an unverified email as missing', () => {
    expect(missingSteps({ ...base, name: 'Riya', email: 'r@x.in', emailVerified: false })).toEqual(['email'])
  })
  it('is empty once everything is done', () => {
    expect(missingSteps({ ...base, name: 'Riya', email: 'r@x.in', emailVerified: true })).toEqual([])
  })
})

describe('agreeing to the privacy policy', () => {
  const policy = { consentNeeded: true, policyVersion: '2026-12-03' }
  it('comes first, before the email and the name, for a new account', () => {
    const user = { ...base, name: null, email: null, emailVerified: false, ...policy }
    expect(missingSteps(user)).toEqual(['agree', 'email', 'name'])
    expect(nextAfterSignIn(user)).toBe('/welcome/agree')
  })
  it('is asked again of someone with everything done when the policy changed, and never again once agreed', () => {
    const user = { ...base, name: 'Riya', email: 'r@x.in', emailVerified: true, ...policy }
    expect(missingSteps(user)).toEqual(['agree'])
    expect(missingSteps({ ...user, consentNeeded: false })).toEqual([])
    // An older backend (no consentNeeded): nothing to ask
    expect(missingSteps({ ...base, name: 'Riya', email: 'r@x.in', emailVerified: true })).toEqual([])
  })
})

describe('signing out', () => {
  it('forgets the screen to come back to after an update (it may name a customer they searched for)', () => {
    localStorage.setItem(RESUME_KEY, JSON.stringify({ path: '/salon/customers?q=Raju', at: Date.now() }))
    useSession.getState().signOut()
    expect(localStorage.getItem(RESUME_KEY)).toBeNull()
  })
})
