import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { DateInput, parseDate, showDate } from './DateInput'

test('dates are shown and taken day first (dd/mm/yyyy), whatever the phone\'s own format', () => {
  expect(showDate('2026-12-20')).toBe('20/12/2026')
  expect(showDate('')).toBe('')
  for (const typed of ['20/12/2026', '20-12-2026', '20.12.2026', '20122026', '2026-12-20', ' 20/12/2026 ']) expect(parseDate(typed), typed).toBe('2026-12-20')
  expect(parseDate('5/1/2027')).toBe('2027-01-05')
  // Not a whole, real date: nothing yet
  for (const typed of ['20/12', '31/02/2026', '12/20/2026', 'tomorrow', '']) expect(parseDate(typed), typed).toBe('')
})

function Picker({ start = '' }: { start?: string }) {
  const [value, setValue] = useState(start)
  return (
    <>
      <label htmlFor="d">Day</label>
      <DateInput id="d" value={value} onChange={(e) => setValue(e.target.value)} />
      <output>{value || 'none'}</output>
    </>
  )
}

test('typing digits adds the slashes; a whole date reaches the screen as yyyy-mm-dd; a kept date shows day first', () => {
  render(<Picker start="2026-11-02" />)
  const box = screen.getByLabelText('Day')
  expect(box).toHaveValue('02/11/2026')
  expect(box).toHaveAttribute('placeholder', 'dd/mm/yyyy')
  fireEvent.change(box, { target: { value: '' } })
  expect(screen.getByText('none')).toBeInTheDocument()
  fireEvent.change(box, { target: { value: '201' } })
  expect(box).toHaveValue('20/1')
  fireEvent.change(box, { target: { value: '20/1220' } })
  expect(box).toHaveValue('20/12/20')
  expect(screen.getByText('none')).toBeInTheDocument()
  fireEvent.change(box, { target: { value: '20/12/2026' } })
  expect(screen.getByText('2026-12-20')).toBeInTheDocument()
  // The calendar button opens the phone's own picker
  expect(screen.getByRole('button', { name: 'Choose on a calendar' })).toBeInTheDocument()
})
