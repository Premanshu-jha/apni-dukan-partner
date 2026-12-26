import { QueryClient } from '@tanstack/react-query'
import { forgetThisPerson } from '../features/profile/signOut'
import { useSession } from '../store/session'
import { keepTyped, loadTyped } from './drafts'

const as = (id: string | null) => useSession.setState({ user: (id ? { id } : null) as never })

/** What was typed and not sent, on a phone the whole salon shares. */
describe('typed and not sent', () => {
  beforeEach(() => as('u1'))
  afterEach(() => {
    localStorage.clear()
    as(null)
  })

  it('is there again for the same person and salon only', () => {
    keepTyped('services', 's1', { price: '250' })
    expect(loadTyped('services', 's1')).toEqual({ price: '250' })
    expect(loadTyped('services', 's2')).toBeNull()
    as('u2')
    expect(loadTyped('services', 's1')).toBeNull()
    as(null)
    expect(loadTyped('services', 's1')).toBeNull()
  })

  it('is over once what it was about changed, or it was sent', () => {
    keepTyped('kind', 's1', 'BARBER', { brand: 'A' })
    expect(loadTyped('kind', 's1', { brand: null })).toBeNull()
    expect(loadTyped('kind', 's1', { brand: 'A' })).toBe('BARBER')
    keepTyped('kind', 's1', null)
    expect(loadTyped('kind', 's1', { brand: 'A' })).toBeNull()
  })

  it('goes at sign-out, and a screen still open then keeps nothing any more', () => {
    keepTyped('services', 's1', ['x'])
    as(null)
    forgetThisPerson(new QueryClient())
    keepTyped('services', 's1', ['y'])
    expect(Object.keys(localStorage).filter((k) => k.startsWith('adp.typed.'))).toEqual([])
    as('u1')
    expect(loadTyped('services', 's1')).toBeNull()
  })
})
