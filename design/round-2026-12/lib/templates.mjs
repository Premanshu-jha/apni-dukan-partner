// The WhatsApp messages exactly as submitted to Meta on 19 Dec 2026. They go out in the language Meta approved (English
// now), whatever language the app is in, so they are not in strings/. Change them here only when Meta has approved it.
export const CODE = '10482' // an example shop code
const LAST = 'You get this because you said yes at the salon. Privacy: https://clozest.in/privacy'
export const FOOTER = 'From Clozest, for your salon. Reply STOP to stop.'
export const COME_BACK = (service, salon) => [`Time for your next ${service} at ${salon}?`, `Pick a time in the free Clozest app: https://clozest.in/?from=${CODE}`, LAST]
export const THANK_YOU = (salon) => [`Thank you for visiting ${salon} today!`, `Next time, pick your time before you come, in the free Clozest app: https://clozest.in/?from=${CODE}`, LAST]
