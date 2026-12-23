import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { dayApi } from '../../api/salon'
import { PauseControl } from './Pause'

describe('pausing and resuming', () => {
  it('reads the offers again: a waiting offer message moves with the pause', async () => {
    vi.spyOn(dayApi, 'pause').mockResolvedValue({ pausedUntil: new Date(Date.now() + 3600_000).toISOString() })
    vi.spyOn(dayApi, 'resume').mockResolvedValue({ pausedUntil: null })
    const qc = new QueryClient()
    const reread = vi.spyOn(qc, 'invalidateQueries')
    render(
      <QueryClientProvider client={qc}>
        <PauseControl />
      </QueryClientProvider>,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Resume' }))
    await waitFor(() => expect(reread).toHaveBeenCalledWith({ queryKey: ['salon', 'offers'] }))
  })
})
