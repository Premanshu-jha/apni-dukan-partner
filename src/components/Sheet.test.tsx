import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { Button, Field, Sheet } from './ui'

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

function Form({ busy = false, sending = false, initial = '' }: { busy?: boolean; sending?: boolean; initial?: string }) {
  const [name, setName] = useState(initial)
  return (
    <Sheet open title="New khata customer" onClose={() => {}} busy={busy}>
      <Field id="n" label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <Button busy={sending}>Save</Button>
    </Sheet>
  )
}

function at(ui: React.ReactNode) {
  render(
    <MemoryRouter initialEntries={['/kirana/khata']}>
      <Routes>
        <Route path="*" element={<>{ui}<Where /></>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('a sheet\'s own Help (every sheet, a salon\'s and a kirana\'s)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('nothing typed: opens Help at once, about this screen', () => {
    const confirm = vi.spyOn(window, 'confirm')
    at(<Form initial="Asha" />)
    fireEvent.click(screen.getByRole('link', { name: 'Help' }))
    expect(confirm).not.toHaveBeenCalled()
    expect(screen.getByTestId('where')).toHaveTextContent('/help')
  })

  it('something typed since it opened: asks first, and Cancel keeps the sheet and the typing', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    at(<Form initial="Asha" />)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Asha Rani' } })
    fireEvent.click(screen.getByRole('link', { name: 'Help' }))
    expect(confirm).toHaveBeenCalledWith('Leave without saving? Your changes will be lost.')
    expect(screen.getByTestId('where')).toHaveTextContent('/kirana/khata')
    expect(screen.getByLabelText('Name')).toHaveValue('Asha Rani')
  })

  it('while a save is on its way: Help does nothing (it would cut the save off), or isn\'t there at all', () => {
    at(<Form sending />)
    fireEvent.click(screen.getByRole('link', { name: 'Help' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/kirana/khata')
  })

  it('a sheet that says it is busy has no Help', () => {
    at(<Form busy />)
    expect(screen.queryByRole('link', { name: 'Help' })).not.toBeInTheDocument()
  })

  it('a tap in the first half second does nothing but light the edge up, on a button, a link and the dark part; then it counts', () => {
    vi.useFakeTimers()
    try {
      const [close, save] = [vi.fn(), vi.fn()]
      at(<Sheet open title="Sure?" onClose={close}><Button onClick={save}>Save</Button></Sheet>)
      const dark = document.querySelector('[data-opening]')!
      const button = screen.getByRole('button', { name: 'Save' })
      const tap = (el: Element) => { fireEvent.pointerDown(el); fireEvent.click(el, { detail: 1 }) }
      tap(button)
      expect(dark).toHaveAttribute('data-too-soon')
      tap(dark)
      tap(screen.getByRole('link', { name: 'Help' }))
      expect(screen.getByTestId('where')).toHaveTextContent('/kirana/khata')
      // Put down in time, lifted after it: still the opening tap's
      fireEvent.pointerDown(button)
      act(() => void vi.advanceTimersByTime(800))
      expect(dark).not.toHaveAttribute('data-opening')
      expect(dark).not.toHaveAttribute('data-too-soon')
      fireEvent.click(button, { detail: 1 })
      expect([close, save].map((f) => f.mock.calls.length)).toEqual([0, 0])
      expect(dark).toHaveAttribute('data-too-soon')
      tap(button)
      expect(save).toHaveBeenCalledTimes(1)
      tap(dark)
      expect(close).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a step that acts has its own half second, each time it comes; going back from it none', () => {
    vi.useFakeTimers()
    try {
      const yes = vi.fn()
      const show = (step?: string) => <MemoryRouter><Sheet open title="Kiran" onClose={() => {}} step={step} help={false}><Button onClick={yes}>Yes</Button></Sheet></MemoryRouter>
      const { rerender } = render(show())
      const tap = () => { const el = screen.getByRole('button', { name: 'Yes' }); fireEvent.pointerDown(el); fireEvent.click(el, { detail: 1 }) }
      const wait = () => act(() => void vi.advanceTimersByTime(800))
      wait()
      for (const n of [1, 3]) {
        rerender(show('noShow'))
        tap()
        expect(yes).toHaveBeenCalledTimes(n - 1)
        wait()
        tap()
        expect(yes).toHaveBeenCalledTimes(n)
        rerender(show())
        tap()
        expect(yes).toHaveBeenCalledTimes(n + 1)
      }
    } finally {
      vi.useRealTimers()
    }
  })

  it('the keyboard and a screen reader (a click without a pointer) count at once', () => {
    const save = vi.fn()
    at(<Sheet open title="Sure?" onClose={() => {}}><Button onClick={save}>Save</Button></Sheet>)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }), { detail: 0 })
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('focus starts on the sheet\'s title; Tab goes round inside it', () => {
    at(<Form />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveFocus()
    // Backwards from the title: the last thing in the sheet, never the page behind it
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
    expect(screen.getByRole('heading', { level: 2 })).not.toHaveFocus()
  })
})
