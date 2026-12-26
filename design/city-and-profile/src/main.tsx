import '@fontsource/poppins/600.css'
import '@fontsource/poppins/700.css'
import './app.css'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router'
import { Bare, Shell } from '../../../src/app/Shell'
import { ShopContext } from '../../../src/api/shop'
import type { Shop } from '../../../src/api/types'
import { restoreLanguage } from '../../../src/i18n'
import { useSession } from '../../../src/store/session'
import { PHONE, SHOP } from './data'
import { pageScenes } from './screens/page'
import { workScenes } from './screens/work'
import { lostScenes } from './screens/lost'
import { priceScenes } from './screens/price'
import { shareScenes } from './screens/share'
import { signScenes } from './screens/sign'
import { restScenes } from './screens/rest'
import { WaitingBar } from './parts'

/** A drawing. `at`: the address it has in the app; `tab`: inside the bottom tabs; `shop: null`: before there is a salon; `bare`: nothing of the app around it (a lock screen). */
export interface Scene { id: string; at: string; el: ReactNode; tab?: boolean; out?: boolean; bare?: boolean; shop?: Partial<Shop> | null; langs?: string[]; tall?: boolean }
const scenes: Scene[] = [...pageScenes, ...workScenes, ...lostScenes, ...priceScenes, ...shareScenes, ...signScenes, ...restScenes]

const q = new URLSearchParams(location.search)
const lang = q.get('lang') ?? 'en'
localStorage.setItem('language', lang)
document.documentElement.lang = lang
// Nothing here talks to a server
window.fetch = (input, init) => (String(input).startsWith(location.origin) || String(input).startsWith('/') ? Promise.reject(new Error('design')) : new Promise(() => void init))
useSession.setState({ status: 'signedIn', user: { id: 'u1', phone: PHONE, name: 'Anitha', email: 'owner@example.com', emailVerified: true, language: 'en', consentNeeded: false } as never })
void restoreLanguage().then(() => {
  const root = createRoot(document.getElementById('root')!)
  const s = scenes.find((x) => x.id === q.get('s'))
  Object.assign(window, { SCENES: scenes.map(({ id, langs, tall }) => ({ id, langs, tall })) })
  if (!s) return root.render(<ul className="p-4">{scenes.map((x) => <li key={x.id}><a className="text-link underline" href={`?s=${x.id}`}>{x.id}</a>{x.langs?.map((l) => <a key={l} className="ml-3 text-link" href={`?s=${x.id}&lang=${l}`}>{l}</a>)}</li>)}</ul>)
  if (s.out) useSession.setState({ status: 'signedOut', user: null })
  // Not approved yet: one line on every screen but Today, where the blue card says it (so the app's own bar is kept out: `shell` is told the salon is approved)
  const mine = { ...SHOP, ...s.shop }, waiting = !s.out && s.shop?.status === 'PENDING_VISIT'
  const el = waiting ? <ShopContext.Provider value={mine}>{!s.tab && <WaitingBar />}{s.el}</ShopContext.Provider> : s.el
  const shell = waiting ? { ...mine, status: 'APPROVED' as const } : mine
  const body = s.bare ? s.el : <Routes><Route element={s.tab ? <Shell /> : <Bare />}><Route path="*" element={el} /></Route></Routes>
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  // The Dashboard's tab is on, as on a live owner's phone
  client.setQueryData(['salon', 'dashboard-status'], { enabled: true })
  root.render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[s.at]}>
        <ShopContext.Provider value={s.shop === null || s.out ? null : shell}>{body}</ShopContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
})
