import { render, screen } from '@testing-library/react'
import { ErrorBoundary } from './ErrorBoundary'

function Broken(): never {
  throw new Error('drawing failed')
}

describe('the crash screen', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.history.replaceState(null, '', '/salon/day')
  })
  afterEach(() => vi.restoreAllMocks())

  it('says the shop\'s data is safe (a salon\'s or a kirana\'s) and never traps: the logo, Start again, our number and email as text', () => {
    // No router around it
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    )
    expect(screen.getByText('Something went wrong on this screen')).toBeInTheDocument()
    expect(screen.getByText("Your shop's data is safe. Start again to carry on.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start again' })).toBeInTheDocument()
    expect(screen.getByText('Clozest Partner')).toBeInTheDocument()
    // Links may not work on a broken app: the number and the email stand there to read
    expect(screen.getByText('+91 63016 47629')).toBeInTheDocument()
    expect(screen.getByText('support@clozest.in')).toBeInTheDocument()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
