import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { LinkRow } from './ui'

test('a row\'s words wrap and keep a gap before the drawn chevron, which keeps its own room (long Telugu on a 360 px phone)', () => {
  render(
    <MemoryRouter>
      <LinkRow to="/setup">సర్వీస్‌లు, టైమింగ్స్, టీమ్, ఆఫర్లు: సెలూన్ ట్యాబ్‌లో</LinkRow>
    </MemoryRouter>,
  )
  const row = screen.getByRole('link')
  expect(row).toHaveAttribute('href', '/setup')
  expect(row).toHaveClass('gap-3')
  expect(screen.getByText(/సెలూన్ ట్యాబ్‌లో/)).toHaveClass('min-w-0', 'flex-1', 'break-words')
  expect(row.lastElementChild).toContainElement(row.querySelector('svg'))
  expect(row.lastElementChild).toHaveClass('shrink-0')
})
