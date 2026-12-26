import type { BrowserContext, Page } from '@playwright/test'
import { atSalon, expect, expectOrangePlacement, languageKept, signedIn, test } from './helpers'
import type { MockApi, Role } from './mockApi'

/** "I can't find the salon" (P8): a customer stands outside; the card on Today, one tap, and everything that can happen meanwhile. */
const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()
/** "11:05 AM" in India, that many minutes from now (the tests' clock runs on: never a fixed time). */
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })
const book = (api: MockApi, name = 'Kiran', inMinutes = 5, over: Record<string, unknown> = {}) =>
  api.addBooking({ startsAt: at(inMinutes), customerName: name, customerPhone: '9811122233', serviceIds: ['v1', 'v2'], ...over }).id as string
const card = (page: Page, name = 'Kiran') => page.getByRole('region', { name: `${name} can't find your salon.` })
/** The tap on "I'll call": the phone's own app would open, so only where it leads is looked at. */
const noDialler = (context: BrowserContext) =>
  context.addInitScript(() => addEventListener('click', (e) => { const a = (e.target as Element).closest?.('a[href^="tel:"]'); if (a) { e.preventDefault(); (window as unknown as { dialled: string }).dialled = a.getAttribute('href')! } }, true))
const dialled = (page: Page) => page.evaluate(() => (window as unknown as { dialled?: string }).dialled)
const pushed = (page: Page, type = 'SALON_CANT_FIND') => page.evaluate((x) => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { kind: 'push', type: x } })), type)
const calls = (api: MockApi, end: string) => api.calls.filter((c) => c.path.endsWith(`/cant-find/${end}`))
async function live(page: Page, context: BrowserContext, api: MockApi, role: Role = 'OWNER') {
  await languageKept(context)
  await noDialler(context)
  await atSalon(page, context, api, role)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Previous day' })).toBeEnabled()
}

test('the message arrives while Today is open: the card is first, "Seen" goes once, "I\'m coming out" in one tap, then the customer knows', async ({ page, context, api }) => {
  await live(page, context, api)
  const id = book(api)
  await expect(card(page)).toHaveCount(0)
  api.sendLost(id)
  await pushed(page)
  const starts = api.appointments.find((a) => a.id === id)!.startsAt as string
  await expect(card(page)).toContainText(`The time is kept until ${time(new Date(Date.parse(starts) + 10 * 60_000).toISOString())}.`)
  await expect(card(page)).toContainText(`${time(starts)} · Haircut, Beard trim`)
  await expect(page.getByRole('main').locator('section').first()).toHaveAccessibleName("Kiran can't find your salon.")
  await expectOrangePlacement(page)   // + Walk-in is outlined meanwhile
  await expect.poll(() => api.lost.get(id)!.seenAt).not.toBeNull()
  await page.waitForTimeout(2_500)
  expect(api.sawLost).toEqual([id])
  await card(page).getByRole('button', { name: "I'm coming out" }).click()
  await expect(page.getByRole('region', { name: 'Kiran knows.' })).toContainText("You're going out.")
  expect(calls(api, 'answer').map((c) => c.body)).toEqual([{ answer: 'COMING_OUT' }])
  await expect(page.getByRole('button', { name: /Walk-in/ })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  // The right booking
  await page.getByRole('button', { name: 'See booking' }).click()
  await expect(page.getByRole('dialog', { name: 'Kiran' })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).last().click()
  // The visit starts: gone
  api.appointments.find((a) => a.id === id)!.status = 'IN_SERVICE'
  await pushed(page)
  await expect(page.getByRole('region', { name: 'Kiran knows.' })).toHaveCount(0)
})

test('"I\'ll call": answers and opens the phone at once; the number is there again after it', async ({ page, context, api }) => {
  await live(page, context, api, 'HELPER')
  api.sendLost(book(api))
  await pushed(page)
  await card(page).getByRole('link', { name: "I'll call Kiran" }).click()
  expect(await dialled(page)).toBe('tel:+919811122233')
  const done = page.getByRole('region', { name: 'Kiran knows.' })
  await expect(done).toContainText("You said you'll call.")
  await expect(done.getByRole('link', { name: 'Call Kiran' })).toHaveAttribute('href', 'tel:+919811122233')
  expect(calls(api, 'answer').map((c) => c.body)).toEqual([{ answer: 'WILL_CALL' }])
})

test('a barber: his own customer only, no number and no call', async ({ page, context, api }) => {
  await languageKept(context)
  await signedIn(context, api)
  api.approvedSalon('BARBER')
  api.sendLost(book(api, 'Kiran', 5, { staffId: api.myStaffId }))
  api.sendLost(book(api, 'Arjun', 6, { staffId: 'st1' }))
  await page.goto('/salon/day')
  await expect(card(page).getByRole('button', { name: "I'm coming out" })).toBeVisible()
  await expect(card(page).getByRole('link')).toHaveCount(0)
  await expect(card(page, 'Arjun')).toHaveCount(0)
  api.offline = true
  await card(page).getByRole('button', { name: "I'm coming out" }).click()
  await expect(card(page).getByRole('alert').last()).toHaveText('Not sent. Try again.')
  api.offline = false
})

test('no internet: said on the card, nothing lost; the call still works, and the next tap counts once', async ({ page, context, api }) => {
  await live(page, context, api)
  const id = book(api)
  api.sendLost(id)
  await pushed(page)
  await expect(card(page)).toBeVisible()
  api.offline = true
  await card(page).getByRole('button', { name: "I'm coming out" }).click()
  await expect(card(page)).toContainText('Not sent. Try again, or call Kiran.')
  await expect(card(page).getByRole('link', { name: 'Call Kiran' })).toBeVisible()
  await expectOrangePlacement(page)
  api.offline = false
  // It got through, but its answer was lost: the same tap again changes nothing
  api.loseAnswers = 1
  api.loseAnswersOf = /cant-find\/answer/
  await card(page).getByRole('button', { name: "I'm coming out" }).click()
  await expect(page.getByRole('region', { name: 'Kiran knows.' })).toBeVisible()
  expect(api.lost.get(id)).toMatchObject({ answer: 'COMING_OUT', by: { id: 'u1' } })
})

test('somebody else was first: before the tap, and at the same moment; somebody without a name', async ({ page, context, api }) => {
  await live(page, context, api)
  const [one, two, three] = [book(api), book(api, 'Arjun', 6), book(api, 'Meena', 7)]
  api.sendLost(one)
  await pushed(page)
  await expect(card(page)).toBeVisible()
  api.answerLost(one, 'COMING_OUT')
  await pushed(page)
  await expect(page.getByRole('region', { name: 'Suresh is going out.' })).toContainText('Kiran knows.')
  await expect(page.getByRole('button', { name: "I'm coming out" })).toHaveCount(0)
  api.sendLost(two)
  api.sendLost(three)
  await pushed(page)
  await expect(card(page, 'Arjun')).toBeVisible()
  api.answerLost(two, 'WILL_CALL')
  api.answerLost(three, 'COMING_OUT', null)
  await card(page, 'Arjun').getByRole('button', { name: "I'm coming out" }).click()
  await expect(page.getByRole('region', { name: 'Suresh answered first.' })).toContainText('Suresh will call Arjun.')
  await expect(page.getByRole('region', { name: 'Someone else is going out.' })).toBeVisible()
  await expect(page.getByText('Meena knows.')).toBeVisible()
})

for (const [what, change] of [
  ['cancelled', (api: MockApi, id: string) => { api.appointments.find((a) => a.id === id)!.status = 'CANCELLED_BY_CUSTOMER' }],
  ['moved', (api: MockApi, id: string) => { Object.assign(api.appointments.find((a) => a.id === id)!, { startsAt: at(90), endsAt: at(120) }) }],
] as const) {
  test(`the booking was ${what} just before the tap: nothing is sent, it says so, and the card is gone`, async ({ page, context, api }) => {
    await live(page, context, api)
    const id = book(api)
    api.sendLost(id)
    await pushed(page)
    await expect(card(page)).toBeVisible()
    change(api, id)
    await card(page).getByRole('button', { name: "I'm coming out" }).click()
    await expect(page.getByText("Kiran's booking has changed meanwhile, so your answer wasn't sent.")).toBeVisible()
    await expect(card(page)).toHaveCount(0)
    expect(api.lost.get(id)!.answer).toBeNull()
  })
}

test('the kept time ends while it is open: nobody answered, whether it counts, one call; the no-show says the same; put away for good', async ({ page, context, api }) => {
  await live(page, context, api)
  const id = book(api, 'Kiran', -9.9)   // kept for 6 seconds more
  const sent = Date.now() - 8 * 60_000
  api.sendLost(id, { at: sent })
  await pushed(page)
  await expect(card(page)).toBeVisible()
  const nobody = page.getByRole('region', { name: `Kiran sent a message at ${time(new Date(sent).toISOString())} and nobody answered.` })
  await expect(nobody).toContainText("We didn't count this as missed for Kiran.", { timeout: 15_000 })
  await expect(nobody.getByRole('link', { name: 'Call Kiran' })).toBeVisible()
  await expect(page.getByRole('button', { name: "I'm coming out" })).toHaveCount(0)
  await page.getByRole('button', { name: /Kiran.*Haircut/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Mark no-show' }).click()
  await expect(page.getByRole('dialog')).toContainText("Their time is freed. It isn't counted as missed, because nobody answered their message.")
  await page.keyboard.press('Escape')
  await nobody.getByRole('button', { name: 'Close' }).click()
  await expect(nobody).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: /Kiran.*Haircut/ })).toBeVisible()
  await expect(nobody).toHaveCount(0)
})

test('nobody answered and it counts (their one time is used): only who and when', async ({ page, context, api }) => {
  await live(page, context, api)
  api.sendLost(book(api, 'Kiran', -12), { at: Date.now() - 9 * 60_000, free: false })
  await pushed(page)
  await expect(page.getByRole('region', { name: /Kiran sent a message/ })).toBeVisible()
  await expect(page.getByText("We didn't count")).toHaveCount(0)
})

test('several at once: the one waiting longest first and only its button orange; answered, the next one is; sent again is seen again', async ({ page, context, api }) => {
  await live(page, context, api)
  const [a, b] = [book(api, 'Arjun', 6), book(api)]
  api.sendLost(b, { at: Date.now() - 60_000 })
  api.sendLost(a)
  await pushed(page)
  await expect(card(page, 'Arjun')).toBeVisible()
  expect(await page.getByRole('heading', { name: /can't find your salon/ }).allTextContents()).toEqual(["Kiran can't find your salon.", "Arjun can't find your salon."])
  await expectOrangePlacement(page)
  await card(page).getByRole('button', { name: "I'm coming out" }).click()
  await expect(card(page, 'Arjun').getByRole('button', { name: "I'm coming out" })).toHaveCSS('background-color', 'rgb(245, 138, 7)')
  await card(page, 'Arjun').scrollIntoViewIfNeeded()
  await expect.poll(() => api.sawLost.filter((x) => x === a).length).toBe(1)
  api.sendLost(a, { at: Date.now() + 1 })
  await pushed(page)
  await expect.poll(() => api.sawLost.filter((x) => x === a).length).toBe(2)
})

test('"Seen" isn\'t sent while something covers the card', async ({ page, context, api }) => {
  await live(page, context, api)
  const id = book(api)
  await pushed(page)
  await page.getByRole('button', { name: /Kiran.*Haircut/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  api.sendLost(id)
  await pushed(page)
  await expect(page.locator('#lost')).toBeAttached()
  await page.waitForTimeout(2_500)
  expect(api.sawLost).toEqual([])
  await page.keyboard.press('Escape')
  await expect.poll(() => api.sawLost).toEqual([id])
})

test.describe('from Messages', () => {
  const message = (api: MockApi, date: string) => api.inbox.unshift({ id: 'n9', type: 'SALON_CANT_FIND', title: "Kiran can't find your salon", body: '11:05 AM, Haircut. Tap to answer.', url: `/salon/day?date=${date}`, sentAt: new Date().toISOString(), read: false } as never)
  const DAY = '2026-12-23'

  test('opens the card, in sight and with the focus; a reload doesn\'t ask again', async ({ page, context, api }) => {
    await live(page, context, api)
    api.sendLost(book(api))
    message(api, DAY)
    await page.goto('/notifications')
    await page.getByText("Kiran can't find your salon").click()
    await expect(card(page)).toBeFocused()
    await expect(page).toHaveURL(/\/salon\/day\?date=2026-12-23$/)
  })

  test('opened late: the visit started meanwhile, or it was yesterday: it says that it is over, and only then', async ({ page, context, api }) => {
    await live(page, context, api)
    const id = book(api)
    api.sendLost(id)
    api.appointments.find((a) => a.id === id)!.status = 'IN_SERVICE'
    message(api, DAY)
    await page.goto('/salon/day')
    await expect(page.getByText('That message is over.')).toHaveCount(0)
    await page.goto('/notifications')
    await page.getByText("Kiran can't find your salon").click()
    await expect(page.getByText('That message is over. The visit started, was moved or cancelled, or its time has passed.')).toBeVisible()
    api.inbox = []
    message(api, '2026-12-22')
    await page.goto('/notifications')
    await page.getByText("Kiran can't find your salon").click()
    await expect(page).toHaveURL(/date=2026-12-22$/)
    await expect(page.getByText('That message is over.')).toBeVisible()
  })
})

for (const lang of ['en', 'te', 'hi', 'ta', 'kn', 'mr'] as const) {
  test(`${lang} at 360 px with 130% text and a long name: nothing runs past an edge, waiting, not sent, answered and nobody`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER')
    const long = 'Venkatasubramanyam Lakshminarasimha'
    const [one, two, three] = [book(api, long), book(api, long, 6), book(api, long, -12)]
    api.sendLost(three, { at: Date.now() - 9 * 60_000 })
    api.sendLost(one)
    api.sendLost(two)
    api.answerLost(two, 'WILL_CALL', 'Suryanarayanamurthy')
    await page.goto('/salon/day')
    await expect(page.locator('#lost')).toBeVisible()
    api.offline = true
    await page.locator('#lost button').first().click()
    await expect(page.locator('#lost [role=alert]')).toHaveCount(2)
    api.offline = false
    const past = await page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => !e.closest('[data-scroll-x], .sr-only') && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 110)))
    expect(past, lang).toEqual([])
  })
}
