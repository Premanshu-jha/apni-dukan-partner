import { QueryClient } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { ApiError } from '../../api/errors'
import { workApi, workKey, type WorkPhotos } from '../../api/salonPage'
import { fileApi, shopKeys } from '../../api/shop'
import { useSession } from '../../store/session'
import { useWorkBatch, useWorkJobs, workDraft, workOutbox } from './workOutbox'

vi.mock('../../api/shop', async (orig) => {
  const real = await orig<typeof import('../../api/shop')>()
  return { ...real, fetchMyShop: vi.fn(), fileApi: { ...real.fileApi, upload: vi.fn() } }
})
vi.mock('../../api/salonPage', async (orig) => {
  const real = await orig<typeof import('../../api/salonPage')>()
  return { ...real, workApi: { ...real.workApi, add: vi.fn() } }
})

const upload = vi.mocked(fileApi.upload)
const add = vi.mocked(workApi.add)
const photo = (serviceId: string) => ({ blob: new Blob(['x'], { type: 'image/jpeg' }), url: `blob:${serviceId}`, serviceId })
const refused = (status: number, code: string, details: Record<string, unknown> = {}) => new ApiError(status, { code, message: code, details })

/** The work photos on their way up: one after another, kept on the phone while there is no internet, never sent twice. */
describe('our work, on its way up', () => {
  let qc: QueryClient
  let n = 0
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetAllMocks()
    n = 0
    URL.createObjectURL ??= () => 'blob:x'
    URL.revokeObjectURL ??= () => undefined
    useSession.setState({ user: { id: 'u1' } as never })
    qc = new QueryClient()
    qc.setQueryData(shopKeys.mine, { id: 's1' })
    upload.mockImplementation(async () => ({ id: `f${++n}` }) as never)
    add.mockResolvedValue({ photos: [], max: 12 } as unknown as WorkPhotos)
  })
  afterEach(async () => {
    workOutbox.clear()
    await vi.advanceTimersByTimeAsync(0)
    useSession.setState({ user: null })
    vi.useRealTimers()
  })
  const settle = () => vi.advanceTimersByTimeAsync(0)
  const jobs = () => renderHook(() => useWorkJobs()).result.current
  const batch = () => renderHook(() => useWorkBatch()).result.current

  it('go one by one, in order, each with its service; then nothing is left', async () => {
    workOutbox.add(qc, [photo('a'), photo('b')])
    expect(batch()).toBe(2)
    await settle()
    expect(add.mock.calls.map((c) => c[0])).toEqual([[{ fileId: 'f1', serviceId: 'a' }], [{ fileId: 'f2', serviceId: 'b' }]])
    expect(jobs()).toEqual([])
    expect(batch()).toBe(0)
    expect(qc.getQueryData(workKey)).toEqual({ photos: [], max: 12 })
  })

  it('the answer lost after it went up: the same file again once online, not a second upload', async () => {
    add.mockRejectedValueOnce(ApiError.network())
    workOutbox.add(qc, [photo('a')])
    await settle()
    expect(jobs()[0].state).toBe('waiting')
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(upload).toHaveBeenCalledTimes(1)
    expect(add.mock.calls.map((c) => c[0][0].fileId)).toEqual(['f1', 'f1'])
    expect(jobs()).toEqual([])
  })

  it('a busy server is tried again by itself; the others behind it aren\'t held back', async () => {
    upload.mockRejectedValueOnce(refused(503, 'BUSY'))
    workOutbox.add(qc, [photo('a'), photo('b')])
    await settle()
    expect(jobs().map((j) => [j.serviceId, j.state])).toEqual([['a', 'waiting']])
    await vi.advanceTimersByTimeAsync(20_000)
    expect(jobs()).toEqual([])
  })

  it('looked at before and refused: why, and only taking it out is left; the page full: said, and it can be tried again', async () => {
    add.mockRejectedValueOnce(refused(409, 'CARD_REFUSED', { reason: 'UNDER_18' })).mockRejectedValueOnce(refused(409, 'TOO_MANY_PHOTOS'))
    workOutbox.add(qc, [photo('a'), photo('b')])
    await settle()
    expect(jobs().map((j) => [j.state, j.final, j.error])).toEqual([
      ['failed', true, 'Someone looks under 18.'],
      ['failed', false, '12 photos is the most. Remove one to add another.'],
    ])
    workOutbox.drop(jobs()[0].key)
    workOutbox.retry([jobs()[0].key])
    await settle()
    expect(jobs()).toEqual([])
  })

  it('the uploaded file is gone on the server: sent up once more, not for ever', async () => {
    add.mockRejectedValue(refused(400, 'CARD_PICTURE_GONE'))
    workOutbox.add(qc, [photo('a')])
    await settle()
    expect(upload).toHaveBeenCalledTimes(2)
    expect(jobs()[0].state).toBe('failed')
  })

  it('signed out: nothing is kept, sent or shown any more, also of what was only chosen', async () => {
    upload.mockRejectedValue(ApiError.network())
    workOutbox.add(qc, [photo('a')])
    workDraft.set([{ key: 'c', blob: new Blob(['x']), url: 'blob:c', serviceId: null }])
    await settle()
    workOutbox.clear()
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(30_000)
    expect(upload).toHaveBeenCalledTimes(1)
    expect(jobs()).toEqual([])
    expect(workDraft.get()).toEqual([])
  })
})
