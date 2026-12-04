import { render, screen } from '@testing-library/react'
import { LocationGuide } from './LocationGuide'

const where = vi.hoisted(() => ({ app: false }))
vi.mock('../lib/platform', async (original) => ({
  ...(await original<typeof import('../lib/platform')>()),
  isApp: () => where.app,
}))
vi.mock('../lib/device', async (original) => ({ ...(await original<typeof import('../lib/device')>()), platform: () => 'android' }))

afterEach(() => {
  where.app = false
})

describe('how to turn location on', () => {
  it('in the Play Store app: the app icon and App info, never the address bar it has no', () => {
    where.app = true
    render(<LocationGuide onRetry={() => {}} />)
    expect(screen.getByText(/Long-press the Clozest Partner icon/)).toBeInTheDocument()
    // Android's own choices for an app, with precise location (a rough fix would put the salon kilometres away)
    expect(screen.getByText(/Allow only while using the app/)).toBeInTheDocument()
    expect(screen.getByText(/Use precise location/)).toBeInTheDocument()
    expect(screen.queryByText(/address bar/)).not.toBeInTheDocument()
  })

  it('in Chrome on Android: the icon at the left of the address bar, as before', () => {
    render(<LocationGuide onRetry={() => {}} />)
    expect(screen.getByText(/address bar/)).toBeInTheDocument()
  })
})
