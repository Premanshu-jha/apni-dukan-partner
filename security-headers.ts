/**
 * The security headers of the built site, worked out from the build's settings. One list for both servers of the
 * build: Caddy on Railway (the build writes them to dist/security-headers.caddy, which the Caddyfile imports) and
 * `vite preview`, which the end-to-end tests run, so every end-to-end test runs under the same policy.
 *
 * What the app loads, and from where:
 * - its own scripts, styles, icons and service worker ('self');
 * - the backend (VITE_API_URL): every API call;
 * - Cloudflare Turnstile (only when VITE_TURNSTILE_SITE_KEY is set): its script and its frame;
 * - shop and barber photos: signed links to Cloudflare R2 (PHOTO_ORIGIN, default any *.r2.cloudflarestorage.com
 *   address); a photo just taken is shown from a blob: address;
 * - the salon video: sent straight to R2 with a one-time link (connect-src) and played back from a signed R2 link
 *   (media-src); its length is read from a blob: address before it is sent;
 * - map tiles for the location pin (VITE_MAP_TILES, default OpenStreetMap's);
 * - Razorpay's checkout for the salon's subscription: its script (checkout.razorpay.com), its frames
 *   (api.razorpay.com, checkout.razorpay.com), its calls (api.razorpay.com, lumberjack.razorpay.com: its own logs)
 *   and its images (cdn.razorpay.com); the Payment Request API for its frame.
 * Styles allow 'unsafe-inline': the map's pin and the Turnstile widget set inline styles. Scripts never run inline.
 */
export interface HeaderSettings {
  VITE_API_URL?: string
  VITE_TURNSTILE_SITE_KEY?: string
  VITE_MAP_TILES?: string
  PHOTO_ORIGIN?: string
}

const TURNSTILE = 'https://challenges.cloudflare.com'
const R2 = 'https://*.r2.cloudflarestorage.com'
const RAZORPAY_SCRIPT = 'https://checkout.razorpay.com'
const RAZORPAY_API = 'https://api.razorpay.com'
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

/** The origin of a URL (the app falls back to these defaults, so does this). */
function originOf(url: string | undefined, fallback: string): string {
  try {
    return new URL(url || fallback).origin
  } catch {
    return new URL(fallback).origin
  }
}

export function securityHeaders(env: HeaderSettings): Record<string, string> {
  const api = originOf(env.VITE_API_URL, 'http://localhost:8080')
  // A tile template ({s}.tile.example.org) has its sub-domain filled in by the map: allow any of them
  const tiles = originOf((env.VITE_MAP_TILES || OSM_TILES).replace('{s}', 'sub-domain'), OSM_TILES).replace('//sub-domain.', '//*.')
  const turnstile = env.VITE_TURNSTILE_SITE_KEY ? ` ${TURNSTILE}` : ''
  const photos = env.PHOTO_ORIGIN || R2
  const csp = [
    "default-src 'self'",
    `script-src 'self'${turnstile} ${RAZORPAY_SCRIPT}`,
    `frame-src${turnstile} ${RAZORPAY_API} ${RAZORPAY_SCRIPT}`,
    `connect-src 'self' ${api} ${photos} ${RAZORPAY_API} https://lumberjack.razorpay.com`,
    `img-src 'self' data: blob: ${photos} ${tiles} https://cdn.razorpay.com`,
    `media-src 'self' blob: ${photos}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
  return {
    'Content-Security-Policy': csp,
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
    // The location (the salon's pin), the microphone (a voice message to Clozest support, the salon video's sound) and
    // the camera (a salon's sign-up photos and video, taken in the app's own camera) are used, by this page only.
    // Everything else is off, for this page and any frame in it
    'Permissions-Policy': 'geolocation=(self), camera=(self), microphone=(self), payment=(self "https://api.razorpay.com"), usb=(), midi=(), accelerometer=(), gyroscope=(), magnetometer=()',
  }
}

/**
 * The same headers as a Caddyfile snippet (a `header` block), for the Caddyfile's `import`. A value with double quotes
 * in it (Permissions-Policy's payment=(self "https://api.razorpay.com")) goes in backticks, Caddyfile's other quoting:
 * in double quotes it would split into several tokens, which Caddy reads as a search-and-replace.
 */
export function caddyHeaders(headers: Record<string, string>): string {
  const quote = (value: string) => (value.includes('"') ? `\`${value}\`` : `"${value}"`)
  const lines = Object.entries(headers).map(([name, value]) => `\t${name} ${quote(value)}`)
  return `# Written by the build from security-headers.ts. Do not edit: change security-headers.ts.\nheader {\n${lines.join('\n')}\n}\n`
}
