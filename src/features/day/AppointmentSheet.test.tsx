import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { MemoryRouter } from 'react-router'
import { ApiError } from '../../api/errors'
import { dayApi } from '../../api/salon'
import { ShopContext } from '../../api/shop'
import type { Appointment, Shop } from '../../api/types'
import { useSession } from '../../store/session'
import { AppointmentSheet } from './AppointmentSheet'
import { forgetCancels, sendCancel } from './cancels'

afterEach(() => {
  forgetCancels()
  vi.restoreAllMocks()
})

// The sheet opened again joins the cancel that is on its way. It can end after the sheet is drawn and before it has joined
it.each(['refused', 'done'] as const)('a cancel that ends the moment its booking is opened again is never sent a second time: %s', async (how) => {
  useSession.setState({ status: 'signedIn', user: { id: 'u1' } } as never)
  let end!: () => void
  const cancel = vi.spyOn(dayApi, 'cancel').mockImplementation(() => new Promise((yes, no) => (end = () => (how === 'done' ? yes({} as never) : no(new ApiError(409, { code: 'WRONG_STATUS', message: 'x' }))))))
  const a = { id: 'a1', kind: 'BOOKING', status: 'CONFIRMED', staffId: 's', startsAt: '2030-01-01T05:00:00Z', endsAt: '2030-01-01T05:30:00Z', services: [], customerName: 'Riya' } as unknown as Appointment
  sendCancel(a, 'why', 'cancelAsk').catch(() => {})
  const Ends = () => {
    useLayoutEffect(() => end(), [])
    return null
  }
  // Not inside act(): that would run the sheet's effects before the answer
  const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const before = env.IS_REACT_ACT_ENVIRONMENT
  env.IS_REACT_ACT_ENVIRONMENT = false
  const { createRoot } = await import('react-dom/client')
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  root.render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <ShopContext.Provider value={{ type: 'SALON', myRole: 'OWNER' } as Shop}>
          <AppointmentSheet a={a} barbers={[]} readOnly={false} onClose={() => {}} />
          <Ends />
        </ShopContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
  await new Promise((r) => setTimeout(r, 200))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(cancel).toHaveBeenCalledTimes(1)
  root.unmount()
  env.IS_REACT_ACT_ENVIRONMENT = before
})
