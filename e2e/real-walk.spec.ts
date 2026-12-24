import { expect, signedIn, test } from './helpers'
import { minutesFromNow } from './mockApi'

/** What the first walk through the app against the real backend found (docs/scenarios.md, "The first real walk"). */

test('a customer 12 minutes late: the booking says it can\'t be started, and becomes a walk-in with its services and person', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon()
  api.addBooking({ startsAt: minutesFromNow(-12), serviceIds: ['v1', 'v2'], notStarted: true })
  await page.goto('/salon/day')
  await page.getByRole('button', { name: /Riya Sharma/ }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText("The 10 minutes are over, so this booking can't be started.")).toBeVisible()
  await expect(sheet.getByText(/Press Start/)).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Start', exact: true })).toHaveCount(0)
  // First the one thing to do now, then no-show and the rest
  await expect(sheet.getByRole('button', { name: 'Mark no-show' })).toBeEnabled()
  await sheet.getByRole('button', { name: 'Add as walk-in' }).click()
  await expect(page).toHaveURL(/\/salon\/walk-in$/)
  await expect(page.getByLabel(/Haircut/)).toBeChecked()
  await expect(page.getByLabel(/Beard trim/)).toBeChecked()
  await page.getByRole('button', { name: 'Start now with Ravi' }).click()
  await expect(page).toHaveURL(/\/salon\/day$/)
  expect(api.walkInRequests[0]).toMatchObject({ serviceIds: ['v1', 'v2'], staffId: 'st1' })
})

test('within the 10 minutes Start is there; Back from a filled-in walk-in asks nothing', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon()
  api.addBooking({ startsAt: minutesFromNow(-5), notStarted: true })
  api.addBooking({ startsAt: minutesFromNow(-40), customerName: 'Late Person', serviceIds: ['v2'], notStarted: true })
  await page.goto('/salon/day')
  await page.getByRole('button', { name: /Riya Sharma/ }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Start', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add as walk-in' })).toHaveCount(0)
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).last().click()
  await page.getByRole('button', { name: /Late Person/ }).click()
  await page.getByRole('button', { name: 'Add as walk-in' }).click()
  await expect(page.getByLabel(/Beard trim/)).toBeChecked()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/salon\/day/)
})

test('a new service asks at once who does it; "Do it later" leaves a line in the list that leads there', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon()
  await page.goto('/setup/services')
  const add = async (name: string) => {
    await page.getByRole('button', { name: '+ Add a service' }).click()
    await page.getByLabel('Name', { exact: false }).first().fill(name)
    await page.locator('#svc-price').fill('120')
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  }
  await add('Hair wash')
  const ask = page.getByRole('dialog', { name: 'Who does this?' })
  await expect(ask).toContainText('Hair wash')
  await expect(ask.getByRole('button', { name: 'Save' })).toBeDisabled()
  await ask.getByRole('button', { name: 'Do it later' }).click()
  const line = page.getByRole('button', { name: "Nobody does this yet. Customers can't see it." })
  await expect(line).toHaveCount(1)
  await line.click()
  await ask.getByLabel('Ravi').check()
  await ask.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved. Hair wash: Ravi.')).toBeVisible()
  await expect(line).toHaveCount(0)
  const made = api.services.find((s) => s.name === 'Hair wash')!
  expect(api.staff[0].serviceIds).toContain(made.id)
  expect(api.staff[1].serviceIds).not.toContain(made.id)
})

test('a salon with one person: the new service is ticked for them, and it says so', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon()
  api.staff = [api.staff[0]]
  await page.goto('/setup/services')
  await page.getByRole('button', { name: '+ Add a service' }).click()
  await page.locator('#svc-name').fill('Hair wash')
  await page.locator('#svc-price').fill('120')
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Hair wash is on. We ticked it for Ravi, the only one on your staff.')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(/Nobody does this yet/)).toHaveCount(0)
})

for (const role of ['HELPER', 'BARBER'] as const) {
  test(`${role}: "+ Walk-in" only once the owner has turned it on`, async ({ page, context, api }) => {
    await signedIn(context, api)
    api.approvedSalon(role)
    await page.goto('/salon/day')
    await expect(page.getByRole('button', { name: 'Add break' })).toBeVisible()
    await expect(page.getByRole('button', { name: /\+ Walk-in/ })).toHaveCount(0)
    api.walkIns = true
    await page.reload()
    await expect(page.getByRole('button', { name: /\+ Walk-in/ })).toBeVisible()
  })
}

test('the walk-in switch is at the invitation: off by default, and turned on once the helper has joined', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon()
  await page.goto('/team')
  await expect(page.getByText(/A helper runs the day with you/)).not.toContainText(/walk-in/i)
  const atInvite = page.getByRole('switch', { name: 'Can add walk-ins', exact: true })
  await expect(atInvite).not.toBeChecked()
  await page.getByLabel("Helper's mobile number").fill('9000000007')
  await atInvite.click()
  await expect(page.getByText('This turns on when you open the app on this phone after they join.')).toBeVisible()
  await page.getByRole('button', { name: 'Send invitation' }).click()
  await expect(page.getByRole('switch', { name: '+91 90000 00007 can add walk-ins' })).toBeChecked()
  // They accept; the owner opens the app again
  api.shopInvites = []
  api.members.push({ userId: 'u7', name: 'Meena', phone: '9000000007', role: 'HELPER', staffId: null, walkInAccess: false })
  await page.goto('/salon/day')
  await expect.poll(() => api.members.find((m) => m.userId === 'u7')!.walkInAccess).toBe(true)
  // Once: turned off later by the owner, it stays off
  await page.goto('/team')
  await page.getByRole('switch', { name: 'Meena can add walk-ins' }).click()
  await page.goto('/salon/day')
  await expect(page.getByRole('button', { name: /\+ Walk-in/ })).toBeVisible()
  await page.goto('/team')
  await expect(page.getByRole('switch', { name: 'Meena can add walk-ins' })).not.toBeChecked()
})

test('an invitation without the switch gives nothing', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon()
  await page.goto('/team')
  await page.getByLabel("Helper's mobile number").fill('9000000007')
  await page.getByRole('button', { name: 'Send invitation' }).click()
  await expect(page.getByText(/^Invitation sent\./)).toBeVisible()
  api.members.push({ userId: 'u7', name: 'Meena', phone: '9000000007', role: 'HELPER', staffId: null, walkInAccess: false })
  await page.goto('/salon/day')
  await expect(page.getByRole('button', { name: /\+ Walk-in/ })).toBeVisible()
  expect(api.calls.some((c) => c.path.includes('walk-in-access'))).toBe(false)
})

test('a break without a person: the question is asked, not a grey button', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon()
  await page.goto('/salon/time-off')
  await expect(page.getByRole('heading', { name: 'Who is the break for?' })).toBeVisible()
  await page.getByRole('button', { name: 'Save break' }).click()
  await expect(page.getByRole('alert')).toHaveText('Who is the break for?')
  await expect(page.getByRole('button', { name: 'Ravi' })).toBeFocused()
  await page.getByRole('button', { name: 'Ravi' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('the same times already: said, instead of a button that does nothing', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.approvedSalon()
  await page.goto('/setup/hours')
  await page.getByRole('button', { name: 'Same times every open day' }).click()
  const said = page.getByText('The times are the same already.')
  if (!(await said.isVisible())) await page.getByRole('button', { name: 'Same times every open day' }).click()
  await expect(said).toBeVisible()
  await page.goto('/setup/staff/st1')
  await page.getByRole('button', { name: /^Copy Monday/ }).click()
  if (!(await said.isVisible())) await page.getByRole('button', { name: /^Copy Monday/ }).click()
  await expect(said).toBeVisible()
})
