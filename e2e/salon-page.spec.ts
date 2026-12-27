import type { BrowserContext, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { expect, JPEG, languageKept, signedIn, test } from './helpers'

/** "Your salon's page" (P6, P7): what the owner tells customers, women staff, the photos of the work, and the page as a customer sees it. */
async function live(context: BrowserContext, api: MockApi, over: Record<string, unknown> = {}, role: 'OWNER' | 'HELPER' = 'OWNER') {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon(role, { category: 'UNISEX_SALON', ...over })
}
const P = '/setup/page'
const row = (page: Page, name: string) => page.getByRole('main').getByRole('link', { name: new RegExp(`^${name}`) })
const save = (page: Page) => page.getByRole('button', { name: 'Save', exact: true })
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true })
const savedNow = (page: Page) => page.getByText('Saved. Customers see it now.')
const past = (page: Page) => page.evaluate(() => [...document.querySelectorAll('main *, header *, [role=dialog] *')].filter((e) => !e.closest('[data-scroll-x], .sr-only') && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 110)))
/** Photos chosen from the phone. */
const choose = async (page: Page, n: number) => {
  await page.getByRole('button', { name: 'Add photos' }).click()
  await page.getByLabel('Choose from this phone', { exact: true }).last().setInputFiles(Array.from({ length: n }, (_, i) => ({ name: `p${i}.jpg`, mimeType: 'image/jpeg', buffer: JPEG })))
}
const work = (n: number, over: (i: number) => object = () => ({})) =>
  Array.from({ length: n }, (_, i) => ({ id: `w${i + 1}`, fileId: `fw${i + 1}`, serviceId: i % 2 ? 'v2' : 'v1', state: 'ON' as const, reason: null, hiddenFor: null, reply: null, repliedAt: null, ...over(i) }))

test.describe('the page', () => {
  test('first in the Salon tab; empty it says only Add, with no count and no "complete it"; three taps for Known for, then it says so', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto('/setup')
    await page.getByRole('link', { name: /^Your salon's page/ }).click()
    await expect(page).toHaveURL(new RegExp(`${P}$`))
    await expect(page.getByText('Tell customers about your salon. Add what you like, any time.')).toBeVisible()
    await expect(page.getByRole('main').getByText('Add', { exact: true })).toHaveCount(5)
    await expect(page.getByText(/%|complete/i)).toHaveCount(0)
    await expect(page.getByText('This never changes your place in the list.')).toBeVisible()
    await row(page, 'Known for').click()
    await page.getByRole('button', { name: 'Beard trim' }).click()
    await page.getByRole('button', { name: 'Haircut' }).click()
    await save(page).click()
    await expect(savedNow(page)).toBeVisible()
    await expect(row(page, 'Known for')).toContainText('Beard trim · Haircut')   // in the order they were tapped
    expect(api.page.knownFor).toEqual(['v2', 'v1'])
    // Said once: not again after coming back from somewhere else
    await row(page, 'How to find us').click()
    await back(page).click()
    await expect(savedNow(page)).toHaveCount(0)
    // Back goes to the Salon tab, not through the parts again
    await back(page).click()
    await expect(page).toHaveURL(/\/setup$/)
  })

  test('before the approval: everything can be added, and it says when customers see it', async ({ page, context, api }) => {
    await live(context, api, { status: 'PENDING_VISIT' })
    await page.goto('/salon/day')
    // Worth doing while she waits: the setup list's next step, skippable
    await page.getByRole('region', { name: 'Next step' }).getByRole('link', { name: 'Open your page' }).click()
    await row(page, 'What we stand for').click()
    await page.getByText('We start on time.').click()
    await save(page).click()
    await expect(page.getByText("Saved. Customers see it once you're approved.")).toBeVisible()
    expect(api.page.readyLine).toBe('ready3')
  })

  test('the home line isn\'t a reminder: skipped once it stays away, also after a reload, and the page is still first in the Salon tab', async ({ page, context, api }) => {
    await live(context, api, { status: 'PENDING_VISIT' })
    await page.goto('/salon/day')
    const next = page.getByRole('region', { name: 'Next step' })
    await expect(next).toContainText('Tell customers about your salon')
    await next.getByRole('button', { name: 'Skip' }).click()
    await expect(page.getByText('Tell customers about your salon')).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('region', { name: "We're checking your salon" })).toBeVisible()
    await expect(page.getByText('Tell customers about your salon')).toHaveCount(0)
    await page.goto('/setup')
    await expect(page.getByRole('link', { name: /^Your salon's page/ })).toBeVisible()
  })

  test('a helper has no such row and can\'t open it; a backend without the page: no row either', async ({ page, context, api }) => {
    await live(context, api, {}, 'HELPER')
    await page.goto('/setup')
    await expect(page.getByRole('link', { name: /^Services/ })).toBeVisible()
    await expect(page.getByRole('link', { name: /^Your salon's page/ })).toHaveCount(0)
    await page.goto(P)
    await expect(page).toHaveURL(/\/salon\/day$/)
    api.approvedSalon('OWNER')
    api.page.missing = true
    await page.goto('/setup')
    await expect(page.getByRole('link', { name: /^Salon details/ })).toBeVisible()
    await expect(page.getByRole('link', { name: /^Your salon's page/ })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /^Number to call/ })).toHaveCount(0)
  })

  test('couldn\'t be read: said, with Try again', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto('/setup')
    await expect(page.getByRole('link', { name: /^Your salon's page/ })).toBeVisible()
    api.offline = true
    await page.getByRole('link', { name: /^Your salon's page/ }).click()
    await row(page, 'Known for').click()
    // Read before: it is there; saving isn't possible and nothing chosen is lost
    await page.getByRole('button', { name: 'Haircut' }).click()
    await save(page).click()
    await expect(page.getByRole('alert')).toContainText("Not saved: you're offline. What you chose is still here.")
    await expect(page.getByRole('button', { name: 'Haircut' })).toHaveAttribute('aria-pressed', 'true')
    api.offline = false
    await save(page).click()
    await expect(savedNow(page)).toBeVisible()
  })
})

test.describe('what we stand for', () => {
  test('a ready line is there at once; changed any time; taken off again', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto(`${P}/stand-for`)
    await expect(save(page)).toHaveCount(0)   // nothing to save yet
    await page.getByText('We listen first, then we start.').click()
    await save(page).click()
    await expect(row(page, 'What we stand for')).toContainText('We listen first, then we start.')
    await row(page, 'What we stand for').click()
    await expect(page.getByRole('radio', { name: 'We listen first, then we start.' })).toBeChecked()
    await page.getByRole('button', { name: 'Take it off' }).click()
    await expect(savedNow(page)).toBeVisible()
    expect(api.page.readyLine).toBeNull()
  })

  test('her own words: a phone number is said while she types; checked first, and customers go on seeing the old line; then they are there', async ({ page, context, api }) => {
    await live(context, api)
    api.page.readyLine = 'ready1'
    await page.goto(`${P}/stand-for`)
    await page.getByText('Write my own').click()
    const box = page.getByRole('textbox', { name: 'Your own line' })
    await box.fill('Call Anitha 98480 12345')
    await expect(page.getByText('Take out the phone number. Your number is on your page already.')).toBeVisible()
    await save(page).click()
    await expect(box).toBeFocused()
    expect(api.page.newWords).toBeNull()
    await box.fill('Haircut ₹99 today')
    await save(page).click()
    await expect(page.getByText('Take out the price. Customers see your prices on your page.')).toBeVisible()
    await box.fill('Good work, no hurry, since 2004.')
    await expect(page.getByText('48 letters left')).toBeVisible()
    await save(page).click()
    await expect(row(page, 'What we stand for')).toContainText("We're checking your words. It takes a moment.")
    await expect(page.getByRole('region', { name: 'Customers see' })).toContainText('We listen first, then we start.')
    api.page.passWords()
    await page.reload()
    await expect(page.getByRole('region', { name: 'Customers see' })).toContainText('Good work, no hurry, since 2004.')
  })

  test('refused: why, the old line stays, and the same words again say the same', async ({ page, context, api }) => {
    await live(context, api)
    api.page.readyLine = 'ready2'
    await page.goto(`${P}/stand-for`)
    await page.getByText('Write my own').click()
    await page.getByRole('textbox', { name: 'Your own line' }).fill('Better than Lotus next door!')
    await save(page).click()
    await expect(savedNow(page)).toBeVisible()
    api.page.refuseWords('OTHER_SALON')
    await page.reload()
    await expect(row(page, 'What we stand for')).toContainText("We can't show your words: they name another salon. Your old line stays.")
    await row(page, 'What we stand for').click()
    const box = page.getByRole('textbox', { name: 'Your own line' })
    await expect(box).toHaveValue('Better than Lotus next door!')
    await box.fill('Better than all.')
    await box.fill('Better than Lotus next door!')
    await expect(page.getByText(/they name another salon\. Your old line stays\./)).toBeVisible()
    // Words can't be taken now (too many refused): said, with a way to write to us; what she typed stays
    api.page.checks = 'STOPPED'
    await box.fill('Good work.')
    await save(page).click()
    await expect(page.getByRole('alert')).toContainText("Some of your pictures or words couldn't be used. Write to us.")
    await expect(box).toHaveValue('Good work.')
  })
})

test.describe('known for', () => {
  test('a fourth tap takes nothing off by itself; one switched off leaves by itself; no services yet leads there', async ({ page, context, api }) => {
    await live(context, api)
    api.services.push({ ...api.services[0], id: 'v9', name: 'Facial' })
    await page.goto(`${P}/known-for`)
    for (const s of ['Haircut', 'Beard trim', 'Hair colour']) await page.getByRole('button', { name: s }).click()
    await expect(page.getByText('3 of 3')).toBeVisible()
    await page.getByRole('button', { name: 'Facial' }).click()
    await expect(page.getByText('Take one off first.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Facial' })).toHaveAttribute('aria-pressed', 'false')
    await save(page).click()
    await expect(savedNow(page)).toBeVisible()
    api.services[1].active = false
    await page.reload()
    await expect(row(page, 'Known for')).toContainText('Haircut · Hair colour')
    api.services = []
    await page.goto(`${P}/known-for`)
    await page.getByRole('button', { name: 'Add services' }).click()
    await expect(page).toHaveURL(/\/setup\/services$/)
  })

  test('changed on another phone meanwhile: said, her taps stay, and the next Save counts; leaving with changes asks', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto(P)
    await row(page, 'Known for').click()
    await page.getByRole('button', { name: 'Haircut' }).click()
    api.page.version = 7
    await save(page).click()
    await expect(page.getByRole('alert')).toContainText('This changed meanwhile. Look at it again, then save.')
    await back(page).click()
    const ask = page.getByRole('dialog', { name: 'Leave without saving?' })
    await ask.getByRole('button', { name: 'Stay here' }).click()
    await expect(page.getByRole('button', { name: 'Haircut' })).toHaveAttribute('aria-pressed', 'true')
    await save(page).click()
    await expect(savedNow(page)).toBeVisible()
    await row(page, 'Known for').click()
    await page.getByRole('button', { name: 'Beard trim' }).click()
    await back(page).click()
    await ask.getByRole('button', { name: 'Leave' }).click()
    await expect(page).toHaveURL(new RegExp(`${P}$`))
    expect(api.page.knownFor).toEqual(['v1'])
  })
})

test.describe('good to know, and women staff', () => {
  test('only with her yes: Done without the tick says so and takes nothing over; then one Save for all', async ({ page, context, api }) => {
    await live(context, api)
    api.staff.push({ ...api.staff[0], id: 'st7', name: 'Lakshmi', loginPhone: null })
    await page.goto(`${P}/good-to-know`)
    await page.getByRole('switch', { name: 'AC' }).click()
    await page.getByRole('switch', { name: 'Women staff' }).click()
    const who = page.getByRole('dialog', { name: 'Who is it?' })
    await expect(who.getByRole('button', { name: 'Done' })).toHaveCount(0)
    await who.getByRole('button', { name: 'Lakshmi' }).click()
    await expect(who.getByText('If she changes her mind, take it off.')).toBeVisible()
    await who.getByRole('button', { name: 'Done' }).click()
    await expect(who.getByRole('alert')).toContainText('Tick this first.')
    await expect(who.getByRole('checkbox')).toBeFocused()
    await who.getByText("Each of them said yes: customers will see 'Woman' under her name and can choose her.").click()
    await who.getByRole('button', { name: 'Done' }).click()
    await expect(page.getByRole('switch', { name: 'Women staff' })).toBeChecked()
    expect(api.page.women.ids).toEqual([])   // not before Save
    await save(page).click()
    await expect(row(page, 'Good to know')).toContainText('Women staff · AC')
    expect(api.page.women.ids).toEqual(['st7'])
    const sent = api.calls.findLast((c) => c.path.endsWith('/good-to-know'))!.body
    expect(sent).toMatchObject({ goodToKnow: ['AC'], womenStaff: { staffIds: ['st7'], saidYes: true } })
    // The ticks alone leave the women as they are, and nobody is asked for her yes again
    await row(page, 'Good to know').click()
    await page.getByRole('switch', { name: 'Parking' }).click()
    await save(page).click()
    await expect(savedNow(page)).toBeVisible()
    expect(api.calls.findLast((c) => c.path.endsWith('/good-to-know'))!.body).toMatchObject({ womenStaff: null })
  })

  test('hidden after a complaint: it can\'t be switched, what we were told and never by whom; her answer once; the rest can still be saved', async ({ page, context, api }) => {
    await live(context, api)
    api.page.women.ids = ['st1']
    api.page.hideWomen()
    await page.goto(P)
    await expect(row(page, 'Good to know')).toContainText('Women staff: Hidden while we check.')
    await row(page, 'Good to know').click()
    await expect(page.getByRole('switch', { name: 'Women staff' })).toBeDisabled()
    await expect(page.getByText("A customer told us no woman was available to serve her. We'll look within one working day.")).toBeVisible()
    await page.getByRole('button', { name: 'Reply' }).click()
    const sheet = page.getByRole('dialog', { name: 'Reply' })
    const words = sheet.getByLabel('Your answer')
    await words.fill('She was on leave that day.')
    api.offline = true
    await sheet.getByRole('button', { name: 'Send' }).click()
    await expect(sheet.getByText('Not sent. What you wrote is still here. Try again.')).toBeVisible()
    await expect(words).toHaveValue('She was on leave that day.')
    api.offline = false
    await sheet.getByRole('button', { name: 'Send' }).click()
    await expect(page.getByText("Sent. We'll answer you here.")).toBeVisible()
    await expect(page.getByRole('button', { name: 'Reply' })).toHaveCount(0)
    await page.getByRole('switch', { name: 'Parking' }).click()
    await save(page).click()
    await expect(savedNow(page)).toBeVisible()
    expect(api.page.ticks).toEqual(['PARKING'])
  })

  test('she is switched off: it is off by itself and says why; taken off by us: write to us; a men\'s salon has no "Women only"; no staff yet leads there', async ({ page, context, api }) => {
    await live(context, api, { category: 'MENS_SALON' })
    api.page.women.ids = ['st1']
    api.staff[0].active = false
    await page.goto(`${P}/good-to-know`)
    await expect(page.getByText('Women staff is off now, because Ravi is switched off under Staff. Tap Women staff to choose someone else.')).toBeVisible()
    await expect(page.getByRole('switch', { name: 'Women only' })).toHaveCount(0)
    await expect(page.getByRole('switch', { name: 'Separate room for women' })).toBeVisible()
    for (const s of api.staff) s.active = false
    await page.reload()
    await page.getByRole('switch', { name: 'Women staff' }).click()
    await page.getByRole('dialog', { name: 'Add her under Staff first.' }).getByRole('button', { name: 'Add staff' }).click()
    await expect(page).toHaveURL(/\/setup\/staff$/)
    api.page.women = { ...api.page.women, ids: [], stopped: true }
    await page.goto(`${P}/good-to-know`)
    await expect(page.getByText(/We took “Women staff” off your page/)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Write to us' })).toBeVisible()
  })
})

test('how to find us: what is near the door, as customers read it; a link is refused; changed and taken off', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto(`${P}/find-us`)
  const box = page.getByRole('textbox', { name: 'What is near your door?' })
  await box.fill('see www.mysalon.com')
  await expect(page.getByText('Take out the link.')).toBeVisible()
  await box.fill('Opposite the water tank, above the medical shop')
  await expect(page.getByText('Customers see it with your address')).toBeVisible()
  await save(page).click()
  await expect(row(page, 'How to find us')).toContainText('Opposite the water tank')
  await row(page, 'How to find us').click()
  await page.getByRole('button', { name: 'Take it off' }).click()
  await expect(savedNow(page)).toBeVisible()
  expect(api.page.landmark).toBeNull()
})

test.describe('our work', () => {
  test('four photos, a service each, one tick, Send: they go up one by one; checked; then on the page, the first one first', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto(P)
    await row(page, 'Our work').click()
    await expect(page.getByText('Show your best work.')).toBeVisible()
    await choose(page, 3)
    await expect(page.getByRole('heading', { name: 'Photo 1 of 3' })).toBeVisible()
    await page.getByRole('button', { name: 'Haircut' }).click()
    await expect(page.getByRole('heading', { name: 'Photo 2 of 3' })).toBeVisible()
    await page.getByRole('button', { name: 'Beard trim' }).click()
    // The phone's Back is one photo back, with her answer still chosen
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Photo 2 of 3' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Beard trim' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Beard trim' }).click()
    await page.getByRole('button', { name: 'Hair colour' }).click()
    await expect(page.getByRole('heading', { name: '3 photos ready' })).toBeVisible()
    // Tap one: change its service, or take it out
    await page.getByRole('button', { name: 'Hair colour' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Change service' }).click()
    await page.getByRole('button', { name: 'Haircut' }).click()
    await expect(page.getByRole('heading', { name: '3 photos ready' })).toBeVisible()
    await page.getByRole('button', { name: 'Beard trim' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Take it out' }).click()
    // Not without the tick
    await page.getByRole('button', { name: 'Send 2 photos' }).click()
    await expect(page.getByRole('alert')).toContainText('Tick this first.')
    expect(api.page.photos).toHaveLength(0)
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Send 2 photos' }).click()
    await expect(page.getByText('2 of 12')).toBeVisible()
    await expect(page.getByText("New photos show on your page once we've checked them.")).toBeVisible()
    await expect.poll(() => api.page.photos.map((p) => p.serviceId)).toEqual(['v1', 'v1'])
    for (const c of api.calls.filter((x) => x.method === 'POST' && x.path.endsWith('/salon/page/photos'))) expect(c.body).toMatchObject({ agreed: true })
    // Back from here is the page, not the steps again
    await back(page).click()
    await expect(page).toHaveURL(new RegExp(`${P}$`))
    api.page.photo(0, { state: 'ON' })
    api.page.photo(1, { state: 'ON' })
    await page.reload()
    await row(page, 'Our work').click()
    await expect(page.getByRole('button', { name: 'Haircut. Shown first' })).toHaveCount(1)
  })

  test('no internet: they wait on the phone, also after the app is closed, and go up once, by themselves', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto(`${P}/work`)
    api.offlineUploads = true
    await choose(page, 1)
    await page.getByRole('button', { name: 'Haircut' }).click()
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Send 1 photo' }).click()
    await expect(page.getByText("Saved on this phone. They go up when you're online.")).toBeVisible()
    await page.reload()
    await expect(page.getByText("Saved on this phone. They go up when you're online.")).toBeVisible()
    api.offlineUploads = false
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(page.getByRole('button', { name: 'Haircut. Checking' })).toBeVisible()
    expect(api.page.photos).toHaveLength(1)
    expect(api.files.filter((f) => f.purpose === 'WORK_PHOTO')).toHaveLength(1)
    await page.reload()
    await expect(page.getByText('1 of 12')).toBeVisible()
    expect(api.page.photos).toHaveLength(1)
  })

  test('the website open twice: a photo that waited goes up once, and neither tab goes on showing it as waiting', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto(`${P}/work`)
    api.offlineUploads = true
    await choose(page, 1)
    await page.getByRole('button', { name: 'Haircut' }).click()
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Send 1 photo' }).click()
    const waiting = (p: Page) => p.getByText("Saved on this phone. They go up when you're online.")
    await expect(waiting(page)).toBeVisible()
    const other = await context.newPage()
    await other.goto(`${P}/work`)
    await expect(waiting(other)).toBeVisible()
    api.offlineUploads = false
    await Promise.all([page, other].map((p) => p.evaluate(() => window.dispatchEvent(new Event('online')))))
    for (const p of [page, other]) await expect(p.getByRole('button', { name: 'Haircut. Checking' })).toHaveCount(1)
    for (const p of [page, other]) await expect(waiting(p)).toHaveCount(0)
    await page.waitForTimeout(500)
    expect(api.page.photos).toHaveLength(1)
    expect(api.files.filter((f) => f.purpose === 'WORK_PHOTO')).toHaveLength(1)
  })

  test('signed out with photos waiting: the next person on this phone neither sees nor sends them', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto(`${P}/work`)
    api.offlineUploads = true
    await choose(page, 1)
    await page.getByRole('button', { name: 'Haircut' }).click()
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Send 1 photo' }).click()
    await expect(page.getByText(/^Saved on this phone\./)).toBeVisible()
    await page.goto('/more')
    await page.getByRole('button', { name: 'Sign out', exact: true }).first().click()
    await expect(page).toHaveURL(/\/signin/)
    api.offlineUploads = false
    expect(await page.evaluate(() => new Promise((done) => {
      const open = indexedDB.open('clozest-partner-work', 1)
      open.onsuccess = () => {
        const all = open.result.transaction('photos').objectStore('photos').getAll()
        all.onsuccess = () => done(all.result.length)
      }
    }))).toBe(0)
    expect(api.page.photos).toHaveLength(0)
  })

  test('twelve is the most: exactly full there is no Add; with two left, of five the first two are taken and it says so', async ({ page, context, api }) => {
    await live(context, api)
    api.page.photos = work(12)
    await page.goto(`${P}/work`)
    await expect(page.getByText('12 of 12')).toBeVisible()
    await expect(page.getByText('12 photos is the most. Remove one to add another.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add photos' })).toHaveCount(0)
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(12)
    api.page.photos = work(10)
    await page.reload()
    await choose(page, 5)
    await expect(page.getByText("There is room for 2 more photos. The others weren't added.")).toBeVisible()
    await expect(page.getByText('2 photos chosen, not sent yet')).toBeVisible()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByRole('heading', { name: 'Photo 1 of 2' })).toBeVisible()
  })

  test('a kids haircut can\'t be what a photo is of: not offered, and why, for a new photo and for one that is there', async ({ page, context, api }) => {
    await live(context, api)
    api.services.push({ ...api.services[0], id: 'v9', name: 'Kids  haircut' })
    api.page.photos = work(1)
    await page.goto(`${P}/work`)
    await choose(page, 1)
    await expect(page.getByRole('button', { name: 'Haircut', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /Kids/ })).toHaveCount(0)
    await expect(page.getByText("“Kids haircut” isn't here: photos of anyone under 18 can't be shown.")).toBeVisible()
    await page.goto(`${P}/work`)
    await page.getByRole('button', { name: /^Haircut/ }).click()
    await page.getByRole('button', { name: 'Change service' }).click()
    await expect(page.getByRole('dialog').getByRole('button', { name: /Kids/ })).toHaveCount(0)
    await expect(page.getByRole('dialog').getByText(/isn't here: photos of anyone under 18/)).toBeVisible()
    // Without one, nothing is said of it
    api.services.pop()
    await page.goto(`${P}/work`)
    await page.getByRole('button', { name: /^Haircut/ }).click()
    await page.getByRole('button', { name: 'Change service' }).click()
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Beard trim' })).toBeVisible()
    await expect(page.getByText(/under 18/)).toHaveCount(0)
  })

  test('a service that turned out to be for children after all: the server\'s refusal, and only "Take it out"', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto(`${P}/work`)
    await choose(page, 1)
    await page.getByRole('button', { name: 'Haircut', exact: true }).click()
    api.services[0].name = 'Haircut for children'
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Send 1 photo' }).click()
    await expect(page.getByText("Photos of anyone under 18 can't be shown. Choose another service or photo.")).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Take it out' }).click()
    await expect(page.getByText('Show your best work.')).toBeVisible()
  })

  test('one photo: show it first, another service, and removed only after a second yes', async ({ page, context, api }) => {
    await live(context, api)
    api.page.photos = work(3)
    await page.goto(`${P}/work`)
    await page.getByRole('button', { name: 'Beard trim' }).click()
    await page.getByRole('button', { name: 'Show first' }).click()
    await expect(page.getByRole('button', { name: 'Beard trim. Shown first' })).toBeVisible()
    expect(api.page.photos.map((p) => p.id)).toEqual(['w2', 'w1', 'w3'])
    await page.getByRole('button', { name: 'Beard trim. Shown first' }).click()
    await expect(page.getByRole('button', { name: 'Show first' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Change service' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Hair colour' }).click()
    await expect(page.getByRole('heading', { name: 'Hair colour' })).toBeVisible()
    await page.getByRole('button', { name: 'Remove' }).click()
    const ask = page.getByRole('dialog', { name: 'Remove this photo from your page?' })
    await ask.getByRole('button', { name: 'Keep it' }).click()
    expect(api.page.photos).toHaveLength(3)
    await page.getByRole('button', { name: 'Remove' }).click()
    await ask.getByRole('button', { name: 'Remove' }).click()
    await expect(page.getByText('2 of 12')).toBeVisible()
  })

  test('not used, and hidden: why, never who told us; answered; back again is said once', async ({ page, context, api }) => {
    await live(context, api)
    api.page.photos = work(5, (i) => [{}, { state: 'REFUSED', reason: 'UNSURE' }, { state: 'REFUSED', reason: 'UNDER_18', asked: true }, { state: 'HIDDEN', hiddenFor: 'PERSON' }, { state: 'HIDDEN', hiddenFor: 'NOT_RIGHT' }][i])
    await page.goto(P)
    await expect(row(page, 'Our work')).toContainText('2 photos are hidden. See why.')
    await row(page, 'Our work').click()
    await expect(page.getByText("We can't tell whose work this is.")).toBeVisible()
    await expect(page.getByText('Someone looks under 18.')).toBeVisible()
    await expect(page.getByText("Hidden. We were told the person in this photo may not want it shown. We'll look within one working day.")).toBeVisible()
    await expect(page.getByText("Hidden. We were told this photo may not be right to show. We'll look within one working day.")).toBeVisible()
    // One of the four was asked about already: no second Reply for it
    await expect(page.getByRole('button', { name: 'Reply' })).toHaveCount(3)
    await page.getByRole('button', { name: 'Reply' }).first().click()
    await page.getByLabel('Your answer').fill('Ravi did this in December.')
    await page.getByRole('dialog').getByRole('button', { name: 'Send' }).click()
    await expect(page.getByText("We can't tell whose work this is.")).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Beard trim. Checking' })).toBeVisible()
    await page.getByRole('button', { name: 'Reply' }).first().click()
    await page.getByLabel('Your answer').fill('She said yes to me.')
    await page.getByRole('dialog').getByRole('button', { name: 'Send' }).click()
    await expect(page.getByText("Sent. We'll answer you here.")).toBeVisible()
    api.page.photo(3, { state: 'ON', hiddenFor: null, reply: null, repliedAt: null })
    await page.reload()
    await expect(page.getByText("Back on your page. We looked, and it's fine.")).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await page.reload()
    await expect(page.getByText('5 of 12')).toBeVisible()
    await expect(page.getByText("Back on your page. We looked, and it's fine.")).toHaveCount(0)
  })

  test('refused as it is sent (looked at before): why, and only taking it out is left; no more today: kept, with Try again', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto(`${P}/work`)
    const send = async () => {
      await choose(page, 1)
      await page.getByRole('button', { name: 'Haircut' }).click()
      await page.getByRole('checkbox').check()
      await page.getByRole('button', { name: 'Send 1 photo' }).click()
    }
    api.page.refuseNextPhoto = 'COPIED'
    await send()
    const card = page.getByRole('alert').filter({ hasText: 'This looks copied.' })
    await expect(card).toBeVisible()
    await expect(card.getByRole('button', { name: 'Try again' })).toHaveCount(0)
    await card.getByRole('button', { name: 'Take it out' }).click()
    await expect(card).toHaveCount(0)
    api.page.checks = 'DAY'
    await send()
    const limit = page.getByRole('alert').filter({ hasText: 'No more new photos or words today. Try again tomorrow.' })
    await expect(limit).toBeVisible()
    api.page.checks = 'ON'
    await limit.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('button', { name: 'Haircut. Checking' })).toBeVisible()
  })
})

test.describe('see it as a customer', () => {
  test('exactly what customers get, in their order; its buttons do nothing and say so; Close comes back', async ({ page, context, api }) => {
    await live(context, api)
    Object.assign(api.page, { readyLine: 'ready2', knownFor: ['v2'], ticks: ['AC'], landmark: 'Opposite the water tank' })
    api.page.women.ids = ['st1']
    api.page.who = 'EVERYBODY'
    api.insidePhotoIds = ['i1', 'i2', 'i3']
    Object.assign(api.services.find((s) => s.id === 'v3')!, { pricePaise: 80_000, priceIsFrom: true })
    api.page.photos = work(8, (i) => (i === 7 ? { state: 'HIDDEN', hiddenFor: 'PERSON' } : {}))
    await page.goto(P)
    await page.getByRole('link', { name: 'See it as a customer' }).click()
    await expect(page.getByRole('heading', { name: 'This is what customers see' })).toBeFocused()
    const main = page.getByRole('main')
    // All the photos at once, as in the customer app: one block 240 px high, the outside one first
    const block = main.getByRole('group', { name: /^Photos of / })
    await expect(block.getByRole('button')).toHaveCount(4)
    await expect(block.getByRole('button').first()).toHaveAccessibleName('Photo 1 of 4, outside')
    expect((await block.boundingBox())!.height).toBe(240)
    await expect(main.getByText('1 / 4')).toHaveCount(0)
    await expect(main.getByText('The salon says')).toBeVisible()
    await expect(main.getByText('We tell you the price before we begin.')).toBeVisible()
    await expect(main.getByText('Opposite the water tank')).toBeVisible()
    await expect(main.getByText('+91 98480 12345')).toBeVisible()
    await expect(main.getByText('See all 7 photos')).toBeVisible()   // the hidden one isn't among them
    const services = await main.getByRole('button', { name: /min/ }).allTextContents()
    expect(services[0]).toContain('Beard trim')   // what it is known for comes first
    await expect(main.getByText('from ₹800', { exact: true })).toBeVisible()
    const before = api.calls.length
    await main.getByRole('button', { name: 'Directions' }).click()
    await expect(page.getByText("Only to look at: buttons don't work here.")).toBeVisible()
    expect(api.calls.slice(before).filter((c) => c.method !== 'GET')).toEqual([])
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL(new RegExp(`${P}$`))
  })

  test('with nothing added: empty parts aren\'t shown, as customers see it', async ({ page, context, api }) => {
    await live(context, api)
    await page.goto(`${P}/as-customer`)
    await expect(page.getByRole('main').getByText('Services', { exact: true })).toBeVisible()
    for (const gone of ['The salon says', 'Our work', 'Known for', 'Good to know', 'Women staff']) await expect(page.getByRole('main').getByText(gone, { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL(new RegExp(`${P}$`))
  })
})

test('a message about the page opens it', async ({ page, context, api }) => {
  await live(context, api)
  api.inbox.unshift({ id: 'nw', type: 'SALON_WORK_PHOTO_HIDDEN', title: 'A photo is hidden', body: "We were told this photo isn't right to show.", url: '/setup/page', sentAt: new Date().toISOString(), read: false } as never)
  await page.goto('/notifications')
  await page.getByText('A photo is hidden').click()
  await expect(page).toHaveURL(new RegExp(`${P}$`))
})

for (const lang of ['en', 'te', 'hi', 'ta', 'kn', 'mr'] as const) {
  test(`${lang} at 360 px with 130% text and long names: the page, its parts and what a customer sees run past no edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    await live(context, api, { name: 'శ్రీ వెంకటేశ్వర యూనిసెక్స్ సెలూన్ అండ్ బ్యూటీ పార్లర్' })
    api.services.push({ ...api.services[0], id: 'v8', name: 'Hair straightening' }, { ...api.services[0], id: 'v9', name: 'Bridal make-up', pricePaise: 1_500_000, priceIsFrom: true })
    api.staff.push({ ...api.staff[0], id: 'st7', name: 'Venkata Lakshmi Narasamma', loginPhone: null })
    for (const s of api.staff) s.serviceIds = api.services.map((x) => x.id)
    Object.assign(api.page, { ownWords: 'మీ ఇంటి దగ్గర 20 ఏళ్లుగా నమ్మకమైన సెలూన్. పిల్లలకు, పెద్దలకు సమయం ఇస్తాం.', knownFor: ['v8', 'v9', 'v3'], ticks: ['WOMEN_ROOM', 'AC', 'PARKING', 'CHILDREN', 'NO_STEPS'], landmark: 'వాటర్ ట్యాంక్ ఎదురుగా, మెడికల్ షాప్ పైన, మొదటి అంతస్తు' })
    api.page.women.ids = ['st7']
    api.page.photos = work(6, (i) => (i === 4 ? { state: 'HIDDEN', hiddenFor: 'UNDER_18' } : i === 5 ? { state: 'REFUSED', reason: 'COPIED' } : { serviceId: 'v8' }))
    for (const at of ['', '/stand-for', '/known-for', '/good-to-know', '/work', '/find-us', '/as-customer']) {
      await page.goto(`${P}${at}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('main').locator('ul, textarea, [role=radiogroup], [role=group]').first()).toBeVisible()
      expect(await past(page), `${lang} ${at}`).toEqual([])
    }
    api.page.hideWomen()
    await page.goto(`${P}/good-to-know`)
    await page.getByRole('main').locator('li button').nth(1).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(await past(page), `${lang} reply`).toEqual([])
  })
}
