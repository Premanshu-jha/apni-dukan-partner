# Changes to the design direction, 3: the partner screens after review (26 Dec 2026)

All accepted by Claude. Wins over the direction, changes-1 and the first partner drawings where they differ. Zoya's part is added below when it is in.

## Padma (salon business expert)
**Pictures first:** the drawing computer lacked Android's Telugu font, so the letters looked spread apart. Retake every partner picture with /home/claude/riya-tmp/fonts.conf before anyone else sees them. The app itself is not at fault. Line breaks will change: look again.

**Must-fix**
- **M1. P4/P9, no group, by kind.** Men's and unisex: "Add Haircut with its price, and customers can find you by price too." Parlour: "Add two of these if you do them: Women's haircut, Eyebrow threading, Face clean-up, Facial. Then customers can find you by price too." Spa: the same with "Body massage, 60 minutes". In "How?": "Haircut (men's)", "Eyebrow threading", and "We take the middle one. If two are in the middle, the lower one."
- **M2. P3, too many codes.** "Too many codes. Try again at 11:40 AM, or use the number you sign in with for now. You can change it later."
- **M3. P5, waiting.** The booking-alerts card stands right under "We're checking your salon" when alerts are off; the rest of Today (walk-in, break, day) stays below.
- **M4. P7c.** "Women staff is off now, because Lakshmi is switched off under Staff. Tap Women staff to choose someone else."
- **M5. P11.** Title "Poster for your salon". Add: "To print: send it to a print shop on WhatsApp. Black and white, A4 or A5."
- **M6. P7d.** On "4 photos ready": "Tap a photo to change it." → "Change service" / "Take it out". The back arrow goes one photo back and loses nothing.

**Riya's questions, answered**
- The yellow "Waiting for approval" bar is hidden on Today only, while the card is there; the card adds "Customers can't book you yet."
- "I'm coming out" instead of "Coming out" (the button). The customer still reads "The salon is coming out."
- "Known for" is the first row in P6; the hint and "Got it" go; its orange "Add" stays.
- One Save in P7c: yes, and leaving with changes asks first. Poster without the three steps: yes.

**Improvements, accepted**
- P8: "I'll call Kiran" opens the dialler at once. "Back" on "Ask Meena first" lands on the booking, where move and cancel are.
- P7c: while hidden, the switch is dimmed.
- Levels card: "Wrong price? Correct it within 7 days and your group changes at once."
- Poster: "Book in the Clozest Android app."
- P2/P3 title: "Your salon". P13: "Is this comment not right?" only under 3 stars or fewer.
- A1: draw the owner's card on Today, "We think Haircut ₹2,000 is typed wrong. Change it to ₹200?" Yes, change it / No, it's right.

**Price rule for the backend:** go by the exact name in our service list, never by guessing. In Men's, Unisex, Other and "kind not said", "Haircut" uses the men's range and "Women's haircut" the women's. In a Beauty Parlour a plain "Haircut" uses the women's range. If a salon has both, both count, each in its own range. "Haircut and beard", "Kids haircut" and names the owner typed don't count.

## Zoya (brand reviewer), all must-fixes accepted. Mocks: /home/claude/zoya-review/partner/
- **Pictures:** `export FONTCONFIG_FILE=/home/claude/riya-tmp/fonts.conf` before every shoot; `shoot.mjs` stops if Chrome reports Unifont.
- **Z1. P11 poster** (1748 x 2480): frame 10 px #0a1f44, radius 72; navy band 232 high with the real logo 140 high; text and code #0a1f44 on white; name 148/700, area 68/600; "Scan to see our prices and free times" 88/700; code square 1180 with its margin; "Not for payment" 72/700 white in a navy pill; "Book in the Clozest app on Android" 64/600 (this wording wins over Padma's); link 54/600. Test one black-and-white print and three scans.
- **Z2. P13 plan page:** "₹1,999", the same number format on every plan; price 34/700, "a month" 16/500; the blue ticket card, padding 20; benefits 17/600 #ffffff, details 15 px #eef3ff; below it an orange 56 px "Choose Clozest Pro" (or a "Your plan" pill), then the "no GST is added" line, which must not be lost. Plan names, prices and features exactly as they are in the app, minus the ad.
- **Z3. P9 rows:** price at the right of the name, Poppins 17/700 #eef3ff ("from" 14/500); second line "30 min · back in 3 weeks", 14 px #a9b9da.
- **Z4. P5:** no yellow bar on Today while the blue card shows; elsewhere one line with an SVG clock.
- **Z5. P2, P3 title:** Padma's "Your salon" solves the cut title.
- **Z6. P2 pictures:** shirts #6fb2ff and #ffbe7b, figures 48 px high, ground #1c63c4 to #15305f; "Other" on the cream circle #ffe2c2 with a navy icon.
- **Z7. Busy button:** spinner #0a1f44 on orange, everywhere.
- **Also taken:** row icon circles filled #1c63c4 with white icons; the logo on "Show my QR"; lock screen second line "Time kept until 5:10 PM. Tap to answer."; a proper drawn salon on the P10 sample; 48 px icon and 20/700 title on error pages.
- **Not taken:** shortening the home-parlour note in P1; Padma's words stay.
