import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { ShopContext, shopKeys } from '../api/shop'
import type { Shop } from '../api/types'
import { fakeAnimations } from './motion/fakeAnimations'
import { SAVE, STEP_BACK } from './movements'
import { OutOfSight } from './sheetState'
import { Button, Sheet } from './ui'
import { useOneAtATime, useSavedTick } from './useSavedTick'
import { useStepBack } from './useStepBack'

let fake: ReturnType<typeof fakeAnimations>
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
beforeEach(() => {
  vi.useFakeTimers()
  fake = fakeAnimations()
})
afterEach(() => {
  fake.restore()
  vi.useRealTimers()
})

describe('useStepBack, for screens a salon and a kirana share', () => {
  const at = (type: Shop['type'] | null, kept: Shop['type'] | null = null) => {
    const qc = new QueryClient()
    if (kept) qc.setQueryData(shopKeys.mine, { type: kept })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={['/more']}>
        <QueryClientProvider client={qc}>
          <ShopContext.Provider value={type && ({ type } as Shop)}>{children}</ShopContext.Provider>
        </QueryClientProvider>
      </MemoryRouter>
    )
    return renderHook(() => useStepBack(), { wrapper }).result.current
  }
  it('a salon’s and nobody’s step back; a kirana’s never does, also outside the shop’s gate', () => {
    expect(at('SALON')).toBe(STEP_BACK)
    expect(at(null)).toBe(STEP_BACK)
    expect(at('KIRANA')).toBeUndefined()
    expect(at(null, 'KIRANA')).toBeUndefined()
  })
})

describe('a sheet of a screen kept out of sight', () => {
  const app = (away: boolean) => (
    <MemoryRouter>
      <OutOfSight.Provider value={away}>
        <div data-screen inert={away}>
          <Sheet open title="Reason" onClose={() => {}} stepBack={STEP_BACK} help={false}>
            <input aria-label="Why" />
          </Sheet>
        </div>
      </OutOfSight.Provider>
    </MemoryRouter>
  )
  it('is inert though it is drawn outside it, leaves nothing on the page, and is there again with what was typed', async () => {
    const { rerender } = render(app(false))
    fireEvent.change(screen.getByLabelText('Why'), { target: { value: 'Unwell' } })
    await pass(600)
    const dialog = screen.getByRole('dialog')
    expect(document.body.style.height).not.toBe('')
    rerender(app(true))
    await pass(0)
    expect(dialog.closest('[inert]')).not.toBeNull()
    expect(document.querySelector('[data-leaving]')).toBeNull()
    expect([document.body.style.height, document.querySelectorAll('[data-gap]').length]).toEqual(['', 0])
    rerender(app(false))
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(dialog.closest('[inert]')).toBeNull()
    expect(screen.getByLabelText('Why')).toHaveValue('Unwell')
    expect(document.querySelector<HTMLElement>('[data-screen]')!.style.transform).toBe('scale(0.96)')
  })
})

describe('"Saved." on the button', () => {
  /** A form whose answer comes when the test says; `goes`: its button is only there for a change. */
  function Form({ send, goes = false }: { send: () => Promise<void>; goes?: boolean }) {
    const [kept, setKept] = useState('a')
    const [typed, setTyped] = useState('a')
    const [busy, setBusy] = useState(false)
    const changed = typed !== kept
    const tick = useSavedTick(typed, changed, goes)
    const one = useOneAtATime()
    const save = async () => {
      if (!one.start()) return
      tick.over()
      setBusy(true)
      try {
        await send()
        setKept(typed)
        tick.show(typed)
      } catch {
        /* its words are the screen's own */
      } finally {
        one.end()
        setBusy(false)
      }
    }
    return (
      <>
        <input aria-label="Name" value={typed} onChange={(e) => setTyped(e.target.value)} />
        {(!goes || changed || tick.done) && <Button busy={busy} progress={tick.progress} onClick={() => void save()}>Save</Button>}
      </>
    )
  }
  const type = (value: string) => fireEvent.change(screen.getByLabelText('Name'), { target: { value } })
  const tap = () => fireEvent.click(screen.getByRole('button', { name: /Save/ }))
  const ticked = () => document.querySelector('[data-tick] [data-ch="Saved."]') !== null
  const wait = (ms: number) => () => new Promise<void>((r) => setTimeout(r, ms))

  it('only after the yes, for 1.5 s; two taps in one moment send once, and so do taps in its first 0.6 s', async () => {
    const send = vi.fn(wait(300))
    render(<Form send={send} />)
    type('b')
    act(() => {
      tap()
      tap()
    })
    await pass(299)
    expect(ticked()).toBe(false)
    await pass(1)
    expect(ticked()).toBe(true)
    // The word is only drawn: the page's own "Saved." is said once
    expect(document.body.textContent).not.toContain('Saved.')
    await pass(500)
    tap()
    expect(send).toHaveBeenCalledTimes(1)
    await pass(200)
    expect(ticked()).toBe(true)
    await pass(SAVE.tickMs!)
    expect(ticked()).toBe(false)
  })

  it('a change during the tick, or while it was sent, has Save back at once', async () => {
    const send = vi.fn(wait(300))
    render(<Form send={send} />)
    type('b')
    tap()
    await pass(300)
    type('c')
    expect(ticked()).toBe(false)
    tap()
    expect(send).toHaveBeenCalledTimes(2)
    type('d')
    await pass(300)
    expect(ticked()).toBe(false)
  })

  it('refused: never a tick, and it can be tried again', async () => {
    const send = vi.fn(async () => { throw new Error('no') })
    render(<Form send={send} />)
    type('b')
    tap()
    await pass(0)
    expect(ticked()).toBe(false)
    tap()
    expect(send).toHaveBeenCalledTimes(2)
    await pass(0)
  })

  it('a button that is only there for a change stays for the tick, takes no tap meanwhile, and goes', async () => {
    const send = vi.fn(wait(100))
    render(<Form send={send} goes />)
    expect(screen.queryByRole('button')).toBeNull()
    type('b')
    tap()
    await pass(100)
    await pass(1000)
    tap()
    expect(send).toHaveBeenCalledTimes(1)
    await pass(500)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
