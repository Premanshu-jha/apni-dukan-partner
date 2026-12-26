import { fireEvent, render, screen } from '@testing-library/react'
import { Button } from './ui'

test('the main button is orange; disabled it turns grey (not a faded orange), dimmed, with a not-allowed cursor', () => {
  const { rerender } = render(<Button>Book now</Button>)
  const button = screen.getByRole('button', { name: 'Book now' })
  expect(button).toHaveClass('bg-action', 'text-action-ink')
  rerender(<Button disabled>Book now</Button>)
  expect(button).toBeDisabled()
  expect(button).toHaveClass('disabled:bg-raised', 'disabled:text-muted', 'disabled:opacity-60', 'disabled:cursor-not-allowed')
  // A secondary button turned off is dimmed too, so off never looks like a choice
  rerender(<Button variant="secondary" disabled>Book now</Button>)
  expect(button).toHaveClass('disabled:opacity-60', 'disabled:cursor-not-allowed')
})

test('busy, the main button stays orange and enabled with its spinner, and a tap (or Enter in a form) does nothing', () => {
  const onClick = vi.fn()
  const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
  render(
    <form onSubmit={onSubmit}>
      <Button type="submit" busy onClick={onClick}>
        Book now
      </Button>
    </form>,
  )
  const button = screen.getByRole('button', { name: /Book now/ })
  expect(button).toBeEnabled()
  expect(button).toHaveAttribute('aria-busy', 'true')
  expect(button).toHaveAttribute('aria-disabled', 'true')
  expect(screen.getByRole('status')).toBeInTheDocument()
  fireEvent.click(button)
  expect(onClick).not.toHaveBeenCalled()
  expect(onSubmit).not.toHaveBeenCalled()
})

test('other buttons are disabled while busy, as before', () => {
  render(
    <Button variant="secondary" busy>
      Retry
    </Button>,
  )
  expect(screen.getByRole('button', { name: /Retry/ })).toBeDisabled()
})

test('tapped too early: never grey; what is missing is marked, focused and said, and nothing is sent; filled in, it goes', () => {
  const onClick = vi.fn()
  const form = (missing: string | null) => (
    <>
      <input id="salon-name" aria-label="Name" />
      <Button missing={missing} onClick={onClick}>
        Save
      </Button>
    </>
  )
  const { rerender } = render(form('salon-name'))
  const button = screen.getByRole('button', { name: 'Save' })
  expect(button).toBeEnabled()
  expect(button).toHaveClass('bg-action', 'text-action-ink')
  expect(screen.queryByRole('alert')).toBeNull()
  fireEvent.click(button)
  expect(onClick).not.toHaveBeenCalled()
  expect(screen.getByLabelText('Name')).toHaveFocus()
  expect(screen.getByLabelText('Name')).toHaveAttribute('data-asked')
  expect(screen.getByRole('alert')).toHaveTextContent('Do this first.')
  rerender(form(null))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByLabelText('Name')).not.toHaveAttribute('data-asked')
  fireEvent.click(button)
  expect(onClick).toHaveBeenCalledTimes(1)
})

test('what is missing is a group of choices: the focus goes to the first one', () => {
  render(
    <>
      <div id="who">
        <button type="button">Ravi</button>
        <button type="button">Meena</button>
      </div>
      <Button missing="who">Give</Button>
    </>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Give' }))
  expect(screen.getByRole('button', { name: 'Ravi' })).toHaveFocus()
})
