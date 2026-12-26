# Google Play launch plan: Clozest Partner and Clozest

Karthik (Android and Play Store engineer), 26 December 2026. This replaces the version of 17 December.

**Code read** (each head checked with `git ls-remote` on 26 Dec 2026):

| Repo | `main` |
|---|---|
| partner | `191627f5` |
| customer | `cdaa0b10` |
| backend | `b46b998e` |
| clozest-websites | `36792b03` |

In this file P = partner repo, C = customer repo, B = backend repo, W = clozest-websites.

**How Google's pages were read.** All on 26 Dec 2026, through a reader that gives a summary with short quotes from a
stored copy, most of them 1 to 3 weeks old. The page itself couldn't be opened directly from here. Where this plan
depends on exact wording, look at the page again in Play Console on the day. "Not confirmed" means no Google page
answered it.

---

## 1. The answers that matter most

| Question | Clozest Partner | Clozest (customer) |
|---|---|---|
| Does the app contain ads? | **No** | **Yes** (Featured nearby). Section 3 |
| Advertising ID used? | **No** | **No** |
| Collects data? | Yes | Yes |
| Shares data? | **Location only** (map pictures from OpenStreetMap), until the maps come from a provider under contract. Section 4 | the same |
| Encrypted in transit? | Yes | Yes |
| Can people ask for deletion? | Yes, in the app and on the web | Yes, in the app and on the web |
| Target age | 18 and over only | 18 and over only |
| Financial features / health features | None / none | None / none |

## 2. What changed since 17 December

| Before | Now | Source |
|---|---|---|
| "No ads" for both apps | Customer app: Yes | C `src/features/featured/`, section 3 |
| WhatsApp through 360dialog | MSG91, one thank-you per person and salon | B README "WhatsApp through MSG91"; both privacy pages |
| Walk-ins' birthdays collected | No longer kept | B README "WhatsApp to walk-ins since 21 Dec 2026" (V270) |
| Trade licence required | Not asked for any more; an old one can only be removed | P `src/features/shop/SalonDocument.tsx` |
| No microphone | Both apps ask for the microphone (voice messages to support) | both `AndroidManifest.xml` |
| Native level 4 or 5 | Partner **6**, customer **7** (**8** once change #87 is in) | `android/native-level`; C PR #87 |
| Trial has everything in Grow | Trial has everything in **Pro** | P `src/lib/business.ts` |
| Review sign-in not built | Built, **off until two settings are filled in** | B `PlayReviewNumber.java` |
| `delete-account` pages missing | Built, both sites | W `partner/delete-account.html`, `customer/delete-account.html` |
| `/subscription` page missing | Built | W `partner/subscription.html` |
| Support can't delete an account | Built | B `SupportAccountDeletion.java`, `TicketAdminController.java:54-93` |
| A secret inside the Pub/Sub address | Not needed: Google's signed message is checked instead | B README "Pub/Sub push with OIDC" |
| New here | Cards and ads checked by an AI service in the USA; public salon web page; Google's 2027 rules | sections 4, 5 and 6 |

"Built" means it is in `main`. Seen live on 26 Dec: both `delete-account` pages and the partner `/subscription` page.

---

## 3. Ads

**What Google counts.** Google's page says ads include native ads that look like other content, for example sponsored
articles or ads in a feed, and ads that promote your own apps. Paid product placement and offers to upgrade inside the
app aren't covered by the label. The developer must answer correctly; a wrong answer can lead to suspension
([Prepare your app for review](https://support.google.com/googleplay/android-developer/answer/9859455), copy of 24 Dec).

**Customer app: Yes.**
- Home shows one salon's ad beside the salon list, under "Featured nearby", with the word "Ad"
  (C `src/features/featured/Featured.tsx`, `AdPill.tsx`; used in `src/features/salon/SalonList.tsx:90`). "See all"
  lists more (`FeaturedPage.tsx`).
- Salons get it as part of Clozest Pro and the trial (B README "Ads of salons nearby (V293)"). It is a native ad in a
  feed, even with no ad company and no ad SDK.
- The server shows ads only when `POLICY_ADS_VERSION` is set (B `application.properties:356`, empty by default). I
  couldn't see the live value. **The answer is Yes either way**, because the server can switch ads on in the same app.

**Partner app: No.** The owner makes and previews his own ad there, but nobody is shown an ad. "See plans" and upgrades
are offers inside the app, which the label doesn't cover.

**What follows from Yes:**
1. The store page of the customer app shows "Contains ads". Everybody sees it.
2. Data safety must name **Advertising or marketing** as a purpose (section 4).
3. **Advertising ID: answer No.** Google asks apps that use it to declare the `AD_ID` permission
   ([Advertising ID](https://support.google.com/googleplay/android-developer/answer/6048248)). Neither merged manifest
   has it (CI runs P #618 and C #419, step "The app's permissions"). Where the form sits in Play Console: not
   confirmed. Check the bundle's permission list again after the first upload.
4. The ads policy ([Ads](https://support.google.com/googleplay/android-developer/answer/9857753)), against our code:

| Rule | Ours |
|---|---|
| Ads fit the app's age rating | Pictures and words are checked before anyone sees them (B `CardCheckJob`) |
| Must not look like the system or a warning | Marked "Ad" on Home, in the list and when opened |
| No surprise full-screen ads | The large ad opens only when tapped, with a close button (`AdViewer.tsx`) |
| Location not asked for only because of ads | Location is for the salon list; the ad uses the same place |
| Location use for ads is clear and in the privacy policy | Yes, customer policy "Why we use it" |

5. In the age-rating form, answer the ads question Yes too, if it is asked.

### 3a. If Featured nearby is removed (planned, not decided)

Use this only when the code is really gone from the build that is uploaded. Switching it off on the server isn't enough.

| Answer | Becomes | Only if |
|---|---|---|
| Contains ads (customer) | **No**, but see the warning below | everything in the list below is gone |
| Advertising ID | stays No | — |
| Location, purpose "Advertising or marketing" | goes away; "App functionality" stays | no ad is chosen by place any more |
| App interactions, purpose "Advertising or marketing" | stays | salons' message cards still record seen, opened and tapped (`salon_card_sends`) |
| Birthday, device ID and past visits, "Advertising or marketing" | stays | salons still send offers, come-back reminders and birthday wishes |
| Partner app answers | "Advertising or marketing" stays for the owner's cards and the WhatsApp thank-you | — |

**What has to be gone:**
- Customer app: `src/features/featured/`, `src/api/featured.ts`, their routes in `src/app/App.tsx`, and the uses in
  `SalonList.tsx`, `AboutSalon.tsx`, `CardViewer.tsx`, `src/api/bookings.ts`, `signOut.ts` and `main.tsx`.
- Backend: `SalonAdController`, `SalonAds`, `NearbyAds`, `AdTurn`, `SalonAdStore`, and the rows in `salon_ad_seen` and
  `salon_ad_hides`.
- Partner app: the "To new people nearby" card (`NEW_PEOPLE` in `src/api/cards.ts` and `src/features/cards/`).
- Words: "Featured nearby" in the Pro plan (P `plans.fFeatured`), the website's subscription page, both privacy
  policies, the customer terms, and the store text. Plan features and policy words are Premanshu's to approve.

**Warning.** The customer policy calls two things advertising: ads nearby, **and** messages from salons a customer
visited. The second one stays. Google's page doesn't say whether such messages count as ads. I think No is right for
them, as they go only to past customers and can be stopped, but this is my reading, not Google's. Pooja (legal and
compliance) should look at that policy sentence, and Play support can be asked once the account exists. If in doubt,
answer Yes: the cost is one label.

**Showing the whole city instead of 2 km doesn't change the location answers.** The phone still sends its exact point
to sort the salons (C `src/api/salons.ts`, 6 decimals), so both approximate and precise location stay "collected".
It does make the exact point less needed. That matters when we move to Android 17 (section 6).

---

## 4. Data safety

**Google's words**
([Data safety](https://support.google.com/googleplay/android-developer/answer/10787469), copy of 26 Dec):
- **Collected**: sent off the phone, also by SDKs and by web views whose code we control.
- **Shared**: passed to a third party. Not shared: a service provider working for us; the law; something the person
  starts and expects.
- **Optional**: people can use the app without giving it. If any version needs it, it is required.
- **Kept only in memory for the request**: must still be entered in the form; it isn't shown on the store page.
- Data that a payment company collects directly from the person, and we never see, needn't be declared.

**Shared, and why only location.** The small map loads its pictures straight from `tile.openstreetmap.org`
(P and C `src/components/PinMap.tsx:6`; `VITE_MAP_TILES` is empty in both CI builds). At that zoom the request shows the
spot to within about a street. The privacy policy names OpenStreetMap, but we have no contract with it, so I don't call
it a service provider. The honest answer is **location shared, for App functionality**. If the maps move to a provider
under contract, it becomes "not shared". Pooja confirms.

All others work for us, as both policies say: Railway, Neon, Redis Cloud, Cloudflare (also the robot check), Google,
Resend, MSG91 with Meta, Razorpay, Anthropic. A salon seeing the name and number of a customer who books it is
something the customer starts; the booking screen says so.

**What is not sent:** no crash, analytics or ad SDK in either `package.json` or `build.gradle`. The updater sends no
statistics (`capacitor.config.ts`, `statsUrl: ''`). Google's libraries in the apps: Firebase Messaging (uses an
installation ID, [Firebase privacy](https://firebase.google.com/support/privacy)), Play Billing (partner), SMS code
helper, install referrer and sign-in (customer).

### 4a. Clozest Partner

Purposes: **F** App functionality · **A** Analytics · **D** Developer communications · **M** Advertising or marketing ·
**S** Fraud prevention, security and compliance · **P** Personalization · **C** Account management.

| Google's type | Collected | Shared | Required? | Purposes | What it is, and the source |
|---|---|---|---|---|---|
| Approximate location | Yes | **Yes (F)** | Optional | F | The salon's pin. "Use my location", or placed by hand. `src/lib/locate.ts:20`, `src/features/shop/Register.tsx:813` |
| Precise location | Yes | **Yes (F)** | Optional | F | the same |
| Name | Yes | No | Required | F, C | Own name, staff names, walk-ins' names if typed. `NameStep.tsx`, `src/api/salon.ts` |
| Email address | Yes | No | Required | F, C, D, S | Sign-up needs it. `src/app/guards.tsx` (`missingSteps`) |
| User IDs | Yes | No | Required | F, C | Our account id. `src/store/session.ts` |
| Address | Yes | No | Required (owner) | F | The salon's address. `Register.tsx` |
| Phone number | Yes | No | Required | F, C, S, M | Sign-in; walk-ins' numbers if typed. M: "Show my number" on cards and the ad, and the WhatsApp thank-you, which invites the next booking. `PhoneStep.tsx`, `src/api/cards.ts`, `WalkInWhatsApp.tsx:116` |
| Race, beliefs, orientation | No | No | — | — | never asked |
| Other personal info | Yes | No | Optional | F, S | GST, Udyam or company number if given (a GST number can contain the owner's PAN). `RegistrationPage.tsx` |
| User payment info | No | No | — | — | Typed into Razorpay's or Google's own screen; we never get it. `src/lib/razorpay.ts` |
| Purchase history | Yes | No | Required (owner) | F, C | The Clozest subscription. `src/api/subscription.ts` |
| Credit score; other financial info | No | No | — | — | The income an owner records is under "Other user-generated content" |
| Health, fitness | No | No | — | — | — |
| Emails; SMS or MMS | No | No | — | — | The code is read from one SMS after the person's yes, or by Google's own service; no SMS permission (CI fails if one appears) |
| Other in-app messages | Yes | No | Optional | F | Support chat. `src/api/chat.ts` |
| Photos | Yes | No | Required (owner) | F, S, M | Owner, salon, staff; own pictures on cards and the ad, checked by Anthropic in the USA. `SalonPhotos.tsx`, B `AnthropicCardChecker.java` |
| Videos | Yes | No | Required (owner) | F, S | The salon video; support files. `SalonVideo.tsx`, B `Shop.readyForVisit` |
| Voice or sound recordings | Yes | No | Optional | F | Voice messages to support. `src/features/chat/recorder.ts` |
| Music; other audio | No | No | — | — | — |
| Files and docs | Yes | No | Optional | F | Files sent to support. `src/api/ticketFiles.ts` |
| Calendar; contacts | No | No | — | — | no such permission |
| App interactions | Yes | No | Required | A | One line per person and day of use, kept 35 days. B `daily_activity`, `DailyTotals.java:47` |
| In-app search history | Yes, in memory only | No | Optional | F | Customer search by name. B README `GET /salon/customers?q=` |
| Installed apps | No | No | — | — | `UpiIntentsPlugin` only opens the UPI app picked |
| Other user-generated content | Yes | No | Required | F, M | Services, prices, offers, hours, leave, walk-ins; words and links on cards and the ad. `src/api/salon.ts`, `offers.ts`, `cards.ts` |
| Other actions | Yes | No | Required | F | Starting, moving and finishing visits. `src/api/dayBoard.ts` |
| Web browsing | No | No | — | — | — |
| Crash logs, diagnostics, other | No | No | — | — | The update check sends only version numbers, no person. `src/lib/appUpdates.ts` |
| Device or other IDs | Yes | No | Required | F, S, D | Notification token, Firebase installation ID, device name; network address in the security log; robot check. `src/api/appPush.ts`, `src/lib/device.ts`, B `V103__privacy.sql:44` |

### 4b. Clozest (customer)

| Google's type | Collected | Shared | Required? | Purposes | What it is, and the source |
|---|---|---|---|---|---|
| Approximate location | Yes | **Yes (F)** | Optional | F, **M** | Salons near you; ads near you. `src/store/location.ts:103`, `src/api/featured.ts` |
| Precise location | Yes | **Yes (F)** | Optional | F, **M** | the same, 6 decimals. An address can be typed instead (`LocationGate.tsx`) |
| Name | Yes | No | Required | F, C | `NameStep.tsx`; shown to the salon booked |
| Email address | Yes | No | Required | F, C, D, S | Booking needs a verified email. `guards.tsx` (`EmailVerifiedOnly`) |
| User IDs | Yes | No | Required | F, C | Our account id. `src/store/session.ts` |
| Address | Yes | No | Optional | F, **M** | Saved places; the chosen one also decides the ads. `src/api/places.ts` |
| Phone number | Yes | No | Required | F, C, S | Sign-in; shown to the salon booked. `PhoneStep.tsx` |
| Race, beliefs, orientation | No | No | — | — | never asked |
| Other personal info | Yes | No | Optional | F, **M** | Birthday, day and month, for salons' birthday wishes. `src/api/birthday.ts` |
| User payment info; purchase history; other financial | No | No | — | — | Customers pay at the salon |
| Health, fitness | No | No | — | — | — |
| Emails; SMS or MMS | No | No | — | — | as for the partner app |
| Other in-app messages | Yes | No | Optional | F | Support chat. `src/api/chat.ts` |
| Photos; videos | Yes | No | Optional | F | Only what is sent to support. `src/api/ticketFiles.ts` |
| Voice or sound recordings | Yes | No | Optional | F | Voice messages to support. `recorder.ts` |
| Music; other audio | No | No | — | — | — |
| Files and docs | Yes | No | Optional | F | Files sent to support |
| Calendar; contacts | No | No | — | — | no such permission |
| App interactions | Yes | No | Required | F, A, **M** | Ads and cards seen, opened, tapped (B `salon_ad_seen`, `salon_card_sends`); day of use, 35 days (`daily_activity`) |
| In-app search history | Yes, in memory only | No | Optional | F | Salon search `q=`. `src/api/salons.ts:50`. I found no table and no request log that keeps it |
| Installed apps | No | No | — | — | — |
| Other user-generated content | Yes | No | Optional | F | Ratings and comments; reports of an ad or card. `RateVisit.tsx` |
| Other actions | Yes | No | Required | F, P, **M** | Bookings, saved salons, stopped messages, hidden ads; past visits decide who gets offers and which ads. `src/api/bookings.ts`, `saved.ts` |
| Web browsing | No | No | — | — | — |
| Crash logs, diagnostics, other | No | No | — | — | as for the partner app |
| Device or other IDs | Yes | No | Required | F, S, D, **M** | as for the partner app; M because offers come as notifications |

Notes:
- **Install referrer:** only the salon's public code is read and used to open that salon. No new type
  (C `src/lib/fromSalon.ts`). Change #87 only lets it be the salon's link code.
- **Continue with Google** is off in today's builds: CI doesn't pass `VITE_GOOGLE_CLIENT_ID`
  (C `src/lib/googleSignIn.ts`). When on, it gives the same email address; no new type.
- **The public salon page** (clozest.in/salons/…) shows the salon's own details to anybody with the link. The owner is
  told and agrees. It is published by us for the owner, so it isn't "sharing" with a company. The partner policy says so.
- **The last two questions:** encrypted in transit, yes (`androidScheme: 'https'`, all addresses https). Deletion, yes:
  `https://partner.clozest.in/delete-account` and `https://clozest.in/delete-account`.
- If any answer here changes in the code later, the form is changed first. Screen updates reach phones without Google's
  review, so nobody else will catch it.

### 4c. Does it agree with the live privacy policy?

Compared with the policy of 25 Dec 2026 in W `main`. The live pages could be read only as a copy from 24 Dec, dated
24 December; they already name the ads, OpenStreetMap, Anthropic and MSG91. That the 25 December text is live: not
confirmed. Look once before sending. The text agrees with the form, except:

| # | Mismatch | Effect | Who |
|---|---|---|---|
| 1 | **Neither policy says that we note each day a person used the app** (`daily_activity`: account, day, app or web; 35 days). They list devices and a security log only | Our data safety form would say "App interactions, Analytics" and the policy wouldn't | Pooja; Premanshu approves any new words |
| 2 | OpenStreetMap stands in the list of services that "run Clozest for us", without a contract | The form says location is shared | Pooja, or move the maps |
| 3 | `docs/privacy/processors.md` in the backend is old: no MSG91 WhatsApp, no OpenStreetMap; Anthropic only for licences | Internal list, not public | Pooja |

---

## 5. App content, item by item

| Item | Partner | Customer |
|---|---|---|
| Privacy policy | `https://partner.clozest.in/privacy` | `https://clozest.in/privacy` |
| Ads | No | Yes |
| Advertising ID | No | No |
| App access | Restricted: section 5a | Restricted: section 5a |
| Content rating | Form for "Utility, productivity, communication or other" (the category name is from 17 Dec; not confirmed again). Say honestly: people see content made by other users; support chat; purchases | The same; users see salons' photos, words and ads; location is used to show salons |
| Target audience | 18 and over only | 18 and over only |
| Data safety | 4a | 4b |
| Financial features | "My app doesn't provide any financial features" | the same |
| Health | "My app doesn't provide any health features" | the same |
| Government, news | No | No |
| Category | Business | Beauty |

- Financial and health forms are needed from **every** developer, also with nothing to declare
  ([financial](https://support.google.com/googleplay/android-developer/answer/13849271),
  [health](https://support.google.com/googleplay/android-developer/answer/14738291)). Kirana (with its credit book) is
  off in both builds (CI: "Kirana off for this build"). Switching it on means answering again.
- **18 and over**
  ([Target audience](https://support.google.com/googleplay/android-developer/answer/9867159)): "Restrict Minor Access"
  is an extra tick that hides the app from people Google thinks are under 18. It isn't required for us as far as I can
  see. I would leave it off at first; Pooja decides.
- **Content by users**
  ([User-generated content](https://support.google.com/googleplay/android-developer/answer/9876937)): Google wants
  agreed terms, checking, a way to report inside the app, and blocking.
  - Have: terms agreed at sign-up; pictures and words checked; "Hide or report" on ads; "Tell us" on cards; stopping a
    salon's messages; hiding its ads.
  - **Gap:** a salon's own page (photos, services, offers) has only the general Help button, no "report this salon"
    (C `src/features/salon/`). Google may ask for it. A small link there closes the gap. Not built.
- **Permission forms.** Both merged manifests have no SMS, call log, contacts, background location, photo-library or
  typed foreground-service permission, so I expect none of those forms. They do have plain `FOREGROUND_SERVICE`, which
  comes from a library. Google's page ties the form to typed services
  ([foreground service](https://support.google.com/googleplay/android-developer/answer/13392821)). If a form is missing,
  Play Console shows it at the release step
  ([Declare permissions](https://support.google.com/googleplay/android-developer/answer/9214102)).
- **Screen updates** (new screens without a new app) are allowed for JavaScript in a web view, as long as they can't
  break the rules ([Device and network abuse](https://support.google.com/googleplay/android-developer/answer/16559646)).
  Until `storeVersionCode` is set, Play apps get none, so reviewers see exactly what we sent (B README "App updates").

### 5a. How Google's reviewer gets in

Google wants sign-in details that always work, from any country, can be used again and don't need a one-time code
([sign-in details](https://support.google.com/googleplay/android-developer/answer/15748846)).

- **Built, not switched on in the code's defaults.** One number and one fixed 6-digit code, for **both** apps
  (`PLAY_REVIEW_PHONE`, `PLAY_REVIEW_CODE`; B `PlayReviewNumber.java`). I couldn't see whether they are set live.
- The number must be one that has **never** been used for a real Clozest account. Otherwise **the whole server refuses
  to start**. Use a spare SIM.
- The review salon "Clozest Review Salon" belongs to that same account. Real customers can't see it.

**Three things that would trip a reviewer, and the fix (team):**
1. *A reviewer abroad sees "No salons".* The list follows the phone's place. Save the salon's address as "Home" on the
   review account, and write: "Tap 'Or enter an address', then Home."
2. *The salon is closed.* Give it long opening hours, every day.
3. *Missed test bookings pause online booking* (3 in 60 days). Finish or cancel them before each review.

**Trial.** Keep the trial running during the review, so every feature is open. It lasts 30 days from approval, so
approve the review salon just before sending. Paying opens only when the trial ends; if Google wants to see it, a super
admin ends that salon's trial in the admin website.

**Text for "Any other instructions"** (number and code are typed in by Premanshu only):

> Choose English. Enter the phone number above and the code. This is a review account: no SMS is sent.
> Partner app: the salon "Clozest Review Salon" is approved and in its free trial, so all features are open.
> Subscription: You › Subscription. Payment opens when the trial ends; write to us and we end it for you.
> Customer app: tap "Or enter an address", choose Home, open "Clozest Review Salon" and book. Payment is at the salon.

Check these words against the real screens when the build is ready.

---

## 6. Google's technical rules, checked

| Rule | What Google says | Us |
|---|---|---|
| Target API | New apps must target Android 16 (36) since 31 Aug 2026 ([page](https://support.google.com/googleplay/android-developer/answer/11926878)) | 36, both. OK |
| App bundle, signing | New apps are enrolled in Play App Signing with the first bundle; we keep an upload key ([page](https://support.google.com/googleplay/android-developer/answer/9842756)). That a bundle is compulsory: the page doesn't say it | CI builds `app-release.aab` |
| Billing library | Version 8 is allowed until 31 Aug 2027 ([page](https://developer.android.com/google/play/billing/deprecation-faq)) | 8.0.0. OK; plan 9 |
| 16 KB pages | From 1 Feb 2027 updates without support can't be released ([page](https://developer.android.com/guide/practices/page-sizes)) | **Not confirmed.** Vikram looks for `.so` files in the bundle |
| Code shrinking | From 15 Feb 2027, apps with over 10 MB of code need 25% shrinking. Below that, nothing ([preview](https://support.google.com/googleplay/android-developer/answer/18852573)) | Shrinking is off (`minifyEnabled false`). **Size not confirmed**; the bundle explorer shows it |
| Memory | From 15 Feb 2027, limits by phone size; none for phones under 4 GB (same page) | Measure on a real 4 GB phone |
| Exact location | From 27 Jan 2027, apps **targeting Android 17** must use Google's location button, or explain why not ([preview](https://support.google.com/googleplay/android-developer/answer/16909972)) | Not yet: we target 16. Must be ready before we move to 17 |
| Developer verification | Identity checked and package names registered; unregistered apps can be removed ([page](https://support.google.com/googleplay/android-developer/answer/16984799)) | See the risk below |
| Closed test, 12 people, 14 days | Asked of personal accounts ([page](https://support.google.com/googleplay/android-developer/answer/14151465)) | We open an organisation account; the page names only personal ones |

**Risk: package names.** Google gives a name with few installs to the first signing key it saw. Our test APKs use the
names `com.clozest.partner` and `com.clozest.customer` with a test key, and may be on phones already. When the apps exist
in Play Console, look at the registration status of both names the same day. If Google holds the test key, we can prove
we own it, as we have it. From then on, testers should install from the internal test.

---

## 7. Paying for the subscription

Plans, exactly: **Clozest Start ₹499, Clozest Grow ₹999, Clozest Pro ₹1,999** a month.

- **Choice screen in India:** the owner picks Google Play or Razorpay (P `PlayBillingPlugin.java:53`). The India
  programme needs accepted terms, a PCI DSS statement, a way to report fraud, and every payment reported within 24 hours
  ([page](https://support.google.com/googleplay/android-developer/answer/13306652)). The backend reports by itself.
- **Google's fee:** 15% on subscriptions in India, 4 points less for Razorpay payments, so 11%
  ([Service fees](https://support.google.com/googleplay/android-developer/answer/112622)). Razorpay's own fee comes on
  top. The new lower fees (10% + 5%) are not in India yet; Google says they will come everywhere, without a date.

| Plan | Google Play (15%) | Razorpay (11%, plus Razorpay's fee) |
|---|---|---|
| ₹499 | ₹74.85 | ₹54.89 |
| ₹999 | ₹149.85 | ₹109.89 |
| ₹1,999 | ₹299.85 | ₹219.89 |

  Tax on these fees: not confirmed, ask the CA.
- **The buyer must pay exactly the price above.** Google adds tax by itself when a price is set
  ([Create a subscription](https://support.google.com/googleplay/android-developer/answer/140504)). Look at the final
  buyer price before saving.
- Products, type exactly (they can never be renamed): `clozest_start`, `clozest_grow`, `clozest_pro`. One base plan
  each, `monthly`, auto-renewing, India only, **no** free-trial offer, no other offers. Then Activate.
- **Can the apps go public before payments work?** The app then says paying isn't open yet
  (B README, `inAppProductId` null). But every salon's trial ends after 30 days, so payments must work within 30 days of
  the first approved salon.

---

## 8. Store texts and pictures

- **Texts:** branch `docs/play-store-assets`, file `docs/play/store-listing.md` (Aman, growth and marketing).
- **Pictures:** branch `design/play-store-pictures`, folder `docs/play/pictures/`.
- **Limits:** name 30, short 80, full 4,000 characters
  ([page](https://support.google.com/googleplay/android-developer/answer/9859152)). Icon 512 × 512, feature graphic
  1024 × 500, 2 to 8 phone screenshots, four or more at 1080 × 1920
  ([page](https://support.google.com/googleplay/android-developer/answer/9866151)).
- **Pictures or texts made or changed with AI** must be ticked as such when added
  ([page](https://support.google.com/googleplay/android-developer/answer/17262077)). Google then shows an AI label.

**Aman's texts (commit `d6a7068a`) against this plan:**

| Text | Verdict |
|---|---|
| Partner: "Featured nearby (an ad for your salon in the Clozest app, which you turn on)" | Agrees with Ads = Yes. Goes out if Featured nearby is removed |
| Both: "A person at Clozest checks photos and video before …" | Agrees. Keep it to photos and video: cards and ads are checked by AI first, so never "everything is checked by a person" |
| Customer: **"A 'Licensed' badge shows where Clozest has checked the salon's trade licence"** | **Wrong, take it out in all three languages.** No salon has the badge any more: the server always sends none (B `BookingService.java:443`) |
| Customer: "Salons within 2 km of you" | True today. Changes with the whole-city list |
| Partner: the three prices in the full description | Google's advice page says not to put prices in the text ([page](https://support.google.com/googleplay/android-developer/answer/13393723)). Advice, not the policy itself. Safer without the amounts |

---

## 9. Who does what, in order

Most clicks in Play Console, Google Cloud and Search Console can be done by the team in Premanshu's own signed-in
Chrome while he is there. **Only the steps below are his**: signing in, codes, payments, identity papers, secrets,
accepting terms, legal statements, and the yes to send and to publish.

### 9a. Only Premanshu

| # | Step | Waits for |
|---|---|---|
| 1 | **Make two upload keys** and put four secrets in each app's GitHub (9b) | Nothing. Today CI says "No upload key", so no signed bundle can be built |
| 2 | **Get a spare SIM number**, never used on Clozest. Choose a 6-digit code. Paste both in Railway (`PLAY_REVIEW_PHONE`, `PLAY_REVIEW_CODE`) and deploy | Nothing |
| 3 | **Choose a company email with a name in it**, on clozest.in. Google says the contact and developer email should not be generic or personal ([page](https://support.google.com/googleplay/android-developer/answer/13628312)), so not clozestnetwork@gmail.com or support@ | Farhan (infrastructure) then sets it up |
| 4 | **Sign in to Search Console** with the account that will own Play Console | Nothing. Farhan adds the DNS record |
| 5 | **Say yes to the policy words**, if Pooja proposes any (4c) | Pooja's text |
| 6 | **Open the Play Console organisation account**: accept terms, pay US$25 once (no prepaid card, [page](https://support.google.com/googleplay/android-developer/answer/6112435)), email and phone codes | **D-U-N-S number** and step 3. Requested 25 Dec, not confirmed. Don't request it again |
| 7 | **Upload his ID and the Certificate of Incorporation.** Name and address must match the D-U-N-S record exactly ([page](https://support.google.com/googleplay/android-developer/answer/10841920)) | Step 6 |
| 8 | **Accept the terms for creating the two apps** | Google has verified the account |
| 9 | **Confirm the legal answers** in sections 3, 4 and 5, and type the review number and code into App access | Step 8; the team has filled in the forms |
| 10 | **Payments profile, and add the bank account** | Step 6; **the company bank account, which isn't open yet** |
| 11 | **Choice screen for India:** accept the terms and the PCI DSS statement | Steps 8 and 10 |
| 12 | **Paste one Google key file into Railway** (`GOOGLE_PLAY_SERVICE_ACCOUNT`), delete the file, deploy | Step 8; the team has made the Cloud project |
| 13 | **Test payments on his phone** with the team | Steps 10 to 12 |
| 14 | **Say yes: send both apps for review** | Everything above, and section 10 |
| 15 | **Say yes: publish** | Google's approval; Vikram says the server is healthy |
| 16 | **One real ₹499 payment**, refunded with "revoke" | Step 15 |
| 17 | **Take the two review settings off** in Railway and deploy | Both apps approved. Put them back for later reviews if Google asks |

Steps 1 to 4 can be done now, in about 45 minutes. Whether a payments profile can be made without a bank account:
Google's page lists the bank account as a separate step, but doesn't say it outright. Ask Google's screen on the day.

### 9b. The upload keys (step 1, Windows cmd)

`keytool -genkeypair -v -keystore clozest-partner-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000`

The same again with `clozest-customer-upload.jks`. Keep both files and passwords in the password manager, and a second
copy offline. Then turn each file into text:

`certutil -encodehex -f clozest-partner-upload.jks upload.b64 0x40000001`

In each app's GitHub: Settings › Secrets and variables › Actions. Add `ANDROID_KEYSTORE_BASE64` (the text in
`upload.b64`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`upload`) and `ANDROID_KEY_PASSWORD`. Delete
`upload.b64`. Nobody else sees any of it.

### 9c. The team

| Who | What | When |
|---|---|---|
| Vikram (release engineer) | Signed bundles from the agreed commit: partner level 6, customer level 7, or 8 with #87. Checks `.so` files, code size, permissions | after step 1 |
| Farhan (infrastructure) | Company email, DNS record, Cloud project, Pub/Sub | after steps 3 and 4 |
| Pooja (legal and compliance) | Confirms sections 3 to 5 and the mismatches in 4c | now |
| Aman, Lakshmi (language), Riya (design) | Final texts and pictures; take out the "Licensed" line | now |
| Support or a super admin | Approves the review salon; saved address, long hours | after step 2 |
| Karthik | Fills in Play Console in Premanshu's Chrome: apps, forms, listing, products, testers | after step 7 |

**Payment messages from Google (team, no secret needed):** in Cloud project `clozest-play`, topic `play-notifications`.
Give `google-play-developer-notifications@system.gserviceaccount.com` the role Pub/Sub Publisher
([Getting ready](https://developer.android.com/google/play/billing/getting-ready)). Make a **push** subscription to
`https://api.clozest.in/api/v1/payments/google-play/notifications` **with authentication on**, and set
`GOOGLE_PLAY_PUSH_AUDIENCE` and `GOOGLE_PLAY_PUSH_SERVICE_ACCOUNT` in Railway (not secrets). Then switch on the
notifications in Play Console and send its test message.

**Other settings (team, not secret):** `GOOGLE_PLAY_PRODUCT_ID_START`, `_GROW`, `_PRO`. For the test only,
`GOOGLE_PLAY_ALLOW_TEST_PURCHASES=true`; take it off before going public.

**The payment test:** testers are added under licence testing, so they aren't charged. The app is installed from the
internal test (up to 100 people, no full review,
[page](https://support.google.com/googleplay/android-developer/answer/9845334)). Try: Google Play; Razorpay; Start to
Grow; a move down.

### 9d. Launch day, in order

1. Managed publishing is on, so nothing goes public by itself
   ([page](https://support.google.com/googleplay/android-developer/answer/9859751)). Google may take up to 7 days or
   longer to review.
2. Backend live and healthy (Vikram).
3. Copy the SHA-256 fingerprints from Play app signing, **all it lists**: Google may give up to three
   ([page](https://support.google.com/googleplay/android-developer/answer/9842756)). They are public. Meera (web
   designer) adds them to both `assetlinks.json` files, which have only the test key today. Without this, links and
   "manage subscription" open the browser instead of the app.
4. **Publish** (step 15).
5. Admin website › App releases: set `storeVersionCode` for both apps. Until then Play apps get no screen updates.
6. **Turn on `CUSTOMER_APP_ON_PLAY`** once the customer app can really be found and installed. It is `false` in
   P `src/lib/business.ts:55`; the test at `src/features/share/share.test.tsx:492` changes with it. Until then the
   partner app's share message and poster say "look", not "book". Team work; Vikram decides how it ships. If it goes as a
   screen update, step 5 comes first, or phones won't get it.
7. Meera checks the Play buttons on clozest.in and the salon pages.
8. The real payment and refund (step 16).
9. SMS codes without a tap need a new SMS template and a backend change that isn't built. One tap works until then.

---

## 10. Before anything is sent for review

| # | What | State |
|---|---|---|
| 1 | Upload keys in GitHub | **Open** (step 1) |
| 2 | Review number and code live, tried in both apps | **Open** (step 2); code is ready |
| 3 | Review salon approved, address saved, hours long | **Open** |
| 4 | `delete-account` pages | **Done**, live on both sites (seen 26 Dec) |
| 5 | `/subscription` page | **Done**, live (seen 26 Dec) |
| 6 | Support deletes an account on request | Built |
| 7 | Policy says we note days of use | **Open** (4c) |
| 8 | Maps: shared, or moved to a provider | **Open**; the form says shared until then |
| 9 | "Report" on a salon's page | **Open**, not built |
| 10 | "Licensed" line out of the store text | **Open** |
| 11 | Featured nearby: stays or goes | **Open** (Premanshu). Decide before the first upload, so the forms are filled in once |
| 12 | 16 KB and code size checked on the bundle | **Open** (Vikram) |
| 13 | The 25 December privacy text is live on both sites | **Open**, look once |

## 11. Time

| When | What |
|---|---|
| Now | Steps 1 to 4 |
| By about 24 Jan 2027 | D-U-N-S number: Google says up to 30 days ([page](https://support.google.com/googleplay/android-developer/answer/13628312)) |
| After that | Google checks our identity: no time given. Payment method: up to 5 days |
| Then | Forms and tests with the team, one day |
| Then | Google's review: up to 7 days, sometimes longer |

The bank account can hold up payments (steps 10 to 13) but not the first internal test. If the first upload is after
1 or 15 February 2027, the 16 KB, memory and code rules in section 6 already apply.
