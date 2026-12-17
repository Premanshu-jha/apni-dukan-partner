# The owner's Dashboard: spec and scenario table

Reconstructed on 16 Dec 2026 from backend PR #108 and partner PR #81 and the code on them (both rebased onto `main`: backend `c52178a`, partner `ce9edb8`); updated the same day for the fix round (previews, the DUE list, past weeks, the reviewers' points) and round 3 (Premanshu's taps, Ananya's UX points, Lakshmi's words, Siddharth's optional items). The round 2 design spec file was lost with the old workspace; this file replaces it, so keep it with the code and update it in the same PR as any Dashboard change.

The detailed per-test rows stay where they were: partner `docs/scenarios.md` rows D1–D42 and backend `docs/scenarios.md` section 19. This file is the product view: what the owner sees on each graph, and what an owner will obviously try on each one.

## 1. Premanshu's decisions (16 Dec 2026, followed exactly)

- Every plan has the Dashboard. Each plan adds graphs.
- **Start:** visits per day this week, busy hours.
- **Grow:** adds customers (regulars / new / haven't come lately), who's due, who comes back.
- **Pro:** adds income per month, best services, each barber's visits and income, this month vs last.
- Locked graphs show as previews.
- A completed visit counts as paid at its services' price (the offer price when booked in an offer's hours).
- Keep it simple.

## 2. Switches and who sees it

| What | Where | Value now |
|---|---|---|
| The Dashboard on or off | backend `app.dashboard.enabled` (`DASHBOARD_ENABLED`) | off (default). Off: `GET /salon/dashboard` answers 404 `DASHBOARD_OFF`, `/status` says `enabled: false`, the app shows no tab |
| A salon with no plan row | backend `DASHBOARD_DEFAULT_PLAN` | `START` (every salon today: nothing writes `salon_plans` yet) |
| Plan per salon | table `salon_plans` (V120): `START`, `GROW`, `PRO` | empty. Read on every call (no caching of the plan) |
| Reads at once per server | `DASHBOARD_HEAVY_READS_AT_ONCE` (core: busy hours, customers, due, who comes back, income) and `DASHBOARD_LIGHT_READS_AT_ONCE` (this week, past weeks, a month) | 2 and 8 (below the read copy's pool of 10), then 503 `SERVICE_BUSY` with `Retry-After: 2`; the heavy reads never hold up the light ones |
| Salons kept per server | `DASHBOARD_CACHE_SALONS` | 5,000 |
| Per person | rate limit | 60 a minute, then 429 |

- **Owner only.** Helpers and barbers: `/status` says `enabled: false`, `GET /salon/dashboard` answers 403 `NOT_ALLOWED`, and the app has no tab (`RoleOnly OWNER`; the address goes to Home).
- The tab is the owner's second tab, "Dashboard" (Tamil நிலவரம்), with the `chart` icon.

## 3. API

`GET /api/v1/salon/dashboard/status` → `{enabled, plan}`.

`GET /api/v1/salon/dashboard?week=YYYY-MM-DD&month=YYYY-MM` → `plan`, `readAt`, `approvedOn`, `hasAny`, `default14`, and the sections of the plan (a section outside the plan is `null`):

| Section | Plan | What it holds |
|---|---|---|
| `visits` | all | the week asked (a Monday, from 12 weeks back or the week of approval, up to this week); each day: `done`, `booked` (this week only), `closed`, `beforeApproval`; `thisWeek`, `earliestWeek` |
| `busy` | all | heat strip of visits starting in each hour, each weekday's last 4 open days before this week (looked for up to 8 weeks back); `emptiest`, `busiest`, `even`; `ready` once approved ≥ 4 weeks before this week and 100 visits on those days |
| `customers` | Grow, Pro | the ring: each customer once, in this order: New, Haven't come lately, Regulars (coming as usual), Now and then |
| `due` | Grow, Pro | due in the next 7 days by the reminder's own rule (visit's India end date + the shortest non-zero come-back interval of its services); those booked, kept for later, or in the chair now (IN_SERVICE) left out; the first 4 (name, service, day); `auto`: only how many get Clozest's reminder by itself, never who (that would show who turned reminders off) |
| `back` | Grow, Pro | 3 months: each month's new customers, and how many came again within 60 days |
| `income` | Pro | 6 months of recorded income, and `lastMonthByNowPaise` (last month up to the same day and clock time, capped at its end; null until all of last month was after approval) |
| `month` | Pro | the month asked (this month or up to 5 back): services ranked by income (with an "Other services" row), barbers with visits and income and `from` (the day he was added, if inside the month); `ready` once 10 visits are done that month |

A bad `week` or `month` gives 400 `VALIDATION_FAILED` naming the field, checked before anything is read or cached (only "not before the week of approval" reads the approval day). The app falls back to this week and month.

`GET /api/v1/salon/customers?filter=DUE` (owner and helpers, as Customers): the Due card's people (same rule, days and "still to come" statement), latest visit first, paged and searched like the chips, with `counts.due`. Every other Customers list answers exactly as before (no `due` field).

**Money rule:** a completed visit counts at the `price_paise` saved on its `appointment_services` rows: the booked price, which is already the offer price when it was booked (or moved) into an offer's hours, and a "from" price at its starting price. Not the cash in the drawer; the screen says so (`dash.incomeWhat`).

**Dates:** every day, week, month and hour is the India date (`AT TIME ZONE 'Asia/Kolkata'`, `SalonTime.ZONE`), weeks Monday to Sunday. Closed days: the salon's closed days and "Closed" blocks (dated, so true for any week), and on this week also the weekly off from the hours as they are now (none with no hours set). **Past weeks:** `salon_hours` keeps only the week as it is now, with no history, so a past week is never marked closed by today's weekly off: its days show the visits as they were (an open day with none shows 0). Busy hours still uses today's open weekdays for its columns (it describes the hours the salon keeps now).

**Fresh or cached:** this week's Visits is read on every call; everything else is kept 5 minutes per salon per server. The app reads on opening the tab (unless read in the last 30 s), every 5 minutes, and again (at most every 30 s) after `refreshSalonWork` (a walk-in, a booking message).

## 4. The screen, top to bottom

1. Header: "Dashboard", "Updated {time} · India time".
2. **Visits** (all plans): ‹ week › bar ("This week", "Last week", "30 Nov–6 Dec"); one number per bar; booked bars, legend and column on this week only; "—" for closed days and days before approval; a day (bar or its row in "See the numbers") opens Today on that date.
3. **Busy hours** (all plans): heat strip, emptiest window outlined, Emptiest / Busiest lines, "Run an offer" (the one orange button) opens New offer empty. Before it is ready: "Busy hours show after 4 weeks and 100 visits. N visits so far."
4. **Your customers** (Grow, Pro): ring, the 14-day line once while every active service is on the default (link to Services and prices), "See them" opens Customers on Haven't come lately.
5. **Due in the next 7 days** (Grow, Pro): the first 4 names (each opens their page) with service and day, how many of them Clozest reminds (count only), "N more" opens Customers on the due people (`?filter=DUE`: a selected "Due this week" chip; Back returns to the Dashboard).
6. **Who comes back** (Grow, Pro): 3 months, "3 of 4" each.
7. **Recorded income** (Pro): 6 bars; sentence against this day last month.
8. **Month bar** ‹ month › (Pro), then **Best services** and **Each barber** for that month.
9. **Locked graphs as previews** (Start and Grow): each graph a higher plan adds stands as its own card, in that plan's order: its title, the graph's shape drawn from fixed made-up proportions with no number, name or label in it, blurred and dimmed (`aria-hidden`), a lock and "Available on {plan}". No tap, no pop-up. Then one plain card, "More graphs" with "See plans" (to `/subscription` until the Plan screen exists). None on Pro, none on the empty state.

States: loading; empty ("Your graphs start with your first visit", orange Share your salon); error with nothing kept (Try again, Write to us); read failed with graphs kept ("You're offline. These are the graphs from {time}."); an arrow tapped offline (`ui.moreOffline`, nothing asked). Every graph has "See the numbers"; arrows at their ends are `aria-disabled` and stay focusable; one polite live region per period; tap targets ≥ 44 px.

## 5. Scenario table: what an owner will obviously try (lesson 16)

Verdicts: **Test** = covered by the named test. **Screen** = handled by the code and visible on screen, no test asserts it. **NOT handled** = the owner tries it and nothing (or the wrong thing) happens; these are a list for Premanshu, not hidden. Test names: `DIT` = backend `SalonDashboardIntegrationTest`, `DT` = backend `SalonDashboardTest`, `BHT` = backend `BusyHoursTest`, `e2e` = partner `e2e/dashboard.spec.ts`, `unit` = partner `dashText.test.ts` / `partner.test.ts`.

### 5.1 Visits (all plans)

| # | The owner tries | What happens | Verdict |
|---|---|---|---|
| V1 | Previous week ‹ | Goes back a week, up to 12 weeks or the week of approval; ‹ then `aria-disabled` | Test: DIT `anEarlierWeekAndWhereThePagerStops`, e2e "earlier weeks by the arrows…" |
| V2 | Next week › | Forward to this week; › `aria-disabled` on this week, Enter does nothing, nothing asked | Test: e2e "earlier weeks by the arrows…" |
| V3 | Further back than 12 weeks | Not possible; a typed address gives 400, the app falls back to this week | Test: DIT/DT `theWeekIsAMonday…` (backend); app fallback: Screen |
| V4 | Tap a bar / a day | Opens Today on that date with "‹ Dashboard" at the top (state.from), which returns to the same week and month | Test: e2e "taps, each with one plain result…" (the table's link; the bar: same navigate) |
| V5 | Tap a future day this week | Opens Today on that day (its bookings) | Test: e2e "earlier weeks…" (same link) |
| V6 | Filter by barber | Not possible: everyone together | **NOT handled** (Pro's Each barber shows per-barber totals for a month, not per day) |
| V7 | Compare with last week | Only by tapping ‹; no "vs last week" line or ghost bars | **NOT handled** |
| V8 | An open day with no visits | Bar label "0" (only closed or before-approval days show "—") | Screen (no test asserts a 0 day) |
| V9 | Weekly off / a closed day / a "Closed" block | "—", no bar, row says Closed, no link | Test: DIT `thisWeeksVisitsCountDoneBookedAndClosedDays`, e2e "earlier weeks…" |
| V10 | Closed day that still had a walk-in | Its number shows (a day is blank only if closed and nothing recorded) | Screen |
| V11 | Salon changed its weekly off since a past week | The weekly hours keep no history, so past weeks are never marked closed by today's weekly off: they show the visits as they were (0 on an open day with none); dated closed days still show Closed | Test: DIT `aPastWeekIsNeverClosedByTodaysWeeklyOff`, e2e "earlier weeks…" (the past Sunday) |
| V12 | Monday morning | "N visits so far this week, and M more booked" | Test: DT, e2e "the owner finds…" |
| V13 | Week across a month (30 Nov–6 Dec) | Named by its days | Test: unit `names a week…` |
| V14 | Week across a year (28 Dec–3 Jan) | One week; this week with booked, then a past week; label "28 Dec–3 Jan" without a year | Test: DIT `aWeekAcrossTheNewYear` (app label: Screen) |
| V15 | A visit at 11:50 pm India time | Counted on that India day and month; 12:10 am on the next | Test: DIT `aVisitNearMidnightInIndiaCountsOnItsIndiaDayAndMonth` |
| V16 | Past midnight IST with the screen open | The next 5-minute read (or reopen) moves to the new day; header time says India time | Test: DT (dates by the clock), e2e "the owner finds…" (header) |
| V17 | Weeks before approval | "—"; ‹ stops at the week of approval | Test: DIT `anEarlierWeek…` |
| V18 | Booking moved or cancelled this week | Booked bars change on the next read (this week is never cached) | Test: DIT `thisWeekIsReadFresh…`, `thisWeeksVisits…` |
| V19 | Nobody tapped Start / a no-show | Not counted; the note says "done in the app" | Test: DIT `thisWeeksVisits…`, e2e (note) |
| V20 | Walk-in added while the Dashboard is open | Marked out of date; read again on opening, at most every 30 s | Test: e2e "a walk-in added marks…" |
| V21 | Phone offline, tap ‹ | "You're offline…tap Previous week again"; graphs stay; nothing asked | Test: e2e "offline…" |

### 5.2 Busy hours (all plans)

| # | The owner tries | What happens | Verdict |
|---|---|---|---|
| B1 | Go to an earlier period | No arrows: always each weekday's last 4 open days | By design; Test: DIT `busyHoursCount…` |
| B2 | Tap a cell for its number | One plain line under the strip: "Tue 1:00 PM–2:00 PM: 3 visits on the last 4 days the salon was open" (no pop-up); the tapped cell is outlined; closed cells do nothing; every number is also in "See the numbers" | Test: e2e "taps…" |
| B3 | Filter by barber | Not possible | **NOT handled** |
| B4 | Compare with last month | Not possible | **NOT handled** |
| B5 | A holiday week | Skipped: each weekday's last 4 *open* days (up to 8 weeks back) | Test: DIT `busyHoursCountEachWeekdaysLastFourOpenDaysInWholeVisits` |
| B6 | Closed hours / weekly off | Hatched "Closed"; a window never crosses a closed hour | Test: BHT `aWindowNeverCrossesAClosedHour…`, `columnsRunFrom…` |
| B7 | No hours set | No strip | Test: BHT `noHoursSetMeansNoStrip` |
| B8 | Evenly busy | "Your open hours are about equally busy"; no emptiest named | Test: BHT `aSalonWithEvenlyBusyHours…` |
| B9 | New salon (< 4 weeks or < 100 visits) | Wait line with visits so far; no Run an offer | Test: DIT `busyHoursWait…`, e2e "busy hours wait…" |
| B10 | Run an offer | Opens New offer, nothing filled in | Test: e2e (orange placement) / Screen (the empty form) |

### 5.3 Your customers (Grow, Pro)

| # | The owner tries | What happens | Verdict |
|---|---|---|---|
| C1 | Tap a ring group (legend row) | New, Haven't come lately and Regulars open Customers on that chip, Back returns to the Dashboard; "Now and then" has no chip, so it isn't a link | Test: e2e "taps…" |
| C2 | See who is in "Haven't come lately" | See them → Customers filtered AWAY; Back returns to the Dashboard | Test: e2e "Grow…", "taps…" |
| C3 | Go back in time / compare with last month | Not possible: the ring is "now" | **NOT handled** (by design) |
| C4 | Filter by barber | Not possible | **NOT handled** |
| C5 | Numbers differ from the Customers chips | Table caption explains (each counted once in the ring) | Test: e2e "Grow…" (caption) |
| C6 | Services still on 14 days | Line once with a link to Services and prices | Test: DIT `theFourteenDayLine…`, e2e "Grow…" |
| C7 | Under 10 customers | "Shows once 10 customers have come. N so far." | Screen (backend: DIT `yourCustomers…`) |
| C8 | Walk-ins without name or number | Counted in Visits, not in customers | Test: DIT `yourCustomers…` |

### 5.4 Due this week (Grow, Pro)

| # | The owner tries | What happens | Verdict |
|---|---|---|---|
| D1 | Tap a due customer | Opens their page (CustomerDetail, by their Customers id), Back returns to the Dashboard | Test: DIT `dueThisWeek…` (ids), e2e "taps…" |
| D2 | See all due | "N more" opens Customers on the due people, with their count; Back returns to the Dashboard | Test: DIT `dueThisWeek…`, e2e "Due: 5 more opens Customers…" |
| D3 | Already booked | Left out | Test: DIT `dueThisWeekByTheRemindersOwnRule…` |
| D4 | Reminder goes by itself | Only the count ("N of them get Clozest's reminder by themselves."); no item says who | Test: DIT `dueThisWeek…`, e2e "Grow…" |
| D8 | A booking left CONFIRMED after its time | Not "still to come": still due | Test: DIT `aStaleConfirmedBookingDoesNotHideACustomerWhoIsDue` |
| D9 | More than 30 due | The DUE list pages 30 at a time, none twice | Test: DIT `theDueListIsPagedLikeTheChips` |
| D7 | In the chair right now | Not due (IN_SERVICE counts as still to come, even past its planned end) | Test: DIT `dueThisWeek…` (Hari) |
| D5 | Nobody due | "Nobody is due for a visit in the next 7 days" (`dash.dueNone`, Lakshmi's), on the card and as the DUE list's empty text | Test: e2e "nobody due says so plainly" |
| D6 | What "the next 7 days" is | Today and the 6 days after (7 in all, `CustomerFilter.DUE_DAYS`); title "Due in the next 7 days" and the count say the same | Test: DIT `dueThisWeek…` (the 22nd the last day) |

### 5.5 Who comes back (Grow, Pro)

| # | The owner tries | What happens | Verdict |
|---|---|---|---|
| W1 | Earlier months | Fixed 3 months, no arrows | By design; Test: DIT `whoComesBack…` |
| W2 | Tap a month to see who | No tap (Premanshu's decision) | By decision |
| W3 | Exactly 60 / 61 days | Back / not back; a month shows once its last day + 60 days passed | Test: DIT `whoComesBack…` |
| W4 | Not enough yet | "Shows 2 months after your first 10 new customers." | Screen |

### 5.6 Recorded income (Pro)

| # | The owner tries | What happens | Verdict |
|---|---|---|---|
| I1 | This month vs last | "₹X so far this month, ₹Y more/less than by this day last month" | Test: DIT `recordedIncome…`, e2e "Pro…" |
| I2 | 31st vs a 30-day / February month | Last month capped at its end | Test: DT `lastMonthByThisDayIsCappedAtItsEnd` |
| I3 | First month (no full last month after approval) | "₹N so far this month" (`dash.incomeThisMonth`, Lakshmi's), no comparison | Test: DIT `noComparisonUntil…` |
| I4 | Tap a month bar | Sets Best services and Each barber below to that month (all 6 are within 5 back) and brings the month bar into view (no animation with reduced motion) | Test: e2e "taps…" |
| I5 | Older than 6 months | Not possible | By design |
| I6 | Offer price | Visits in an offer's hours count at the offer price saved with them (`appointment_services.price_paise`) | Test: DIT `anOfferPricedVisitCountsAtItsOfferPrice` |
| I7 | Filter by barber | Each barber card (month) only | **NOT handled** on this graph |
| I8 | Month change at midnight IST on the 1st | India months; header in India time | Screen / by code (DT checks the month bounds in UTC: `2027-01-31T18:30Z`) |
| I9 | Year change (Jan vs Dec) | Month maths crosses the year | Test: unit `shiftMonth('2027-01', -1)`, DT `theMonthIs…` |

### 5.7 Best services and Each barber (Pro, one month bar)

| # | The owner tries | What happens | Verdict |
|---|---|---|---|
| S1 | Previous / next month | ‹ › up to 5 back, both cards together | Test: DIT `bestServicesAndEachBarber…`, DT `theMonthIsThisMonthOrUpToFiveBack`, e2e "Pro…" |
| S2 | Compare with last month | Only by switching months | **NOT handled** |
| S3 | Tap a service or barber | No tap (Premanshu's decision) | By decision |
| S4 | 1st of the month | "Shows once 10 visits are done this month"; ‹ gives last month | Test: DIT (November); app: Screen |
| S5 | Barber added mid-month | "from 10 Dec" | Test: DIT, e2e "Pro…" |
| S6 | Barber removed | His row stays for that month | Test: DIT `bestServices…` |
| S7 | Service renamed / price changed / switched off | Booked price; today's name; still listed | Test: DIT `bestServices…` |
| S8 | A visit handed to another barber | Counts for the barber it ended with | Screen (by design, no test) |

### 5.8 Plans and locked graphs

| # | The owner tries | What happens | Verdict |
|---|---|---|---|
| P1 | Start: what Grow and Pro add | Six previews where the graphs would stand (Grow's three, then Pro's three), then one See plans card | Test: DT `theDefaultPlan…`, e2e "the owner finds…" |
| P2 | Grow: what Pro adds | Pro's three previews only | Test: e2e "Grow…" |
| P3 | Pro | No previews, no See plans card | Test: e2e "Pro…" |
| P4 | Locked graphs as **previews** | The graph's real shape from made-up proportions, blurred and dimmed, no figure, name or label in it; the lock and "Available on {plan}" are one plain link to the plans (`/subscription` for now) | Test: e2e "the owner finds…" (titles, the art empty of text, blurred, the link); 360 px Tamil: e2e "at 360 px…" |
| P5 | Tap See plans | Goes to `/subscription` (no Plan screen yet) | Screen (open item) |
| P6 | Plan upgraded | Read on every call: new sections on the next read | Test: DIT `theDefaultPlan…AndASalonsOwnPlanWins` |

### 5.9 Whole screen

| # | The owner tries | What happens | Verdict |
|---|---|---|---|
| A1 | Brand-new salon, no visit or booking | Empty state, Share your salon; no More graphs | Test: DIT `aSalonWithNothingYet…`, e2e "a salon with nothing yet…" |
| A2 | First visit lands | Graphs at once (this week fresh) | Test: DT `aFirstVisitThisWeekEndsTheEmptyStateAtOnce` |
| A3 | A helper or barber opens the app / types the address | No tab; address goes to Home; nothing asked | Test: DIT `onlyTheOwnerHas…`, e2e "helpers and barbers…", unit partner.test |
| A4 | Backend off (today) or an older backend | No tab; address goes to Today | Test: DT `offTheDashboard…`, over HTTP: backend SalonCustomersIntegrationTest `theDashboardIsOffByDefaultOverHttp`, e2e "with the backend off…" |
| A11 | 130% text (Android font size) | The graphs' own words and numbers grow with the root font size (`rootScale`), with room made for them (axis column, rows under the bars) | Test: e2e "at 360 px…"; checked by eye at 360 px Tamil 130% |
| A12 | Small tap targets | Every Dashboard link and "See the numbers" is at least 48 px high; short links ("5 more", "See plans") at least 48 px wide | Screen (classes `min-h-12`, `min-w-12`) |
| A10 | An out-of-range week or month in the address | 400 before anything is read or cached; the app falls back to this week | Test: DT `aWeekOrMonthOutOfRangeReadsAndCachesNothing` |
| A5 | Offline on first open | Try again, Write to us | Test: e2e "offline…" |
| A6 | Read fails with graphs on screen | Graphs stay with their time | Test: e2e "offline…" (other errors: Screen) |
| A7 | Server busy / 61 reads a minute | 503 waited out (two pools: a salon whose core is cached reads this week while every heavy permit is held); 429 with the salon pages' words | Test: DT `aBurstOnOneServer…`, `thisWeekIsReadWhileEveryHeavyPermitIsHeld`, DIT/DT `aBurstOfReadsIsHeldAtSixtyAMinute` |
| A8 | 360 px, Tamil, 130% text | Five tabs fit, nothing past the edge | Test: e2e "at 360 px…" |
| A9 | Many owners at once | 2 heavy + 8 light reads per server, shared reads per salon, read copy only; two salons read within 5 minutes each get their own numbers | Test: DT; DIT `twoSalonsReadWithinFiveMinutesEachGetTheirOwnNumbers`; load measured (backend README) |

## 6. Open items for Lakshmi (language reviewer)

**Round 3 (done, her exact words):** mr `customers.availableOn` "{plan} मध्ये मिळते"; new `dash.incomeThisMonth` and `dash.dueNone` in 6 languages; `dash.dueTitle` "Due in the next 7 days" in 6; `dash.dueAuto` deleted from all 6. "The next 7 days" is today and the 6 days after (code: `CustomerFilter.DUE_DAYS = 7`, today to today + 6), so the words match. The two wording gaps below are closed by these keys.

**Reviewed (her words):** `dash.busyCell` ("{when}: N visits on the last 4 days the salon was open") and `dash.busyWhat` ("Visits starting in each hour, on the last 4 days of each weekday the salon was open.") in all 6: "in the last 4 weeks" was false, as Busy hours counts each weekday's last 4 open days, up to 8 weeks back. The DUE list's label reuses `dash.dueTitle` as a plain label, not a button.

Earlier items:

- **4 draft strings, not reviewed:** `customers.availableOn`, `customers.seePlans`, `plans.grow`, `plans.pro` (Riya's drafts, in all 6 languages).
- **5 Telugu spacing changes** in `dash.json` (a space between the filled-in value and the next word, the app's rule): "{plan} లో", "{time} కి", "{day} కి", "{total} లో", "{place} లో". No words changed.
- **Wording gap 1:** with no comparison yet, the income sentence is built as `₹N` + `dash.incomeSoFar` ("₹28,450 so far"), a concatenation, not a reviewed sentence.
- **Wording gap 2:** nobody due reads "0 customers are due for a visit in the next 7 days" (no "Nobody is due" string).
- Also noticed: the Due card's title is "Due this week" while its sentence says "in the next 7 days".
- **"See plans"** links to `/subscription` until the Plan screen exists.
- **Reused, not new (fix round):** the DUE list's chip uses `dash.dueTitle` ("Due this week") as a chip label, and its empty text is `dash.dueCount` with 0 ("0 customers are due…", wording gap 2 again). The previews use `customers.availableOn` with `plans.grow` / `plans.pro` (2 of the 4 unreviewed drafts). `dash.dueAuto` ("Gets Clozest's reminder") is no longer shown (the per-customer flag is gone for privacy); the string is kept for Lakshmi to decide.

## 7. NOT handled: the list for Premanshu

1. ~~Locked graphs are text names, not previews (P4).~~ Done in the fix round: previews.
2. No barber filter on any graph (V6, B3, C4, I7).
3. No "compare with last period" on Visits, Busy hours, Customers, Best services or Each barber (V7, B4, C3, S2). Only income compares.
4. Taps that do nothing: busy hour cells, ring segments, due customers, who-comes-back months, income bars, services, barbers (B2, C1, D1, W2, I4, S3). Visits days are the only tap.
5. ~~"N more" on Due opens the full Customers list (D2).~~ Done: the DUE list.
6. ~~Past weeks' closed days follow today's hours (V11).~~ Done: past weeks are never closed by today's weekly off (no hours history exists).
7. ~~No test near midnight IST, across the new year, or with an offer price (V14, V15, I6).~~ Done: backend tests.

Items 2 and 3 are left for Premanshu's decision. Item 4 he decided (16 Dec): one tap, one plain result, no pop-ups. Busy hours, Your customers, Due and Recorded income are tappable as in B2, C1, D1 and I4; Who comes back, Best services and Each barber are not (W2, S3).

## 8. Follow-ups (noted, not done)

- **Round 3, Siddharth's optional items (done):** light pool 5; the DUE list's due day worked out once per customer (LATERAL); tests for a stale CONFIRMED booking and a DUE list over one page.
- **Siddharth (database architect), finding 3:** the planner's choice for `bookedPerDay` (this week's still-to-come bookings) to be checked on production-sized data; not changed in this round.
- **Nikhil (security reviewer), findings 2 and 3** (permit pool and cache sizing) were folded into Siddharth's two pools and the 5,000 cache; Sneha (QA) may still advise on the sizes.
