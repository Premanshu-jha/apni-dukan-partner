# Clozest — partner app

The app salons use to run their day on Clozest: register the salon, set up services and barbers, and work the
day's bookings and walk-ins. It is a phone-first web app (it can be added to the home screen) and talks only to
[apni-dukan-backend](https://github.com/Premanshu-jha/apni-dukan-backend).

One app for everyone in a salon, each seeing only their part:

| Role | How they get in | What they see |
| --- | --- | --- |
| Owner | Registers the salon here | Everything: setup, the day board, breaks and leave, closed days, pause, Team |
| Helper | The owner invites their number in Team; they accept | The day board and its actions, breaks, pause; setup to look at, not change |
| Barber | The owner invites his number on his barber page; he accepts | His own bookings and his own breaks (everyone's day if the owner gave him walk-in access) |

There is one app branch, `main`. As released it is for salons; the kiranas' side (grocery and general stores: the
counter, bills, products, khata) is in it too, behind the [kirana switch](#kirana-switch), off by default. With it
on, a kirana's people see only kirana screens and a salon's only salon screens. Customers use [apni-dukan-customer](https://github.com/Premanshu-jha/apni-dukan-customer);
the field team (approvals, strike support) will use the admin app.

## Run it on your laptop

You need Node 22.12 or later and the backend running (on your laptop at `http://localhost:8080`, or on Railway). The unit tests (`npm test`) need Node 22.22.2 or later (jsdom 31).

```bash
npm install
cp .env.example .env.local     # then edit the values
npm run dev                    # http://localhost:5174 (5173 is the customer app)
```

| Setting | What it is | Example |
| --- | --- | --- |
| `VITE_API_URL` | The backend's address, no trailing slash | `http://localhost:8080` or `https://apni-dukan-backend-production.up.railway.app` |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile **site** key (public). Leave empty when the backend has no `TURNSTILE_SECRET_KEY` | `0x4AAAAAAA…` |
| `VITE_SUPPORT_EMAIL` | The support address shown under "Need help" (More, the form). Default `support@clozest.in` | `support@clozest.in` |
| `VITE_CUSTOMER_APP_ON_PLAY` | `true` once the customers' Android app is on Google Play, the one switch for it: until then the Share page says that booking opens with it, and the messages and the poster don't say "book" (for the Play Store app, the GitHub variable) | `false` |
| `VITE_GOOGLE_MAPS_KEY` | Google's key for the map (Maps JavaScript API; public, limited at Google to `https://partner-app.clozest.in/*` (the Play Store app) and `https://partner.clozest.in/*` (the website), this one API and a daily quota; for the Play Store app, the GitHub variable). Empty: no map anywhere, the CSP opens nothing for it, and the salon's place is set by standing at its door | empty |

| `VITE_KIRANA_ENABLED` | The [kirana switch](#kirana-switch): `true` turns the kiranas' side on. Off when unset (anything but `true` is off) | `false` |

All are public values baked into the page at build time. No secret ever goes in this app.

### Kirana switch

`VITE_KIRANA_ENABLED` (build-time) decides whether this build serves kiranas. **Off by default**: unset, empty or
anything but `true` is off.

- **Off** (production today): the salon app, nothing of the kiranas'. Start says "I own a salon" and goes straight to
  the salon's details (no "What do you run?"); there are no kirana tabs, routes or links (an old `/kirana/...` link is
  "Page not found"); the app makes no `/kirana/...` call and never downloads a kirana screen. A shop that is a kirana
  anyway sees only "Kirana shops aren't on Clozest yet", with help and Sign out.
- **On**: the kirana partner app as it was on the `kirana-partner` branch: "What do you run?", kirana registration,
  the counter, bills, products, khata, Team, UPI ID and Licences.

To turn it on, set `VITE_KIRANA_ENABLED=true` where the app is built (`.env.local` for `npm run dev`; for the Android
app, the GitHub variable `VITE_KIRANA_ENABLED`, read by the android job) and
build again: the value is baked in, so changing it needs a new build (for the app, the android job's next run after a
merge, whose screens reach phones as a screen update). **Kirana on in the app needs the backend's `KIRANA_ENABLED`
on too**: with the backend's off, its kirana paths answer 404 `KIRANA_OFF`, and a kirana screen would only show
errors. The other way round is harmless: the backend on and the app off shows nothing of the kiranas'.

#### Kirana in the Play Store app: by branch, and the launch switch

The android job (`.github/workflows/ci.yml`) decides kirana for each build with `scripts/kirana-build.mjs`:

| The build | `VITE_KIRANA_ENABLED` (GitHub variable) not `true` | set to `true` (launch) |
|---|---|---|
| `main`, and any branch not starting with `kirana` | kirana **off** | kirana **on** |
| A branch named `kirana…` (`kirana-counter`, `kirana/setup`): a push to it, or a PR from it | kirana **on**, as a **kirana test build** | kirana **on** |

- **Testing kirana on a phone:** push your work to a branch whose name starts with `kirana` (lower case). CI builds
  on every push to such a branch, PR or not. On the run's page, under **Artifacts**, download
  `clozest-partner-android-kirana-test` (a .zip), unzip it and copy `app-debug.apk` to the phone; open it there (allow
  "Install unknown apps" for Files or Chrome when asked). The backend it talks to (`VITE_API_URL`) needs
  `KIRANA_ENABLED=true`.
- **Which app is on the phone:** a kirana test build shows a small "Kirana test build" label at the bottom left
  (`components/TestBuildMark.tsx`; taps go through it). Nothing else shows it.
- **Installing over another app:** every test APK built in this repo (main or a branch's PR), kirana or not, is signed with the same debug key
  (the `ANDROID_DEBUG_KEYSTORE_BASE64` secret, the same in both app repos; a fork's or Dependabot's PR gets no
  secrets and uses GitHub's cache `android-debug-keystore-v1`, the old key), so a newer one installs over the last and you stay signed in. Android refuses
  one installed over the Play Store's Clozest Partner (another key), over an APK from before this change, over a newer
  run's APK (an older one is a downgrade), or over one signed with the cache's key (from before the secret, or a fork's or Dependabot's PR; that cache key
  is also dropped after 7 days unused): then uninstall the
  app first (Settings › Apps › Clozest Partner › Uninstall) and sign in again.
- **Back to the normal app:** uninstall the test APK, then install Clozest Partner from the Play Store (or the latest
  APK from a run of `main`).
- **A kirana test build takes no screen updates:** it is built without `CAPGO_PUBLIC_KEY`, so main's screens (kirana
  off) never replace its own. To see newer kirana work, install the next test APK. It is never signed for the Play
  Store (no `app-release.aab`) and never sent to phones as a screen update.
- **Nothing kirana reaches users before launch:** only builds of `main` are sent to phones, and `main` is never a
  kirana branch, so they have kirana off until the variable is `true`. Kirana code can be merged into `main` at any
  time: it stays hidden.
- **Launch:** set the backend's `KIRANA_ENABLED=true` first. Then set the GitHub variable `VITE_KIRANA_ENABLED` to
  `true` and start a **new** run of `main`: merge anything, or push an empty commit
  (`git commit --allow-empty -m "Turn kirana on"` then `git push` on `main`). Its screens, with kirana on, reach
  phones as a screen update. Don't use "Re-run" on an old run: it keeps that run's build number, which was already
  sent, so nothing new is sent. Phones with a
  kirana test APK keep it until it is uninstalled.

In the code the switch is asked in a few places only: `kiranaOn()` and `shopTypeOn()` in `src/lib/config.ts`; the
kirana routes in `src/app/kiranaRoutes.tsx` (each kirana screen there is a `React.lazy` download of its own); the
bottom bar (`tabsFor` in `src/app/Shell.tsx`); the type picker (`pickedKind` in `src/features/shop/Register.tsx`,
always a salon when off, and its "Registering a … · Change" line); Start's words (`startWords`); the shop gate
(`ShopGate`, and `RegisterLayout` for a draft); and forgetting the counter's cart at sign-out. Everything else that is
a kirana's shows only for a shop of type `KIRANA`, which never gets past the gate when off.

The kiranas' words are behind the switch too (`src/i18n/kirana.ts`): `src/i18n/<language>/kirana*.json` (the
counter, bills, products, registration, and `kiranaErrors.json` / `kiranaServer.json`, the kirana error codes and
backend messages) are in neither English's main download nor a language's own. With the switch on, `main.tsx`
(`startKiranaTexts`) adds them before the language is restored: English's kirana words are one download at start-up,
and each other language's come in the same load as that language (and are kept on the phone with it, so a cold start
shows a kirana screen in the language at once). `kiranaErrors.json` adds its codes to `error` and `kiranaServer.json`
its messages to `server`, so `error.<CODE>` and `server.<message>` are asked for as before. Every kirana screen's
download also waits for them (`withKiranaTexts`), so none is drawn with keys. Off, a salon partner downloads about
14 KB (gzip) less English and about 19 KB less per other language. The core (`addAreas` and `areasReady` in
`src/i18n/index.ts`) knows nothing of kiranas; a test (`src/i18n/kiranaTexts.test.ts`) checks both ways.

Tests: `src/lib/config.test.ts` (the switch) and `src/kiranaSwitch.test.tsx` (the routes, tabs, type picker, Start and
the gate, both ways). Playwright builds the app twice: the `salon` project (the default build, switch off, port 4173)
runs every spec but `e2e/kirana-*.spec.ts`, among them `e2e/no-kirana.spec.ts` (no kirana choice, no `/kirana/...`
page, no kirana call or download); the `kirana` project (built with `VITE_KIRANA_ENABLED=true` into `dist-kirana`,
port 4174) runs only `e2e/kirana-*.spec.ts`. `npm run e2e` runs both; `--project=salon` or `--project=kirana` one.

The backend must allow this app's address in `CORS_ALLOWED_ORIGINS`: add `http://localhost:5174` for local work,
and the deployed address once it is online.

| Command | Does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | oxlint |
| `npm test` | Unit tests (Vitest) |
| `npm run e2e` | End-to-end tests (Playwright): a real browser drives the app against a fake backend |
| `npm run build` | Type-check and production build into `dist/` |
| `npm run icons` | Make the PNG icons from `public/icon.svg` and `scripts/brand/` (commit them) |

CI runs type-check, lint, unit tests, build, the end-to-end tests, the security-headers check (Caddy), `npm audit`
(high and critical) and a gitleaks secret scan on every pull request. Dependabot proposes npm and GitHub Actions
updates weekly.

**The `plist` override.** `package.json` overrides `plist` to `^5.0.1` because of GHSA-rwwr-mcmf-whxp (no fixed 3.x).
It is a build tool only, never in the app, and we use it only for Android. It breaks `native-run`'s pairing with an iOS
device: `plist` 5 returns a `Uint8Array` where `usbmuxd.js:92` expects a `Buffer`.
Whoever adds iOS must drop the override or add an audit exception: without the override the advisory comes back, so it
needs a dated entry in `scripts/audit.mjs`.
Remove the override once `@capacitor/cli` uses `plist` 5 itself.

### Tests

Every situation an owner, helper or barber can run into is listed in [`docs/scenarios.md`](docs/scenarios.md): the
journey, what the backend answers, what the screen shows, and which test proves it. New work adds or updates rows
there, and reviews walk the list against the code.

- **Unit tests** (`src/**/*.test.ts`): role rules, the token's shop, registration checks, rupees to paise, weekly
  hours, break and leave times in India time, pause ends, grouping by date, which message links may open, photo
  sizes, the second shift, plus the copied API client, session and India-time tests. `Today.test.tsx` draws a
  2,000-appointment day and counts card draws (a refresh with one change draws one card; nothing redraws on a timer).
- **End-to-end tests** (`e2e/`): Playwright on a phone-sized Chromium, against `e2e/mockApi.ts`, a fake backend whose
  answers follow the backend's records, rules and error codes (who may do what, versions, the start window,
  conflicts). `.env.e2e` points the app at it and Google's map is answered by a stand-in (`e2e/fakeMap.ts`), so tests never reach the internet. Journeys:
  registration end to end, a sent-back draft, a blocked location, the gate for every shop state and role, starting
  with and without the code, no-show and undo, reassign, salon cancel, walk-ins (double tap, busy barber, no
  access), breaks with bookings in the way, leave, closed days, pause, setup with stale saves, Team, messages,
  leaving, sign-out, an expired session in two tabs, bookings opened from lists (`&open=`), hours that strand a
  booking, and a 2,000-booking day. A failed run in CI keeps its traces.
- **The tests' clock** (`e2e/clock.ts`): every end-to-end test starts at 11 am India time on Wednesday 23 December 2026,
  whenever it runs, so none depends on the hour, the weekday or the end of a month. A test about another time or day
  sets it itself with `page.clock`.

## Screens

| Screen | Address | Who |
| --- | --- | --- |
| About ("Clozest for salons": what salons get, Clozest Start ₹499, Grow ₹999 or Pro ₹1,999 a month after a 30-day trial, Sign in or sign up) | `/about` (a first-time visitor at `/` lands here) | Public |
| Choose your language (each language in its own script; first on a phone where none was chosen, and from Change on sign-in) | `/language` | Public |
| Contact (our number and email as text, each with Copy; signed in: the chat first), Terms, Privacy, Refund policy, Delivery | `/contact`, `/terms`, `/privacy`, `/refunds`, `/delivery` | Public (Razorpay's website check) |
| Sign in, code, email, name | `/signin`, `/signin/code`, `/welcome/*` | Everyone (same as the customer app); links to the public pages at the bottom |
| Start (no shop yet) | `/start` | New people |
| What do you run? (Kirana or Salon; again from "Change" on any step until Submit) | `/register/kind` | New owners, owner of a draft (kirana switch on only) |
| Before you start (be at the shop, photos and video, papers for that kind, about 10 minutes) | `/register/ready` | New owners, before step 1 |
| Register: details, photos, submit (a salon also services and hours; a kirana its UPI ID) | `/register`, `/register/photos`, `/register/services`, `/register/hours`, `/register/upi`, `/register/review` | Owner of a draft |
| Kirana: Counter, Bills, Products, Khata (the bottom bar) | `/kirana/counter`, `/kirana/bills`, `/kirana/products`, `/kirana/khata` | A kirana's owner and helpers (kirana switch on only) |
| Kirana: a bill, the day's totals, a product, a new product, a khata customer | `/kirana/bills/:id`, `/kirana/day?date=`, `/kirana/products/:id`, `/kirana/products/new?barcode=&name=&from=`, `/kirana/khata/:id` | A kirana's owner and helpers (owner-only changes hidden from helpers; kirana switch on only) |
| Kirana: Team, UPI ID | `/kirana/team`, `/kirana/upi` | A kirana's owner (kirana switch on only) |
| Today (the day board) | `/salon/day?date=` | Everyone |
| New walk-in | `/salon/walk-in` | Owner; others with walk-in access |
| Add a break or leave | `/salon/time-off` | Breaks: everyone (a barber for himself); leave: owner |
| Bookings: coming up, history | `/salon/bookings` | Everyone; history for owner and helper |
| Salon: services, barbers, booking rules | `/setup`, `/setup/*` | Owner edits; helper looks |
| Your salon's page: its parts, "See it as a customer" | `/setup/page`, `/setup/page/stand-for`, `/known-for`, `/good-to-know`, `/work` (`?photo=`, `?step=`), `/find-us`, `/as-customer` | Owner |
| Number to call | `/setup/number` | Owner |
| Team | `/team` | Owner |
| Closed days | `/salon/closures` | Owner |
| Offers: the list, a new offer | `/salon/offers`, `/salon/offers/new` | Owner makes and ends them; helper looks |
| Customers: who came (search, chips), one customer's visits | `/salon/customers?q=&filter=`, `/salon/customers/:id` | Owner and helpers (second row in the Salon tab) |
| More (profile, help, sign out, leave) | `/more` | Everyone |
| Delete account | `/profile/delete` | Helpers, barbers, and anyone without a shop (an owner sees "Close or hand over your shop first", with links) |
| Close the shop | `/shop/close` | Owner (any status) |
| Hand over the shop | `/shop/handover` | Owner (any status) |
| Take over a shop (requests to my number) | `/handover`, and at the top of Start and the day board | Anyone signed in, shop or not |
| Messages | `/notifications` | Everyone |
| Help: the chat with us, a link to Contact, My requests, searchable answers (`?write=1` opens the form; `from`, `topic`, `about`, `text` fill it) | `/help`, `/help/requests` | `/help` everyone (writing: a verified email); My requests signed in. Answers only for the screens each role can open; before the salon is live, the registering and joining answers |
| Share your salon: "Show my QR" (as large as the phone; `?qr=1` opens it), link (WhatsApp, share sheet, copy), QR poster (share, download, print) | `/salon/share` | Everyone in a salon |
| Put your link on Google (copy the link, then Google's Website field) | `/salon/google` | Owner and helpers (from Share) |

## Flows

### Agreeing to the privacy policy (DPDP)

The Digital Personal Data Protection Act asks for consent, from adults, to a notice people can read in their own
language. Owners, helpers and barbers alike:

- **The sign-in screen** says Clozest is for people aged 18 or over, with the privacy policy one tap away.
- **Right after the code**, a new account sees **Before you start** (`/welcome/agree`, `AgreeStep`): five points, the newest
  first: the number everyone sees, the page open to anyone, how we use their details, what customers see of staff
  ("Woman" only with her yes), what is removed and kept; links to the Privacy policy and Terms, and a tick "I am 18 or older, and I agree…". "Agree and
  continue" waits for the tick and sends `POST /auth/me/consent {version, adult: true}` with the version the backend
  gave (`user.policyVersion`); then the email and the name. "Not now: sign out", and Call us / WhatsApp us under it.
- **When the policy changes** (the backend's `app.policy.partner-version`, the same date as
  `BUSINESS.policiesUpdated`), everyone is asked again the next time the app reads their account: "Our privacy policy
  changed" with the date, and nothing else opens until they agree (`missingSteps` puts `agree` first;
  `FinishingProfile` keeps the steps in order). Where they were going is kept for afterwards.
- **409 POLICY_CHANGED** (it changed while the screen was open): the app reads the account again, clears the tick
  and says "The policy changed just now".
- **403 CONSENT_NEEDED** on any other call (the server refuses until they agree, e.g. a policy deployed while the app
  was open): the client marks the account `consentNeeded`, so the agree screen opens, and the screen they were on is held as it is
  until the yes (`store/heldScreen.ts`). The tick is kept only for this
  person and this version, and forgotten on sign-out; someone under 18 is told to tap "Not now".
- **The privacy policy is in all six languages** (`i18n/<lang>/privacy.json`); the page ends with "If a translation
  differs, the English version applies". Terms, Refunds and Delivery stay in English, as Razorpay checks them.

#### The policy date

`2026-12-28` today: the date of the policies people agree to, and of the Terms' page. **It is the day of the go-live of a release that changes
their words**, one date for all of them. On that day, not before, in one go:

```bash
DAY=2026-12-30 WORDS="30 December 2026"   # the day of the go-live, twice
sed -i "/numberRuleSince/!{s/2026-12-28/$DAY/g; s/28 December 2026/$WORDS/g}" src/lib/business.ts e2e/mockApi.ts e2e/consent.spec.ts \
  e2e/register.spec.ts src/features/auth/AgreeStep.test.tsx src/features/legal/legal.test.tsx
```

| Where | What it changes |
| --- | --- |
| `src/lib/business.ts` | `policiesUpdated` (Privacy, Refunds, Delivery, the agree screen), `termsUpdated` (the Terms' page), and the example in the comment |
| `e2e/mockApi.ts` | `POLICY_VERSION` |
| `e2e/consent.spec.ts`, `e2e/register.spec.ts`, `src/features/auth/AgreeStep.test.tsx`, `src/features/legal/legal.test.tsx` | the date they expect, as `2026-12-28` and in words |

By hand: this section, the changelog's line, `docs/scenarios.md` row 465a3, in words.

**Not this date:** `numberRuleSince`, the day inside the Terms ("If your salon was approved before …"). It is the server's
`POLICY_PUBLIC_NUMBER_VERSION`: both stay `2026-12-27`, or a salon approved in between would be told another day than the server uses. The
`sed` leaves its line alone. Nor `WA_WORDS` (`src/api/whatsapp.ts`, `e2e/growPro/walkInsMock.ts`, 2026-12-25), the version of the WhatsApp tick's own words.

The same day, outside this repo: the server's `POLICY_PARTNER_VERSION` and `POLICY_CUSTOMER_VERSION` (Railway), the customer app, and the
websites (`scripts/policy_date.mjs`, with their copy of the salon's Terms). `POLICY_PUBLIC_NUMBER_VERSION` and `POLICY_SALON_PAGE_VERSION`
stay, so no owner's yes is lost.

#### The policy words

Written by script, never by hand: `scripts/policy/final_words.py`, from Pooja's final entries and Lakshmi's six languages (both outside this
repo). The same command with `--check` changes nothing and says of each entry, P1 to P43 and T10, whether it is in, word for word, and whether
anything else changed:

```bash
python3 scripts/policy/copy_policy.py --final <policy-final-2026-12-26.md> <words-policy-2026-12-27/partner> <words-policy-2026-12-27b/partner> <words-policy-2026-12-27c/partner> . --before f83477e --later <words-next-policy/partner> --check
```

`--later`: P39 has newer words since the server lets somebody delete the account while online booking is paused (Pooja, `words-pooja-next.md`).
**A draft: Premanshu has not approved it**, and it goes live only with that server.

### The app guides itself

Nobody should need training, so every screen says where help is and what to do next:

- **Help on every screen.** `Page` puts "? Help" at the top right of every screen (Today: beside the bell), a
  salon's and a kirana's, and every sheet has Help in its own header. It opens Need help for everyone, signed out
  too: "Call us" and "WhatsApp us" come first (`components/ContactUs.tsx`, the number in `lib/business.ts`); writing
  needs a verified email, and without one "Write to us" says why with one tap to add it. A dot on it says support replied and the reply hasn't been opened yet (`lastReplyAt` newer
  than when the person last opened that request, also when the reply resolved it): one cached read of My requests
  when the app opens, when it comes back to the front (2-minute stale time, no polling) and when support's reply
  arrives as a notification while the app is open. A screen with changes not saved (opening hours, walk-in, a
  barber's page, new offer, break, booking rules, team, salon details) asks "Leave without saving?" before Help or
  Back; the add/edit sheets (New service, New barber) have their own Help link, asking the same when something was
  typed.
- **The help page answers first.** "Write to us" (the existing form, drafts and files), My requests with counts,
  then about 30 how-to answers you can search, for the person's role, each with "Take me there". Answers quote the screens' own button texts
  (filled in from their text keys), so they stay right in every language. Opened from a screen, its answers come
  first and a question is already about that screen. A screen's own "Write to us" opens the form directly.
- **Every error offers support.** `ErrorState` adds "Still not working? Write to us" with the error filled in.
- **Get your salon ready** (Today, owner and helpers): what customers need before they can book (services, barbers,
  one barber customers can book — the Share page's rule — and opening hours), then what is good to do (every other
  working barber's services and hours, opening the exact barber; notifications; team sign-in; sharing; a first offer),
  with "3 of 7 done" and one next step. Skipped steps can be brought back (on the card, or on the Salon tab once the
  card is gone). Each step's screen comes back to Today with its back arrow. A list it needs that fails to load is
  said ("Couldn't check your setup. Try again"); nothing says "ready" while the salon is off the app.
- **First-time tips** on Today per role (owner and helper, barber), once per account; Help's "Show the app tips
  again" opens them (`/salon/day?tips=1`). One-line hints, once each, on Bookings, Salon, Services, Barbers,
  Walk-in, Offers and Opening hours. Only one guide card shows on Today at a time, and the language offer (someone
  who never chose a language) counts as the first; while needed steps are left there is no second "Add barbers" and
  no "Pause bookings".
- **Share your salon** (Salon tab, More, the setup card): the customer link on WhatsApp or the share sheet, and a QR
  poster for the counter drawn on the phone (A5 at 300 dpi, black on white, error correction Q). It says plainly
  when customers can't find or book the salon yet (waiting for approval, off the app, unpaid, paused, nothing to book).

Marks for "seen" and skips are kept on the phone per account (a shared phone keeps each person's own).

### Who sees what after sign-in

```mermaid
flowchart TD
  A["Signed in, email and name done"] --> B{"GET /shops/me"}
  B -- "404 NO_SHOP" --> C["Start: register (What do you run?), or ask the owner to add me"]
  B -- "type KIRANA" --> K{"Status and role"}
  K -- "DRAFT, owner" --> KR["Register: details, photos, UPI ID, submit"]
  K -- "PENDING_VISIT (owner), APPROVED, SUSPENDED" --> KC["Counter · Bills · Products · Khata · More"]
  B -- "SALON" --> D{"Status and role"}
  D -- "DRAFT, owner" --> R["Register: details, photos, submit"]
  D -- "DRAFT or PENDING_VISIT, helper or barber" --> W["Your salon isn't live yet"]
  D -- "PENDING_VISIT, owner" --> T1["Today, with the waiting card and setup checklist"]
  D -- "APPROVED" --> T["Today"]
  D -- "SUSPENDED" --> S["Today, read-only, with the reason"]
  R -- "submit" --> T1
  T1 -- "field team approves" --> T
  T1 -- "field team sends it back" --> R
```

### Registering a salon

```mermaid
sequenceDiagram
  participant O as Owner's phone
  participant A as Partner app
  participant B as Backend
  participant R2 as Cloudflare R2
  O->>A: "Register my salon", then Before you start (be at the salon; "I'm at my salon. Let's start")
  O->>A: Details, then "Use my location" (GPS; empty address fields filled from POST /shops/reverse-geocode) or "Find my salon on the map" (POST /shops/geocode), put the pin on his door (Google's own point is never kept), "Is this your door?"
  A->>B: POST /shops (type SALON)
  B-->>A: 201 DRAFT
  A->>B: POST /auth/refresh (the new token carries the shop)
  O->>A: Which number customers can call: the sign-in number, or another one
  A->>B: PUT /salon/public-number (another mobile: a code by SMS, POST /salon/public-number/confirm; a landline: our team calls)
  O->>A: Kind of salon, how many work there, and whether it is part of a brand (then the brand and the branch)
  A->>B: PATCH /shops/me {category, staffCount[, brandName, branchName]} (a blank brandName: of no brand)
  O->>A: Your photo, the front, 1 to 3 inside: each after its good and bad examples, in the app's own camera (no gallery); the phone checks dark and shaky at once
  A->>B: POST /files?purpose=OWNER_PHOTO or SHOP_PHOTO, then PUT /shops/me/photos {version, ...FileId or insidePhotoFileIds, fromCamera} (one after another; a weak network keeps them on the phone)
  O->>A: The salon video, recorded in the app sideways (Stop from 20 s, 45 s at most; only our team sees it)
  A->>B: POST /files/video-uploads {sizeBytes, contentType, durationSeconds}
  B-->>A: 201 one-time R2 link (15 min)
  A->>R2: PUT the file straight to R2 (progress bar, Cancel, Try again on the same link)
  A->>B: POST /files/video-uploads/{id}/complete, then PUT /shops/me/video {version, fileId, fromCamera: true}
  A->>B: GET /salon/price-group (the group its prices give, and what is missing for one)
  O->>A: Check and send (split by who sees it; the price group with "How?" and "Is this wrong? Tell us"), "Send to Clozest"
  A->>B: POST /shops/me/submit (version)
  B-->>A: PENDING_VISIT (shown as "being checked": nobody visits)
  Note over A: Sent back: GET /shops/me/photos lists each photo's state and reasons; only those are taken again, then Send again
  Note over A: Every tab but Today shows "Waiting for approval" on top; Today has one blue card with what happens next, then the shop code
```

### The price group

```mermaid
flowchart LR
  P["Services and prices"] -->|"GET /salon/price-group"| G["Pocket-friendly, Mid-range or Higher-priced"]
  G --> R["Check and send: the group, or exactly what to add"]
  G --> S["Services: one line with How?"]
  G --> T["Today: Levels are gone (once), our question about a price"]
  S -->|"price saved, first 7 days"| N["moves at once"]
  S -->|"price saved, later"| L["moves after 30 days; the date is said"]
```

Nobody picks a group: the backend works it out from the salon's own prices (`backend/docs`), and the app only shows it
(`api/priceGroup.ts`, `features/setup/PriceGroup.tsx`, its sentences in `priceGroupWords.ts`). Only the owner sees it, and a
backend without it (404) leaves every screen as it was. After each saved price the group is read again and what that did is
said. "Is this wrong? Tell us" sends her words to our team; the answer comes back on Services. When our team thinks a price is
typed wrong, only her "Yes, change it" changes it.

### Registering a kirana, and changing the kind

"What do you run?" comes first (`/register/kind`). Before the shop is saved, the answer is kept on this phone
(`adp.registerKind`, tagged with the person, forgotten at sign-out). After that it is the shop's `type`.

A kirana's steps are Details (with an optional GSTIN), Photos (two, no video or trade licence), UPI ID
(`PUT /kirana/settings/upi-id`, checked on the phone as the backend's `UpiIds` does) and Submit. Every step shows
"Registering a … · Change". Changing the kind asks first, says what goes (a salon's video and trade licence), then calls
`PUT /shops/me/type` and goes home, which opens the first step the new kind still needs. "Change" is hidden once the
shop was ever approved (`addressLocked`); after Submit the backend refuses it (409 `WRONG_STATUS`).

### The kirana counter

```mermaid
sequenceDiagram
  participant H as Owner or helper
  participant A as Partner app
  participant B as Backend
  H->>A: Scan (BarcodeDetector, or ZXing on iPhone) / search / loose by ₹ / item not in list
  A->>B: GET /kirana/products/barcode/{code}
  B-->>A: product + pack (or 404: add, link or bill without a product)
  Note over A: The bill being made lives on this phone (adp.kiranaCart) with its clientRef
  H->>A: Cash / UPI / Khata (part paid now)
  A->>B: POST /kirana/bills {clientRef, lines, payment, discountPaise?, …}
  B-->>A: 201 bill + stock + khata + upi QR link (or the first bill again: repeated)
  A-->>H: Bill N saved, the QR drawn on the phone, what is running out
```

- Quantities are kept in thousandths (grams of a kg) in `src/lib/kirana.ts`, and money in paise. A line's amount and a
  loose amount's weight round as the backend's `Quantities` does, so the phone shows what the bill will say.
- Save is safe to tap again: the clientRef bills once. If the answer never came, the bill is locked except for trying
  again (the same clientRef). "Change this bill anyway" asks first and starts a new clientRef.
- The owner's rules are shown, not only enforced: a helper's discount up to ₹10, his own bills and khata payments
  within 10 minutes, and no product edits, limits, Team or UPI ID. The backend has the final say (403 `OWNER_ONLY`).
- No kirana screen polls. Searches wait for a 300 ms pause, and a save marks the kirana queries stale.
- The QR library (`qrcode`) and the barcode library (`@zxing/library`) are loaded only when first needed.

### A booking on the board

```mermaid
flowchart LR
  C["CONFIRMED"] -- "Start with the customer's code, from 15 min before" --> I["IN_SERVICE"]
  C -- "Start without code (owner or helper)" --> I
  I -- "its time is over (automatic)" --> D["COMPLETED"]
  C -- "No-show, from 10 min after the start (or automatic)" --> N["NO_SHOW"]
  N -- "Undo within 24 h (owner or helper)" --> C
  C -- "Cancel with a reason (owner or helper)" --> X["CANCELLED_BY_SALON"]
  C -- "Give to another barber" --> C
```

**Booked by phone** (`day/WalkIn.tsx` "On the phone", `day/PhonePick.tsx`, `day/phoneTimes.ts`): a walk-in with `byPhone`, CONFIRMED for any day customers can book. Services, a day, a free time
of `GET /salon/walk-ins/times`, a name. Nobody has to be picked: of those free then, whoever has the most free times that day gets it, and the button says who. It is
taken off in one tap (`cancel` with the reason "Taken off", a mark that is never shown), and nobody is told anything.

A walk-in is added straight into IN_SERVICE (it starts now). Breaks, leave and closed days are blocks on a
barber's day; the backend refuses them while a booking is in the way, so the app lists those bookings first.

## How it works

### Folders

```
src/
  api/        client (shared with the customer app), shop.ts (shop gate, registration, files), salon.ts (setup and
              the day), notifications, push, types matching the backend's records
  app/        routes, guards (signed in, past registration, role), the shell with the role's tabs
  components/ ui kit, code input, Turnstile, photo picker, Google's map for the pin (loaded when one is shown),
              location guide
  features/   auth, shop (gate, start, register, home), day (board, sheet, walk-in, time off, closed days,
              pause, bookings), setup (services, barbers, rules), team, notifications, profile (More)
  i18n/       the app's languages: index.ts (t, useT, setLanguage), LanguagePicker, and one folder of JSON files
              per language (en, hi, te, mr, ta, kn)
  lib/        India time, money, phone, roles, GPS, photo shrinking, storage, device name
e2e/          fake backend and journeys
docs/         scenarios.md
```

### The shop gate

`ShopGate` loads `GET /shops/me` once (re-read when the app comes back into view, every 30 s at most) and gives
the shop to every screen through `ShopContext`. `Home` sends each state and role to its first screen (the first
flow above); `PastRegistration` keeps board screens closed until the salon is submitted (owner) or approved
(others); `RoleOnly` keeps a role out of screens it can't use; with the kirana switch off a kirana shop sees only
"Kirana shops aren't on Clozest yet" (`shopTypeOn`). The backend checks the same rules and has the final
say (`OWNER_ONLY`, `WALK_INS_NOT_ALLOWED`, `NOT_ALLOWED`).

### Files and the token

The backend's file uploads use the shop named in the sign-in token, and a token gets its shop when it is made. So
the app refreshes the session right after registering (as the backend asks), and `ensureShopInToken` refreshes
before any upload whose token has no shop claim yet (someone added to a shop while signed in).

### The day board

`GET /salon/day?date=` every 30 seconds, on focus and on push. The first read of a date is the whole day
(`full: true`, with `seq`; its ETag and 304 work as before); every refresh after is `&since=<seq>` with the last
answer's `seq` exactly as received, and gets only what changed: `changed` replaces appointments by id (or adds them to
the column of their `staffId`, each column kept by start, then id), `removed` drops ids (unknown ones are ignored), and
`full: true` (the setup changed, an old or unknown cursor, many changes) replaces everything (`src/api/dayBoard.ts`).
A delta that can't be applied (another date, a barber without a column) reads the whole day at once. Only the date on
screen is held: opening another date lets go of the others (their whole-day answer stays in the client's ETag memory,
so coming back is a 304 when nothing changed). Delta answers are never kept for `If-None-Match` (each address is
new). A barber gets only his own column. A failed refresh keeps what was showing and its `seq`, with a
note. The day also says which barber profile is the caller's (`myStaffId`): a barber acts only on his own column
(even when walk-in access shows him everyone), and his "Add break" is always for himself. Every action in the appointment sheet locks its buttons while it runs and reloads the day afterwards,
whatever the answer, because a refusal usually means someone else (the customer, another staff member) changed it
first. If a refresh no longer has the open appointment on that day (the customer moved it), the sheet stays and
says so. The board's "today" and the no-show time move on by themselves while the screen is open: the date by a
timer at India midnight (and a check when the app comes back to the front), the no-show time by a clock inside the
sheet only. A link `/salon/day?date=…&open=<id>` (Bookings, the "in the way" lists) opens that appointment once the
day is read, or says it isn't on that day any more.

Big salons (50 barbers, 2,000 bookings a day): with more than 6 barbers the board opens on the first barber's column
with a booking or walk-in that day ("Everyone" if nobody has one, and a tap away), because one barber's day is a few dozen cards. Cards are memoised (`AppointmentCard`, one
stable handler) and their times are worked out once per appointment object; a refresh keeps the objects of unchanged
appointments (TanStack Query's structural sharing and the delta merge), so only changed cards are drawn again.
Off-screen cards skip layout and paint (`content-visibility: auto`). Virtualising the list was not needed for that and
would break find-in-page and the browser's own scrolling.

Walk-ins carry an `Idempotency-Key`, one per walk-in: the same key on a retry gives back the same walk-in, and a
new key is made when the services or the barber change.

### "Can't find your salon" (`day/LostCards.tsx`)

A customer who can't find the salon taps one button in their app; it rings on the owner's, the helpers' and that barber's phones (`SALON_CANT_FIND`)
and stands first on Today (`cantFind` on the day; `null` in a delta means "as before"). The server decides every state and the first answer
counts; the phone's clock only changes "is kept" to "was kept". Its message opens Today with `lost=1` (`lib/messageLinks.ts`, copied in
`public/sw.js`): the card, or a line that it is over. While the Play Store app is open Android shows nothing, so the app rings itself (`lib/ring.ts`,
`app/RingBar.tsx`). "Seen" goes when the card is really in sight. Its buzz needs the `VIBRATE` permission (native level 7; before it, only the tones).

In the Play Store app the bar on top (`app/RingBar.tsx`) shows wherever that card can't be read: another screen, another day, scrolled
away, under a sheet. After an answer the next customer waiting is in sight with the focus, and for 0.8 s a tap on a card that has just
moved up answers nobody.

### The salon's place on Google's map (`components/PinMap.tsx`, `lib/googleMap.ts`)

The loader, the setting, the dark look and the policy's hosts are the customer app's, file for file (`lib/googleMap.ts`, `e2e/fakeMap.ts`): a change
goes into both. The script loads only when a map is shown. A point from Google's address search is never saved as it is: the owner puts the pin
on his door himself, and says so. No map (no key, not reached, refused): he stands at his door and uses the phone's location. Salons
saved before may still have such a point: nothing here finds them. The privacy page and Terms name
Google Maps; no OpenStreetMap is left.

### Bookings: pages, refreshes and long lists

The coming-up list and the history come 100 at a time (the backend's keyset pages): "Show more" asks for everything
after the last booking shown, sending its `startsAt` and `id` (the history: the answer's `next`) back exactly as
received. A short page is the last; when exactly 100 were left, one more (empty) page ends the list. A failed page or
a tap while offline keeps the list and says so; focus moves to the first new booking (or to the count when a page
brought nothing) and the button stays focusable while loading (`aria-busy`). The history's totals cover the whole
range on every page, so they come from the first page.

Coming up is kept fresh with deltas (backend README, "Upcoming list deltas"; `src/api/upcomingList.ts`): before its
first page the app asks `GET /salon/upcoming?since=start` for a `seq`, then loads pages as before; every 60 s and on
return to the app it asks `?since=<seq>` once for the whole loaded list. `changed` bookings replace or join it in
order (`startsAt`, then `id`), `removed` ids leave; each page keeps the cursor it came with, so "Show more" goes on
exactly where the loaded list ends, and a booking that now sorts after that end (when more pages exist) is left for
"Show more". `full: true` (setup changed, an old or unknown `seq`, a new day) or an older backend without deltas: every
loaded page is asked again as below. A failed poll keeps the list and its `seq`. A poll that comes while a page
of the list is loading ("Show more", a reload) is skipped: that load puts back the pages it started from, so a delta
applied meanwhile would be lost; the `seq` stays and the next poll carries it. On `full: true` (and every load of the list) the new
`seq` counts only once every page of that load is in; until then there is none, so a failed reload is asked again (and "Try again" under the list does it now). Polling
stays on after a failed reload.

After a change (an action in the app, or a message): only what it can affect is read again (`refreshSalonWork`): the
day in view (one delta), the coming-up list when open (one delta, never every page), the history and closed days or
setup when the change is about them; a message about the shop reads the shop and hand-over requests only.

Refreshing a paged list (the history on return to the app, or coming up on a whole reload) asks every loaded page
again, one after the other, so the pages stay joined with nothing missing or twice. The cost stays small: each page has its own ETag,
so an unchanged page is a 304 after one primary-key read on the backend; and at most 5 pages (500 bookings) are
loaded for coming up and 10 (1,000) for the history, after which the screen says where to look instead (a day on
Today, or fewer days) — only when something really comes after: coming up asks the page after the cap once to know
(exactly 500 left: no note), the history has its `next`. We did not use TanStack's `maxPages`: it drops the first (soonest) page from the top and the
backend has no "page before" to bring it back. Refreshing only the first page would leave a gap or a repeat at its
end whenever a booking is added or ends.

Cards are drawn only near the screen (CSS `content-visibility: auto` on each card): with up to 1,000 cards the
browser skips laying out and painting the ones far away, but they stay in the page, so find-in-page, focus and
screen readers reach all of them, and nothing needs measuring. A windowing library would keep fewer elements, but
breaks those and needs fixed heights; at these sizes `content-visibility` is enough on a phone (where it isn't
supported, the list is simply drawn in full).

The inbox loads at most 10 pages of 30 (300 messages) for the same reason: a refresh after marking read asks every
loaded page again.

### Shared phones

When a session ends (sign-out here, sign-out or someone else's sign-in in another tab, or the backend refusing a
refresh), `forgetThisPerson` clears the cached data, where they were going, an unsaved registration (which is also
tagged with who typed it) and the notifications still in the tray. The language is each account's own (see
Languages): the next person to sign in gets theirs back, and the sign-in screen keeps the phone's last one.

### Times

Every date and time is India time (`lib/ist.ts`), whatever zone the phone is set to. Leave covers whole India days:
the first day's 00:00 to the 00:00 after the last day.

### Notifications

The inbox asks for `app=partner` (salon and shop messages only). Push is per person, not per app, so someone who
is also a customer can get a customer message on this phone: the service worker opens only this app's pages
(`/salon/*`, and `/shops/*` as the start) and otherwise the board. In the Play Store app the same messages come
through Firebase, and a tap follows the same rule (see [The Play Store app](#the-play-store-app-android)).

### Copied from the customer app

Since 0.3.0 the client also keeps the last answer to each read in memory (per person, at most 200 addresses, forgotten
on sign-out) and sends its ETag back as `If-None-Match`: the day board (every 30 s) and the coming-up list (every
60 s) carry the backend's own tag (`"s1-…"`, from the salon's change counter) and an unchanged one is a 304 with no
body. The tag is opaque to the app.

`src/api/client.ts`, `errors.ts`, `auth.ts`, `push.ts`, `src/store/session.ts`, `src/lib/{ist,money,phone,storage,device}.ts`,
`src/components/{ui,CodeInput,Turnstile}.tsx` and `src/features/auth/*` are copies of the customer app's, with
the storage keys renamed (`adp.*`) and the wording changed for partners. A fix in one should go to the other until
the admin app makes a shared package worth it. `src/i18n/index.ts` is the same as the customer app's but for the
areas some builds add (`addAreas`, `areasReady`: generic, used here for the kiranas' words) and its English glob
skipping `kirana*.json` (matching nothing in the customer app): the customer app's copy can take it as it is.

### Salon cards

Ready-made designs (`src/cards/`) that carry a salon's own photo, name, area and one line of words, drawn in the
reader's language. A card is a few facts (`CardInput`): a design number, a line code or typed words, the photo, and a
"made with AI" mark. The app draws the picture itself, on the screen (`SalonCard`) or as a 1080 px PNG with no
internet (`cardPicture`). Nine designs plus the owner's own picture. All of them can be looked at on `/cards-test` in development and test
builds.

**"My own card"** (`/salon/cards`, `src/features/cards/`; the salon's owner only) is where he chooses one card for
reminders about the next visit and one for birthday wishes. It is a row on the Salon tab, under "Share your salon".

- Choosing: a design, one ready line or his own words (100 characters; a phone number or a link is refused).
  "Show my number" is gone too (the salon's number is on its page). There is no ad and no outside link any more: an owner who had one is told once, and
  what an older backend still answers about them is left out (`known()` in `api/cards.ts`).
- After "Use this": the next-visit card can go to his WhatsApp Status as a 9:16 picture, with the salon's link in the
  text, through the phone's share sheet. Where files can't be shared, the picture is saved instead.
- Each card says what it is doing: on, stopped, not live yet, salon off the app, reminders off, on Clozest Start, or
  taken off by our team. Counts are of people in the last 30 days, shown as the backend rounded them ("10+"); below 5
  there is no number.
- "See it as a customer" shows the customer's screens. Nothing on them works and nothing is counted.
- The row takes the place of "Your own line in messages". The old row stays while a saved line can still go out.
- A backend without cards (`GET /salon/cards` 404) keeps the app as it was: no row, and the old line's row.
- The owner's own picture as a card isn't offered yet.


- A photo smaller than 200 px, with nothing to see in it, or missing: the drawn design takes its place. An ordinary
  photo is toned to the card's colours; a good one is left as it is. The owner's own picture is always shown whole.
- Words never cover the top of a photo, where faces are. Long names wrap, then shrink; nothing is cut.
- "Made with AI" is a band under the photo, on the screen and inside the picture file.
- Sharing a photo from another site needs that site to allow reading it (CORS); if it doesn't, `cardPicture` says
  `PHOTO_NOT_READABLE`.
- The fonts (OFL, `src/cards/fonts/LICENSE.txt`) and drawing code load only when a card is shown.
- **The folder is the same in the partner and customer apps.** Change it in both, then put the number that
  `copies.test.ts` prints into `src/cards/CHECKSUM`.
- Screenshots of every design in English and Telugu: `e2e/cards.spec.ts`
  (`npx playwright test cards --update-snapshots` after a wanted change).

## Deploying

**This app is not deployed on Railway.** Its Railway service was deleted on 22 December 2026. What replaced it:

- **The website** (`partner.clozest.in`) is a separate static website on
  Cloudflare Pages. It never calls the API.
- **The app** is the Android app (the APK; see [The Play Store app](#the-play-store-app-android)). After every merge to
  `main`, CI's `android` job builds the screens, signs them and sends them to the backend as a
  [screen update](#app-updates-screen-updates-and-the-update-prompt), which phones pick up. A change to the app's native
  part needs a newer APK.

Build settings (`VITE_API_URL`, `VITE_TURNSTILE_SITE_KEY`, `VITE_GOOGLE_MAPS_KEY`, `PHOTO_ORIGIN`,
`VITE_KIRANA_ENABLED` and the others) are GitHub Actions variables and secrets, read at build time. The backend's `CORS_ALLOWED_ORIGINS` lists the app's address,
`https://partner-app.clozest.in`.

CI still builds and tests the web build, but nothing serves it publicly. The `Caddyfile` stays because CI's `headers`
job starts Caddy with it. `railway.json` is left over from the deleted service; nothing in CI reads it.

### Security headers

`security-headers.ts` works them out from the build's variables; the build writes them to
`dist/security-headers.caddy`, which the `Caddyfile` imports, and `vite preview` (the end-to-end tests) sends the same.

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'`; scripts from the site (plus `https://challenges.cloudflare.com` when the Turnstile key is set, also its frame); API calls (and photo uploads) only to `VITE_API_URL`, and the salon video's upload to R2 (`PHOTO_ORIGIN`); video playback (`media-src`) from the site, `blob:` and `PHOTO_ORIGIN`; images from the site, `data:`, `blob:` (a photo just taken), `PHOTO_ORIGIN`; with `VITE_GOOGLE_MAPS_KEY` also Google's map (script `maps.googleapis.com`; pictures, calls and frames from its hosts; its fonts; workers from `blob:`), never inline or evaluated scripts; styles allow inline (the map, the Turnstile widget); no plugins; `frame-ancestors 'none'` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `X-Content-Type-Options` | `nosniff` |
| `Permissions-Policy` | `geolocation=(self)` (the salon's pin), `camera=(self)` (a salon's sign-up photos and video, in the app's own camera), `microphone=(self)` (voice messages to support, the video's sound), `payment` for Razorpay; the rest off |

These are the web build's headers. The Android app gets the Content-Security-Policy as a meta tag instead.
CI's `headers` job builds as for production, starts Caddy with the `Caddyfile` (the build at `/app/dist`) and
checks every header on the app, a deep link, `sw.js`, the manifest and the offline page
(`scripts/check-headers.mjs`). The dev server sends none (hot reload needs inline scripts).

### Installing and offline

`public/manifest.webmanifest` ("Clozest Partner", short "Clozest Pro") lists the SVG icon and PNGs (192, 512,
maskable 512) plus `apple-touch-icon.png` for iPhone, all made from `public/icon.svg` and `scripts/brand/icon-square.svg` by `npm run icons`
(sharp); commit the PNGs after changing them. `public/sw.js` keeps a small offline page (`offline.html`, its CSS and the
icon): opening the app without a connection shows "You're offline" with "Try again". Nothing else is cached. A new
version of `sw.js` waits after installing; the app shows "New version available — Reload" and only that button
switches over. Change `OFFLINE_CACHE` in `sw.js` when the offline page changes.

Until the admin app exists, nobody can approve a salon: for a first real test, approve it by hand in the database
(set `shops.status` to `APPROVED`).

## The Play Store app (Android)

The same app is also an Android app for the Play Store, made with [Capacitor](https://capacitorjs.com): the website's
build runs inside an Android web view from the app's own files, under an address of the app's own
(`https://partner-app.clozest.in`, `capacitor.config.ts` › `server.hostname`), which the app never loads from the
internet. The backend's CORS list (`CORS_ALLOWED_ORIGINS`), the Turnstile widget's hostnames, the R2 bucket's CORS
policy (salon videos) and Razorpay's registered websites list it; its DNS record points at the static partner site
only for Razorpay's review. partner.clozest.in itself is now a static website on Cloudflare Pages that never calls the
API, and this app's web build is no longer served publicly (the app is the only way in). The Android project is in `android/` (made by `npx cap add android`, then changed:
see below).

**One question decides what differs:** `isApp()` (`src/lib/platform.ts`, Capacitor's `isNativePlatform()`), false on
the website.

| | Website (Chrome, Safari) | Play Store app |
| --- | --- | --- |
| Notifications | Web Push (`sw.js`, `POST /me/push-subscriptions`) | Firebase Cloud Messaging (`src/api/appPush.ts`, `POST /me/push-devices`); the screens call the same functions in `push.ts`, which hand over to it |
| A notification tapped | `sw.js` opens its page | the same rule (`notificationTarget`, `src/lib/appEvents.ts`), opened by `NativeBridge` |
| A message while the app is open | the bell and the board refresh | the same (`refreshForMessage` in `main.tsx`); Android shows nothing then |
| Service worker, offline page, "New version — Reload" | yes | none: the app opens from its own files and is updated through the Play Store |
| Subscription | Pay / Set up AutoPay: Razorpay's checkout on the same screen (AutoPay can be set up before the trial ends) | Pay ₹500 once the free or paid time is over (`inAppPayFrom`; before it: "You can pay here from {day}") opens **Google's choice screen first** (user choice billing, India): Razorpay (then the same Razorpay checkout, UPI apps opening for the PIN) or Google Play (Google charges; changed or stopped in the Play Store: **Manage in Play Store**). Until Google Play is set up on the server (`inAppProductId` null) the app says paying from the app isn't open yet, with Ask us, as Google Play's payments rule requires |
| Share your salon | browser share sheet, Download poster, Print | Android's share sheet for the link and the poster (`src/lib/appShare.ts`), and **Save to phone** (Pictures › Clozest, to print; `AppSettingsPlugin.savePicture`); no Download or Print buttons (a web view can't). A failed share or save says so |
| Phone's Back button | the browser's | closes an open sheet, else goes back a screen (asking first on a screen with something unsaved: registration typed, the salon video uploading; `src/lib/leaveGuard.ts`), else puts the app in the background (`src/app/NativeBridge.tsx`) |
| Notifications turned off for the app | the browser's settings | "Open settings" goes straight to the app's notification settings (`AppSettingsPlugin.openNotifications`); a phone that gets no token from Firebase is told so plainly; a sign-out offline drops the token at the next start |
| An old Android System WebView | — | one screen asking to update it in the Play Store (`appShellWithoutBridge`, the app's user agent mark `ClozestAndroidApp`), never the website's behaviour inside the app |
| A link to partner.clozest.in | opens the website | opens in the app once `assetlinks.json` is live (see below) |
| Status bar | — | the app is kept below it (the app's build has no `viewport-fit=cover`), dark bars, light icons |

**Building it.** On a laptop, use Node 22.12 or later (`node -v`): the Android build tools load `plist` 5, which older
Node can't. `npm run android` builds the website for the app (`APP_BUILD=true`: no `viewport-fit=cover`, no web
manifest, and the Content-Security-Policy as a meta tag, since nothing sends headers inside the app) and copies it into
`android/` (`cap sync`). Then `cd android && ./gradlew assembleDebug` makes an installable test APK
(`android/app/build/outputs/apk/debug/app-debug.apk`); Android Studio and JDK 21 are needed on a laptop. CI's
`android` job does this on every run and keeps `app-debug.apk` (and, with the upload key, the signed
`app-release.aab` for the Play Store) under the run's Artifacts.

**CI's settings** (GitHub › Settings › Secrets and variables › Actions):
- Variables, the build's values: `VITE_API_URL`, `VITE_TURNSTILE_SITE_KEY`, `VITE_GOOGLE_MAPS_KEY`,
  `VITE_SUPPORT_EMAIL`, `PHOTO_ORIGIN`. Without `VITE_API_URL` the app points at a placeholder and can't sign in.
- Secret `GOOGLE_SERVICES_JSON`: the Firebase project's `google-services.json` for the Android app
  `com.clozest.partner`. With it the build turns notifications on (`VITE_APP_PUSH=true`); without it the app says
  notifications aren't available in this version. Never committed (`android/.gitignore`).
- Secrets `ANDROID_KEYSTORE_BASE64` (the upload key's `.jks`, base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD`: the key the Play Store bundle is signed with (Play App Signing keeps the real signing key).
  Keep a copy of the `.jks` and its passwords somewhere safe. The version Google compares (`versionCode`) is CI's run
  number; the version shown is `package.json`'s.
- The backend needs `FIREBASE_SERVICE_ACCOUNT` to send to the app (its README).

**Links that open the app.** `AndroidManifest.xml` asks Android to open `https://partner.clozest.in/...` in the app.
Android does so only after checking `https://partner.clozest.in/.well-known/assetlinks.json`, which the static
website must serve with the app's signing certificate fingerprints (the upload key's, and Play Console › App integrity
› App signing once on the Play Store). Until then links open in the browser.

**Paying in the app (user choice billing).** Google Play's rule: an app may take payment for its own service only
through Google Play's billing; in India it may offer its own (Razorpay) next to it, on Google's own choice screen, and
report each such payment to Google (which charges a reduced fee on it). So in the app, Pay calls `chooseInApp`
(`src/lib/playBilling.ts` → `PlayBillingPlugin.java`, Google's Play Billing Library 8 with `enableUserChoiceBilling`):
- **When:** only once the salon's free or paid time is over (the backend's `inAppPayFrom`, 15 minutes before it).
  Google Play has no free trial (a trial at Google would repeat the salon's own, once per Google account) and charges
  at once, so Razorpay from the app does too: the same first payment whichever the owner picks. Before then the page
  says from which day; Today's last-week banner says so too. On the website an owner can still set up AutoPay early.
- **Before the button:** "Google asks how you want to pay: Razorpay (UPI AutoPay) or Google Play. Both are ₹500 a
  month."
- **Razorpay picked:** the plugin returns Google's `externalTransactionToken`; the app opens the checkout with it
  (`POST /shops/me/subscription/checkout {externalTransactionToken}`), then Razorpay's checkout and its confirm exactly
  as on the website (with `webview_intent: true`, and `UpiIntentsPlugin.java` starting the UPI app from Razorpay's
  `intent://` link: only a `upi:` payment, never with access to the app's files; without that UPI app, its https
  fallback opens in the browser). The backend reports each charge to Google.
- **Google Play picked:** Google charges the base plan (never an offer with a free phase); the app sends the purchase
  (`POST /shops/me/subscription/google-play`), the backend checks it with Google, marks the salon paid until its end and
  acknowledges it. "Done" shows only once the backend says AutoPay is on; a slow (pending) payment says Google Play is
  still confirming it; a confirm that fails (network) says Google Play has the payment, with Check again (never "pay
  again"). A purchase the backend never got (the app closed, offline) is sent again when the subscription page opens
  (`PlayBilling.purchases`: the phone's purchases not yet acknowledged), and Google's "already owned" on Pay finds and
  sends it the same way. AutoPay then shows as "through Google Play" with **Manage in Play Store**; a failed renewal
  says to fix the payment method there.
- **Closed:** nothing happens. **Google Play billing missing on the phone:** "Paying through Google Play isn't
  available on this phone. Update the Play Store app…". **Google Play's payment failed:** "…didn't go through, so
  nothing was taken. Try again, or pick Razorpay."

The website never shows Google's choice screen: `isApp()` is false there and the Pay button opens Razorpay at once.
The choice screen only appears in a build installed from Play Console (internal testing is enough), never in a
debug APK.

**What was changed in `android/`** after `cap add`: the app id `com.clozest.partner` and name "Clozest Partner";
`allowBackup="false"` (the session's tokens never go into a phone backup); the permissions, each asked when first
needed: location (the salon's pin), camera (Take photo, Record), notifications; `VIBRATE`, which Android gives at install without asking (the buzz when a customer can't find the salon); the link filter above; the
notification icon (`res/drawable/ic_stat_clozest.xml`, the logo's "C" and globe mark in one colour), colour and channel
(`clozest`, "Clozest"); the dark theme and start screen (`res/values/`); the version and the upload key in
`app/build.gradle`. The launcher icons and start screens come from `public/icon.svg` and `scripts/brand/` with `npm run android-icons`.

**Before the first upload to the Play Store:** a Play Console account, the app `com.clozest.partner`, its store
listing, the privacy policy address (`https://partner.clozest.in/privacy`), the data safety form (personal info: name, email address, phone number, and the walk-in customers' names and numbers that salon staff type in, which we declare as the safer reading; location: precise, the salon's pin; photos and videos: the owner's photo, the salon's photos and video, barbers' photos, and what is sent in the support chat; audio: voice messages to support; files and docs and messages: the support chat; financial info: purchase history, the subscription's payments and status, no card or bank details; app activity: other user-generated content, offers and the salon's own message line; device IDs: the notification token; nothing sold or shared for ads; encrypted in transit), account
deletion (in the app: More › Delete account; on the web: the same page), content rating and target audience (adults).
With a personal developer account Google first wants a closed test with 12 testers for 14 days.

### Filling the SMS code (Android)

In the Play Store app the SMS code goes into the box by itself (`src/lib/smsCode.ts`,
`android/.../SmsCodePlugin.java`). The app asks for **no SMS permission** and never sees any other message; CI's
`android` job fails if the merged manifest (the app with every library) ever asks for READ_SMS, RECEIVE_SMS,
SEND_SMS, RECEIVE_MMS or RECEIVE_WAP_PUSH, and prints the permissions it has. The website and iPhones are unchanged
(the box keeps `autocomplete="one-time-code"`, so iPhones and browsers can still suggest the code themselves).

- **When:** each screen starts listening just before it asks the backend for the code (an SMS that came before
  listening started is never offered), and stops when the code screen closes, so Google's prompt never appears on
  another screen. Waiting for listening to start never holds up sending for more than 1 s. Screens: sign-in (and
  "Send a new code"), recovery (the new number's code), changing the number (the new number's code, only when the
  second code goes to the verified email: with two SMS the one offered could be either), changing a verified email
  (the SMS code), deleting the account (the code fills the box; deleting still needs the tap) and turning on editing
  of a verified salon (the code fills the sheet's box; Start editing still needs the tap).
- **Two Google APIs, started together, one message per start:**
  - **SMS User Consent** (works today, with the approved template `clozest_signin_code`, "123456 is your Clozest
    code. … - Clozest Network"): Google shows its own prompt with the SMS; the person taps **Allow** once and the
    code fills. Deny, or 5 minutes without an SMS: nothing happens, typing works as always.
  - **SMS Retriever** (no prompt), once the SMS carries this app's 11-character hash (a DLT template with the hash,
    waiting for Jio's approval, and the backend change below). Google hands that SMS over without asking.
  - An SMS with the hash reaches both, so Google's prompt first waits 2 s: if the Retriever delivers the same SMS in
    that time the prompt is dropped, and after one message nothing more is shown until the next start. So the same
    SMS never brings a prompt and an autofill, nor two prompts.
- **Only our own SMS:** the Android side (`SmsCodeText.java`) accepts a message only in our templates' wording
  ("123456 is your Clozest code. … - Clozest Network", with or without "App code …") and sends the page **only the
  digits**, never the message. Any other message (a bank's code, a fake SMS, even one the person allowed) is dropped
  and listening starts again, so our SMS still comes through. The code is filled only if it has the box's length (6). A code being checked or typed in full stays; a part typed is replaced. Sign-in checks it at
  once, exactly as when the last digit is typed; the other screens wait for their button, as before.
- **In the background** (the person went to read the SMS): Google's prompt is shown when they come back to the app,
  never over another app. A code that came while the code screen was still opening is given to it once, if it is
  less than 5 minutes old.
- **Older apps:** this is a native change (`android/native-level` 4). Screens that use it reach only apps with the
  plugin; and even so they check `Capacitor.isPluginAvailable('SmsCode')` first (test APKs always get the newest
  screens). No Google Play services (some phones without Google): typing, as always.

**The app hash, per signing key** (`node scripts/sms-app-hash.mjs <certificate> [app id]`, Google's computation;
works in Windows cmd). Each key that signs the app has its own hash:
- **From the Play Store:** Play Console › the app › Test and release › App integrity › App signing › "App signing
  key certificate" › Download certificate (`deployment_cert.der`), then `node scripts/sms-app-hash.mjs
  deployment_cert.der`. (Not the upload key's: Google re-signs the app with the App signing key.)
- **Test APKs:** CI prints it in the `android` job ("The test APK's SMS app hash").

**What the backend must change for the Retriever (not done yet; only after Jio approves the template):**
- A new MSG91 template for the approved DLT text "{#number#} is your Clozest code. It works for a few minutes only.
  Do not share it with anyone. App code {#alphanumeric#} - Clozest Network", with two variables (e.g. `##OTP##` and
  `##HASH##`), and its template ID in a new variable (e.g. `MSG91_OTP_HASH_TEMPLATE_ID`).
- Two hashes as variables, one per app: `SMS_APP_HASH_CUSTOMER` (com.clozest.customer) and `SMS_APP_HASH_PARTNER`
  (com.clozest.partner), each the Play App Signing key's hash.
- In `Msg91SmsSender.sendOtp` (every code: sign-in, recovery, phone change, email change, delete, editing), pick the
  app from the request's `X-Clozest-Client` header (`customer-app` / `partner-app`, already sent by both apps on every
  call): that app's hash with the new template; anything else (the website, no hash set) the current template. No
  change in the apps' requests. A code sent to another phone (the new number in a phone change) still carries the
  requesting app's hash, which is right: it is the app on that phone that listens, if any.
- The second code of a phone change (to the number the account has now) and the recovery code go to the same app.

### App updates (screen updates and the update prompt)

The app's screens are the website built for the app, packed inside it, so normally a fix would need a new Play Store
release and Google's review. Instead the app updates its own screens, and asks for a Play Store update only when one
is really needed (`src/lib/appUpdates.ts`, `src/app/AppUpdate.tsx`; the backend side is "App updates" in its README;
nothing of this runs on the website).
- **Screen updates (live updates):** after every merge to `main`, CI's `send-screens` job signs the screens the `android` job
  built and sends them to the backend (`scripts/release-screens.mjs`), only once every other job of that run has passed:
  one that failed, was cancelled or was skipped stops it, and nothing reaches phones. A pull request runs the same job
  without the sending step. A new CI job must be added to what it waits for (`src/lib/releaseGate.test.ts`). The app asks the backend on every start (and when it comes
  back after half an hour): `GET /api/v1/app-updates/partner?nativeLevel=&versionCode=&debug=`. A newer bundle is
  downloaded quietly by [Capgo's updater](https://github.com/Cap-go/capacitor-updater) (self-hosted: it talks only to
  our backend and storage, sends no statistics) and used **from the next time the app is opened** (`switchScreensAtStart`
  in `main.tsx`, before anything shows, after a quick look of at most 2 s that the backend still offers it; offline, it
  is used), never in the middle of a booking or a payment. Nothing on screen mentions it. A bundle is installed only if
  it was signed with our private key. New screens are marked as working only once the app's first screen has been
  drawn (`markScreensWorking`, `AppUpdate.tsx`); screens that don't get that far within 10 s go back to the previous
  ones by themselves, and that bundle is never downloaded again on that phone (nor one that failed to download three
  times). When the super admin pulls a release back, phones move back to the one before over their next two openings
  (the first fetches it, the next uses it).
- **Faster than the next start:** the app also asks every 10 minutes while it is on screen (never in the background),
  and when it comes back after being left for 5 minutes or more (Home, another app, the screen off) with new screens
  ready, it switches to them on the same screen, under a short "Updating the app…" cover. Never while something is
  open there: a sheet, text typed in a field, or the Subscription screen (a payment's answer would be lost); those wait
  for the next start. A quick WhatsApp reply (under 5 minutes) changes nothing. When the backend is down, open apps
  still ask only every 10 minutes; the quick look before switching (2 s at most) is never counted in App versions, and
  going back to the app's own screens needs the backend to say so at that moment.
- **Urgent fixes:** a release marked urgent (the super admin's **Mark urgent** on App releases, or a PR titled
  `[urgent] …`: CI sends the rest of the title as the note, `scripts/urgent-note.mjs`) shows a banner once it is
  downloaded, above the screen (never over it): "A fix for the app is ready. Save anything you're typing, then tap
  Restart", **Later** (hides that fix; a newer urgent one shows again) or **Restart** (switches at once, same screen).
  One banner at a time: Google Play's "new version" waits while it shows. Only on phones whose screens don't have that fix yet. Every other release stays silent. Use it for money,
  bookings, crashes, privacy or wrong information people act on.
- **Counted for the admin:** the first check of the day (the phone's date) adds `&first=true`, so the admin website's
  Analytics shows how many phones run each version (only the number: nothing about the phone or the person). The day
  is saved only once the backend answered, so a check that failed offline still counts the next time.
- **The native level** (`android/native-level`): screens are offered only to apps whose native part can run them. Raise
  it by 1 in any change to the app's native files (`android/app/src/main/**`, the Gradle files, `capacitor.config.ts`)
  or when a native plugin (any package with Android code) is added, removed or moves to another major or minor
  version; CI's `scripts/check-native-level.mjs` fails the PR otherwise, naming what changed. Phones with an older app
  then keep their screens until they get the new app from the Play Store. Plugin patch updates (Dependabot) need no
  raise.
- **Must update:** when the super admin sets an "oldest allowed version" above this app's, the app shows only "Please
  update the app to continue" from the next time it is opened (never over a screen someone is using). Update now opens
  Google Play's full-screen update, or the Play Store page when Google can't; when the Play Store has no update for
  this phone yet, the screen says to try again in a few hours, and Check again asks at once.
- **A newer version on Google Play:** a banner above the screen (in the page, never over a title or Back), "A new
  version of the app is available. [Later] [Update]": it downloads while the app is used, then "Restart" installs it;
  Later puts it off until the next start. Only in a Play Store install (Google's in-app updates); never in a test APK.
- **Google's review:** a version Google is still reviewing (newer than the "version on the Play Store" the super admin
  set on the admin website) keeps the screens it was submitted with. After Google approves a release, set that number
  on the admin website (App releases) so its phones get screen updates.
- **Setting it up (once):** on a laptop, in this repo, `npx capgo key create` makes `.capgo_key_v2` (private) and
  `.capgo_key_v2.pub` (public); it also writes the public key into `capacitor.config.ts`: undo that change
  (`git checkout capacitor.config.ts`), the key comes from CI. Put the public key's text in the GitHub variable
  `CAPGO_PUBLIC_KEY` and the private key's text in the secret `CAPGO_PRIVATE_KEY`, then delete both files from the
  laptop (keep a safe copy of the private one: losing it means a new Play Store release before screen updates work
  again). Make a long random token (`openssl rand -hex 32`) and put it in the GitHub secret `APP_RELEASE_TOKEN` and in
  the backend's Railway variable `APP_RELEASE_TOKEN_PARTNER`. Without these the app downloads no screen updates and CI
  sends none; everything else works.
- **Test APKs** (`debug`) always get the newest screen update, before the app is on the Play Store, so a release can be
  tried on a phone straight away.

## Languages

The app is in English, Hindi, Telugu, Marathi, Tamil and Kannada. The language is chosen on the sign-in screen (each
shown in its own script), offered once to everyone already signed in (a box at the top of every tab), and changed
any time under More → Language (also from the "Language: <name>" button with a globe at the top of More); it applies at once
and keeps whatever was typed.

- **Per account, saved on the account.** Signed in, the choice is the account's: kept on the phone as
  `language:<userId>` (an owner and a helper sharing a phone each get theirs back when they sign in) and saved on the
  account with `PATCH /api/v1/auth/me {"language": "hi"}` (backend V83), so its push and inbox messages are written in
  it. Signed out, the sign-in screen shows the phone's last choice (`localStorage.language`). Which language an account
  gets at sign-in, first that applies (`setAccount` in `src/i18n/index.ts`): one tapped on the sign-in screen just
  now; one chosen on this phone and not yet saved on the account; the account's own (`language` from `/me`, also over
  this phone's older one); else the phone's, saved on the account once.
- **Sending it** (`src/i18n/sync.ts`, `src/lib/accountLanguage.ts`): fire and forget, one call at a time per account
  (tapping through the languages sends the first and then only the newest). A failed call waits on the phone
  (`language.unsynced:<userId>`) and goes again at the next start; a 400 (an older backend) is dropped. Never sent for
  an account that signed out meanwhile. Two phones with different languages never send theirs back and forth: only a
  real choice, or an account that has none yet, is sent.
- **The phone's own language** (`navigator.languages`) is shown on the very first open when the app has it ("hi-IN" →
  Hindi); the sign-in screen still offers the others. Signing in (or recovering the account) with it on screen counts
  as choosing it (`keepShownLanguage`): kept on the phone and saved on the account unless the account has its own.
  The once-only box for people signed in before says "Keep <name>" for the language showing.
- **Kept texts, no English flash.** The chosen language's downloaded texts are kept on the phone
  (`localStorage["language.texts"]`, not for English): a cold start shows them at once, and the download refreshes
  them (screens are drawn again). Offline at start-up with kept texts, the app is in the language at once.
- **Confirmation** (`LanguageToast`): after choosing, a line at the bottom for 5 seconds, in the new language, says it
  changed and where to change it again (More → Language, in that language's words), for someone who tapped a script
  by mistake.

- **Where the words are.** `src/i18n/<language>/<area>.json`, the same keys in every language. English is in the main
  download; each other language is one download of its own (about 43 KB gzipped), fetched when chosen. The kirana
  files (`kirana*.json`) are only in a build with the [kirana switch](#kirana-switch) on, as downloads of their own. A text a
  language lacks shows in English. Blanks are `{name}`; counts use `{ "one": …, "other": … }`.
- **In code.** In a component `const t = useT()` then `t('shop.homeTitle')`; outside React `t()` from `src/i18n`,
  called when the text is needed (never kept in a module-level constant, which would not follow the language).
- **The backend's messages.** `messageOf(e)` shows the app's words for the backend's message (the order is below,
  under "Which words win"). Messages the backend builds with names, numbers or lists in them that its details don't
  carry (a barber busy until a time, which product of a bill is in the list already, hours outside the salon's) are
  still in English: they need the backend to send the values separately.
- **Which words win for an error** (`messageOf`, `src/api/errors.ts`; one code can have several messages), in
  order: (1) `server.json` for the backend's exact English message (and `kiranaServer.json`, added to it with the
  switch on: about 185 kirana messages, the counter, bills, products and stock, khata, scans and bills from
  distributors, recounts, registration, FSSAI); (2) only in a language other than English, `error.json` for the code
  (and `kiranaErrors.json`, added to it with the switch on: about 60 kirana codes, `BILL_CHANGED`, `KHATA_LIMIT`,
  `PRODUCT_GONE`, `TOO_MANY_PAGES`…), its `{blanks}` filled from the error's `details` (`{max}`, `{pages}`, `{name}`; `availablePaise` 25050 also gives
  `{available}` "₹250.50"); (3) the backend's English as sent. So English always shows the backend's own sentence
  (it may name a customer or a product), and another language shows the code's words when the exact sentence isn't
  in `server.json` because it was built with names or amounts. A code goes in `error.json` (`kiranaErrors.json` for a kirana one)
  only when its details carry everything its message says; `src/api/kiranaErrors.test.ts` checks each language has every such code, with
  the same blanks, and that each code's blanks are filled by what its errors carry.
- **Push and the inbox** come in the account's saved language (the backend writes them when they are queued). A message
  written before that, in English only, shows the title its type has here (`notifications.type<TYPE>`, Inbox
  `titleOf`) when the app is in another language; its body stays as sent (names, times).
- **Service names.** A name from the service list is spelt in the reader's script (`serviceName()`,
  `src/lib/serviceName.ts`, keys in `service.json`: "Haircut" → "हेयरकट"); a name the salon typed is shown as typed;
  saved as given, so each person reads it in their own language. Every booking card (Today and Bookings) also shows
  its services' pictures (at most 3, the salon's own choice first), for someone who can't read the names.
- **The field team's reasons.** A send back, a fix asked on a live salon's re-check, and a declined address change
  carry `statusReasonCodes` (fixed reasons) beside `statusReason` (now the team's optional note). `TeamReasons` shows
  each code in the reader's language (`review.reason<CODE>`) as a list under "What to fix:", then their words under
  "Note from the team" (never translated). Each reason has a **Fix ›** link to where it is fixed (`fixPath`): in a
  sent-back draft the registration step (details and address, photos/video/licence, services, hours), after
  registration the Salon tab's page, a verified address the request page; on a step, its own reasons come first,
  without a link. A code the app doesn't know reads "Something else". Without codes (an older backend, or old
  rows) the team's words show in the sentence as before. After a declined address request the form starts from that
  request, to fix rather than type it all again.
- **Outside the app's words.** The robot check (Turnstile) is drawn in Hindi for Hindi and in English otherwise
  (Cloudflare has no Telugu, Marathi, Tamil or Kannada), with a line in the language saying so. Razorpay's checkout is
  English only: before Pay, a line says the next screen is in English (choose UPI, approve with your UPI PIN), and a
  failed payment shows our words, not Razorpay's English reason. The phone's own menus in the location help are
  named in English with the local word in brackets.
- **Tapped reasons.** A quick reason chip (cancelling a bill, items brought back) is saved in English (`inEnglish`)
  and shown in each person's language (`shownAs`, matched against the chips' English); typed words are saved and
  shown as typed. So a bill cancelled "Billed twice" by a helper in Telugu reads "Billed twice" in the owner's Hindi
  app, and the backend and reports keep one English word for it.
- **Kirana screens.** The counter, bills and the day, products and stock, the khata, the scanner, kirana
  registration, Licences and the UPI ID are in all six languages (`kiranaCounter`, `kiranaBills`, `kiranaProducts`,
  `kiranaRegister`: about 600 texts in all), downloaded only with the switch on. Pieces are counted the language's way (`qtyWithUnit`: "3 పీస్‌లు"); kg, ₹
  and digits stay as on packs. The FSSAI check's reasons, including the ones with a date or a number, are shown in the
  person's language (`fssaiReasonText`). The khata's WhatsApp reminder is written in the app's language (the owner's
  choice, sent from his phone). A scanner whose barcode reader couldn't download says so, instead of "no camera".
- **A new version while the app is open.** Choosing a language whose file is gone (renamed by a new deploy) reloads
  the app once into the new version. Offline at start-up with nothing kept, the app shows English until it is back
  online.
- **Dates and numbers.** Day and month names follow the language (`Intl.DateTimeFormat`); digits stay 0-9 in every
  language, so prices, counts and phone numbers read as on bills and packs.
- **Not translated.** The legal pages (About, Terms, Privacy, Refunds, Delivery, Contact) stay in English, the
  language they are binding in. Names people type, and everything saved, stay as entered. The offline page shows its
  lines in the saved language (`public/offline.js`, cached with it by `sw.js`, `offline-v5`).
- **Short words in tight places.** A booking card's status pill uses short words (`day.pill*`) and never wraps or
  shrinks; the name beside it wraps instead. Minutes use each language's own short form (hi/mr "मि.", te "నిమి.", ta
  "நிமி.", kn "ನಿಮಿ."); the registration step labels fit a 360px phone in every language.
- **CI check.** `src/i18n/i18n.test.ts` fails when a language lacks a text English has, has one English doesn't, an
  empty one, or different blanks.
- **Fixing a word.** Change it in that language's JSON file and open a PR; nothing else needs touching. The first
  translations were written by AI and should be read once by a native speaker of each language
  (`docs/translation-review.md` lists what to look at first).

## Changelog

### 0.30.1 — the way back from 0.30.0: screens only (not released; used only if Premanshu says "pull it back")

- **Screens:** `src/`, `e2e/` and `docs/` are exactly as they were before 0.30.0 (main at `38dbd67`, version 0.29.0). The movements, their
  words, tests and scenarios (PM10 to PM72) are in git history at 0.30.0.
- **Kept on purpose:** `android/` with native level 7, `TickPlugin`, `RingPlugin` and the `VIBRATE` permission. The level may only go up
  (`scripts/check-native-level.mjs`), and CI sends nothing when it goes down. No screen calls the two plugins any more.
- **The ring may now buzz:** these screens ask for it with `navigator.vibrate` (`lib/ring.ts`), which did nothing in an app without
  `VIBRATE`. In a level 7 app it may really buzz, but perhaps not before somebody has touched the screen. Not tried on a phone.
- **Also kept:** `tar` 8.2.3 and `ws` 8.23.4 (without them the audit stops CI).
- It reaches apps with native level 7 as a normal screen update. Apps with level 6 still have the old screens.

### 0.30.0 — premium movements (not released yet, January 2027; needs a new app build)

- **Native change:** `android/native-level` 6 → 7, once for the round. `TickPlugin`: one light tick by Android's own touch feedback
  (`performHapticFeedback`, `CONTEXT_CLICK`); the phone's touch vibration setting decides. And the `VIBRATE` permission, given at install
  without a question: without it the web view ignored `navigator.vibrate`, so "can't find your salon" had tones but no buzz in the app.
  `RingPlugin`: that buzz by Android itself (`lib/ring.ts`), as a web page's own may be ignored until somebody has touched the screen; without
  the plugin, or when Android refuses, the web page's way as before.
  An older app keeps its screens until it gets the new app.
- **`tick()`** (`src/lib/tick.ts`): the one way for a screen to ask for it. Nothing on the website, in an app without the plugin, with
  "Remove animations" on (read at every tick), or while the app rings for a lost customer (`ringSounds()` in `lib/ring.ts`); it never
  fails and is never waited for. It is asked for when a walk-in gets another barber, a phone booking its time, and when a hold is complete.
- **Eight movements, calmer than the customer app's** (`docs/scenarios.md`, PM10 to PM72). The shared parts are in `src/components/motion/`, the
  same files for both apps: every number comes in from outside (`src/components/movements.ts` has this app's), and a Sheet or Button without
  them is as it was. **No kirana screen has any**: salon screens ask for them by name, screens that both see ask `useStepBack()`, and the
  bottom bar slides its line for a salon only. All of it goes through `move()`: the final state first, then the movement over it; with "Remove
  animations" (read at each call) nothing moves. A refresh never plays one. No library was added. Not used here: the heart, the photo tilt.
  1. **Shapes** on the first read of Today (each day), Coming up, History and the Dashboard, which cross into the content in 200 ms; data within
     150 ms is simply there. An error comes at once. On Today nothing stands above them that wasn't there from the start: tips, the alerts line
     and news come with the bookings. `day/lastDay.ts` keeps on the phone whether this person's day has + Walk-in and more than one barber, and how
     tall what stood above it was, until they sign out: from the second first read on, grey keeps that room and the bookings stay in place.
  2. **One line** (28 px) slides along the salon's bottom bar. Another tab opens at its top (its shapes are as tall as the screen before, so the
     old scroll place would be kept); the phone's Back keeps its place, and a kirana's tabs are as they were. Back to
     Today finds the same booking in the same place: `day/cardHeights.ts` keeps how tall the cards stood, and whether alerts are on is known at once.
  4. **"Our work"** (`page/growing.ts`): the tile grows into its large photo, and back into its tile. While it grows no tap counts on "Remove".
     The copy goes at once when the privacy policy is asked.
  6. **The light tick**, above.
  7. **The income headline and "New on Clozest"**: only changed digits roll, when the same month's (or year's) number is read again. The sentence
     is one real text, split at `{amount}` in each language's own order.
  8. **The screen steps back** (0.96) behind every salon sheet; over a large photo it only gets dark. A sheet with it is drawn outside the
     page. Closed, it is gone at once (for Android's Back, taps and screen readers) and only a drawing of it leaves. While the privacy policy is
     asked, `OutOfSight` puts it out of sight and `inert` with its screen.
  9. **Cancelling an online booking** (`day/AppointmentSheet.tsx`): hold the red button for a second, or tap it, and the question names the customer and the
     time. The keyboard, a screen reader and "Remove animations" always get the question. "Back" is off while it is being sent. The reason's rules, a
     walk-in, "Take it off", No-show and Start are unchanged. Where large text would cut the button or its line off, it only ever asks.
     `day/cancels.ts`: a cancel on its way outlives its sheet, so a second one never goes out; one that fails with the sheet closed is said
     above the tabs (`day/CancelFailed.tsx`), with its reason kept; a failed pause the same way. When no answer came the day is read first: what it
     says is cancelled didn't fail. All of it is its sender's alone and goes at sign-out. The message waits while Today has a customer who can't
     find the salon.
  10. **"Saved." on the button** (`components/useSavedTick.ts`) for saves that stay on their screen: opening hours, booking rules, a barber's name,
     services and hours, loyalty, the own message line. A button that is only there for a change goes 1.5 s later than before, with its tick. One save at a time, from
     the tap itself. Never on a cancel, a payment or a plan. `SavedLine`: the green line takes the button's place, seen once and said once. A
     barber's page sends its changes one after the other (`setup/inTurn.ts`), each with the version he saw when he tapped, moved on only by his own
     change before it: somebody else's change is never overwritten.
- **"Can't find you" over an open sheet:** tapped, the sheet closes and that customer's card is in front with the focus. Words typed in the
  sheet are asked about first (`useLeaveGuard`).
- **Help:** "Why does my phone buzz?", and how the red button is held or tapped, in six languages.
- **Build tools:** `tar` 8.2.3 and `ws` 8.23.4, for new high warnings (neither is in the app).

### Unreleased — the loyalty switch and "Booked by phone" (27 December 2026; the backend goes live first, `feat/loyalty-switch-2026-12`)

- **Loyalty can be switched off, and on again**, by the owner, right under the two numbers (`loyalty/Loyalty.tsx`; `PUT /salon/loyalty/switch`). The question says what stops, what he still
  owes and until which day (the server's `lastDayIfOff`, never worked out here). Off, the screen says until when earned rewards are good, or that ended ones don't come back; on
  again saves the two numbers with it when he changed them. Untouched, they aren't sent (`{"on": true}`): the server keeps its rule, so this phone never puts back older numbers than his other phone saved. The Salon tab says "Off"; Today and the approval card then say nothing. Switched off on another phone: 409 `LOYALTY_OFF`, the screen is read
  again and what he typed stays.
- **At the counter** "With their number, this visit counts for loyalty" only when the server says so (`loyaltyCounts`). `POST /salon/walk-ins/prices` is the one call for prices, with
  and without a number. A customer's page shows a reward with its last day; for an app customer "if they book in the app by …", as the counter doesn't find it.
- **Words:** the rule for customers has the customer app's three sentences; Help and the plan list name the switch; the Terms say "or switches it off".
- **"Booked by phone"** in New walk-in: "At the door" or "On the phone". Taken at that very moment: said over the times as they are now, with who else is free; nothing typed is lost. "By phone" on the
  day and in the lists. "Take it off, free the time" is one tap.
- **"+ Phone booking" on every later day that can be booked** (Padma's look), beside "Add break", for whoever may add walk-ins: the same screen, "On the phone", that day chosen, titled "New phone
  booking" (`usePhoneBookable` in `day/phoneTimes.ts`; the days are the owner's setting, read once a later day is looked at). After a service is ticked "Choose day and time" brings "Which day?" up. What to
  say to the caller is in sight on the day it was kept, however long that day is.
- **Midnight, fifty people, thirty days:** the times are asked by their date, so "Today" is the new day a second after midnight; with more than six people their names are one line to push, and the chosen
  day is brought into sight.
- **A button whose words take two lines grows** (`components/ui.tsx`): 8 px free over and under them, everywhere.
- **An answer lost on the way** (Sneha's S1; `lib/useReadAgain.ts`, for the loyalty switch, its rule, and the pause). The change may have been done, so the truth is read again at once and every 5 seconds
  until it comes. Done after all: the question closes and the screen says so. Until it is known the screen says neither state, only that no answer came. That is kept outside the screen (in memory, until it is
  read, he signs out or the salon changes), so leaving doesn't bring the old state back; whoever else shows that state asks `useNotKnown`. Use it for every switch whose old state would mislead.
- **Switched off on another phone** with a number typed at the counter: "visit 4 of 6" goes with the next prices, within a minute (S2).
- **A caller who comes late:** "Add as walk-in" takes the number along with the name, for whoever may see it. Once the server has marked the booking missed (about a minute after the 10) it no longer gives
  the number out, and it has to be asked again.
- **Messages:** pictures for the types the server puts in the list since `e703b395` (AutoPay's first payment, a plan change to finish or dropped, the account moved, an email added). About money: a tap opens
  Subscription. A type this app doesn't know has the bell and its own words.
- **A chosen day that can't be booked any more** (the owner takes bookings for fewer days now) is said over the days, as Today takes its place (`day.phoneDayGone`).
- **An older server** (today's): no switch, no "On the phone"; the prices fall back to GET.

### Unreleased — the next round's points for owners (27 December 2026; only the app, no server change)

- **What is being typed outlives the agree question** (Sneha's F1; `store/heldScreen.ts`, `app/App.tsx`, `SignedIn` in `app/guards.tsx`). When the policy
  changes while somebody is on a screen, that screen stays drawn out of sight (`inert`, `display: none`) and the agree screen and the policy are drawn beside
  it. After the yes it is there as it was: every word, an open sheet, the place on the page. One place for every form, so no form keeps its words for this
  itself. "Not now", or another person, and it is gone. A reload in between loses it, as a reload always did. The tap that was refused isn't repeated by itself: "That didn't go
  through yet. Please tap once more."
- **Everything is read again after the yes** (F2; `readAgainAfterYes` in `auth/AgreeStep.tsx`); "Number to call" never shows what was so before it.
- **Subscription in the free trial** begins with "Free until {day}" and "Then from ₹{lowest} a month. You choose the plan." The price is the lowest of the
  server's `plans.prices`. With AutoPay set up: the plan chosen and its price. Trial over and nothing chosen: "From ₹{lowest} a month", not "Clozest Start"
  as if it had been chosen. A salon that pays, and one not approved yet: as before.
- **"Prices are the full amount: no GST is added"** (Neha) stands beside the first price too: on the card in the trial and before approval, and under the plans that can only be read. In the Play Store app,
  in the trial without AutoPay: that it is off, that nothing is due, and that we remind him a week before (not in the last week, when that reminder has gone).
- **"Pause bookings" beside "Add break"** on Today (`day/Pause.tsx`), in place of the link under the whole list. The sheet says until when before it is
  confirmed ("until Wed 23 Dec, 11:59 PM", never "12:00 AM" of the next day); a pause that is on is said above with "Resume", as before.
- **"Send my link"** instead of "Take me there" under "No bookings yet" (`go` in `help/howto.ts`).
- **"See {name}'s bookings"** where "Remove" or "Working here" is refused because of bookings (409 STAFF_HAS_BOOKINGS): `/salon/bookings?staff=<id>`, theirs only
  (every page is read for it), and the way back to the person.
- **While our customers' app isn't on Google Play** Subscription and Change plan say that nobody can book yet (`plans.notYetApp`), and the last week's reminder on Today
  no longer says "so customers can keep booking you".

### Unreleased — the next round's policy line (27 December 2026; **a draft, not without Premanshu's yes**)

- **Privacy, "See and correct your details"** (P39, six languages): a pause in somebody's own online booking no longer keeps them from deleting the account. Only with the server that allows it. The policy
  date isn't changed yet: "The policy date" has the one command for the release day. The day inside the Terms has a value of its own (`numberRuleSince`).
- **Delete account says that such a pause stays on the number** (`profile.deletePauseStays`, six languages; `profile/DeleteAccount.tsx`). Shown when `GET /auth/me/delete` gives a day, and when no answer
  comes (the line says "if"); not for somebody who isn't paused, nor with a server that has no such answer. It stops nobody from deleting. A commit of its own.

### Unreleased — the policy words (27 December 2026; **not without Premanshu's yes**)

- **The privacy policy, the agree screen and Terms say what the app does now** (44 entries, P1 to P43 and T10; six languages, Terms in English): the number everyone can see, the salon's page, work photos and how long they stay, "Woman", days of use, Google Maps, the price group, "can't find the salon", loyalty, and when deleting an account has to wait. The ad and OpenStreetMap are out. `scripts/policy/final_words.py` puts them in and proves them.
- **The agree screen says that the Terms changed too**, and has five points, first the number to call; new for everyone who serves customers: "Woman" only with her yes.
- **The date is 28 December 2026**, so everyone agrees again once. See "The policy date".

### Unreleased — small fixes with it (27 December 2026)

- **The unread sheet "Customers see your new number"** asks `GET /auth/me` when it is shown again, and goes for good when customers no longer see that number; can't be read: it stays (`useStillSeen` in `lib/numberSeen.ts`).
- **The setup list of a live salon** says "Booking opens with our Android app." instead of "Customers can book once the needed steps are done", until our customers' app is on Google Play (`day.setupIntroSoon`, the second sentence of `share.soon`).
- Tamil and Kannada of the new number as Lakshmi read them.

### Unreleased — the last small round before everything is joined (27 December 2026)

- **Customers see his new number: never found out by accident** (`lib/numberSeen.ts`, `features/profile/NumberSeen.tsx`; needs `customersSeePhone`, backend `6f2e24eb`, first). "Change number" asks `GET /auth/me` in place of `GET /salon/public-number`, so it is also said for "Show my number" of an earlier card and when the number itself can't be read, with the way to choose another. No code goes out before the answer, for at most 4 seconds; not read, a salon's owner is told what is so for sure, and right after the change the rest. After "lost phone" a sheet says it, from that answer itself, and stays, also when the app is closed, until he taps one of its two buttons: every push to him goes nowhere at that moment.
- **The message `SALON_NUMBER_CHANGED`** has its title in six languages, the phone, and opens "Number to call", read again (`MESSAGE_NEWS`).
- **The day of the approval, a step left:** "One step left.", without customers booking while our customers' app isn't on Google Play.
- **A sheet takes no tap in its first half second** (`Scrim` in `components/ui.tsx`, so every sheet). It opens under the finger, and the second half of a double tap on "Save name" answered "Is this still the same person?" by itself. A tap that comes too soon lights up the sheet's edge. The keyboard and screen readers count at once. The same for five steps inside an open sheet that can't be taken back or tell the customer, where the second tap sent them (`step` of `Sheet`): a missed visit, "Done early", a break or leave taken away, a booking given to another woman, half the price. In the browser tests the hand waits for it (`page` in `e2e/helpers.ts`).
- **"This can't be undone"** stands right over "Somebody else", so whoever can tap it has read it.
- **A save without internet** on a person's page: the name stays, with "Try again"; a list that can't be read again no longer takes the page away.
- **Help answers for the salon that asks** (`forThisSalon` in `help/howto.ts`): waiting again after a suspension: no free days; without Pro: no Loyalty that isn't there; in the three days to pay or hidden: Subscription's own sentence. Help reads the subscription for this.
- **Until our customers' app is on Google Play** (`VITE_CUSTOMER_APP_ON_PLAY`) nothing says that customers can book now or right after the approval: the first tip, "Your salon is ready", a published offer, sign-up, the third step while waiting, two answers.
- **Titles in the top bar are whole** in Telugu, Kannada, Tamil, Hindi and Marathi (`.page-title` in `index.css`), and so is the folded tip. The bar is as high as before.

### Unreleased — Padma's last walk (27 December 2026; the backend goes live first, `9f7b3183` or later)

- **The day of approval says what loyalty gives** (`share/ApprovedCard.tsx`): the server's rule in one line, with "Change". The rule itself is as it was.
- **"Somebody else"** (`setup/StaffDetail.tsx`) says all that then happens, for a man and for a woman: who is told, the photo and "Best at", the sign-in or the waiting invitation, and that it can't be undone. Then "Invite {name}". Only spaces or capitals changed: not asked. 409 `SHOP_OWNER`: nothing was saved. When to ask is the server's (`askSamePerson`, now also for a profile with a sign-in or an invitation); 409 `SAME_PERSON_NEEDED` turns the save into the question, with the profile read again and what he typed kept.
- **Seven questions of the first week** in "How do I…?" and right where they come up (`AskedHere` in `help/HowTo.tsx`). Amounts and days come from `lib/business.ts` (`numbers` in `help/howto.ts`).
- `scripts/policy/copy_policy.py` knows About's two price texts (`priceFree`, `priceThen`) instead of `priceLine`; the drafts it reads need rows with these names.

### Unreleased — the brand reviewer's last look (27 December 2026; only the app, no server change)

- A time is one word to the line: a no-break space before AM and PM in every text (`keepTimes` in `src/i18n/index.ts`, used by `t`, the
  times of `lib/ist.ts`, messages and the server's own sentences), and a booking card's time column grows with its times.
- Today: "+ Walk-in" and "Add break" are 56 px with their words in the middle; our calendar when nothing is booked; Today and Dashboard have their headings in Poppins.
- The kind of salon: the tick stands in the picture, not on the word. Check and send ends with two links and one line.
- You: the salon's card and "Need help?" are rows with a line icon and an arrow (`CardRow` in `components/ui.tsx`).
- Plans before one is chosen have the chosen card's letters and green ticks; none is picked, prices and features are as before.
- The Salon tab: four headings, and a picture on every row. About: the prices as three rows of one card.
- Back tapped the moment a message or link opens a screen no longer leaves that screen written over the one before (`leftAlready` in
  `lib/nav.ts`, now also right on the first screen of a visit): `lost`, `news`, `tips`, `edit` and the chat's first words.
- Two tabs send a waiting sign-up photo once, as they do a work photo.

### Unreleased — the last fixes before everything is joined (26 December 2026; the backend goes live first)

- A customer who can't find the salon is said on every screen and day where the card isn't in sight, not only off Today.
- "Is this still the same person?" before another name is saved for somebody shown as "Woman" (`askSamePerson`, `samePerson`), and
  what left the salon's page with a save is said: "Woman" (`womanTickEnded`), work photos of a service now for children (`photosTakenOff`).
- Two dates of History changed quickly both count; Back the moment a booking opens doesn't lose the list.
- Two tabs of the website send a waiting work photo once (one lock a photo, and the phone's storage is asked first).
- The salon's page is asked for every 15 seconds only on its own screens, never by Today.
- The fourth landline of a day in our own words; a calm sentence when a price our team asked about is put right.

### Unreleased — can't find your salon, Google's map, the next step only (the backend goes live first)

Needs the backend's `feat/city-and-profile-2026-12` (9d3b7792) live first; goes live with the two below. Against an older backend no card comes, and a booking is given away as before.

- **"Kiran can't find your salon"** on Today: "I'm coming out" or "I'll call Kiran" in one tap; somebody else first, no internet, a booking changed meanwhile, the time over, an old message.
- **Google's map** in place of OpenStreetMap (`VITE_GOOGLE_MAPS_KEY`; `VITE_MAP_TILES` is gone). "Is this your door?" after every placing. Works without a key.
- **Today** shows only the next setup step ("See all steps" for the rest), and + Walk-in before the day while a card stands above.
- **No number to call:** the whole cost is said (the list and online bookings), and how to have none.
- **See it as a customer** has the customer app's block of all photos. **Women staff:** when we look at a complaint, and to take her off if she changes her mind.
- **One switch** for our customers' app on Google Play.
- **A booking whose customer chose a woman, given to somebody else** (`day/GiveChosenWoman.tsx`, `day/giveAway.ts`): women who are free then first; anybody else only after calling the customer and ticking "I asked, and the answer was yes" (`customerSaidYes`). 409 `ASK_CUSTOMER_FIRST` opens that step. Only who is free on the board is offered. From the bookings in the way of a break, a leave or a closed day each one opens itself, and the way back keeps what was chosen.
- **Messages that explain themselves** (`MESSAGE_NEWS` in `lib/messageLinks.ts`, copied in `public/sw.js`; `lib/useMessageNews.ts`): price asked, price settled, group moved, number off, brand changed. The screen reads the server again and says what the message was about. `takenBack` on the number: not asked for again.
- **"From" prices don't count for the price group** (`fromPrices`, from the server): without a group, which service needs one fixed price and the way to it; with one, a sentence under "How?".
- **"Woman" under her name** (`/salon/shown-as-woman`, everybody who works in a salon): what customers see, and "Take it off".
- **"Kids haircut" can't be what a work photo is of:** not offered, with the reason (the server refuses it too).
- **Changing the sign-in number** says when customers see it (how: "Customers see his new number" above).
- **Nothing typed is lost** (`lib/drafts.ts`): prices in sign-up, the kind of salon, own words, a new service and replies stay on the phone, for that person and that salon, until they are sent or thrown away; all of it goes at sign-out. Work photos chosen but not sent are on the photo outbox's shelf, by its rules.
- **The arrow does what the phone's Back does** (`Page` in `components/ui.tsx`, `lib/nav.ts`): a `back` path is only where to go when no screen is behind. "Change" on Check and send leads back to it.
- **After a tap whose button goes away the focus goes on** (`lib/focus.ts`). Every button and link that stands alone is at least 48 px.
- **The number and the subscription** never hide each other on Today (`stopsBookings` in `day/news.ts`), and the plan's screens say before paying when nobody can book yet (`subscription/NotBookableYet.tsx`).
- **At sign-out** a ringing "can't find your salon" stops, and a photo on its way up doesn't go on under the next sign-in.
- **Help** answers what owners will ask: the number, the price group, a hidden photo, and a missed booking that isn't counted.
- **The internet back:** what is on the screen is read again at once, each thing once (`refetchOnReconnect` is set by hand: with `networkMode: 'always'` the library leaves it off).

### Unreleased — your salon's page, the number to call, women staff and work photos (the backend goes live first)

Needs the backend's `feat/city-and-profile-2026-12` (ab08df94) live first. Goes live together with the price groups below. Against an older backend the page and the number are simply not there.

- **Your salon's page** (`/setup/page`, first in the Salon tab, the owner): what we stand for (a ready line, or her own words, checked first), known for (up to three services), good to know, our work, how to find us, and "See it as a customer". All optional, changed any time, never a reminder: one step of the setup list on Today, and skipped once it stays away. Code: `src/features/page/`.
- **Women staff** is said only with a name under Staff and her yes. After a customer's complaint it is hidden at once; the owner sees what we were told, never by whom, and can answer once.
- **Our work:** up to 12 photos, each with its service, one tick for all. They wait on the phone without internet and go up by themselves (`workOutbox.ts`); signing out deletes them. Refused and hidden ones say why.
- **Number to call** (`/setup/number`, and in sign-up's first step): the sign-in number, another mobile with a code, or a landline that our team calls once. Without one, new online bookings stop: Today says from which day, then that they are off, with the fix one tap away. "Show my number" left on from an old card can be turned off there.
- **Inside photos:** 1 to 3. A salon with more keeps them all and can't add until it is below 3.
- **Today** has at most one piece of news and the booking alerts above the day.
- **Check and send** is called that everywhere; closed days are one row. The note about new service pictures is gone.
- **Customers' app not on Google Play yet:** the Share page says booking opens with it. Set `VITE_CUSTOMER_APP_ON_PLAY=true` the day it is there, and build again.

### Unreleased — price groups, "Show my QR" and the new look (the backend goes live first)

Needs the backend's `feat/city-and-profile-2026-12` live first: it knows the price group, a brand without a level, and the new service names. Against an older backend the group is simply not shown, but a brand can't be asked for.

- **Levels are gone.** Sign-up no longer asks for one. A salon's price group comes from its own prices: on Check and send, on Services and prices with "How?" and "Is this wrong? Tell us", with the date of a coming move, and once on Today for an owner who had picked a level. Our team's question about a price stands on Today and Services. Without a group the screen says exactly which services to add.
- **What kind of salon** is one page: kind, people, and "part of a brand?". Tapped too early, it marks the question still open. No button is grey for something missing any more: it can be tapped, marks the place and says "Do this first." (`missing` on `Button`).
- **Waiting and approved.** One blue card while our team checks the salon, the booking alerts right under it while they are off; the day it is approved, Today says so once, with "Show my QR".
- **Share your salon** starts with the QR code, as large as the phone, "Not for payment", also without internet once the app is open. The poster has a navy band, a larger code and its own all-white logo (`public/brand/poster-logo.svg`: a black-and-white printer lost the colours); no line on it is ever cut with "…". New: "Put your link on Google", in the Website field of its Google profile.
- **Contact.** The app no longer calls us or opens WhatsApp: signed in it opens the chat, otherwise Contact has our number and email as text to copy, also on the offline page and when the app breaks. Pro's "Call me back", calling a customer and sending the salon's own link on WhatsApp stay.
- **My own card** has no ad for new people and no outside link; an owner who had one is told once.
- **Plans** are chosen by opening one ("Choose Clozest Pro"), with prices written ₹1,999 and without the ad.
- **The look:** clearer edges, round row pictures, one blue card a screen, sheets that read out their title, one-line titles (two in Tamil, Kannada and Marathi), larger small text in Telugu and Hindi, drawn icons instead of typed signs.
- **Words** in six languages: `docs/i18n-to-check.md`.

### Unreleased — before the Google Play release: screens sent only when everything passed, and tests on any day (26 December 2026)

- **Screens reach phones only after a fully green run.** Before, CI's `android` job sent them by itself after a merge to `main`, even when the tests of the same run failed. Now the job `send-screens` sends them, and only when every other job (`build`, `e2e`, `headers`, `android`, `secrets`) passed. Pull requests get their test APK as before. `src/lib/releaseGate.test.ts` fails when a job is added that the sending doesn't wait for.
- **e2e on a fixed day:** every e2e test starts at 11 am India time on Wednesday 23 December 2026 (`e2e/clock.ts`), as in the customer app. Before, it was 11 am on the day the suite ran, so a test could still depend on the weekday or the end of a month.
- **Words.** Telugu and Kannada, the switch on a service (`setup.serviceOnOffer`): it said the service has a discount, now that it is available.

### Unreleased — services look the same as on the salon's web page

- On New walk-in, Services, registration, Salon info and "Best at", a service has its picture in navy on a round cream background; its name is bold, the line under it small, the price bold. A "Best at" tile that can't be picked now has a grey picture.
- One look, `components/ServiceRow.tsx`, with the theme's `service` and `service-ink`; the small pictures on Today's cards and the choices in the picture picker stay as they were.
- Every tick box in the app has our own look (24 px, the real checkbox under it), and a picked one on New walk-in has a 2 px blue edge and a light blue fill. At 10 services the rest are quiet. A service switched off has a grey picture and price; tapping any service's picture opens it.
- "Best at" never breaks a word: two tiles stand in a row when three don't fit. "Your services" at registration has "back in 3 weeks" on its own line. Salon info says "2 h 30 min", as everywhere else.

### Unreleased — privacy words for the salon's web page

- The privacy policy and the Share screen name all that the salon's page on clozest.in shows: the full address, level, brand, what customers praise, closed days and all free times. The backend shows these only once the owner agreed to this policy (`POLICY_SALON_PAGE_VERSION`, the policy's date). That date is set on the day of the release.
- The agree screen says first that the salon's page is open to anyone, with the full address.
- The WhatsApp thank-you's tick, its question and the plans say "a link to the salon's page"; the tick's words have a new version (`WA_WORDS`, with the backend's `WORDS_CURRENT`).

### Unreleased — came late (the backend goes live first)

- "See the message they get" shows the thank-you with the link that is really sent: the salon's link code (`clozest.in/?from=87v5vig`), not its number.
- "Add as walk-in" on a missed booking sends which booking it is for (`lateBookingId`): once the walk-in is added, the booking no longer counts as missed and says "Came late" (`cancelReasonCode`), with no reason and nothing left to do on it. New walk-in says so in one line. A backend that doesn't know the field yet: the walk-in is added as before.
- On a booking's card (Today, Bookings) the status goes under the customer's name when it doesn't fit beside it, so a name is never broken inside a word.

### Unreleased — from the first walk through the app against the real backend

- A booking whose 10 minutes are over says so and offers one main button, "Add as walk-in": the booking is marked missed (it frees the person) and New walk-in opens with the same services and person. The button stays on today's missed bookings. The day's line no longer says "next at" a time gone by.
- A new service asks at once who does it (one person on the staff: ticked for them, and said). A service nobody does has the line "Nobody does this yet. Customers can't see it." in the list, which leads there.
- "+ Walk-in" only for those who may add walk-ins (`mayAddWalkIns` on the day). The switch "Can add walk-ins" is at the invitation too, off by default: sent and kept with it (`walkIns`), changed while it waits, given when they accept, and read by the person invited. The invitation no longer promises walk-ins otherwise, and says beside the number whose bookings that person will see. Needs the backend with these fields live first; without them everything works as before.
- Until the customer app is on Google Play nobody can book from a salon's link, so the shared messages, the poster and the lines around them say what can be seen there, not "book your time". One switch, `VITE_CUSTOMER_APP_ON_PLAY`, brings the booking words back.
- Add a break asks "Who is the break for?" instead of a grey button; "Same times every open day", "Use the salon's hours" and "Copy Monday" say so when the times are the same already; the same photo twice says why it is refused; "Published…" goes once an offer is ended.

### Unreleased — salon cards: the second screen look and the test review

- A refused card shows a small picture of what was refused; a card with the same as one taken off is said so.
- A card taken off for its link is chosen again without that link, and says so; against our rules, nothing is filled in.
- Price refusals say where prices are seen. The privacy policy gives two more times card pictures are kept.
- The Stop sheet says when the number is off; "Write my own" keeps its name at the limit.

### Unreleased — a card refused because the same was taken off

- When our team takes a card off while the same picture, words or link is still being checked, the card page says "We
  couldn't use your card" and why, with "Choose another one" and "Write to us".

### Unreleased — privacy, Terms and agreement words for salon cards and the salon's web page

- The privacy policy, the agreement and the Terms say what the cards keep, who checks them, what the public salon page
  shows and when card pictures are removed. Six languages (the Terms in English). The policy date is set at release.
- Share your salon, the registration number, "Show my number" and the line under "Use this" say the same.

### Unreleased — To new people nearby (the backend goes live first)

- "My own card" has a third card: an ad in the customer app for people within 2 km who haven't booked you on Clozest. It comes with Clozest Pro (and the free trial). Choose your salon's photo, your prices (up to three services) or your own picture, see it as a customer, and see how many saw it and then booked.
- The plan screens name "Featured nearby", and say before you pay that few people may see it at first.
- Help answers "Does Clozest show other salons to my customers?".
- The ad's page opens (and it can be stopped) also when it is paused, hidden or nobody can be booked, and says why. The free trial's note stands under the cards until its last 7 days.
- A price written in the ad's words leads to the card "Our prices"; premium and spa salons pick the line beside "My salon"; before paying for Pro it says where to turn the ad on.

### Unreleased — My own card: his own photo, checked first (the backend goes live first)

- "My own" beside the ready cards: what makes a good photo and the rules about faces, then the app's camera or a photo
  from the gallery, a tick for "made with AI", and words under it if he wants. The photo goes to the backend as
  `purpose=CARD_PHOTO` (made a JPEG on the phone first).
- A new photo or new words wait for their check: the card he has goes on meanwhile. "My own card" says what is being
  checked, why something was refused with the way out, "Is this a mistake? Tell us", and reads again every 15 seconds.
- A photo picked and not sent is kept on the phone (app closed, network dropped) until it is sent, left, or sign out.
- A price or a discount in his words, in a picture or in his line under reminders belongs in Offers: it is said so, with
  "Make an offer". A salon not yet approved is told its photo is checked when it is live.
- What he chose is kept: after a refusal, a look at Offers or the app closed halfway, the page opens with his words,
  number and link.
- When checking is off, own photos and new words are not offered; ready cards work. On an older backend nothing of
  this shows.

### Unreleased — short salon links (the backend and the website go live first)

- A salon's link is now `clozest.in/s/<code>` (the backend's `linkCode`) wherever the app shares it: "Share your
  salon", the counter poster's QR, the WhatsApp Status card and "Share free times". With an older backend it stays
  `clozest.in/salons/<id>`. Links and posters already out keep working.
- "Share your salon" quotes what the web page really says while a salon is not live.
- **Share free times** says "See them here" (no promise to book on the page) and names the day alone. The line under it says the link shows what is free: the
  salon's web page shows that day's free times.

### Unreleased — salon cards (needs backend `feat/part-c-cards-2026-12`; the backend goes live first)

- New: "My own card" on the Salon tab: choose a card for reminders and birthday wishes, put it on WhatsApp Status,
  see it as a customer, stop it, and see what it did.
- "Share your salon" and its message now say "Book your time before you come".

### Unreleased — part B screens (23 December 2026)

- **Make-up, Bridal make-up, Mehendi, Saree draping** on the ready list, in six languages, in the backend's order.
  "Price can go up at the salon" starts ticked where the list says so and can be changed on every ticked row. Saree
  draping has the general picture (the salon chair). Scenario rows SL1–SL2.
- **Dashboard, New on Clozest this month:** who booked for the first time and came (with the list, this month and
  last, 30 at a time), how many customers use Clozest, and the saved line, now in that card.
- **Busy hours:** the next quiet time with **Share free times** (the salon's link for that day) and **Make an offer**
  (day and hours filled in, 10%). Needs the part B backend; an older one keeps "Run an offer". Scenario rows NC1–NC4,
  QT1–QT4.
Business registration: a live salon's owner is asked on the Dashboard and can change it under Salon → Registration (GST, Udyam, company, trade licence, shop registration, none, not sure). It says before the number is typed that customers will see it. Hidden with a backend from before it.
After the privacy review: no count of who gets Clozest's reminder, no "Wished on" on a customer's page, a closed day's next quiet time is named by its date, and "None of your customers use Clozest yet" at 0.

### Unreleased — how many saved the salon (23 December 2026)

- The Dashboard says how many people saved the salon, never who; under 5 there is no number. Needs the backend that
  sends `saved` on `GET /salon/dashboard`; with an older one nothing shows.
- The first-visit tip on Staff no longer says what the line under the title already says.
  Scenario rows SD1–SD4.

### Unreleased — "Staff" instead of "barber" (23 December 2026)

So a parlour or a spa feels at home too. Words only: field names and the API are unchanged.

- The app says **Staff** (a person: their name, or "someone") in all six languages; "Salon / barber shop" stays at
  sign-up, which now asks "Do you serve customers here yourself?".
- Staff and Team each open with one line saying who they are for. A staff member's page uses their name, and shows the
  sign-in status on its own line.
- Help search still finds the articles by "barber".
- The privacy policy and Terms still say "barber": they change later, all at once.
- The backend's own messages keep their words; the app's translations of them are keyed by those words. Scenario rows
  ST1–ST6.

### Unreleased — the lowest price before an offer (needs backend `feat/part-a-2026-12`; the backend goes live first)

- **Offer prices are compared only with the lowest price of the 30 days before the offer** (a rule from 1 January 2027).
  The new offer's check shows each price, crossing one out only when it is really lower, with that lowest price under it;
  "% off" appears only when the backend says customers are told it. When nothing is lower: why, and "Publish" (no
  message). Offer prices are rounded down to the rupee.
- **Offers list and Salon tab:** headed "20% off" or "Your prices" with each service's price.
- **Day board and walk-ins:** an offer's price is shown alone; a price is crossed out only for a loyalty reward. The
  day board says "offer price" only when it is really lower, else "booked price"; walk-ins say "today's price".
- **"Is this price right?"** before a service price under half the earlier one is saved (edit, add, and several at once).
- **Policy date 25 December 2026** (`policiesUpdated`; the backend's `app.policy.partner-version` is the same day): everyone
  is asked to agree once more. The policy texts changed too (parts A to D).

### Unreleased — round 2026-12 (needs backend `feat/round-2026-12`; design `design/round-2026-12` b6daa03a)

Plan: `ROUND-2026-12-19.md`. Contract: backend `docs/round-2026-12/api.md`. Scenario rows R1–R38 in `docs/scenarios.md`.
Every new text in six languages; Lakshmi (languages) reads the new ones before release.

- **Chat with Clozest support** (Help): typing, voice messages, photos, videos and files, one conversation with the
  customer app; waits and goes by itself without network; the old "My requests" screens are gone.
- **Barbers:** "Best at" (up to 3 of his services), the photo asked for with "ask him first", and "Asked for {name}" on
  bookings.
- **WhatsApp to walk-ins:** the thank-you only, on every plan: the tick's new words (21 Dec, Lakshmi's corrections), no
  birthday at the counter, no monthly counts, no 1-hour reminder; "See the messages they get" previews the thank-you as
  Meta approved it, in English.
- **Yearly income** on the Dashboard (Pro): Months or Year, remembered on this phone.
- **Salon sign-up:** kind of salon and how many work there; the level (Neighbourhood, Premium, City Brand, Big Brand; a
  brand level waits for our team with the brand's and branch's names); every photo and the video taken with the app's own
  camera (`src/components/LiveCamera.tsx`, `LiveVideo.tsx`; no gallery), after drawn good and bad examples, with the
  phone's own dark and shaky check (`src/lib/photoCheck.ts`) and "Use it anyway"; 1 to 3 inside photos (show first, take
  again, remove); photos kept on the phone on a weak network and sent by themselves (`photoOutbox.ts`; also in the phone's storage, `photoStore.ts`, until they are up); Check and send
  split by who sees it; "being checked" instead of a visit; sent back photo by photo, each with its reason and the camera.
- **No trade licence for salons:** no step, row or "Licensed" wording; a licence stored from before can only be removed.
  A kirana's licences are unchanged.
- **Older salons:** one slim row on Today for the owner ("Complete your salon page": kind, level, inside photos), gone
  once done; the kind and level are also in the Salon tab.
- **The salon's own line** (Grow and Pro, the owner): one optional line for the in-app come-back reminder and birthday
  wish, the whole message shown live (`/salon/own-line`).
- **Headers:** `Permissions-Policy` allows the camera for this page (`camera=(self)`). Android already declares CAMERA and
  RECORD_AUDIO; Capacitor's WebView grants `getUserMedia` after the runtime permission, so the native level stays 6.
- **Tests:** the e2e take photos and record with Chromium's made-up camera (`--use-fake-device-for-media-stream`).
- **No field visits in the words** (Pooja 21 Dec, Lakshmi's translations in hi, te, kn, mr, ta): every salon text that said
  "field team" or "visit" now says our team checks the photos and video (the approval bar, "what happens after I
  submit", the address, trial, plan and sent-back lines, `Terms.tsx`). Kirana texts and the privacy lines about the
  trade licence are unchanged; four unused `register.*` keys are deleted. The policy version and date are not changed
  here: they move with the release.
  The backend's changed messages (`ADDRESS_LOCKED`, `SUBSCRIPTION_NOT_STARTED`, also from Google Play) are in `server.json`
  by their new English (backend `acffa8d`, api.md "Texts changed").
- **Lakshmi's corrections to the new translations** (39 strings): "level" is the sign-up word (लेवल, లెవెల్, ಲೆವೆಲ್,
  लेव्हल, லெவல்), the come-back reminder is named as its field label, the Telugu birthday is plural, the Tamil
  `camWeb` and `seeMessages`, "upload" in `photoFailed`, and the Hindi and Marathi come-back lines agree with "एक महीना".
  Telugu: a case ending after a filled-in value is glued with an invisible ZWNJ (U+200C), also in the partner's preview
  (the i18n test lets this one glue through and pins the two lines).
- **Tests:** the photos' weak-network row R20 (`photoOutbox.test.ts`, e2e:signup-round) and the helper on the own-line
  address R32 (e2e:grow-pro-a). The chat's "signing out forgets what was waiting" e2e was flaky because it only emptied
  the browser's storage: the page still held the message in memory, sent it when the network came back (the `online`
  event) and wrote it into storage again, so the new page found it. It now signs out for real (another tab's Sign out,
  heard by this one) and checks that nothing reached the backend after signing in again.
- **Review fixes, 21 Dec (Ananya, Neha, Pooja):**
  - Every sheet scrolls: the shared panel has a maximum height and scrolls inside itself, so at large text on a small
    phone the title and first lines are never cut off above the screen (e2e:sheets-scroll, 360x640, 130%, Telugu).
  - Sign-up photos waiting for the network are really kept on the phone (IndexedDB, `features/shop/photoStore.ts`, as the
    chat keeps its files), shown again and sent when the app is opened again, and forgotten at sign-out, so "Saved on
    this phone" is true (R34; e2e:signup-round reloads the page).
  - Focus (Ananya M1): after the sign-up camera or the video recorder closes, and after a voice message is stopped,
    deleted, cancelled or sent, focus goes to the next thing to use, not to the top of the page (R40). The own line's
    preview is no longer a live region and "Remove the line" hands focus to its box (R41). Inside photo tiles are read
    as "Photo 2 of 3. Saved on this phone" (R42). A photo that failed isn't counted toward the 2 and is listed on Check
    and send with Try again and Remove (R43).
  - Ananya's Lows that apply here: "You can stop at 20 seconds" when Stop is tapped early (R44); a deleted voice
    message can be brought back for 5 seconds (R45); a barber's "Best at" and Skills in the app's language and the
    year's bar letters whole (R46); "See the message they get" (R47). New texts (`sign.photoOf`, `tileSending`,
    `stopAt20`, `chat.voiceDeleted`, `undo`) are in six languages, written for Lakshmi to read.
  - The Customer page shows the number's WhatsApp row (yes, an older yes, STOP) on every plan, as the thank-you goes on
    every plan (Neha N8, R48); an online customer's own birthday still only on Grow and Pro.
  - Final wording round (21 Dec): Pooja's FINAL texts and Lakshmi's five languages for the privacy page, the Terms
    (the WhatsApp tick; the salon's own line), the contact and help texts and the barber photo hint (R49, R50); no
    policy version or date change. Removed: `privacy.shareAi`, `about.contactHelpAfter`, `profile.myRequests`,
    `help.urgentCall`, `setup.photoHint` and the old email-reply strings of `help.json`. A barber's photo can now be
    removed (R50). `register.leaveDuringPhoto` says the photo is kept on the phone and goes up later; those six texts
    and `barber.photoRemove` are mine, for Lakshmi to read (R51). A message waiting in the chat's outbox goes at app
    start when signed in, without opening the chat (R52).
  - Waiting sign-up photos are kept by person and salon, and a salon's resume drops any that is for another (R54). On
    Start the own line's screen opens read only to take off a line set in the trial (R55; `lines.needPlan`, `needPlanRow`,
    `taken` are mine, for Lakshmi to read). The come-back plan texts say Grow and Pro (Pooja's addendum, Lakshmi's J).
  - Last partner batch: photos left on the phone are looked for again on `online` and when the photos step opens (R56);
    leaving the chat within Undo finishes a voice delete (R57); focus to "Listen first" after the 3-minute stop (R58);
    Telugu `lines.taken`, `remind.msgThanks` "After this visit" (R59); the salon video's length is taken at Stop, and its
    e2e uses `page.clock` (R60).
  - The e2e fake backend answers as the backend does since 21 Dec: cap 0, birthday refused, a new yes needs today's words; the chat's visit may have no booking number (R61).


### Unreleased — the policies for the three plans (17 December 2026)

Premanshu's plans (Clozest Start ₹499, Grow ₹999, Pro ₹1,999 a month) in the policy pages, with the wording Pooja
(legal) drafted and Lakshmi (languages) translated: partner `design/policy-plans` `docs/policy/drafts.md` and
`docs/policy/drafts-i18n.md`. Copied by a script that fails on a missing key, an unfilled placeholder or a "Before"
that isn't the live text; the tests hold the drafts' After word for word.

- **`src/lib/business.ts`:** `plans: { start: 499, grow: 999, pro: 1999 }` replaces `salonPricePerMonth: 500`;
  `planPrice()` writes a price as the policies show it, with en-IN grouping ("1,999", never "1999").
  `policiesUpdated` is `2026-12-17`: everyone agrees again (the backend's `app.policy.partner-version` must be the same
  day).
- **Terms (English):** the three plans, the trial gives Pro with 150 WhatsApp messages a month (round 7), an unpaid trial or month drops to Start's features with
  the data kept, the monthly WhatsApp cap (Grow and the trial 150, a paid Pro month 300), changing plan, the plan never shown to
  customers, and WhatsApp reminders and birthday wishes only to customers who said yes.
- **Refunds (English):** the three plans; a new "Changing plan" section; what is and isn't refunded with a plan
  change; Google Play's own refund rules; "Paid through Google Play? Cancel in the Play Store (Subscriptions)."
- **About (six languages):** the three prices, "These are the full prices: no GST is added.", and how changing plan
  works.
- **Privacy (six languages):** who sees a customer's number and when (online: on the booking while it is ahead or in
  progress, then the owner only; walk-ins: until 12 months after the last visit), owner-only birthdays, walk-ins'
  numbers and birthdays removed when a salon closes, the Pro owner's view of each barber, Meta/360dialog for customers'
  WhatsApp. `keepLocked`: payment records are kept for 8 years, as tax and company law require, then erased. **Agree screen** (`auth.agreePoint2`): "You see the number of a customer who books you, or of a walk-in who
  gives it to you."
- **Contact us buttons:** side by side while both fit; otherwise each takes the whole row (Tamil "Call us" and
  "WhatsApp us" at 130% text on a 360 px phone ran into their padding).
- The walk-in form's words (`day.walkInWaOk`, `walkInWaHint`, `walkInBirthday`) ship with the Grow and Pro features.

### Unreleased — Grow and Pro features (needs backend `feat/grow-pro`; design `design/plan-features` 7479d12)

The App department's round (Kavya, lead; Sana, Varun, Megha): `docs/grow-pro-app/split.md` says who builds what.
Contract: backend `docs/grow-pro/api.md`. A lower plan doesn't show a higher plan's rows, lines or buttons; only the
locked card names them (owner only). No feature switches.

**Shared pieces (Kavya):**
- `src/features/subscription/features.ts`: which plan and role sees each feature (`sees`, `usePlanFeatures`), from the
  backend's `plans.plan` (the trial is Pro since 18 Dec); nothing of Grow or Pro shows while the plan is read or its read failed.
- `PlanOnly` (`src/app/guards.tsx`): `/salon/week` and `/salon/loyalty` (owner and helpers), `/salon/leave` (a
  barber) open only on a plan that has them; anyone else goes home.
- Salon tab: Barbers' week under Barbers (Grow), Loyalty next to Offers (Pro).
- The design's 102 new words in all six languages (`roster` and `loyalty` are new areas); the leave and Monday summary
  messages are `notifications.typeSALON_LEAVE_*` and `typeSALON_WEEK_SUMMARY` (the app shows only `SALON_` types).
  A filled-in value is set apart from the Telugu, Hindi, Kannada and Marathi word after it, as the app's other words
  are (25 places, for Lakshmi to check).
- e2e: `e2e/growPro/` (a part per stream behind `MockApi.growPro`) and `MockApi.onPlan(plan)`.
- After the streams (Pooja's final drafts, `design/policy-plans` d9937c9; copy decision #13; Deepak): `loyalty.terms`
  word for word (12 months for an earned reward too, the lower price per service, the salon closing); the plans' cap line
  `plans.fWhatsAppCaps` ("Up to {grow} … (Pro: {pro}). After that, none until the 1st.") from `plans.whatsAppCaps`, none
  without them (it replaces `plans.fWhatsApp`); Call me back's lines say the day and the time ("Asked at {day}, {time}.
  We'll call you on {phone}. Our call hours are 10 AM–7 PM."). hi, te, ta, kn, mr by Lakshmi
  (`feat/grow-pro-app-i18n-3`); fit checked at 360 px with 130% text in all five (Loyalty, the plan screen, Help asked
  in and out of call hours).
- Then (Claude's English decisions from Lakshmi's notes): Call me back reads "Asked today at 3:12 PM", "yesterday at"
  or "on Mon 14 Dec at" (`help.callBackWhen*`, a `{when}` phrase); the cap line names both plans ("WhatsApp: up to
  {grow} messages a month on Grow, {pro} on Pro. The count starts again on the 1st of each month."). Inbox's own titles
  for the leave notices follow the backend's English (`notices/en.properties`, feat/grow-pro cb4de1d); the Ask for leave
  screen has its own sentences (`roster.leave*`); the unused `notifications.weekSummaryBody` is gone. The changed
  English stands in the five other languages until Lakshmi writes them.
- Backend feat/grow-pro d5bd0d2: the counter's number lookups can be busy (503 `SERVICE_BUSY`): tried again after
  Retry-After, then one plain line (`day.numberBusy`) with Try again, the number kept, never "no number"; they share one
  count of 120 an hour (the fake backend too). A STOP shows only where the number has a completed walk-in (the fake
  backend's `completedHere`). Subscription says an AutoPay stop Razorpay hasn't confirmed is "being stopped"
  (`autoPayStopPending`, `subscription.autoPayStopPending`). A hand-over to the review number or a test phone: 409
  `HANDOVER_NOT_ALLOWED` (`error.HANDOVER_NOT_ALLOWED`). English in the five other languages until Lakshmi.
- Backend f91e838 (21R.23): the walk-in prices for a typed number count on the same 120 an hour, so they're read once
  when the number changes and then once a minute only while the form is on screen; a refused refresh (429/503) keeps
  the last prices with "Prices may be a minute old." (`day.pricesMayBeOld`). `day.numberBusy` reads "We're busy right
  now: …" (Lakshmi's words already did).
- App panel round (Ananya UX, Neha payments, Sneha QA): a refused price refresh reuses the last prices only for the
  same number (Neha P1); Barbers' week keeps focus on ‹ › while loading and after an answer moves it to the next request
  or the week (P1, P2); Ask for leave reads refusals out with focus on the field and says why for a past day (P4); taking
  back says "Request taken back." with focus there and "Sent" goes (P5); Today and the Dashboard show the owner a
  next-step card for leave requests waiting (P6); Back from Barbers' week goes where it was opened from (P7); the
  birthday row takes focus after Save or Remove (P8); Call me back keeps focus when it fails (P9, `Button keepFocus`);
  48 × 48 px links on Subscription (P10). Sneha: the 2,000-appointment Today test runs on its own after the others
  (`npm test`, `Today.scale.test.tsx`, its 2 s budget kept); the fake backend's rewards with no cursor give page 1, and
  its number reads count 120 distinct numbers an hour (the same number again is free, backend 71103af).
- Backend #132 (Kiran): while WhatsApp isn't set up (`live: false` on GET /salon/whatsapp/month) nothing promises a
  WhatsApp message (no cap line, no count: "WhatsApp messages aren't on yet.", no "get it on WhatsApp" on Services; the
  tick, Add birthday and the kept-time line already follow the backend's `available`, `canAddBirthday`,
  `whatsAppReminderAt`). Backend #129 (Rahul): SUBSCRIPTION_NEW_PLANS opens `/terms` (now a message screen, in sw.js
  too), with its icon and `notifications.typeSUBSCRIPTION_NEW_PLANS`.
- Backend e42a052: SUBSCRIPTION_STOPPED_CLOZEST has its icon and `notifications.typeSUBSCRIPTION_STOPPED_CLOZEST`;
  Subscription says a Google Play renewal stop Google hasn't confirmed is "being stopped" (`googlePlayStopPending`,
  `subscription.googlePlayStopPending`). START works in six languages on the backend; the app keeps naming the word
  START (understood in every language), so no app text changes.
- The plan cards (Premanshu: his words too general to judge): each word stays as its heading, with one plain line of what
  it gives (`plans.f*How`, from the code), and "In every plan: offers, walk-ins, ratings and closed days." under Start.
- The free trial gives Clozest Pro (Premanshu, 18 Dec; backend #142): the trial's WhatsApp cap stays 150
  (`trialWhatsAppCap`), so the cap line reads "… on Grow and in the free trial, 300 on Pro …" (Pooja's round 7), and
  this month's count in the trial is out of 150. After Pro (also when the trial ends) earned loyalty rewards last 30
  days and nothing new counts: said on the Loyalty screen (`loyalty.afterPro`), the plan card and `loyalty.terms`
  (Pooja's round 7 words).

**Stream A (Sana):**
- The walk-in tick (`src/features/day/WalkInWhatsApp.tsx`): from the typed number's state (`POST /walk-ins/number`):
  the new tick (W01; the old `walkInWhatsapp*` keys gone), a yes here as a line (W12, W14), the old words' line and
  the tick (W13), STOP's line (W05), used up (W04), nothing on Start (W06) or while the plan or the number isn't
  read. `whatsappOk: true` only when the tick is shown and ticked (with `waWords` 2026-12-17), never false; birthdays month first, only after the
  tick or under a yes without one (`src/features/customers/Birthday.tsx`).
- Today: "They get a WhatsApp reminder 1 hour before." for a kept time with `whatsAppReminderAt` (W07).
- Customer page: WhatsApp and Birthday rows, Add (a sheet) and Remove birthday, an online customer's own birthday
  (`CustomerWhatsApp.tsx`, C01–C07).
- The WhatsApp cap under Grow's and Pro's lists (`plans.whatsAppCaps`), this month's count or used up in What's in (S01–S03); Services'
  own-gap lines (V01). New calls: `src/api/whatsapp.ts`. New words: `error.PLAN_FEATURE`, `error.BIRTHDAY_NEEDS_YES`
  (English in all six, for Lakshmi).

**Stream B (Varun):**
- Barbers' week (`/salon/week`, R01–R06; `src/features/roster/BarbersWeek.tsx`, `week.ts`): a card per day Monday to
  Sunday (weeks start Monday 00:00 India time), a line per barber (his times, Off, Leave, breaks; a past week only Leave
  and breaks, as backend #114 keeps no history of who was off), Closed on weekly closed days and holidays, ‹ › a week (12 weeks back to 90 days ahead, the arrows
  greyed at the ends, the week kept in `?monday=`), a day card opens that day on Today, the busy-hour line. The owner
  answers the oldest waiting leave request at the top (Approve / Say no; bookings in the way listed as today's leave
  lists them; taken back says so). The Salon tab row says how many requests wait (`roster/rows.ts`).
- Ask for leave (`/salon/leave`, L01–L04; `AskLeave.tsx`, `AskLeaveParts.tsx`): the barber's own button beside Add break
  on Today, two dates and no reason, one at a time (the waiting card with Take back under the action row), the owner's
  answer or a closed request said on the screen.
- API: `src/api/roster.ts` (api.md §3); fake backend `e2e/growPro/rosterMock.ts` (MockApi hands itself over, so the
  week comes from the same barbers, hours, closed days and board). New word: `roster.requestDone` (English in all six
  languages, for Lakshmi).

**Stream C (Megha):**
- Loyalty (`/salon/loyalty`, Pro; `src/features/loyalty/Loyalty.tsx`): the rule (every 6th visit 50% off from the
  first day of Pro), the terms customers see, and the rewards given (who, how much, which day, which barber; 30 a page,
  Show more). The owner changes the two numbers (4–10 visits, 10–100%), checked in the field; Save appears after a
  change, a change not saved asks before leaving; helpers read. The Salon tab row says the rule.
- At the counter and on the Customer page (`src/features/loyalty/counter.tsx`, one line each in `WalkIn.tsx` and
  `CustomerDetail.tsx`): with a typed number the form's prices come from POST /salon/walk-ins/prices (the backend
  prices the reward; the app computes no money): the visit ("this is visit 4 of 6"), the reward this visit (own price
  struck, "loyalty reward"), or "the reward stays" when an offer is lower; no number: it counts only with one. An
  earned reward is still shown in the 30 days after leaving Pro. The Customer page: count, the reward, rewards given.
- "Did my offer work?" on each ended offer (Pro, owner and helpers): visits in its hours and the usual, or only the
  count when the salon is too new. One batch read per 30 ended offers, kept (an ended offer's result doesn't change).
- The Monday summary: a third switch beside the morning and evening ones, the Pro owner only (`weekly`).
- Priority support (Pro owner): "We reply to Pro salons first." and Call me back at the top of Help; asked once (a
  second phone sees the same request), the time and their number, "after 10 AM" from 7 PM to 10 AM.
- The locked card at the end of the Salon tab (owner only): Start names Grow and Pro, Grow names Pro, Pro none;
  Change plan opens Subscription.
- Calls in `src/api/pro.ts`; the fake backend's part in `e2e/growPro/proMock.ts`; `weekly` in MockApi's summaries.

### Unreleased — the plans: Clozest Start, Grow and Pro (needs backend #109 and #111; native level 5)

Riya's design (`design/plans` 67cffe5, words by Lakshmi). The three plans replace the ₹500 single subscription, always
on (no switch). Start ₹499, Grow ₹999, Pro ₹1,999 a month (printed ₹1999, the app's rule); prices come from the
backend's `plans.prices`, never from the app.

- **Subscription** (`SubscriptionPage.tsx`): the status card names the plan the backend says is in effect
  (`plans.plan`). In the trial, and once the trial or a month ended unpaid, the plans are one radio group (Grow picked:
  "In your free trial" / "Your trial plan"); the button and the line under it carry the picked plan's price, and the
  checkout is for it (`POST /checkout {plan}`). Before approval, before paying opens in the Play Store app, and while
  payments aren't set up: the plans to read only. With AutoPay or a paid month: What's in {plan}, **Change plan**, the
  plan-change line in Good to know, and the bigger plans as **one plain card at the end, owner only** (no pop-ups, no
  "Coming soon"). A waiting change shows itself: a downgrade's "From {day}" row and the next charge at its price;
  step 2 to finish with its deadline; "Changing to {plan}" while Razorpay confirms.
- **Change plan** (`/subscription/plan`, `ChangePlanPage.tsx`, the flow in `planChange.ts`): pick, read what changes
  (a polite live region), one button.
  - Upgrade: the pro-rated difference for the days left, rounded down (`plans.ts quote`, the backend's PlanQuote:
    today in India counts, the month its own 28–31 days), shown before the tap; the backend's quote is the one charged,
    and if it differs (past midnight) no payment opens: its figure shows and the tap is asked again.
  - UPI: step 1 pays the difference (Razorpay order, `POST /plan/difference`), then step 2 approves the new AutoPay
    (`POST /plan/confirm`); the old one is cancelled only once Razorpay confirms the new one. A card: one step (our
    payment, then the card's AutoPay changes by itself). Downgrade: nothing today, from the next payment, no refund.
  - Done replaces Change plan in history (Back never returns to a finished change); results are `role="status"`.
  - Every refusal says what happened and keeps the pick: closed, declined, offline, approved on another phone
    (`PLAN_CHANGE_WAITING`), too close to the next charge (`PLAN_CHANGE_TOO_CLOSE`), an answer lost on the way
    (Check again sends the same answer).
- **Google Play subscribers:** in the Play Store app, Change plan opens Google Play's own sheet (`changeInPlay`, native
  `PlayBilling.changePlan`: an upgrade at once with Google's own amount, a downgrade from the renewal; **native level
  5**); our screen never shows a figure for them. On the website: where to change it. Every subscription read from the
  Play Store app sends `?app=play`.
- **You and Today:** "{plan} · {summary}", or both plans while a downgrade waits; the You row is named by its own words.
  The trial's last-week banner asks to pick a plan (`plans.bannerTrialEnds*`, no one price).
- **The Dashboard is always on for the owner** (backend #111 removed `DASHBOARD_ENABLED`): no `DASHBOARD_OFF`
  handling any more (the app, `e2e/mockApi.ts`, and the switch's e2e tests).
- **Words:** `src/i18n/<lang>/plans.json`, 82 keys in 6 languages exactly as Lakshmi reviewed them.
- **Tests:** unit `src/features/subscription/Plans.test.tsx` (31) and the updated `Subscription.test.tsx`; e2e
  `e2e/plans.spec.ts` (13) and the updated `subscription.spec.ts`. `e2e/mockApi.ts` answers the plans as the backend
  does (`plansView`, `planRules`, `planQuote`, `/plan`, `/plan/difference`, `/plan/confirm`, the card path,
  `razorpayConfirmsChange` for the webhook) and refuses unknown JSON fields on these calls. The fake Razorpay sheet
  takes orders too, and sits over the page as Razorpay's does.
- **Review round (Neha, payments; Ananya, UX):** the card words come from the backend's `plans.autoPayCard` before the
  first tap; every refusal at the tap has its words (`plans.err*`, en; the other five languages wait for Lakshmi) and
  the subscription is read again; no payment or AutoPay opens for another amount or price than the screen showed (any
  branch); a closed difference payment says "If you paid, it shows here in a minute." and the page watches; Google
  Play charged but not confirmed goes to Subscription's "checking" for that same purchase; 38p/38q from
  `plans.dropped`; an upgrade in the hour before the cutoff is refused before the tap (`plans.upgradeBlocked`); the
  plan calls send `?app=play` in the Play Store app, and POST `/plan` there carries Google Play's
  `externalTransactionToken` for a salon paying with Razorpay in the app (`PlayBilling.changeExternal`, native level 5,
  `setOriginalExternalTransactionId`, from the view's `plans.originalExternalTransactionId`, backend feat/grow-pro 7a3cd1c);
  an upgrade-only cutoff has its own line (`plans.upgradeTooClose`), and a difference refunded for coming too late says
  so (`plans.droppedRefunding` / `droppedRefunded`); one live region under the radios, pills in their descriptions,
  48 px links and header buttons; no "Free trial until" row once paid past it.
- **Scenario rows** P1–P49 in `docs/scenarios.md`.
- **The policy pages** (About, Terms, Refunds, Privacy) name the three plans: see "the policies for the three plans"
  above (`src/lib/business.ts` `plans`, `planPrice()`).

### Unreleased — the owner's Dashboard (needs backend #108; off until the plans launch)

Round 2 design (Riya, Fatima), approved by Premanshu on 16 Dec 2026 at 15:45. Stacked on Customers (#79).

- **The tab:** "Dashboard" (`dash.tab`; Tamil நிலவரம்), second, with the new `chart` icon. It is for the salon owner
  only, and only while `GET /salon/dashboard/status` says `enabled` (the backend's `DASHBOARD_ENABLED`, off by
  default). Off, an error, or an older backend: no tab, and `/salon/dashboard` goes to Today. Helpers and barbers never
  ask (`RoleOnly OWNER`).
- **The bottom bar, for every role and kind:**
  - columns `auto` (as wide as their words) with 4 px between them and at the edges (`gap-x-1 px-1`);
  - labels may wrap (`[overflow-wrap:anywhere]`, centred).
  - This is the design's row 31, which replaced round 1's `minmax(min-content, 1fr)`. Checked by an e2e at 360 px with
    130% text in Tamil: five tabs, none running out of its column, neighbours at least 4 px apart.
- **The screen** (`src/features/dashboard/Dashboard.tsx`, `GET /salon/dashboard?week=&month=`): the backend sends only
  the plan's graphs.
  - **Start:** Visits and Busy hours.
  - **Grow** adds Your customers, Due this week and Who comes back.
  - **Pro** adds Recorded income, the month bar, Best services and Each barber.
  - **Locked graphs are previews** (Premanshu's decision): each graph a higher plan adds stands where it would, with its
    title, its shape drawn from fixed made-up proportions (no number, name or label in it, so nothing reads as the
    salon's own), blurred and dimmed, a padlock and "Available on {plan}". No tap, no pop-up. Then one plain card,
    "More graphs" with "See plans" (to `/subscription`: there is no Plan screen yet). Pro has none, and neither has the
    empty state.
  - **Visits:**
    - ‹ › by week, up to 12 back (or the week of approval). The arrows are `aria-disabled` at the ends and stay
      focusable.
    - The week's name and sentence are one polite live region. One number per bar.
    - Booked bars, legend and column on this week only.
    - Days before approval and closed days show "—" (the table says "Closed"). A past week is never closed by today's
      weekly off (the backend keeps no history of the weekly hours): its days show the visits as they were.
    - Tapping a day, or its link in the table, opens it on Today (`/salon/day?date=`).
  - **Busy hours:** whole visits by hour, the emptiest window outlined, and Emptiest / Busiest lines.
    - The one orange button is "Run an offer", which opens New offer as it is. There is no button when the hours are
      about equally busy.
    - Until 4 weeks and 100 visits: "Busy hours show after 4 weeks and 100 visits. N visits so far."
  - **Your customers:**
    - the ring, in the placing order New, Haven't come lately, Regulars coming as usual, Now and then;
    - the table caption `dash.ringTableNote`;
    - the 14-day line (once, only here), with "Set real times in Services and prices" linking to `/setup/services`;
    - See them opens `/salon/customers?filter=AWAY`.
  - **Round 3 (16 Dec):** one tap, one plain result, no pop-ups (Premanshu): a busy hour's line under the strip, a
    ring group opens Customers on its chip, a due person opens their page, an income month sets the month below.
    Today opened from Visits shows "‹ Dashboard". Chart words follow the phone's text size; links are 48 px; hour
    labels "10a"/"2p"; the heat key on one line; heat step 0 a little lighter. Lakshmi's words: "Due in the next 7
    days", "Nobody is due…", "₹N so far this month"; `dash.dueAuto` deleted. `dash.busyCell` and `dash.busyWhat` say "the last 4 days the salon was open" (her words; Busy hours counts each weekday's last 4 open days).
  - **Due (in the next 7 days):** the first 4 (name, service, day) and how many Clozest reminds by itself (only the count: who is
    reminded is never shown, as it would tell who turned the reminders off). "N more" opens Customers on the due
    people (`/salon/customers?filter=DUE`, the backend's DUE list): a selected "Due this week" chip with the due
    count, the other chips as ever, and Back returns to the Dashboard. No new screen.
  - **Who comes back:** "{share} in 10…" and rows "14 of 22", oldest month first.
  - **Recorded income:** 6 months, this month an outline "so far". It is compared with this day last month; without
    that comparison (last month not all after approval), the sentence is "₹N so far".
  - **The month bar** (above Best services, outside the cards) sets both Pro cards' month. Its live region holds the
    month and both sentences (screen-reader only).
  - **Each barber:** "from 10 Dec" when the barber was added inside the month shown.
  - **States:**
    - loading;
    - empty: "Your graphs start with your first visit" and an orange Share your salon;
    - an error with nothing kept: Try again and Write to us;
    - a failed read with the graphs kept, for example offline: "You're offline. These are the graphs from {time}." (the
      header says the same time);
    - an arrow tapped while the phone is offline: "You're offline. Connect to the internet and tap Previous week
      again.", and it stays put.
  - The week and month are in the address, so Back from Today returns to the same week.
- **Freshness:**
  - The Dashboard is read when the tab opens (unless it was read in the last 30 seconds) and every 5 minutes while
    open.
  - A change to the salon's day (`refreshSalonWork`: a walk-in, a booking message) marks it out of date. On screen, it
    is read again at most once every 30 seconds.
  - The backend reads this week's Visits fresh every time.
- **Words:** `src/i18n/*/dash.json` (93 keys, 6 languages), as reviewed by Lakshmi. Two kinds of change from her file:
  - **Telugu spacing:** five te strings got a space between a filled-in value and the word after it ("{plan} లో",
    "{time} కి", "{day} కి", "{total} లో", "{place} లో"). This is the app's rule, checked by `i18n.test.ts`.
  - **Not reviewed:** `customers.availableOn`, `customers.seePlans`, `plans.grow` and `plans.pro` are Riya's drafts
    from the Customers round 2 file, which Lakshmi has not reviewed yet.
- **Fix, an e2e flake that was already on main:** `kirana-gate.spec.ts:7` failed 10 times in 20 on main.
  - The kirana counter's own products read was still on its way when the test switched the shop to a salon, and got
    counted as the salon's.
  - The test now lets the counter's reads land first: 40 of 40 on this branch, and 20 of 20 against a build of main.
- **Tests:**
  - `e2e/dashboardMock.ts` answers `/salon/dashboard` and `/status` like the backend: owner only (always on since
    backend #111), the plan's sections, and 400 for a week or month out of range. Its numbers are the design's
    sample, dated from today.
  - `e2e/dashboard.spec.ts` (11 tests, passed 40 times each with 4 workers).
  - Unit: `src/features/dashboard/dashText.test.ts` and `src/partner.test.ts` (the tabs).
- **Scenario rows** D1–D32 in `docs/scenarios.md`.

### Unreleased — the SMS code fills itself (Android)

- **The Play Store app fills the SMS code** for sign-in, recovery, a phone change (when the second code goes to the
  email), changing a verified email, deleting the account and
  turning on editing of a verified salon: Google's SMS User Consent (one tap on Allow, with
  today's approved template) and, once Jio approves the template with the app hash and the backend sends it, Google's
  SMS Retriever (no tap). One SMS never brings both. Only our own SMS
  wording is accepted and only the digits reach the page. No SMS permission; CI checks the merged manifest has none,
  runs the native unit tests (`testDebugUnitTest`) and prints the test APK's app hash. See "Filling the SMS code (Android)".
- **Native change:** `android/native-level` 3 → 4 (`SmsCodePlugin`, `play-services-auth-api-phone` 18.3.0). Phones
  with an older app keep their screens until they install the new app.
- The website and iPhones are unchanged. No backend change for the prompt; the Retriever needs the backend change
  written in that section.

### Unreleased — Customers (Clozest Start), and walk-ins' numbers (needs backend #106 at V119)

The words below are the ones on the branch now.

- **Salon tab:** a new row second, under Share your salon: "Customers · Who visits your salon, and when they last came"
  (owner and helpers; barbers have no Salon tab, and the route is `RoleOnly OWNER, HELPER`). The owner's hint: "Your
  salon on Clozest: what customers see, and who comes to you. Tap a row to open it." The helper's hint: "Your salon's
  services, hours, barbers and customers. You can look; only the owner can change them." An owner who already tapped
  Got it on the old hint doesn't see it again (the hint's key is unchanged). The Trade licence row is untouched.
- **Customers** (`src/features/customers/Customers.tsx`, `GET /salon/customers`):
  - Search by name. What is typed stays on the screen, and goes into the address (for Back and a reload) once typing
    pauses: one request per pause, and no letter is lost however fast they type.
  - Chips: All / Regulars / New / Haven't come lately.
  - "N customers", which is the focus target after Show more. 30 a page with Show more.
  - A polite live line that is always on the page says "N customers shown", or what an empty answer says.
  - Rows: Regular / New / Walk-in pills, "Last visit 14 Dec · 7 visits", "Usually: …" (or "Last time: …" after one
    visit), and a walk-in's number.
  - "Walk-ins without a name: N visits" appears on All with nothing typed.
  - Empty states: a new salon gets "No customers yet" and one orange Share your salon. A chip with nobody says "No
    regulars yet: customers with 3 or more visits show here.", "No new customers in the last 30 days." or "Everyone
    has come back as usual. Customers who stay away longer than they usually do show here.". No match says "No customer named
    “…”".
  - Errors: a server error or offline shows Try again and Write to us. A failed Show more or refresh keeps the list.
    503 `SERVICE_BUSY` is waited out and tried again.
- **Customer detail** (`CustomerDetail.tsx`, `GET /salon/customers/{id}/visits`):
  - The summary: visits, Regular / New, last and first visit, usual services.
  - Each visit, newest first, with its services and "with {barber}", 30 a page.
  - A walk-in's number gets "Call 98480 12345". Without one: "No number for this customer." An online customer:
    "Numbers of customers who book on Clozest aren't shown here yet." The backend sends none until
    `CUSTOMERS_SHOW_PHONES` goes on with the new agreement and policy texts.
  - All visits gone: "No visits to show for this customer now."
  - No main button, and no "Available on Grow/Pro" lines.
- **Walk-ins:**
  - An optional "Customer's mobile number (optional)", checked like the sign-in number. A wrong one is caught before
    sending, with the focus on it.
  - Once it is a mobile number, the tick "Customer is OK with WhatsApp reminders from Clozest for this salon", with
    "Ask them first. Tick only if they say yes. Reminders start later."
  - The tick is never ticked by default, and a changed number unticks it.
  - The fields are sent only when typed (`phone` 10 digits, `whatsappOk` only with it). Nothing is sent to the customer
    in this round.
- **Sign-out** forgets the screen to come back to after an update (`clozest.screens.resume`, which may hold a searched
  name).
- **Fix, the not-yet-live Home and Start (an e2e flake that was a real flash):** while the invitations and hand-over
  requests were still loading, the screen's own button (Check again, or the register step) was orange; when an
  invitation came, its Accept turned orange beside it until the 0.15 s fade ended. Now the screen's button steps back
  until both lists have answered (`useOffersWaiting().stepBack`), and a hand-over's Accept waits for the invitations
  too. A new e2e reads the colours while the invitations are still on their way (it fails without the fix); the three
  not-yet-live Home tests passed 40 times each with 4 workers.
- **Words:** `src/i18n/*/customers.json` (new) and every new or changed text in `day.json`, `guide.json` and
  `server.json`, in all six languages: **all reviewed by Lakshmi** (language reviewer), the last round on #79 included
  ("as usual" in every language, "for now" in Tamil and Kannada).
- **Tests:**
  - `e2e/mockApi.ts` answers `/salon/customers` and `/visits` as the backend does: order, keyset pages of 30, counts
    with the search, 403 for a barber, 404 `CUSTOMER_NOT_FOUND`, 503 once on request, no online numbers. It checks a
    walk-in's `phone`/`whatsappOk` the same way the backend does.
  - `e2e/customers.spec.ts` (15 tests). `day-help.spec.ts` and `guide.spec.ts` follow the new field and hints.
  - Unit: `src/lib/ist.test.ts`, `src/store/session.test.ts`.
- **Scenario rows** C1–C38 in `docs/scenarios.md`.

### Unreleased — writing to support while a request is open, round 3 (review panel rechecks; needs backend #103 at V115)

- **A slow list after they typed:** "It's about something else" is chosen for them, so the subject and Send stay as they were.
- **Follow-up reads keep their 4 s limit** even when a call never ends (`within()` has its own timer; `helpApi.one(id, signal)`).
- **Screen keys** keep an item's short code, never digits-only or dashed parts (no phone numbers), and anything the backend would refuse is sent as nothing.
- **My request after it closes:** with `canAdd: false`, or after 409 TICKET_CLOSED / 429 TOO_MANY_REOPENS, "Resolved on {date}. Need more help? Start a new request" in place of "Write again", carrying "About CLZ-…" and what they typed. New `error.TICKET_CLOSED` / `error.TOO_MANY_REOPENS` texts in all 6 languages.
- **Moved messages:** "Our team moved some of your messages to CLZ-…" with a link.
- **App-wide:** after moving to another screen, its heading gets the focus (not on first load, not when the screen focused something itself).
- The e2e mock answers a re-sent new question with the same files with the same ticket (201), as the backend does.
- UX re-check: "Start a new request" never replaces an unsent Need help draft (it hands its subject and words over once; a draft with their words stays, with "You had started a message before" and "Start a new one about …" / "Keep mine"); the focus goes to the message box, and to "Start a new request" after a refusal. "Keep it" and Esc give the focus back to "Not needed? Discard"; after a discard the warning no longer says the words are kept. Write to us focuses the message box when adding to one request and the subject box for a new one. Language review: ta `discardKeep`, kn `movedTo`. The words typed on a closed request are never lost: they show there ("What you wrote here (not sent yet)", 6 languages) and stay in its draft until the new request is sent; the hand-over to Need help stays through reloads until they choose; "Keep mine" focuses the message box. Each add now says which app it came from (`app: 'PARTNER'`), so support's "Opened from" names this app's screen (backend V116; older backends ignore it).
- **"Not needed? Discard"** after a request was resolved meanwhile: just after the warning (keyboard-reachable, 44 px), one confirm, then only this unsent draft is cleared (words, subject, files, saved draft); texts in all 6 languages (scenario O31).
- **Several open, none chosen:** "Write to us" puts the focus on the first request card, as in the customer app (scenario O32).
- Test-only: the kirana setup test waits for the last skip's answer before reading the fake backend (it read too early now and then).
- **Times in time order:** times the backend sends are compared with the part after the second made 9 digits long (`timeKey` / `compareTimes` in `src/lib/ist.ts`; the backend writes 0, 3, 6 or 9 digits, so `…00.120Z` used to sort after `…00.120456Z`): open requests (the same moment: the lower id first, as the backend), the day board's columns, Today's list, the day glance, and the "seen" marks and unread replies for My requests (which no longer lose microseconds to `Date.parse`). The e2e mock orders its open list and My requests (`last_message_at DESC, id`) the same way.
- **e2e at a fixed hour:** every e2e test runs at 11 am India time on today's date, and the clock runs on from there, in the test, in the fake backend and on the page (`e2e/clock.ts`, loaded first by `mockApi.ts` and `helpers.ts`), so the suite passes whatever the hour: before, "now + 90 minutes" fell on tomorrow after 10:30 pm and Today showed the day after closing (8 pm) differently. A test that needs another time still sets it with `page.clock`. `first-screen.spec.ts` sets 11 am itself too.

### Unreleased — writing to support while a request is open, round 2 (review panel; needs backend #103)

- **Chosen for them only when it is safe:** one open request is chosen only if it is from this app, written on in the
  last 7 days and not past its due date, and the link brought nothing in (no screen subject, no error words). Otherwise
  nothing is chosen (they tap), and an error link (`?text=`) starts as a new request. Requests from the customer app,
  WhatsApp, email or taken by our team are listed with a small label. The list is now `GET /helpdesk/tickets?open=true`
  (every open one, up to 100) (`openRequests.ts`, `OpenRequestPicker.tsx`).
- **What is hidden is never sent:** the subject box shows only for a new request; adding, the link's subject shows as
  "About: …" with Remove and goes as the screen key `about` (from `?from=`), never as words in the message.
- **A safe add** (`addToOpen.ts`): offline says so at once; a quick re-check (no retries, 4 s); a request resolved or no
  longer theirs, 409 TICKET_CLOSED and 429 TOO_MANY_REOPENS fall back to a new request with the warning brought into
  view and focused, and the subject filled "About CLZ-1001: …"; a lost answer is checked on the request before Send can be
  tapped again (never sent twice). A slow list never blocks writing: the new-request form after about 2 s, the picker
  (nothing chosen) when it comes.
- **Words:** "Sent. CLZ-1001 is back with our support team. We'll reply here and by email." (no time promise), the
  offline line, "About: …", Remove and the source labels, in all six languages.
- **Tap targets and focus:** a chosen card has a 2 px edge; "Add photo, video or file" and the support email link are 44
  px tall; Send's reason is tied to it when it is off; "Show N more" moves the focus to the first card shown.
- `e2e/mockApi.ts` follows the backend: the order of refusals (400 before 404), TICKET_CLOSED, the repeat kept once
  (same words and files, within 2 minutes) before the limits and the files, TOO_MANY_REOPENS, 5 new requests an hour,
  `?open=true`, `source`, `dueBy`, `about`. `playwright.config.ts`: a running server reused
  only with `E2E_REUSE=1`. Scenario rows O1–O24 redone with honest verdicts; `e2e/support-add-to-open.spec.ts` (19).

### Unreleased — writing to support while a request is open

- **One problem, one request:** "Write to us" with a request still open (OPEN or WAITING) now adds the message to it
  by default (`src/features/help/openRequests.ts`, `OpenRequestPicker.tsx`, `NeedHelp.tsx`). One open: its card (CLZ
  number, status, subject in full, "Sent …") is already chosen, the subject box hides and the button says "Add to
  CLZ-1001"; several: newest sent first, the 3 newest then "Show N more", and Send waits for a tap. "It's about
  something else" is a card as big as the others and makes a new request as before. Nothing open: the form is unchanged.
- **Nothing typed is lost:** one message box for both choices, the subject kept while hidden, and the draft (per
  person) now also keeps the choice across a reload or leaving. A subject from a link goes as the first line of the
  added message. Photos, videos and files go in both paths.
- **When it changes underneath:** the list is read once more just before adding; a request resolved meanwhile, or no
  longer theirs (404), turns the form into a new request with a plain warning, keeping the words. A list that can't be
  read (503, offline) gives the normal new-request form. A double tap adds once (the backend keeps a repeat once).
- **No backend change:** `GET /api/v1/helpdesk/tickets` and `POST /api/v1/helpdesk/tickets/{id}/messages` already did
  this. Under load: one read of My requests when the form opens (`useMyRequests`, the Help dot's cache entry) plus one read before an add; no polling.
- Texts in all six languages (`help.openTitle` … `help.addedTitle`), reusing the reviewed words (रिक्वेस्ट, రిక్వెస్ట్,
  கோரிக்கை, ರಿಕ್ವೆಸ್ಟ್, विनंती; each language's "Resolved"). `e2e/mockApi.ts`: a new question's subject is the typed one
  or the message's first words, as TicketService.ask; `failMyRequests` answers the list 503. Scenario rows O1–O17;
  `e2e/support-add-to-open.spec.ts` (360 and 390 px, a long Telugu subject).

### Unreleased — the new Clozest brand

- **The owner's new logo:** `src/components/Logo.tsx` draws `public/brand/logo-on-dark.svg` (the approved artwork
  through svgo, its viewBox cropped to the drawing, whole numbers; 5 KB gzipped, cached once and kept by the service
  worker), read as its name by screen readers. Sign-in, Language-first, About and the welcome screen show it 56 px
  tall (64 px from 390 px wide) with "Near You. For You." under it as live text and PARTNER in muted.
- **Navy and orange** (`src/index.css`, from the design spec): navy surfaces (#0a1f44, #0f2752, #15305f, line
  #24467e), `brand` blue #3d9bff for selection, focus, switches and progress, a new `action` orange #f58a07 with navy
  text for the one main button per screen (flat, no gradient; pressed #e36a00), `accent` orange #ff9a1a for offers,
  stars and unread, `bad` #ff8a8a (#ff7b7b failed on its pill), a new `edge` #5a7bb5 for input borders, and
  `shadow-bar`/`shadow-bar-up`. the old gradient's `brand-deep` is gone; `brand-deep` is now a deep blue #1c63c4 with
  white `brand-deep-ink` (5.8:1), only to fill a selected chip, segment or option, always with a `border-brand` edge
  (owner-approved: two blues, two oranges). `src/theme.test.ts` checks every pair (table in the PR).
- **Contrast fixed from before:** placeholders use 75% of `text-muted` (4.8:1; muted/60 was 3.6:1), a switch's knob is
  navy when on (white on blue was 2.6:1), and a danger button's hover is bad/20 (bad/25 was 4.2:1 on a surface).
- **A top bar on the tab screens** (Today, Bookings, Salon, You and a kirana's tabs; `src/components/AppHeader.tsx`):
  the logo with PARTNER (in the reader's language) under it (tapping it opens the first tab (Today, or a kirana's
  counter)), and the language (globe and a short name), Help (a round "?", the word read out), the bell and the
  person's initial (a shortcut to You). They moved there from Today's own row. The bottom bar is solid with the active
  tab bold and underlined; inner screens keep `Page`'s back + title + Help bar, now solid with a shadow. On the tab
  screens `Page` shows its title as a heading (`InTabShell`).
- **App icon and start screen:** `public/icon.svg` and the PNGs, the Android launcher icons (round, square and the
  adaptive foreground on #0a1f44), the start screens (the mark a quarter of the width on navy) and the notification
  icon, all from the brand artwork (`scripts/brand/`, `npm run icons` and `npm run android-icons`). The manifest,
  `theme-color`, Capacitor's background and the Android colours are #0a1f44. `android/native-level` is 3: the new
  icons come with the new APK. Screen updates built at level 3 reach only apps at level 3 (the backend's AppUpdates),
  so a phone on an older APK keeps the old screens until it installs the new one from the Play Store. There are no
  public installs yet, so that is fine for this round.
- **The support number is +91 63016 47629** (`BUSINESS.phone`): every call and WhatsApp link and the offline page.
- **Offline page:** the new colours, an orange "Try again"; the service worker's store is `offline-v5` (with the
  logo), and `offline-v4` is dropped when the new version takes over.
- **Under load:** no new requests. The logo is one static file the browser and the service worker cache.
- **One orange button per screen** (the panel's review): the tips' Next, Back to today, both answers to "Do you cut
  hair here yourself?" and the setup checklist's buttons are secondary.
- **The main button disabled is grey** (`bg-raised text-muted border-line`, not a faded orange); while busy it stays
  orange with its spinner (`aria-busy`), and a tap or Enter is ignored. Other buttons are disabled while busy, as
  before.
- **The top bar, lighter:** Help and the bell without borders (the bell an outline icon, no emoji), the language as
  the globe with its short name beside it, Help's word shown from 390 px, the initial in a solid blue circle (ringed
  on its own screen; an emoji or any script kept whole). The logo link is 44 px high. The bottom bar's tabs have
  outline icons.
- **Placeholders** at 75% of the muted colour (4.8:1); a switch that is off has a raised track with the edge border;
  the current registration step is ringed.
- **Offline page:** the logo (kept by the service worker) and a full-width Try again (up to 320 px, 48 px high).
- **A brighter blue at the end of the C's gradient (the owner's decision):** `cz-b` now runs #3d9bff to #2b7be0
  (was #1c63c4); nothing else in the artwork changes. `public/brand/logo-on-dark.svg`, `public/icon.svg` and
  `scripts/brand/` carry it (the same as svgo of the changed source; renders checked at 32 and 64 px), and the
  PWA, launcher, adaptive and start-screen PNGs are made again by `npm run icons` and `npm run android-icons`.
  The service worker's store is `offline-v6`, so installed apps keep the new logo; `offline-v5` is dropped.
- **Design review fixes:** dates are shown and typed as dd/mm/yyyy in every language (`DateInput`, with the
  phone's picker behind a calendar button) and `color-scheme: dark` draws the time pickers for navy; Today's
  tips fold to one line, "Too busy?" and the barbers' hours go under the bookings, and the language card shows
  once only, so + Walk-in and the first bookings fit a 360 × 640 screen (e2e guard); one orange button per
  screen (Take photo, Record video and "Turn on booking alerts" secondary); the remove-shift ✕ inside the card, under the times;
  the map never draws over a sheet; icons never shrink; a disabled button is grey at 60% with a not-allowed
  cursor; the service pictures inline before the services; inner screens show the "? Help" pill from 390 px.
- **Rows that open a screen** (`LinkRow`: You, the Salon tab) wrap long words and keep a gap before the "›"; Today's
  day line wraps "pretty", and the Telugu next-booking line keeps "Ravi తో" together (a non-breaking space).
- **Native review of this round's translations:** Kannada "{history} ನಲ್ಲಿ" (not "ಯಲ್ಲಿ", which can't stand apart) in
  the Bookings hint; Marathi "Keep {name}" is "{name} भाषाच ठेवा" (a lone "च" read as a broken word). A test keeps both out.
- **Icons:** the adaptive foreground at 56% (inside the safe zone), and at 48 px the globe lighter and a little
  thicker. The logo and `public/icon.svg` are rounded to whole numbers by svgo (renders checked the same at 32, 64 and
  256 px).
- **Words (the owner's decisions, in all six languages; a native speaker checks them later):**
  - Contact: the grievance officer can be written to or called (the support number, as a phone link).
  - The privacy policy lists OpenStreetMap, for map pictures (the map area you look at), and Meta (WhatsApp)
    (`shareWhatsApp`): chats with support on WhatsApp pass through Meta and our WhatsApp provider (360dialog), are kept
    in the WhatsApp Business app on the support phone, and Meta may process them outside India. What we collect
    (`collectWork`) now says messages to support come "in the app or on WhatsApp", and the account-deletion text
    (`keepClose`) says support messages stay on the ticket without the name, number or email. Brand names stay in Latin
    script with no case ending (the word for "company" carries it). It is dated 11 December 2026
    (`BUSINESS.policiesUpdated`; the backend's version too, in its own PR): everyone agrees again once.
- **A filled-in value never runs into the next word:** names, phone numbers, dates and other values are followed
  by a space before a Telugu, Kannada, Hindi or Marathi word ("Ravi తో", not "Raviతో"); a unit test scans every
  i18n file.
- **A time never runs into the next word:** in Telugu and Kannada a space now follows "4:30 PM" before కి / ಕ್ಕೆ
  (walk-ins and the day's texts); a unit test checks every language.
- **The language card** says "Tap 🌐 at the top any time.", and You no longer repeats the language button at its top.
- **The bell's count** is read every minute only while the app is in view (one query for the whole app).
- **Two oranges that look different, as the two blues do, and where each goes:** `accent` is now the light orange
  (peach) **#ffbe7b** (was #ff9a1a, which looked the same as the main button's #f58a07: 1.16:1, now 1.51:1). The main
  button stays `action` #f58a07, the only main-orange fill on a screen; pressed stays `action-deep` #e36a00. Peach is
  for good news only: offer prices, "% off", stars, "New reply", the unread badge and the Help dot (9.98:1 on navy,
  7.97 on raised). No orange alpha tints (over navy they mix to a muddy grey): unread messages are `bg-surface` with
  `border-accent/45` and a 4 px solid peach strip on the left. The bell's badge is 18 px, peach with navy text. Audit
  fixes, so a screen never has two orange buttons: on Today, "Add my salon to Google", "Share my salon" and a
  hand-over request's "Accept" are secondary beside "+ Walk-in" (Accept stays orange on Start and Home); on the
  address step, "Save and continue" is secondary until there is a pin ("Use my location" is the orange one); on Start
  and the not-yet-live Home, "Register my salon" and "Check again" step back while a hand-over request or invitation
  shows (its Accept is the orange one; the hand-over's only if no invitation; with several, only the first one's).
  At the kirana counter (the owner's choice), "Cash" and "UPI" are the main-orange pair (`data-orange-pair`, counted once; still one sale per double
  tap) and "Scan" is outlined, like "Khata". The drawn kirana photo guides keep the main orange as a drawing colour
  (the documented exception: pictures, never tapped). `src/theme.test.ts` enforces the rules (no orange tints in any
  form or in CSS, action only as a main-button fill or in the guides, peach never a button, a large fill or behind
  light text; no raw orange hex in a utility or an inline style, alpha forms too); `e2e/helpers.ts` checks the screen every e2e test ends on, and
  `e2e/orange-placement.spec.ts` / `e2e/kirana-orange-placement.spec.ts` check each screen the rules name (one
  main-orange action at most, no large peach fill, navy text on peach).

### Unreleased — run by Clozest Network Private Limited

- **The operator is now the company:** every public page says "Clozest is operated by Clozest Network Private
  Limited." (was "Premanshu Jha, a sole proprietor"). The Terms are an agreement with Clozest Network Private Limited,
  which runs Clozest; the privacy policy names it as the data fiduciary. In all six languages the company name stays
  in Latin script and never takes a case ending: the word for "company" (कंपनी, సంస్థ, நிறுவனம், ಸಂಸ್ಥೆ) carries it.
- **Who we are, from the Certificate of Incorporation:** CIN U62099TS2026PTC226997 (incorporated 2 December 2026) and
  the registered office, on Contact, in the Terms and in the privacy policy (`BUSINESS.cin`,
  `BUSINESS.registeredOffice`: fix the address there only). Contact keeps the Yapral address, now labelled
  "Contact address".
- **The privacy policy says** that data collected earlier, when Clozest was run by Premanshu Jha as a sole
  proprietor, is now held by the company under the same policy.
- **The grievance officer stays a named person** (the IT Rules ask for one): Contact says "write to Premanshu Jha,
  Director, at ...", with the role in the reader's language (`BUSINESS.grievanceOfficer`), and that a complaint is
  acknowledged within 24 hours and resolved within 15 days.
- **Privacy policy dated 9 December 2026:** the data fiduciary changed, so `BUSINESS.policiesUpdated` and the
  backend's `app.policy.partner-version` are 2026-12-09, and everyone agrees again once.
- **Razorpay:** this is the site registered with Razorpay. The company needs a new Razorpay account, with company
  KYC; then its new keys, webhook secret and plan id go on Railway, and salons set up AutoPay again.
- **Deploy order:**
  1. the apps and the static websites first;
  2. wait until most phones run the new screens (admin, App versions);
  3. the backend last, off-peak (it then asks everyone to agree to the 9 December policy).

### Unreleased — the test APK's debug key from a secret

- **The test APK's key is the `ANDROID_DEBUG_KEYSTORE_BASE64` secret** (CI writes it to `~/.android/debug.keystore`;
  the same key in both app repos), no longer only GitHub's cache, which drops it after 7 days unused. The key no
  longer changes by itself, so the static sites' `assetlinks.json` can name its fingerprint (CI prints it: "The test
  APK's key fingerprint"). Without the secret, CI uses the cache as before.
- **One uninstall, once:** the first test APK with this key doesn't install over one signed with the cache's key.
  Uninstall Clozest Partner first (testers do this anyway for the app's own address).

### Unreleased — the app's own address

A native change (native level 2): reaches phones only as a new app (a new test APK, later the Play Store), never as
a screen update. Before installing it: add `https://partner-app.clozest.in` to the backend's `CORS_ALLOWED_ORIGINS`
and the R2 bucket's CORS policy, check the Turnstile widget's hostnames, and register it with Razorpay (a page there,
reviewed by Razorpay; days ahead): the backend's README, "Cloudflare in front of the API", step 2. Paying in the app
needs Google Play's choice screen, so the live payment test waits for a Play testing track. Testers: finish any open
kirana bill and send unsent help messages first (both are kept only on the phone), then uninstall the old test APK
and install the new one; an app updated over one from before this change starts signed out with its saved data gone.

- **The Play Store app has its own address, `partner-app.clozest.in`,** instead of sharing partner.clozest.in with the
  website, which is now a separate static page. Only the app's screens use it; nobody types or sees it.
- **In the app, a first-time visitor goes from the language straight to Sign in:** helpers and barbers never see the
  salon's price page first.
- **Invites say where to get the app:** "Now tell them", the WhatsApp invite and the kirana helper's invite said
  "open partner.clozest.in" to sign in, which the static website can't do; they now say to install the Clozest
  Partner app and get it from partner.clozest.in, in all six languages (native-speaker check pending). The kirana
  invite named the page's own address (`window.location.origin`): now partner.clozest.in.
- **Location off, in the app:** the steps said to tap the browser's address bar, which the app doesn't have; the app
  now shows Android's own steps (long-press the Clozest Partner icon → App info, or Settings › Apps → Permissions →
  Location → "Allow only while using the app", with "Use precise location" on), in all six languages.
- **Privacy policy dated 4 December 2026:** Cloudflare's network protection is named among the services (every request
  to our servers passes through it), and a line that some services process data outside India (our servers are in
  Singapore), in all six languages (native-speaker check pending); everyone agrees again once.
  Deploy the backend (which asks for this version) together with the new test APKs, so nobody agrees to the new version
  while an old APK still shows the 3 December text.
- Links to partner.clozest.in open in the app once the static site serves `assetlinks.json` with the app's signing
  fingerprints (the test APK's debug key too).

### Unreleased — privacy (DPDP)

Needs the backend's privacy round (`consentNeeded` and `policyVersion` on the user, `POST /auth/me/consent`, closing a
salon removing its personal details); with an older backend nobody is asked and everything else works as before.
Words in all six languages (native-speaker check pending for the new lines).

- **Agreeing to the privacy policy, 18 or over,** before using the app: a new account right after the code, everyone
  again when the policy changes (see Flows). The sign-in screen says who Clozest is for, with the policy linked.
- **The privacy policy rewritten and translated** into Hindi, Telugu, Marathi, Tamil and Kannada: Firebase, Google
  Play and Anthropic (reading a trade licence's dates) added to the services; a customer's number is seen only until
  the booking is over; closing a salon removes the owner's name, the address, documents, photos, video and the staff's
  names and photos at once; a locked, encrypted copy is kept for one year as DPDP rule 8(3) requires, then erased; a
  one-year security log; 18 or over; what happens after a data breach; withdrawing consent by deleting the account;
  changes asked again.
- **Policies dated 3 December 2026**; the address corrected to G.K. Habitat Royale, Yapral, 500087.

### Unreleased — seeing everything: prices, barbers, old days, every message and product

Needs the backend's round for "Mark all read" (`upTo`), Running out pages and older stock changes; with an older
backend "Mark all read" marks everything and those two lists show their first page. Words in all six languages
(native-speaker check pending for the new lines).

- **Offer prices on bookings** (changed since, see Unreleased): a booking made at the salon's offer shows the full price struck through, the offer
  price and "offer price", on the card and in the sheet (`day/PriceLine.tsx`), so nobody charges the full price.
- **The price always shows:** the services take at most two lines and the price has its own line.
- **Coming up and History name the barber** (from the barbers list).
- **History keeps its tab and days** in the address (`?tab=history&from=&to=`): Back from a booking lands on them.
- **Old bookings open on their own day:** the board goes back 3 years (as far as History), so a booking or message
  older than 31 days is shown, never today with "moved or cancelled".
- **One busy day over 1,000 appointments** in History: "Open this day on Today to see them all".
- **Mark all read** marks every message up to the newest on screen (older pages too, any number; was: only the ids
  loaded, which failed past 100); a message that came after stays unread; a failed mark says so.
- **Messages stay on screen** when "Show older" or a refresh fails, with a note.
- **Lists that stop** (300 messages, 30 requests, 100 offers): "Need an older one? Write to us".
- **Shown in full:** long service and helper names; "{count} available" instead of "on offer" (en, te, kn).
- **"Done (at booked prices)"** under History (was "at list prices"; the total is what each was booked at).
- **Kirana** (behind the switch): "Show more" failures say so; counter search says when more match and never says
  "Nothing called …" while a later page may hold it (it reads on once, stops on a failure, and Try again reads that
  page); a failed barcode-link search shows the error; every "later" barcode can be shown; a list line can be matched
  to any of the shop's products ("Another of my products…", each with its price); Running out and a product's stock
  changes page with Show more (Show more works again after a failure); Hindi for "Shops & Establishments".
- `docs/scenarios.md` and `docs/scenarios-kirana.md`: stale rows corrected; rows R.1–R.14 and kirana R.1–R.9.

### Unreleased — walk-ins kept for later: no SMS; Google card with the salon's address

- **Get found on Google Maps too** shows the salon's name and address as on Clozest, each with a Copy button, and the
  city and PIN to type, so the owner pastes them on Google's page instead of typing from memory (a different address
  there would send Google's users elsewhere).

The salon tells the walk-in customer the kept time; the screen no longer asks for the customer's mobile number and
nothing is sent (the owner can say it face to face, and it saves an SMS per walk-in). Goes with the backend's
matching change (`walkin-no-sms`): merge this app first (it never sends a number), then the backend. No new APK needed.

### Unreleased — explaining the day: what to expect, walk-ins, the day at a glance

Needs the backend's round (new endpoints: `/salon/summaries`, `/salon/walk-ins/texts`, `/shops/me/google-listing`,
and `startAt`/`phone` on a walk-in): deploy the backend first. No new APK needed. Words in all six languages.

- **What to expect** (the tips on Today, `guide/Tips.tsx`): six short picture tips per role. Owner and helpers: your
  salon is live (with Share), how a booking reaches you (with the alerts switch), walk-ins, Start with the code,
  changing a booking, too busy. Barbers: the same for their own column, and breaks.
- **Walk-ins explained** on the button ("+ Walk-in · Customer at the door") and on the screen ("For a customer at
  your door without a booking"). A busy barber with a free time later today can be picked: "Keep 3:30 PM with Raju"
  keeps that time for the customer (no SMS since 2026-11-30: the salon tells them the time). The tip names the
  barbers free now.
- **Today at a glance** (`day/DayGlance.tsx`): "2 bookings still to come today · next at 12:00 PM with Raju"; from
  6 pm also tomorrow's, with See tomorrow. "Booking alerts: on" or "off, you may miss bookings · Turn on". On a slow
  day before 6 pm: "Few bookings today? Share my salon" (Not today hides it for the day).
- **Get found on Google Maps too**: the owner's card when Google has no such salon near its pin, three steps and
  "Add my salon to Google" (Google's free page), then "I've added it" or "Not now".
- **Morning and evening messages**: 8 am today's bookings, 8 pm tomorrow's; switches in You → Booking messages.
- **More is now "You"** in English (प्रोफ़ाइल and the like in the other languages, where a pronoun would read as part
  of the sentence), holding only rare personal things (language, alerts, help, sign out, Messages, and a pointer to
  the Salon tab); everyday things are on Today and Salon. Every text that pointed to More now names it.
- **One thing at a time on Today**: the language, the tips and the setup card come first; then the alerts line and at
  most one growth card (Google's, else the slow-day share, only when at most 2 are booked, 8 am to 6 pm).

### Unreleased — the language first, and "Before you start"

No backend change, no new APK needed (nothing native changed). The words are in all six languages.

- **The language comes first.** On a phone where no language was ever chosen, the app opens on "Choose your
  language" (`i18n/LanguageFirst.tsx`, route `/language`), before About, sign-in and recover: one big button per
  language, each in its own script with its English name under it. On a phone set to a language the app has, the
  question is in it and that language is first, worked out once from the phone's setting so the buttons never move
  when its words arrive. One tap downloads it, keeps it on the phone and goes on (to About on a fresh visit, to
  sign-in or the link opened, with its notices). A slow download never holds the screen: another tap (English) takes
  over. A language that can't download says so in that language and in English. Phones with a language already
  chosen never see it.
- **The account's own language wins at sign-in.** A language picked while signed out (the first screen, Change) is
  the phone's: an account that already has one keeps it (a helper setting the phone up, or the last person on a shared
  phone, doesn't change it); an account with none gets the pick. A change while signed in is the account's.
- **Sign-in shows "🌐 Language: हिन्दी · बदलें (Change)"** (`LanguageLine`) instead of the six buttons; Change opens
  the language screen with Back, and coming back keeps the number typed and the "number probably changed" notice.
- **The language one tap away on Today**: "🌐 हिन्दी" beside Help and the bell (`LanguageButton stacked`), for owners,
  helpers and barbers alike, besides Home, More and every registration step.
- **"Before you start"** (`features/shop/RegisterReady.tsx`, route `/register/ready`) between Start (or "What do you
  run?" with the kirana switch on) and step 1, worded for the kind picked: about 10 minutes, each step saved when it
  is finished; be inside the salon (or kirana shop), the owner's photo, the front with its board and the 15–45 second
  video, and the papers to keep handy (a salon's trade licence, which can be added later; a kirana's food licence
  (FSSAI) if it sells food, the UPI ID on its PhonePe or GPay QR, a trade licence if it has one). "I'm at my salon.
  Let's start" goes on and isn't asked again (`adp.registerReady`, per person, held for the visit when the phone can't
  keep it, forgotten on sign-out and when the shop is saved): Start's button, a link to step 1 or changing the kind
  go straight to step 1. "I'm not at my salon now" says to come back from "Register my salon" with nothing lost. A
  saved draft never asks.
- **Step 1, by "Use my location":** "Stand inside your salon, then tap “Use my location”." (until a location is
  taken). A GPS location farther from the address found than its precision allows (300 m for an exact address, 700 m
  for a street, 2 km for an area) plus the phone's own accuracy asks "Your phone is 900 m from the address you
  typed. Are you inside your salon?", with "Yes, I'm inside. Keep it" and "Take my location again" right there. It
  goes away once answered, when the pin is dragged, or when the address is edited or searched again without a match.

### Unreleased — kirana by branch

No backend change, no new APK needed (nothing native changed). See [Kirana switch](#kirana-switch).

- **A "Kirana test build" label** at the bottom left of a kirana test build, so it is plain which app is on the
  phone (`components/TestBuildMark.tsx`, `KIRANA_TEST_BUILD` in `lib/config.ts`; never in the website or a release).
- **The same debug key for every test APK** (GitHub's cache): a newer test APK installs over the last without
  uninstalling. One uninstall is needed once, for an APK from before this change.
- **The native level check skips a force-pushed branch's old commit** (it isn't in the clone) instead of failing the
  build; the PR's own check still compares with its target.
- **Kirana test APKs from kirana branches.** The android job turns kirana on for a branch named `kirana…` (a push to
  it, which now runs CI, or a PR from it), whatever the GitHub variable says. Such a build is a kirana test build:
  built without the screen-update key (main's screens never replace it), no Play Store bundle, never sent to phones,
  and its artifact is `clozest-partner-android-kirana-test`.
- **`main` stays kirana off** until the GitHub variable `VITE_KIRANA_ENABLED` is `true` (the launch switch), so kirana
  work can be merged into `main` and stay hidden. The rule is `scripts/kirana-build.mjs`, tested with the workflow's
  guards in `src/lib/kiranaBuild.test.ts`.

### Unreleased — never stuck (usability round)

No backend change needed. Fixes the salon side's usability audit (26 findings) and the shared help part of the kirana
audit. Every new text is in all six languages (Hindi, Telugu, Kannada, Tamil and Marathi to be checked by native
speakers).

- **Call us and WhatsApp us, for everyone.** Big buttons at the top of Need help (signed out or without a verified
  email too), on the crash screen, "Please update the app", the old-WebView screen, the offline page, the email and
  name steps, the code step ("No SMS?"), Contact, a suspended salon's banner, "What happens next" while waiting for the
  visit, the "Sent" screen and the top of the Write to us form itself. The WhatsApp message is typed in (the screen, the shop code). One number, in
  `lib/business.ts` (`CALL_US`, `whatsappUs`); WhatsApp opens in a new tab on the website and as a plain link in the app.
- **Writing to us still needs a verified email**, and now says so: "Add my email" in one tap, back to the form after.
  `/help` is open to everyone (no bounce back to the email step); My requests is not asked for until signed in. Only
  the name missing: it says the name. The registering and joining answers show without an email too.
- **Messages open their screen.** "Pay your subscription", fix-it, licence, address and photos messages open
  `/subscription`, `/setup…`, `/register/photos` from Messages, web push and the app's push (one list,
  `lib/messageLinks.ts`; `sw.js` keeps a copy, checked by a test). Shop news opens More. With the kirana switch on, a
  kirana's licence messages open its licences, `/kirana/online` the licences or the UPI ID, an online order Bills, and
  a fix asked for (`/setup`, opened as `/setup?fix=1`) More. A message with no screen (in Messages, or a push: `/?message=<title>`) opens the
  home screen saying "That message is about: …" (`components/ArrivedNote.tsx`, shared with the kirana counter).
  Messages opened from More go back to More.
- **Never a dead end.** The crash screen: Open More, Write to us (what happened filled in), Call us. Not found: "Tell us
  which link you opened". A screen the role can't open: Today says "Only the owner can open that screen. Ask …". A
  failed save shows "Still not working? Write to us" with its words (`ErrorBanner`). Walk-in with no services: "Add
  your services" for the owner; "Set who does which service". A booking's Help is at the top of the sheet in every
  step, and a barber is told who can start without the code. The start-code refusal names the button.
- **Staff and sign-up.** Helpers and barbers waiting for approval can leave the salon (also under another salon's
  invitation or hand-over when More can't open yet: the sheet says leaving signs you out, and signing in again opens
  the invitation). One leave per tap. The email and name steps have "Sign out and start again". Signing out also
  forgets the kirana setup's typing in this tab, the khata sheet to reopen and the screen before More.
- **Sheets:** every sheet's Help asks first when anything in the sheet was changed since it opened, and does nothing
  while a save is on its way.
- **Language beside Help** on registration, Start, the wait for approval, the email and name steps and Need help.
- **Invitations.** After inviting: "install the Clozest Partner app and sign in with +91 …" and "Send on WhatsApp";
  the words say "Clozest Partner app" (not the customers' Clozest). Team (helpers) is on the Salon tab, and Team links
  to the barbers.
- **Help answers before the salon is live:** registering (video, trade licence, pin, after submit, sent back) and
  joining (where the invitation is, wrong salon, owner not on Clozest yet). A photo is enough to write: one tap adds
  "Please look at the file I sent." (the backend still needs 10 characters).
- **Registration's bottom "Need help?" link is gone**: the top Help asks first while an upload is running.
- **Kirana (shared help code only):** Help and the error's "Write to us" now show on a kirana's screens too, about that
  screen (Counter, Bills, Setting up products, …); More's help card is right under the shop card, about the screen
  before More; nine "How do I…?" answers for a kirana (setup, products, stock, helper, licences, no barcode, UPI,
  returns, khata limit). The crash screen and the offline page say "shop".
- **The update screens** no longer offer "use the website meanwhile" (inside the app it opened the same screens).
- **Under load:** nothing new is polled; Need help and Call us ask the backend for nothing more (the shop and My
  requests come from the same cached reads, and not at all signed out); the offline page is cached (`offline-v4`).

### Unreleased — Kirana: product setup and guidance

Kirana switch on only (`VITE_KIRANA_ENABLED`); the salon app is unchanged. Needs the backend's product setup (V76–V82,
already on `main`): **deploy together**, since a submitted kirana gets its field visit only after
`POST /kirana/setup/finish`.

- **Product setup after Submit** (`/kirana/setup`, `src/features/kirana/Setup.tsx`, `src/api/kiranaSetup.ts`): the
  counter's top card shows the next step as one big button with progress (F-02): photograph the pages of the shop's list
  (read by AI), check each line one at a time ("Line 37 of 412", "375 left"; add with its count, or skip; skipped lines
  can be brought back), count products with no count, photograph products with no picture (with the size to show, the
  side after "can't see the size"), then **"I've added all my products"** (owner; helpers are told to ask the owner),
  which books the visit. Everything is saved as decided, so it goes on from where it was left on any phone; every send
  is safe to repeat (clientRefs kept until answered). Refusals say why with the fix one tap away. Polling only while a
  page is read (8 s) or photos are checked (20 s); lines read 20 at a time.
- **Good/bad drawings before a photo or paper** (F-08, `Guides.tsx`, inline SVG): list pages, packs, loose goods, face,
  shop front, video, FSSAI certificate ("not the payment receipt" now above the upload), shop licence.
- **Texts no longer promise a call before setup is finished** (F-01): review, Submit sheet, approval bar.
- **Fixes from the kirana audit:** Add a product stays on the form for the next one (F-06) and asks before leaving with
  typing (F-21); scanner: aim hint, "Try the camera again", "Type the digits instead" (F-07, F-22); review lists every
  gap as a link, Licences' gap scrolls to it (F-09); raising a khata limit returns to the bill with its sheet (F-10);
  unknown barcode: "Bill it now, add the product later" (listed on Products) and a short add form in the scanner (F-11);
  removing a product or barcode asks first (F-12); helpers get "Ask the owner on WhatsApp" (F-13); Day goes back where it
  came from (F-15); the setup card replaces the hideable waiting card (F-16); Today card Try again (F-18) and a
  full-width button (F-23); a helper's first-time hint (F-20); empty Products has buttons (F-02).
- **Languages:** every new text in English, Hindi, Telugu, Marathi, Tamil and Kannada (`kiranaSetup.json`; native-speaker
  check pending).
- **After the independent reviews:**
  - The counter has a one-line strip ("Continue setting up · 37 left ›"), so Scan stays on the first screen. The full card is on the setup page.
  - The strip never polls. The setup screens back off (8 s/20 s → 1 min → 5 min) and stop after 30 min.
  - No refetch loops when another phone checked or counted meanwhile.
  - A corrected count after a lost answer is saved as the new number, and a line already added is said so.
  - Counts are checked by the product's own unit.
  - The same photo is never sent as two pages, and a recount retake stays a recount.
  - Back asks first during a photo upload.
  - Failed sends get the shared "Write to us"; the setup's error state has Call us / WhatsApp us.
  - "Ask the owner" is a plain link in the app and names the Clozest Partner app.
  - The counter says why it opened.
  - Sign-out forgets the setup's typing and pending sends.
  - A failed guide download no longer breaks the photos step.
- **Not in this round:** F-14 (needs bills search on the backend), F-17 (tab icons through the svg-icon process),
  F-03/F-04/F-05/F-19 (shared help code, another engineer).

### Unreleased — analytics

Needs apni-dukan-backend's analytics round first (V93: the backend must allow the `X-Clozest-Client` header, or the
browser refuses the website's calls). Nothing changes on screen.

- **Every call says which app it is** (`X-Clozest-Client: partner-app` or `partner-web`, `src/api/client.ts`), so the
  super admin's Analytics counts people using the Play Store app and the website (once a day each; only counts are kept).
- **The first update check of the day says so** (`first=true`), for the Analytics' App versions.
- **Screen updates arrive sooner:** a check every 10 minutes while the app is open, and new screens switched in when
  the app comes back after 5 minutes away (same screen).
- **"A fix for the app is ready" [Later] [Restart]** for a release marked urgent (on the admin website, or a PR titled
  `[urgent] …`), in all six languages (Hindi, Telugu, Kannada, Tamil and Marathi to be checked by native speakers).
- **CI:** the `android` job builds the app with the GitHub variable `VITE_KIRANA_ENABLED` (unset: off), like the website.

### Unreleased — app updates

Needs apni-dukan-backend's app updates round (V92: `GET /app-updates/partner`, the releases CI sends) and the admin
app's App releases page. The website is unchanged.

- **The app updates its own screens:** each merge to `main` reaches phones the next time they open the app, without a
  Play Store release (signed with our key; never in the middle of something; a release that fails to start goes back
  by itself; the super admin can pull one back). See [App updates](#app-updates-screen-updates-and-the-update-prompt).
- **"Please update the app to continue"** when this version is older than the oldest one allowed, with Google Play's
  update in one tap.
- **A banner when Google Play has a newer version:** Update downloads it while the app is used, then Restart.
- **CI:** `android/native-level` must go up with any change to the app's native part (checked on every PR); after a
  merge, the screens are sent as an update.

### Unreleased — the Play Store app (Android)

Needs apni-dukan-backend's round (V89: `POST/DELETE /me/push-devices`, `appPush` in `GET /push/public-key`; V90: paying in the app) for
notifications in the app; the website works with the old backend too.

- **An Android app for the Play Store** from the same code (Capacitor, `android/`), built by CI as a test APK on every
  run and as a signed Play Store bundle once the upload key is set. See [The Play Store app](#the-play-store-app-android).
- **Notifications in the app through Firebase**, with the same switch, prompt and setup step as on the website; a tap
  opens the screen the website's would.
- **Paying in the app** once the free or paid time is over, through Google's choice screen (user choice billing):
  Razorpay (the same checkout, reported to Google) or Google Play (no free trial there). A Google Play payment is never
  lost: pending, unconfirmed and "already owned" purchases are confirmed, never paid twice. Until Google Play is set up
  on the server, the app says paying from the app isn't open yet, with Ask us. The website still opens Razorpay
  straight away.
- **Sharing in the app** uses Android's share sheet for the link and the poster, plus Save to phone (to print).
- **The phone's Back button** closes a sheet, goes back (asking first when something typed isn't saved), or puts the
  app in the background.
- **Notifications blocked:** Open settings goes straight there. An old Android System WebView gets one screen asking
  for its update.
- The website is unchanged: same notifications, service worker, Pay button and sharing.

### Unreleased — the app guides itself

The reply dot reads `lastReplyAt` from `GET /helpdesk/tickets` (apni-dukan-backend, this round); an older backend
without it still works (a WAITING request counts as replied). The customer app's salon search uses the backend's new
`q` (apni-dukan-backend V85).

- **Help on every screen** (beside the bell on Today), with a dot when support replied; signed out it opens Contact.
- **The help page answers first:** Write to us, My requests with counts, about 30 searchable how-to answers by role
  with "Take me there" and "Show the app tips again". Help opened from a screen fills in what it is about, and a
  draft someone typed is never replaced. Screens' own "Write to us" links open the form directly.
- **Errors offer support:** "Still not working? Write to us" under every error, the error filled in.
- **More:** Need help right under the salon card; Services and prices, Opening hours and Barbers linked there too.
- **Get your salon ready** on Today: needed and good-to-do steps, progress, the exact barber still missing services
  or hours (needed until one barber can be booked, then good to do), skips that can be brought back; the old "Before
  customers can book" list is replaced. Its screens come back to Today; the Salon tab's and More's come back there.
- **Nothing typed is lost to Help:** screens with a form ask before leaving; form sheets have their own Help.
- **First-time tips** on Today per role, and one-line hints on the main screens.
- **Share your salon:** WhatsApp, share sheet, copy link, and a printable QR poster, with what customers will see in
  every state.

### Unreleased — kirana switch

- **One app branch.** The kirana partner app is merged into `main` behind the [kirana switch](#kirana-switch)
  (`VITE_KIRANA_ENABLED`, off by default; it must match the backend's `KIRANA_ENABLED`). Off, the app is the salon app
  as in 0.29.0, and the kirana screens are separate downloads salon partners never fetch (the main download is
  about 30% smaller than with them in it). No more `kirana-partner` branch.
- **The kiranas' words only with the switch on.** The kirana texts, codes and backend messages are their own downloads
  (`kirana*.json`, now also `kiranaErrors.json` and `kiranaServer.json` out of `error.json` and `server.json`), fetched
  only with the switch on: off, the English words in the main download are about 14 KB smaller (gzip) and each other
  language's download about 19 KB (Hindi 62 → 43 KB).

### Kirana branch — 2026-11-20, languages (not released; `kirana-partner` only)

No backend change is needed.

- **The kirana-only screens in Hindi, Telugu, Marathi, Tamil and Kannada** as well as English: the counter, bills and
  the day, products and stock, the khata, the scanner, kirana registration, Licences and the UPI ID (about 600 texts
  per language), and about 200 more of the backend's kirana messages (see Languages).
- **Kirana errors in the person's language:** the exact message first, then, outside English, the code's words with
  the details filled in (about 60 kirana codes; amounts in paise shown in rupees), else the backend's English. In
  English the backend's own sentence is always shown.
- **Quick reasons saved in English** (a bill cancelled, items brought back) and shown in each person's language;
  typed reasons stay as typed.
- Pieces counted the language's way; the FSSAI check's reasons in the person's language; the khata's WhatsApp
  reminder in the app's language; numbers no longer grouped (1200, not 1,200); a scanner whose reader couldn't
  download says so.

### 0.29.0 — 2026-11-20

Uses the backend with V83–V84 (each user's language, the field team's fixed reasons); deploy the backend first, and
this app before the admin app (the team's fixed reasons need this app to show them). On an older backend nothing
breaks: the language stays on the phone and reasons show as the team's words.

- **About and Contact in every language**, with the language choice at the top of About for first-time visitors.
  Terms, Privacy, Refunds and Delivery stay in English (the text that applies); in another language their title is translated and a
  line at the top says so.
- **The language is the account's**, saved on it (`PATCH /auth/me {"language"}`): push and inbox messages come in it.
  Each account on a shared phone gets its own back at sign-in; the sign-in screen keeps the phone's last one. Sent once,
  never in a storm; a failed send goes again at the next start (see Languages).
- **First open in the phone's language** when the app has it; signing in with it on screen keeps it. The once-only box
  for people signed in before offers "Keep <name>" for the language showing.
- **No English flash:** the chosen language's texts are kept on the phone and shown at once on a cold start, then
  refreshed. The offline page speaks the saved language.
- **After choosing a language**, a short line in the new language says where to change it again (More → Language);
  a "Language: <name>" button with a globe at the top of More leads to the picker.
- **The field team's reasons** (send back, fix asked on a re-check, address declined) as a list of what to fix in the
  reader's language, each with a **Fix ›** link to its page (in a sent-back registration, each step shows its own first),
  then the team's note. A declined address request is the form's starting point.
- **Service names from the service list in the reader's script** wherever services show (cards, setup, walk-in,
  offers, salon info), and **each booking card shows its services' pictures** (Today and Bookings).
- **Old messages** in the inbox show their type's title in the reader's language; titles for the subscription
  messages added.
- Smaller fixes: short status pills that never wrap (the name wraps), long pills (an invited barber's phone, "Ended
  early") may take a second line; registration step labels fit 360px; the Ratings summary's tags translated; licence
  dates with the app's month words; minutes in each language's short form; the Pause sheet's dismiss is "Back" (not
  "Cancel"); offer times in 12-hour form; Turnstile in Hindi for Hindi, with a line when it is in English; one line
  before Pay saying Razorpay's screen is in English, and our words for a failed payment; the local word in brackets
  next to the phone's English menu names; Hindi "अधिक" for More and no stray space before "।"; no number grouping.

### 0.28.0 — 2026-11-19

- **Languages:** the whole app in Hindi, Telugu, Marathi, Tamil and Kannada as well as English, chosen on the
  sign-in screen, in a one-time offer to everyone signed in, and under More → Language (see Languages above). About
  1,530 texts per language, and about 250 of the backend's fixed messages. Messages with names or numbers in them,
  and push notifications, stay in English for now. No backend change is needed.
- A field's reason is no longer compared with English text to recognise "your own number" (hand-over): the
  backend's field detail is checked directly, so it works in every language.

### Kirana branch — 2026-11-20 (not released; `kirana-partner` only)

- `main`'s languages (0.28.0) merged in. The screens both branches had changed (start, registration, Home, Profile,
  the shop video and licence, the re-check notice, the tabs) keep the salon's translated words and get their own
  kirana words (about 70 new texts, in all six languages), chosen by the shop's kind. The kirana-only screens
  (counter, bills, products, khata, kirana registration) are still in English: they follow in the next round.

### Kirana branch — 2026-11-18 (not released; `kirana-partner` only)

Needs the backend's `kirana` branch with `PUT /shops/me/type`, `PUT /kirana/settings/sells-food`, a kirana's video
and licence, and V74–V75 (backend PR #71); deploy the backend first.

- **"What do you run?"**: Start now says "I own a shop", and the first question is Kirana / general store or Salon /
  barber shop. Every registration step shows the kind with **Change**, any time before Submit. Changing asks first and
  says what stays (photos, video, a trade licence, checked again for the new kind) and what goes (a Shops and
  Establishments certificate, a kirana's only, when changing to a salon). A UPI ID or food answer stays saved in case
  they change back. Locked after Submit, and for good once the shop was approved.
- **Kirana registration, five steps**: Details (a shop's words, optional GSTIN), **Photos and video** (the same
  15–45 second video as a salon's, of the shelves and counter), **Licences**, **UPI ID** (checked on the phone, shown
  as it will be saved), and Submit. Coming back opens the first step not done.
- **Licences step** (also More → Licences after registering, owner only, behind the phone code once verified):
  "Do you sell any food items (packed or loose)?". Yes needs the **FSSAI licence** (14-digit number and a photo or PDF
  of the certificate, read automatically; one still being checked lets them go on, a refused one doesn't; the same
  certificate again after a refusal asks a person to look at it). Without a licence yet, "Don't have an FSSAI licence
  yet?" says where to apply (foscos.fssai.gov.in, Basic Registration ₹100 a year) and that everything stays saved. No
  needs nothing. Optional: a **trade licence or
  Shops and Establishments certificate**, checked automatically against the shop's name and address (customers will
  see "Licensed").
- **Kirana counter** (`/kirana/counter`): scan with the camera (or type the digits); a carton adds its pack; search by
  name or barcode digits; loose items by weight or by ₹; items not in the list; − / + / Change / Remove; a discount
  (a helper up to ₹10); **Cash**, **UPI** (the QR drawn on the phone with the amount) or **Khata** (search the book or
  add a customer on the spot, the limit shown, part paid now). An unknown barcode can be added as a product (it comes
  back onto the bill), linked to one already there (with its pack), or billed without a product. The bill being made
  survives a reload; a Save whose answer never came offers only **Try again** with the same payment (billed once),
  and nothing on the bill can change meanwhile. **Clear bill** after a question; at most 100 items a bill. A product
  scanned again brings its current price. The receipt warns when the saved total differs from the one shown, works
  out the **change** for the cash handed over, and a failed UPI can be marked **paid by cash instead** in one tap. A
  khata over its limit gives the owner a link to change it.
- **Bills** (today's totals on top, then every bill) with cancel (quick reasons), items brought back (refunded at the
  bill's discounted share) and a payment change (not after items came back); **the day's totals** (the drawer and UPI
  first, cancellations taken off) for any day. A helper's own bills are known by who made them, not by name.
- **Products**: add with barcode, pack, stock and alert; came in, damaged and count; barcodes; running out; the owner
  edits, removes and restores.
- **Khata**: who owes (totals, only who owe, search); they paid (more than owed: the extra kept as advance, with the
  advance after); undo a payment recorded by mistake; WhatsApp reminder ("Add mobile" when there is none); the owner's
  limit (also when adding a customer), advance back and taking out.
- **Money and stock sends whose answer never came** (a khata payment, an advance given back, stock came in / damaged /
  count, items brought back) are kept in the tab: closing the sheet and opening it again retries the very same send
  (recorded once), with the values locked, until it is saved or they say it wasn't. Someone else's change meanwhile
  (BILL_CHANGED, KHATA_CHANGED…) reloads the screen.
- **Add a product**: what was typed survives leaving the screen; a name already taken with a barcode typed offers to
  put that barcode on the product they have.
- A kirana's **helpers bill from the day it is submitted**, as the owner does (the counter works before approval).
- **Second review round:** a retry refused for good (a product removed, a limit reached) unlocks the bill; an unsure
  khata bill closes its sheet so only the safe "Try again" is offered; a full bill says so instead of "added"; a loose
  product added from the counter opens its weight sheet there; **Show the UPI QR again** on a UPI bill; the "keep as
  advance" questions show their errors; a product edit refused because it changed elsewhere keeps the sheet and the
  typing; the bill being made is kept **per person and shop**, so an unsure one on a shared phone is never overwritten;
  Add a product's typing is forgotten at sign-out.
- **Licences:** the FSSAI picker waits for the 14-digit number; while a person checks it the backend's words are shown
  and it is read every minute (not every 8 s); the shop paper's kind can be changed on the spot; Remove asks first.
  "Got it, hide this" on "What happens next"; **Tell them on WhatsApp** on a helper invitation; "Use the customer who
  has this number"; a helper is told only the owner edits a product; a full-size day picker; a kirana's video and edit
  screens speak of the shop.
- **Team** for a kirana (invite helpers, cancel invitations, remove), and **UPI ID** in More (owner; a verified shop
  asks for the phone code first).
- A kirana's people see only kirana screens and a salon's only salon screens. The "Kirana partners: coming soon"
  screen is gone.
- New libraries, both loaded only when first used: `qrcode` (the UPI QR) and `@zxing/library` (barcodes where the
  browser can't read them itself).

### 0.27.0 — 2026-11-16

Needs the backend with V65 (the salon subscription); deploy the backend first.

- **Salon subscription (₹500 a month after a 30-day free trial)**, paid only by the owner, in this app:
  - **Subscription page** (`/subscription`, `src/features/subscription/`): price, trial and paid-until dates, and for
    the owner **Set up AutoPay** (during the trial: approve once with the UPI PIN; nothing taken until the trial ends)
    or **Pay ₹500** (after it). Opens Razorpay's checkout (`src/lib/razorpay.ts`) in Clozest's name, logo and navy
    (#0A1F44, sent by the backend), the owner's details filled in, then confirms with the backend. Helpers and barbers see it read-only.
  - **Never paying twice by accident:** if the approval reached Razorpay but not us (network), the page says "we're
    checking it, please don't pay again" with **Check again** (the same signed answer) instead of the Pay button.
    After a checkout the page reads the subscription every 5 seconds for 90 seconds, so a payment approved in the UPI
    app shows up by itself. A failed payment says "if money was taken anyway, it shows here within a few minutes".
  - **Today banner**: the owner in the last week of the trial or paid month ("Set up AutoPay", nothing taken before
    then), at once when an AutoPay payment failed, and once it has ended ("pay by <day>": the last day before
    customers stop finding the salon at midnight). Helpers and barbers are asked to remind the owner during the 3
    days, and told when customers can't find the salon. Standing states are shown, not announced as alerts each time.
  - **More**: a Subscription card (tap anywhere on it) with its state in one line; not for a suspended salon, whose
    page says paying doesn't lift a suspension.
  - **Stopping AutoPay** explained plainly: in the UPI app (PhonePe, Google Pay, Paytm…), or ask us when paid by card
    or netbanking; "you keep the month already paid". The same on the Refund policy and About pages.
  - **Content-Security-Policy**: allows Razorpay's checkout script, frames, calls and images, and the Payment Request
    API for its frame; nothing else changed. The checkout script gives up after 20 seconds instead of spinning.

### 0.26.1 — 2026-11-15

- **Full business address on the Contact page**: the Udyam-registered
  address with its PIN code, as Razorpay's website check asks for, in place of just the city.

### 0.26.0 — 2026-11-15

- **Public pages for Razorpay's website check**: salons pay the subscription in this app, so partner.clozest.in is
  the website registered with Razorpay. About ("Clozest for salons": what salons get, **₹500 a month after a 30-day
  free trial** from field approval, UPI AutoPay/card/netbanking, cancel any time), Contact, Terms, Privacy, Refund
  policy (no refunds; cancelling stops the AutoPay mandate from the next month) and Delivery (nothing shipped), open
  without signing in. Each says "Clozest is operated by Premanshu Jha, a sole proprietor", the name on the Razorpay
  account. Business details live in one place, `src/lib/business.ts`.
- **A first-time visitor opening partner.clozest.in sees About first** instead of the sign-in form. Anyone who has
  signed in on this browser before (signed out, session ended, the installed app) still goes straight to sign-in.
  Back on a public page opened from a link goes to About (the start when signed in) in its place, so the phone's Back
  can't loop; `Page` got `backReplace` for that.
- Links to the pages at the bottom of sign-in, More and every public page.
- Test fix: "a service's picture comes with it…" waits for the saves to reach the fake backend (it failed now and
  then, on main too).

### 0.25.0 — 2026-11-15

Needs the backend with V63–V64 (the second set of service pictures). Deploy the backend first.

- **Service pictures, second set** (28), each checked with a blind recognition test: fresh reviewers named the
  service from the picture alone, at phone size, and the ones they couldn't name or mixed up were redrawn or merged.
  New: **trim** (an electric clipper, apart from the haircut's scissors), **moustache** (beard is now a real beard),
  **head massage** (a hand on a head: champi, maalish, oil massage; body massage keeps the person lying down),
  **braids**, **waxing** as a wax pot, **bridal/groom** as wedding rings, **shave** as a razor, **hair wash** as
  shampoo, **body spa** as a lotus. Clean-up and de-tan share the facial's picture, nail art the manicure's (nail
  polish), hair treatments the hair spa's. The general picture, for anything none of them shows (saree draping,
  tattoo, hair extensions…), is a **salon chair**. Labels in the picker name the service; Hindi in English letters
  and Devanagari are read as before (चोटी, मूंछ, मालिश, हेड मसाज added). Words that only hint ("relaxing", "party",
  "head", "treatment") give way to the service ("Body maalish" is a body massage, "Upper lip wax" waxing). A saved
  picture this app doesn't know (a newer backend's) is drawn as the one the name fits, and never sent back.
- **A picture comes with every service**: ticked from the list, it has its own, with nothing to choose; typed in or
  edited, the sheet shows "Picture: …", with "Change" only when the name fits more than one (a "Beard trim": beard,
  clipper or scissors).
- **Once per phone**, Salon → Services says the pictures are new and that tapping a service shows or changes its
  picture.

### 0.24.0 — 2026-11-14

Needs the backend with V61–V62 (walk-ins at the offer price, service pictures). Deploy the backend first.

- **Walk-in total at the bottom**, always there: "Tick what they want", then "Total: 2 services · ₹300" and "About 45
  min", following every tick and untick. Once a barber is picked, "Start now with …" sits under it, so a long list
  needn't be scrolled to the end. At most 10 services: the rest grey out and the screen says why.
- **Walk-ins get the salon's offer** while it runs (as bookings do): each covered service shows its own price crossed
  out and the offer price, "offer till 2:00 PM" (screen readers hear "was … now …"), and the total too. Prices are
  read again every minute and after any offer or service change. The total shown goes with the walk-in: if the price
  changed meanwhile (an offer started or ended), nothing is added and the screen says the new total, then Start adds
  it. Prices that can't be read show the usual ones with "Couldn't check the salon's offer… Check again".
- **A picture for every service** (thin-line SVG, 26 of them: haircut, beard, shave, hair colour, styling,
  straightening, curls, spa, hair wash, facial, clean-up, massage, threading, eyelashes, waxing, manicure, nail art,
  pedicure, make-up, bridal, kids, mehendi, body spa, piercing, package, and the general one; replaced in 0.25.0). Shown
  in Salon → Services, registration and walk-in. When adding or editing a service (and for every service ticked or
  typed in at registration), only the pictures that fit its name are offered, labelled by service, plus the general
  one; the best fit is picked, so nothing has to be done; arrow keys move the pick. Names are read in any case, word
  order, spacing or punctuation ("massage Head", "hair.cut", "MAKE-UP"), Hindi in English letters (dadhi, champi,
  mehndi) and in Devanagari (बाल कटिंग, मालिश). A word that only hints ("spa", "oil", "boy") gives way to the
  service ("Spa pedicure" is a pedicure, "Boy cut" a haircut). Editing only the price keeps the saved picture.
  Most drawings are from Lucide (ISC licence); the salon-only ones are drawn for Clozest in the same style.

### 0.23.0 — 2026-11-14

Needs the backend with V55–V58 (the trade licence checked automatically). Deploy the backend first.

- **Trade licence instead of a registration document.** Registration (Photos and papers) and More → Salon → Trade
  licence take one optional upload: a photo or the PDF of the salon's municipal trade licence. No choice of kind any
  more (only a trade licence counts); a Udyam or Shops and Establishments certificate added before says to replace
  it, with "Check it again" if it really is a trade licence.
- **Checked automatically, not by a person.** Right after the upload: "Checking your trade licence…" (usually under
  a minute; the owner can leave). The page reads the salon again by itself every 8 seconds while it shows a licence
  being checked, then says "Checked: customers see Licensed on your salon until 31 Mar 2027", or "Not accepted" with
  why and what to do (blurred, not a trade licence, edited, no number, another trade, no dates, expired, name or
  address not matching, another salon's). A message comes either way (`SHOP_LICENCE_PASSED` ✓,
  `SHOP_LICENCE_FAILED`). An expired one says so and asks for the renewed licence.
- **Customers see "Licensed"** (no badge without one) instead of "Registered" / "Unregistered". The Salon tab, More
  and the review step say where the licence stands in a line.
- **No GSTIN or Udyam number for a salon**: the boxes are gone from Salon details and registration, and from More.
- **Changing the name, owner or address** of a salon whose licence passed says first that the licence is checked
  again against the new details ("Save and check the licence again"); the salon stays open meanwhile.
- **Check it again** shows only when that can help (the name or address didn't match, or it wasn't read); a not-
  accepted answer shows what was read from the licence, and a check taking over 10 minutes says so with a "Write to
  support" link. Messages come 30 days before the licence ends and the day after it does.
- Tests: the fake backend answers the licence check like the real one (`finishLicenceCheck`), the e2e build reads the
  salon again every second (`VITE_LICENCE_POLL_MS`); unit tests for every state and reason.

### 0.22.0 — 2026-11-14

Fixes from a salon owner trying the app (no backend change needed):

- **"Waiting for approval" everywhere** while the field team hasn't approved the salon: a bold bar at the top of
  every tab and every salon screen (walk-in, time off, services, hours…) says customers can't book it yet, so nothing
  looks like a live salon's. Today's card under it is now "What happens next" (the call, the visit, the shop code).
  Helpers and barbers of such a salon see "Waiting for approval" too (of a draft: "still registering").
- **Submit asks once more**: "Submit for the visit" opens "Submit for the field visit?" with the salon's name,
  address, services and open days and what happens next; "Not yet" (first) or Escape sends nothing, "Yes, submit"
  sends it once, even with two taps at once.
- The big-salon speed test (2,000 bookings) times only the app's own drawing, inside the page (about 0.2 s, limit
  5 s): the old timing included Playwright's polling and failed now and then on a busy CI runner.
- **Change number:** a wrong-code (or other) message now always gets the focus, so screen readers read it (it was
  sometimes lost).
- Tests: the fake backend refreshes like the real one (a tab reloaded mid-refresh stays signed in), which ends the
  change-phone and email tests that failed now and then.

### 0.21.0 — 2026-11-13

- **Any kind of file with a support request** (needs the backend's round-5 helpdesk, V54), as in the customer app:
  Word, Excel, zip and other files up to 10 MB, an iPhone HEIC photo as a file; shown as a download, a PDF with a
  "Download" link too.
- A resolved request (and a tab in the background) is no longer re-read every 30 seconds; a playing video keeps its
  place when its link is renewed.

### 0.20.0 — 2026-11-13

- **Files sent by email show in My requests** (needs the backend's round-4b helpdesk, V52–V53), as in the customer
  app; any other file is counted ("📎 1 more file sent by email…").

### 0.19.0 — 2026-11-13

- **Photos, videos and PDFs with a support request** (needs the backend's round-4a helpdesk, V49–V51): "📎 Add photo,
  video or PDF" on Need help and in My requests, as in the customer app: up to 5 per message, photos shrunk on the
  phone, videos up to 100 MB straight to storage with progress, Send waits for them, words optional with a file.
  Support's files show in the request. Files are deleted 6 months after a request is resolved. An iPhone HEIC photo
  the browser can't read, a 6th file and a video over 100 MB are refused at once with what to do.
- **Signing out forgets what was typed** in Need help and My requests (a shared phone).

### 0.18.0 — 2026-11-13

- **"Support replied"** (needs the backend's round-3 helpdesk): when support replies to a question sent from this
  app, it shows in Notifications ("✉ Support replied on CLZ-1042") and as a push; tapping either opens the request in
  My requests. The email still comes too. Only the ticket number shows, never the reply or the subject (a push can show on a locked phone).

### 0.17.0 — 2026-11-12

- **My requests** (needs the backend's round-2 helpdesk): More → "My requests" (also linked at the top of Need help)
  lists what you asked support with its status. Open one to read the whole conversation, support's replies included
  (also sent by email), and add to it in the app; writing on a resolved request opens it again. What you type is kept
  until it's sent. After sending a question, "See it in My requests" opens it. The arrows never go round in a loop;
  a send repeated after a lost answer is kept once; the character count matches the backend's.

### 0.16.0 — 2026-11-12

- **Need help** (`/help`, needs backend V46): owners, helpers and barbers write to support in the app; it becomes a
  ticket (CLZ-1001) and the reply comes by email. Support sees their salon and role with it, so no shop code is
  needed. What is typed is kept until it's sent; a double tap sends once. More's help card opens it ("Write to
  support", the address still shown), and so does the kirana "coming soon" page.
- The support address is **support@clozest.in** (it was a domain we don't use).
- Sign-up is unchanged: the email is still asked right after the phone code.
- After review: Need help is also on every registration step, the not-live page and Start; the draft is kept per
  person; an email no longer verified reads the profile again instead of bouncing; the support address is a mail link.
- Scenarios 362–370 added in `docs/scenarios.md`.

### 0.15.0 — 2026-11-12

- **The edit code is per device** (needs backend V45): a code entered on this phone unlocks editing on this phone
  only; another phone signed in to the same account asks for its own. Nothing changes on screen.
- **Closing or handing over a verified salon needs the code too**: Close and Hand over have the same bar and code
  sheet as the edit screens (`EditGate ending`: "this needs a code", Get the code, Confirm); what was typed (the
  reason, the tick, the number) stays while the code is entered, and no red "confirm with the code" is left behind.
  A draft asks for nothing.
- Scenarios 358–361 in `docs/scenarios.md`.

### 0.14.0 — 2026-11-12

- **A verified address is locked** (needs backend V41): once our field team approved the salon, the address fields
  are read-only, there is no GPS or address search, and the pin shows as a map (`addressLocked` on `GET /shops/me`).
- **Request address change** (needs backend V44; `AddressRequest.tsx`, `RegisterDetails` in request mode): from Salon
  details or the salon card in More, the owner types the new address and places the pin (GPS, address search, drag)
  and sends it to the field team. The salon keeps its old address, live and bookable, until they approve it. The page
  shows a waiting request (change it, or Cancel the request) and a declined one with the reason. New message
  `SHOP_ADDRESS_DECLINED` (opens the page); `SHOP_ADDRESS_CHANGED` now has its icon.
- **One code before editing a verified salon** (`EditGate.tsx`): on Salon details, Photos and video, Registration
  document and Request address change everything can be read and typed, and a bar says changes need a code, with
  Start editing (More's Edit opens the code sheet straight away). One code opens every edit for 15 minutes ("Editing is
  on until … · Done"), counted from the backend's `secondsLeft`, not the phone's clock. If the time runs out while
  typing, the sheet comes up over the form (the client sends `clozest:edit-locked` on 403 `EDIT_LOCKED`); closing it
  keeps what was typed. A salon still registering (a draft) asks for nothing; services, hours, barbers and offers
  never do. Reading or cancelling an address request needs no code.
- **Salon info for barbers** (`SalonInfo.tsx`, More → Salon info): the offers on now or coming, the opening hours and
  the services with price and time, read only.
- Messages: a fix the field team asked for (`SHOP_FIX_ASKED`, `/setup`) now opens the Salon tab (`safePath` refused it).
- **A live salon stays live while our field team re-checks a change**: a new photo, video, GSTIN or Udyam number no
  longer hides the salon or locks its helpers and barbers out. The owner sees "Our field team is checking your changes
  since …" (`RecheckWaiting`) on Today, Salon details and Photos, and in More; a fix the team asks for shows with its
  reason. New messages: `SHOP_RECHECKED`, `SHOP_FIX_ASKED`, `SHOP_ADDRESS_CHANGED`. A GSTIN or Udyam change asks first.
- **Photos fixable on the spot** (`PhotoPicker`): Take photo / Choose from gallery under each photo, Retake / Choose
  another once one is there, Try again after a failed upload (the same photo), busy from the pick, a clear message for
  a HEIC photo, a leave warning while uploading; a barber's photo opens the back camera.
- **Registration picks up where the owner stopped** (`Home`): the first step not done, or the review (with the field
  team's reason, now on every step). The step pills are links; "Edit details" and "Change" from the review come back
  to it. The review shows the pin on a map and small photos.
- **The salon card in More**: full address, owner, GSTIN and Udyam (owner), shop code with Copy, Edit, Photos and
  video, Registration document, the pin on a map; nothing cut off; Back returns to More. **Closed days, Offers and
  Ratings** also in the Salon tab; every hint says "the Salon tab →".
- **Salon details**: GSTIN and Udyam checked on the phone as the backend does (`src/lib/gstin.ts`; spaces in an Udyam
  number become dashes), leaving with unsaved changes asks first (and nothing counts as unsaved right after Save),
  re-taking the location asks to check the address, both name fields say which is which. A map that can't load says
  so instead of failing the screen (`MapBoundary`).
- Scenarios 253–254 updated, 313–357 added in `docs/scenarios.md`.

### 0.13.0 — 2026-11-11

- **The logo's orange in the app.** Offers ("20% off" on running and upcoming offers, the new offer's preview), star
  ratings (they were the warning yellow) and new messages (the bell's count, the unread dot) use the accent orange.
  `src/theme.test.ts` checks navy on orange and text on an offer card are AA.
- The service picker's offer prices and unread messages' cards are orange too.
- Scenarios 311–312 in `docs/scenarios.md`.

### 0.12.0 — 2026-11-11

- **New look from the Clozest logo.** The theme's colours (`src/index.css`) now come from the dark logo: background
  `#0b0f26` (today `#0a1f44`: see the new Clozest brand), surfaces `#121736`/`#1a2048`, the logo's blue `#3d5bff` on buttons, borders and focus rings (the main
  button fades into the pin's violet `#5b21e6`, with a soft blue glow), links `#8c9cff`, and `#ff8a1f`, a lighter cut
  of the logo's orange `#ff7a00`, as the highlight colour (it was sky blue). `src/theme.test.ts` checks the theme's
  text and button pairs are WCAG AA, now including white on the violet end of the button, and that brand blue is
  never used as text (it is under 4.5:1 on the navy; text in the brand's colour uses link).
- **The logo** (`src/components/Logo.tsx`) is drawn in code on the sign-in screens: the location pin is the "C", then
  "LOZEST" and the orange sparkle. Screen readers hear "Clozest Partner".
- **Poppins** (600, 700) for the logo and screen titles, bundled with the app (`@fontsource/poppins`), so the security
  headers' `font-src 'self'` still holds. Body text keeps the phone's own font.
- **Icons:** `public/icon.svg` is the new dark app icon; the PNGs, the manifest's colours, `theme-color` and the
  offline page follow. The service worker's offline store is `offline-v2`, so installed apps store the new offline page.
- Scenario 153 names the manifest "Clozest Partner" / "Clozest Pro".
- Scenarios 305–310 in `docs/scenarios.md`.

### 0.11.1 — 2026-11-11

- The day's address searches used up now says when they come back, in India time ("Try again after 11:15 PM", or
  "tomorrow, 9:30 AM": the window is 24 hours from the first search). It said "Try again in 1437 minutes".
- The salon's pin can be moved with the keyboard: Tab to it, then the arrow keys (Shift: further); the map follows near
  its edge, and screen readers hear each move ("Pin moved north.").
- Scenarios 201, 303 and 304 in `docs/scenarios.md`.

### 0.11.0 — 2026-11-11

Needs the backend with `POST /auth/me/phone/send-code` and `POST /auth/me/phone`.

- **Change your mobile number** (More → Mobile → Change): a code to the new number, and a second one to your email
  (or, without one, to your current number). The same account moves to the new number (the shop, your role and its history stay); other devices are
  signed out, this one carries on. A number that already has an account is refused.
- A refresh on its way while the number changes waits for the new tokens instead of signing out (`replacingSession`).
- A lost answer after the change went through: the sign-in screen says the number probably moved and fills it in.
  This device's notifications are registered again after the change; the "number is now …" notice shows once.
- Scenarios 292–302 in `docs/scenarios.md`; end-to-end journey in `e2e/change-phone.spec.ts`.
### 0.10.0 — 2026-11-11

Needs the backend with V37–V39 (salon offers).

- **Offers** (More → Offers): a discount the owner publishes whenever he likes, for quiet days or hours.
  - *New offer*: the discount (10–30% in one tap, or any 5–50%), all services or some (each shows its price crossed
    out next to the offer price), the first and last day, and "Only some hours" with a start and end time (the
    salon's opening hours shown next to them; the backend refuses hours outside them, naming the days).
  - The form checks itself first (the discount, a service picked, the days, both times); "See preview" then shows
    both prices of each service and how many past customers the message goes to; any change asks for a new preview.
  - "Publish and send": the message goes straight away to the salon's past customers who haven't turned offers off;
    the list then says how many. An overlap with another offer on the same services is refused with its name (a
    double tap too, so nobody is told twice).
  - *The list*: each offer's discount, services, days and hours, "Running", "Coming up", "Ended" or "Ended early",
    how many customers were told and the bookings it brought. "End offer now" (asks once more): new bookings at the
    normal price, bookings already made keep theirs.
  - The first day must be inside the booking window (customers can book only so far ahead) and the last day at
    most 90 days away; "00:00" as the end time means midnight. A salon that never set its opening hours is sent to
    set them first. A Publish whose answer was lost, tapped again, lands on the list as published.
  - Helpers see the list; only the owner makes or ends offers. Running and coming offers come first in the list, so
    each can be ended however many there are.

### 0.9.0 — 2026-11-10

Needs the backend with V34–V36 (salon registration, opening hours, ratings).

- **Registration in five steps:** Details, Photos (and papers), Services, Hours, Submit.
  - *Registration document*, optional (many salons aren't registered): which one (Shops and Establishments
    certificate, trade licence or Udyam certificate, any one), then a photo (made smaller first) or a PDF up to 10 MB.
    Only the field team sees it; customers see "Registered" on the salon's card with it, "Unregistered" without.
  - *Services*: common services to tick from the list, each with its suggested time and come-back days; a price for
    each; "Add your own service"; all saved at once. Services already saved are listed and can be edited.
  - *Opening hours*: open or closed (weekly off) per day, opening and closing time, "Same times every open day",
    "Open till midnight".
  - *Submit*: the review lists every part with Add/Change; Submit stays off until all are there. Here too: festival
    holidays (optional) and "Do you cut hair here yourself?".
- **Setup → Opening hours.** Barbers working outside new hours are named, with "Cut their hours to fit and save";
  bookings that wouldn't fit are listed. Helpers see the hours. A barber's page has "Use the salon's hours", and hours
  outside the salon's are refused with the reason.
- **Come-back reminder per service.** "Remind customers to come back after (days)" on the service sheet (0 = never);
  the list shows "back in 3 weeks".
- **More → Ratings** (owner and helpers): average, count, what customers liked, and each rating with its comment
  (only the salon sees comments). Customers see the average from 5 ratings on.
- Review fixes: the barbers named as working outside new hours are cleared when the week is changed again (and "Cut
  their hours" is off while a time is wrong), so nobody is cut without being named; a failed read in the background
  no longer replaces the hours being edited; "Saved." goes when the next save starts; the review step says when it
  couldn't read the services or hours (with Try again) instead of "missing", and no "Closed" week before hours are
  set; a service saved by mistake can be removed on the Services step; each price, minutes and days box names its
  service for screen readers; at most 30 services in one save; names that differ only in spaces count as the same; a
  retry that finds the services already saved starts the list again; a failed change of the document's kind puts
  the choice back; a PDF from a picker that gives no file type is accepted by its name; "midnight" instead of
  "12:00 AM" for a salon open till the end of the day.
- **Everything the owner gave at registration is editable later** (the owner only), under More → Salon:
  - *Salon details*: name, owner's name, address and pin, GSTIN, Udyam. A new address or pin on a live salon is said
    first ("goes to our field team for a check"), then saved on "Save and send for a check".
  - *Photos and video*, with the same re-check said at the top.
  - *Registration document*: add, change or remove it; the salon stays live; "Waiting for our team to check it" until
    the field team checks it (customers see "Registered" only then). A document the field team removed comes as a
    message with the reason.
- **Festival holidays at registration:** Check and submit has the closed-days list ("Festival holidays
  (optional)", above Submit). A holiday is the whole salon's, even before any barber is added; barbers added later are
  off that day too. No day is picked until the owner picks one (one tap can't close tomorrow), and a day already
  closed says so. The weekly off is set in the opening hours; leave and breaks stay per barber.
- **The owner as a barber:** "Do you cut hair here yourself?" on Check and submit; "Yes, add me" makes him a barber
  with his own sign-in, every service, the salon's hours and its closed days (changeable like any barber's). Later:
  More → Barbers → "Add me as a barber". A second tap or another phone adding him first shows no error. His own
  profile says "This is you" and has no "Remove his sign-in" (he couldn't invite his own number back); switching it
  off keeps it his, removing it lets him add himself again. If the barbers can't be read, the question says so with
  Try again; the answer is announced to screen readers.
- **Remove a barber for good** (a contract barber who won't come back): "Remove barber" on his page, after moving his
  upcoming bookings. Switching "Working here" off stays the way to pause one who comes and goes; switched back on,
  his hours are cut to the salon's.
- More review fixes: services saved at registration keep the order ticked; the services step keeps the page when a
  background refresh fails; Continue waits for the document upload; a refused service names the service, and a name
  needs 2 letters or digits; the document's kind follows a change from another phone.

### 0.8.0 — 2026-11-09

- The late allowance is 10 minutes (backend PR #44): Start closes, and No-show opens, at the backend's `noShowFrom`
  for each appointment instead of a fixed 15 minutes in the app, so the two never disagree again. The code screen
  says "the hold until 4:40 PM is over".
- Nothing changes for live updates: the day board and the coming-up list already reload the moment a booking message
  arrives (a new booking, a move, a cancel), and check every 30 / 60 seconds otherwise.

### 0.7.0 — 2026-11-08

- Registration step 2: **Salon video**, needed before Submit (15–45 seconds, up to 100 MB, MP4/MOV/WebM). The card
  says how to film it (phone sideways and 1080p (HD) rather than 4K; start outside at the board; walk in and turn
  slowly left to right; lights on; avoid customers' faces), with **Record video** (the phone's camera) and **Choose
  from gallery**, real buttons that open the file pickers. The phone checks the size and length first, by the
  backend's rule (the rounded length 14–46 s), and refuses a clip too short, too long or too big without sending
  anything; if it can't read the length it says so and offers **Upload anyway** (sent without a length). Then it asks
  the backend for a one-time link (`POST /files/video-uploads`) and sends the file **straight to Cloudflare R2** with
  a progress bar and **Cancel**; a send with no progress for 60 seconds counts as a dropped connection.
- **Try again** goes on from the step that failed: a file that arrived isn't sent again, a completed upload isn't
  completed again. The link is kept after R2's own trouble (5xx) and a first dropped connection, and replaced after
  a 403, a second drop or when less than a minute is left (counted from when the link arrived, so the phone's clock
  doesn't matter); an upload the backend no longer knows starts afresh. If someone saved the salon meanwhile, the
  save is tried once more by itself, then the card says to reload.
- While the video uploads, Continue is disabled, the back button and any link inside the app ask first (a link's
  click is caught: the app's router can't hold a route change) and closing the page asks too. Leaving while it is
  being saved stops the save: nothing is set on the salon afterwards. A completed video that expired before it was
  saved (409 `UPLOAD_GONE`) says "This video expired. Upload it again." and Try again starts afresh.
- Afterwards a small player shows it with **Replace video** ("Keep the current video" goes back and clears any
  error). Its link is read again every 4 minutes, but the player keeps the one it loaded; one that can't play gets a
  fresh link once, then "Couldn't play the video. Reload the page.". Progress, checking and saving are told to
  screen readers. The review step shows "Salon video: added / missing" and Submit waits for it.
- Security headers: `connect-src` adds R2 (the upload) and a new `media-src` allows playing it. **In production set
  `PHOTO_ORIGIN` to the account's exact `https://<account>.r2.cloudflarestorage.com`**: it then replaces the
  wildcard `https://*.r2.cloudflarestorage.com` everywhere (a unit test checks it).
- The app can't replace the video of a live salon (the card is only in registration).
- **Needs the backend's salon video (deploy it first) and the R2 bucket's CORS rule for this app's address.**

### 0.6.0 — 2026-11-08

- Registration step 1: **Find my salon on the map**. An owner who isn't standing in the salon fills in the address and
  taps it; the backend (`POST /shops/geocode`, Google's Geocoding API) answers where it is and the pin drops there, to
  be dragged onto the door. "This is only close by…" when Google only knows the street or area, "Check the pin is on
  your door." when it found the building. The button needs the address, area, city and pincode first. "Use my
  location" (GPS) works as before; the last button tapped sets the pin (a slow answer to an earlier tap is dropped,
  and nothing moves a pin the owner dragged). The map starts closer the more exact the pin (18 for the building or
  GPS, 17 for the street, 15 for the area). Editing the address afterwards says to search again or drag the pin. If
  the backend has address search turned off (503 `GEOCODING_OFF`), the button is hidden for the visit and focus
  moves to "Use my location"; not found, too many searches (429 `TRY_LATER`), Google down, a busy backend and no
  network each get a plain message pointing to "Use my location". All location messages come from one polite live
  region; the button is `aria-disabled` (not `disabled`) until the address is filled in, so tapping it says what's
  missing. A GPS failure while a pin is on the map now shows its message (or the guide to turn location on).
  Scenarios 197–206.
- After "Use my location", the address is filled from the GPS point (`POST /shops/reverse-geocode`): only fields
  still empty when the answer arrives, never what the owner typed, with "We filled the address from your location.
  Check it and correct anything that's wrong." Failures are silent (the GPS pin is what matters); not looked up after
  the address search or a drag. Scenarios 207–212.

### 0.5.0 — 2026-11-07

- Security headers on Railway: a `Caddyfile` (Railpack serves the build with Caddy) with CSP, HSTS, Referrer-Policy,
  nosniff and Permissions-Policy, worked out from the build's variables (`security-headers.ts`, including the map
  tiles' server); `vite preview` sends the same, so every end-to-end test runs under the CSP and fails if it blocks
  anything; CI starts Caddy and checks the headers. `railway.json` picks Railpack.
- Delete account for helpers and barbers (More → "Delete my account"): a code by SMS, then delete; the backend's
  BOOKING_SOON, BOOKING_BLOCKED and wrong-code answers shown as they are. An owner sees "Close or hand over your shop
  first", linking to the two screens below; someone without a shop (e.g. after closing theirs) deletes from Start.
- Day board deltas (backend apni-dukan-backend#34, "Day board deltas"): refreshes ask `since=<seq>` and apply
  `changed`/`removed`, or replace everything on `full: true`; only the date in view is held; the whole-day read keeps
  its ETag and 304. See "The day board".
- Coming-up list deltas ("Upcoming list deltas"): a `seq` before the first page, then one `since=` call per refresh for
  the whole loaded list instead of asking every page again; pages keep their cursors (Show more and the 500 cap work
  as before); `full: true` reloads the pages (each with its ETag). See "Bookings: pages, refreshes and long lists".
- Close the shop (owner, More → "Close …"): a clear warning (upcoming bookings cancelled and customers told, helpers
  and barbers lose access, it can't be undone: register again), an optional reason for our team, a tick to confirm;
  then the session is refreshed and Start says the shop is closed. 409 SHOP_CHANGED reads the shop again.
- Hand over the shop (owner): a phone number, the backend's neutral answer ("If that number has an Apni Dukan account,
  they'll see your request."), the waiting request with Cancel; 409 HANDOVER_PENDING shows the one waiting, 429 after
  5 a day, the owner's own number and an invalid number said plainly.
- Requests to take over a shop (`GET /me/handover`): at the top of Start (no shop), of the day board (helpers and
  barbers) and of "not live yet", and on `/handover` (where the "A shop for you" message opens, with or without a
  shop). Accept (with what it means) refreshes the session and opens the shop as its owner; Decline tells the owner.
  409 HANDOVER_GONE says why (cancelled, ran out, closed, another owner, answered) and the request leaves the list;
  ALREADY_IN_A_SHOP says to leave the other shop first; PROFILE_INCOMPLETE re-reads the profile.
- Shop status `CLOSED` (only in the answer to closing) is treated as no shop. Messages `SHOP_HANDOVER_REQUEST`,
  `_ACCEPTED`, `_DECLINED`, `_DONE` have their own icons; a request opens `/handover` (in the app and from a push).
- The history's totals come on the first page only (`null` after): typed so, the first page's kept.
- Review fixes: a coming-up delta is never lost to a page load in flight; polling survives a failed reload, with "Try
  again"; a message or an action reads only what it affects (one delta instead of every page); a draft's owner can
  hand over or close from registration, and staff of a salon not live yet can delete their account; after accepting a
  hand-over the sign-in renewal is tried twice, then "Try again"; a file call answered 403 `SHOP_REQUIRED` renews the
  sign-in once and reads again (uploads send once more).
- A 202 answer's body is read (the hand-over request's message).
- Installable everywhere: PNG icons (192, 512, maskable) and the iPhone icon from `icon.svg` (`npm run icons`), a
  complete manifest named "Clozest Partner"; an offline page when opened without a connection; a new version waits
  for "New version available — Reload" instead of switching silently. The service worker is registered also where
  push isn't offered.
- A refresh answered 409 `TRY_AGAIN` (another tab or request swapped the same token first) uses the newer token that
  was saved and retries the call once; never a loop.
- Dependabot (npm and GitHub Actions, weekly) and `npm audit` in CI through `scripts/audit.mjs`: any high or critical
  advisory fails the build, except one listed there on purpose, with its reason and a last day after which it fails
  again. Nothing is listed now. When a fixed version of a listed package comes out, upgrade and delete its entry.
- Barbers' hours and services: a change refused with 409 `BOOKINGS_IN_THE_WAY` lists the bookings in the way, each a
  link that opens it on its day's board. "Add a second shift" starts an hour after the first (10:00–14:00, then 15:00–20:00; a shift to
  8 PM is split with an hour's break), never overlapping it. The barbers list shows "Invited: +91 …" while a
  barber's invitation waits; cancelling it from Team clears it there at once.
- Bookings: a tap opens the day's board with that booking open (`&open=<id>`); a booking no longer on that day says so.
- The day board for big salons: no 30-second redraw (the date changes at midnight), memoised cards with times worked
  out once, cheap off-screen cards, and one barber's column first when there are more than 6. A test draws 2,000.
- CI: the build job's checkout keeps no token (`persist-credentials: false`), like the other jobs.
- Sign-in codes: 429 `TRY_LATER` (a network that must wait, backend #34's OTP back-off) shows "Too many tries from
  this network. Try again in N minutes." from `Retry-After`; `LOCKED_FOR_TODAY` (now only the guessing network) keeps
  the backend's words.
- Tests: an unchanged bell poll and message list are 304s and change nothing on screen (`inbox-etag.spec`).
- Helpers and barbers join by invitation (backend #34, "Helpers and barbers join by invitation"): Team's "Send
  invitation" shows the backend's neutral answer and a "Waiting for an answer" list with Cancel; a barber's page
  invites his number ("Invited: …, waiting for him to accept", "Cancel the invitation"). The invited person sees "Join
  <shop>?" with Accept and Decline on Start, the day board, "not live yet" and `/invites` (where the `SHOP_INVITE`
  message opens); Accept refreshes the session and opens the salon. INVITE_GONE says why, ALREADY_IN_A_SHOP says to
  leave first. The fake backend answers invitations as ShopInvitesService, and the bell and inbox with their own
  `"n1-…"` ETags. Cursors (`d3…`/`u3…`) needed no change: `seq` is opaque.
- Tests: end-to-end delete account (barber, helper refused, owner), headers, install icons and offline page; unit
  tests of the service worker, the update offer and the 409 refresh.
- Tests: the fake backend's day deltas (a seq per answer and date, full on a setup change or an unknown cursor, a
  barber's own column), closing and handing over as ShopOwnershipService answers; e2e of every new behaviour
  (`day-delta.spec`, `ownership.spec`, coming-up deltas in `paging.spec`); unit tests of both delta merges,
  `keep: false`, the push tap to `/handover`.

### 0.4.0 — 2026-11-06

Uses the backend's scale PR (apni-dukan-backend#33, "Pages (the exact contract)"; merge that first):

- Bookings: coming up and the history come 100 at a time with "Show more" (keyset cursor from the last booking, or
  the history's `next`). A failed page or an offline tap keeps the list and says so; focus moves to the first new
  booking (or to the count); `aria-busy` while loading. The history's "pick fewer days" note is gone (paging
  instead); its totals come from the first page and cover the whole range.
- Refreshes ask only the loaded pages again, at most 5 (coming up) or 10 (history); see "Bookings: pages,
  refreshes and long lists". The note at the cap shows only when more really comes after. Long lists draw only the cards near the screen (`content-visibility`).
- The day board and the coming-up list carry the backend's own ETag (`"s1-…"`); the client's ETag memory (0.3.0)
  treats it as opaque, so an unchanged board or page is a 304.
- Messages: at most 10 pages (300) loaded, then "Showing the latest 300 messages."
- A failed read is retried after the backend's `Retry-After` (503 SERVICE_BUSY: 5 s), not after 1 s.
- Tests: the fake backend pages, orders (to the microsecond), tags and refuses cursors like the real one; end-to-end
  journeys for ties across a page end, exactly 100, a failed and a refused page, offline, focus, refreshes as 304s,
  the cap, the history's `next` and totals, the inbox cap; unit tests of the paging helpers and the retry delay.

### 0.3.0 — 2026-11-06

Needs the backend's scale PR (#31):

- ETags: the API client keeps the last answer to each read in memory only (per person, at most 200 addresses), sends
  its ETag as `If-None-Match` and shows the kept data on a 304, so the day board and the bell, re-read every 30 to 60
  seconds, download nothing when nothing changed. Answers stay `no-store` (a shared phone keeps nothing after
  sign-out); the memory is forgotten on sign-out, when the session ends and when another person signs in. A 304 is
  never an error and never retried.
- A 304 for which nothing is kept (a cache or proxy on the way, or the person signed out or changed while the
  read was on its way) is asked once more without `If-None-Match` and past any cache, instead of becoming an error.
- Photo uploads answered 503 `PHOTOS_BUSY` show "Lots of photos are being sent right now. Try again in a minute."
  under the picker and are not sent again by themselves (only `SERVICE_BUSY` is a short blip worth repeating).
- Tests: the fake backend answers ETags and 304s like the real one; end-to-end tests for a 304 refresh and a busy
  photo upload; unit tests of the ETag memory and of PHOTOS_BUSY not being repeated.

### 0.2.1 — 2026-11-06

- Messages: "99+ unread" on the bell's spoken label and in the inbox once there are more than 99 (the backend now
  counts unread up to 100, so 100 means 100 or more). The fake backend caps the count the same way; an end-to-end
  test covers it.

### 0.2.0 — 2026-11-05

Uses the backend's salon fixes (backend PR "Salon gaps found by the partner app review"; merge that first):

- **Done early** on anything in the chair: the rest of the barber's time is free.
- A walk-in in the chair can be given to another barber (the rest of the visit, from now), or cancelled as a mistake
  in its first 15 minutes in a chair (counted from when it was put in one, so a move doesn't reset it), by the owner,
  a helper or whoever added it (who may also mark it done early).
- A barber's own column comes from the backend (`myStaffId`): a barber with walk-in access sees everyone but acts only
  on his own column, and "Add break" is always his own.
- A barber's own breaks: today or tomorrow, at most 4 hours a day, checked before sending; "Remove break" only on
  breaks he added (`addedByMe`) that haven't started.
- Start shows only from 15 minutes before to 15 after the booking's time ("Start opens at …"), and turns off on the
  code screen if that window closes while it is open; "Undo no-show" only within 24 hours.
- Queries and actions run even when the phone thinks it is offline, so the board says "offline" instead of waiting.
- Refusals use the backend's reasons ("someone changed it meanwhile: it is now …", "given to another barber",
  "busy until…").
- New messages in the inbox: a booking given to another barber, cancelled by the salon, a walk-in cancelled.

### 0.1.0 — 2026-11-05 (first version)

First version, for salons:

- Sign-in, email and name steps, and the session, copied from the customer app (own storage keys).
- Shop gate: start screen for people with no shop, kirana "coming soon", "not live yet" for staff, read-only day for
  a suspended salon.
- Registration in three steps: details with a GPS pin on a draggable map, owner and shop photos shrunk on the
  phone, check and submit; a sent-back draft shows the field team's reason.
- Today: a day board per barber with ‹ › days, the setup checklist, pause and resume, and an appointment sheet to
  start (with or without the code), mark and undo no-shows, give to another barber, cancel with a reason, and call
  late customers (owner and helper).
- Walk-ins, breaks and leave (with bookings in the way listed first), closed days.
- Bookings: coming up, and history with totals for owner and helper.
- Salon setup: services, barbers (services, weekly hours, sign-in, photo) and booking rules.
- Team: helpers and walk-in access. More: profile, notifications, help, sign out, leave the salon.
- Messages inbox for salon and shop news; push opens only this app's pages.
- Unit and end-to-end tests in CI, and the scenario list in `docs/scenarios.md`.
- Offer messages (part B): the check before publishing says when the message goes (now, or 9 AM) and to how many
  ("fewer than 5 customers, maybe none" below 5, else "30 or more": a rounded total), and always that nobody gets more than one offer message a week from the
  salon; the offers list says waiting, sent or none. An older backend (no `message`) is worded as before. A price
  changed after publishing shows a note on the offer: the offer price stays as it was fixed.
- After the independent reviews: start-code errors as the backend sends them (tries left, lock), field reasons
  spelled out, walk-in keys kept after a lost answer, a failed re-check keeps the screen, every tab forgets the
  previous person, cleared date fields can't crash a screen (plus an error boundary), shifts till midnight, the
  board, no-show time and pause banner move on by themselves, and the end-to-end job pinned to Ubuntu 24.04.
