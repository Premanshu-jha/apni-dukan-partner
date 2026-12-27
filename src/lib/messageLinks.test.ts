import { whatsappTo } from './business'
import { MESSAGE_NEWS, messageScreen, noScreenTarget } from './messageLinks'

describe('the screens a message opens (one list for Messages, web push and the app)', () => {
  it('pay, a fix asked for, the licence, the address, photos: each its own screen, with its query', () => {
    expect(messageScreen('/subscription')).toBe('/subscription')
    // SUBSCRIPTION_NEW_PLANS (backend #129): the terms page
    expect(messageScreen('/terms')).toBe('/terms')
    // Marked, so a kirana's fix asked for opens More (guards.test)
    expect(messageScreen('/setup')).toBe('/setup?fix=1')
    expect(messageScreen('/setup/document')).toBe('/setup/document')
    expect(messageScreen('/setup/address')).toBe('/setup/address')
    expect(messageScreen('/register/photos')).toBe('/register/photos')
    // SALON_PHOTO_TAKEN_OFF: a photo of the salon our team took down
    expect(messageScreen('/setup/photos', 'SALON_PHOTO_TAKEN_OFF')).toBe('/setup/photos')
    expect(messageScreen('/subscription?x=1')).toBe('/subscription?x=1')
    expect(messageScreen('/salon/day?date=2026-11-27#top')).toBe('/salon/day?date=2026-11-27#top')
  })

  it('"can\'t find your salon" is marked, so Today shows its card or says that it is over', () => {
    expect(messageScreen('/salon/day?date=2026-12-23', 'SALON_CANT_FIND')).toBe('/salon/day?date=2026-12-23&lost=1')
    expect(messageScreen('/salon/day', 'SALON_CANT_FIND')).toBe('/salon/day?lost=1')
    expect(messageScreen('/salon/day?date=2026-12-23', 'SALON_NEW_BOOKING')).toBe('/salon/day?date=2026-12-23')
  })

  it('prices, the number and the brand: each its screen, marked so that it says what the message was about', () => {
    for (const [type, [path, news]] of Object.entries(MESSAGE_NEWS)) expect(messageScreen(path, type)).toBe(`${path}?news=${news}`)
    expect(messageScreen('/setup/services')).toBe('/setup/services')
    expect(messageScreen('/setup/services', 'SALON_NUMBER_OFF')).toBe('/setup/services')
    expect(messageScreen('/setup/number', 'SALON_NUMBER_CHANGED')).toBe('/setup/number?news=changed')
  })

  it('shop news opens More; anything else, another site or a trick path is no screen', () => {
    expect(messageScreen('/shops/me')).toBe('/more')
    expect(messageScreen('/setup/staff')).toBeNull()
    expect(messageScreen('/subscription/../admin')).toBeNull()
    expect(messageScreen('/\\evil.example')).toBeNull()
    expect(messageScreen('https://evil.example/subscription')).toBeNull()
    expect(messageScreen('')).toBeNull()
    expect(messageScreen(undefined)).toBeNull()
  })
})

describe('a kirana\'s messages (kirana switch on only)', () => {
  it('the licences open their screen; /kirana/online and an online order the nearest one', () => {
    expect(messageScreen('/kirana/licences', null, true)).toBe('/kirana/licences')
    expect(messageScreen('/register/licences', null, true)).toBe('/register/licences')
    expect(messageScreen('/kirana/online', 'KIRANA_FSSAI', true)).toBe('/kirana/licences')
    expect(messageScreen('/kirana/online', 'KIRANA_PAYOUT_FAILED', true)).toBe('/kirana/upi')
    expect(messageScreen('/kirana/shop-orders/0f8b2a6e-1c2d', null, true)).toBe('/kirana/bills')
    expect(messageScreen('/kirana/shop-orders/../x', null, true)).toBeNull()
    // Switch off: no kirana screen exists, so none is opened
    expect(messageScreen('/kirana/licences', null, false)).toBeNull()
    expect(messageScreen('/kirana/online', 'KIRANA_FSSAI', false)).toBeNull()
  })

  it('no screen: the start with the title (cut to 200), or just the start', () => {
    expect(noScreenTarget('Your FSSAI licence ends soon')).toBe('/?message=Your%20FSSAI%20licence%20ends%20soon')
    expect(noScreenTarget('  ')).toBe('/')
    expect(noScreenTarget(null)).toBe('/')
    expect(decodeURIComponent(noScreenTarget('x'.repeat(300)).split('=')[1])).toHaveLength(200)
  })
})

describe('a WhatsApp chat with a number', () => {
  it('an invited helper\'s 10-digit number gets India\'s code in front', () => {
    expect(whatsappTo('98480 12345', 'Hi')).toBe('https://wa.me/919848012345?text=Hi')
    expect(whatsappTo('919848012345')).toBe('https://wa.me/919848012345')
  })
})
