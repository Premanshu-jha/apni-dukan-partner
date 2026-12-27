import type { BrowserContext, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { expect, languageKept, signedIn, test } from './helpers'

/**
 * Back tapped the very moment a message or a link opens a screen, slowed down: the phone is back on the screen before, and the app hears
 * of it a second later. The screen still drawn takes its mark (`lost`, `news`, `tips`, `edit`, the chat's words) out of the address: it must not
 * write over the page they are on.
 */
async function slowBack(context: BrowserContext, mark: string) {
  await context.addInitScript((m) => {
    // React draws in messages to itself: held from the tap until the phone is back
    const post = MessagePort.prototype.postMessage
    let held: (() => void)[] | null = null
    MessagePort.prototype.postMessage = function (this: MessagePort, ...args: unknown[]) {
      const go = () => (post as (...a: unknown[]) => void).apply(this, args)
      if (held) held.push(go)
      else go()
    }
    const push = history.pushState.bind(history)
    history.pushState = (state, title, url) => {
      push(state, title, url)
      if (!String(url).includes(m)) return
      held = []
      history.back()
    }
    const late = new WeakSet<Event>()
    window.addEventListener('popstate', (e) => {
      if (late.has(e)) return
      e.stopImmediatePropagation()
      const now = held ?? []
      held = null
      now.forEach((go) => go())
      setTimeout(() => {
        const again = new PopStateEvent('popstate', { state: e.state })
        late.add(again)
        window.dispatchEvent(again)
      }, 1200)
    })
  }, mark)
}
async function live(context: BrowserContext, api: MockApi) {
  await signedIn(context, api)
  await languageKept(context)
  api.approvedSalon('OWNER', { category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })
}
/** The other screen was drawn meanwhile (else this proves nothing), and then they are where Back took them. */
async function stays(page: Page, path: string, there: () => Promise<unknown>) {
  await there()
  await expect(page).toHaveURL(new RegExp(`${path}$`))
  await page.waitForTimeout(1500)
  await expect(page).toHaveURL(new RegExp(`${path}$`))
}
const drawn = (page: Page, name: string | RegExp) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible()

for (const [mark, type, url, screen] of [
  ['lost=1', 'SALON_CANT_FIND', '/salon/day', 'Today'],
  ['news=price', 'SALON_PRICE_ASKED', '/salon/day', 'Today'],
  ['news=settled', 'SALON_PRICE_SETTLED', '/setup/services', 'Services and prices'],
] as const)
  test(`${mark}: Back the moment a message opens its screen: Messages stays, not that screen written over it`, async ({ page, context, api }) => {
    await live(context, api)
    api.inbox.unshift({ id: 'm1', type, title: 'The message', body: '', url, sentAt: new Date().toISOString(), read: false })
    for (const at of [url, '/notifications']) await page.goto(at)
    await slowBack(context, mark)
    await page.reload()
    await page.getByRole('button', { name: /The message/ }).click()
    await stays(page, '/notifications', () => drawn(page, screen))
    await expect(page.getByRole('button', { name: /The message/ })).toBeVisible()
  })

test('tips=1: Back the moment Help opens the tips: Help stays', async ({ page, context, api }) => {
  await live(context, api)
  await slowBack(context, 'tips=1')
  await page.goto('/help')
  await page.locator('a[href="/salon/day?tips=1"]').first().click()
  await stays(page, '/help', () => drawn(page, 'Today'))
  await drawn(page, 'Help')
})

test('edit: Back the moment "It\'s another price" opens the service: Today stays', async ({ page, context, api }) => {
  await live(context, api)
  api.priceGroups.suggestions.push({ id: 's1', serviceId: 'v1', oldPaise: api.services[0].pricePaise as number, newPaise: 2000 })
  await slowBack(context, 'edit=')
  // Read once, so that the services are there as the screen opens
  await page.goto('/setup/services')
  await page.goto('/salon/day')
  await page.getByRole('button', { name: "It's another price" }).click()
  await stays(page, '/salon/day', () => drawn(page, 'Services and prices'))
  await drawn(page, 'Today')
})

test('edit at sign-up: Back the moment Check and send opens the service: Check and send stays', async ({ page, context, api }) => {
  await signedIn(context, api)
  await languageKept(context)
  api.shop = MockApi.shopOf({ status: 'DRAFT', category: 'UNISEX_SALON', staffCount: 'FROM_3_TO_5' })
  Object.assign(api.services[0], { priceIsFrom: true, pricePaise: 9900 })
  api.priceGroups.state = { group: null, followsUntil: 0 }
  await slowBack(context, 'edit=')
  await page.goto('/register/review')
  await page.getByRole('button', { name: 'Change Haircut' }).click()
  await stays(page, '/register/review', () => drawn(page, 'Services'))
  await drawn(page, 'Check and send')
})

test('the chat: Back the moment "Write to us" opens it with its words: the screen before stays', async ({ page, context, api }) => {
  await live(context, api)
  await slowBack(context, '/help/chat')
  await page.goto('/help?from=/salon/day')
  await page.getByRole('link', { name: /^(Start|Open) chat$/ }).click()
  await stays(page, '/help\\?from=/salon/day', () => expect(page.getByRole('textbox')).toBeVisible())
  await drawn(page, 'Help')
})
