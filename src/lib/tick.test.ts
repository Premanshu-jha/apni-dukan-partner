import { tick } from './tick'
import { ring, silence, stopRinging } from './ring'
import { useSession } from '../store/session'

/** A fake Android app with the Tick plugin (TickPlugin.java). */
const fake = vi.hoisted(() => ({ native: true, plugin: true, reduced: false, answer: 'done' as 'done' | 'rejects' | 'throws', ticks: 0 }))

vi.mock('./platform', () => ({ isApp: () => fake.native }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isPluginAvailable: (name: string) => fake.plugin && name === 'Tick' },
  registerPlugin: () => ({
    tick: () => {
      fake.ticks++
      if (fake.answer === 'throws') throw new Error('no bridge')
      return fake.answer === 'rejects' ? Promise.reject(new Error('UNIMPLEMENTED')) : Promise.resolve()
    },
  }),
}))

beforeEach(() => {
  Object.assign(fake, { native: true, plugin: true, reduced: false, answer: 'done', ticks: 0 })
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: fake.reduced && query === '(prefers-reduced-motion: reduce)' }))
})
afterEach(() => vi.unstubAllGlobals())

describe('one light tick', () => {
  it('in the app: one per call', () => {
    tick()
    expect(fake.ticks).toBe(1)
    tick()
    expect(fake.ticks).toBe(2)
  })

  it('nothing on the website, nor in an older app without the plugin', () => {
    fake.native = false
    tick()
    fake.native = true
    fake.plugin = false
    tick()
    expect(fake.ticks).toBe(0)
  })

  it('nothing with "Remove animations" on, read at every tick', () => {
    fake.reduced = true
    tick()
    expect(fake.ticks).toBe(0)
    fake.reduced = false
    tick()
    expect(fake.ticks).toBe(1)
    fake.reduced = true
    tick()
    expect(fake.ticks).toBe(1)
  })

  it('a web view that can\'t say whether motion is reduced still ticks', () => {
    vi.stubGlobal('matchMedia', undefined)
    tick()
    expect(fake.ticks).toBe(1)
  })

  // A rejection nobody catches fails the whole test run
  it.each(['rejects', 'throws'] as const)('the plugin %s: the screen notices nothing', async (answer) => {
    fake.answer = answer
    expect(() => tick()).not.toThrow()
    await Promise.resolve()
    expect(fake.ticks).toBe(1)
  })
})

describe('while the app rings for a customer who can\'t find the salon', () => {
  const KIRAN = { title: "Kiran can't find your salon", path: '/salon/day' }
  beforeEach(() => {
    vi.useFakeTimers()
    useSession.setState({ user: { id: 'u1' } as never })
  })
  afterEach(() => {
    silence()
    vi.useRealTimers()
  })

  it('no tick until its sound and buzz have ended, then ticks again though the bar still stands', () => {
    ring(KIRAN)
    tick()
    vi.advanceTimersByTime(1_800) // the last tone ends
    tick()
    expect(fake.ticks).toBe(0)
    vi.advanceTimersByTime(200)
    tick()
    expect(fake.ticks).toBe(1)
  })

  it('the bar closed at once: it still sounds, so still no tick', () => {
    ring(KIRAN)
    stopRinging()
    tick()
    expect(fake.ticks).toBe(0)
  })

  it('a second customer during the first ring: counted from the second', () => {
    ring(KIRAN)
    vi.advanceTimersByTime(1_500)
    ring({ ...KIRAN, title: "Arjun can't find your salon" })
    vi.advanceTimersByTime(1_500)
    tick()
    expect(fake.ticks).toBe(0)
    vi.advanceTimersByTime(500)
    tick()
    expect(fake.ticks).toBe(1)
  })

  it('silenced at sign-out: ticks again at once; a message with nobody signed in rings nothing and holds nothing back', () => {
    ring(KIRAN)
    silence()
    tick()
    expect(fake.ticks).toBe(1)
    useSession.setState({ user: null })
    ring(KIRAN)
    tick()
    expect(fake.ticks).toBe(2)
  })

  it('the phone\'s clock set back during a ring changes nothing', () => {
    ring(KIRAN)
    vi.setSystemTime(Date.now() - 3_600_000)
    vi.advanceTimersByTime(2_000)
    tick()
    expect(fake.ticks).toBe(1)
  })
})
