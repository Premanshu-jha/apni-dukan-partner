import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, signedIn, test } from './helpers'
import { minutesFromNow, type MockApi } from './mockApi'

/** A customer who comes after the 10 minutes and is added as a walk-in: her booking is "Came late", no longer missed. */

const LINE = 'This customer came late. When you add the walk-in, the booking no longer counts as missed.'
const late = (api: MockApi) => {
  api.approvedSalon()
  const b = api.addBooking({ startsAt: minutesFromNow(-12), serviceIds: ['v1'] })
  api.markNoShows()
  return b
}
type P = import('@playwright/test').Page
async function openMissed(page: P) {
  await page.goto('/salon/day')
  await page.getByText(/^Done, cancelled and no-shows/).click()
  await page.getByRole('button', { name: /Riya Sharma/ }).click()
}

test('added as a walk-in, her booking says "Came late": no reason, nothing left to do on it, and it stays when the walk-in is cancelled', async ({ page, context, api }) => {
  await signedIn(context, api)
  const b = late(api)
  await openMissed(page)
  await page.getByRole('button', { name: 'Add as walk-in' }).click()
  await expect(page.getByText(LINE)).toBeVisible()
  await expect(page.getByText('For a customer at your door without a booking.')).toHaveCount(0)
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.walkInRequests).toHaveLength(1)
  expect(api.walkInRequests[0]).toMatchObject({ lateBookingId: b.id })
  await page.getByText(/^Done, cancelled and no-shows/).click()
  const card = page.getByRole('button', { name: /Riya Sharma/ })
  await expect(card).toContainText('Came late')
  await expect(card).not.toContainText(/Cancelled|No-show/)
  await expect(card.getByText('Came late', { exact: true })).toHaveCSS('color', 'rgb(169, 185, 218)')
  await card.click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toContainText('Came late')
  await expect(sheet).not.toContainText(/No-show undone|Cancelled by/)
  await expect(sheet.getByRole('button', { name: 'Add as walk-in' })).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Undo no-show' })).toHaveCount(0)
})

test('New walk-in opened and left again: still missed, the button still there', async ({ page, context, api }) => {
  await signedIn(context, api)
  late(api)
  await openMissed(page)
  await page.getByRole('button', { name: 'Add as walk-in' }).click()
  await expect(page.getByText(LINE)).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/salon\/day/)
  expect(api.appointments[0].status).toBe('NO_SHOW')
  expect(api.walkInRequests).toHaveLength(0)
  await openMissed(page)
  await expect(page.getByRole('button', { name: 'Add as walk-in' })).toBeVisible()
})

test('an ordinary New walk-in names no booking and says what it is for', async ({ page, context, api }) => {
  await signedIn(context, api)
  late(api)
  await page.goto('/salon/walk-in')
  await expect(page.getByText('For a customer at your door without a booking.')).toBeVisible()
  await expect(page.getByText(LINE)).toHaveCount(0)
  await page.getByLabel(/Haircut/).check()
  await page.getByRole('button', { name: /Ravi.*Free now/ }).click()
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.walkInRequests[0]).not.toHaveProperty('lateBookingId')
  expect(api.appointments[0].status).toBe('NO_SHOW')
})

test('the walk-in is refused (a new price): the booking is still missed, and the next try names it again', async ({ page, context, api }) => {
  await signedIn(context, api)
  const b = late(api)
  await openMissed(page)
  await page.getByRole('button', { name: 'Add as walk-in' }).click()
  await expect(page.getByRole('button', { name: 'Start now with Ravi' })).toBeVisible()
  api.services[0].pricePaise = 26000
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page.getByText(/it's ₹260 now/)).toBeVisible()
  expect(api.appointments[0].status).toBe('NO_SHOW')
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.walkInRequests.map((r) => r.lateBookingId)).toEqual([b.id, b.id])
  expect(api.appointments[0].cancelReasonCode).toBe('CAME_LATE')
})

test('no answer, then the same tap again: one walk-in, the booking came late', async ({ page, context, api }) => {
  await signedIn(context, api)
  late(api)
  await openMissed(page)
  await page.getByRole('button', { name: 'Add as walk-in' }).click()
  api.loseAnswersOf = /\/salon\/walk-ins$/
  api.loseAnswers = 1
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page.getByText(/offline or the server can't be reached/)).toBeVisible()
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.appointments.filter((a) => a.kind === 'WALK_IN')).toHaveLength(1)
  expect(api.appointments[0].cancelReasonCode).toBe('CAME_LATE')
})

test('taken back by someone else meanwhile: the walk-in is added all the same', async ({ page, context, api }) => {
  await signedIn(context, api)
  late(api)
  await openMissed(page)
  await page.getByRole('button', { name: 'Add as walk-in' }).click()
  await expect(page.getByRole('button', { name: 'Start now with Ravi' })).toBeVisible()
  Object.assign(api.appointments[0], { status: 'CANCELLED_BY_SALON', cancelReason: 'No-show undone', cancelReasonCode: 'NO_SHOW_UNDONE' })
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.appointments.filter((a) => a.kind === 'WALK_IN')).toHaveLength(1)
  expect(api.appointments[0].cancelReasonCode).toBe('NO_SHOW_UNDONE')
})

test('a server from before "Came late": the walk-in goes without the booking, as before', async ({ page, context, api }) => {
  await signedIn(context, api)
  late(api)
  api.beforeCameLate = true
  await openMissed(page)
  await page.getByRole('button', { name: 'Add as walk-in' }).click()
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.appointments.filter((a) => a.kind === 'WALK_IN')).toHaveLength(1)
  expect(api.appointments[0].status).toBe('NO_SHOW')
})

for (const lang of ['hi', 'te', 'ta', 'kn', 'mr'])
  test(`"Came late" fits on Today's card at 360 px in ${lang}`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await signedIn(context, api)
    const b = late(api)
    Object.assign(b, { status: 'CANCELLED_BY_SALON', cancelReason: 'No-show undone', cancelReasonCode: 'CAME_LATE' })
    await context.addInitScript((l) => localStorage.setItem('language', l), lang)
    const words = JSON.parse(readFileSync(join(process.cwd(), 'src/i18n', lang, 'day.json'), 'utf8')) as Record<string, string>
    await page.goto('/salon/day')
    await page.locator('summary').first().click()
    const pill = page.getByText(words.cameLate, { exact: true })
    await expect(pill).toBeVisible()
    const box = await pill.boundingBox()
    expect(box!.x + box!.width).toBeLessThanOrEqual(360)
    expect(box!.height).toBeLessThanOrEqual(28)   // one line
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })
