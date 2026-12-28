import { addDays, MockApi, todayIst } from './mockApi'
import { asksFirst, expect, recordVideo, signedIn, takePhoto, test, myDoor } from './helpers'

/** A salon that said what kind it is and how many work there (sign-up, step 1). */
const KIND = { category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' }

test('a new owner signs up, registers the salon in five steps and waits while our team checks it', async ({ page, api }) => {
  // A new phone: the language first, then what Clozest offers salons (the About page), then sign-up from there
  await page.goto('/')
  await expect(page).toHaveURL(/\/language$/)
  await page.getByRole('button', { name: /^English/ }).click()
  await expect(page).toHaveURL(/\/about$/)
  await page.getByRole('link', { name: 'Sign in or sign up' }).click()
  await expect(page).toHaveURL(/\/signin$/)
  await page.getByLabel('Mobile number').fill('98480 12345')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel('Code').fill('123456')
  // A new account agrees to the privacy policy first (18 or over): the button waits for the tick
  await expect(page).toHaveURL(/\/welcome\/agree$/)
  await asksFirst(page, page.getByRole('button', { name: 'Agree and continue' }))
  await page.getByRole('checkbox', { name: /I am 18 or older/ }).check()
  await page.getByRole('button', { name: 'Agree and continue' }).click()
  await expect.poll(() => api.calls.find((c) => c.path.endsWith('/auth/me/consent'))?.body).toEqual({ version: '2026-12-28', adult: true })
  await expect(page).toHaveURL(/\/welcome\/email$/)
  await page.getByLabel('Email').fill('ravi@example.com')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel('Code').fill('654321')
  await page.getByLabel('Your name').fill('Ravi Kumar')
  await page.getByRole('button', { name: 'Done' }).click()

  // No shop yet: the start screen
  await expect(page).toHaveURL(/\/start$/)
  await page.getByRole('button', { name: 'Register my salon' }).click()

  // Before you start (4.01): be at the salon, the photos and the video taken now, nobody visits, no papers
  await expect(page).toHaveURL(/\/register\/ready$/)
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible()
  await expect(page.getByText('Be at your salon')).toBeVisible()
  await expect(page.getByText('You, the front, 1 to 3 photos inside, and a 20–45 second video. Lights on.')).toBeVisible()
  await expect(page.getByText('Nobody has to visit you')).toBeVisible()
  await expect(page.getByText(/trade licence/i)).toHaveCount(0)
  await expect(page.getByText(/kirana|FSSAI/i)).toHaveCount(0)
  await page.getByRole('button', { name: "I'm at my salon. Let's start" }).click()

  // Step 1: details and the GPS pin, with the reminder by the location button
  await expect(page).toHaveURL(/\/register$/)
  await expect(page.getByText('Stand inside your salon, then tap “Use my location”.')).toBeVisible()
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page.getByText('Enter the salon name')).toBeVisible()
  await expect(page.getByText("Add the salon's location to continue.")).toBeVisible()
  await page.getByLabel('Salon name').fill('Shine Unisex Salon')
  await page.getByLabel('Owner’s name').fill('Ravi Kumar')
  await page.getByLabel('Shop number, building, street').fill('Shop 12, Ithum Tower')
  await page.getByLabel('Area').fill('Sector 62')
  await page.getByLabel('City').fill('Noida')
  await page.getByLabel('Pincode').fill('201309')
  await page.getByRole('button', { name: 'Use my location' }).click()
  await myDoor(page)
  await expect(page.getByRole('application', { name: /drag the pin/ })).toBeVisible()
  await expect(page.getByText('GPS was accurate to about 30 m.')).toBeVisible()
  // Nothing is picked for her: which number customers can call is hers to say
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page.getByText('Customers need a number to call.')).toBeVisible()
  expect(api.calls.some((c) => c.method === 'POST' && c.path === '/api/v1/shops')).toBe(false)
  await page.getByText('The one you sign in with', { exact: true }).click()
  await page.getByRole('button', { name: 'Save and continue' }).click()

  // Still step 1: what kind of salon, how many work there and whether it is part of a brand, on one page
  await expect(page).toHaveURL(/\/register\/salon$/)
  const create = api.calls.find((c) => c.method === 'POST' && c.path === '/api/v1/shops')!
  expect(create.body).toMatchObject({ name: 'Shine Unisex Salon', pincode: '201309', latitude: 28.627, longitude: 77.372, type: 'SALON' })
  expect(create.body).not.toHaveProperty('gstin')   // a salon has no GSTIN or Udyam number now
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)   // nothing chosen beforehand
  // Too early: the first question still open is marked and gets the focus; nothing is sent
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page.getByRole('alert')).toHaveText('Answer this one too.')
  await expect(page.getByRole('radio', { name: "Men's Salon" })).toBeFocused()
  await page.getByRole('radio', { name: "Men's Salon" }).click()
  await page.getByRole('radio', { name: 'Unisex Salon' }).click()   // one only: a second tap moves the choice
  await expect(page.getByRole('radiogroup', { name: 'What kind of salon is it?' }).getByRole('radio', { checked: true })).toHaveText(/Unisex Salon/)
  await page.getByRole('radio', { name: '3–5' }).click()
  // Part of a brand? Its name and the branch's are asked at once; changed her mind: no brand
  await page.getByRole('radio', { name: 'Yes' }).click()
  const brand = page.getByRole('dialog', { name: 'Tell us about the brand' })
  await brand.getByRole('button', { name: 'Save and continue' }).click()
  await expect(brand.getByLabel('Brand name on the board')).toBeFocused()
  await brand.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('radio', { name: 'No', exact: true }).click()
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page).toHaveURL(/\/register\/photos\?part=owner$/)
  // Its price group comes from its prices: no level is asked or sent
  expect(api.calls.filter((c) => c.method === 'PATCH').at(-1)!.body).toEqual({ version: 0, category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })

  // Step 2, one part at a time, every photo with the app's own camera after its examples; nothing from the gallery
  await expect(page.getByRole('heading', { name: 'Your photo' })).toBeFocused()
  await expect(page.getByText('Photos are taken now, with the camera. Not from the gallery.')).toBeVisible()
  await expect(page.locator('input[type="file"]')).toHaveCount(0)
  await takePhoto(page, page.getByRole('button', { name: 'Open the camera' }))
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page.getByRole('heading', { name: 'The front of your salon' })).toBeFocused()
  await expect(page.getByRole('img', { name: 'Like this' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'A poster' })).toBeVisible()
  await takePhoto(page, page.getByRole('button', { name: 'Open the camera' }))
  await page.getByRole('button', { name: 'Save and continue' }).click()
  // Inside: one is needed, and the camera is the one to tap
  await expect(page.getByRole('heading', { name: 'Inside your salon' })).toBeFocused()
  await expect(page.getByRole('status').filter({ hasText: 'None yet, take at least 1' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save and continue' })).toHaveCount(0)
  await takePhoto(page, page.getByRole('button', { name: 'Chairs and mirrors' }))
  await expect(page.getByText('1 of 3')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save and continue' })).toBeVisible()
  await takePhoto(page, page.getByRole('button', { name: 'Hair wash' }))
  await expect(page.getByText('2 of 3')).toBeVisible()
  await page.getByRole('button', { name: 'Save and continue' }).click()
  // The video: who sees it first, then recorded in the app, sideways
  await expect(page.getByText('Only our team sees this. Customers never do.')).toBeVisible()
  await recordVideo(page, 30)
  await expect(page.getByRole('button', { name: 'Replace video' })).toBeVisible()
  const uploads = api.calls.filter((c) => c.method === 'POST' && c.path.startsWith('/api/v1/files?'))
  expect(uploads.map((u) => u.path)).toEqual(['/api/v1/files?purpose=OWNER_PHOTO', ...Array(3).fill('/api/v1/files?purpose=SHOP_PHOTO')])
  expect(uploads.every((u) => MockApi.tokenHasShop(u.auth) && u.contentType?.startsWith('multipart/form-data'))).toBe(true)
  // Each photo is said to come from the app's camera; the inside ones go as the whole list, in order
  const puts = api.calls.filter((c) => c.method === 'PUT' && c.path === '/api/v1/shops/me/photos').map((c) => c.body as Record<string, unknown>)
  expect(puts.map((b) => Object.keys(b).filter((k) => k !== 'version').sort())).toEqual([
    ['fromCamera', 'ownerPhotoFileId'],
    ['fromCamera', 'shopPhotoFileId'],
    ['fromCamera', 'insidePhotoFileIds'],
    ['fromCamera', 'insidePhotoFileIds'],
  ])
  expect((puts[3].insidePhotoFileIds as string[]).length).toBe(2)
  expect(api.insidePhotoIds).toHaveLength(2)
  expect(api.calls.find((c) => c.path === '/api/v1/shops/me/video')!.body).toMatchObject({ fromCamera: true })
  expect(api.calls.find((c) => c.path === '/api/v1/files/video-uploads')!.body).toMatchObject({ durationSeconds: 30, contentType: expect.stringMatching(/^video\/(mp4|webm)$/) })
  expect(api.calls.some((c) => c.path.includes('registration-document'))).toBe(false)
  await page.getByRole('button', { name: 'Continue' }).click()

  // Step 3: services, ticked from the list with a price each, plus one of their own
  await expect(page).toHaveURL(/\/register\/services$/)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Tick at least one service')).toBeVisible()
  await page.getByLabel('Haircut').check()
  await page.getByRole('button', { name: 'Save 1 service and continue' }).click()
  await expect(page.getByText('Haircut: enter the price.')).toBeVisible()
  await page.getByLabel('Haircut price (₹)').fill('150')   // each row's boxes name their service
  // A service from the list comes with its picture: nothing to choose
  await expect(page.locator('li', { hasText: 'Haircut' }).getByText(/^Picture:/)).toHaveCount(0)
  await expect(page.locator('li', { hasText: 'Haircut' }).locator('svg[data-icon="HAIRCUT"]')).toBeVisible()
  await page.getByRole('button', { name: '+ Add your own service' }).click()
  await page.getByLabel('Service name').fill('Head massage')
  await expect(page.getByText(/^Picture:/)).toHaveText('Picture: Head massage')   // one typed in shows the picture it gets
  await page.locator('[id^="own-"][id$="-price"]').fill('100')
  await page.getByRole('button', { name: 'Save 2 services and continue' }).click()
  await expect(page).toHaveURL(/\/register\/hours$/)
  const batch = api.calls.find((c) => c.path === '/api/v1/salon/services/batch')!
  expect(batch.body).toEqual({
    services: [
      { name: 'Haircut', durationMinutes: 30, pricePaise: 15000, priceIsFrom: false, returnAfterDays: 21, icon: 'HAIRCUT', priceChecked: false },
      { name: 'Head massage', durationMinutes: 30, pricePaise: 10000, priceIsFrom: false, returnAfterDays: 14, icon: 'HEAD_MASSAGE', priceChecked: false },
    ],
  })

  // Step 4: opening hours, Sunday off
  await page.getByRole('switch', { name: 'Sun open' }).click()
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page).toHaveURL(/\/register\/review$/)
  const hours = api.calls.find((c) => c.method === 'PUT' && c.path === '/api/v1/salon/hours')!
  expect(hours.body).toMatchObject({ version: null })
  expect((hours.body as { days: unknown[] }).days).toHaveLength(6)

  // Step 5: check and send (4.17), split by who sees it, each row with its own Change
  const customers = page.getByRole('region', { name: 'Customers see' })
  await expect(customers.getByText('Unisex Salon', { exact: true })).toBeVisible()
  await expect(customers.getByText('Shop 12, Ithum Tower, Sector 62, Noida 201309')).toBeVisible()
  await expect(customers.getByText('Services: 2 added')).toBeVisible()
  await expect(customers.getByText('+91 98480 12345')).toBeVisible()
  await expect(customers.getByRole('link', { name: 'Change: Address' })).toBeVisible()
  const team = page.getByRole('region', { name: 'Only our team sees' })
  await expect(team.getByText('Ravi Kumar')).toBeVisible()
  await expect(team.getByText('3–5')).toBeVisible()
  await expect(page.getByText(/trade licence|visit/i)).toHaveCount(0)
  await expect(page.getByText('Sun: Closed')).toBeVisible()
  // A festival holiday though there are no barbers yet; no day is picked for him (one tap mustn't close tomorrow)
  // Closed days ahead are one row until it is opened, and the days show in it once closed again
  const ahead = page.getByRole('region', { name: 'Closed days ahead (optional)' })
  await expect(page.getByRole('button', { name: 'Pick a day to close' })).toHaveCount(0)
  await ahead.getByRole('button', { name: 'Add' }).click()
  await asksFirst(page, page.getByRole('button', { name: 'Pick a day to close' }))
  const diwali = addDays(todayIst(), 3)
  await page.getByLabel('Close the salon on').fill(diwali)
  await page.getByRole('button', { name: /^Close / }).click()
  await expect(page.getByRole('button', { name: 'Open again' })).toBeVisible()
  expect(api.closures).toEqual([expect.objectContaining({ date: diwali, barbers: 0 })])
  await ahead.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Open again' })).toHaveCount(0)
  await expect(ahead.getByRole('button', { name: 'Change' })).toBeVisible()
  // The owner cuts hair too: added as a barber with every service and the salon's hours, and off on the holiday
  await expect(page.getByText('Do you serve customers here yourself?')).toBeVisible()
  await page.getByRole('button', { name: 'Yes, add me' }).click()
  await expect(page.getByRole('status').filter({ hasText: "Customers can book you" })).toBeFocused()
  expect(api.closures).toEqual([expect.objectContaining({ date: diwali, barbers: 1 })])
  expect(api.staff).toHaveLength(1)
  expect(api.staff[0]).toMatchObject({ loginPhone: api.user.phone, serviceIds: ['v1', 'v2'].map(() => expect.any(String)) })
  expect((api.staff[0].hours as unknown[]).length).toBe(6)
  await page.getByRole('button', { name: 'Send to Clozest' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  // Being checked (4.18): no visit, no time promised, one useful thing to do meanwhile
  await expect(page.getByText("We're checking your salon")).toBeVisible()
  await expect(page.getByText('Our team is checking')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Next step' }).getByRole('link', { name: 'Open your page' })).toBeVisible()
  await expect(page.getByText('10234')).toBeVisible()

})

test('a half-done registration comes back where it was, with the field team’s reason when sent back', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', statusReason: 'The board in the photo is not readable.', shopPhotoFileId: null })
  await page.goto('/')
  // Sent back: the review, with the field team's reason and a link to each step
  await expect(page).toHaveURL(/\/register\/review$/)
  await expect(page.getByText('The board in the photo is not readable.')).toBeVisible()
  await page.getByRole('link', { name: 'Change: Address' }).click()
  await expect(page).toHaveURL(/\/register\?from=review$/)
  await expect(page.getByText('The board in the photo is not readable.')).toBeVisible()
  await expect(page.getByLabel('Salon name')).toHaveValue('Shine Unisex Salon')
  await expect(page.getByLabel('GSTIN')).toHaveCount(0)   // a salon has none now
  await page.getByLabel('Salon name').fill('Shine Unisex Salon & Spa')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  // Opened from the review: back to it, not on to Photos
  await expect(page).toHaveURL(/\/register\/review$/)
  const patch = api.calls.find((c) => c.method === 'PATCH')!
  expect(patch.body).toMatchObject({ version: 3, name: 'Shine Unisex Salon & Spa' })
  expect(patch.body).not.toHaveProperty('gstin')
  // The board screens stay closed until it is submitted
  await page.goto('/salon/day')
  await expect(page).toHaveURL(/\/register\/review$/)
})

test('an owner coming back to a registration lands on the first step not done, and the step pills jump', async ({ page, context, api }) => {
  await signedIn(context, api)
  // Before this round's app it said no kind: that comes first (still step 1)
  api.shop = MockApi.shopOf({ status: 'DRAFT', shopPhotoFileId: null })
  await page.goto('/')
  await expect(page).toHaveURL(/\/register\/salon$/)
  api.shop = MockApi.shopOf({ status: 'DRAFT', shopPhotoFileId: null, ...KIND })
  await page.goto('/')
  await expect(page).toHaveURL(/\/register\/photos\?part=front$/)
  // The first part not done: the front
  await expect(page.getByRole('heading', { name: 'The front of your salon' })).toBeFocused()
  // Every step is one tap away once the salon is saved
  await page.getByRole('link', { name: /Details/ }).click()
  await expect(page).toHaveURL(/\/register$/)
  await page.getByRole('link', { name: /Hours/ }).click()
  await expect(page).toHaveURL(/\/register\/hours$/)
  await page.getByRole('link', { name: /Send$/ }).click()
  await expect(page).toHaveURL(/\/register\/review$/)
  // The pin as a map, not numbers
  await expect(page.getByLabel("Map: your salon's pin, where customers find you")).toBeVisible()
})

test('typing is kept on the phone before the first save, and a stale save reloads the shop', async ({ page, context, api }) => {
  await signedIn(context, api)
  await page.goto('/register')
  await page.getByLabel('Salon name').fill('Shine')
  await page.reload()
  await expect(page.getByLabel('Salon name')).toHaveValue('Shine')

  api.shop = MockApi.shopOf({ status: 'DRAFT' })
  api.failOnce.set('/shops/me/submit', { status: 409, code: 'SHOP_CHANGED', message: 'Someone changed your shop. Reload and try again.' })
  await page.goto('/register/review')
  await page.getByRole('button', { name: 'Send to Clozest' }).click()
  await expect(page.getByText('Someone changed your shop')).toBeVisible()
  await page.getByRole('button', { name: 'Send to Clozest' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
})

test('the "do you cut hair" question: No is kept and says where to change it; a barber list that cannot be read offers a retry', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT' })
  api.failOnce.set('/salon/staff', { status: 403, code: 'FORBIDDEN', message: 'Not allowed.' })
  await page.goto('/register/review')
  await expect(page.getByText("Couldn't read your staff list")).toBeVisible()
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByRole('button', { name: 'No, only staff' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'add yourself in the Salon tab → Staff' })).toBeFocused()
  expect(api.calls.some((c) => c.path === '/api/v1/salon/staff/me')).toBe(false)
})

test('location blocked: the app shows how to turn it on', async ({ page, context, api }) => {
  await context.clearPermissions()
  await signedIn(context, api)
  await page.goto('/register')
  await page.getByRole('button', { name: 'Use my location' }).click()
  await expect(page.getByText('Location is turned off')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('a photo upload answered 503 PHOTOS_BUSY says to try again in a minute, is not repeated, and Try again sends the same photo', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', shopPhotoFileId: null, ...KIND })
  const message = 'Lots of photos are being sent right now. Try again in a minute.'
  api.failOnce.set('/files', { status: 503, code: 'PHOTOS_BUSY', message, retryAfter: 60 })
  await page.goto('/register/photos?part=front')
  const busy = page.waitForResponse((r) => r.url().includes('/api/v1/files') && r.request().method() === 'POST')
  await takePhoto(page, page.getByRole('button', { name: 'Open the camera' }))
  expect((await busy).headers()['retry-after']).toBe('60')   // as the backend sends it
  await expect(page.getByRole('alert')).toHaveText(message)
  await page.waitForTimeout(2500)   // longer than the SERVICE_BUSY wait: nothing is sent again by itself
  expect(api.calls.filter((c) => c.method === 'POST' && c.path.startsWith('/api/v1/files'))).toHaveLength(1)
  // The photo is still on the phone: Try again sends it, without taking it again
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect.poll(() => api.shop!.shopPhotoFileId).not.toBeNull()
  expect(api.calls.filter((c) => c.method === 'POST' && c.path.startsWith('/api/v1/files'))).toHaveLength(2)
  await expect(page.getByRole('button', { name: 'Save and continue' })).toBeEnabled()
})

test('his own barber profile switched off: the review says nobody can book his chair', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT' })
  api.staff.push({ id: 'st-me', name: 'Ravi', active: false, serviceIds: [], hours: [], loginPhone: api.user.phone, invitedPhone: null, photoFileId: null, version: 0 })
  await page.goto('/register/review')
  await expect(page.getByText("You are switched off, so customers can't book you.")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Yes, add me' })).toHaveCount(0)
})

test('a salon waiting for approval says so at the top of every tab and salon screen, and not once approved', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'PENDING_VISIT' })
  const bar = page.getByRole('region', { name: 'Waiting for approval' })
  for (const path of ['/salon/day', '/salon/bookings', '/setup', '/more', '/salon/walk-in', '/setup/services', '/setup/hours']) {
    await page.goto(path)
    // On Today the blue card says it
    if (path === '/salon/day') await expect(page.getByRole('region', { name: "We're checking your salon" })).toContainText("Customers can't book you yet.")
    else await expect(bar, path).toBeVisible()
  }
  api.shop = MockApi.shopOf({ status: 'APPROVED' })
  for (const path of ['/salon/day', '/salon/walk-in']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(bar).toHaveCount(0)
  }
})

test('Send while offline: the review says why and Send works again; two taps at once send once', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT' })
  await page.goto('/register/review')
  const submits = () => api.calls.filter((c) => c.path.endsWith('/submit')).length
  await page.route('**/shops/me/submit', (r) => r.abort('internetdisconnected'), { times: 1 })
  await page.getByRole('button', { name: 'Send to Clozest' }).click()
  await expect(page.getByRole('alert')).toContainText("You're offline or the server can't be reached. Try again.")
  await expect(page).toHaveURL(/\/register\/review$/)
  await page.getByRole('button', { name: 'Send to Clozest' }).evaluate((b: HTMLButtonElement) => {
    b.click()
    b.click()
  })
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(submits()).toBe(1)
})

test('the approval bar costs no request: moving between tabs reads the shop no more often than for an approved salon', async ({ page, context, api }) => {
  const reads = async (status: string) => {
    api.shop = MockApi.shopOf({ status })
    await page.goto('/salon/day')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const before = api.calls.length
    for (const tab of ['Bookings', 'You', 'Today']) {
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: tab }).click()
      await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
    }
    await page.waitForTimeout(300)
    return api.calls.slice(before).filter((c) => c.path.startsWith('/api/v1/shops/me')).length
  }
  await signedIn(context, api)
  const approved = await reads('APPROVED')
  const pending = await reads('PENDING_VISIT')
  expect(pending).toBeLessThanOrEqual(approved)
})

test('a price under half one the salon had is asked about when services are saved in a batch', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND })
  api.services = [{ id: 'v1', name: 'Haircut', durationMinutes: 30, pricePaise: 20000, priceIsFrom: false, returnAfterDays: 14, active: false, sortOrder: 0, version: 0 }]
  await page.goto('/register/services')
  await page.getByRole('checkbox', { name: 'Haircut' }).check()
  await page.getByLabel('Haircut price (₹)').fill('20')
  await page.getByRole('button', { name: /^Save 1 service/ }).click()
  const ask = page.getByRole('group', { name: 'Is this price right?' })
  await expect(ask).toContainText('You typed ₹20.')
  expect(api.services.filter((s) => s.name === 'Haircut')).toHaveLength(1)   // nothing saved
  await ask.getByRole('button', { name: 'Yes, ₹20 is right' }).click()
  await expect(page).toHaveURL(/\/register\/hours$/)
  expect(api.services.filter((s) => s.name === 'Haircut' && s.active)).toHaveLength(1)
})
