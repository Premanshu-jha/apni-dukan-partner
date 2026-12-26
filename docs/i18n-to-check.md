# Words to check: price groups, QR, Google, Contact, the salon's page and the number (26 December 2026)

For Lakshmi (language reviewer). The words are in `src/i18n/<language>/*.json`; change a value, never a key.

- **Final:** hers of 26 December 2026 (te, hi, ta, kn, mr), first, second and third read, put in by script. A language reviewer's, not a native speaker's. The names of the three price groups are the same as in the customer app.
- **Draft:** written by the developer after her list, or not on it. These still need her in all five languages.

## Drafts still to check

Written after her third read of 26 December (`words-partner-round3`), in all five languages.

| Key | English |
|---|---|
| `setup.sameTitle` | Is this still the same person? |
| `setup.sameYes` | Same person, I corrected the name |
| `setup.sameNo` | Somebody else |
| `setup.sameNoSub` | Customers don't see “Woman” any more, and customers who chose her are told and can cancel free. |
| `setup.womanEnded` | Customers don't see “Woman” for {name} any more. A woman? Ask her, then tick it again. |
| `setup.priceRightAsked` | {name} was {old}. You typed {price}. Look once more, then save it. |
| `work.leftPage` (one, other) | {count} photos left your page: photos of anyone under 18 can't be shown. |
| `number.tooManyLandlines` | You changed your landline a few times today. Try again at {time}, or use the number you sign in with for now. |

Written for the brand reviewer's last look (27 December), in all five languages:

| Key | English |
|---|---|
| `register.draftExitsClose` | Close it (was “close it” inside a sentence; now a link of its own beside “Hand it over”) |
| `register.draftExitsDelete` | To delete your account, close the salon first. |
| `register.draftExitsDeleteKirana` | To delete your account, close the shop first. |
| `setup.groupBring` | Bring customers |
| `setup.groupCustomers` | Your customers |
| `setup.groupSalon` | Your salon |
| `setup.groupDays` | Days and people |
| `about.priceFree` | Free for {days} days, with everything in Pro |
| `about.priceThen` | Then, for one salon: (the three prices follow) |
| `sign.whyNotAllowed` | Our team took this photo off. Take another one. |

`about.priceFree` and `about.priceThen` take the place of `about.priceLine`, with the same facts in a card: Pooja should see them. In Kannada “ಇದನ್ನು” left the end of `register.draftExitsBefore`. `profile.youAreHelper` and `profile.youAreBarber` only lost their dot; `profile.youAreOwner` is gone.

`setup.womanEnded` is said after “Somebody else” too, who may be a man: so it asks “A woman?” first.

## Read by her in the third round, put in by script

`lost.told` in all six (with the server's `BOOKING_WOMAN_CHANGED.body`; Pooja should see it), `howto.doneEarlyA`, and what her notes name in each language, among them the Tamil number card and `register.stepPhotos`. The other drafts of the last list she read and left as they were. Left by her: Tamil still says வாடிக்கையாளர் in other keys, `auth.agreePoint2` (Pooja's) among them.

## Read by her twice, corrected by script

Every other key of the last list, among them the English that was unclear: `howto.otherSalonsA`, `google.noneDo`, `sign.brandOff`, `number.stopped`. **`lost.told` is the message the customer gets (the server's `BOOKING_WOMAN_CHANGED.body`): the two change together.**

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
