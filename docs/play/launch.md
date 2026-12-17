# Play Store launch day: the ready-to-run plan (partner app first, customer app with it)

Karthik (Android and Play Store engineer), 17 Dec 2026. This is the script for the day Clozest goes on Google Play.
Every Google step links to Google's own help page and says what that page says (lesson 7). Where Google gives no
time, this plan says so instead of guessing.

**Read on these commits** (each checked with `git ls-remote` on 17 Dec 2026):

| Repo | Branch | Commit |
|---|---|---|
| partner | `main` | `2ca86ba` |
| partner | `feat/plan-screens` | `928d242` |
| partner | `feat/grow-pro-app` | `2f111b2` |
| partner | `design/policy-plans` (policy drafts) | `0f2283c` |
| customer | `main` | `8b18d9f` |
| backend | `feat/grow-pro` (README "Google Play") | `7a3cd1c` |
| clozest-websites | `main` | `33c377d` |

**The facts this plan is built on (from the founder):**
- Clozest has no Google Play developer account yet. Setup waits for the company bank account.
- All account setup happens after development, in as few sittings as possible, before the release goes live.
- The release (the three plans and the Grow/Pro features) goes live together with the partner app's public Play
  launch, because salons can pay only in the Play Store app (backend README: "the partner website no longer takes
  payments ... the app is the only place to pay").
- An organisation account has no "12 testers for 14 days" rule. Google's page says the closed test is for
  "developers with personal accounts created after November 13, 2023"
  ([answer/14151465](https://support.google.com/googleplay/android-developer/answer/14151465)). It doesn't mention
  organisation accounts at all, so they aren't covered by it.

**One fact that affects the plan.** Google says a D-U-N-S number "can take up to 30 days", and it is free
([answer/13628312](https://support.google.com/googleplay/android-developer/answer/13628312)). It needs no bank
account. Requesting it now, before development ends, takes nothing away and removes the longest wait. It's his call
(section 3 counts the days either way).

---

## 1. What is built (from the code)

### 1.1 The apps
| | Partner | Customer |
|---|---|---|
| App id | `com.clozest.partner` (`capacitor.config.ts`, `android/app/build.gradle`) | `com.clozest.customer` |
| Name on the phone | Clozest Partner | Clozest |
| Made with | Capacitor: the web build runs inside an Android web view from the app's own files, under `https://partner-app.clozest.in` (never loaded from the internet) | the same, under `https://app.clozest.in` |
| `minSdk` / `compileSdk` / `targetSdk` | 24 / 36 / 36 (`android/variables.gradle`) | 24 / 36 / 36 |
| Native level (`android/native-level`) | `main`: 4. `feat/plan-screens` and `feat/grow-pro-app`: **5** | 4 |
| Version shown | `package.json` (`0.29.0` on all three branches) | `0.27.0` |
| `versionCode` | CI's run number (`ANDROID_VERSION_CODE: ${{ github.run_number }}`, `ci.yml:122`); a laptop build gets 1 | the same |
| Native plugins | `PlayBillingPlugin`, `SmsCodePlugin` (+`SmsCodeText`), `UpiIntentsPlugin`, `AppSettingsPlugin` | `SmsCodePlugin`, `AppSettingsPlugin` |
| Permissions (manifest) | INTERNET, coarse and fine location, CAMERA, POST_NOTIFICATIONS (BILLING comes from Google's billing library) | INTERNET, coarse and fine location, POST_NOTIFICATIONS |
| SMS permission | none. CI fails if the merged manifest ever asks for READ_SMS, RECEIVE_SMS, SEND_SMS, RECEIVE_MMS or RECEIVE_WAP_PUSH (partner README "Filling the SMS code") | the same |

**Target SDK rule now.** Google: from 31 August 2026, new apps and app updates must target Android 16 (API level 36)
or higher ([answer/11926878](https://support.google.com/googleplay/android-developer/answer/11926878)). Both apps
target 36, so both pass.

**Billing library rule.** Version 8's "new app and update deadline" is 31 August 2027
([Billing deprecation FAQ](https://developer.android.com/google/play/billing/deprecation-faq)). The partner app
uses `com.android.billingclient:billing:8.0.0` (`android/variables.gradle`), so it is allowed at launch. It must move
to 9 before 31 August 2027.

### 1.2 Paying in the app (partner, `PlayBillingPlugin.java` on `feat/grow-pro-app` 2f111b2)
- `subscribe`: Google's **user choice billing** screen (`enableUserChoiceBilling`). The owner picks Razorpay (the
  plugin returns Google's `externalTransactionToken`, and the app opens Razorpay's checkout) or Google Play (Google
  charges the base plan and the backend checks and acknowledges the purchase).
- `changePlan`: changes a Google Play subscription to another plan's product on Google's own sheet. An upgrade uses
  `CHARGE_PRORATED_PRICE` and starts at once; a downgrade uses `DEFERRED` and starts from the renewal.
- `changeExternal`: a plan change for a salon that pays with Razorpay in the app. It uses
  `setOriginalExternalTransactionId`, so Google doesn't show its choice screen again, and returns a new external
  transaction token.
- `purchases`: finds purchases on the phone that the backend never confirmed.
- `changePlan` and `changeExternal` are **native level 5**: older apps reject them (UNIMPLEMENTED), and
  `src/lib/playBilling.ts` says so. **The Play Store build must be made from `main` after the plans release has
  merged** (level 5). Never upload a level-4 build.
- The plugin picks the base plan with no offer id, never an offer with a free phase. Google Play has no free trial,
  because a trial at Google would repeat the salon's own trial.
- Stale text found: the comment on `basePlan()` still says "₹500 a month" (also in the policy drafts' list, drafts.md
  line 73). It's a comment only, and the developer of that branch fixes it before the release.

### 1.3 The SMS code fills itself (both apps)
- **SMS User Consent** works today with the approved template `clozest_signin_code`: Google shows its prompt, and
  one tap fills the code.
- **SMS Retriever** (no prompt) needs three things: the app's 11-character hash in the SMS, a DLT template with the
  hash (waiting for Jio), and a backend change that is **not built yet**. The partner README lists that change: a new
  MSG91 template, `SMS_APP_HASH_CUSTOMER` and `SMS_APP_HASH_PARTNER`, and the app picked by `X-Clozest-Client`.
  backend `main` 1ae0b1b has no `SMS_APP_HASH`.
- The hash depends on the key that signs the installed app. Play Store installs are signed by Google's **app signing
  key**, so the hash comes from that key's certificate (step 14). Test APKs have their own, which CI prints.

### 1.4 Release build and signing
- CI's `android` job builds `app-debug.apk` on every run. It builds the signed **`app-release.aab`** only when the
  upload key secrets are set (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD`). The bundle is under the run's Artifacts. CI deletes the key files after the build
  (`ci.yml:254`).
- **Play App Signing.** For new apps, "your app is automatically enrolled ... with Google-generated keys". We keep
  only the **upload key**, and "if compromised or lost, Google can reset it for you"
  ([answer/9842756](https://support.google.com/googleplay/android-developer/answer/9842756)).
- **Who handles the key.** Only Premanshu. He makes one upload key per app (step 0b) and pastes the four secrets into
  GitHub himself. No teammate ever sees the `.jks` file or its passwords. I couldn't check whether the secrets
  already exist (this session can't read GitHub Actions settings). He looks at the secret **names** only, under
  Settings › Secrets and variables › Actions.
- Partner CI's latest `main` run is #377 (commit 2ca86ba, green). The first Play upload's versionCode is the run
  number of the `main` build after the plans release merges.

---

## 2. The steps, in order

Who does what:
- **P** means Premanshu clicks (his sign-ins, OTPs, money, documents, secrets).
- **T** means a teammate does it (non-secret settings, pages, PRs, checks).

Durations are Google's own stated limits where Google gives one. Otherwise they say "Google gives no time".

### Sitting 1: Day 0 (about 45 minutes)

**0a. D-U-N-S number (P, 15 min).** Use the D-U-N-S lookup or request link on Google's page
([answer/13628312](https://support.google.com/googleplay/android-developer/answer/13628312)). Give the company's
exact legal name and registered office, as on the Certificate of Incorporation:
- "Clozest Network Private Limited"
- 10-3-1 3 13, Flat No 303, Nirmal Towers, East Maredpally, Nehrunagar, Secunderabad, Hyderabad 500026, Telangana
  (partner `src/lib/business.ts`)

Google says applying "is a completely free process" and warns about third parties that charge
([answer/10841920](https://support.google.com/googleplay/android-developer/answer/10841920)). **Wait: up to 30
days.**

**0b. Upload keys, one per app (P, 15 min, Windows cmd; Android Studio's JDK has `keytool`).** Run:

`keytool -genkeypair -v -keystore clozest-partner-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000`

Run the same with `clozest-customer-upload.jks`. Keep both `.jks` files and their passwords in his password manager,
with a second copy offline. Then add the four secrets in each app repo: GitHub › Settings › Secrets and variables ›
Actions. `ANDROID_KEYSTORE_BASE64` is the file as base64:

`certutil -encodehex -f clozest-partner-upload.jks upload.b64 0x40000001`

then paste `upload.b64`'s text. Nobody else sees any of this.

**0c. Website ownership in Search Console (P 5 min, T 5 min).** Google may require organisation accounts to verify
their website. The site must be registered in Search Console first, and the request is "automatically approved" when
the same Google account owns both
([answer/13205715](https://support.google.com/googleplay/android-developer/answer/13205715)).
- P adds `partner.clozest.in` (and `clozest.in`) as Search Console properties, signed in as
  **clozestnetwork@gmail.com**, the company's account, never his personal Gmail.
- T (Farhan, infrastructure) adds the DNS TXT record that Search Console shows. It isn't a secret.

### Sitting 2: the day the D-U-N-S number arrives (about 60 minutes)

**1. Organisation developer account (P).** Sign up at [Play Console](https://play.google.com/console) as an
**organisation**, signed in as clozestnetwork@gmail.com. Google's list of required information
([answer/13628312](https://support.google.com/googleplay/android-developer/answer/13628312)):
- developer name: recommend **Clozest Network Private Limited**, the name Razorpay already checks
- a payments profile with the D-U-N-S number, the organisation's name and its address
- the organisation's phone number and website (`https://partner.clozest.in`)
- a contact name, email and phone
- a developer email and phone, both shown on Google Play: `support@clozest.in` and `+91 63016 47629`
  (`business.ts`)
- a payment method for "the one-time registration fee". Google's page doesn't state the amount; Play Console shows it
  at sign-up.

**2. Verification (P).**
- Each email and phone is verified with a one-time code.
- The documents: "Official government identity document" (his own) and "Official organization document" (the
  Certificate of Incorporation). "All submitted documents must exactly match the information in your payment
  profile" ([answer/10841920](https://support.google.com/googleplay/android-developer/answer/10841920)).
- Then send the website verification request from Account details (step 0c).

**Wait.** For payment method verification, "Verification can take up to five days"
([answer/13628312](https://support.google.com/googleplay/android-developer/answer/13628312)). Google gives no time
for identity verification. "You must verify your developer account before you can submit apps"
([answer/10841920](https://support.google.com/googleplay/android-developer/answer/10841920)).

### Sitting 3: the day the account is verified (the big one, about 3 hours, in this order)

**3. Merchant payments profile and bank account (P, 20 min).**
- Go to Settings › Payments profile › **Create payments profile**. Enter the legal name and a physical address ("We
  don't allow you to use a PO box address"). Add the website, product category, support email, and the name on
  customers' statements (recommend "CLOZEST")
  ([answer/7161426](https://support.google.com/googleplay/android-developer/answer/7161426)).
- The bank account "registered in the same country": the **company's** current account.
- A test deposit "may take up to 3 business days". India is on the list of wire-transfer countries, where "a test
  deposit will not be sent" ([Payments Center answer/7161378](https://support.google.com/paymentscenter/answer/7161378)),
  so ask the bank which it is.
- This doesn't block the next steps.

**4. Create the two apps (P, 10 min).** Click **Create app** and fill in
([answer/9859152](https://support.google.com/googleplay/android-developer/answer/9859152)):
- name: "Clozest Partner" (and "Clozest" for the customer app)
- default language: English (India)
- App
- **Free**: both apps are free to download. The partner subscription is sold inside the app.
- accept the two declarations

**5. First upload, to internal testing (T builds, P uploads, 15 min).** Google requires "a version of your app that
includes the Google Play Billing Library" on any track, internal included, before it lets you set up products
([Getting ready](https://developer.android.com/google/play/billing/getting-ready)).
- Take `app-release.aab` from CI's `main` run after the plans release merges (native level 5; Vikram, release
  engineer, names the run).
- Testing › Internal testing › **Create new release** › upload › release notes › Save › Next › **Start rollout**
  ([answer/9859348](https://support.google.com/googleplay/android-developer/answer/9859348)). Internal testing allows
  up to 100 testers, and a bundle "becomes available to testers within minutes"
  ([answer/9845334](https://support.google.com/googleplay/android-developer/answer/9845334)).
- Do the same with the customer app's bundle.
- Testers list: clozestnetwork@gmail.com, his own Google account, and the phone he tests on.

**6. App content (P clicks, answers below, 40 min for both apps).** Path: Monitor and improve › Policy and programs ›
App content ([answer/9859455](https://support.google.com/googleplay/android-developer/answer/9859455)).

| Item | Partner | Customer |
|---|---|---|
| Privacy policy | `https://partner.clozest.in/privacy` (live, `partner/privacy.html`; Google: "publicly accessible", "not a PDF", covers what the app collects and who gets it). **The policy drafts' plan changes (design/policy-plans 0f2283c, once he approves them) must be live first** | `https://clozest.in/privacy` |
| Ads | No ads (no ad SDK in either app) | No ads |
| Sign-in details (app access) | see 6a: **gap, needs a fix first** | see 6a |
| Content rating | IARC questionnaire with clozestnetwork@gmail.com ([answer/9859655](https://support.google.com/googleplay/android-developer/answer/9859655)); category "Utility, productivity, communication or other". Answer honestly that the salon's photos and video are shown to customers after the field team's check | the same category; customers see salons' photos |
| Target audience | **18 and over only**: "select 18 and over as your app's only target age group" ([answer/9867159](https://support.google.com/googleplay/android-developer/answer/9867159)). The partner privacy policy says the app "is only for people aged 18 or over". Leave Restrict Minor Access off: Google requires it only for "certain apps" (its Age-Restricted Content policy), and ours is not one. Google may take "up to 7 days" to review the audience | 18 and over (the customer policy also has "If you think a child has an account, tell us"); Pooja (legal and compliance) confirms |
| Data safety | section 6b | section 6b |
| Account deletion | in the app: You › Delete my account (`profile.deleteMyAccount`); web link: **gap, see 6c** | Profile › Delete account; web link: gap, see 6c |
| Category (store settings) | Business | Beauty (recommended; or Lifestyle) |
| Contact details | support@clozest.in · +91 63016 47629 · https://partner.clozest.in | support@clozest.in · +91 63016 47629 · https://clozest.in |

Play Console lists every other App content item it needs for these apps. If one isn't covered here, stop and ask me
(Karthik) instead of guessing.

**6a. Reviewer access: a gap that must be fixed before Sitting 3.** Google: when the app is behind a sign-in, "you
must provide all required details to enable access to your app". Explain one-time codes in "Any other instructions"
([answer/9859455](https://support.google.com/googleplay/android-developer/answer/9859455)).
- Our sign-in is an SMS code. The only way in without the SMS is **OTP test mode** (backend README): a test number
  "sign[s] in ... with any 6-digit code". But test mode is "on for 1–8 hours (it switches itself off)", while Google
  says a first review may take "up to seven days or longer"
  ([answer/9859751](https://support.google.com/googleplay/android-developer/answer/9859751)). A reviewer arriving
  outside the window gets nothing, and the app is rejected.
- **Fix needed (backend, for Arjun, senior backend engineer, with Nikhil's security review):** one **Play review
  number** that takes a fixed code while the super admin keeps it on, without the 8-hour limit. It is limited to that
  one number, and its account is a test account with an approved test salon. It is logged in `admin_events` and
  switched off after approval. Nothing else changes.
- Until it ships, step 13 can't be sent for review.
- The reviewer's salon:
  - a test salon the field team has approved, so Today, Bookings and Salon have something to show
  - `end-trial` (backend: only for a salon "whose owner is an OTP test number") so the reviewer reaches Subscription
    and Google's choice screen
- The instructions text for the field: "Sign in with phone +91 XXXXXXXXXX and code NNNNNN (a review account; no SMS
  is sent). The salon 'Clozest Review Salon' is approved. Subscription: You › Subscription › Pay opens Google's
  choice screen." The customer app gets a review number of its own.

**6b. Data safety: draft answers (from the code and the live policy; Pooja confirms before he submits).** Google:
"collect" means "transmitting data from your app off a user's device", including by SDKs. Service providers that
process data on our behalf, user-initiated transfers and transfers required by law aren't "sharing"
([answer/10787469](https://support.google.com/googleplay/android-developer/answer/10787469)).

*Partner app.* Collected: yes. Shared: **none** (every company in the policy's "Who we share it with" list is a
service provider for us; WhatsApp is user-initiated; authorities only by law). Encrypted in transit: yes (HTTPS only;
`androidScheme: 'https'`). Users can ask for deletion: **yes, once M13 is live** (support's delete on a verified
request, backend `SupportAccountDeletion`) and the `delete-account` pages (6c) are up.

| Google's data type | What it is in the app (source) | Required? | Purposes |
|---|---|---|---|
| Personal info › Name | account name, staff names (privacy "Account", "Your salon"); walk-ins' names typed by the salon (optional) | required | App functionality, Account management |
| Personal info › Email address | account email | required (T confirms in the sign-up flow) | App functionality, Account management, Developer communications |
| Personal info › Phone number | the sign-in mobile number; walk-ins' numbers typed by the salon (optional) | required | App functionality, Account management, Fraud prevention |
| Personal info › Address | the salon's address | required (owner) | App functionality |
| Personal info › Other info | GSTIN or Udyam number "if given"; walk-ins' birthdays, day and month (only after the WhatsApp tick) | optional | App functionality |
| Location › Precise and Approximate | the salon's map pin (location permission "the salon's pin") | optional (the pin can be placed by hand; T confirms in `register`) | App functionality |
| Photos and videos › Photos, Videos | owner, salon and staff photos; the salon video (15–45 s) | optional | App functionality |
| Files and docs | registration document or trade licence; support attachments | required for approval | App functionality, Fraud prevention |
| Messages › Other in-app messages | support messages in the app | optional | App functionality |
| App activity › Other user-generated content | bookings, walk-ins, services, prices, offers, hours, shifts and leave | required | App functionality |
| Financial info › Purchase history | the subscription's payments and status, from Razorpay or Google Play (never card numbers or UPI PINs: privacy "We never collect ...") | required (owner) | App functionality, Account management |
| Device or other IDs | the Firebase notification token (`POST /me/push-devices`); the security log's network address and app | required | App functionality, Fraud prevention, security and compliance |
| App info and performance | none: no crash or analytics SDK in `package.json` or `android/` on these commits | — | — |

Pooja's answers (legal and compliance, 17 Dec; policy drafts design/policy-plans `d99be07` §7):
1. **Yes, declared** (in the rows above): walk-ins' names, numbers and birthdays typed in by salons leave the device
   through our app, so they are collected. Optional; App functionality only. The WhatsApp reminders and birthday
   wishes are part of that functionality, not "Advertising or marketing": they carry no offers at launch.
2. Agreed: the salon's public details shown to customers are published by the owner's own action, not sharing.
3. **Shared: none** stays: Meta and 360dialog (WhatsApp to walk-ins), Razorpay, Google, Firebase, MSG91 and our
   hosting act for us; customers' names and numbers seen by the salon they book are a transfer the customer starts
   (the booking screen says "The salon sees your name and number.").
4. The security log keeps the network address: kept under Device or other IDs (security only). If the form treats an
   IP address as approximate location in our use, declare it there instead.

*Customer app.* Name, email, phone number (sign-in; a verified email is needed to book), approximate and precise
location (salons near you, saved addresses), Personal info › Other info: birthday, day and month (optional, App
functionality; the profile's birthday field), App activity (bookings), Messages (support), Device or other IDs
(Firebase token, security log). Shared: none. Deletion: **yes, once M13 is live** and `clozest.in/delete-account` is up.
- **Install referrer** (Google Play's Install Referrer library, `InstallReferrerPlugin.java`, `src/lib/fromSalon.ts`):
  **no new data type.** Only the salon's public code from the link (`?from=`) is read, kept on the phone, and used to
  open that salon's public page (`GET /salons/by-code/{code}`); nothing about the person is sent or stored with it.

**6c. Account deletion web link: a gap (websites, before Sitting 3).** Google's rules for the web link
([answer/13327111](https://support.google.com/googleplay/android-developer/answer/13327111)):
- it must "reference the app or developer name" and let users actually submit a request "through a link, a customer
  service email, or a form", "without sending the user back to the app"
- "if users must take extra steps first, such as canceling a subscription, those steps must be clearly outlined"

Today `partner/privacy.html` and `customer/privacy.html` only say "delete your account" in the app. No page gives a
way to ask without the app.
- **Needed:** `partner.clozest.in/delete-account` and `clozest.in/delete-account`, built by Meera (web designer).
- They reuse the policy's own words, plus the route: write to support@clozest.in or call +91 63016 47629 from the
  account's number, and we delete it.
- For an owner: close or hand over the salon first. Closing drops its Google Play subscription, per the backend
  README: it "stops renewing".
- Pooja drafts the new lines, and **he approves the wording once**, with the policy drafts.
- Then enter the URL in Data safety › Data deletion.

**7. Store listing (P pastes the texts in section 2a, T makes the pictures, 20 min).** Limits: name 30, short
description 80, full description 4,000 characters
([answer/9859152](https://support.google.com/googleplay/android-developer/answer/9859152)). Then add Hindi and Telugu
as translations ("listings show in the user's language if it matches one you added"). Pictures
([answer/9866151](https://support.google.com/googleplay/android-developer/answer/9866151)):
- icon: 512 × 512 PNG, up to 1024 KB (from `public/icon.svg`, `npm run android-icons`)
- feature graphic: 1024 × 500, JPEG or PNG without alpha (Rohan, brand designer)
- phone screenshots: 2 to 8; for promotion, "at least four screenshots with minimum 1080px resolution", portrait 9:16
  at 1080 × 1920 at least

**Screenshots plan (T: Kavya, full-stack developer, with Playwright; Zoya, brand reviewer).**
- Real app screens from the plans-release build against `e2e/mockApi.ts`, with believable Hyderabad sample data
  (never a real person's), at 360 × 640 CSS px × 3 = 1080 × 1920.
- Partner screens, 6 in en, the same 6 in hi and te:
  1. Today
  2. Bookings
  3. a walk-in
  4. barbers' shifts and leave
  5. Salon (services, prices, offers)
  6. Choose your plan (`plans.choose`)
- Customer screens, 5:
  1. salons near you with busy/free and next free time
  2. a salon's page
  3. picking a time
  4. the booking with its start code
  5. My bookings
- No captions on the pictures beyond the app's own words.

**8. The three subscription products (P, 20 min).** Go to Monetize with Play › Products › Subscriptions › **Create
subscription** ([answer/140504](https://support.google.com/googleplay/android-developer/answer/140504)).
- Product IDs "can't be changed or reused after they've been created", so type them exactly:

  | Product ID | Name (≤55) | Base plan ID | Type and period | Price (India) |
  |---|---|---|---|---|
  | `clozest_start` | Clozest Start | `monthly` | Auto-renewing, monthly | ₹499 |
  | `clozest_grow` | Clozest Grow | `monthly` | Auto-renewing, monthly | ₹999 |
  | `clozest_pro` | Clozest Pro | `monthly` | Auto-renewing, monthly | ₹1,999 |

- The IDs follow the app's tests (`Plans.test.tsx`: `clozest_start`, `clozest_grow`, `clozest_pro`). The backend
  reads them from `GOOGLE_PLAY_PRODUCT_ID_START`, `_GROW` and `_PRO`, so any ID works if it's set there. These are
  settled unless he wants others.
- Availability: India only (the backend prices in rupees and reports Indian tax addresses).
- Google enters prices tax-exclusive and "taxes are applied automatically". Our policy says "no GST is added", so set
  the India price such that the buyer pays exactly ₹499, ₹999 and ₹1,999. Check that on the price page before saving.
  **This is a check for Pooja, and a CA if needed** (Google's tax on in-app sales).
- **No free-trial offer and no other offers** (backend README: "**no** free-trial offer"; the plugin takes only the
  base plan).
- Grace period and account hold: leave Google's defaults. The backend counts only "time Google has the money for:
  not a free trial, not Google's grace period".
- **Save › Activate** each base plan: "you need to create and activate at least one base plan".

**9. User choice billing enrolment (P, 15 min).** Go to Manage account › Play apps settings › Monetization settings ›
**Alternative billing** ([answer/13306652](https://support.google.com/googleplay/android-developer/answer/13306652)).
- Complete the onboarding: accept the terms, certify PCI DSS compliance (Razorpay handles card data; we never see a
  card), and give "a way to report fraudulent transactions" (support@clozest.in).
- Opt in **Clozest Partner** only. Upload the Razorpay and UPI logos (optional). Add the **subscription management
  URL**: `https://partner.clozest.in/subscription`. Android opens it in the app at You › Subscription (the manifest
  claims partner.clozest.in; route `/subscription`) once `assetlinks.json` has the Play signing fingerprint (step
  14). Meera adds a small static page at that address for phones without the app: "Open the Clozest Partner app ›
  You › Subscription", using the app's own words.
- Google: "changes take effect immediately". Fee: "the Google Play service fee will be reduced by 4%" on
  Razorpay-paid transactions, and each one "must be reported within 24 hours of the payment being authorized". The
  backend reports every minute and logs an ERROR at 20 hours.

**10. Real-time developer notifications: Pub/Sub → `GOOGLE_PLAY_NOTIFICATION_SECRET` (P 20 min, T 5 min).** Steps
from [Getting ready](https://developer.android.com/google/play/billing/getting-ready):
1. In the [Google Cloud console](https://console.cloud.google.com), signed in as clozestnetwork@gmail.com, create
   project `clozest-play` and enable the Pub/Sub API.
   - If Cloud asks for a billing account, that's his money decision. Pub/Sub's first 10 GiB a month per billing
     account is free ([Pub/Sub pricing](https://cloud.google.com/pubsub/pricing)), and Play's notifications are a few
     KB each.
2. Create topic `play-notifications`. Grant `google-play-developer-notifications@system.gserviceaccount.com` the
   role **Pub/Sub Publisher** on it.
3. Make the secret: on Railway, the backend service › Variables › `GOOGLE_PLAY_NOTIFICATION_SECRET`. He makes a long
   random value with the README's Windows cmd command, `powershell -NoProfile -Command
   "$b=New-Object byte[] 32;[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b);-join($b|ForEach-Object{$_.ToString('x2')})"`,
   and pastes it there.
4. Create a **push** subscription on the topic. Its endpoint is
   `https://api.clozest.in/api/v1/payments/google-play/notifications?secret=<the same value>`: through Cloudflare,
   never the `…up.railway.app` address (backend README).
   - The secret sits in that URL. **After pasting, no teammate opens the subscription's details page** (lesson 8b).
5. Play Console: Monetize › Monetization setup › **Enable real-time notifications**. Enter the topic as
   `projects/clozest-play/topics/play-notifications`, choose subscriptions and voided purchases, then **Send Test
   Message** and **Save changes**.
6. T checks without opening any secret: the Pub/Sub subscription's chart shows the push acknowledged, and Railway's
   logs show no `BAD_SECRET`.

**11. Service account → `GOOGLE_PLAY_SERVICE_ACCOUNT` (P, 15 min).**
1. In the same Cloud project, enable **Google Play Developer API** and create service account `play-backend`
   ([Getting started](https://developers.google.com/android-publisher/getting_started)).
2. Keys › Add key › Create new key › JSON. The file downloads once and "can't be downloaded again"
   ([IAM keys](https://docs.cloud.google.com/iam/docs/keys-create-delete)).
   - If key creation is refused, the project sits in a Cloud organisation created on or after 3 May 2024, where
     `iam.disableServiceAccountKeyCreation` is "enforced by default". A project under a plain Gmail account has no
     organisation.
3. Play Console › Users and permissions › **Invite new users** with the service account's email. Grant "View
   financial data, orders, and cancellation survey responses" and "Manage orders and subscriptions" (the backend
   README asks for the same two).
4. Railway: he pastes the whole JSON (or its base64) into `GOOGLE_PLAY_SERVICE_ACCOUNT`, then deletes the
   downloaded file.
5. T sets the non-secret variables, staged and not deployed: `GOOGLE_PLAY_PRODUCT_ID_START=clozest_start`,
   `_GROW=clozest_grow`, `_PRO=clozest_pro`, `GOOGLE_PLAY_ALLOW_TEST_PURCHASES=true` (testing only, step 12), and
   `GOOGLE_PLAY_PACKAGE_NAME` is left unset (it defaults to `com.clozest.partner`).
6. Deploy when he says so, after the release engineer's checks (lesson 8).

**12. Licence testers and the payment test (P adds the testers; P and T test on his phone, 30 min).**
- Testers go in Manage account › Play apps settings › Monetization settings › **License testing**. Licence testers
  buy "without charging their accounts", and products "must be published before they can be tested"
  ([answer/6062777](https://support.google.com/googleplay/android-developer/answer/6062777)).
- Add clozestnetwork@gmail.com and the Google account on his test phone.
- "Users incur actual charges for test track purchases unless the user is a license tester"
  ([Test setup](https://developer.android.com/google/play/billing/test/setup)). So only licence testers buy, and the
  choice screen appears only in a build installed from Play (partner README).
- On a test salon near its trial's end (`end-trial`):
  - Google Play pick → paid, acknowledged
  - Razorpay pick → AutoPay set up, then refunded and cancelled (backend README "Paying in the app, the live test")
  - upgrade Start → Grow on Google Play
  - downgrade
- Then `GOOGLE_PLAY_ALLOW_TEST_PURCHASES` goes back to unset (T, before production).

**13. Production: send for review (P, 10 min).**
- Turn on **managed publishing** first. Google: "After it's approved, you control exactly when the changes are
  published" ([answer/9859751](https://support.google.com/googleplay/android-developer/answer/9859751)). This lets
  the app go live in the same hour as the plans release.
- Production › Create new release › add the same bundle from the library › Start rollout › Send for review. No
  percentage rollout: "Rollout percentage options are unavailable for a first release"
  ([answer/9859348](https://support.google.com/googleplay/android-developer/answer/9859348)).
- The same for the customer app.
- **Wait:** "review times of up to seven days or longer in exceptional cases"
  ([answer/9859751](https://support.google.com/googleplay/android-developer/answer/9859751)).

### Sitting 4: go-live day, after Google approves (about 20 minutes)

**14. App signing certificates (P, 5 min).** For each app: Play app signing page › "App signing key" section.
- Download the certificate (`deployment_cert.der`).
- Copy the SHA-256 fingerprints of the **app signing key** and the **upload key**
  ([answer/9842756](https://support.google.com/googleplay/android-developer/answer/9842756)).
- These are public, not secrets: send them to the team.

**15. App Links (T: Meera, PR to clozest-websites).** Add both SHA-256 fingerprints per app to
`partner/.well-known/assetlinks.json` and `customer/.well-known/assetlinks.json`. Each has one fingerprint today.
Without the Play key, links and the subscription management URL open the browser, not the app.

**16. SMS app hashes (T).**
- `node scripts/sms-app-hash.mjs deployment_cert.der` in the partner repo gives `com.clozest.partner: <11 chars>`.
- In the customer repo, the same with the customer app's certificate gives `com.clozest.customer: …`. The script
  exists in both repos.
- They go to the backend change in 1.3 as `SMS_APP_HASH_PARTNER` and `SMS_APP_HASH_CUSTOMER`, once Jio approves the
  hash template. Until then SMS User Consent (one tap) keeps working.

**17. Screen updates (T, admin website › App releases).** Set `storeVersionCode` to the approved versionCode for each
app. Until then, a Play app "newer than `store_version_code` ... gets `bundle: null`" (backend README).

**18. Publish (P, the moment the backend plans release is live and healthy).** Publishing overview › **Publish**, for
both apps.
- The backend goes first (it refuses unknown JSON fields; follow-process §0).
- Then Vikram (release engineer) checks it live: a real ₹499 Start payment through Google Play from his phone,
  refunded in Play Console with **revoke**. The backend README: a refund "without revoking the purchase leaves the
  paid time".

### 2a. Store listing texts

Taken from the apps' i18n files by a script (lesson 2), never retyped:
- partner: `about.json` and `plans.json` on `feat/grow-pro-app` 2f111b2
- the price lines: the policy drafts' approved-pending "after" texts (design/policy-plans 0f2283c,
  `drafts-i18n.md` 2.4), so **they go in only once he approves the drafts**
- customer: `legal.json` on `main` 8b18d9f, radius `SALONS_RADIUS_KM = 2`

The plan-change line (`priceChange`) is left out on purpose: Google Play works out its own amount for upgrades (policy
drafts A11). The last line is `OPERATED_BY` (`business.ts`), in English as the apps show it.

**Partner app (Clozest Partner)**

*English (India)*: name `Clozest Partner` (15/30) · short (47/80): Online bookings from customers near your salon.

Full description (1533/4,000):

```text
Clozest helps local salons take bookings online from customers nearby, and run the day in one app.

What you get
• Online bookings from customers near your salon.
• Walk-ins, barbers' shifts and leave, holidays, services, prices and offers, in one app.
• A visit and check by the Clozest field team before your salon goes live.

Every plan takes online bookings, with your barbers' services, hours and leave. Customers don't see your plan.

• Clozest Start, ₹499 a month — For single-chair and small businesses
  Digital business profile, Customer database, Online appointments, Basic visit history
• Clozest Grow, ₹999 a month — For established salons and parlours
  All of Start, plus: Smart reminders, Staff scheduling, Customer analytics
• Clozest Pro, ₹1,999 a month — For larger and premium businesses
  All of Grow, plus: Advanced insights, Loyalty management, Priority support

Price
• Clozest Start ₹499, Clozest Grow ₹999 or Clozest Pro ₹1,999 a month per salon, after a free trial of 30 days with everything in Grow.
• The trial starts when the field team approves your salon, not when you sign up.
• These are the full prices: no GST is added.
• Paying opens in the app when your trial is ending; we tell you before the first payment.
• Cancel any time: you keep the month already paid, and nothing more is taken.

Helpers and barbers the owner adds pay nothing: just sign in.

Where we work: Hyderabad, Telangana, starting with a few areas and growing from there.

Clozest is operated by Clozest Network Private Limited.
```

*Hindi*: name `Clozest Partner` (15/30) · short (47/80): आपके सैलून के पास के ग्राहकों से ऑनलाइन बुकिंग।

Full description (1656/4,000):

```text
Clozest आसपास के सैलून को पास के ग्राहकों से ऑनलाइन बुकिंग दिलाता है, और पूरे दिन का काम एक ही ऐप में चलाने में मदद करता है।

आपको क्या मिलता है
• आपके सैलून के पास के ग्राहकों से ऑनलाइन बुकिंग।
• वॉक-इन, बार्बरों की शिफ़्ट और छुट्टी, त्योहार की छुट्टियाँ, सर्विस, दाम और ऑफ़र — सब एक ही ऐप में।
• आपका सैलून चालू होने से पहले Clozest की फ़ील्ड टीम आकर देखती और जाँचती है।

हर प्लान में ऑनलाइन बुकिंग होती है, आपके बार्बरों की सर्विस, समय और छुट्टी के साथ। ग्राहकों को आपका प्लान नहीं दिखता।

• Clozest Start, ₹499 महीना — एक कुर्सी वाले और छोटे कारोबार के लिए
  डिजिटल बिज़नेस पेज, ग्राहकों की लिस्ट (डेटाबेस), ऑनलाइन अपॉइंटमेंट, ग्राहकों के आने का बेसिक रिकॉर्ड
• Clozest Grow, ₹999 महीना — जमे हुए सैलून और पार्लर के लिए
  Start का सब कुछ, और साथ में: स्मार्ट रिमाइंडर, स्टाफ़ का शेड्यूल, ग्राहकों का एनालिसिस
• Clozest Pro, ₹1,999 महीना — बड़े और प्रीमियम कारोबार के लिए
  Grow का सब कुछ, और साथ में: एडवांस्ड इनसाइट्स, लॉयल्टी मैनेजमेंट, प्रायोरिटी सपोर्ट

दाम
• हर सैलून के लिए Clozest Start ₹499, Clozest Grow ₹999 या Clozest Pro ₹1,999 महीना, 30 दिन के फ़्री ट्रायल के बाद, जिसमें Grow का सब कुछ मिलता है।
• ट्रायल तब शुरू होता है जब फ़ील्ड टीम आपका सैलून मंज़ूर करती है, नया अकाउंट बनाते समय नहीं।
• यही पूरे दाम हैं: ऊपर से कोई GST नहीं लगता।
• ट्रायल ख़त्म होने के समय ऐप में पेमेंट खुलता है; पहले पेमेंट से पहले हम आपको बता देते हैं।
• कभी भी कैंसल करें: जिस महीने का पेमेंट हो चुका है वह आपका रहेगा, और आगे कुछ नहीं कटेगा।

हेल्पर और बार्बर (जिन्हें मालिक जोड़ते हैं) कुछ नहीं देते: बस साइन इन करें।

हम कहाँ हैं: हैदराबाद, तेलंगाना — कुछ इलाक़ों से शुरुआत, फिर वहाँ से आगे बढ़ रहे हैं।

Clozest is operated by Clozest Network Private Limited.
```

*Telugu*: name `Clozest Partner` (15/30) · short (55/80): మీ సెలూన్ దగ్గరలోని కస్టమర్ల నుండి ఆన్‌లైన్ బుకింగ్‌లు.

Full description (1736/4,000):

```text
దగ్గరలోని కస్టమర్ల నుండి ఆన్‌లైన్ బుకింగ్‌లు తీసుకోవడానికి, రోజంతా పనిని ఒకే యాప్‌లో నడపడానికి Clozest లోకల్ సెలూన్లకు సహాయం చేస్తుంది.

మీకు ఏం వస్తుంది
• మీ సెలూన్ దగ్గరలోని కస్టమర్ల నుండి ఆన్‌లైన్ బుకింగ్‌లు.
• వాక్-ఇన్‌లు, బార్బర్ల షిఫ్ట్‌లు, సెలవులు, పండుగ సెలవులు, సర్వీస్‌లు, ధరలు, ఆఫర్లు — అన్నీ ఒకే యాప్‌లో.
• మీ సెలూన్ లైవ్ అయ్యే ముందు Clozest ఫీల్డ్ టీమ్ వచ్చి చూసి చెక్ చేస్తుంది.

ప్రతి ప్లాన్‌లో ఆన్‌లైన్ బుకింగ్‌లు వస్తాయి, మీ బార్బర్ల సర్వీస్‌లు, టైమింగ్స్, సెలవులతో సహా. మీ ప్లాన్ కస్టమర్లకు కనిపించదు.

• Clozest Start, నెలకు ₹499 — ఒక్క కుర్చీ ఉన్నవాళ్లకి, చిన్న బిజినెస్‌లకి
  డిజిటల్ బిజినెస్ పేజీ, కస్టమర్ల లిస్ట్ (డేటాబేస్), ఆన్‌లైన్ అపాయింట్‌మెంట్లు, కస్టమర్లు వచ్చిన బేసిక్ రికార్డ్
• Clozest Grow, నెలకు ₹999 — బాగా నడుస్తున్న సెలూన్లు, పార్లర్లకి
  Startలో ఉన్నవన్నీ, ఇంకా: స్మార్ట్ రిమైండర్లు, స్టాఫ్ షెడ్యూలింగ్, కస్టమర్ల అనాలిసిస్
• Clozest Pro, నెలకు ₹1,999 — పెద్ద, ప్రీమియం బిజినెస్‌లకి
  Growలో ఉన్నవన్నీ, ఇంకా: అడ్వాన్స్‌డ్ ఇన్‌సైట్స్, లాయల్టీ మేనేజ్‌మెంట్, ప్రయారిటీ సపోర్ట్

ధర
• 30 రోజుల ఫ్రీ ట్రయల్ తర్వాత (ట్రయల్‌లో Grow లో ఉన్నవన్నీ), ఒక్కో సెలూన్‌కి నెలకు Clozest Start ₹499, Clozest Grow ₹999 లేదా Clozest Pro ₹1,999.
• మీరు కొత్త అకౌంట్ తెరిచినప్పుడు కాదు, ఫీల్డ్ టీమ్ మీ సెలూన్‌ని అప్రూవ్ చేసినప్పుడు ట్రయల్ మొదలవుతుంది.
• ఇవే పూర్తి ధరలు: పైన GST ఏమీ కలపరు.
• మీ ట్రయల్ ముగిసే సమయానికి యాప్‌లో పేమెంట్ ఓపెన్ అవుతుంది; మొదటి పేమెంట్‌కి ముందే మేము మీకు చెబుతాము.
• ఎప్పుడైనా క్యాన్సిల్ చేయవచ్చు: ఇప్పటికే కట్టిన నెల మీకు ఉంటుంది, ఇంకేమీ కట్ అవదు.

హెల్పర్లు, బార్బర్లు (ఓనర్ యాడ్ చేసేవాళ్లు) ఏమీ కట్టాల్సిన అవసరం లేదు: లాగిన్ అయితే చాలు.

మేము ఎక్కడ ఉన్నాం: హైదరాబాద్, తెలంగాణ — కొన్ని ఏరియాలతో మొదలుపెట్టి, అక్కడి నుండి పెరుగుతున్నాం.

Clozest is operated by Clozest Network Private Limited.
```

**Customer app (Clozest)**

Short description: `legal.aboutFreeBold` is the only text in the customer app's own words that fits in 80 characters. A better one needs new words (Meera, Lakshmi), with his approval; until then use this.

*English (India)*: name `Clozest` (7/30) · short (30/80): Booking is free for customers.

Full description (673/4,000):

```text
Clozest helps you book a time at a salon near you, and helps local salons take bookings online.

For customers
• Find salons within 2 km of you, with their services, prices, offers and opening hours.
• Pick your services and a free time, and book in a few taps. You get a start code for the salon.
• Move or cancel a booking from the app, and get a message when the salon changes anything.

Booking is free for customers. You pay the salon for its services at the salon, as you do today. Clozest takes no payment from customers.

Where we work: Hyderabad, Telangana, starting with a few areas and growing from there.

Clozest is operated by Clozest Network Private Limited.
```

*Hindi*: name `Clozest` (7/30) · short (32/80): ग्राहकों के लिए बुकिंग फ़्री है।

Full description (695/4,000):

```text
Clozest से आप अपने पास के सैलून में समय बुक कर सकते हैं, और आसपास के सैलून ऑनलाइन बुकिंग ले सकते हैं।

ग्राहकों के लिए
• अपने 2 km के अंदर के सैलून ढूँढें — उनकी सर्विस, दाम, ऑफ़र और खुलने के समय के साथ।
• अपनी सर्विस और खाली समय चुनें, और कुछ ही टैप में बुक करें। सैलून में देने के लिए आपको शुरू करने का कोड मिलता है।
• ऐप से ही बुकिंग का समय बदलें या कैंसल करें, और सैलून कुछ भी बदले तो आपको मैसेज मिलता है।

ग्राहकों के लिए बुकिंग फ़्री है। सर्विस के पैसे आप सैलून में ही सैलून को देते हैं, जैसे आज देते हैं। Clozest ग्राहकों से कोई पैसा नहीं लेता।

हम कहाँ हैं: हैदराबाद, तेलंगाना — कुछ इलाक़ों से शुरुआत, फिर वहाँ से आगे बढ़ रहे हैं।

Clozest is operated by Clozest Network Private Limited.
```

*Telugu*: name `Clozest` (7/30) · short (24/80): కస్టమర్లకు బుకింగ్ ఫ్రీ.

Full description (761/4,000):

```text
మీ దగ్గరలోని సెలూన్‌లో టైమ్ బుక్ చేసుకోవడానికి Clozest మీకు సహాయం చేస్తుంది; లోకల్ సెలూన్లు ఆన్‌లైన్ బుకింగ్‌లు తీసుకోవడానికీ సహాయం చేస్తుంది.

కస్టమర్ల కోసం
• మీకు 2 km లోపల ఉన్న సెలూన్లను వెతకండి — వాటి సర్వీస్‌లు, ధరలు, ఆఫర్లు, తెరిచి ఉండే టైమ్‌తో సహా.
• మీ సర్వీస్‌లు, ఖాళీ టైమ్ ఎంచుకుని, కొన్ని ట్యాప్‌లలో బుక్ చేయండి. సెలూన్‌లో చెప్పడానికి మీకు స్టార్ట్ కోడ్ వస్తుంది.
• యాప్ నుండే బుకింగ్ టైమ్ మార్చండి లేదా క్యాన్సిల్ చేయండి; సెలూన్ ఏదైనా మార్చితే మీకు మెసేజ్ వస్తుంది.

కస్టమర్లకు బుకింగ్ ఫ్రీ. సర్వీస్‌ల డబ్బు మీరు ఇప్పటిలాగే సెలూన్‌లోనే సెలూన్‌కి కడతారు. Clozest కస్టమర్ల నుండి ఏ డబ్బూ తీసుకోదు.

మేము ఎక్కడ ఉన్నాం: హైదరాబాద్, తెలంగాణ — కొన్ని ఏరియాలతో మొదలుపెట్టి, అక్కడి నుండి పెరుగుతున్నాం.

Clozest is operated by Clozest Network Private Limited.
```

### 2b. What must be done before Sitting 3 (not his clicks)
| # | What | Who |
|---|---|---|
| G1 | Play review number (6a) | Arjun (senior backend engineer), Nikhil (security reviewer) |
| G2 | `delete-account` pages on both sites (6c) and the `/subscription` helper page (9) | Meera (web designer); wording by Pooja (legal and compliance) |
| G3 | Policy drafts approved and live, privacy page included | Pooja; his one approval |
| G4 | Plans release merged; `main` CI builds `app-release.aab` at native level 5; the "₹500 a month" comment in `PlayBillingPlugin.basePlan()` fixed | release engineer, the branch's developer |
| G5 | Screenshots and feature graphic, reviewed | Kavya (full-stack developer), Rohan (brand designer), Zoya (brand reviewer) |
| G6 | Data safety answers confirmed (6b) | Pooja |
| G7 | Approved test salon, for each app's review number | field team / super admin |

---

## 3. Timeline, counted from setup day (Day 0)

Google gives upper limits only, so these are the latest days. Days in between are waits, with no clicks.

| Day | What | Wait source |
|---|---|---|
| 0 | **Sitting 1**: D-U-N-S request, upload keys, Search Console | — |
| ≤ 30 | D-U-N-S arrives → **Sitting 2**: organisation account, documents, OTPs | "up to 30 days" (answer/13628312) |
| ≤ 35 | Account verified → **Sitting 3**: payments profile, apps, internal test, App content, listing, products, user choice billing, Pub/Sub, service account, licence test, send for review | payment method "up to five days" (answer/13628312); identity: Google gives no time |
| ≤ 38 | Bank test deposit confirmed (or no deposit, if paid by wire) | "up to 3 business days" (Payments Center) |
| ≤ 42 | Google approves → **Sitting 4**: certificates; team: assetlinks, SMS hashes, store version → **Publish** with the plans release | "up to seven days or longer" (answer/9859751); audience review "up to 7 days" (answer/9867159), at the same time |

If the D-U-N-S number is requested now, while development finishes, Day 0's 30-day wait overlaps with work already
under way. The release can then go out at most about 12 days (Google's limits: 5 + 7) after Sitting 2.

## 4. Premanshu's clicks, in four sittings

1. **Sitting 1 (45 min, any day, even now).**
   - Request the D-U-N-S number.
   - Make two upload keys (`keytool`) and paste 4 GitHub secrets per app repo.
   - Add the two sites in Search Console as clozestnetwork@gmail.com.
2. **Sitting 2 (60 min, when the D-U-N-S number arrives).**
   - Sign up for the Play Console organisation account and pay the registration fee.
   - Email and phone OTPs.
   - Upload his ID and the Certificate of Incorporation.
   - Send the website verification request.
3. **Sitting 3 (about 3 hours, when verified; the team has G1–G7 ready).**
   - Payments profile and the company bank account.
   - Create 2 apps, upload 2 bundles to internal testing.
   - App content from 6, store listings from 2a, 3 products from 8.
   - User choice billing enrolment.
   - Cloud project with Pub/Sub, the notification secret into Railway and Pub/Sub.
   - Service account key into Railway.
   - Licence testers.
   - Test payments on his phone.
   - Managed publishing on, and send both apps for review.
4. **Sitting 4 (20 min, after approval).**
   - Download 2 certificates and copy 4 fingerprints, and send them to the team.
   - When Vikram says the backend is live: **Publish**.
   - One real ₹499 payment, refunded with revoke.

Everything else is the team's: variables that aren't secret, pages, PRs, assetlinks, hashes, the admin store version,
and the checks.
