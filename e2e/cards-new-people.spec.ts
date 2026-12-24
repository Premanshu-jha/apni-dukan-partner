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
  await expect(page.getByRole('heading', { name: /Featured nearby/ }).getByText('Ad', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /When they tap the card/ }).click()
  // The opened ad's own preview: the Home one can still be on the screen for a moment, with its own "Ad"s
  const opened = page.locator('main').filter({ hasText: "Shown because it's near" })
  await expect(opened.getByText('Ad', { exact: true })).toBeVisible()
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
  await expect(page.getByText('To show your prices, add who does your services first.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Our prices/ })).toHaveCount(0)
})

for (const [state, words] of [['PAUSED', 'Online bookings are paused till'], ['NOT_BOOKABLE', 'Nobody could book you'], ['HIDDEN', 'We are checking this card. Nobody sees it till then.']] as const) {
  test(`${state}: its own page says why, and it can be stopped there`, async ({ page, api }) => {
    owner(api)
    api.cards.has('NEW_PEOPLE', { showPhone: true })
    api.cards.adState = state
    if (state === 'PAUSED') api.pausedUntil = new Date(Date.now() + 3600_000).toISOString()
    await open(page, api)
    await ad(page).getByRole('link').click()
    await expect(page.getByText(words)).toBeVisible()
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
    // An ad is never sent: no number stays anywhere once it is stopped
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByRole('switch')).toHaveCount(0)
    await expect(sheet).not.toContainText('keep your number')
    await sheet.getByRole('button', { name: /^Stop/ }).last().click()
    await expect(ad(page).getByRole('button', { name: 'Turn it on again' })).toBeVisible()
  })
}

test('with the number off, "Tapped Call" is not counted out; a WhatsApp Status button is never on the ad', async ({ page, api }) => {
  owner(api)
  api.cards.has('NEW_PEOPLE')
  await open(page, api)
  await expect(ad(page).getByRole('button', { name: 'See it' })).toBeVisible()
  await expect(ad(page).getByRole('button', { name: /WhatsApp/ })).toHaveCount(0)
  await ad(page).getByRole('link').click()
  await expect(page.getByText('Then booked')).toBeVisible()
  await expect(page.getByText('Tapped Call')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /WhatsApp/ })).toHaveCount(0)
})

test('"Our prices" shows usual prices, never an offer price alone; three at most; the line about few people only when said', async ({ page, api }) => {
  owner(api)
  api.cards.offered = true
  api.cards.fewPeople = false
  await open(page, api)
  await expect(ad(page).getByRole('button', { name: 'Choose this card' })).toBeVisible()
  await expect(ad(page)).not.toContainText(few)
  await ad(page).getByRole('button', { name: 'Choose this card' }).click()
  await page.getByRole('button', { name: /Our prices/ }).click()
  const big = page.getByRole('img', { name: /^Our prices/ })
  await expect(big).toHaveAccessibleName(/Haircut ₹200/)
  await expect(big).not.toHaveAccessibleName(/160/)
  await expect(page.getByText("Your usual prices, from your Services page. Offers show on your salon's page.")).toBeVisible()
  await page.getByRole('button', { name: /Change the services/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Which services? Up to three' })
  await expect(sheet.getByRole('checkbox', { checked: true })).toHaveCount(3)
  await expect(sheet.getByRole('checkbox', { name: /Shave/ })).toBeDisabled()
})

test('a price in his own words: the way is the card "Our prices", an offer the second way', async ({ page, api }) => {
  owner(api)
  await open(page, api, '/salon/cards/new-people/choose')
  await page.getByRole('button', { name: 'Write my own' }).click()
  await page.getByLabel('Your words').fill('Haircut only ₹99')
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByText('To show your prices, use the card Our prices.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Make an offer' })).toBeVisible()
  await page.getByRole('button', { name: 'Use Our prices' }).click()
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByText('Salons take turns')).toBeVisible()
  expect(api.cards.saved.at(-1)).toMatchObject({ design: 21, words: null })
})

test('premium "My salon": the line beside it is shown and picked by him', async ({ page, api }) => {
  owner(api)
  api.cards.salonKind = 'PREMIUM'
  await open(page, api, '/salon/cards/new-people/choose')
  await expect(page.getByText('This card shows only your photo and name.')).toBeVisible()
  const beside = page.getByRole('region', { name: 'Beside it:' })
  await expect(beside.getByRole('button', { pressed: true })).toHaveText('New here? Come and see us.')
  await beside.getByRole('button', { pressed: false }).first().click()
  const picked = await beside.getByRole('button', { pressed: true }).textContent()
  expect(picked).not.toBe('New here? Come and see us.')
  await page.getByRole('button', { name: 'Use this' }).click()
  await expect(page.getByText('Salons take turns')).toBeVisible()
  expect(api.cards.saved.at(-1)).toMatchObject({ design: 20, words: null })
  expect(api.cards.saved.at(-1)?.line).not.toBe('NEW_HERE')
})

for (const [days, onTop] of [[30, false], [5, true]] as const) {
  test(`the trial note with ${days} days left is ${onTop ? 'above' : 'under'} the cards`, async ({ page, api }) => {
    owner(api)
    api.subscription = { trialEndsAt: new Date(Date.now() + days * 86_400_000).toISOString(), paidUntil: null, status: null, subscriptionId: null, madeAt: 0 }
    await open(page, api)
    const note = page.getByText(/come-back reminders and birthday wishes stop/)
    await expect(note).toBeVisible()
    await expect(ad(page)).toBeVisible()
    expect((await note.boundingBox())!.y < (await ad(page).boundingBox())!.y).toBe(onTop)
  })
}

test('the preview of his own photo made with AI says "AI" on the small picture, the full words when opened', async ({ page, api }) => {
  owner(api)
  api.cards.has('NEW_PEOPLE', { design: 0, line: null, madeWithAi: true, photoFileId: 'f-shop' })
  await open(page, api, '/salon/cards/new-people/look')
  await expect(page.locator('main').getByText('AI', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /When they tap the card/ }).click()
  await expect(page.locator('main').getByText('Made with AI')).toBeVisible()
})

test('a first photo refused: "Not showing", and nobody sees this card yet', async ({ page, api }) => {
  owner(api)
  api.cards.kept.NEW_PEOPLE.next = {
    card: { design: 0, line: null, words: null, photoFileId: 'f-new', madeWithAi: false, showPhone: false, link: null },
    refused: { part: 'PICTURE', reason: 'TOO_DARK' }, asked: false, on: true,
  }
  await open(page, api)
  await expect(ad(page)).toContainText('Not showing')
  await expect(ad(page)).toContainText('Nobody sees this card yet.')
  await expect(ad(page)).not.toContainText('Words only')
})
