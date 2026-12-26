import type { BrowserContext, Page } from '@playwright/test'
import type { MockApi } from './mockApi'
import { expect, languageKept, signedIn, test } from './helpers'

/** Another name under Staff for somebody customers see as "Woman", and a service renamed to one for children: what leaves the salon's page is said. */
async function live(context: BrowserContext, api: MockApi) {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER', { category: 'UNISEX_SALON' })
  api.staff[0].name = 'Priya'
}
const rename = async (page: Page, name: string) => {
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByRole('button', { name: 'Save name' }).click()
}
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Is this still the same person?' })
const sent = (api: MockApi) => api.calls.filter((c) => c.method === 'PATCH' && /\/salon\/staff\/[^/]+$/.test(c.path)).map((c) => c.body)

test('a new name for "Woman": asked before it is saved, nothing chosen; "same person" keeps the tick', async ({ page, context, api }) => {
  await live(context, api)
  api.page.women.ids = ['st1']
  await page.goto('/setup/staff/st1')
  await rename(page, 'Priya Sharma')
  await expect(sheet(page)).toContainText('Priya → Priya Sharma')
  await expect(sheet(page).getByRole('heading')).toBeFocused()
  expect(sent(api)).toEqual([])
  // No answer: nothing saved, and what he typed stays
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Priya Sharma')
  expect(sent(api)).toEqual([])
  await page.getByRole('button', { name: 'Save name' }).click()
  await sheet(page).getByRole('button', { name: 'Same person, I corrected the name' }).click()
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  await expect(page.getByText("Customers don't see “Woman”")).toHaveCount(0)
  expect(sent(api)).toEqual([{ version: 0, name: 'Priya Sharma', samePerson: true }])
  expect(api.page.women.ids).toEqual(['st1'])
})

test('"Somebody else": what happens is said before the tap; then that customers don\'t see "Woman" any more, and the way to tick it again', async ({ page, context, api }) => {
  await live(context, api)
  api.page.women.ids = ['st1']
  await page.goto('/setup/staff/st1')
  await rename(page, 'Meena')
  await expect(sheet(page).getByRole('listitem')).toHaveText(['Customers who chose Priya are told and can cancel free.', "Customers don't see “Woman” any more.", 'Priya\'s photo and “Best at” go.'])
  await expect(sheet(page)).toContainText("This can't be undone.")
  await sheet(page).getByRole('button', { name: 'Somebody else' }).click()
  const said = page.getByText("Customers don't see “Woman” for Meena any more. A woman? Ask her, then tick it again.")
  await expect(said).toBeVisible()
  await expect(page.locator('main :focus')).toContainText("Customers don't see “Woman” for Meena")
  expect(sent(api)).toEqual([{ version: 0, name: 'Meena', samePerson: false }])
  await page.getByRole('button', { name: 'Women staff' }).click()
  await expect(page).toHaveURL(/\/setup\/page\/good-to-know$/)
  await expect(page.getByRole('switch', { name: 'Women staff' })).toHaveAttribute('aria-checked', 'false')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(/\/setup\/staff\/st1$/)
})

test('a man a customer asked for by name: asked too, never a word of "Woman" or "her"; his photo, "Best at" and sign-in go, and the new person can be invited', async ({ page, context, api }) => {
  await live(context, api)
  Object.assign(api.staff[0], { name: 'Imran', loginPhone: '9900011223', photoFileId: 'f1', bestAt: ['v1'] })
  api.members.push({ userId: 'u7', name: 'Imran', phone: '9900011223', role: 'BARBER' })
  const at = (m: number) => new Date(Date.now() + m * 60_000).toISOString()
  api.addBooking({ startsAt: at(90), endsAt: at(120), staffId: 'st1', requestedStaffId: 'st1' })
  await page.goto('/setup/staff/st1')
  await rename(page, 'Salman')
  await expect(sheet(page)).toContainText('Imran → Salman')
  await expect(sheet(page).getByRole('listitem')).toHaveText([
    'Customers who chose Imran are told and can cancel free.',
    "Imran's photo and “Best at” go.",
    "Imran can't open the salon in the app any more (99000 11223).",
  ])
  await expect(sheet(page)).toContainText("This can't be undone.")
  await expect(sheet(page)).not.toContainText(/Woman|\bher\b/)
  // Read with the button itself
  await expect(sheet(page).getByRole('button', { name: 'Somebody else' })).toHaveAccessibleDescription(/Imran's photo.*can't be undone/)
  await sheet(page).getByRole('button', { name: 'Somebody else' }).click()
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  await expect(page.getByText('+91 99000 11223')).toHaveCount(0)
  expect(api.staff[0]).toMatchObject({ name: 'Salman', loginPhone: null, photoFileId: null, bestAt: [] })
  await page.getByRole('button', { name: 'Invite Salman' }).click()
  await expect(page.locator('#staff-phone')).toBeFocused()
})

test('nobody booked, nobody shown as "Woman", but Priya signs in with it: asked too; his own sign-in alone: not', async ({ page, context, api }) => {
  await live(context, api)
  Object.assign(api.staff[0], { loginPhone: '9900011223' })
  await page.goto('/setup/staff/st1')
  await rename(page, 'Kavitha')
  await expect(sheet(page)).toContainText("Priya can't open the salon in the app any more (99000 11223).")
  await sheet(page).getByRole('button', { name: 'Somebody else' }).click()
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  expect(api.staff[0]).toMatchObject({ name: 'Kavitha', loginPhone: null })
  Object.assign(api.staff[0], { loginPhone: api.user.phone })
  await page.reload()
  await rename(page, 'Kavita')
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  await expect(sheet(page)).toHaveCount(0)
})

test('a booking by name came in after the screen was read: the save becomes the question, with what he typed and no error; then his answer is saved', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/setup/staff/st1')
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Priya')
  const at = (m: number) => new Date(Date.now() + m * 60_000).toISOString()
  api.addBooking({ startsAt: at(90), endsAt: at(120), staffId: 'st1', requestedStaffId: 'st1' })
  api.page.women.ids = ['st1']
  // Refused, and the profile can't be read again: the usual words, and never the question with old lines
  let down = true
  await page.route('**/api/v1/salon/staff', (r) => (down ? r.abort() : r.fallback()))
  await rename(page, 'Priyaa')
  await expect(page.getByRole('alert')).toContainText("You're offline or the server can't be reached. Try again.")
  await expect(sheet(page)).toHaveCount(0)
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Priyaa')
  down = false
  await page.getByRole('button', { name: 'Save name' }).click()
  await expect(sheet(page)).toContainText('Priya → Priyaa')
  // As the profile is now, not as it was read before
  await expect(sheet(page)).toContainText("Customers don't see “Woman” any more.")
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByText('Saved.', { exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Priyaa')
  expect(api.staff[0].name).toBe('Priya')
  await page.getByRole('button', { name: 'Save name' }).click()
  await sheet(page).getByRole('button', { name: 'Same person, I corrected the name' }).click()
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  expect(sent(api)).toEqual([{ version: 0, name: 'Priyaa' }, { version: 0, name: 'Priyaa' }, { version: 0, name: 'Priyaa', samePerson: true }])
})

test('refused for want of an answer, and nobody asked for by name when it is read again: asked all the same', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/setup/staff/st1')
  let first = true
  await page.route('**/api/v1/salon/staff/st1', (r) => {
    if (r.request().method() !== 'PATCH' || !first) return r.fallback()
    first = false
    return r.fulfill({ status: 409, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ code: 'SAME_PERSON_NEEDED', message: 'Is this still the same person, or somebody else now?', details: {} }) })
  })
  await rename(page, 'Priyaa')
  await sheet(page).getByRole('button', { name: 'Same person, I corrected the name' }).click()
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  expect(sent(api)).toEqual([{ version: 0, name: 'Priyaa', samePerson: true }])
})

for (const what of ['a new name', 'Remove'] as const)
  test(`${what}, the salon handed over a moment ago (404 NO_SHOP): to the start, as everybody without a salon`, async ({ page, context, api }) => {
    await live(context, api)
    await page.goto('/setup/staff/st1')
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Priya')
    if (what === 'Remove') await page.getByRole('button', { name: 'Remove from staff' }).click()
    api.shop = null
    if (what === 'Remove') await page.getByRole('button', { name: 'Remove Priya' }).click()
    else await rename(page, 'Priyaa')
    await expect(page).toHaveURL(/\/start$/)
  })

test('"Somebody else": a waiting invitation is cancelled; his own profile: he stays the owner; he became the owner meanwhile: nothing saved', async ({ page, context, api }) => {
  await live(context, api)
  api.page.women.ids = ['st1']
  Object.assign(api.staff[0], { invitedPhone: '9900011223' })
  await page.goto('/setup/staff/st1')
  await rename(page, 'Meena')
  await expect(sheet(page)).toContainText('The invitation to 99000 11223 is cancelled.')
  await expect(sheet(page)).not.toContainText("can't open the salon")
  api.handedOverMeanwhile = true
  await sheet(page).getByRole('button', { name: 'Somebody else' }).click()
  await expect(page.getByRole('alert')).toHaveText('Priya has just become the owner of this salon. Nothing was saved.')
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Meena')
  api.handedOverMeanwhile = false
  Object.assign(api.staff[0], { invitedPhone: null, loginPhone: api.user.phone })
  await page.reload()
  await rename(page, 'Meena')
  await expect(sheet(page)).toContainText("You stay the owner. This profile isn't yours any more.")
  await expect(sheet(page)).not.toContainText("can't open the salon")
  await sheet(page).getByRole('button', { name: 'Somebody else' }).click()
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Invite Meena' })).toBeVisible()
})

test('not asked: only capitals or spaces changed, nobody shown as "Woman", or an older backend; and then the answer isn\'t sent', async ({ page, context, api }) => {
  await live(context, api)
  await page.goto('/setup/staff/st1')
  await rename(page, 'Priya S')
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  api.page.women.ids = ['st1']
  await page.reload()
  await rename(page, 'PRIYA S')
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  expect(api.page.women.ids).toEqual(['st1'])
  await rename(page, 'Priyas')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Save name' })).toHaveCount(0)
  // An older backend doesn't ask, but it ends the tick all the same: that is said
  api.beforeSamePerson = true
  await page.reload()
  await rename(page, 'Priya Sharma')
  await expect(page.getByText("Customers don't see “Woman” for Priya Sharma any more.")).toBeVisible()
  expect(sent(api)).toEqual([{ version: 0, name: 'Priya S' }, { version: 1, name: 'PRIYA S' }, { version: 2, name: 'Priyas' }, { version: 3, name: 'Priya Sharma' }])
})

test('a customer who chose a woman comes to her, the tick is off: asked too; no internet, and changed on another phone: nothing is lost, and it asks again', async ({ page, context, api }) => {
  await live(context, api)
  const at = (m: number) => new Date(Date.now() + m * 60_000).toISOString()
  api.addBooking({ startsAt: at(90), endsAt: at(120), staffId: 'st1', choseWoman: true, requestedStaffId: 'st1' })
  await page.goto('/setup/staff/st1')
  await rename(page, 'Raju')
  api.offline = true
  await sheet(page).getByRole('button', { name: 'Somebody else' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Raju')
  api.offline = false
  Object.assign(api.staff[0], { version: 5 })
  await page.getByRole('button', { name: 'Save name' }).click()
  await sheet(page).getByRole('button', { name: 'Somebody else' }).click()
  await expect(page.getByText('Someone changed this page meanwhile. It now shows the latest; try again.')).toBeVisible()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Raju')
  await page.getByRole('button', { name: 'Save name' }).click()
  await sheet(page).getByRole('button', { name: 'Somebody else' }).click()
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  expect(sent(api).at(-1)).toEqual({ version: 5, name: 'Raju', samePerson: false })
})

for (const lang of ['en', 'te', 'hi', 'ta', 'kn', 'mr'] as const)
  test(`${lang} at 360 px with 130% text: the question and what came of it run past no edge`, async ({ page, context, api }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await context.addInitScript((l) => {
      localStorage.setItem('language', l)
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '130%' })
    }, lang)
    await signedIn(context, api)
    api.approvedSalon('OWNER', { category: 'UNISEX_SALON' })
    api.page.women.ids = ['st1']
    Object.assign(api.staff[0], { loginPhone: '9900011223' })
    const past = () => page.evaluate(() => [...document.querySelectorAll('main *, [role=dialog] *')].filter((e) => !e.closest('[data-scroll-x], .sr-only') && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > 360.5).map((e) => e.outerHTML.slice(0, 110)))
    await page.goto('/setup/staff/st1')
    await page.locator('#staff-edit-name').fill('Venkatalakshmi Narasimhamurthy')
    await page.locator('main button').first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(await past()).toEqual([])
    await page.getByRole('dialog').getByRole('button').last().click()
    await expect(page.locator('main [role=status]').filter({ hasText: 'Venkatalakshmi' })).toBeVisible()
    expect(await past()).toEqual([])
  })

test.describe('Services and prices', () => {
  const photo = (id: string, serviceId: string) => ({ id, fileId: `f${id}`, serviceId, state: 'ON' as const, reason: null, hiddenFor: null, reply: null, repliedAt: null })

  test('a service renamed to one for children: how many work photos left the page, and why, with the focus', async ({ page, context, api }) => {
    await live(context, api)
    api.page.photos = [photo('w1', 'v1'), photo('w2', 'v1'), photo('w3', 'v2')]
    await page.goto('/setup/services')
    await page.getByRole('button', { name: /^Haircut/ }).click()
    await page.getByRole('dialog').getByLabel('Name').fill('Kids haircut')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('#photos-left')).toHaveText("2 photos left your page: photos of anyone under 18 can't be shown.")
    await expect(page.locator('#photos-left')).toBeFocused()
    // Said once: another change doesn't repeat it
    await page.getByRole('button', { name: /^Beard trim/ }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('#photos-left')).toHaveCount(0)
  })

  test('"Change Haircut" in the price group: saved, the focus is on what the group is now', async ({ page, context, api }) => {
    await live(context, api)
    Object.assign(api.services[0], { priceIsFrom: true })
    await page.goto('/setup/services')
    await page.getByRole('button', { name: 'Change Haircut' }).click()
    await page.getByRole('dialog').getByRole('checkbox').uncheck()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('#group-here').getByRole('button', { name: 'How?' })).toBeVisible()   // there is a group now
    await expect(page.locator('#group-here')).toBeFocused()
  })

  test('our team asked about the price, and it is put right with one under half: a calm sentence; otherwise the 30 days are said', async ({ page, context, api }) => {
    await live(context, api)
    Object.assign(api.services[0], { pricePaise: 200_000 })
    api.priceGroups.suggestions.push({ id: 's1', serviceId: 'v1', oldPaise: 200_000, newPaise: 20_000 })
    await page.goto('/setup/services')
    await page.getByRole('button', { name: "It's another price" }).click()
    await page.getByLabel('Price (₹)').fill('250')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const ask = page.getByRole('group', { name: 'Is this price right?' })
    await expect(ask).toContainText('Haircut was ₹2,000. You typed ₹250. Look once more, then save it.')
    await expect(ask).not.toContainText('30 days')
    await ask.getByRole('button', { name: 'Yes, ₹250 is right' }).click()
    await expect(page.locator('#group-here')).toBeFocused()
    await page.getByRole('button', { name: /^Haircut/ }).click()
    await page.getByLabel('Price (₹)').fill('50')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(ask).toContainText('30 days')
  })
})
