import { describe, expect, it } from 'vitest'
import type { MyRequest } from '../../api/types'
import { unreadReplies } from './seen'

const req = (lastReplyAt: string): MyRequest =>
  ({ id: 't1', number: 'CLZ-1001', subject: 'Help', status: 'WAITING', createdAt: '2026-12-11T09:00:00Z', lastMessageAt: lastReplyAt, lastReplyAt }) as MyRequest

describe('replies not read yet', () => {
  it('a reply later in the same millisecond is still new (times compared as the backend writes them, not by Date.parse)', () => {
    expect(unreadReplies([req('2026-12-11T10:00:00.120456Z')], { t1: '2026-12-11T10:00:00.120Z' })).toHaveLength(1)
    expect(unreadReplies([req('2026-12-11T10:00:00.120Z')], { t1: '2026-12-11T10:00:00.120456Z' })).toHaveLength(0)
    expect(unreadReplies([req('2026-12-11T10:00:00.120Z')], { t1: '2026-12-11T10:00:00.120Z' })).toHaveLength(0)
  })
})
