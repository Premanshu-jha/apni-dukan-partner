import { expect, expectOrangePlacement, signedIn, test } from './helpers'

/** Where each orange goes (design-spec) at the kirana counter, at 360 px: Cash and UPI are the main pair, Scan is outlined. */
test.use({ viewport: { width: 360, height: 800 } })

test('the counter: Scan outlined; with a bill, Cash and UPI are the one main-orange action (a pair), Khata secondary', async ({ page, context, api }) => {
  await signedIn(context, api, null)
  api.kiranaShop('OWNER')
  api.kirana.product({ id: 'soap', name: 'Lux Soap 100 g', pricePaise: 3500, stock: 40 })
  await page.goto('/')
  await expect(page).toHaveURL(/\/kirana\/counter$/)
  await expect(page.getByRole('button', { name: 'Scan' })).not.toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)

  // A bill with one item, added by search
  await page.getByLabel('Search your products').fill('lux')
  await page.getByRole('button', { name: /Lux Soap/ }).click()
  await expect(page.getByRole('button', { name: 'Cash ₹35' })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expect(page.getByRole('button', { name: 'UPI ₹35' })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expect(page.getByRole('button', { name: 'Scan' })).not.toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await expectOrangePlacement(page)
})
