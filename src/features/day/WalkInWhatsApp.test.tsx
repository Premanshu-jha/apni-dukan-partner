import { fireEvent, render, screen } from '@testing-library/react'
import { ApiError } from '../../api/errors'
import { WA_WORDS, type NumberState } from '../../api/whatsapp'
import { birthdayText } from '../customers/Birthday'
import { waRowText } from '../customers/CustomerWhatsApp'
import { t } from '../../i18n'
import { WalkInWhatsApp, walkInWaFields, waView } from './WalkInWhatsApp'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { ShopContext } from '../../api/shop'
import type { Shop } from '../../api/types'

/** The counter sits inside the salon: its name and code fill the preview. */
const salon = ({ children }: { children: ReactNode }) => (
  <MemoryRouter>
    <ShopContext.Provider value={{ name: 'Neem Tree Salon', shopCode: 10482 } as Shop}>{children}</ShopContext.Provider>
  </MemoryRouter>
)

// WhatsApp to walk-ins is one thank-you only (Premanshu, 21 Dec): the tick on every plan, no birthday at the counter.

const state = (over: Partial<NumberState> = {}): NumberState => ({
  whatsApp: 'NO', since: null, birthday: null, available: true, capUsedUp: null, ...over,
})

describe('the walk-in body’s WhatsApp fields (api.md 1.1)', () => {
  it('the tick shown (W01, and an older yes): true with the new words’ version; left out when not ticked', () => {
    for (const s of [state(), state({ whatsApp: 'YES_OLD_WORDS', since: '2026-11-20T06:00:00Z' })]) {
      expect(walkInWaFields(s, true)).toEqual({ whatsappOk: true, waWords: WA_WORDS })
      expect(walkInWaFields(s, false)).toEqual({})
    }
  })

  it('left out where the tick isn’t shown: said yes already, STOP, WhatsApp not set up, nothing read yet', () => {
    expect(walkInWaFields(state({ whatsApp: 'YES' }), true)).toEqual({})
    expect(walkInWaFields(state({ whatsApp: 'STOPPED' }), true)).toEqual({})
    expect(walkInWaFields(state({ available: false }), true)).toEqual({})
    expect(walkInWaFields(undefined, true)).toEqual({})
  })

  it('which view each state is', () => {
    expect(waView(state())).toBe('TICK')
    expect(waView(state({ whatsApp: 'YES_OLD_WORDS' }))).toBe('TICK')
    expect(waView(state({ whatsApp: 'YES' }))).toBe('ALREADY')
    expect(waView(state({ whatsApp: 'STOPPED' }))).toBe('STOPPED')
    expect(waView(state({ available: false }))).toBe('NONE')
    expect(waView(undefined)).toBe('NONE')
  })

  it('an online customer’s birthday reads as day and month, never the year', () => {
    expect(birthdayText({ month: 12, day: 15 })).toBe('15 Dec')
  })
})

describe('the counter’s WhatsApp part', () => {
  const q = (data: NumberState | undefined, over: Partial<{ isPending: boolean; isError: boolean; error: unknown }> = {}) => ({
    data, isPending: false, isError: false, error: null, refetch: () => undefined, ...over,
  })
  const tick = () => screen.queryByRole('checkbox', { name: /Customer is 18 or older/ })

  it('the tick names one thank-you, the question to ask and the number; no birthday pickers', () => {
    const onTick = vi.fn()
    render(<WalkInWhatsApp number={q(state())} ticked={false} onTick={onTick} disabled={false} />, { wrapper: salon })
    expect(tick()).not.toBeChecked()
    expect(tick()).toHaveAccessibleName(/one WhatsApp thank-you from Clozest for this salon, after this visit/)
    expect(screen.getByText(/^Ask: "Can Clozest send you one WhatsApp thank-you/)).toBeInTheDocument()
    expect(screen.getByText("It comes from Clozest's WhatsApp number +91 63016 47629.")).toBeInTheDocument()
    expect(screen.queryByLabelText('Month')).toBeNull()
    fireEvent.click(tick()!)
    expect(onTick).toHaveBeenCalledWith(true)
  })

  it('an older yes asks again; STOP, said yes, not set up, loading and a failed read', () => {
    const props = { ticked: false, onTick: () => {}, disabled: false }
    const { rerender, container } = render(<WalkInWhatsApp number={q(state({ whatsApp: 'YES_OLD_WORDS', since: '2026-12-12T06:00:00Z' }))} {...props} />, { wrapper: salon })
    expect(screen.getByText('Said yes on 12 Dec 2026 to messages that now come only in the app. Ask about the thank-you, and tick only if they say yes.')).toBeInTheDocument()
    expect(tick()).toBeInTheDocument()
    rerender(<WalkInWhatsApp number={q(state({ whatsApp: 'STOPPED' }))} {...props} />)
    expect(screen.getByText(/This number replied STOP/)).toBeInTheDocument()
    expect(tick()).toBeNull()
    rerender(<WalkInWhatsApp number={q(state({ whatsApp: 'YES', since: '2026-12-12T06:00:00Z' }))} {...props} />)
    expect(screen.getByText('Said yes to the WhatsApp thank-you on 12 Dec 2026.')).toBeInTheDocument()
    expect(screen.queryByText(/used up/)).toBeNull()
    rerender(<WalkInWhatsApp number={q(state({ available: false }))} {...props} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<WalkInWhatsApp number={q(undefined, { isPending: true })} {...props} />)
    expect(tick()).toBeNull()
    rerender(<WalkInWhatsApp number={q(undefined, { isError: true, error: new Error('x') })} {...props} />)
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(tick()).toBeNull()
  })
})

describe('the Customer page’s WhatsApp row', () => {
  it('says each state with its day; nothing for an online customer', () => {
    const w = { since: '2026-12-16T06:00:00Z', birthday: null, online: false, wishedOn: null, canAddBirthday: false }
    expect(waRowText({ ...w, whatsApp: 'YES' }, t)).toBe('Said yes on 16 Dec 2026')
    expect(waRowText({ ...w, whatsApp: 'YES_OLD_WORDS' }, t)).toBe('Said yes on 16 Dec 2026, before thank-you messages started')
    expect(waRowText({ ...w, whatsApp: 'STOPPED' }, t)).toBe('Replied STOP on 16 Dec 2026: nothing is sent')
    expect(waRowText({ ...w, whatsApp: 'NO', since: null }, t)).toBe('No: nothing is sent')
    expect(waRowText({ ...w, whatsApp: null, online: true }, t)).toBeNull()
  })
})

describe('a busy number lookup (503 SERVICE_BUSY)', () => {
  it('says so plainly with Try again: no tick, and the walk-in sends nothing for WhatsApp', () => {
    const refetch = vi.fn()
    const error = new ApiError(503, { code: 'SERVICE_BUSY', message: 'Busy', details: {} }, 5)
    render(<WalkInWhatsApp number={{ data: undefined, isPending: false, isError: true, error, refetch }} ticked={false} onTick={() => {}} disabled={false} />)
    expect(screen.getByText(/^We're busy right now: we couldn't look this number up\. Try again in a moment\./)).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(refetch).toHaveBeenCalled()
    expect(walkInWaFields(undefined, false)).toEqual({})
  })
})

describe('the thank-you preview (3.05)', () => {
  it('is word for word what Meta approved, with the salon and its code; English whatever the app language', async () => {
    const { linkCodeSent, thankYouText } = await import('./WalkInWhatsApp')
    expect(thankYouText('Neem Tree Salon', '87v5vig')).toEqual({
      body: [
        'Thank you for visiting Neem Tree Salon today!',
        'Next time, pick your time before you come, in the free Clozest app: https://clozest.in/?from=87v5vig',
        'You get this because you said yes at the salon. Privacy: https://clozest.in/privacy',
      ],
      footer: 'From Clozest, for your salon. Reply STOP to stop.',
    })
    // The code as the backend picks it: the link code; the salon's number when that is digits only, or there is none
    expect(linkCodeSent({ linkCode: '87v5vig', shopCode: 10482 })).toBe('87v5vig')
    expect(linkCodeSent({ linkCode: '2345678', shopCode: 10482 })).toBe('10482')
    expect(linkCodeSent({ linkCode: null, shopCode: 10482 })).toBe('10482')
    expect(linkCodeSent({ shopCode: 10482 })).toBe('10482')
  })
})

describe('See the message they get', () => {
  it('opens one preview of the thank-you, says it goes by itself, and nothing about reminders or birthdays', () => {
    render(<WalkInWhatsApp number={{ data: state(), isPending: false, isError: false, error: null, refetch: () => undefined }} ticked={false} onTick={() => undefined} disabled={false} />, { wrapper: salon })
    fireEvent.click(screen.getByRole('button', { name: 'See the message they get' }))
    expect(screen.getByText('Thank you for visiting Neem Tree Salon today!')).toBeTruthy()
    expect(screen.getByText('From Clozest, for your salon. Reply STOP to stop.')).toBeTruthy()
    expect(screen.getByText("It goes by itself. You don't have to do anything.")).toBeTruthy()
    expect(screen.queryByText(/birthday|reminder/i)).toBeNull()
  })
})

test('the words of the tick have their own version: a link to the salon\'s page is no longer the version of 21 December', () => {
  expect(t('day.walkInWaOk')).toContain("a link to this salon's page")
  expect(WA_WORDS).toMatch(/^\d{4}-\d\d-\d\d$/)
  expect(WA_WORDS > '2026-12-21').toBe(true)
})
