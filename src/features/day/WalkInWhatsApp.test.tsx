import { fireEvent, render, screen } from '@testing-library/react'
import { ApiError } from '../../api/errors'
import { useState } from 'react'
import { daysIn, nextMonthStart, type NumberState } from '../../api/whatsapp'
import { BirthdayPickers, birthdayText, NO_PICK, picked, type BirthdayPick } from '../customers/Birthday'
import { waRowText } from '../customers/CustomerWhatsApp'
import { t } from '../../i18n'
import { WalkInWhatsApp, walkInWaFields, waView } from './WalkInWhatsApp'

const state = (over: Partial<NumberState> = {}): NumberState => ({
  whatsApp: 'NO', since: null, birthday: null, available: true, capUsedUp: false, ...over,
})
const feb29: BirthdayPick = { month: 2, day: 29 }

describe('the walk-in body’s WhatsApp fields (api.md 1.1)', () => {
  it('the tick shown (W01, W13): true with the words’ version and the birthday; left out when not ticked', () => {
    for (const s of [state(), state({ whatsApp: 'YES_OLD_WORDS', since: '2026-11-20T06:00:00Z' })]) {
      expect(walkInWaFields(s, true, feb29)).toEqual({ whatsappOk: true, waWords: '2026-12-17', birthdayMonth: 2, birthdayDay: 29 })
      expect(walkInWaFields(s, true, NO_PICK)).toEqual({ whatsappOk: true, waWords: '2026-12-17' })
      expect(walkInWaFields(s, false, feb29)).toEqual({})
    }
  })

  it('left out where the tick isn’t shown: W12, W05, Start, nothing read yet; W14 sends only the birthday', () => {
    expect(walkInWaFields(state({ whatsApp: 'YES', birthday: { month: 12, day: 15 } }), false, feb29)).toEqual({})
    expect(walkInWaFields(state({ whatsApp: 'YES' }), false, feb29)).toEqual({ birthdayMonth: 2, birthdayDay: 29 })
    expect(walkInWaFields(state({ whatsApp: 'YES' }), false, { month: 2, day: null })).toEqual({})
    expect(walkInWaFields(state({ whatsApp: 'STOPPED' }), true, feb29)).toEqual({})
    expect(walkInWaFields(state({ available: false }), true, feb29)).toEqual({})
    expect(walkInWaFields(undefined, true, feb29)).toEqual({})
  })

  it('which view each state is', () => {
    expect(waView(state())).toBe('TICK')
    expect(waView(state({ whatsApp: 'YES_OLD_WORDS' }))).toBe('TICK')
    expect(waView(state({ whatsApp: 'YES' }))).toBe('ALREADY')
    expect(waView(state({ whatsApp: 'STOPPED' }))).toBe('STOPPED')
    expect(waView(state({ available: false }))).toBe('NONE')
    expect(waView(undefined)).toBe('NONE')
  })
})

describe('birthdays: day and month, never the year', () => {
  it('each month’s days, 29 February allowed; both or neither', () => {
    expect([1, 2, 4, 12].map(daysIn)).toEqual([31, 29, 30, 31])
    expect(picked({ month: 7, day: 14 })).toEqual({ month: 7, day: 14 })
    expect(picked({ month: 7, day: null })).toBeNull()
    expect(picked(NO_PICK)).toBeNull()
    expect(birthdayText({ month: 12, day: 15 })).toBe('15 Dec')
  })

  it('the 1st of the next month, across the year', () => {
    expect(nextMonthStart('2026-12-01')).toBe('2027-01-01')
    expect(nextMonthStart('2026-02-17')).toBe('2026-03-01')
  })

  it('the month first: the day is off until a month is picked; a shorter month clears a day it hasn’t got', () => {
    function Harness() {
      const [v, setV] = useState<BirthdayPick>({ month: 3, day: 31 })
      return <BirthdayPickers id="b" value={v} onChange={setV} />
    }
    render(<Harness />)
    const day = screen.getByLabelText('Day') as HTMLSelectElement
    expect(day.value).toBe('31')
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '4' } })
    expect(day.value).toBe('')
    expect(day.options).toHaveLength(31)
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '' } })
    expect(day).toBeDisabled()
  })
})

describe('the counter’s WhatsApp part', () => {
  const q = (data: NumberState | undefined, over: Partial<{ isPending: boolean; isError: boolean; error: unknown }> = {}) => ({
    data, isPending: false, isError: false, error: null, refetch: () => undefined, ...over,
  })
  const tick = () => screen.queryByRole('checkbox', { name: /Customer is 18 or older/ })

  it('W01: the tick, its hint and the number; the pickers only after the tick (W02)', () => {
    const onTick = vi.fn()
    const { rerender } = render(<WalkInWhatsApp number={q(state())} ticked={false} onTick={onTick} pick={NO_PICK} onPick={() => {}} disabled={false} />)
    expect(tick()).not.toBeChecked()
    expect(screen.getByText("Messages come from Clozest's WhatsApp number +91 63016 47629.")).toBeInTheDocument()
    expect(screen.queryByLabelText('Month')).toBeNull()
    fireEvent.click(tick()!)
    expect(onTick).toHaveBeenCalledWith(true)
    rerender(<WalkInWhatsApp number={q(state())} ticked onTick={onTick} pick={NO_PICK} onPick={() => {}} disabled={false} />)
    expect(screen.getByLabelText('Month')).toBeInTheDocument()
  })

  it('W05, W12, W14, W04, Start, loading and a failed read', () => {
    const props = { ticked: false, onTick: () => {}, pick: NO_PICK, onPick: () => {}, disabled: false }
    const { rerender, container } = render(<WalkInWhatsApp number={q(state({ whatsApp: 'STOPPED' }))} {...props} />)
    expect(screen.getByText(/This number replied STOP/)).toBeInTheDocument()
    expect(tick()).toBeNull()
    rerender(<WalkInWhatsApp number={q(state({ whatsApp: 'YES', since: '2026-12-12T06:00:00Z', birthday: { month: 12, day: 15 } }))} {...props} />)
    expect(screen.getByText('Said yes to WhatsApp on 12 Dec 2026. To stop, the customer replies STOP on WhatsApp.')).toBeInTheDocument()
    expect(screen.getByText('Birthday: 15 Dec')).toBeInTheDocument()
    rerender(<WalkInWhatsApp number={q(state({ whatsApp: 'YES', since: '2026-12-12T06:00:00Z' }))} {...props} />)
    expect(screen.getByLabelText('Month')).toBeInTheDocument()
    rerender(<WalkInWhatsApp number={q(state({ capUsedUp: true }))} {...props} />)
    expect(screen.getByText(/This month's WhatsApp messages are used up/)).toBeInTheDocument()
    rerender(<WalkInWhatsApp number={q(state({ available: false, capUsedUp: null }))} {...props} />)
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
    expect(waRowText({ ...w, whatsApp: 'YES_OLD_WORDS' }, t)).toBe('Said yes to reminders only, on 16 Dec 2026')
    expect(waRowText({ ...w, whatsApp: 'STOPPED' }, t)).toBe('Replied STOP on 16 Dec 2026: nothing is sent')
    expect(waRowText({ ...w, whatsApp: 'NO', since: null }, t)).toBe('No: nothing is sent')
    expect(waRowText({ ...w, whatsApp: null, online: true }, t)).toBeNull()
  })
})

describe('a busy number lookup (503 SERVICE_BUSY)', () => {
  it('says so plainly with Try again: no tick, and the walk-in sends nothing for WhatsApp', () => {
    const refetch = vi.fn()
    const error = new ApiError(503, { code: 'SERVICE_BUSY', message: 'Busy', details: {} }, 5)
    render(<WalkInWhatsApp number={{ data: undefined, isPending: false, isError: true, error, refetch }} ticked={false} onTick={() => {}} pick={NO_PICK} onPick={() => {}} disabled={false} />)
    expect(screen.getByText(/^We're busy right now: we couldn't look this number up\. Try again in a moment\./)).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(refetch).toHaveBeenCalled()
    expect(walkInWaFields(undefined, false, NO_PICK)).toEqual({})
  })
})
