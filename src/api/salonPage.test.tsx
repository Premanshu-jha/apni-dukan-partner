import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { pageApi, useSalonPage, type PageView } from './salonPage'

/** Words can wait a day for a person, and Today is open all day: only the page's own screens keep asking. */
describe('the salon\u2019s page while its words are being checked', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
  it.each([
    ['Today, the Salon tab', false, 1],
    ['the page\u2019s own screens', true, 5],
  ])('%s: asked in a minute', async (_where, watch, times) => {
    vi.useFakeTimers()
    const get = vi.spyOn(pageApi, 'get').mockResolvedValue({ newWords: { words: 'x', state: 'CHECKING', reason: null, waitsForApproval: false } } as PageView)
    const qc = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    renderHook(() => useSalonPage(true, watch), { wrapper })
    await vi.advanceTimersByTimeAsync(61_000)
    expect(get).toHaveBeenCalledTimes(times)
    qc.clear()
  })
})
