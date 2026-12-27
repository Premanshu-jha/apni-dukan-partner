import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { User } from '../../api/types'
import { provideForTests, resetLanguageForTests, setLanguage } from '../../i18n'
import { useSession } from '../../store/session'
import { FirstTimeHint } from './FirstTimeHint'
import { seenKey, skippedSteps, skipStep, skipsKey, unskipSteps } from './storage'
import { Tips, tipsFor } from './Tips'

/** Whether the customers' app is on Google Play (a build setting): from then on customers can book */
const onPlay = vi.hoisted(() => ({ now: true }))
vi.mock('../../lib/config', async (orig) => ({
  ...(await orig<typeof import('../../lib/config')>()),
  get CUSTOMER_APP_ON_PLAY() {
    return onPlay.now
  },
}))

const user = (id: string) => ({ id, phone: '9000000001', name: 'Ravi', email: 'r@x.in', emailVerified: true }) as unknown as User
const signIn = (id: string) => act(() => useSession.setState({ status: 'signedIn', user: user(id) }))

beforeEach(() => {
  localStorage.clear()
  resetLanguageForTests()
  useSession.setState({ status: 'signedIn', user: user('u1') })
})

describe('a first-time hint', () => {
  it('shows once per account: Got it hides it for good, also after a reload', () => {
    const { unmount } = render(<FirstTimeHint screen="bookings" text="All bookings coming up." />)
    expect(screen.getByText('All bookings coming up.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByText('All bookings coming up.')).toBeNull()
    expect(localStorage.getItem(seenKey('u1', 'hint.bookings'))).toBe('1')
    unmount()
    render(<FirstTimeHint screen="bookings" text="All bookings coming up." />)
    expect(screen.queryByText('All bookings coming up.')).toBeNull()
  })

  it('on a shared phone, the next account sees it once too', () => {
    render(<FirstTimeHint screen="services" text="Your services." />)
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    signIn('u2')
    expect(screen.getByText('Your services.')).toBeInTheDocument()
    signIn('u1')
    expect(screen.queryByText('Your services.')).toBeNull()
  })

  it('each screen is remembered on its own', () => {
    render(
      <>
        <FirstTimeHint screen="services" text="Services hint" />
        <FirstTimeHint screen="barbers" text="Barbers hint" />
      </>,
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Got it' })[0])
    expect(screen.queryByText('Services hint')).toBeNull()
    expect(screen.getByText('Barbers hint')).toBeInTheDocument()
  })

  it('hidden in another tab: goes here too, without a reload', () => {
    render(<FirstTimeHint screen="offers" text="Offers hint" />)
    act(() => {
      localStorage.setItem(seenKey('u1', 'hint.offers'), '1')
      window.dispatchEvent(new StorageEvent('storage', { key: seenKey('u1', 'hint.offers'), newValue: '1' }))
    })
    expect(screen.queryByText('Offers hint')).toBeNull()
  })

  it('waits while another note is up (show false), and is not marked seen meanwhile', () => {
    const { rerender } = render(<FirstTimeHint screen="services" text="Services hint" show={false} />)
    expect(screen.queryByText('Services hint')).toBeNull()
    rerender(<FirstTimeHint screen="services" text="Services hint" show />)
    expect(screen.getByText('Services hint')).toBeInTheDocument()
  })

  it('signed out: nothing', () => {
    useSession.setState({ status: 'signedOut', user: null })
    render(<FirstTimeHint screen="hours" text="Hours hint" />)
    expect(screen.queryByText('Hours hint')).toBeNull()
  })

  it('storage blocked: shows, and Got it still hides it for this visit', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    render(<FirstTimeHint screen="walkIn" text="Walk-in hint" />)
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByText('Walk-in hint')).toBeNull()
    set.mockRestore()
  })
})

describe('the setup skips', () => {
  it('are kept per account and salon, each step once', () => {
    skipStep('u1', 's1', 'offer')
    skipStep('u1', 's1', 'offer')
    skipStep('u1', 's1', 'share')
    expect(skippedSteps('u1', 's1')).toEqual(['offer', 'share'])
    expect(skippedSteps('u2', 's1')).toEqual([])
    expect(skippedSteps('u1', 's2')).toEqual([])
  })

  it('come back when shown again, only the ones asked for', () => {
    skipStep('u1', 's1', 'offer')
    skipStep('u1', 's1', 'share')
    skipStep('u1', 's1', 'team')
    unskipSteps('u1', 's1', ['offer', 'team'])
    expect(skippedSteps('u1', 's1')).toEqual(['share'])
  })

  it('a broken saved value counts as none', () => {
    localStorage.setItem(skipsKey('u1', 's1'), '{not json')
    expect(skippedSteps('u1', 's1')).toEqual([])
    localStorage.setItem(skipsKey('u1', 's1'), '{"a":1}')
    expect(skippedSteps('u1', 's1')).toEqual([])
  })
})

describe('the first-time tips', () => {
  it('owner and helpers: six tips (what to expect, then the day) with the app’s real button names and pictures', () => {
    const tips = tipsFor('OWNER')
    expect(tips).toHaveLength(6)
    // What to expect first: customers can book now (share the link), how a booking reaches them (whether they are on stands beside the tips)
    expect(tips[0].title).toBe('Customers near you can now book you')
    expect(tips[0].action).toBe('share')
    expect(tips[1].body).toContain('8\u00a0am and 8\u00a0pm')
    expect(tips.every((x) => x.pic)).toBe(true)
    const all = tips.map((x) => `${x.title} ${x.body}`).join('\n')
    for (const button of ['Start', '+ Walk-in', 'Free now', 'Done early', 'Mark no-show', 'Give to someone else', 'Too busy? Pause online bookings', 'Add break']) {
      expect(all).toContain(`“${button}”`)
    }
    expect(all).toContain('4-digit code')
    expect(all).toContain('“Customer can\'t show the code: start anyway”')
  })

  it('until our customers\' app is on Google Play no tip says that customers can book; the others are the same', () => {
    onPlay.now = false
    try {
      for (const role of ['OWNER', 'HELPER', 'BARBER'] as const) {
        const now = tipsFor(role)
        expect(now.map((x) => `${x.title} ${x.body}`).join('\n')).not.toMatch(/can now book|first bookings/)
        expect(now).toEqual(tipsFor(role, true).slice(1))
      }
    } finally {
      onPlay.now = true
    }
  })

  it('a barber: his own column, no pausing or giving away, his own breaks (today or tomorrow, up to 4 h)', () => {
    const all = tipsFor('BARBER').map((x) => `${x.title} ${x.body}`).join('\n')
    expect(all).toContain('your column')
    expect(all).not.toContain('Pause online bookings')
    expect(all).not.toContain('“Give to someone else”')
    expect(all).not.toContain('start anyway')
    expect(all).toContain('today or tomorrow, up to 4 hours a day')
    expect(all).toContain('If the owner lets you')
  })

  it('Next walks through them with dots; the last one says Done; Skip tips closes at once', () => {
    const onClose = vi.fn()
    render(<MemoryRouter><Tips role="OWNER" onClose={onClose} startOpen /></MemoryRouter>)
    expect(screen.getByText('Tip 1 of 6')).toBeInTheDocument()
    expect(screen.getByTestId('tip-dots').children).toHaveLength(6)
    // The first tip's one next step is right on it
    expect(screen.getByRole('link', { name: 'Share my salon' })).toHaveAttribute('href', '/salon/share')
    for (let i = 2; i <= 6; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))
      expect(screen.getByText(`Tip ${i} of 6`)).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: 'Skip tips' })).toBeNull()
    expect(screen.getByText('You can see these tips again from Help.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('folded to one line until tapped ("Tip 1 of 6" and its title), so the board stays on a small phone\'s first screen', () => {
    render(<MemoryRouter><Tips role="OWNER" onClose={vi.fn()} /></MemoryRouter>)
    const fold = screen.getByRole('button', { expanded: false })
    expect(fold).toHaveTextContent('Tip 1 of 6')
    expect(fold).toHaveTextContent(tipsFor('OWNER')[0].title)
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull()
    fireEvent.click(fold)
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Tips for using the app' })).toHaveTextContent(tipsFor('OWNER')[0].body)
  })

  it('Skip tips closes them', () => {
    const onClose = vi.fn()
    render(<MemoryRouter><Tips role="BARBER" onClose={onClose} startOpen /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Skip tips' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('a helper starts without walk-ins: his tip says "if the owner lets you", as a barber\'s does; the owner\'s doesn\'t', () => {
    expect(tipsFor('HELPER')[2].body).toMatch(/^If the owner lets you: tap “\+ Walk-in”/)
    expect(tipsFor('BARBER')[3].body).toContain('If the owner lets you')
    expect(tipsFor('OWNER')[2].body).not.toContain('owner')
    // Everyone busy: a later time can be kept for the customer
    expect(tipsFor('OWNER')[2].body).toContain('Keep someone\'s free time for them')
  })

  it('in another language, the button names in the tips are that language’s', async () => {
    provideForTests('hi', {
      guide: { quoted: '“{text}”', tipWalkInBody: '{walkIn} दबाएँ' },
      day: { addWalkIn: '+ वॉक-इन' },
    })
    await setLanguage('hi')
    expect(tipsFor('OWNER')[2].body).toBe('“+ वॉक-इन” दबाएँ')
  })
})
