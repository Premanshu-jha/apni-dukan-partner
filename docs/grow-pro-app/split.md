# Grow and Pro features: the App department's split

Kavya (App lead), 17 Dec 2026. For Sana, Varun and Megha (associates), and the reviewers after us.

- **Our branch:** `feat/grow-pro-app` in `Premanshu-jha/apni-dukan-partner`. It holds the plan screens
  (`feat/plan-screens`, PR #85) and the shared pieces below. Nothing goes to `main` midway: this branch goes into the
  one release, after the independent reviewers (Ananya UX, Neha payments, Sneha QA, Lakshmi language).
- **Design (final, 6 languages):** partner `design/plan-features` `7479d12`, `design/features/spec.md`, `all.html`
  and `screenshots/<width>/<lang>-<id>.png`. The screen ids below are the design's.
- **Contract:** backend `feat/grow-pro` (`fd60680` or later), `docs/grow-pro/api.md`. Paths, fields, codes, who may
  and which plan come from there and only there. The backend refuses unknown JSON fields: send only what it lists.
  Something the contract doesn't say: ask me, don't guess (I take it to Arjun, backend lead).
- **No feature switches.** A feature is on once released; a lower plan simply doesn't show it.

## 1. How we work (the founder's rules)

1. **Start fresh.** `git fetch origin +feat/grow-pro-app:refs/remotes/origin/feat/grow-pro-app`, then check that
   `git rev-parse origin/feat/grow-pro-app` equals `git ls-remote origin refs/heads/feat/grow-pro-app`. Branch from
   it: `feat/grow-pro-app-a` (Sana), `-b` (Varun), `-c` (Megha).
2. **Pull from my branch with a merge, never a rebase,** before each piece and again before your PR:
   `git fetch origin +feat/grow-pro-app:refs/remotes/origin/feat/grow-pro-app && git merge origin/feat/grow-pro-app`.
3. **Your PR's base is `feat/grow-pro-app`,** never `main`. One PR per stream; more than one is fine if a stream is
   big, each a whole piece (API + screen + tests + rows), in the order of section 3.
4. **I review each PR as an independent reviewer,** in writing, with file:line and a failing scenario for each
   finding. You fix on your branch (new commits are fine during review; no force-push once I am reviewing), I check
   the fixes, and I merge only when clean (`git merge --no-ff` locally, then `git push`). CI must be green on your
   head and again on mine after the merge.
5. **Merge order: A, then B, then C.** After A is merged, B and C merge `feat/grow-pro-app` in before their PR (rule 2),
   so the files A and B both touch (Today, the walk-in form) are joined by you, tested, before I review.
6. **Done means:** every screen's loading, empty, error and offline states; nothing typed is lost (Back, a failed
   save, a reload where the screen already keeps it); words from `src/i18n` only, in all six languages; 48 px tap
   targets; 360 px at 130% text in te and hi with nothing cut; unit tests (Vitest) and e2e (Playwright) for what you
   built, against your part of the fake backend; your scenario rows; your README lines. Run typecheck, lint, the unit
   tests and your e2e specs locally; read CI for the rest.

## 2. Who builds what

### Stream A: Sana (walk-in WhatsApp, birthdays, Customer page, the cap, own gap)

| Screens | What |
|---|---|
| W01, W06 | The walk-in tick: `day.walkInWaOk` / `walkInWaHint` / `walkInWaFrom` replace `day.walkInWhatsappOk` / `walkInWhatsappHint` (remove the old keys in all six languages when the new tick is in). Shown only with a typed number (as today) and only when `sees('WHATSAPP')`; **hidden on Start** (W06). A changed number unticks it and clears the birthday (as today). |
| W02, W03, W14 | Birthday pickers under the tick: **month first, then the day** (only that month's days; 29 Feb allowed), never the year. Both or neither. |
| W05, W12, W13 | The number's state from `POST /salon/walk-ins/number` (api.md 1.2) when a number is typed: STOPPED (one line, no tick), YES (no tick, the line; pickers if no birthday: W14), YES_OLD_WORDS (the line and the normal tick), NO (W01). |
| W04 | Cap used up (`capUsedUp`): the line under the tick. |
| W07 | Today: the kept time's WhatsApp line from `whatsAppReminderAt` (api.md 1.6). |
| C01–C07 | Customer page: WhatsApp and Birthday rows, Add / Remove birthday (`GET .../whatsapp`, `PUT`/`DELETE .../birthday`), the online customer's line (C07). No salon-side stop button. |
| S01–S03 | The cap in the plan details: `plans.fWhatsApp` with Grow's and Pro's cap, this month's count on Subscription (`plans.waUsed` / `waUsedUp`, `GET /salon/whatsapp/month`). |
| V01 | Services: `setup.returnHintWa` and `setup.returnHintOwnGap` under today's come-back hint, on Grow and Pro. |

**The walk-in form (api.md 1.1):** send `whatsappOk` only when the tick is shown (W01, W13): `true` ticked, `false`
not ticked. **Leave it out** when the tick isn't shown (W12, W14, W05, Start, the plan not read yet): leaving it out
keeps the number's yes. With `whatsappOk: true` send `waWords: "2026-12-17"`. `birthdayMonth`/`birthdayDay` only with
a phone and a yes (ticked now, or W14). Add the new fields to `e2e/mockApi.ts`'s walk-in handler and its list of
fields the call takes, so a field the backend doesn't take fails the e2e.

### Stream B: Varun (Barbers' week, leave requests)

| Screens | What |
|---|---|
| R01, R04, R05 | Barbers' week (`GET /salon/week?monday=`, api.md 3.1): a card per day, a line per barber; ‹ › a week (12 weeks back, 90 days ahead, the arrow greyed at the ends; the range a polite live region); a day card opens that day on Today; the busy line; past weeks show only Off, Leave and breaks; no barbers: today's empty state. |
| R02, R03, R06 | Leave requests at the top of Barbers' week: Approve / Say no (api.md 3.2); bookings in the way (409 `BLOCK_CONFLICTS`, as today's leave); taken back (409 `WRONG_STATUS` `TAKEN_BACK`). The Salon tab row's sub: `roster.rowRequests` (warn) while requests wait (`src/features/roster/rows.ts`). |
| L01–L04 | "Ask for leave" **beside Add break** on Today (a barber, `sees('ASK_LEAVE')`), its screen `/salon/leave`: two dates, no reason, one at a time, take back; `LEAVE_TOO_LONG`, `LEAVE_REQUEST_WAITING`; a request CLOSED (the salon dropped to Start) or LAPSED says so (`notifications.typeSALON_LEAVE_CLOSED`, `day.askLeave*`). |

### Stream C: Megha (Pro: loyalty, offer result, Monday summary, priority support; the locked card)

| Screens | What |
|---|---|
| Y01–Y06 | Loyalty `/salon/loyalty` (api.md 4.1): the rule (owner changes it, `sees('LOYALTY_EDIT')`; helpers read), what customers see, rewards given (30 a page, more). The Salon tab row's sub: the rule (`src/features/loyalty/rows.ts`). |
| W08–W11, C08, C09 | Loyalty at the counter (`POST /salon/loyalty/number`, the reward price, `pricedAs`, `loyaltyKept`) and on the Customer page. **After A is merged:** mount your parts in `WalkIn.tsx` and `CustomerDetail.tsx` as additive lines (section 4). |
| O01, O02 | "Did my offer work?" on each ended offer (`GET /salon/offers/{id}/result`). |
| N01, N02 | The Monday summary choice beside the morning and evening ones (`weekly` in `/salon/summaries`, `SummariesRow`). |
| P01–P04 | Priority support: the card at the top of Help on Pro, Call me back (`/help/callback`), its states (asked, after hours, offline). |
| H01–H03 | The locked card at the end of the Salon tab: owner only (H02 on Start names Grow and Pro; H01 on Grow names Pro; none on Pro; H03: a helper sees no card). |

## 3. Shared pieces: owners and what you may change

Built by me on `feat/grow-pro-app` before you start (README "Grow and Pro features", scenario rows G1–G6).

| File | Owner | What you may do |
|---|---|---|
| `src/features/subscription/features.ts` (`sees`, `usePlanFeatures`, `planHas`) | Kavya | Use it for every Grow/Pro row, line and button. Never test `plans.plan` yourself. A new feature or a rule change: ask me. |
| `src/app/guards.tsx` `PlanOnly`, `src/app/App.tsx` routes `/salon/week`, `/salon/leave`, `/salon/loyalty` | Kavya | Replace the placeholder screens behind them (`src/features/roster/BarbersWeek.tsx`, `AskLeave.tsx`: Varun; `src/features/loyalty/Loyalty.tsx`: Megha). A new route: ask me. |
| `src/features/setup/SetupHub.tsx` (Salon tab rows) | Kavya | Varun: `roster/rows.ts`; Megha: `loyalty/rows.ts`, and the locked card added at the end of the page (one component, one line in SetupHub). |
| `src/features/notifications/Inbox.tsx` (icons for `SALON_LEAVE_*`, `SALON_WEEK_SUMMARY`) | Kavya | Nothing; tell me if a type is missing. |
| `src/i18n/<lang>/*.json` | everyone, additive | The design's 102 keys are in, in all six languages: don't change their words (Lakshmi does). A new key (an error code's words, say): **append it at the end of the area file** in en, with the same English in the five others, and list it in your PR for Lakshmi. Never reorder or reformat a file. `roster.json`: Varun; `loyalty.json`: Megha. |
| `src/features/subscription/*` (plans: PR #85) | Kavya | Sana: the cap line in `PlanParts.tsx` (What's in / the radios) and the month's line on `SubscriptionPage.tsx`, additive. Nobody else. |
| `src/api/types.ts`, `src/api/salon.ts` | Kavya | Sana: the walk-in body's new fields and the appointment's `whatsAppReminderAt`, additive. Your own calls and types go in your own file: `src/api/whatsapp.ts` (A), `src/api/roster.ts` (B), `src/api/pro.ts` (C). |
| `src/features/day/Today.tsx` | as today | Sana: W07's line; Varun: Ask for leave beside Add break. Additive, different places; Varun joins them when he merges A in. |
| `src/features/day/WalkIn.tsx`, `src/features/customers/CustomerDetail.tsx` | Sana | Megha mounts her loyalty parts after A is merged (one line each, her component in her own file). |
| `e2e/mockApi.ts` | Kavya | Only: Sana the walk-in handler's new fields (and its fields list); Megha `weekly` in the summaries handler. `MockApi.onPlan(plan)` puts the salon on a plan; `approvedSalon()` is a Grow trial. |
| `e2e/growPro/index.ts`, `types.ts` | Kavya | Use `Caller` (role, plan, walk-in access) and `planFeature(fail)`. |
| `e2e/growPro/walkInsMock.ts` / `rosterMock.ts` / `proMock.ts` | Sana / Varun / Megha | Yours: answer your endpoints exactly as api.md (codes, who may, which plan, paging), and refuse fields the backend doesn't take. |
| `docs/scenarios.md` | everyone, additive | Your rows under your stream's heading in "Grow and Pro features" (GA1…, GB1…, GC1…), one per scenario in design spec §4 that your screens cover, plus loading, error, offline, roles, 360 px 130%. |
| `README.md` | everyone, additive | Your lines under your stream's heading in "Unreleased — Grow and Pro features". |

## 4. Points settled with the backend (17 Dec)

- Message links (api.md, backend `81a7c90`): `SALON_WEEK_SUMMARY` opens `/salon/dashboard`; `SALON_LEAVE_REQUESTED`
  opens `/salon/week`; the barber's `SALON_LEAVE_APPROVED`, `_DECLINED`, `_LAPSED`, `_CLOSED` open `/salon/leave`.
- Stream B's contract (backend `d12b872`): a past week has `hours` and `off` null (only leave, breaks and holidays);
  `SALON_LEAVE_LAPSED` is a message of its own ("Your leave request wasn't answered in time. Ask the owner."; its
  `notifications.typeSALON_LEAVE_LAPSED` key and Inbox icon are in the shared pieces).
- The Dashboard's "Due this week" and the Customers "Due" filter still use the services' days (api.md 2, open on the
  backend's stream C): nothing changes in the app for it.
