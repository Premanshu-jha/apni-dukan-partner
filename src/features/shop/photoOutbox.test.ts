import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '../../api/errors'
import { fetchMyShop, fileApi, shopApi, shopKeys } from '../../api/shop'
import type { Shop } from '../../api/types'
import { renderHook } from '@testing-library/react'
import { useSession } from '../../store/session'
import { photoOutbox, usePhotoJobs } from './photoOutbox'
import { keepPhoto, loadPhotos } from './photoStore'

vi.mock('../../api/shop', async (orig) => {
  const real = await orig<typeof import('../../api/shop')>()
  return { ...real, fetchMyShop: vi.fn(), fileApi: { ...real.fileApi, upload: vi.fn() }, shopApi: { ...real.shopApi, setPhotos: vi.fn(), photos: vi.fn() } }
})

const upload = vi.mocked(fileApi.upload)
const setPhotos = vi.mocked(shopApi.setPhotos)
const photos = vi.mocked(shopApi.photos)
const shopRead = vi.mocked(fetchMyShop)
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
    useSession.setState({ user: { id: 'u1' } as never })
    qc = new QueryClient()
    qc.setQueryData(shopKeys.mine, shop(1))
    photos.mockResolvedValue({ photos: [] } as unknown as Awaited<ReturnType<typeof shopApi.photos>>)
    setPhotos.mockImplementation(async (version) => shop(version + 1))
  })
  afterEach(async () => {
    photoOutbox.clear()
    await vi.advanceTimersByTimeAsync(0)
    useSession.setState({ user: null })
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

  /** R34: the app closed, or killed by the phone, with a photo waiting for the network. */
  it('a photo waiting for the network is still there when the app is opened again, and goes up once, then leaves the phone', async () => {
    upload.mockRejectedValueOnce(ApiError.network())
    photoOutbox.add(qc, 'OWNER', blob(), 'blob:1')
    await settle()
    expect(states()).toEqual(['OWNER:waiting'])
    expect(await loadPhotos('u1', 's1')).toHaveLength(1)   // on the phone, not only in memory
    // The app is closed and opened again (a fresh page: nothing in memory, a new QueryClient)
    photoOutbox.closeForTests()
    expect(states()).toEqual([])
    qc = new QueryClient()
    upload.mockResolvedValue(stored('f1'))
    shopRead.mockResolvedValue(shop(1))
    await photoOutbox.resume(qc, 'u1')
    expect(states()).toEqual(['OWNER:waiting'])   // "Saved on this phone" at once
    await settle()
    expect(upload).toHaveBeenCalledTimes(2)
    expect(setPhotos).toHaveBeenCalledWith(1, { ownerPhotoFileId: 'f1', fromCamera: ['f1'] })
    expect(states()).toEqual([])
    expect(await loadPhotos('u1', 's1')).toEqual([])
    // Opened once more: nothing is sent again
    await photoOutbox.resume(qc, 'u1')
    await settle()
    expect(upload).toHaveBeenCalledTimes(2)
  })

  it('a file that went up before the app closed is not sent again, unless it has been up for most of a day', async () => {
    upload.mockResolvedValue(stored('f1'))
    shopRead.mockResolvedValue(shop(1))
    setPhotos.mockRejectedValueOnce(ApiError.network())
    photoOutbox.add(qc, 'FRONT', blob(), 'blob:1')
    await settle()
    expect(upload).toHaveBeenCalledTimes(1)
    photoOutbox.closeForTests()
    await photoOutbox.resume(qc, 'u1')
    await settle()
    expect(upload).toHaveBeenCalledTimes(1)   // its id was kept with it
    expect(setPhotos).toHaveBeenCalledTimes(2)
    // One uploaded 21 hours ago (the backend deletes a file not saved on a salon after a day): sent up again
    await keepPhoto({ key: 'old', userId: 'u1', shopId: 's1', kind: 'OWNER', replaces: null, blob: blob(), fileId: 'f-old', upAt: Date.now() - 21 * 3_600_000 })
    await photoOutbox.resume(qc, 'u1')
    await settle()
    expect(upload).toHaveBeenCalledTimes(2)
    expect(setPhotos).toHaveBeenLastCalledWith(expect.any(Number), { ownerPhotoFileId: 'f1', fromCamera: ['f1'] })
  })

  it('signing out clears what the phone keeps; another person never sends a photo that is not theirs', async () => {
    upload.mockRejectedValueOnce(ApiError.network())
    photoOutbox.add(qc, 'OWNER', blob(), 'blob:1')
    await settle()
    expect(await loadPhotos('u1', 's1')).toHaveLength(1)
    photoOutbox.clear()
    expect(await loadPhotos('u1', 's1')).toEqual([])
    // A photo left by someone else on this phone: deleted, not sent, not shown
    await keepPhoto({ key: 'theirs', userId: 'u9', shopId: 's1', kind: 'FRONT', replaces: null, blob: blob(), fileId: null, upAt: null })
    upload.mockClear()
    await photoOutbox.resume(qc, 'u1')
    await settle()
    expect(states()).toEqual([])
    expect(upload).not.toHaveBeenCalled()
    expect(await loadPhotos('u9', 's1')).toEqual([])
  })

  it('a person in two salons: a photo waiting for one salon is never sent into the other, and is dropped', async () => {
    upload.mockRejectedValueOnce(ApiError.network())
    photoOutbox.add(qc, 'OWNER', blob(), 'blob:1')   // taken for salon s1
    await settle()
    expect(await loadPhotos('u1', 's1')).toHaveLength(1)
    photoOutbox.closeForTests()
    // The app opens on the person's other salon, s2
    qc = new QueryClient()
    shopRead.mockResolvedValue({ id: 's2', version: 4 } as unknown as Shop)
    upload.mockClear()
    await photoOutbox.resume(qc, 'u1')
    await settle()
    expect(states()).toEqual([])
    expect(upload).not.toHaveBeenCalled()
    expect(setPhotos).not.toHaveBeenCalledWith(4, expect.anything())
    expect(await loadPhotos('u1', 's2')).toEqual([])
  })

  it('taking a photo again, or removing a failed one, takes it off the phone too', async () => {
    upload.mockRejectedValueOnce(ApiError.network()).mockRejectedValueOnce(new ApiError(400, { code: 'VALIDATION_FAILED', message: 'Send a file.' }))
    photoOutbox.add(qc, 'OWNER', blob(), 'blob:1')
    await settle()
    photoOutbox.add(qc, 'OWNER', blob(), 'blob:2')   // taken again: replaces the one waiting
    await settle()
    expect(await loadPhotos('u1', 's1')).toHaveLength(1)
    expect(states()).toEqual(['OWNER:failed'])
    photoOutbox.drop(renderHook(() => usePhotoJobs()).result.current[0].key)
    expect(await loadPhotos('u1', 's1')).toEqual([])
  })

  it('the same photo twice: the reason the server gives, in the app\'s words, not "Some fields are not valid"', async () => {
    upload.mockResolvedValue(stored('f1'))
    setPhotos.mockRejectedValueOnce(new ApiError(400, { code: 'VALIDATION_FAILED', message: 'Some fields are not valid', details: { insidePhotoFileIds: 'each photo once, and not the front photo again' } }))
    photoOutbox.add(qc, 'INSIDE', blob(), 'blob:1')
    await settle()
    expect(renderHook(() => usePhotoJobs()).result.current.map((j) => j.error)).toEqual(['Inside photos: this photo is already added. Take a different one.'])
  })

  it('signed out while one was going up, and somebody else signed in: it stops there', async () => {
    let up = (_: unknown) => {}
    upload.mockImplementationOnce(() => new Promise((r) => { up = r as typeof up }))
    photoOutbox.add(qc, 'OWNER', blob(), 'blob:1')
    await settle()
    photoOutbox.clear()
    useSession.setState({ user: { id: 'u2' } as never })
    up(stored('f1'))
    await settle()
    expect(setPhotos).not.toHaveBeenCalled()
    expect(states()).toEqual([])
  })

  describe('inside photos: 1 to 3, and a salon that has more keeps them all', () => {
    const inside = (...ids: string[]) => photos.mockResolvedValue({ photos: ids.map((id) => ({ id, kind: 'INSIDE' })) } as unknown as Awaited<ReturnType<typeof shopApi.photos>>)
    const saved = () => setPhotos.mock.lastCall?.[1].insidePhotoFileIds
    it.each([
      ['none yet', [], ['new']],
      ['one', ['a'], ['a', 'new']],
      ['two', ['a', 'b'], ['a', 'b', 'new']],
    ])('%s: a new one goes to the end', async (_, had, then) => {
      inside(...had)
      upload.mockResolvedValue(stored('new'))
      photoOutbox.add(qc, 'INSIDE', blob(), 'blob:1')
      await settle()
      expect(saved()).toEqual(then)
      expect(states()).toEqual([])
    })
    it.each([[['a', 'b', 'c']], [['a', 'b', 'c', 'd', 'e', 'f']]])('%j there already (another phone): nothing is saved, the new one stays on the phone and says why', async (had) => {
      inside(...had)
      upload.mockResolvedValue(stored('new'))
      photoOutbox.add(qc, 'INSIDE', blob(), 'blob:1')
      await settle()
      expect(setPhotos).not.toHaveBeenCalled()
      expect(states()).toEqual(['INSIDE:failed'])
      expect(renderHook(() => usePhotoJobs()).result.current[0].error).toBe('You already have 3 inside photos. Remove one, then tap Try again.')
      expect(await loadPhotos('u1', 's1')).toHaveLength(1)
      // One removed, then "Try again": it goes up without being sent as a file again
      inside('a', 'b')
      photoOutbox.retry(renderHook(() => usePhotoJobs()).result.current[0].key)
      await settle()
      expect(saved()).toEqual(['a', 'b', 'new'])
      expect(upload).toHaveBeenCalledTimes(1)
    })
    it.each([
      [['a'], 'a', ['new']],
      [['a', 'b', 'c'], 'b', ['a', 'new', 'c']],
      [['a', 'b', 'c', 'd', 'e', 'f'], 'f', ['a', 'b', 'c', 'd', 'e', 'new']],
    ])('one of %j taken again with no internet: it goes up later, in its place, and the others all stay', async (had, again, then) => {
      inside(...had)
      upload.mockRejectedValueOnce(ApiError.network()).mockResolvedValue(stored('new'))
      photoOutbox.add(qc, 'INSIDE', blob(), 'blob:1', again)
      await settle()
      expect(states()).toEqual(['INSIDE:waiting'])
      expect(setPhotos).not.toHaveBeenCalled()
      window.dispatchEvent(new Event('online'))
      await settle()
      expect(saved()).toEqual(then)
      expect(states()).toEqual([])
    })
    it('six in another order, or one removed: the whole list as it then is', async () => {
      inside('a', 'b', 'c', 'd', 'e', 'f')
      await Promise.all([photoOutbox.arrange(qc, (ids) => ['f', ...ids.filter((x) => x !== 'f')]), settle()])
      expect(saved()).toEqual(['f', 'a', 'b', 'c', 'd', 'e'])
      await Promise.all([photoOutbox.arrange(qc, (ids) => ids.filter((x) => x !== 'c')), settle()])
      expect(saved()).toEqual(['a', 'b', 'd', 'e', 'f'])
    })
  })
})
