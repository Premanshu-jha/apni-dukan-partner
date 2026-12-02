import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { NeedOlder } from './NeedOlder'

describe('NeedOlder', () => {
  it('under a list that stops at its newest items, offers to write to us with what is wanted filled in', () => {
    render(
      <MemoryRouter>
        <NeedOlder note="Showing your latest 100 offers." about="Offers" />
      </MemoryRouter>,
    )
    expect(screen.getByText(/Showing your latest 100 offers\./)).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Write to us' })
    const href = decodeURIComponent(link.getAttribute('href')!.replace(/\+/g, ' '))
    expect(href).toMatch(/^\/help/)
    expect(href).toContain('Offers')
    // A big enough tap target on a phone
    expect(link.className).toContain('min-h-11')
  })
})
