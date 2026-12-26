import { MockApi } from './mockApi'
import { expect, signedIn, test } from './helpers'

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
    await expect(page).toHaveURL(/\/signin/)
    expect(await page.evaluate(() => Object.values({ ...localStorage }).some((v) => v.includes('250')))).toBe(false)
  })
})
