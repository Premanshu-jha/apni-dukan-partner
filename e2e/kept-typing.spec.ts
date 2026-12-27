import type { BrowserContext, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { expect, JPEG, languageKept, signedIn, test } from './helpers'

/** A salon being signed up that said its kind and staff number (step 1). */
const DRAFT = { status: 'DRAFT', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' } as const

/** What is typed and not sent yet stays on the phone: a phone call or a stray tap loses nothing. */
test.describe('sign-up, Services', () => {
  test('ticks, prices and his own service are there again after another step, the arrow, and the app closed and opened', async ({ page, context, api }) => {
    await signedIn(context, api)
    api.shop = MockApi.shopOf(DRAFT)
    api.services = []
    await page.goto('/register/services')
    await page.getByRole('checkbox', { name: 'Haircut' }).check()
    await page.getByLabel('Haircut price (₹)').fill('250')
    await page.getByRole('checkbox', { name: 'Beard trim' }).check()
    await page.getByLabel('Beard trim price (₹)').fill('150')
    await page.getByRole('button', { name: 'Add your own service' }).click()
    await page.getByLabel('Service name').fill('Tonsure')
    await page.getByLabel('Tonsure price (₹)').fill('300')
    const all = async () => {
      await expect(page.getByLabel('Haircut price (₹)')).toHaveValue('250')
      await expect(page.getByLabel('Beard trim price (₹)')).toHaveValue('150')
      await expect(page.getByLabel('Service name')).toHaveValue('Tonsure')
      await expect(page.getByLabel('Tonsure price (₹)')).toHaveValue('300')
      await expect(page.getByRole('button', { name: /^Save 3 services/ })).toBeVisible()
    }
    await page.getByRole('list', { name: 'Steps' }).getByRole('link', { name: 'Hours' }).click()
    await expect(page).toHaveURL(/\/register\/hours$/)
    await page.goBack()
    await all()
    await page.reload()
    await all()
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page).not.toHaveURL(/services/)
    await page.goto('/register/services')
    await all()
    // A second one of his own doesn't take the first one's place
    await page.getByRole('button', { name: 'Add your own service' }).click()
    await expect(page.getByLabel('Service name')).toHaveCount(2)
    await page.getByRole('button', { name: 'Remove this service' }).click()
    await all()
    // Saved: nothing is typed any more
    await page.getByRole('button', { name: /^Save 3 services/ }).click()
    await expect(page).toHaveURL(/\/register\/hours$/)
    expect(api.services.map((s) => [s.name, s.pricePaise])).toEqual([['Haircut', 25000], ['Beard trim', 15000], ['Tonsure', 30000]])
    await page.goto('/register/services')
    await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
    await expect(page.getByLabel(/price \(₹\)/)).toHaveCount(0)
  })

  test('no internet at Save, then the app is closed: the prices are there; saved on the server all the same (the answer was lost): not asked twice', async ({ page, context, api }) => {
    await signedIn(context, api)
    api.shop = MockApi.shopOf(DRAFT)
    api.services = []
    await page.goto('/register/services')
    await page.getByRole('checkbox', { name: 'Haircut' }).check()
    await page.getByLabel('Haircut price (₹)').fill('250')
    api.offline = true
    await page.getByRole('button', { name: /^Save 1 service/ }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    api.offline = false
    await page.reload()
    await expect(page.getByLabel('Haircut price (₹)')).toHaveValue('250')
    api.services = [{ id: 'v1', name: 'Haircut', durationMinutes: 30, pricePaise: 25000, priceIsFrom: false, returnAfterDays: 21, active: true, sortOrder: 0, version: 0 }]
    await page.reload()
    await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
    await expect(page.getByLabel(/price \(₹\)/)).toHaveCount(0)
  })

  test('signed out on a shared phone: the next owner sees none of it, and neither does he any more', async ({ page, context, api }) => {
    await signedIn(context, api)
    api.shop = MockApi.shopOf(DRAFT)
    api.services = []
    await page.goto('/register/services')
    await page.getByRole('checkbox', { name: 'Haircut' }).check()
    await page.getByLabel('Haircut price (₹)').fill('250')
    expect(await page.evaluate(() => Object.values({ ...localStorage }).some((v) => v.includes('250')))).toBe(true)
    await page.goto('/register')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/(signin|language)/)
    expect(await page.evaluate(() => Object.values({ ...localStorage }).some((v) => v.includes('250')))).toBe(false)
  })
})

/** Live, on the owner's phone. */
async function live(context: BrowserContext, api: MockApi, over: Record<string, unknown> = {}) {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER', { category: 'UNISEX_SALON', ...over })
}
const dialog = (page: Page) => page.getByRole('dialog')
/** A tap beside the sheet. */
const beside = (page: Page) => page.mouse.click(180, 8)

test('Kind of salon, in sign-up: what was answered is there after the arrow and after the app was closed; saved, it is not kept', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT' })
  await page.goto('/register/salon')
  await page.getByRole('radio', { name: "Men's salon" }).click()
  await page.getByRole('radio', { name: '3 to 5' }).or(page.getByRole('radiogroup').nth(1).getByRole('radio').nth(1)).first().click()
  await page.getByRole('radio', { name: 'Yes' }).click()
  await dialog(page).getByLabel('Brand name').fill('Mint & Rose')
  await beside(page)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).not.toHaveURL(/salon$/)
  await page.goto('/register/salon')
  await expect(page.getByRole('radio', { name: "Men's salon" })).toBeChecked()
  await expect(page.getByRole('radiogroup').nth(1).getByRole('radio').nth(1)).toBeChecked()
  await expect(page.getByRole('radio', { name: 'Yes' })).toBeChecked()
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(dialog(page).getByLabel('Brand name')).toHaveValue('Mint & Rose')
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('radio', { name: 'No', exact: true }).click()
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page).toHaveURL(/\/register\/photos/)
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('adp.typed')))).toEqual([])
})

test('What we stand for: her own words wait while she looks at the ready lines, and after the app was closed; leaving asks, and then they are gone', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/setup/page')
  await page.getByRole('link', { name: /^What we stand for/ }).click()
  await page.getByText('Write my own').click()
  const box = page.getByRole('textbox')
  await expect(box).toBeFocused()   // S6
  await box.fill('Three generations of barbers')
  await page.getByRole('button', { name: 'Pick a ready line instead' }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(dialog(page)).toHaveAccessibleName('Leave without saving?')
  await page.getByRole('button', { name: 'Stay here' }).click()
  await page.reload()
  await page.getByText('Write my own').click()
  await expect(box).toHaveValue('Three generations of barbers')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Leave', exact: true }).click()
  await page.getByRole('link', { name: /^What we stand for/ }).click()
  await page.getByText('Write my own').click()
  await expect(box).toHaveValue('')
})

test('the ready lines with the arrow keys: moving down never opens the box by itself', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/setup/page/stand-for')
  await page.getByRole('radio').first().focus()
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('radio').first()).toBeAttached()
  await expect(page.getByRole('textbox')).toHaveCount(0)
})

test('a reply about hidden "Women staff": a tap beside the sheet keeps the words; sent, the line that says so has the focus and nothing is kept', async ({ page, context, api }) => {
  await live(context, api)
  api.page.women.ids = ['st1']
  api.page.hideWomen()
  await page.goto('/setup/page/good-to-know')
  await page.getByRole('button', { name: 'Reply' }).click()
  await dialog(page).getByRole('textbox').fill('She said yes to me')
  await beside(page)
  await expect(dialog(page)).toHaveCount(0)
  await page.reload()
  await page.getByRole('button', { name: 'Reply' }).click()
  await expect(dialog(page).getByRole('textbox')).toHaveValue('She said yes to me')
  await dialog(page).getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('status').filter({ hasText: "Sent. We'll answer you here." })).toBeFocused()
  expect(api.page.women.reply).toBe('She said yes to me')
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('adp.typed')))).toEqual([])
})

test('"The group isn\'t right": the words stay after a tap beside the sheet', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/setup/services')
  const open = async () => {
    await page.getByRole('button', { name: 'How?' }).click()
    await dialog(page).getByRole('button', { name: 'Is this wrong? Tell us' }).click()
    await dialog(page).getByRole('button', { name: "My prices are right, the group isn't" }).click()
  }
  await open()
  await dialog(page).getByRole('textbox').fill('We are cheaper than that')
  await beside(page)
  await open()
  await expect(dialog(page).getByRole('textbox')).toHaveValue('We are cheaper than that')
})

test('a new service: name and price stay after a tap beside the sheet, and it says they are not saved; Cancel throws them away', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/setup/services')
  const add = page.getByRole('button', { name: 'Add a service' })
  await add.click()
  await dialog(page).getByLabel('Name', { exact: true }).fill('Head massage')
  await dialog(page).getByLabel('Price (₹)').fill('180')
  await beside(page)
  await expect(dialog(page)).toHaveCount(0)
  await add.click()
  await expect(dialog(page).getByLabel('Name', { exact: true })).toHaveValue('Head massage')
  await expect(dialog(page).getByLabel('Price (₹)')).toHaveValue('180')
  await expect(dialog(page)).toContainText("isn't saved yet")
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await add.click()
  await expect(dialog(page).getByLabel('Name', { exact: true })).toHaveValue('')
  await expect(dialog(page)).not.toContainText("isn't saved yet")
})

test('Our work: chosen photos, one with its service, are there after the app was closed; sent, they are not chosen again', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/setup/page/work')
  await page.getByRole('button', { name: 'Add photos' }).click()
  await page.getByLabel('Choose from this phone', { exact: true }).last().setInputFiles([1, 2].map((i) => ({ name: `p${i}.jpg`, mimeType: 'image/jpeg', buffer: JPEG })))
  await expect(page).toHaveURL(/step=1/)
  await page.getByRole('button', { name: 'Haircut' }).click()
  await expect(page).toHaveURL(/step=2/)
  // The phone's storage writes a moment after the tap
  await page.waitForTimeout(500)
  await page.goto('/setup/page/work')
  await expect(page.getByRole('main').locator('img[src^="blob:"]')).toHaveCount(2)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveURL(/step=2/)   // the one without a service
  await page.getByRole('button', { name: 'Beard trim' }).click()
  await expect(page.getByRole('heading', { name: /^2 photos/ })).toBeFocused()   // S6
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: /^Send/ }).click()
  await expect.poll(() => api.page.photos.map((p) => p.serviceId)).toEqual(['v1', 'v2'])
  await page.reload()
  await expect(page.getByText('2 of 12')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0)
})

test('How to find us: what she typed near the door is there after the app was closed', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/setup/page/find-us')
  await page.getByRole('textbox').fill('Opposite the water tank')
  await page.reload()
  await expect(page.getByRole('textbox')).toHaveValue('Opposite the water tank')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page).toHaveURL(/\/setup\/page$/)
  expect(api.page.landmark).toBe('Opposite the water tank')
})

test('Known for on a slow connection: a service tapped while it saves doesn\'t look chosen, and what was chosen is saved', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/setup/page/known-for')
  await page.getByRole('button', { name: 'Haircut' }).click()
  let go = () => {}
  const held = new Promise<void>((r) => { go = r })
  await context.route(/known-for$/, async (r) => {
    if (r.request().method() !== 'GET' && r.request().resourceType() !== 'document') await held
    await r.fallback()
  })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Beard trim' }).click({ force: true })
  await expect(page.getByRole('button', { name: 'Beard trim' })).toHaveAttribute('aria-pressed', 'false')
  go()
  await expect(page.getByText('Saved. Customers see it now.')).toBeVisible()
  expect(api.page.knownFor).toEqual(['v1'])
})
