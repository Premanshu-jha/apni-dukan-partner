import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '../../api/errors'
import { fileApi, shopApi, shopKeys } from '../../api/shop'
import type { Shop } from '../../api/types'
import { renderHook } from '@testing-library/react'
import { photoOutbox, usePhotoJobs } from './photoOutbox'

vi.mock('../../api/shop', async (orig) => {
  const real = await orig<typeof import('../../api/shop')>()
  return { ...real, fileApi: { ...real.fileApi, upload: vi.fn() }, shopApi: { ...real.shopApi, setPhotos: vi.fn(), photos: vi.fn() } }
})

const upload = vi.mocked(fileApi.upload)
const setPhotos = vi.mocked(shopApi.setPhotos)
const photos = vi.mocked(shopApi.photos)
const blob = () => new Blob(['x'], { type: 'image/jpeg' })
const shop = (version: number) => ({ id: 's1', version }) as unknown as Shop
const stored = (id: string) => ({ id, purpose: 'OWNER_PHOTO', contentType: 'image/jpeg', sizeBytes: 1, originalName: 'x', createdAt: '', duplicate: false }) as Awaited<ReturnType<typeof fileApi.upload>>

/** R20 (4.16): slow or no internet while the sign-up photos go up. */
describe('the sign-up photos on their way up', () => {
  let qc: QueryClient
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    URL.createObjectURL ??= () => 'blob:x'
    URL.revokeObjectURL ??= () => undefined
    qc = new QueryClient()
    qc.setQueryData(shopKeys.mine, shop(1))
    photos.mockResolvedValue({ photos: [] } as unknown as Awaited<ReturnType<typeof shopApi.photos>>)
    setPhotos.mockImplementation(async (version) => shop(version + 1))
  })
  afterEach(() => {
    photoOutbox.clear()
    vi.useRealTimers()
  })
  /** Lets what is due run: the sends, one after another. */
  async function settle() {
    await vi.advanceTimersByTimeAsync(0)
  }
  const states = () => renderHook(() => usePhotoJobs()).result.current.map((j) => `${j.kind}:${j.state}`)

  it('with no network the photo stays on the phone, and goes up by itself when the phone says it is back', async () => {
    upload.mockRejectedValueOnce(ApiError.network())
    photoOutbox.add(qc, 'OWNER', blob(), 'blob:1')
    await settle()
    expect(upload).toHaveBeenCalledTimes(1)
    expect(setPhotos).not.toHaveBeenCalled()
    expect(states()).toEqual(['OWNER:waiting'])   // "Saved on this phone"
    upload.mockResolvedValueOnce(stored('f1'))
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(upload).toHaveBeenCalledTimes(2)
    expect(setPhotos).toHaveBeenCalledTimes(1)
    expect(setPhotos).toHaveBeenCalledWith(1, { ownerPhotoFileId: 'f1', fromCamera: ['f1'] })
    expect(qc.getQueryData<Shop>(shopKeys.mine)!.version).toBe(2)
    expect(states()).toEqual([])
  })

  it('and, with no "online" event at all (a weak signal), tries again every 20 seconds', async () => {
    upload.mockRejectedValueOnce(ApiError.network()).mockRejectedValueOnce(ApiError.network()).mockResolvedValue(stored('f1'))
    photoOutbox.add(qc, 'FRONT', blob(), 'blob:1')
    await settle()
    await vi.advanceTimersByTimeAsync(19_000)
    expect(upload).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(upload).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(upload).toHaveBeenCalledTimes(3)
    expect(setPhotos).toHaveBeenCalledWith(1, { shopPhotoFileId: 'f1', fromCamera: ['f1'] })
  })

  it('a file that is up already is not sent again when only the save failed for want of a network', async () => {
    upload.mockResolvedValue(stored('f1'))
    setPhotos.mockRejectedValueOnce(ApiError.network())
    photoOutbox.add(qc, 'OWNER', blob(), 'blob:1')
    await settle()
    expect(upload).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(upload).toHaveBeenCalledTimes(1)
    expect(setPhotos).toHaveBeenCalledTimes(2)
  })

  it('photos go one after another, each save with the version the last one left, even when the first had to wait', async () => {
    upload.mockRejectedValueOnce(ApiError.network()).mockResolvedValueOnce(stored('f-front')).mockResolvedValueOnce(stored('f-owner'))
    photoOutbox.add(qc, 'OWNER', blob(), 'blob:1')
    photoOutbox.add(qc, 'FRONT', blob(), 'blob:2')
    await settle()
    // The owner's waits; the front goes up meanwhile (one that can't go doesn't hold up the rest)
    expect(setPhotos).toHaveBeenCalledTimes(1)
    expect(setPhotos).toHaveBeenLastCalledWith(1, { shopPhotoFileId: 'f-front', fromCamera: ['f-front'] })
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(setPhotos).toHaveBeenCalledTimes(2)
    expect(setPhotos).toHaveBeenLastCalledWith(2, { ownerPhotoFileId: 'f-owner', fromCamera: ['f-owner'] })
  })

  it('a refusal (not the network) is not tried again by itself: it waits for "Try again"', async () => {
    upload.mockRejectedValueOnce(new ApiError(400, { code: 'VALIDATION_FAILED', message: 'Send a file.' }))
    photoOutbox.add(qc, 'OWNER', blob(), 'blob:1')
    await settle()
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(upload).toHaveBeenCalledTimes(1)
    expect(states()).toEqual(['OWNER:failed'])
    // "Try again" sends it
    upload.mockResolvedValueOnce(stored('f1'))
    photoOutbox.retry(renderHook(() => usePhotoJobs()).result.current[0].key)
    await settle()
    expect(upload).toHaveBeenCalledTimes(2)
    expect(states()).toEqual([])
  })
})
