import type { BrowserContext, Page } from '@playwright/test'
import { minutesFromNow, type MockApi } from './mockApi'
import { expect, expectOrangePlacement, languageKept, signedIn, test } from './helpers'

/**
 * "Give to someone else" when the customer chose a woman (P8; backend SalonDayService.reassign): women first, anybody else only after
 * asking. Lakshmi (st3) has the booking, Fatima (st4) is a woman too, Ravi (st1) and Imran (st2) aren't.
 */
const person = (id: string, name: string, like: Record<string, unknown>) => ({ ...like, id, name, loginPhone: null, invitedPhone: null })
async function salon(page: Page, context: BrowserContext, api: MockApi, { women = ['st3', 'st4'], over = {} as Record<string, unknown> } = {}) {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER')
  api.staff.push(person('st3', 'Lakshmi', api.staff[1]), person('st4', 'Fatima', api.staff[1]))
  api.page.women.ids = women
  const a = api.addBooking({ startsAt: minutesFromNow(60), customerName: 'Meena', staffId: 'st3', requestedStaffId: 'st3', requestedStaffName: 'Lakshmi', choseWoman: true, ...over })
  await page.goto('/salon/day')
  await page.getByText('Meena', { exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Give to someone else' }).click()
  return a
}
const sheet = (page: Page) => page.getByRole('dialog')
const women = (page: Page) => sheet(page).getByRole('list', { name: 'Women who can do it then' })
const others = (page: Page) => sheet(page).getByRole('list', { name: 'Ask Meena first' })
/** Said on the board, in sight and read out; the sheet is closed */
const told = (page: Page, words: string) => page.locator('main div[tabindex="-1"]', { hasText: words })
const tick = (page: Page) => sheet(page).getByRole('checkbox', { name: 'I asked, and the answer was yes' })
const past = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[role=dialog] *')].filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 90)))

test('women first, and one needs no asking: the customer is told', async ({ page, context, api }) => {
  await salon(page, context, api)
  await expect(sheet(page)).toHaveAccessibleName('Give to someone else')
  await expect(sheet(page).getByText('Meena chose a woman.')).toBeFocused()
  await expect(women(page).getByRole('button')).toHaveText([/Fatima/])
  await expect(others(page).getByRole('button')).toHaveText([/Ravi/, /Imran/])
  await women(page).getByRole('button', { name: 'Fatima' }).click()
  await expect(sheet(page).getByText("Meena asked for Lakshmi. We'll tell Meena, who can keep the booking, pick another time or cancel it.")).toBeVisible()
  await sheet(page).getByRole('button', { name: 'Give to Fatima' }).click()
  await expect(told(page, 'Given to Fatima. Meena has been told.')).toBeFocused()
  expect(api.given).toEqual([{ staffId: 'st4' }])   // nothing of a yes nobody gave
})

test('a man: call, tick, give; the message is shown first, and a yes for one is not a yes for another', async ({ page, context, api }) => {
  await salon(page, context, api)
  await others(page).getByRole('button', { name: 'Ravi' }).click()
  await expect(sheet(page)).toHaveAccessibleName('Ask Meena first')
  await expect(sheet(page).getByRole('link', { name: 'Call Meena' })).toHaveAttribute('href', 'tel:+919811122233')
  await expect(sheet(page).getByRole('button', { name: /^Give to/ })).toHaveCount(0)
  await expect(sheet(page).getByText("No, or no answer? Leave it as it is, ask Meena to move it in the app, or cancel. It won't count against Meena.")).toBeVisible()
  await expectOrangePlacement(page)
  await tick(page).check()
  await expect(sheet(page).getByText(/says you agreed that Ravi will serve you\. If you didn't agree, cancel free, or tell us in a chat\./)).toBeVisible()
  await expectOrangePlacement(page)
  await sheet(page).getByRole('button', { name: 'Back' }).click()
  await others(page).getByRole('button', { name: 'Imran' }).click()
  await expect(tick(page)).not.toBeChecked()
  await tick(page).check()
  await sheet(page).getByRole('button', { name: 'Give to Imran' }).click()
  await expect(told(page, 'Given to Imran. Meena has been told.')).toBeFocused()
  expect(api.given).toEqual([{ staffId: 'st2', customerSaidYes: true }])
})

test('she says no: back, or cancel the booking from right there', async ({ page, context, api }) => {
  await salon(page, context, api)
  await others(page).getByRole('button', { name: 'Ravi' }).click()
  await sheet(page).getByRole('button', { name: 'Back' }).click()
  await expect(women(page)).toBeVisible()
  await others(page).getByRole('button', { name: 'Ravi' }).click()
  await sheet(page).getByRole('button', { name: 'Cancel booking' }).click()
  await sheet(page).getByRole('textbox').fill('Lakshmi is unwell today')
  await sheet(page).getByRole('button', { name: 'Cancel booking' }).click()
  await sheet(page).getByRole('button', { name: 'Yes, cancel booking' }).click()
  await expect.poll(() => api.appointments[0].status).toBe('CANCELLED_BY_SALON')
})

test('only who is free then is offered; nobody: what is left to do', async ({ page, context, api }) => {
  const a = await salon(page, context, api, { women: ['st3'] })
  await expect(sheet(page).getByText('No other woman is free then.')).toBeVisible()
  await expect(others(page).getByRole('button')).toHaveCount(3)
  for (const staffId of ['st1', 'st2', 'st4']) api.addBooking({ startsAt: a.startsAt as string, staffId, customerName: 'Kiran' })
  await page.reload()
  await page.getByText('Meena', { exact: true }).click()
  await sheet(page).getByRole('button', { name: 'Give to someone else' }).click()
  await expect(sheet(page).getByText("Nobody else is free then. Leave it as it is, ask Meena to move it in the app, or cancel. It won't count against Meena.")).toBeVisible()
  await expect(others(page)).toHaveCount(0)
  await expect(sheet(page).getByRole('button', { name: 'Cancel booking' })).toBeVisible()
})

test('not shown as a woman since a moment ago (409): nothing changed, and the step that asks opens', async ({ page, context, api }) => {
  await salon(page, context, api)
  await women(page).getByRole('button', { name: 'Fatima' }).click()
  api.page.hideWomen()
  await sheet(page).getByRole('button', { name: 'Give to Fatima' }).click()
  await expect(sheet(page)).toHaveAccessibleName('Ask Meena first')
  await expect(sheet(page).getByText("Nothing was changed. Fatima needs Meena's yes now.")).toBeVisible()
  expect(api.appointments[0].staffId).toBe('st3')
  await tick(page).check()
  await sheet(page).getByRole('button', { name: 'Give to Fatima' }).click()
  await expect(told(page, 'Given to Fatima. Meena has been told.')).toBeFocused()
  expect(api.given.at(-1)).toEqual({ staffId: 'st4', customerSaidYes: true })
})

test('no internet: the tick stays and it can be tried again; an answer that got lost is found on the board', async ({ page, context, api }) => {
  await salon(page, context, api)
  await others(page).getByRole('button', { name: 'Ravi' }).click()
  await tick(page).check()
  api.offline = true
  await sheet(page).getByRole('button', { name: 'Give to Ravi' }).click()
  await expect(sheet(page).getByRole('alert')).toBeVisible()
  await expect(tick(page)).toBeChecked()
  expect(api.given).toEqual([])
  // It had arrived after all
  api.appointments[0].staffId = 'st1'
  api.offline = false
  await sheet(page).getByRole('button', { name: 'Give to Ravi' }).click()
  await expect(told(page, 'Given to Ravi. Meena has been told.')).toBeFocused()
  await expect(sheet(page).getByRole('alert')).toHaveCount(0)
})

test('two at once: he got another booking, or this one was moved or cancelled meanwhile', async ({ page, context, api }) => {
  const a = await salon(page, context, api)
  await others(page).getByRole('button', { name: 'Ravi' }).click()
  await tick(page).check()
  api.addBooking({ startsAt: a.startsAt as string, staffId: 'st1', customerName: 'Kiran' })
  await sheet(page).getByRole('button', { name: 'Give to Ravi' }).click()
  await expect(sheet(page).getByText('Ravi is busy at that time.')).toBeVisible()
  await expect(others(page).getByRole('button')).toHaveText([/Imran/])
  await others(page).getByRole('button', { name: 'Imran' }).click()
  await tick(page).check()
  a.status = 'CANCELLED_BY_CUSTOMER'
  await sheet(page).getByRole('button', { name: 'Give to Imran' }).click()
  await expect(sheet(page).getByRole('button', { name: /^Give to/ })).toHaveCount(0)
  await sheet(page).getByRole('button', { name: 'Back' }).click()
  await expect(sheet(page).getByRole('button', { name: 'Close' })).toBeVisible()
})

test('a leave with two such bookings in the way: each opens itself, and the way back keeps the leave', async ({ page, context, api }) => {
  await salon(page, context, api)
  api.addBooking({ startsAt: minutesFromNow(180), customerName: 'Asha', staffId: 'st3', requestedStaffId: 'st3', requestedStaffName: 'Lakshmi', choseWoman: true })
  await page.goto('/salon/time-off?staff=st3')
  await page.getByRole('button', { name: 'Leave (whole days)' }).click()
  await page.getByRole('button', { name: 'Save leave' }).click()
  await expect(page.getByText('Meena chose a woman.')).toBeVisible()
  await expect(page.getByText('Asha chose a woman.')).toBeVisible()
  for (const [name, left] of [['Meena', 1], ['Asha', 0]] as const) {
    await page.getByRole('link', { name: new RegExp(name) }).click()
    await sheet(page).getByRole('button', { name: 'Give to someone else' }).click()
    await women(page).getByRole('button', { name: 'Fatima' }).click()
    await sheet(page).getByRole('button', { name: 'Give to Fatima' }).click()
    await expect(told(page, `Given to Fatima. ${name} has been told.`)).toBeFocused()
    await page.getByRole('link', { name: 'Add leave' }).click()
    await page.getByRole('button', { name: 'Save leave' }).click()
    if (left) await expect(page.getByRole('link', { name: /Asha/ })).toBeVisible()
  }
  await expect(page).toHaveURL(/\/salon\/day/)
  expect(api.appointments.some((x) => x.blockType === 'LEAVE' && x.staffId === 'st3')).toBe(true)
})

test('a backend from before: given as ever, without the new field', async ({ page, context, api }) => {
  api.beforeWomanChosen = true
  await salon(page, context, api)
  await sheet(page).getByRole('button', { name: 'Ravi' }).click()
  await sheet(page).getByRole('button', { name: 'Give to Ravi' }).click()
  await expect(sheet(page).getByText('Given to someone else.')).toBeVisible()
  expect(api.given).toEqual([{ staffId: 'st1' }])
})

for (const lang of ['te', 'ta'] as const) {
  test(`${lang}, 360 px, text at 130%: every step fits`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '130%'))
    }, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER', { name: 'శ్రీ వేంకటేశ్వర బ్యూటీ పార్లర్ అండ్ స్పా' })
    api.staff.push(person('st3', 'Lakshmi', api.staff[1]), person('st4', 'వేంకటలక్ష్మీనరసమ్మ', api.staff[1]))
    api.page.women.ids = ['st3', 'st4']
    api.addBooking({ startsAt: minutesFromNow(60), customerName: 'Venkata Satyanarayana', staffId: 'st3', requestedStaffId: 'st3', requestedStaffName: 'Lakshmi', choseWoman: true })
    await page.goto('/salon/day')
    await page.getByText('Venkata Satyanarayana').first().click()
    await sheet(page).locator('button', { hasText: lang === 'te' ? 'వేరేవాళ్లకు ఇవ్వండి' : 'வேறொருவருக்குக் கொடு' }).click()
    expect(await past(page)).toEqual([])
    await sheet(page).getByRole('button', { name: 'Ravi' }).click()
    expect(await past(page)).toEqual([])
    await sheet(page).getByRole('checkbox').check()
    expect(await past(page)).toEqual([])
    await expect(sheet(page).getByRole('button', { name: /Ravi/ })).toBeInViewport({ ratio: 0.9 })
  })
}
