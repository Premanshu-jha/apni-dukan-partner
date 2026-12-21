import type { Page } from '@playwright/test'
import { calendar, incomeYearView } from './dashboardMock'
import { atSalon, expect, test } from './helpers'

// Round 2026-12, item 5: the yearly income on the Dashboard (Pro, the owner only).

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const inr = (paise: number) => Math.round(paise / 100).toLocaleString('en-IN')
const income = (page: Page) => page.getByRole('region', { name: 'Recorded income' })

async function openDashboard(page: Page) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
}

test('Year: the year so far, the same months against last year, Best month and A usual month; remembered; last year from March', async ({ page, context, api }) => {
  const thisYear = Number(calendar().thisMonth.slice(0, 4))
  api.dashboard.approvedOn = `${thisYear - 1}-03-10`
  await atSalon(page, context, api)
  await openDashboard(page)
  await income(page).getByRole('button', { name: 'Year', exact: true }).click()
  const now = incomeYearView({ plan: 'PRO', empty: false, default14: false, busyWaiting: null, approvedOn: api.dashboard.approvedOn }, null).body as {
    totalPaise: number; comparedWithYearBefore: { fromMonth: number; toMonth: number; differencePaise: number } | null
  }
  await expect(income(page)).toContainText(`₹${inr(now.totalPaise)} so far in ${thisYear}`)
  const c = now.comparedWithYearBefore
  if (c && c.differencePaise !== 0) {
    await expect(income(page)).toContainText(`${MONTHS[c.fromMonth - 1]} to ${MONTHS[c.toMonth - 1]}: ₹${inr(Math.abs(c.differencePaise))} ${c.differencePaise > 0 ? 'more' : 'less'} than last year`)
  }
  await expect(income(page).getByRole('button', { name: 'Year', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(income(page).getByRole('button', { name: 'Next year' })).toHaveAttribute('aria-disabled', 'true')
  // Remembered on this phone
  await page.reload()
  await expect(income(page)).toContainText(`so far in ${thisYear}`)
  // Last year: joined in March, so it starts there; the arrow stops at that year
  await income(page).getByRole('button', { name: 'Previous year' }).click()
  await expect(income(page)).toContainText(`in ${thisYear - 1}`)
  await expect(income(page)).toContainText('You joined Clozest in March, so the year starts there.')
  await expect(income(page)).toContainText('Best month')
  await expect(income(page)).toContainText('A usual month')
  await expect(income(page).getByRole('button', { name: 'Previous year' })).toHaveAttribute('aria-disabled', 'true')
  // Months is today's card
  await income(page).getByRole('button', { name: 'Months', exact: true }).click()
  await expect(income(page)).toContainText('so far this month')
})

test('a new salon: the year says when it comes', async ({ page, context, api }) => {
  api.dashboard.approvedOn = `${calendar().thisMonth}-01`
  await atSalon(page, context, api)
  await openDashboard(page)
  await income(page).getByRole('button', { name: 'Year', exact: true }).click()
  await expect(income(page)).toContainText('The year shows once 2 months are complete.')
})

test('Grow: no Year switch and no yearly call; the locked Pro card names Months and Year', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.dashboard.plan = 'GROW'
  await openDashboard(page)
  await expect(page.getByRole('button', { name: 'Year', exact: true })).toHaveCount(0)
  await expect(page.getByText('Months · Year')).toBeVisible()
  expect(api.calls.filter((x) => x.path.startsWith('/api/v1/salon/dashboard/income-year'))).toHaveLength(0)
})
