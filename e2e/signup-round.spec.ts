import type { BrowserContext, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { asksFirst, expect, languageKept, signedIn, takePhoto, test } from './helpers'

/** A salon that said its kind and staff number (step 1). */
const KIND = { category: 'BEAUTY_PARLOUR', staffCount: 'FROM_3_TO_5' }

/** Inside photos the salon has (uploaded as SHOP_PHOTO), in order. */
function inside(api: MockApi, ids: string[]) {
  for (const id of ids) api.files.push({ id, purpose: 'SHOP_PHOTO', contentType: 'image/jpeg', sizeBytes: 1000, originalName: null, createdAt: new Date().toISOString(), duplicate: false })
  api.insidePhotoIds = [...ids]
}

/** The camera gives a picture that is all black (a dark room): the phone's own check says so. */
async function darkCamera(context: BrowserContext) {
  await context.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas')
      c.width = 640
      c.height = 480
      const ctx = c.getContext('2d')!
      const paint = () => {
        ctx.fillStyle = '#050505'
        ctx.fillRect(0, 0, 640, 480)
      }
      paint()
      window.setInterval(paint, 100)
      return c.captureStream(10)
    }
  })
}

const sends = (api: MockApi) => api.calls.filter((c) => c.path.endsWith('/shops/me/submit')).length
/** What runs past the right edge (the photo strip scrolls sideways on purpose: inside it doesn't count). */
const at360 = (page: Page) => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => !e.closest('[data-scroll-x]') && !e.closest('.leaflet-container') && e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))

test('sent back photo by photo (4.19): only the wrong ones, each with its reason and the camera; Send again opens when all are taken again', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND })
  inside(api, ['f-in1', 'f-in2'])
  api.sendPhotosBack([
    { photoId: 'f-shop', reasons: ['BOARD_NOT_VISIBLE'] },
    { photoId: 'f-in2', reasons: ['SHOWS_A_FACE', 'TOO_DARK'] },
  ])
  // The older apps' general codes are there too; this app leaves them out and shows the photos instead
  expect(api.shop!.statusReasonCodes).toEqual(expect.arrayContaining(['BOARD_NOT_VISIBLE', 'INSIDE_PHOTOS']))
  await page.goto('/')
  await expect(page).toHaveURL(/\/register\/review$/)
  await expect(page.getByRole('heading', { name: '2 things to fix' })).toBeVisible()
  await expect(page.getByText('Everything else is fine and stays as it is.')).toBeVisible()
  await expect(page.getByText("We can't read the board. Take it from further back.")).toBeVisible()
  await expect(page.getByText("This one shows a customer's face. Take it when the chair is empty.")).toBeVisible()
  await expect(page.getByText('Too dark to see your salon. Switch on all lights, or take it in daylight.')).toBeVisible()
  await expect(page.getByText("The salon's name board can't be seen in the photo")).toHaveCount(0)   // the general code
  await asksFirst(page, page.getByRole('button', { name: 'Fix 2 more to send' }))

  // The front: its reason and the camera, one tap away; the owner's photo is fine and isn't asked for
  await page.getByRole('link', { name: 'Take it again' }).first().click()
  await expect(page).toHaveURL(/\/register\/photos\?part=front&from=review$/)
  await takePhoto(page, page.getByRole('button', { name: 'Take it again' }))
  await page.getByRole('button', { name: 'Back to the review' }).click()
  await expect(page.getByRole('heading', { name: '1 thing to fix' })).toBeVisible()
  // The inside one: taken again in its place, the order kept
  await page.getByRole('link', { name: 'Take it again' }).click()
  await takePhoto(page, page.getByRole('button', { name: 'Take it again' }).first())
  await expect.poll(() => api.insidePhotoIds[0]).toBe('f-in1')
  await expect.poll(() => api.insidePhotoIds.includes('f-in2')).toBe(false)
  await page.getByRole('button', { name: 'Back to the review' }).click()
  await expect(page.getByRole('heading', { name: /to fix$/ })).toHaveCount(0)
  expect(sends(api)).toBe(0)
  await page.getByRole('button', { name: 'Send again' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.shop!.status).toBe('PENDING_VISIT')
})

test('slow or no internet while photos go up (R20, 4.16): each waits on the phone as "Saved on this phone", the owner keeps going, and both go up by themselves, once each, when the network is back', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND, ownerPhotoFileId: null, shopPhotoFileId: null, shopVideoFileId: null })
  await page.goto('/register/photos?part=owner')
  await expect(page.getByRole('heading', { name: 'Your photo' })).toBeVisible()
  api.offline = true   // every request fails as it does with no network
  await takePhoto(page, page.getByRole('button', { name: 'Open the camera' }))
  await expect(page.getByText('Saved on this phone')).toBeVisible()
  await expect(page.getByText('Slow internet. Your photos are safe on this phone and go up by themselves. Keep going.')).toBeVisible()
  // Nothing stops them: on to the front, which waits too
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page.getByRole('heading', { name: 'The front of your salon' })).toBeVisible()
  await takePhoto(page, page.getByRole('button', { name: 'Open the camera' }))
  await expect(page.getByText('Saved on this phone')).toBeVisible()
  expect(api.shop!.ownerPhotoFileId).toBeNull()
  expect(api.shop!.shopPhotoFileId).toBeNull()
  expect(api.files.filter((f) => f.purpose === 'OWNER_PHOTO' || f.purpose === 'SHOP_PHOTO')).toHaveLength(0)

  // The phone says it is back: both go up, one after the other, each file once
  api.offline = false
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(() => [api.shop!.ownerPhotoFileId, api.shop!.shopPhotoFileId].every((id) => typeof id === 'string')).toBe(true)
  await expect(page.getByText('Saved on this phone')).toHaveCount(0)
  await expect(page.getByText(/^Slow internet\./)).toHaveCount(0)
  expect(api.files.filter((f) => f.purpose === 'OWNER_PHOTO')).toHaveLength(1)
  expect(api.files.filter((f) => f.purpose === 'SHOP_PHOTO')).toHaveLength(1)
  expect(api.fromCamera).toHaveLength(2)
})

test('the app is closed while a photo waits (R34, Ananya H2): after opening it again the photo is still there as "Saved on this phone", and goes up once when the network is back', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND, ownerPhotoFileId: null, shopPhotoFileId: null, shopVideoFileId: null })
  await page.goto('/register/photos?part=owner')
  api.offlineUploads = true
  await takePhoto(page, page.getByRole('button', { name: 'Open the camera' }))
  await expect(page.getByText('Saved on this phone')).toBeVisible()
  expect(api.files.filter((f) => f.purpose === 'OWNER_PHOTO')).toHaveLength(0)

  // The app is closed and opened again (a new page: nothing in its memory; the phone's storage stays)
  page.on('dialog', (d) => void d.accept())
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your photo' })).toBeVisible()
  await expect(page.getByText('Saved on this phone')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save and continue' })).toBeEnabled()   // the step counts it as taken
  expect(api.shop!.ownerPhotoFileId).toBeNull()

  // The network is back: it goes up by itself, once, and leaves the phone
  api.offlineUploads = false
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(() => api.shop!.ownerPhotoFileId).not.toBeNull()
  await expect(page.getByText('Saved on this phone')).toHaveCount(0)
  expect(api.files.filter((f) => f.purpose === 'OWNER_PHOTO')).toHaveLength(1)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your photo' })).toBeVisible()
  expect(api.files.filter((f) => f.purpose === 'OWNER_PHOTO')).toHaveLength(1)   // nothing left to send
  await expect(page.getByText('Saved on this phone')).toHaveCount(0)
})

test('the website open twice while sign-up photos wait: each goes up and is saved once, and neither tab goes on showing it as waiting', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND, ownerPhotoFileId: null, shopPhotoFileId: null, shopVideoFileId: null })
  api.insidePhotoIds = []
  await page.goto('/register/photos?part=inside')
  api.offlineUploads = true
  await takePhoto(page, page.getByRole('group', { name: 'Inside your salon' }).getByRole('button', { name: /Chairs and mirrors/ }))
  const waiting = (p: Page) => p.getByRole('img', { name: 'Photo 1 of 1. Saved on this phone' })
  await expect(waiting(page)).toBeVisible()
  const other = await context.newPage()
  await other.goto('/register/photos?part=inside')
  await expect(waiting(other)).toBeVisible()
  api.offlineUploads = false
  await Promise.all([page, other].map((p) => p.evaluate(() => window.dispatchEvent(new Event('online')))))
  for (const p of [page, other]) await expect(waiting(p)).toHaveCount(0)
  await page.waitForTimeout(500)
  expect(api.files.filter((f) => f.purpose === 'SHOP_PHOTO')).toHaveLength(1)
  expect(api.insidePhotoIds).toHaveLength(1)
  expect(api.fromCamera).toHaveLength(1)
  // The tab that didn't send it shows it too
  for (const p of [page, other]) await expect(p.getByRole('button', { name: /^Photo 1 of 1/ })).toHaveCount(1)
})

test('photos left on the phone are looked for again when the photos step opens, and when the phone is back online (Ananya R1)', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND, ownerPhotoFileId: null, shopPhotoFileId: null, shopVideoFileId: null })
  await page.goto('/register')
  await expect(page.getByRole('heading').first()).toBeVisible()
  // A photo is on the phone that the start didn't find (no internet then): put it in the phone's storage now
  const put = (key: string, kind: string) =>
    page.evaluate(
      async ([k, userId, shopId, kd]) => {
        const db = await new Promise<IDBDatabase>((res, rej) => {
          const r = indexedDB.open('clozest-partner-photos', 1)
          r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'key' })
          r.onsuccess = () => res(r.result)
          r.onerror = () => rej(r.error)
        })
        await new Promise<void>((res, rej) => {
          const tx = db.transaction('photos', 'readwrite')
          tx.objectStore('photos').put({ key: k, userId, shopId, kind: kd, replaces: null, blob: new Blob(['x'], { type: 'image/jpeg' }), fileId: null, upAt: null })
          tx.oncomplete = () => res()
          tx.onerror = () => rej(tx.error)
        })
      },
      [key, api.user.id, api.shop!.id, kind] as const,
    )
  await put('p-left-1', 'OWNER')
  api.offlineUploads = true
  // The step opens (inside the app): the photo is found and shown
  await page.evaluate(() => {
    history.pushState({}, '', '/register/photos?part=owner')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.getByText('Saved on this phone')).toBeVisible()
  // Another is left meanwhile; the phone says it is back online: found without reopening the step, and both go up
  await put('p-left-2', 'FRONT')
  api.offlineUploads = false
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect.poll(() => api.shop!.ownerPhotoFileId).not.toBeNull()
  await expect.poll(() => api.shop!.shopPhotoFileId).not.toBeNull()
})

test('a photo waiting on the phone is forgotten when the owner signs out: the next sign-in sees and sends none of it', async ({ page, context, api }) => {
  await languageKept(context)
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/setup/photos')
  api.offlineUploads = true
  const front = page.locator('section', { has: page.getByRole('heading', { name: 'The front of your salon' }) })
  await takePhoto(page, front.getByRole('button', { name: 'Take it again' }))
  await expect(front.getByText('Saved on this phone')).toBeVisible()
  page.on('dialog', (d) => void d.accept())
  // The phone's own storage holds it now
  const kept = () => page.evaluate(() => new Promise<number>((resolve) => {
    const r = indexedDB.open('clozest-partner-photos', 1)
    r.onsuccess = () => {
      const q = r.result.transaction('photos').objectStore('photos').count()
      q.onsuccess = () => resolve(q.result)
    }
  }))
  expect(await kept()).toBe(1)
  await page.goto('/more')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/signin$/)
  await expect.poll(kept).toBe(0)
  // The same person signs in again with the network back: nothing is sent
  api.offlineUploads = false
  await page.getByLabel('Mobile number').fill(api.user.phone)
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel('Code').fill('123456')
  await expect(page).not.toHaveURL(/\/signin$/)
  await page.goto('/setup/photos')
  await expect(page.getByRole('heading', { name: 'Your photo' })).toBeVisible()
  await expect(page.getByText('Saved on this phone')).toHaveCount(0)
  expect(api.calls.filter((c) => c.method === 'PUT' && c.path === '/api/v1/shops/me/photos')).toHaveLength(0)
})

test('Send refused because a photo is still sent back (another phone) reads the photos again and lists it', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND })
  inside(api, ['f-in1', 'f-in2'])
  await page.goto('/register/review')
  // Everything read and ready on this phone first
  await expect(page.getByRole('button', { name: 'Send to Clozest' })).toBeEnabled()
  api.sendPhotosBack([{ photoId: 'f-owner', reasons: ['OWNER_PHOTO_UNCLEAR'] }])
  api.shop = { ...api.shop!, version: 3 }   // the page still has this version
  await page.getByRole('button', { name: 'Send to Clozest' }).click()
  await expect(page.getByRole('alert')).toContainText('Take the photos we sent back again first.')
  await expect(page.getByText("We can't see your face clearly. Face the light and fill the frame with your face.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fix 1 more to send' })).toBeVisible()
})

test('the phone says a photo is too dark at once, with "Use it anyway"; nothing is sent until it is kept', async ({ page, context, api }) => {
  await darkCamera(context)
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', shopPhotoFileId: null, ...KIND })
  await page.goto('/register/photos?part=front')
  await page.getByRole('button', { name: 'Open the camera' }).click()
  const camera = page.getByRole('dialog', { name: 'The front of your salon' })
  await expect(camera.getByText('Fit the whole board in the frame')).toBeVisible()
  await expect(camera.getByRole('button', { name: /gallery/i })).toHaveCount(0)
  await camera.getByRole('button', { name: 'Take the photo' }).click()
  await expect(camera.getByRole('heading', { name: 'Too dark to see your salon' })).toBeFocused()
  await expect(camera.getByText('Switch on all lights, or take it in daylight.')).toBeVisible()
  expect(api.calls.some((c) => c.path.startsWith('/api/v1/files'))).toBe(false)
  // Take it again opens the camera again; Use it anyway keeps it (the check can be wrong)
  await camera.getByRole('button', { name: 'Take it again' }).click()
  await camera.getByRole('button', { name: 'Take the photo' }).click()
  await camera.getByRole('button', { name: 'Use it anyway' }).click()
  await expect.poll(() => api.shop!.shopPhotoFileId).not.toBe(null)
})

test('the camera refused: what to do, "Do it later" keeps what is done', async ({ page, context, api }) => {
  await context.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Permission denied', 'NotAllowedError')
    }
  })
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', shopPhotoFileId: null, ...KIND })
  await page.goto('/register/photos?part=front')
  await page.getByRole('button', { name: 'Open the camera' }).click()
  const sheet = page.getByRole('dialog', { name: 'Your camera is off for Clozest Partner' })
  await expect(sheet.getByText("Allow the camera for this website in your browser's settings. Then tap Open the camera again.")).toBeVisible()
  await sheet.getByRole('button', { name: 'Do it later' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'The front of your salon' })).toBeVisible()
  expect(api.shop!.ownerPhotoFileId).toBe('f-owner')
})

test('part of a brand: its name and this branch\'s, checked by our team; customers see it only once approved', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', category: null, staffCount: null })
  await page.goto('/register/salon')
  await page.getByRole('radio', { name: 'Unisex Salon' }).click()
  await page.getByRole('radio', { name: '10+' }).click()
  // Tapped with one question open: that one is marked
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page.getByRole('alert')).toHaveText('Answer this one too.')
  await expect(page.getByRole('radio', { name: 'No', exact: true })).toBeFocused()
  await page.getByRole('radio', { name: 'Yes' }).click()
  const sheet = page.getByRole('dialog', { name: 'Tell us about the brand' })
  await expect(sheet.getByText('We check the brand first. Customers see it once our team has approved it.')).toBeVisible()
  await sheet.getByLabel('Brand name on the board').fill('Silver Comb')
  // No internet: what she typed stays
  await sheet.getByLabel('Which branch is this?').fill('Yapral')
  api.offline = true
  await sheet.getByRole('button', { name: 'Save and continue' }).click()
  await expect(sheet.getByRole('alert')).toBeVisible()
  await expect(sheet.getByLabel('Which branch is this?')).toHaveValue('Yapral')
  api.offline = false
  await sheet.getByRole('button', { name: 'Save and continue' }).click()
  // The owner's photo and the front are there already: the first part not done
  await expect(page).toHaveURL(/\/register\/photos/)
  expect(api.calls.filter((c) => c.method === 'PATCH').at(-1)!.body).toEqual({ version: 3, category: 'UNISEX_SALON', staffCount: 'OVER_10', brandName: 'Silver Comb', branchName: 'Yapral' })
  expect(api.shop).toMatchObject({ level: null, levelRequested: 'CITY_BRAND', brandName: 'Silver Comb', branchName: 'Yapral' })
  // Coming back: her answer is there; not a brand after all: the names go
  await page.goto('/register/review')
  await expect(page.getByText('Silver Comb, Yapral')).toBeVisible()
  await page.goto('/register/salon?from=review')
  await expect(page.getByRole('radio', { name: 'Yes' })).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('radio', { name: 'No', exact: true }).click()
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page).toHaveURL(/\/register\/review$/)
  expect(api.shop).toMatchObject({ levelRequested: null, brandName: null, branchName: null })
})

test('inside photos (4.11, 4.12): 1 to 3; tap one to show it first or remove it; no add box at 3, and the last one can go only while signing up', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND })
  inside(api, [])
  await page.goto('/register/photos?part=inside')
  await expect(page.getByText('Take 1 to 3. Good photos bring more bookings.')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'None yet, take at least 1' })).toBeVisible()
  const group = page.getByRole('group', { name: 'Inside your salon' })
  const boxes = group.getByRole('button', { name: /Chairs and mirrors|Hair wash|Waiting place|Another room/ })
  await expect(boxes).toHaveCount(3)
  inside(api, ['f-in1', 'f-in2'])
  await page.reload()
  await expect(page.getByText('2 of 3')).toBeVisible()
  await expect(group.getByText('Shown first')).toHaveCount(1)
  await group.getByRole('button', { name: /^Photo \d of \d/ }).nth(1).click()
  await page.getByRole('dialog', { name: 'This photo' }).getByRole('button', { name: 'Show it first' }).click()
  await expect.poll(() => api.insidePhotoIds).toEqual(['f-in2', 'f-in1'])
  // Another order needs no re-check: nothing new to look at
  expect(api.photoStates['f-in2']).toBeUndefined()
  // The third fills the last place, and no empty box is left
  await takePhoto(page, boxes.first())
  await expect(page.getByText('3 of 3')).toBeVisible()
  await expect(boxes).toHaveCount(0)
  await expect.poll(() => api.insidePhotoIds.length).toBe(3)   // the screen counts one still on its way
  await group.getByRole('button', { name: /^Photo \d of \d/ }).nth(1).click()
  await page.getByRole('dialog', { name: 'This photo' }).getByRole('button', { name: 'Remove it' }).click()
  await expect.poll(() => api.insidePhotoIds.length).toBe(2)
  await expect(page.getByText('2 of 3')).toBeVisible()
})

test('a salon with 6 inside photos from before keeps them all: another order, one taken again with no internet, one removed; none can be added', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  Object.assign(api.shop!, KIND)
  const six = ['f-in1', 'f-in2', 'f-in3', 'f-in4', 'f-in5', 'f-in6']
  inside(api, six)
  await page.goto('/setup/photos')
  const group = page.getByRole('group', { name: 'Inside your salon' })
  await expect(page.getByText('6 photos', { exact: true })).toBeVisible()
  await expect(page.getByText('Customers see your first 3.')).toBeVisible()
  await expect(group.getByRole('button', { name: /Chairs and mirrors|Hair wash|Waiting place|Another room/ })).toHaveCount(0)
  const photo = (n: number) => group.getByRole('button', { name: new RegExp(`^Photo ${n} of`) })
  await photo(6).click()
  await page.getByRole('dialog', { name: 'This photo' }).getByRole('button', { name: 'Show it first' }).click()
  await expect.poll(() => api.insidePhotoIds).toEqual(['f-in6', 'f-in1', 'f-in2', 'f-in3', 'f-in4', 'f-in5'])
  await expect(page.getByRole('dialog', { name: 'This photo' })).toBeHidden()   // the screen has the new order too
  // The fifth taken again while there is no internet: it waits on the phone, then takes its place, and no other goes
  api.offlineUploads = true
  await photo(5).click()
  await takePhoto(page, page.getByRole('dialog', { name: 'This photo' }).getByRole('button', { name: 'Take it again' }))
  await expect(group.getByRole('button', { name: 'Photo 5 of 6. Saved on this phone' })).toBeVisible()
  expect(api.insidePhotoIds).toHaveLength(6)
  api.offlineUploads = false
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(() => api.insidePhotoIds.includes('f-in4')).toBe(false)
  expect(api.insidePhotoIds).toEqual(['f-in6', 'f-in1', 'f-in2', 'f-in3', expect.any(String), 'f-in5'])
  await photo(2).click()
  await page.getByRole('dialog', { name: 'This photo' }).getByRole('button', { name: 'Remove it' }).click()
  await expect(page.getByText('5 photos', { exact: true })).toBeVisible()
  expect(api.insidePhotoIds).toEqual(['f-in6', 'f-in2', 'f-in3', expect.any(String), 'f-in5'])
})

test('a salon already on Clozest (4.22): one slim row on Today for the owner opens the kind and the inside photos; gone when done', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/salon/day')
  const row = page.getByRole('link', { name: /Complete your salon page/ })
  await expect(row).toBeVisible()
  await expect(row).toContainText('Kind of salon and inside photos')
  await row.click()
  await expect(page.getByText('Customers can now search by these. Your salon stays open for bookings meanwhile.')).toBeVisible()
  await page.getByRole('link', { name: /Kind of salon and people/ }).click()
  await page.getByRole('radio', { name: "Men's Salon" }).click()
  await page.getByRole('radio', { name: '1–2' }).click()
  await page.getByRole('radio', { name: 'No', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  // Back where it was opened from; the kind needs no code and leave the salon live
  await expect(page).toHaveURL(/\/setup\/complete$/)
  expect(api.shop).toMatchObject({ status: 'APPROVED', category: 'MENS_SALON', staffCount: 'FROM_1_TO_2', brandName: null })
  await expect(page.getByText("Men's Salon · 1–2")).toBeVisible()
  // With two inside photos too, the row is gone from Today
  inside(api, ['f-in1', 'f-in2'])
  await page.goto('/salon/day')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: /Complete your salon page/ })).toHaveCount(0)
  // A helper never sees it
  api.approvedSalon('HELPER')
  api.insidePhotoIds = []
  await page.goto('/salon/day')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: /Complete your salon page/ })).toHaveCount(0)
})

for (const lang of ['en', 'te', 'hi'] as const) {
  test(`${lang} at 360 px with 130% text and long names: the kind and Check and send run past no edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await signedIn(context, api)
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = '130%'
      })
    }, lang)
    const name = lang === 'te' ? 'శ్రీ వెంకటేశ్వర యూనిసెక్స్ సెలూన్ అండ్ బ్యూటీ పార్లర్' : lang === 'hi' ? 'श्री गणेश यूनिसेक्स सैलून एंड ब्यूटी पार्लर' : 'Sri Venkateswara Unisex Salon and Beauty Parlour'
    api.shop = MockApi.shopOf({ status: 'DRAFT', name, ownerName: lang === 'te' ? 'వెంకట సుబ్రహ్మణ్యం' : 'Venkata Subrahmanyam', ...KIND, levelRequested: 'CITY_BRAND', brandName: 'Silver Comb Hair and Beauty', branchName: 'Yapral Main Road' })
    inside(api, ['f-in1', 'f-in2', 'f-in3'])
    for (const path of ['/register/salon', '/register/photos?part=inside', '/register/review']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
      expect(await at360(page), `${lang} ${path}`).toEqual([])
    }
  })
}
