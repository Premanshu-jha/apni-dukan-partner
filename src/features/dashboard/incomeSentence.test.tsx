import { act, render } from '@testing-library/react'
import { fakeAnimations } from '../../components/motion/fakeAnimations'
import { WithAmount } from './Dashboard'

/** The income sentence, whose amount rolls: one real text in every language's own order. */
const words = import.meta.glob<{ default: Record<string, string> }>('../../i18n/*/{dash,year}.json', { eager: true })
const sentences = Object.entries(words).flatMap(([file, m]) => {
  const lang = /i18n\/(\w+)\//.exec(file)![1]
  return ['incomeMore', 'incomeLess', 'incomeThisMonth', 'so'].flatMap((k) => (m.default[k]?.includes('{amount}') ? [[lang, k, m.default[k]] as const] : []))
})
const fill = (s: string, amount: string) => s.replace('{amount}', amount).replace('{diff}', '2,650').replace('{year}', '2026')

let fake: ReturnType<typeof fakeAnimations>
beforeEach(() => {
  vi.useFakeTimers()
  fake = fakeAnimations()
})
afterEach(() => {
  fake.restore()
  vi.useRealTimers()
})

it('has every language and sentence', () => expect(sentences).toHaveLength(24))

it.each(sentences)('%s %s: the whole sentence as text, the ₹ with its amount', (_lang, _key, text) => {
  const say = (paise: number, of = '2026-12') => <p><WithAmount of={of} paise={paise} say={(a) => fill(text, a)} /></p>
  const { container, rerender } = render(say(1_845_000))
  expect(container.textContent).toBe(fill(text, '18,450'))
  expect(container.querySelector('[data-amount]')).toHaveTextContent('₹18,450')
  expect(fake.ran).toHaveLength(0)
  rerender(say(1_875_000))
  // One digit rolls, and the text is the new one at once, once
  expect(container.querySelectorAll('.m-window')).toHaveLength(1)
  expect(container.textContent).toBe(fill(text, '18,750'))
  act(() => void vi.advanceTimersByTime(300))
  expect(container.querySelector('.m-window')).toBeNull()
  // Another month's number isn't a changed one
  fake.ran.length = 0
  rerender(say(4_960_000, '2026-11'))
  expect(container.textContent).toBe(fill(text, '49,600'))
  expect(fake.ran).toHaveLength(0)
})
