# Words to check: price groups, QR, Google, Contact, the salon's page and the number (26 December 2026)

For Lakshmi (language reviewer). The words are in `src/i18n/<language>/*.json`; change a value, never a key.

- **Final:** hers of 26 December 2026 (te, hi, ta, kn, mr), first, second and third read, put in by script. A language reviewer's, not a native speaker's. The names of the three price groups are the same as in the customer app.
- **Draft:** written by the developer after her list, or not on it. These still need her in all five languages.

## Drafts still to check

The last ones of the next round. **She has corrected both, put in by script** (`day.phoneDayGone`: Telugu; `subscription.inAppFromReminded`); a native speaker still to come:

| Key | English |
|---|---|
| `day.phoneDayGone` | {day} can't be booked any more. Today is chosen now. |

Written for the loyalty switch and "Booked by phone" (27 December), in all five languages. **Read by her (`words-next-partner`), put in by script; a native speaker still to come,
first for** `loyalty.offTold`, `loyalty.offWhat`, the trial banners and, in ta and kn, `loyalty.terms`. `loyalty.terms` has the three sentences of the customer app's
`salon.rewardTerms`, copied by script from what she corrected there (ta and kn: "while it is taking bookings", never "until"): only their fit in this text is
new. Changed, not new: `day.addWalkInSub`, `plans.fLoyaltyHow`, `howto.whyHalfA`. After `{day}` stands a no-break space, as she asked. `day.phoneAnyone` is a
button: whoever is free gets the time.

| Key | English |
|---|---|
| `loyalty.rowOff` | Off |
| `loyalty.switchOff` | Switch loyalty off |
| `loyalty.offAsk` | Switch loyalty off? |
| `loyalty.offWhat` | From now on, visits don't count and nobody earns a new reward. If a customer has already earned one, you still give it until {day}. Bookings already made with a reward keep their price. |
| `loyalty.offTold` | We usually tell customers with a reward once, in the app. Others hear it from you. |
| `loyalty.offYes` | Switch off |
| `loyalty.offNo` | Keep it on |
| `loyalty.offTitle` | Loyalty is off |
| `loyalty.offUntil` | Rewards already earned are good until {day}. |
| `loyalty.offOver` | Rewards that ended don't come back. |
| `loyalty.onAgain` | When you switch it on, visits counted before go on. Visits while it was off don't count. |
| `loyalty.switchOn` | Switch loyalty on |
| `error.LOYALTY_OFF` | Loyalty is switched off now, so nothing was saved. Switch it on first. |
| `customers.loyaltyDueUntil` | Next visit is {percent}% off, until {day} |
| `customers.loyaltyDueBook` | {percent}% off if they book in the app by {day} |
| `day.walkInRewardKeptUntil` | Today's price is already lower than with the reward, so the reward stays. It is good until {day}. |
| `day.addWalkInSub` | Door or phone |
| `day.kindPhone` | By phone |
| `day.whereCustomer` | Where is the customer? |
| `day.atDoor` | At the door |
| `day.onPhone` | On the phone |
| `day.addPhone` | + Phone booking |
| `day.phoneTitle` | New phone booking |
| `day.phoneChooseTime` | Choose day and time |
| `day.phoneIntro` | For somebody who calls. We don't send them the day and time: tell them yourself. |
| `day.phoneDay` | Which day? |
| `day.phoneTime` | Which time? |
| `day.phoneAnyone` | Anyone free |
| `day.phoneOtherTime` | Another time |
| `day.phoneMorning` | Morning |
| `day.phoneAfternoon` | Afternoon |
| `day.phoneEvening` | Evening |
| `day.phoneNoTime` | No free time that day. Try another day. |
| `day.phoneGone` | {time} with {name} isn't free any more. Pick another time. |
| `day.phoneGoneOther` | {time} with {name} isn't free any more. {other} is free then. |
| `day.phoneNameLabel` | Their name |
| `day.phoneNumberHint` | Only if you want to call them. |
| `day.phonePriceChanged` | The price at that time changed just now: it's {price}. Tap the button again. |
| `day.phoneKept` | Kept {time} with {name}. We don't send the customer the day and time: tell them yourself. |
| `day.takeOff` | Take it off, free the time |
| `day.doneTakenOff` | Taken off. The time is free again. Nobody was told. |
| `day.confirmNoShowPhone` | They didn't come. Their time is freed. It doesn't count against them. |
| `plans.fLoyaltyHow` | A reward every 6th visit, 50% off to start. You can change it or switch it off. Rewards already earned stay good for 30 days after it ends. |
| `howto.byPhoneQ` | Somebody phoned for a time. How do I write it down? |
| `howto.byPhoneA` | On {today}, tap “{add}”, then “{phone}”. Tick what they want, pick the day and a free time, and write their name. Nobody can book that time online any more. We don't send the caller the day and time. To give the time back, tap the card on that day, then “{off}”. |
| `howto.whyHalfA` | It was your loyalty reward or your own offer: both are in the {salon} tab. Loyalty is on from the start, in {pro} and in the free trial. You can switch it off there. When it is off, or {pro} or the trial has ended, rewards already earned are good for 30 more days. |

Written for the next round (27 December), in all five languages. **Read by her too, put in by script.** `error.CONSENT_NEEDED` is an old key with new words: it is read only after somebody agreed.

| Key | English |
|---|---|
| `plans.freeUntil` | Free until {day} |
| `plans.thenFrom` | Then from ₹{price} a month. You choose the plan. |
| `plans.thenPlan` | Then {plan}, ₹{price} a month. |
| `plans.notYetApp` | Customers can't book you online yet: booking opens with our Android app. |
| `plans.bannerTrialEndsSoon` | Your free trial ends on {day}. To keep your salon on Clozest, pick your plan and set up AutoPay (first payment on {day}). |
| `plans.bannerTrialEndsAppSoon` | Your free trial ends on {day}. To keep your salon on Clozest, pick your plan and pay here from then. |
| `day.pauseShort` | Pause bookings |
| `day.pauseEndsAt` | No new online bookings until {time}. Then they start again by themselves. |
| `day.noneLeftWith` | Nothing booked ahead with {name} |
| `day.noneLeftWithBody` | Is a customer in the chair with them now? Finish that visit on Today first. |
| `howto.noBookingsGo` | Send my link |
| `setup.seeTheirBookings` | See {name}'s bookings |
| `error.CONSENT_NEEDED` | That didn't go through yet. Please tap once more. |

Written for "Customers see his new number" and the day of the approval (27 December), in all five languages; read by her on 27 December (ta and kn changed), so only a native speaker is left. The title and `numberSeenBody` are the server's words (`SALON_NUMBER_CHANGED`): a correction goes into both, and into the customer app.

| Key | English |
|---|---|
| `profile.newNumberMaybe` | If your salon's page shows the number you sign in with, customers will see the new one. |
| `profile.numberSeenBody` | The number on your salon's page is the one you sign in with, so it changed too. To show another one: Salon → Number to call. |
| `notifications.typeSALON_NUMBER_CHANGED` | Customers see your new number |
| `sign.stepsLeftSoon` (one, other) | One step left. / {count} steps left. (`sign.stepsLeft` without its half about customers booking) |

Written after her third read of 26 December (`words-partner-round3`), in all five languages.

| Key | English |
|---|---|
| `setup.sameTitle` | Is this still the same person? |
| `setup.sameYes` | Same person, I corrected the name |
| `setup.sameNo` | Somebody else |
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

Written after Padma's last walk (27 December), in all five languages. **Read by her in the fifth round, put in by script; a native speaker still to come:**

| Key | English |
|---|---|
| `loyalty.approved` | From the start, every {nth} visit is {percent}% off for your customers. |
| `setup.sameNoTold` | Customers who chose {name} are told and can cancel free. |
| `setup.sameNoWoman` | Customers don't see “Woman” any more. |
| `setup.sameNoFace` | {name}'s photo and “{bestAt}” go. |
| `setup.sameNoSignIn` | {name} can't open the salon in the app any more ({phone}). |
| `setup.sameNoInvite` | The invitation to {phone} is cancelled. |
| `setup.sameNoOwn` | You stay the owner. This profile isn't yours any more. |
| `setup.sameNoUndo` | This can't be undone. |
| `setup.inviteNew` | Invite {name} |
| `setup.ownerNow` | {name} has just become the owner of this salon. Nothing was saved. |
| `howto.whenApprovedQ` | When will my salon be approved? |
| `howto.whenApprovedA` | A person looks at your photos and video. We can't promise a time; you get a notification here when it's done. Your {days} free days start only then. |
| `howto.whyHalfQ` | Why did a customer pay half, or less than my price? |
| `howto.whyHalfA` | It was your loyalty reward or your own offer: both are in the {salon} tab. Loyalty is on from the start, in {pro} and in the free trial. After that, rewards already earned count for 30 more days. |
| `howto.replaceStaffQ` | Someone left and a new person came: what do I do? |
| `howto.replaceStaffA` | {salon} tab › “{barbers}”: tap the name of the one who left, then “{remove}”. Then tap “{add}” for the new person. Coming bookings must first be given to someone else or cancelled. |
| `howto.noBookingsQ` | No bookings yet. Is something wrong? |
| `howto.noBookingsA` | The first bookings can take time. Send your link to your regular customers and put up your poster: {salon} tab › “{share}”. If something stops bookings, {today} says so. |
| `howto.noBookingsSoonA` | Customers can book once our Android app is out. Once you are approved, they see your prices and free times. Send them your link: {salon} tab › “{share}”. (until our customers' app is on Google Play) |
| `howto.whoPaysMeQ` | Do I get my money from Clozest? |
| `howto.whoPaysMeA` | No. Customers pay you, at the salon. They book on Clozest for free and pay nothing to Clozest. |
| `howto.notPayingQ` | What if I don't pay when the free days are over? |
| `howto.notPayingA` | You have 3 more days to pay. After that, customers can't find your salon and it takes no new online bookings until you pay. Bookings already made and your data stay. |
| `howto.mustProQ` | Must I pay for Clozest Pro? |
| `howto.mustProA` | No. For {days} days you have everything in {pro} for free. Then you choose: {start} ₹{startPrice}, {grow} ₹{growPrice} or {pro} ₹{proPrice} a month. Every plan takes online bookings. |

The seven `setup.sameNo…` lines take the place of `setup.sameNoSub`: a list, only what holds for that person, and it must fit a man and a woman (no “her”). `{bestAt}` is `barber.bestAt`. `howto.whoPaysMeA`, `notPayingA`, `mustProA`, `whyHalfA` and `whenApprovedA` say only what Terms, Refunds, About and the loyalty terms say: Pooja should see them.

## Cut by script from words she has read (27 December, last small round)

No word is new: each is an answer or a line without the sentence that isn't true for that salon, or not yet. Hear once whether they stand well alone.

| Key | What was cut |
|---|---|
| `howto.whenApprovedAgainA` | `whenApprovedA` without the free days: a salon that was approved before |
| `howto.whyHalfLaterA` | the first half of `whyHalfA`, then `loyalty.afterPro`: a salon without Pro |
| `howto.shareSoonA`, `howto.regAfterSoonA` | without “can book”: until our customers' app is on Google Play |
| `day.setupIntroWaitingSoon`, `day.setupReadyWaitingSoon` | the same |
| `offers.msgPublishedSoon`, `sign.sendHintSoon`, `register.ownSalonBodySoon` | the same |

For a native speaker (her fifth round): ta “டேட்டா” in `notPayingA`, “கொஞ்ச காலம்” in `noBookingsA`; hi, kn (te, mr) the name the salon had for you in `profile.deleteWarningWithShop`; hi “मुफ़्त” in `setup.sameNoTold`.

## Read by her in the fourth round, put in by script

`about.priceFree` (hi, mr): “with every feature of Pro”. The other words of the brand reviewer's round she read and left. For a native speaker to hear once: `work.leftPage` (te), `register.draftExitsBefore` (kn), `setup.womanEnded` (hi).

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

## The policy words (27 December 2026)

The next round: `privacy.rights1` has newer words (P39, `words-next-policy/partner`), a draft without Premanshu's yes. So is `profile.deletePauseStays` (Lakshmi's six languages, `words-next-partner/last`; Pooja read it).

In by script from Lakshmi's files, read by her, Pooja's questions answered; **Premanshu's yes is missing**. For a native speaker first, in this order: `number.agreePoint`, `auth.agreeStaff`, `work.tick`, `auth.agreePoint2`; then `privacy.keepWork` and `privacy.keepCards` (long, with 30, 40 and 180 days and “unless”); “a nude picture without that person's yes”; “nodal person”. Then `privacy.rights1` (that hi, kn and mr don't sound like a punishment) and the “unless” in `privacy.keepOpen`. Her notes name more.

`number.explain`, `work.hiddenMe`, `work.hiddenYoung`, `work.hiddenNotRight` and `page.saidYes` are final as they stand (Pooja, answer 11).

`day.setupIntroSoon` is the second sentence of `share.soon`, cut by script: hear once whether it stands well alone. `profile.newNumberMaybe` and `profile.numberSeenBody` in ta and kn are Lakshmi's of 27 December; hear the two Tamil sentences once.

## Hear once from a native speaker

The poster's three lines (`share.posterScanLook`, `share.notPayment`, `share.posterBook`), read from a wall; the names of the price groups; Google's button names in `google.*` on a phone set to each language.

From the hold-to-cancel words (31 December 2026, `day.cancelHoldHint`, `day.cancelAsk`, `day.cancelYes`, all five languages):

- Telugu, Tamil, Kannada: `day.cancelAsk` has the time in brackets so that it works with any name: natural, or would a shopkeeper put the time first? And is the plain "now" a promise about this moment?
- Kannada: `day.cancelHoldHint` ಒತ್ತಿ is both "press" and "having pressed": are the two steps clear?
- Marathi: `day.cancelHoldHint` नक्की करा can also mean "decide".
- Hindi: hold (दबाकर रखें) and tap (दबाएँ) share one verb: is the difference caught at a glance?

From the Help texts (1 January 2027, `howto.whyBuzzQ`, `howto.whyBuzzA`, `howto.reassignA`; Lakshmi's final words):

- All five: "vibrate" is the English loanword in each script: the usual spelling?
- Hindi: "आम नोटिफ़िकेशन" for an ordinary notification, and "वाइब्रेट होता है" rather than "करता है"?
- Telugu: "కనిపించడం లేదు" (can't see) for can't find: clear here? Tamil: "வழக்கமான" for a normal notification?
- Kannada: "ಮಾಮೂಲಿ": friendly, or too casual? In `reassignA`, are press and confirm clearly two steps?
- Marathi: "नक्की करा" in `reassignA` can also mean "decide".
