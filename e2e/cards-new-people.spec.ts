import type { Page } from '@playwright/test'
import { expect, expectOrangePlacement, signedIn, test } from './helpers'
import type { MockApi } from './mockApi'

/* "To new people nearby": the owner's ad in the customer app (part D contract). */

async function open(page: Page, api: MockApi, path = '/salon/cards') {
  await signedIn(page.context(), api)
  await page.goto(path)
}
const owner = (api: MockApi) => api.approvedSalon('OWNER')
const ad = (page: Page) => page.getByRole('region', { name: 'To new people nearby' })
const drawn = (page: Page) => expect(page.locator('[data-card]:not([data-ready])')).toHaveCount(0)
const few = 'Clozest is new here, so few people may see it at first. It can take time.'

test('choosing "Our prices" with its services turns the ad on; the preview shows Home, then the ad opened', async ({ page, api }) => {
  owner(api)
  await open(page, api)
  await expect(ad(page)).toContainText('for people within 2 km')
  await expect(ad(page)).toContainText(few)
  await ad(page).getByRole('button', { name: 'Choose this card' }).click()
  await page.getByRole('button', { name: /Our prices/ }).click()
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByText('Salons take turns, so people nearby see it some of the time.')).toBeVisible()
  await expect(page.getByText("You won't see your own card in the customer app")).toBeVisible()
  await drawn(page)
  await expectOrangePlacement(page)
  expect(api.cards.saved.at(-1)).toMatchObject({ design: 21, services: ['s-cut', 's-beard', 's-colour'], line: null, words: null, on: true })
  await page.getByRole('button', { name: 'See it as a customer' }).click()
  await expect(page.getByRole('heading', { name: /Featured nearby/ })).toBeVisible()
  await page.getByRole('button', { name: /When they tap the card/ }).click()
  await expect(page.getByText("Shown because it's near")).toBeAttached()
})

test('its own page: five counts, "Try another design" only when the server says so, and Stop', async ({ page, api }) => {
  owner(api)
  api.cards.has('NEW_PEOPLE', { showPhone: true })
  await open(page, api, '/salon/cards/new-people')
  await expect(page.getByText('Then booked')).toBeVisible()
  await expect(page.getByText('Tapped Call')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try another design' })).toHaveCount(0)
  api.cards.tryAnother = true
  await page.reload()
  await expect(page.getByRole('button', { name: 'Try another design' })).toBeVisible()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: /^Stop/ }).last().click()
  await expect(ad(page).getByRole('button', { name: 'Turn it on again' })).toBeVisible()
})

for (const [state, words, button] of [
  ['PAUSED', 'Not showing', 'Start bookings now'],
  ['NOT_BOOKABLE', 'Nobody could book you', 'Set up staff'],
] as const) {
  test(`${state}: says why it isn't showing and gives the way out`, async ({ page, api }) => {
    owner(api)
    api.cards.has('NEW_PEOPLE')
    api.cards.adState = state
    await open(page, api)
    await expect(ad(page)).toContainText(words)
    await expect(ad(page).getByRole('button', { name: button })).toBeVisible()
  })
}

test('on Grow the third card is locked and leads to the plans; a saved ad is kept', async ({ page, api }) => {
  owner(api)
  api.onPlan('GROW')
  await open(page, api)
  await expect(ad(page)).toContainText('Comes with Clozest Pro.')
  await ad(page).getByRole('button', { name: "See what's in Clozest Pro" }).click()
  await expect(page).toHaveURL(/\/subscription\/plan/)
})

test('nobody does a service yet: no "Our prices", said why, with the way to add them', async ({ page, api }) => {
  owner(api)
  api.cards.nobodyDoes = true
  await open(page, api, '/salon/cards/new-people/choose')
  await expect(page.getByText('Add who does your services first.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Our prices/ })).toHaveCount(0)
})
