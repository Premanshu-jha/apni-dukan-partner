import { render, screen } from '@testing-library/react'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { SalonMap } from './SalonMap'

/** The app built without VITE_GOOGLE_MAPS_KEY, as it is until there is one. */
vi.mock('../lib/config', async (real) => ({ ...(await real<object>()), GOOGLE_MAPS_KEY: '' }))

it('without a key: the place is set, said in words; nothing of Google is asked for, and no Try again that can’t help', () => {
  render(<SalonMap lat={17.44} lng={78.35} />)
  expect(screen.getByRole('status')).toHaveTextContent('Your place is set. Customers find you there.')
  expect(screen.queryByRole('button')).toBeNull()
  expect(document.querySelector('script[src*="google"]')).toBeNull()
})

it('nothing of the old map is left, and no link out to Google Maps', () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.(tsx?|css|json)$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []))
  // The privacy page still names OpenStreetMap: its words are Pooja's to change (README, "Google's map")
  const found = files(join(process.cwd(), 'src')).filter((f) => !f.endsWith('privacy.json')).filter((f) => /google\.com\/maps|maps\.app\.goo|openstreetmap|leaflet|MAP_TILES/i.test(readFileSync(f, 'utf8')))
  expect(found).toEqual([])
})
