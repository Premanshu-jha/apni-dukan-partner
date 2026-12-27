import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { User } from '../api/types'
import { useSession } from '../store/session'
import { ContactText, ContactUs, CopyRow } from './ContactUs'

const USER = { id: 'u1', phone: '9848012345', name: 'Ravi', email: 'r@x.in', emailVerified: true } as User
const show = () =>
  render(
    <MemoryRouter>
      <ContactUs screen="Today" shopCode={482913} />
    </MemoryRouter>,
  )

describe('a person to ask: never a call or WhatsApp to us', () => {
  it('signed in: our chat, with the screen and the shop code in its box', () => {
    useSession.setState({ status: 'signedIn', user: USER })
    show()
    const to = new URL(screen.getByRole('link', { name: 'Write to us' }).getAttribute('href')!, 'https://x.test')
    expect(to.pathname).toBe('/help')
    expect(to.searchParams.get('write')).toBe('1')
    expect(to.searchParams.get('text')).toBe('Hello Clozest, I need help. Screen: Today. Shop code: 482913')
    expect(document.querySelector('a[href^="tel:"], a[href*="wa.me"]')).toBeNull()
  })

  it.each([
    ['signed out', { status: 'signedOut' as const, user: null }],
    ['sign-up not finished', { status: 'signedIn' as const, user: { ...USER, emailVerified: false } }],
  ])('%s: the Contact page, open to anyone', (_how, session) => {
    useSession.setState(session)
    show()
    expect(screen.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact')
  })

  it('on a broken or outdated app: number and email as text, no link to depend on', () => {
    render(<ContactText />)
    expect(screen.getByText('+91 63016 47629')).toBeInTheDocument()
    expect(screen.getByText('support@clozest.in')).toBeInTheDocument()
    expect(screen.getByText('10 AM to 7 PM')).toBeInTheDocument()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('Copy says "Copied"; without a clipboard the text itself is marked by one tap', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
    render(<CopyRow label="Customer care" value="+91 63016 47629" />)
    expect(screen.getByText('+91 63016 47629')).toHaveClass('select-all')
    fireEvent.click(screen.getByRole('button', { name: 'Copy: Customer care' }))
    expect(await screen.findByText('Copied')).toBeInTheDocument()
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('+91 63016 47629')
  })
})
