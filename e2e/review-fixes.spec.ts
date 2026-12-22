import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserContext, Page } from '@playwright/test'
import { MockApi } from './mockApi'
import { atSalon, expect, languageKept, signedIn, takePhoto, test } from './helpers'

/** Ananya's review of 21 Dec, the partner app: focus, the own line's preview, photo tiles and the failed photo. */

const KIND = { category: 'BEAUTY_PARLOUR', staffCount: 'FROM_3_TO_5', level: 'PREMIUM' }
const words = (lang: string, area: string) => JSON.parse(readFileSync(join(process.cwd(), 'src/i18n', lang, `${area}.json`), 'utf8')) as Record<string, string>

function inside(api: MockApi, ids: string[]) {
  for (const id of ids) api.files.push({ id, purpose: 'SHOP_PHOTO', contentType: 'image/jpeg', sizeBytes: 1000, originalName: null, createdAt: new Date().toISOString(), duplicate: false })
  api.insidePhotoIds = [...ids]
}

test('M1: the camera closes after "Use this photo": focus goes to the step\'s heading, not the top of the page', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND, ownerPhotoFileId: null, shopPhotoFileId: null, shopVideoFileId: null })
  await page.goto('/register/photos?part=owner')
  await expect(page.getByRole('heading', { name: 'Your photo' })).toBeFocused()
  await takePhoto(page, page.getByRole('button', { name: 'Open the camera' }))
  await expect(page.getByRole('heading', { name: 'Your photo' })).toBeFocused()
  // Closing the camera without a photo: back to the button that opened it
  await page.getByRole('button', { name: 'Take it again' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: 'Take it again' })).toBeFocused()
})

test('M1: the salon video\'s review takes focus; Stop before 20 seconds says so instead of doing nothing', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND, shopVideoFileId: null })
  await page.goto('/register/photos?part=video')
  await page.getByRole('button', { name: 'Start recording' }).click()
  const recorder = page.getByRole('dialog', { name: 'A short video for our team' })
  await recorder.getByRole('button', { name: 'Start recording' }).click()
  await expect(recorder.getByRole('button', { name: 'Stop' })).toBeVisible()
  await recorder.getByRole('button', { name: 'Stop' }).click({ force: true })   // it is aria-disabled until 20 seconds
  await expect(recorder.getByText('You can stop at 20 seconds')).toBeVisible()
  await expect(recorder.getByRole('button', { name: 'Stop' })).toBeVisible()   // still recording
  await page.evaluate(() => {
    const now = Date.now.bind(Date)
    Date.now = () => now() + 30_000
  })
  await expect(recorder.getByText('You can stop now')).toBeVisible()
  await recorder.getByRole('button', { name: 'Stop' }).click()
  await expect(recorder.getByText('Does it show the board and the chairs?')).toBeFocused()
  await recorder.getByRole('button', { name: 'Keep this video' }).click()
  await expect(recorder).toBeHidden()
  await expect(page.locator('p[tabindex="-1"]', { hasText: 'A short video for our team' })).toBeFocused()
})

test('M3 and M4: a photo refused is not counted toward the 2; each tile says which photo it is and what is going on; Check and send lists it with Try again and Remove', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND })
  inside(api, ['f-in1'])
  await page.goto('/register/photos?part=inside')
  const group = page.getByRole('group', { name: 'Inside your salon' })
  await expect(group.getByRole('button', { name: 'Photo 1 of 1. Shown first' })).toBeVisible()
  // The second is refused (not the network): it stays as a tile, and the owner can't go on
  api.failOnce.set('/files', { status: 400, code: 'VALIDATION_FAILED', message: 'That file is not a picture.' })
  await takePhoto(page, group.getByRole('button', { name: /Chairs and mirrors|Hair wash|Waiting place|Another room/ }).first())
  await expect(group.getByRole('img', { name: "Photo 2 of 2. This photo didn't go up. Your photo is still here: try again." })).toBeVisible()
  await expect(page.getByText('1 of 6')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add 1 more to continue' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save and continue' })).toHaveCount(0)
  // Check and send names it, with Try again and Remove, and Send waits
  await page.evaluate(() => {
    history.pushState({}, '', '/register/review')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  const failed = page.getByRole('region', { name: /This photo didn't go up/ })
  await expect(failed).toBeVisible()
  await expect(failed.getByText('That file is not a picture.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send to Clozest' })).toBeDisabled()
  await failed.getByRole('button', { name: 'Try again' }).click()
  await expect(failed).toHaveCount(0)
  await expect.poll(() => api.insidePhotoIds.length).toBe(2)
})

test('M3: a photo waiting for the network, and one going up, are read as "Photo n of m" with their state', async ({ page, context, api }) => {
  await signedIn(context, api)
  api.shop = MockApi.shopOf({ status: 'DRAFT', ...KIND })
  inside(api, ['f-in1'])
  await page.goto('/register/photos?part=inside')
  const group = page.getByRole('group', { name: 'Inside your salon' })
  api.offlineUploads = true
  await takePhoto(page, group.getByRole('button', { name: /Chairs and mirrors|Hair wash|Waiting place|Another room/ }).first())
  await expect(group.getByRole('img', { name: 'Photo 2 of 2. Saved on this phone' })).toBeVisible()
})

/** A microphone that records a real (silent) tone, so the page's own recorder runs. */
async function withMicrophone(context: BrowserContext) {
  await context.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const audio = new AudioContext()
      const out = audio.createMediaStreamDestination()
      const tone = audio.createOscillator()
      tone.connect(out)
      tone.start()
      return out.stream
    }
  })
}
const box = (page: Page) => page.getByRole('textbox', { name: 'Type a message' })

test('M1: the voice message panels hand focus on: Stop to "Listen first", then to the message box after Delete, Send or Cancel', async ({ page, context, api }) => {
  await withMicrophone(context)
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/help/chat')
  await page.getByRole('button', { name: 'Record a voice message' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeFocused()
  await page.waitForTimeout(1400)
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByText('Listen first, then send')).toBeFocused()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(box(page)).toBeFocused()
  // A slip of the thumb isn't final: Undo brings the recording back, for 5 seconds
  await expect(page.getByRole('status').filter({ hasText: 'Voice message deleted' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Listen first, then send')).toBeFocused()
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Voice message deleted')).toBeVisible()
  await expect(page.getByText('Voice message deleted')).toBeHidden({ timeout: 8000 })
  await page.reload()
  await expect(box(page)).toBeVisible()
  await expect(page.getByText('Listen first, then send')).toHaveCount(0)   // gone for good
  // Cancel while recording
  await page.getByRole('button', { name: 'Record a voice message' }).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(box(page)).toBeFocused()
  // Send
  await page.getByRole('button', { name: 'Record a voice message' }).click()
  await page.waitForTimeout(1400)
  await page.getByRole('button', { name: 'Stop' }).click()
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(box(page)).toBeFocused()
})

test('Ananya R2: leaving the chat within the 5 seconds of Undo finishes the delete: the recording is not there next time', async ({ page, context, api }) => {
  await withMicrophone(context)
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/help/chat')
  await page.getByRole('button', { name: 'Record a voice message' }).click()
  await page.waitForTimeout(1400)
  await page.getByRole('button', { name: 'Stop' }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Voice message deleted')).toBeVisible()
  // Out of the chat inside the app, before the 5 seconds are over
  await page.evaluate(() => {
    history.pushState({}, '', '/more')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible()
  // Nothing of the recording stays on the phone (before: it stayed, and came back as a recording waiting to be sent)
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('pd.chatVoice.')))).toEqual([])
  await page.goto('/help/chat')
  await expect(box(page)).toBeVisible()
  await page.waitForTimeout(500)   // a kept recording is read back a moment after the chat opens
  await expect(page.getByText('Listen first, then send')).toHaveCount(0)
})

test('Ananya R4: a recording that stops by itself at 3 minutes puts focus on "Listen first", as Stop does', async ({ page, context, api }) => {
  await withMicrophone(context)
  await page.clock.install()
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  await page.goto('/help/chat')
  await page.getByRole('button', { name: 'Record a voice message' }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeFocused()
  await page.clock.fastForward('03:05')
  await expect(page.getByText('Listen first, then send')).toBeFocused()
})

test('M1 and M2: "Remove the line" hands focus to its box, and the preview is not read out after every key', async ({ page, context, api }) => {
  await atSalon(page, context, api)
  api.onPlan('GROW')
  api.messageLines = { comeBack: 'Ask for our monsoon offer!', birthday: null }
  await page.goto('/salon/own-line')
  const comeBack = page.getByRole('region', { name: 'Come-back reminder' })
  await expect(comeBack.getByText('Ask for our monsoon offer!', { exact: false }).first()).toBeVisible()
  // The preview sits under the field and is plain text, not a live region
  await expect(page.locator('[aria-live]').filter({ hasText: 'Book your next visit' })).toHaveCount(0)
  await comeBack.getByRole('button', { name: 'Remove the line' }).click()
  await expect(comeBack.getByLabel('Your line')).toBeFocused()
  await expect(comeBack.getByLabel('Your line')).toHaveValue('')
})

test('Low: a barber\'s "Best at" and Skills show service names in the app\'s language (Hindi)', async ({ page, context, api }) => {
  await languageKept(context)
  await context.addInitScript(() => localStorage.setItem('language', 'hi'))
  await signedIn(context, api)
  api.approvedSalon('OWNER')
  api.staff[0].serviceIds = ['v1', 'v2']
  await page.goto('/setup/staff/st1')
  await expect(page.getByText(words('hi', 'service').haircut, { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Haircut', { exact: true })).toHaveCount(0)
})
