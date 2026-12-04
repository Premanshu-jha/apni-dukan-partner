import { describe, expect, it } from 'vitest'
import config from '../../capacitor.config'
import { BUSINESS } from './business'
import { linkTarget } from './appEvents'
import { inviteMessage } from '../features/kirana/KiranaTeam'

// The Play Store app's own address (capacitor.config.ts server.hostname): what the backend's CORS list, Turnstile, the
// R2 bucket's CORS and Razorpay's checkout see. It must be ours (under clozest.in, so nobody else can ever own it) and
// must not be the website's, which is a separate static page. Nothing people are sent may name it.
describe("the app's own address", () => {
  it('is partner-app.clozest.in, ours and not the website', () => {
    expect(config.server?.hostname).toBe('partner-app.clozest.in')
    expect(config.server?.androidScheme).toBe('https')
    expect(config.server?.hostname).not.toBe(new URL(BUSINESS.website).host)
  })

  it('leaves shared links to the website opening in the app', () => {
    const website = new URL(BUSINESS.website).host
    expect(linkTarget('https://partner.clozest.in/invites?x=1', website)).toBe('/invites?x=1')
    expect(linkTarget('https://partner-app.clozest.in/invites', website)).toBeNull()
  })

  it("names the website, never the app's own address, in a helper's WhatsApp invite", () => {
    const text = decodeURIComponent(new URL(inviteMessage('9848012345', 'Sri Sai Kirana')).searchParams.get('text') ?? '')
    expect(text).toContain('https://partner.clozest.in')
    expect(text).toContain("Clozest Partner app")
    expect(text).not.toContain('partner-app')
    expect(text).not.toContain(window.location.origin)
  })
})
