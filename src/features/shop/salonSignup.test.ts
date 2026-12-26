import { describe, expect, it } from 'vitest'
import { cameraTrouble } from '../../components/LiveCamera'
import { barPercent, recorderType, VIDEO_KEEP_FROM } from '../../components/LiveVideo'
import { VIDEO_MAX_SECONDS, VIDEO_MIN_SECONDS } from '../../lib/salonVideo'
import { partsDone, partToOpen } from './SalonPhotos'
import { kindDone, brandAnswer } from './SalonKind'
import { photoReasonText, PHOTO_GENERAL_CODES } from './photoReasons'

const shop = { ownerPhotoFileId: 'o', shopPhotoFileId: 'f', shopVideoFileId: null }

describe('the photos step opens where the owner left off', () => {
  it('the first part not done; one still on its way counts (only Send waits for it)', () => {
    expect(partToOpen(null, partsDone({ ...shop, ownerPhotoFileId: null }, 0, []))).toBe('owner')
    expect(partToOpen(null, partsDone(shop, 1, []))).toBe('inside')
    expect(partToOpen(null, partsDone(shop, 1, [{ kind: 'INSIDE', replaces: null, state: 'waiting' }]))).toBe('video')
    // A photo taken again in another's place adds none
    expect(partToOpen(null, partsDone(shop, 1, [{ kind: 'INSIDE', replaces: 'x', state: 'sending' }]))).toBe('inside')
    expect(partToOpen(null, partsDone({ ...shop, shopVideoFileId: 'v' }, 2, []))).toBe('video')
  })
  it('a photo that failed does not count (Ananya M4): its part is still to do, and so are the 2 inside photos', () => {
    expect(partsDone({ ...shop, ownerPhotoFileId: null }, 0, [{ kind: 'OWNER', replaces: null, state: 'failed' }]).owner).toBe(false)
    expect(partsDone({ ...shop, shopPhotoFileId: null }, 0, [{ kind: 'FRONT', replaces: null, state: 'failed' }]).front).toBe(false)
    expect(partsDone({ ...shop, shopPhotoFileId: null }, 0, [{ kind: 'FRONT', replaces: null, state: 'waiting' }]).front).toBe(true)
    // One inside photo up, the second refused: still one short
    expect(partsDone(shop, 1, [{ kind: 'INSIDE', replaces: null, state: 'failed' }]).inside).toBe(false)
    expect(partToOpen(null, partsDone(shop, 1, [{ kind: 'INSIDE', replaces: null, state: 'failed' }]))).toBe('inside')
    expect(partsDone(shop, 1, [{ kind: 'INSIDE', replaces: null, state: 'sending' }]).inside).toBe(true)
  })
  it('the part asked for, when it is one; anything else is ignored', () => {
    expect(partToOpen('front', partsDone(shop, 0, []))).toBe('front')
    expect(partToOpen('licence', partsDone(shop, 0, []))).toBe('inside')
  })
})

describe('the in-app video', () => {
  it('Stop opens at 20 seconds, inside what the backend takes', () => {
    expect(VIDEO_KEEP_FROM).toBeGreaterThanOrEqual(VIDEO_MIN_SECONDS)
    expect(VIDEO_KEEP_FROM).toBeLessThan(VIDEO_MAX_SECONDS)
    expect(barPercent(0)).toBe(0)
    expect(barPercent(VIDEO_MAX_SECONDS)).toBe(100)
    expect(barPercent(VIDEO_MAX_SECONDS + 10)).toBe(100)
  })
  it('MP4 where the phone makes it, else WebM; nothing when neither', () => {
    expect(recorderType((t) => t === 'video/mp4')).toBe('video/mp4')
    expect(recorderType((t) => t.startsWith('video/webm'))).toBe('video/webm;codecs=vp8,opus')
    expect(recorderType(() => false)).toBe('')
  })
})

describe('why the camera did not open', () => {
  it('refused, none, or busy', () => {
    expect(cameraTrouble(new DOMException('x', 'NotAllowedError'))).toBe('denied')
    expect(cameraTrouble(new DOMException('x', 'NotFoundError'))).toBe('none')
    expect(cameraTrouble(new DOMException('x', 'NotReadableError'))).toBe('busy')
    expect(cameraTrouble('?')).toBe('busy')
  })
})

describe('kind, people and brand', () => {
  it('done with the kind and the people; no level is asked', () => {
    expect(kindDone({ category: 'OTHER', staffCount: 'OVER_10' })).toBe(true)
    expect(kindDone({ category: 'OTHER', staffCount: null })).toBe(false)
  })
  it('part of a brand: yes with its name, no once the rest is saved without one, else not answered yet', () => {
    expect(brandAnswer({ category: 'OTHER', staffCount: 'OVER_10', brandName: 'Mint & Rose' })).toBe(true)
    expect(brandAnswer({ category: 'OTHER', staffCount: 'OVER_10', brandName: null })).toBe(false)
    expect(brandAnswer({ category: null, staffCount: null, brandName: null })).toBeNull()
  })
})

describe('a photo sent back says why and how to fix it', () => {
  it('each of the backend reasons has its own words; an unknown one still says to take it again', () => {
    for (const r of ['BOARD_NOT_VISIBLE', 'OWNER_PHOTO_UNCLEAR', 'TOO_DARK', 'SHAKY', 'SHOWS_A_FACE', 'NOT_THIS_SALON']) {
      expect(photoReasonText('FRONT', r).fix).not.toBe(photoReasonText('FRONT', 'SOMETHING_NEW').fix)
    }
    expect(photoReasonText('OWNER', 'TOO_DARK').fix).toContain('face')
    expect(PHOTO_GENERAL_CODES).toContain('INSIDE_PHOTOS')
  })
})
