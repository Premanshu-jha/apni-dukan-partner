import { expect, signedIn, test } from './helpers'
import type { MockApi } from './mockApi'

/** Kirana: every product, change and barcode can be reached, and a failure never looks like "nothing there". */

async function atShop(context: Parameters<typeof signedIn>[0], api: MockApi) {
  await signedIn(context, api, null)
  api.kiranaShop('OWNER')
}

test('counter search says when more products match, instead of hiding them', async ({ page, context, api }) => {
  await atShop(context, api)
  for (let i = 1; i <= 12; i++) api.kirana.product({ id: `amul${i}`, name: `Amul Product ${String(i).padStart(2, '0')}`, pricePaise: 2000, stock: 5 })
  await page.goto('/')
  await expect(page).toHaveURL(/\/kirana\/counter$/)
  await page.getByLabel('Search your products').fill('amul')
  await expect(page.getByRole('list', { name: /found/i }).getByRole('listitem')).toHaveCount(8)
  await expect(page.getByText('More products match. Type more of the name to find yours.')).toBeVisible()
})

test('Running out reaches every product, page by page, and a failed page says so', async ({ page, context, api }) => {
  await atShop(context, api)
  for (let i = 1; i <= 205; i++) api.kirana.product({ id: `low${i}`, name: `Low ${String(i).padStart(3, '0')}`, pricePaise: 1000, stock: -1 })
  await page.goto('/kirana/products')
  await page.getByRole('button', { name: 'Running out' }).click()
  await expect(page.getByText('Low 200', { exact: true })).toBeVisible()
  await expect(page.getByText('Low 201', { exact: true })).toHaveCount(0)
  await page.route('**/kirana/products/running-out?page=1', (r) => r.abort())
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.getByText(/Couldn't load more/)).toBeVisible()
  await page.unroute('**/kirana/products/running-out?page=1')
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.getByText('Low 205', { exact: true })).toBeVisible()
})

test("a product's older stock changes are a tap away", async ({ page, context, api }) => {
  await atShop(context, api)
  api.kirana.product({ id: 'salt', name: 'Tata Salt 1 kg', pricePaise: 2800, stock: 100 })
  for (let i = 0; i < 55; i++) {
    api.kirana.moves.push({ productId: 'salt', change: -1, stockAfter: 100 - i, reason: 'SALE', billId: null, billNo: null, note: `change ${i + 1}`, byName: 'Ravi', at: new Date(Date.now() - i * 60_000).toISOString() })
  }
  await page.goto('/kirana/products/salt')
  await expect(page.getByText(/change 50$/)).toBeVisible()
  await expect(page.getByText(/change 51$/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.getByText(/change 55$/)).toBeVisible()
})

test('every barcode kept for later can be shown, not only the first 10', async ({ page, context, api }) => {
  await atShop(context, api)
  const codes = Array.from({ length: 13 }, (_, i) => `89010580${String(i).padStart(5, '0')}`)
  await context.addInitScript((list) => localStorage.setItem('adp.kiranaLater.shop1', JSON.stringify(list)), codes)
  await page.goto('/kirana/products')
  await expect(page.getByText(/13 barcodes/)).toBeVisible()
  await page.getByRole('button', { name: 'Show all 13' }).click()
  await expect(page.getByText(new RegExp(codes[12]))).toBeVisible()
})

test('a counter search whose next page fails asks once, says why, and Try again reads that page', async ({ page, context, api }) => {
  await atShop(context, api)
  // The first page (50) holds only removed products, so the screen reads on by itself to find an active one
  for (let i = 1; i <= 50; i++) api.kirana.product({ id: `old${i}`, name: `Maggi Old ${String(i).padStart(2, '0')}`, pricePaise: 1200, stock: 0, active: false })
  api.kirana.product({ id: 'new', name: 'Maggi Zz Noodles', pricePaise: 1400, stock: 4 })
  let asked = 0
  await page.route('**/kirana/products?*cursor=*', (r) => {
    asked++
    return r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ code: 'TOO_MANY_REQUESTS', message: 'Too many searches at once. Try again in a few seconds.' }) })
  })
  await page.goto('/kirana/counter')
  await page.getByLabel('Search your products').fill('maggi')
  await expect(page.getByText('Too many searches at once. Try again in a few seconds.')).toBeVisible()
  await page.waitForTimeout(1500)
  expect(asked).toBe(1)
  await page.unroute('**/kirana/products?*cursor=*')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Maggi Zz Noodles')).toBeVisible()
})

test("a product's older stock changes: Show more works again after a failed first try", async ({ page, context, api }) => {
  await atShop(context, api)
  api.kirana.product({ id: 'salt', name: 'Tata Salt 1 kg', pricePaise: 2800, stock: 100 })
  for (let i = 0; i < 55; i++) {
    api.kirana.moves.push({ productId: 'salt', change: -1, stockAfter: 100 - i, reason: 'SALE', billId: null, billNo: null, note: `change ${i + 1}`, byName: 'Ravi', at: new Date(Date.now() - i * 60_000).toISOString() })
  }
  await page.goto('/kirana/products/salt')
  await expect(page.getByText(/change 50$/)).toBeVisible()
  await page.route('**/kirana/products/salt/moves*', (r) => r.abort())
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.getByText(/Couldn't load more/)).toBeVisible()
  await page.unroute('**/kirana/products/salt/moves*')
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.getByText(/change 55$/)).toBeVisible()
})
