# The partner app's new screens: your salon's page, a lost customer, price group, public number, QR

Drawn by Riya (product designer), 26 Dec 2026, on partner `191627f5`. For the developers. **Behaviour:** `direction.md`; `direction-changes-1.md` wins over it; the look rules at the end of `direction-changes-2.md` win over both. **Why:** `plan.md`. **This file:** parts, sizes, motion, focus, words, and where a drawing differs from the direction (part 3).

## 1. How to see it
- **Pictures:** `overview/`, one for each group, today's screen beside the new one. `shots/`: every state, `<id>.<language>.<width>.webp`; `.today.` is the real app with its fake backend; `.tall.` is the whole page.
- **Live:** `npx vite -c design/city-and-profile/vite.config.ts`, then pick a drawing (`?s=p8-03-waiting&lang=te`). They are built from the app's real `src/` (styles, `Page`, `Button`, `Shell`, `AppointmentCard`, icons, logo, words). Copy the markup from `src/screens/*.tsx`.
- **Made again with:** `shoot.mjs` (drawings), `today.capture.ts` (today's app), `sheet.mjs` (overviews), `pics.py <customer shots>` (the customer's page inside "See it as a customer"). `shoot.mjs` warns about: page too wide, touch area under 44 px, cut words, two orange buttons, a missing draft.
- **Never shipped:** nothing here is imported by the app or built by CI. Leave `shots/`, `overview/` and `src/pics/` out when words or code go to main.
- **P10** is the real app with the ad's part taken out, not a drawing.
- Salon, people and numbers are made up; pictures are drawn in code (`src/art.ts`).
- **Left out of the pictures, stays as today:** P3's address and map, P4's map, video, holidays and "add me", Help's search and full answer list, the staff chips on Today.

## 2. Rules on every screen (all in `src/parts.tsx` and `src/app.css`, one place)
- **Borders:** `edge` (#5a7bb5) on everything tappable, `line` on the rest. In the app: `Button` secondary, `LinkRow`, `Chip` in `ui.tsx`.
- **One orange button.** While a card on Today asks for something, "+ Walk-in" is outlined.
- **Never a dead grey button.** Save appears with the first change. If something is still missing, the button is orange and works: the tap marks what is missing, there ("Tick this first."), and moves the focus to it.
- **One blue card a screen** (`ticket`: 165°, #1c63c4, #15305f 62%, #0f2752) carries what matters most. On its top only white or `ink`.
- **Sheet:** grab bar 44 x 6, title 1.375rem, first focus on the title (`tabindex=-1`), then top to bottom. Focus goes back to what opened it. Change `Sheet` in `ui.tsx` once.
- **No photo:** the initial in Poppins on the blue band.
- **SVG only.** Still typed in today's app, please draw: `←` and `›` in `ui.tsx`, `‹ ›` on Today, the hourglass in `ApprovalBar`, `✓ ○` in the checklist.
- **Sizes:** in rem. Buttons 48 high (the main one of a screen 56), radius 12; cards radius 16 to 24, padding 16; page margin 16; between parts 16. Titles in the top bar: one line with "…".
- **Telugu and Hindi:** nothing under 13 px; small text 15 px. Two buttons side by side go under each other when either would wrap (`Pair`). Service tiles go to 2 across when a word doesn't fit (`useWholeWords`, as today).
- **Text at 130%:** checked on 12 screens in English and Telugu. Today's step pills in sign-up ("Detail/s") break there: widen them or show only the open step's name.
- **Motion:** today's 150 ms colour change on press. New: the switch's knob 150 ms; an answered card fades in over 150 ms where the question stood; the next photo in P7d fades in over 150 ms. Nothing slides or bounces; off with reduced motion.
- **Contrast** (measured): white on #1c63c4 5.8, link on the blue card's end 5.9, muted on surface 7.4, navy on orange 6.6, edge on the page 3.8.
- **New icons, need the icon check:** QR, share and copy (both from the customer app), chevron.

## 3. Where a drawing differs from the direction, and why
1. **P6, first time:** the row "Known for" has the orange "Add" and a filled icon, so the hint points at something. The order of rows stays. *Suggestion:* put Known for first; then the hint isn't needed at all.
2. **P6, on top:** the salon's photo, name and its line, as a customer meets it, with "See it as a customer" on it.
3. **P7a, writing her own line:** the ready lines step aside ("Pick a ready line instead"), so box, preview and Save fit above the keyboard.
4. **P7c, one Save, not two:** the sheet "Who is it?" ends with **Done**; the page's Save sends everything. With two Saves an owner saves the sheet, goes back, and loses the rest. Leaving with changes asks, as elsewhere.
5. **P7d, services photo by photo:** one big photo, one tap on its service, and the next photo comes. Photos that need her stand on top as cards; the grid is only what is fine.
6. **P8, kept time and name are the biggest words; "+ Walk-in" is outlined while it waits.** Two at once: only the oldest has the orange button; it moves on when answered.
7. **P8, asking first:** the message the customer will get is shown before "Give to Ravi", so nobody ticks lightly. "Call Meena" is orange first; after the tick, "Give to Ravi" is.
8. **P4, "How?"** also shows the signs in a row with the middle one ringed.
9. **P2, one page with three questions** (the direction's wish); kinds stand 3 + 2, so the third question is seen sooner.
10. **P11, the QR on the phone is a white card on navy, not a white screen.** The code is as large and needs only its own white margin; the app still turns the brightness up. (Read back by a scanner in all five pictures.)
11. **P11, poster: the three steps go.** The code is 81 mm wide on A5 (today at most 59 mm) and can be scanned from a chair. "Not for payment" stands right under it.
12. **P5:** the yellow bar and the blue card say the same thing twice. *Suggestion:* no `ApprovalBar` on Today while this card is there. Drawn as today.
13. **P13, sign-in code:** no "Verify" button; the sixth digit checks by itself already.

## 4. Screen by screen

### P6. Your salon's page (new) · `/setup/page` · first row of `setup/SetupHub.tsx` · `src/screens/page.tsx`
Row 76 high at least, icon circle 44, title 1.0625rem, what is there in 0.9375rem. Nothing there: only "Add". Needs her: border and words in `warn`. After Save, back here with the green line (`role=status`), scrolled to the top. **See it as a customer:** blue frame, top bar 64 with Close; the page inside is the customer app's own (share the component or its built page; don't draw it twice). Buttons inside do nothing and show the line for 3 seconds. **Focus:** back → Help → See it as a customer → Got it → the five rows.

### P7a. What we stand for (new) · `Choice` rows 56 high, `role=radiogroup`, arrows move
Own line: `BigBox`, 80 letters, preview in the blue card. Phone, link or price: said under the box while typing.

### P7b. Known for (new) · `BestAt` tiles of `setup/StaffDetail.tsx`, 100 high, 3 across
The fourth tap changes the title to "Take one off first." (`role=status`). Nothing is taken off by itself.

### P7c. Good to know (new)
The whole row is the switch (`role=switch`, 60 high), not only the 32 px knob. "Women staff" opens the sheet: faces 76 high, `aria-pressed`. Women only isn't shown to a men's salon.

### P7d. Our work (new) · `shop/photoOutbox.ts` for sending · `src/screens/work.tsx`
Grid 3 across, square, radius 12. Checking: photo at 55% with a pill. First photo: "Shown first". One photo: full screen, three buttons. Remove asks once.
**The three pictures on the empty page** are drawings from `src/art.ts`; they need the picture review before they ship.

### P7e. How to find us (new)
`BigBox`, 60 letters, 1.125rem. Under it the address with the pin, as in Directions.

### P8. A customer can't find the salon (new) · `day/Today.tsx`, `day/AppointmentSheet.tsx`, `notifications/Inbox.tsx` · `src/screens/lost.tsx`
Card: name 1.625rem, kept time 1.125rem semibold, both buttons 56 high. The words are `role=alert` once; answers are `role=status`. From the notification: scroll to the card and focus its heading. First on Today, above every other card. Barbers: only "Coming out". The lock screen shows Android's look; we decide only its two lines. **Giving away:** rows 64 high with faces instead of today's chips.

### P4, P9. Price group · `shop/Register.tsx` (`SalonReview`), `setup/Services.tsx`, `setup/PriceRight.tsx` · `src/screens/price.tsx`
`GroupCard`: signs 1.5rem, name 1.25rem, no medal, same look for all groups. A group's name never breaks inside (no-break space, hyphen and word joiner: `whole()`). Our team's price question stands on Services and as a card on Today. "Levels are gone" can be closed, and comes once.

### P3. Public number · `shop/Register.tsx` (`RegisterDetails`), later `/setup/number` · `src/screens/price.tsx`
Two `Choice` rows, then today's `Field` and `CodeInput`. The code checks itself at the sixth digit. Save comes back when the number is confirmed or is a landline.

### P11, P12. Share, QR, poster, Google · `share/SharePage.tsx`, `share/poster.ts` · `src/screens/share.tsx`, `src/poster.ts`
QR card 328 wide at 360, error correction Q. Keep the screen awake while it shows. The poster's buttons are drawn as in the Play Store app; on the website they stay Download and Print, as today. `src/poster.ts` is today's file with the new layout, ready to copy (its tests need the new fields). **P12's Google words** come from Google's help page (read 26 Dec, a copy of 12 Dec); Tanvi checks them on a phone before this is built.

### P1, P2, P5 · `shop/Start.tsx`, `RegisterReady.tsx`, `SalonKind.tsx`, `Home.tsx`, `guide/SetupChecklist.tsx` · `src/screens/sign.tsx`
P5: staff first (filled icon); when done, the filled icon moves to "Tell customers about your salon". The QR step leaves the list once "Show my QR" was tapped.

### P10, P13 · `cards/*`, `components/ContactUs.tsx`, `legal/Contact.tsx`, `help/NeedHelp.tsx`, `ratings/Ratings.tsx`, `subscription/plans.ts`, `ErrorBoundary.tsx` · `src/screens/rest.tsx`
Number and email as selectable text with Copy. Crash screen: text only, with the logo. Agree screen: the number's point first; the wording is a placeholder for Pooja.

## 5. Filling in the page: taps
| Part | Taps in our app |
|---|---|
| Known for: Add, three services, Save | 5 |
| What we stand for: Add, a line, Save | 3 |
| Good to know: Add, Women staff, two faces, tick, Done, three switches, Save | 10 |
| Our work, 4 photos: Add, Add photos, Choose, four services, tick, Send, back | 10 (and 5 in the phone's own gallery) |
| How to find us: Add, the box, Save | 3 (and about 47 letters) |
| **All** | **31, with the gallery 36** |

At about 3 seconds a tap, plus typing and looking for photos: **about 2½ to 3 minutes. An estimate, not yet timed with an owner.** Without photos: 21 taps, under 2 minutes. Known for alone: 5 taps.

## 6. Words
- **`words/en.json` is final English, ready for the app.** Each top name is a file in `src/i18n/en/`. New files: `page`, `work`, `lost`, `group`, `number`, `home`, `google`. Added to today's: `sign`, `share`, `help`, `ratings`, `cards`, `chat`, `auth`. **Three replace today's words:** `cards.rowSub`, `auth.agreePoint1`, `auth.agreePoint2`.
- `words/te.json`, `words/hi.json`: **Riya's drafts** for P4, P6, P7c, P7d, P8, P11 and what they touch. Lakshmi owns the final ones, and all the rest. Words shared with the customer app are the same as in its drafts.
- Words not in the direction, mine: the hints and errors that fill a state it only names (offline, too early, "Pick a ready line instead", "Customers scan it from your phone", "Suresh will call Kiran.").
- Pooja checks: `auth.*`, `number.explain`, `number.agreePoint`, `work.tick`, `work.hidden*`, `page.saidYes`, `lost.told`.
- Go with this round: `level.json`, `share.posterPay`, `share.posterStep*`, `plans.fFeatured*`, `auth.agreeAd`, the link and ad words in `cards.json`.
