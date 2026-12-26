# Words to check: price groups, QR, Google, Contact, the salon's page and the number (26 December 2026)

For Lakshmi (language reviewer). The words are in `src/i18n/<language>/*.json`; change a value, never a key.

- **Final:** hers of 26 December 2026 (te, hi, ta, kn, mr), first and second read, put in by script. A language reviewer's, not a native speaker's. The names of the three price groups are the same as in the customer app.
- **Draft:** written by the developer after her list, or not on it. These still need her in all five languages.

## Drafts still to check

Written after her second read of 26 December (`words-partner-round2`), in all five languages. `lost.wasKept` is hers in Telugu.

| Key | English |
|---|---|
| `lost.wasKept` | The time was kept until {time}. It's over now. |
| `sign.whyNotAllowed` | This photo can't be shown on Clozest. Take another one. |
| `notifications.typeSALON_PHOTO_TAKEN_OFF` | We took a photo of your salon down |
| `howto.doneEarlyA` | Tap the booking on {today}. “{doneEarly}” frees the rest of its time for others. “{noShow}” opens 10 minutes after the booked time: the time is freed, and for a customer who booked online it usually counts as a missed booking. Not when they told you they couldn't find your salon and nobody answered. |
| `howto.customersSeeA` | “{info}” shows your opening hours, services with prices, and offers, as customers see them. They also see your price group, the number they can call, the photos of your work, and “Woman” under a name where you said so. Only the owner changes all this, in the {salon} tab. |
| `howto.numberSeenQ` | Why can everyone see my number, and can I give another one? |
| `howto.numberSeenA` | Customers need a number to call before they book. It can be a different one from the one you sign in with: {salon} tab › “{number}”. We call a landline once to check it; to start at once, use the number you sign in with. Want no number? Write to us. New online bookings then stop. |
| `howto.priceGroupQ` | Where does my price group (₹, ₹₹ or ₹₹₹) come from, and how do I change it? |
| `howto.priceGroupA` | From your own prices; nobody can pay to change it. It shows what you usually charge, not how good you are. A price is typed wrong? Correct it in the {salon} tab › “{services}”: the screen says from when your group changes. The group itself is wrong? Tap “{how}” there, then “{wrong}”. |
| `howto.workHiddenQ` | Why is a photo of my work hidden, and who told you? |
| `howto.workHiddenA` | Somebody told us that something may be wrong with it, so customers don't see it until we have looked, within one working day. We never say who it was. Tell us your side: {salon} tab › “{page}” › “{work}”, and tap “{reply}” under the photo. |
| `howto.notMissedQ` | A customer didn't come, and it isn't counted as missed. Why? |
| `howto.notMissedA` | They told you they couldn't find your salon, and nobody answered. When that message comes, it stands first on {today}: tap “{coming}”, or call. Turn on booking notifications so that you hear it. The time is free again either way. |
| `lost.ifNo` | No, or no answer? Leave it as it is, ask {customer} to move it in the app, or cancel. It won't count against {customer}. |
| `lost.nobodyFree` | Nobody else is free then. Leave it as it is, ask {customer} to move it in the app, or cancel. It won't count against {customer}. |
| `day.alertsOffShort` | Booking alerts are off |
| `plans.notYetNumber` | Customers can't book you online yet, because you have no number they can call. |
| `plans.notYetLandline` | Customers can't book you online until we have called your landline once. To start at once, use the number you sign in with. |
| `plans.notYetPaused` | Customers can't book you online now: you paused online bookings until {time}. |
| `plans.notYetApproved` | Customers can't book you online yet: your salon isn't approved. |
| `plans.notYetWhatLeft` | See what's left to do |
| `subscription.autoPayOnNowOnly` | AutoPay is on: ₹{price} is being paid now, then each month. |

`notifications.typeSALON_PHOTO_TAKEN_OFF` is the server's `SALON_PHOTO_TAKEN_OFF.title`, with “removed” as she corrected it elsewhere (ta, kn, mr). The answers in `howto.*` take the names of buttons and tabs from the screens.

## Read by her twice, corrected by script

Every other key of the last list, among them the English that was unclear: `howto.otherSalonsA`, `google.noneDo`, `sign.brandOff`, `number.stopped`. **`lost.told` is the message the customer gets (the server's `BOOKING_WOMAN_CHANGED.body`): the two change together.** Her English “If this is wrong, …” for “Not right?” waits there for the server's.

`group.fromDont` and `group.fromFix` stand one after the other as one text; the server's `SALON_GROUP_MOVED_FROM` says the same. The word in quotes is the one beside the price (`day.priceFrom`). The server's own drafts (`SALON_WORK_PHOTO_GONE_BAD`, `SALON_SHOWN_AS_WOMAN`, `SALON_LANDMARK_OFF`, `SALON_GROUP_MOVED_FROM`) wait in its `notices/*.properties`.

## The English is the same, the translation changed

| Key | Languages |
|---|---|
| `about.contactTitle` | ta |
| `day.setupTeam` | te |
| `day.setupGoBarbersSignIn` | te |
| `guide.hintBarbers` | te |
| `howto.inviteBarberQ` | te, ta, kn |
| `howto.inviteBarberA` | te, ta, kn |
| `howto.inviteHelperA` | te, ta, kn |
| `register.reviewTitle` | mr |
| `setup.servicesTitle` | ta |
| `share.title` | ta |
| `share.customersSee` | te, ta, kn |
| `share.posterScanLook` | mr, ta, kn |

## Left for Pooja (legal)

`auth.agreePoint1` and `auth.agreePoint2` (the agree screen) are as before: their new words wait for her. So do `number.explain`, `number.none` (is writing to us enough to take the number back?), `work.tick`, `work.hiddenMe`, `work.hiddenYoung`, `work.hiddenNotRight` and `page.saidYes`: they are in the app, translated from the English as it stands.

## Hear once from a native speaker

The poster's three lines (`share.posterScanLook`, `share.notPayment`, `share.posterBook`), read from a wall; the names of the price groups; Google's button names in `google.*` on a phone set to each language.
