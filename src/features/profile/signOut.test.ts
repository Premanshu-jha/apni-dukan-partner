import { QueryClient } from '@tanstack/react-query'
import type { DayView } from '../../api/types'
import { dayLook, noteDay } from '../day/lastDay'
import { lastScreen } from '../help/lastScreen'
import { forgetThisPerson } from './signOut'

describe('signing out forgets this tab\'s work too (a shared phone)', () => {
  it('kirana setup lines, send references, the khata sheet to reopen, and the screen before More', async () => {
    sessionStorage.setItem('adp.kiranaLine.l1', '{"name":"Sugar","count":"12"}')
    sessionStorage.setItem('adp.kiranaRef.count.p1', 'ref')
    sessionStorage.setItem('adp.kiranaKhataReturn', '{"customer":"c1"}')
    sessionStorage.setItem('adp.somethingElse', 'kept')
    // The screen before More is noted by the layouts (lastScreen.ts); set it the way they do
    const { useNoteScreen } = await import('../help/lastScreen')
    const { renderHook } = await import('@testing-library/react')
    const { MemoryRouter } = await import('react-router')
    const { createElement } = await import('react')
    renderHook(() => useNoteScreen(), { wrapper: ({ children }) => createElement(MemoryRouter, { initialEntries: ['/kirana/counter'] }, children) })
    expect(lastScreen()).toBe('/kirana/counter')
    forgetThisPerson(new QueryClient())
    expect(sessionStorage.getItem('adp.kiranaLine.l1')).toBeNull()
    expect(sessionStorage.getItem('adp.kiranaRef.count.p1')).toBeNull()
    expect(sessionStorage.getItem('adp.kiranaKhataReturn')).toBeNull()
    expect(sessionStorage.getItem('adp.somethingElse')).toBe('kept')
    expect(lastScreen()).toBeNull()
  })

  it('how the last person\'s day looked (adp.dayLook: their id, + Walk-in, more than one barber)', () => {
    noteDay('u1', { date: '2026-12-23', barbers: [], myStaffId: null, mayAddWalkIns: true } as DayView)
    expect(dayLook('u1')).toEqual({ walkIn: true, names: false })
    expect(localStorage.getItem('adp.dayLook')).toContain('u1')
    forgetThisPerson(new QueryClient())
    expect(localStorage.getItem('adp.dayLook')).toBeNull()
  })

  it('whether the last person had booking alerts on this phone; until then it is known from the first frame on', async () => {
    const push = await import('../../api/push')
    const isOn = vi.spyOn(push, 'pushIsOn').mockResolvedValue(true)
    const { useSubscribed } = await import('./Notifications')
    const { renderHook, waitFor } = await import('@testing-library/react')
    const first = () => {
      const drawn: (boolean | null)[] = []
      const view = renderHook(() => drawn.push(useSubscribed()[0]))
      return { drawn, view }
    }
    const one = first()
    expect(one.drawn[0]).toBeNull()
    await waitFor(() => expect(one.drawn.at(-1)).toBe(true))
    one.view.unmount()
    const again = first()
    expect(again.drawn[0]).toBe(true)
    again.view.unmount()
    await isOn.mock.results.at(-1)!.value
    forgetThisPerson(new QueryClient())
    expect(first().drawn[0]).toBeNull()
  })
})
