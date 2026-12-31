import { useSession } from '../store/session'
import { ring, silence, stopRinging } from './ring'

/** A fake Android app with the Ring plugin (RingPlugin.java), and a web page that can vibrate. */
const fake = vi.hoisted(() => ({ native: true, plugin: true, answer: 'done' as 'done' | 'rejects' | 'late' | 'throws', calls: [] as string[], refuse: () => {} }))

vi.mock('./platform', () => ({ isApp: () => fake.native }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isPluginAvailable: (name: string) => fake.plugin && name === 'Ring' },
  registerPlugin: () => ({
    ring: (...given: unknown[]) => {
      fake.calls.push(`ring${given.length ? JSON.stringify(given) : ''}`)
      if (fake.answer === 'throws') throw new Error('no bridge')
      if (fake.answer === 'late') return new Promise((_, no) => (fake.refuse = () => no(new Error('No vibrator'))))
      return fake.answer === 'rejects' ? Promise.reject(new Error('No vibrator')) : Promise.resolve()
    },
    stop: () => {
      fake.calls.push('stop')
      return Promise.reject(new Error('UNIMPLEMENTED'))
    },
  }),
}))

const KIRAN = { title: "Kiran can't find your salon", path: '/salon/day' }
const BUZZ = [300, 150, 300, 150, 300]
const web = vi.fn()

beforeEach(() => {
  Object.assign(fake, { native: true, plugin: true, answer: 'done', calls: [] })
  web.mockReset()
  Object.defineProperty(navigator, 'vibrate', { value: web, configurable: true })
  useSession.setState({ user: { id: 'u1' } as never })
})
afterEach(() => silence())

describe('the buzz of "can\'t find your salon"', () => {
  it('in the app: by Android itself, once, with nothing passed in; the web page\'s own isn\'t used too', async () => {
    ring(KIRAN)
    await Promise.resolve()
    expect(fake.calls).toEqual(['ring'])
    expect(web).not.toHaveBeenCalled()
  })

  it.each(['website', 'older app'] as const)('%s: the web page\'s way, as before', (where) => {
    if (where === 'website') fake.native = false
    else fake.plugin = false
    ring(KIRAN)
    expect(fake.calls).toEqual([])
    expect(web.mock.calls).toEqual([[BUZZ]])
  })

  it.each(['rejects', 'throws'] as const)('Android %s: the web page\'s way', async (answer) => {
    fake.answer = answer
    expect(() => ring(KIRAN)).not.toThrow()
    await vi.waitFor(() => expect(web.mock.calls).toEqual([[BUZZ]]))
  })

  it('silenced at sign-out: both stop, and a refusal that comes later buzzes nothing', async () => {
    fake.answer = 'late'
    ring(KIRAN)
    silence()
    expect(fake.calls).toEqual(['ring', 'stop'])
    expect(web.mock.calls).toEqual([[0]])
    fake.refuse()
    await new Promise((r) => setTimeout(r))
    expect(web.mock.calls).toEqual([[0]])
  })

  it('the bar tapped, or its card in sight at once: the buzz goes on to its end, as its tones do', () => {
    ring(KIRAN)
    stopRinging()
    expect(fake.calls).toEqual(['ring'])
  })
})
