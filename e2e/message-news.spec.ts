import type { BrowserContext, Page } from '@playwright/test'
import type { MockApi } from './mockApi'
import { atSalon, expect, languageKept, signedIn, test } from './helpers'

/** The messages to the owner of 26 December (backend PriceNotices, SalonChecksDesk, ShopAdminService.noBrand): each opens its screen, and the screen says what it was. */
async function message(page: Page, context: BrowserContext, api: MockApi, type: string, title: string, url: string, meanwhile: () => void = () => {}) {
  await signedIn(context, api)
  await languageKept(context)
  if (!api.shop) api.approvedSalon('OWNER', { name: 'Sree Style Salon', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })
  api.inbox.unshift({ id: `m-${type}`, type, title, body: '', url, sentAt: new Date().toISOString(), read: false })
  // What this phone kept is from before the message
  for (const at of ['/salon/day', url, '/notifications']) await page.goto(at)
  const row = page.getByRole('button', { name: new RegExp(title.replace('?', '\\?')) })
  await expect(row).toBeVisible()
  meanwhile()
  await row.click()
}
const question = (api: MockApi) => api.priceGroups.suggestions.push({ id: 's1', serviceId: 'v1', oldPaise: api.services[0].pricePaise as number, newPaise: 2000 })

test('"Is this price right?": the question on Today, before other news; answered already, that is said', async ({ page, context, api }) => {
  Object.assign(api.page, { number: null, who: 'EVERYBODY' })   // bookings are off: news too
  await message(page, context, api, 'SALON_PRICE_ASKED', 'Is this price right?', '/salon/day', () => question(api))
  await expect(page.getByRole('heading', { name: /is typed wrong\. Change it to ₹20\?/ })).toBeFocused()
  await page.getByRole('button', { name: "No, it's right" }).click()
  await expect(page.getByText(/^OK\. .* stays/)).toBeVisible()
  await expect(page.getByText('That question is over')).toHaveCount(0)
  await page.goto('/notifications')
  await page.getByRole('button', { name: /Is this price right/ }).click()
  await expect(page.getByText('That question is over: it is answered already, or the price has changed.')).toBeVisible()
  await expect(page.locator('#price-over')).toBeFocused()
})

test('our team looked: its answer and its reason, also when that was closed before; a paid question has nothing more to do', async ({ page, context, api }) => {
  await message(page, context, api, 'SALON_PRICE_SETTLED', 'We looked at your price group', '/setup/services', () => {
    api.priceGroups.note = { words: 'It is wrong', at: '2026-12-22T06:00:00Z', answer: 'RIGHT', reason: 'Your haircut decides it.' }
  })
  await expect(page.getByText('We looked: your group is right. Your haircut decides it.')).toBeVisible()
  await expect(page.getByText("This is settled. There's nothing more for you to do.")).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText('We looked: your group is right.')).toHaveCount(0)
  await page.goto('/notifications')
  await page.getByRole('button', { name: /We looked at your price group/ }).click()
  await expect(page.getByText('We looked: your group is right. Your haircut decides it.')).toBeVisible()
})

test('the group moved: which it is now, from the server; none any more is said too', async ({ page, context, api }) => {
  await message(page, context, api, 'SALON_PRICE_GROUP_MOVED', 'Your price group changed', '/setup/services', () => {
    api.priceGroups.state = { group: 'HIGHER', followsUntil: 0 }
  })
  await expect(page.getByText(/^Your price group is now/)).toContainText('Higher')
  api.priceGroups.state = { group: null, followsUntil: 0 }
  await page.goto('/notifications')
  await page.getByRole('button', { name: /Your price group changed/ }).click()
  await expect(page.getByText('Your salon has no price group now. Customers still find it under All.')).toBeVisible()
})

test('our team took the number off: said there, no old number, and not asked for on Today; choosing one ends it', async ({ page, context, api }) => {
  api.page.who = 'EVERYBODY'
  await message(page, context, api, 'SALON_NUMBER_OFF', "Your number is off your salon's page", '/setup/number', () => api.page.takeNumberOff())
  await expect(page.getByText("Your number is off your salon's page, as you asked us. Choose one below any time.")).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Number to call' })).toBeFocused()
  await expect(page.getByText('Want no number on your page?')).toHaveCount(0)
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await page.goto('/salon/day')
  const card = page.getByRole('region', { name: 'Number to call' })
  await expect(card).toContainText('New online bookings are off')
  await card.getByRole('button', { name: 'Choose the number' }).click()
  await page.getByText('The one you sign in with', { exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved. Customers see +91 98480 12345 now.')).toBeVisible()
  // Where none is needed, nothing is asked
  api.page.takeNumberOff()
  api.page.who = 'NOBODY'
  await page.goto('/salon/day')
  await expect(page.getByRole('button', { name: /Walk-in/ })).toBeVisible()
  await expect(card).toHaveCount(0)
})

test('the number\'s message without internet: no old number shown as if it were still there; Try again', async ({ page, context, api }) => {
  await message(page, context, api, 'SALON_NUMBER_OFF', "Your number is off your salon's page", '/setup/number', () => {
    api.page.takeNumberOff()
    api.offline = true
  })
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('radio')).toHaveCount(0)
  api.offline = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText("Your number is off your salon's page, as you asked us.")).toBeVisible()
})

test('the brand is off: what customers see, no brand left in the form, and the way to write to us', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon('OWNER', { name: 'Sree Style Salon', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5', brandName: 'Mint & Rose', branchName: 'Yapral' })
  await message(page, context, api, 'SHOP_BRAND_CHANGED', "Your salon's brand", '/setup/kind', () => Object.assign(api.shop!, { brandName: null, branchName: null, version: (api.shop!.version as number) + 1 }))
  await expect(page.getByText('Customers see Sree Style Salon without a brand name. Is this wrong?')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'No', exact: true })).toBeChecked()
  await expect(page.getByText('Mint & Rose')).toHaveCount(0)
  await page.getByRole('link', { name: 'Write to us' }).click()
  await expect(page).toHaveURL(/\/help/)
})

test('a tap on the phone\'s own notification opens the same: the mark is read once, then gone from the address', async ({ page, context, api }) => {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER')
  await page.goto('/setup/services?news=moved')
  await expect(page.getByText(/^Your price group is now/)).toBeVisible()
  await expect(page).toHaveURL(/\/setup\/services$/)
})

for (const role of ['BARBER', 'OWNER'] as const) {
  test(`"Woman" under her name (${role.toLowerCase()}): what customers see, off with one tap, also after no internet`, async ({ page, context, api }) => {
    await signedIn(context, api)
    await languageKept(context)
    api.approvedSalon(role, { name: 'New Look' })
    api.page.women.ids = ['st2']
    api.page.me = 'st2'
    api.inbox.unshift({ id: 'w1', type: 'SALON_SHOWN_AS_WOMAN', title: 'Customers see "Woman" under your name', body: '', url: '/salon/shown-as-woman', sentAt: new Date().toISOString(), read: false })
    await page.goto('/notifications')
    await page.getByRole('button', { name: /under your name/ }).click()
    await expect(page.getByText('New Look shows customers “Woman” under your name.')).toBeVisible()
    api.offline = true
    await page.getByRole('button', { name: 'Take it off' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    api.offline = false
    await page.getByRole('button', { name: 'Take it off' }).click()
    await expect(page.getByText("Customers don't see it.")).toBeVisible()
    expect(api.page.women.ids).toEqual([])
    await page.reload()
    await expect(page.getByText("Customers don't see it.")).toBeVisible()
    await expect(page.getByRole('button', { name: 'Take it off' })).toHaveCount(0)
  })
}

test('words near the door that our team took off can\'t come back: said by the box, what she typed stays', async ({ page, context, api }) => {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER')
  api.page.landmarksOff = ['Next to Raju, who cheats']
  await page.goto('/setup/page/find-us')
  await page.getByRole('textbox').fill('Next to Raju, who cheats')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Our team took these words off. Write what is near your door.')).toHaveCount(1)
  await expect(page.getByRole('textbox')).toHaveValue('Next to Raju, who cheats')
})

test('the number customers see changed with the sign-in number: its screen shows the number of now, not the one this phone read a moment ago', async ({ page, context, api }) => {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER')
  api.page.who = 'EVERYBODY'
  api.inbox.unshift({ id: 'm1', type: 'SALON_NUMBER_CHANGED', title: 'Customers see your new number', body: '', url: '/setup/number', sentAt: new Date().toISOString(), read: false })
  await page.goto('/setup/number')
  await expect(page.getByText('+91 98480 12345')).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(/\/setup$/)
  // Changed from another phone meanwhile
  api.user = { ...api.user, phone: '9700000003' }
  await page.locator('header a[href="/notifications"]').click()
  await page.getByRole('button', { name: /Customers see your new number/ }).click()
  await expect(page).toHaveURL(/\/setup\/number$/)
  await expect(page.getByText('+91 97000 00003')).toBeVisible()
  await expect(page.getByText('+91 98480 12345')).toHaveCount(0)
})

test('every message is in the list: money leads to Subscription, the account ones and an unknown type say what they were about', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.everyMessage()
  api.inbox.push({ id: 'new1', type: 'FROM_A_NEWER_SERVER', title: 'Something newer', body: 'As it was sent.', url: '/not-here-yet', sentAt: new Date().toISOString(), read: false })
  await page.goto('/notifications')
  const row = (name: string) => page.getByRole('button', { name: new RegExp(name) })
  const picture = (name: string) => row(name).locator('svg').first().innerHTML()
  // The unknown one: the plain bell, its words as they came
  await expect(row('Something newer')).toContainText('As it was sent.')
  const bell = await picture('Something newer')
  const money = ["AutoPay's first payment", 'Finish changing your plan', "Your plan didn't change"]
  const account = ['Your account moved', 'Email added to']
  for (const name of [...money, ...account]) expect(await picture(name), name).not.toBe(bell)
  for (const name of money) {
    await row(name).click()
    await expect(page).toHaveURL(/\/subscription$/)
    await page.goto('/notifications')
  }
  for (const [name, title] of [['Your account moved', 'Your account moved to a new number'], ['Email added to', 'Email added to your account'], ['Something newer', 'Something newer']]) {
    await row(name).click()
    await expect(page.getByText(`That message is about: ${title}`)).toBeVisible()
    await page.goto('/notifications')
  }
  await expect(page.getByRole('button', { name: 'Mark all read' })).toHaveCount(0)
})
