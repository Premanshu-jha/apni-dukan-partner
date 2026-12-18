# Policy drafts in six languages (te, hi, ta, kn, mr)

Lakshmi (language reviewer), 17 Dec 2026. The *After* texts of `docs/policy/drafts.md` (Pooja, round 5, `d9937c9`, links as `710cad7`) for
every key that the apps show in six languages, in Telugu, Hindi, Tamil, Kannada and Marathi. **Drafts for approval**,
like drafts.md: no live file changes on this branch. Terms (`Terms.tsx`) and Refunds (`Refunds.tsx`) are English only
and are not here. The website pages that copy these keys take the same translations.

**Read from (each head checked with `git ls-remote` on 17 Dec 2026, round 5 from partner `design/policy-plans` `d9937c9`):** partner `main` `2ca86ba`, customer `main`
`8b18d9f`, backend `main` `1ae0b1b` (`notices/<lang>.properties` exist in all six), partner `design/plans`
`67cffe5` (`plans.goodChange`), partner `design/plan-features` `7479d12` (the walk-in form's reviewed words).
This file is made by a script from those commits: every *Before* is copied from the live file, and every *After*
that reuses a reviewed text (`priceChange`, the walk-in form, the profile birthday label) is copied, not retyped.

**How the translations were written:** in the style of each file's own live translation (the privacy pages use their
policy words: te యజమాని / సిబ్బంది / సందేశం, hi संदेश / उपयोग, ta வாடிக்கையாளர் / உரிமையாளர், kn ಸಿಬ್ಬಂದಿ / ಸಂದೇಶ,
mr संदेश / स्टाफ); the app's own terms for the same things (walk-in, visit, WhatsApp, STOP, START, Pro); and where the
English changes only part of a live sentence, only that part changes in each language.

**Checked by the script for every key and language:** every condition in the English is in each language (12 months,
18, STOP, START, the one number +91 63016 47629, ₹499, ₹999, ₹1,999 written with the comma, 30, 150, 300,
`{release date}`, the salon link and `#walk-in`); the same `{placeholders}` as the English; each language's privacy
link names its own language (`lang=te` …); no "1999" without the comma; the English templates are drafts.md 3.6 word for word.

**Round 8 (Pooja, 18 Dec; translated by Lakshmi the same day).** The English of these changed or is new (drafts.md §10,
design/policy-plans `27cc119`, word for word). Translated, each as a section here:
- Customer app `privacy.json`: `walkIn1`, `walkIn3`, `walkIn4` (customer `lakshmi/round8-privacy` `09d4e23`).
- Partner app `subscription.json`, `plans.json`, `loyalty.json` `customersSee`, `day.json` `walkInPhoneHint` (partner
  `lakshmi/round8` `ce4b121`; section “Partner app, round 8”).
- Websites (clozest-websites `feat/policy-plans` `5e00f63`): partner `index.html` `heroS`, `a2` (back in all five), `pr9`;
  `subscription.html` the no-refund line (= `goodNoRefund`); customer `privacy.html` the walk-in section, as the app.
- Still to come: backend notices (when Arjun's round lands): `SUBSCRIPTION_ENDING.body`, `SUBSCRIPTION_ENDING_PICK.body`.
- Refunds and Terms stay English only.

**Notes for the developers:**
- `about.priceLine`: `{pro}` must be filled as `1,999` (en-IN grouping, as `src/lib/money.ts` does), never `1999`.
- `noSell` (customer) does not change (drafts.md 3.3, F3), so it is not here.
- **Templates (3.6) go per language** (A13: in the language of whoever ticked), so each of the five has every form,
  and the first-message line inside them. Meta numbers the values {{1}}, {{2}} … per template, and the order of the
  values in a sentence differs between languages, so map them by name for each language's template.
- **Links:** as in drafts.md (710cad7), each link ends its own line with nothing after it, in every language; `<br>`
  marks the line breaks.
- `{release date}` in the F5 notice is written as the app writes days in that language.
- Terms (`Terms.tsx`, including the round-5 cap and lapsed-month lines) and Refunds stay English only.

## Partner app

### `about.json` · `priceLine`

2.4, Round 7 (`9fb6545`): the free trial gives Clozest Pro. Before is the round 5/6 After; only the trial words change. {pro} must be filled as "1,999".

| Language | Before | After |
|---|---|---|
| en | Clozest Start ₹{start}, Clozest Grow ₹{grow} or Clozest Pro ₹{pro} a month per salon, after a free trial of {days} days with everything in Grow. | Clozest Start ₹{start}, Clozest Grow ₹{grow} or Clozest Pro ₹{pro} a month per salon, after a free trial of {days} days with everything in Pro. |
| te | {days} రోజుల ఫ్రీ ట్రయల్ తర్వాత (ట్రయల్‌లో Grow లో ఉన్నవన్నీ), ఒక్కో సెలూన్‌కి నెలకు Clozest Start ₹{start}, Clozest Grow ₹{grow} లేదా Clozest Pro ₹{pro}. | {days} రోజుల ఫ్రీ ట్రయల్ తర్వాత (ట్రయల్‌లో Pro లో ఉన్నవన్నీ), ఒక్కో సెలూన్‌కి నెలకు Clozest Start ₹{start}, Clozest Grow ₹{grow} లేదా Clozest Pro ₹{pro}. |
| hi | हर सैलून के लिए Clozest Start ₹{start}, Clozest Grow ₹{grow} या Clozest Pro ₹{pro} महीना, {days} दिन के फ़्री ट्रायल के बाद, जिसमें Grow का सब कुछ मिलता है। | हर सैलून के लिए Clozest Start ₹{start}, Clozest Grow ₹{grow} या Clozest Pro ₹{pro} महीना, {days} दिन के फ़्री ट्रायल के बाद, जिसमें Pro का सब कुछ मिलता है। |
| ta | {days} நாள் இலவச ட்ரையலுக்குப் பிறகு (ட்ரையலில் Grow-இல் உள்ள எல்லாமும்), ஒரு சலூனுக்கு மாதம் Clozest Start ₹{start}, Clozest Grow ₹{grow} அல்லது Clozest Pro ₹{pro}. | {days} நாள் இலவச ட்ரையலுக்குப் பிறகு (ட்ரையலில் Pro-இல் உள்ள எல்லாமும்), ஒரு சலூனுக்கு மாதம் Clozest Start ₹{start}, Clozest Grow ₹{grow} அல்லது Clozest Pro ₹{pro}. |
| kn | {days} ದಿನಗಳ ಉಚಿತ ಟ್ರಯಲ್ ನಂತರ (ಟ್ರಯಲ್‌ನಲ್ಲಿ Grow ನಲ್ಲಿರುವ ಎಲ್ಲವೂ), ಪ್ರತಿ ಸಲೂನ್‌ಗೆ ತಿಂಗಳಿಗೆ Clozest Start ₹{start}, Clozest Grow ₹{grow} ಅಥವಾ Clozest Pro ₹{pro}. | {days} ದಿನಗಳ ಉಚಿತ ಟ್ರಯಲ್ ನಂತರ (ಟ್ರಯಲ್‌ನಲ್ಲಿ Pro ನಲ್ಲಿರುವ ಎಲ್ಲವೂ), ಪ್ರತಿ ಸಲೂನ್‌ಗೆ ತಿಂಗಳಿಗೆ Clozest Start ₹{start}, Clozest Grow ₹{grow} ಅಥವಾ Clozest Pro ₹{pro}. |
| mr | {days} दिवसांच्या फ्री ट्रायलनंतर (ट्रायलमध्ये Grow मधले सगळे), प्रत्येक सलूनसाठी महिन्याला Clozest Start ₹{start}, Clozest Grow ₹{grow} किंवा Clozest Pro ₹{pro}. | {days} दिवसांच्या फ्री ट्रायलनंतर (ट्रायलमध्ये Pro मधले सगळे), प्रत्येक सलूनसाठी महिन्याला Clozest Start ₹{start}, Clozest Grow ₹{grow} किंवा Clozest Pro ₹{pro}. |

### `about.json` · `priceNoGst`

2.4

| Language | Before | After |
|---|---|---|
| en | ₹{price} is the full price: no GST is added. | These are the full prices: no GST is added. |
| te | ₹{price} పూర్తి ధర: పైన GST ఏమీ కలపరు. | ఇవే పూర్తి ధరలు: పైన GST ఏమీ కలపరు. |
| hi | ₹{price} ही पूरा दाम है: ऊपर से कोई GST नहीं लगता। | यही पूरे दाम हैं: ऊपर से कोई GST नहीं लगता। |
| ta | ₹{price} தான் முழு விலை: மேலே GST எதுவும் சேர்க்கப்படாது. | இவைதான் முழு விலைகள்: மேலே GST எதுவும் சேர்க்கப்படாது. |
| kn | ₹{price} ಪೂರ್ತಿ ಬೆಲೆ: ಮೇಲೆ GST ಸೇರಿಸುವುದಿಲ್ಲ. | ಇವೇ ಪೂರ್ತಿ ಬೆಲೆಗಳು: ಮೇಲೆ GST ಸೇರಿಸುವುದಿಲ್ಲ. |
| mr | ₹{price} हीच पूर्ण किंमत: वरून GST लागत नाही. | याच पूर्ण किमती: वरून GST लागत नाही. |

### `about.json` · `priceChange (new, after priceCancel)`

2.4: the design's `plans.goodChange` word for word in every language (design/plans 67cffe5), so the screen and the page promise the same thing.

| Language | Before | After |
|---|---|---|
| en | — | Change plan any time: a bigger plan starts today, and you pay the difference for the days left; a smaller one starts from your next payment. |
| te | — | ప్లాన్ ఎప్పుడైనా మార్చుకోండి: పెద్ద ప్లాన్ ఈరోజే మొదలవుతుంది, మిగిలిన రోజులకి తేడా కడతారు; చిన్న ప్లాన్ మీ తర్వాతి పేమెంట్ నుండి. |
| hi | — | प्लान कभी भी बदलें: बड़ा प्लान आज से शुरू होता है और आप बचे दिनों का फ़र्क देते हैं; छोटा प्लान अगले पेमेंट से। |
| ta | — | எப்போது வேண்டுமானாலும் பிளானை மாற்றலாம்: பெரிய பிளான் இன்றே தொடங்கும், மீதமுள்ள நாட்களுக்கான வித்தியாசத்தைக் கட்டுவீர்கள்; சிறிய பிளான் உங்கள் அடுத்த பேமெண்டிலிருந்து. |
| kn | — | ಯಾವಾಗ ಬೇಕಾದರೂ ಪ್ಲಾನ್ ಬದಲಿಸಿ: ದೊಡ್ಡ ಪ್ಲಾನ್ ಇಂದೇ ಶುರುವಾಗುತ್ತದೆ, ಉಳಿದ ದಿನಗಳ ವ್ಯತ್ಯಾಸ ಕಟ್ಟುತ್ತೀರಿ; ಸಣ್ಣ ಪ್ಲಾನ್ ನಿಮ್ಮ ಮುಂದಿನ ಪೇಮೆಂಟ್‌ನಿಂದ. |
| mr | — | प्लॅन कधीही बदला: मोठा प्लॅन आजपासून सुरू होतो आणि उरलेल्या दिवसांचा फरक भरता; लहान प्लॅन तुमच्या पुढच्या पेमेंटपासून. |

### `privacy.json` · `customers`

3.2 (round 5: after the booking, the owner only; the online birthday, the owner only)

| Language | Before | After |
|---|---|---|
| en | You see a customer's name and booking so you can serve them, and their mobile number only until the booking is over (to call them if they are late). Use it only for that, and don't copy it out of the app. | You see a customer's name and visits so you can serve them, and their mobile number. An online customer's number shows on their booking while it is ahead or in progress, and afterwards to the salon's owner only, for as long as they have a Clozest account and have visited your salon. An online customer's birthday, if they added it, is also shown to the owner only. A walk-in's number, if they give it to you, shows until 12 months after their last visit at your salon. Use them only to serve your customers, and don't copy them out of the app. Tick WhatsApp only if the customer says yes, and never for anyone under 18. |
| te | కస్టమర్‌కు సేవ చేయడానికి మీరు వారి పేరు, బుకింగ్ చూస్తారు, మరియు వారి మొబైల్ నంబర్ బుకింగ్ పూర్తయ్యే వరకు మాత్రమే (వారు ఆలస్యమైతే కాల్ చేయడానికి). దీన్ని దాని కోసమే ఉపయోగించండి, యాప్ బయటకు కాపీ చేయకండి. | కస్టమర్‌కు సేవ చేయడానికి మీరు వారి పేరు, విజిట్‌లు చూస్తారు, వారి మొబైల్ నంబర్ కూడా. ఆన్‌లైన్ కస్టమర్ నంబర్, బుకింగ్ ఇంకా రావాల్సి ఉన్నప్పుడు లేదా జరుగుతున్నప్పుడు, వారి బుకింగ్‌లో కనిపిస్తుంది; ఆ తర్వాత సెలూన్ యజమానికి మాత్రమే, వారికి Clozest అకౌంట్ ఉన్నంత కాలం, వారు మీ సెలూన్‌కి వచ్చి ఉంటే, కనిపిస్తుంది. ఆన్‌లైన్ కస్టమర్ పుట్టినరోజు, వారు యాడ్ చేసి ఉంటే, అది కూడా యజమానికి మాత్రమే కనిపిస్తుంది. వాక్-ఇన్ కస్టమర్ నంబర్ ఇస్తే, మీ సెలూన్‌లో వారి చివరి విజిట్ తర్వాత 12 నెలల వరకు కనిపిస్తుంది. వీటిని మీ కస్టమర్లకు సేవ చేయడానికి మాత్రమే ఉపయోగించండి, యాప్ బయటకు కాపీ చేయకండి. కస్టమర్ సరే అంటేనే WhatsApp టిక్ చేయండి, 18 ఏళ్ల లోపు వారికి ఎప్పుడూ టిక్ చేయకండి. |
| hi | आप ग्राहक का नाम और बुकिंग देखते हैं ताकि उनकी सेवा कर सकें, और उनका मोबाइल नंबर केवल बुकिंग ख़त्म होने तक (देर होने पर उन्हें कॉल करने के लिए)। इसका उपयोग केवल इसी के लिए करें, और इसे ऐप से बाहर कॉपी न करें। | आप ग्राहक का नाम और विज़िट देखते हैं ताकि उनकी सेवा कर सकें, और उनका मोबाइल नंबर भी। ऑनलाइन ग्राहक का नंबर उनकी बुकिंग पर तब दिखता है जब बुकिंग आने वाली हो या चल रही हो, और उसके बाद केवल सैलून के मालिक को, तब तक जब तक उनका Clozest अकाउंट है और वे आपके सैलून आ चुके हैं। ऑनलाइन ग्राहक का जन्मदिन, अगर उन्होंने जोड़ा है, वह भी केवल मालिक को दिखता है। वॉक-इन ग्राहक का नंबर, अगर वे आपको दें, आपके सैलून में उनकी आख़िरी विज़िट के 12 महीने बाद तक दिखता है। इनका उपयोग केवल अपने ग्राहकों की सेवा के लिए करें, और इन्हें ऐप से बाहर कॉपी न करें। WhatsApp के लिए तभी टिक करें जब ग्राहक हाँ कहे, और 18 साल से कम उम्र के किसी के लिए कभी नहीं। |
| ta | வாடிக்கையாளருக்குச் சேவை செய்ய அவர்களின் பெயரையும் புக்கிங்கையும் பார்க்கிறீர்கள், அவர்களின் மொபைல் நம்பரை புக்கிங் முடியும் வரை மட்டும் (தாமதமானால் அழைக்க). அதற்கு மட்டுமே பயன்படுத்துங்கள், ஆப்புக்கு வெளியே நகலெடுக்காதீர்கள். | வாடிக்கையாளருக்குச் சேவை செய்ய அவர்களின் பெயரையும் வருகைகளையும், அவர்களின் மொபைல் நம்பரையும் பார்க்கிறீர்கள். ஆன்லைன் வாடிக்கையாளரின் நம்பர், புக்கிங் வர இருக்கும்போதும் நடக்கும்போதும், அவர்களின் புக்கிங்கில் தெரியும்; அதன் பிறகு, சலூன் உரிமையாளருக்கு மட்டும், அவர்களுக்கு Clozest அக்கவுண்ட் இருக்கும் வரை, அவர்கள் உங்கள் சலூனுக்கு வந்திருந்தால், தெரியும். ஆன்லைன் வாடிக்கையாளரின் பிறந்தநாள், அவர்கள் சேர்த்திருந்தால், அதுவும் உரிமையாளருக்கு மட்டுமே தெரியும். வாக்-இன் வாடிக்கையாளர் நம்பர் கொடுத்தால், உங்கள் சலூனில் அவர்களின் கடைசி வருகைக்குப் பிறகு 12 மாதங்கள் வரை தெரியும். இவற்றை உங்கள் வாடிக்கையாளர்களுக்குச் சேவை செய்ய மட்டுமே பயன்படுத்துங்கள், ஆப்புக்கு வெளியே நகலெடுக்காதீர்கள். வாடிக்கையாளர் சரி என்றால் மட்டும் WhatsApp-ஐ டிக் செய்யுங்கள், 18 வயதுக்குக் குறைவானவர்களுக்கு ஒருபோதும் டிக் செய்யாதீர்கள். |
| kn | ಗ್ರಾಹಕರಿಗೆ ಸೇವೆ ನೀಡಲು ನೀವು ಅವರ ಹೆಸರು ಮತ್ತು ಬುಕಿಂಗ್ ನೋಡುತ್ತೀರಿ, ಮತ್ತು ಅವರ ಮೊಬೈಲ್ ನಂಬರ್ ಬುಕಿಂಗ್ ಮುಗಿಯುವವರೆಗೆ ಮಾತ್ರ (ತಡವಾದರೆ ಕರೆ ಮಾಡಲು). ಅದಕ್ಕೆ ಮಾತ್ರ ಬಳಸಿ, ಆ್ಯಪ್‌ನಿಂದ ಹೊರಗೆ ನಕಲು ಮಾಡಬೇಡಿ. | ಗ್ರಾಹಕರಿಗೆ ಸೇವೆ ನೀಡಲು ನೀವು ಅವರ ಹೆಸರು ಮತ್ತು ಭೇಟಿಗಳನ್ನು, ಮತ್ತು ಅವರ ಮೊಬೈಲ್ ನಂಬರ್ ನೋಡುತ್ತೀರಿ. ಆನ್‌ಲೈನ್ ಗ್ರಾಹಕರ ನಂಬರ್, ಬುಕಿಂಗ್ ಮುಂದೆ ಇರುವಾಗ ಅಥವಾ ನಡೆಯುತ್ತಿರುವಾಗ, ಅವರ ಬುಕಿಂಗ್‌ನಲ್ಲಿ ಕಾಣುತ್ತದೆ; ನಂತರ, ಸಲೂನಿನ ಮಾಲೀಕರಿಗೆ ಮಾತ್ರ, ಅವರಿಗೆ Clozest ಅಕೌಂಟ್ ಇರುವವರೆಗೆ ಮತ್ತು ಅವರು ನಿಮ್ಮ ಸಲೂನ್‌ಗೆ ಬಂದಿದ್ದರೆ, ಕಾಣುತ್ತದೆ. ಆನ್‌ಲೈನ್ ಗ್ರಾಹಕರ ಹುಟ್ಟುಹಬ್ಬ, ಅವರು ಸೇರಿಸಿದ್ದರೆ, ಅದೂ ಮಾಲೀಕರಿಗೆ ಮಾತ್ರ ಕಾಣುತ್ತದೆ. ವಾಕ್-ಇನ್ ಗ್ರಾಹಕರು ನಂಬರ್ ಕೊಟ್ಟರೆ, ನಿಮ್ಮ ಸಲೂನ್‌ನಲ್ಲಿ ಅವರ ಕೊನೆಯ ಭೇಟಿಯ ನಂತರ 12 ತಿಂಗಳವರೆಗೆ ಕಾಣುತ್ತದೆ. ಇವುಗಳನ್ನು ನಿಮ್ಮ ಗ್ರಾಹಕರಿಗೆ ಸೇವೆ ನೀಡಲು ಮಾತ್ರ ಬಳಸಿ, ಆ್ಯಪ್‌ನಿಂದ ಹೊರಗೆ ನಕಲು ಮಾಡಬೇಡಿ. ಗ್ರಾಹಕರು ಸರಿ ಅಂದರೆ ಮಾತ್ರ WhatsApp ಟಿಕ್ ಮಾಡಿ, 18 ವರ್ಷದೊಳಗಿನ ಯಾರಿಗೂ ಎಂದಿಗೂ ಟಿಕ್ ಮಾಡಬೇಡಿ. |
| mr | ग्राहकांची सेवा करता यावी म्हणून तुम्ही त्यांचे नाव आणि बुकिंग पाहता, आणि त्यांचा मोबाईल नंबर फक्त बुकिंग संपेपर्यंत (उशीर झाल्यास कॉल करण्यासाठी). तो फक्त त्यासाठीच वापरा, आणि ॲपबाहेर कॉपी करू नका. | ग्राहकांची सेवा करता यावी म्हणून तुम्ही त्यांचे नाव आणि भेटी पाहता, आणि त्यांचा मोबाईल नंबरही. ऑनलाइन ग्राहकाचा नंबर, बुकिंग पुढे असताना किंवा सुरू असताना, त्यांच्या बुकिंगवर दिसतो, आणि नंतर फक्त सलूनच्या मालकाला, त्यांचे Clozest अकाउंट आहे आणि ते तुमच्या सलूनमध्ये येऊन गेले आहेत तोपर्यंत दिसतो. ऑनलाइन ग्राहकाचा वाढदिवस, त्यांनी जोडला असेल तर, तोही फक्त मालकालाच दिसतो. वॉक-इन ग्राहकाने नंबर दिला तर, तुमच्या सलूनमधील त्यांच्या शेवटच्या भेटीनंतर 12 महिन्यांपर्यंत तो दिसतो. हे फक्त तुमच्या ग्राहकांच्या सेवेसाठीच वापरा, आणि ॲपबाहेर कॉपी करू नका. ग्राहक हो म्हणाले तरच WhatsApp साठी टिक करा, आणि 18 वर्षांखालील कोणासाठीही कधीच नाही. |

### `privacy.json` · `keepClose`

3.2: only the first sentence changes; the rest is the live text.

| Language | Before | After |
|---|---|---|
| en | When a salon is closed, the owner's name, the address, the documents, the photos and video, and the staff's names and photos are removed from Clozest at once. When you delete your account ({tab} → {delete}; an owner closes or hands over the salon first), your name, number and email are removed at once. Your support messages stay on the ticket without your name, number or email after you delete your account. | When a salon is closed, the owner's name, the address, the documents, the photos and video, the staff's names and photos, and walk-ins' numbers and birthdays are removed from Clozest at once. When you delete your account ({tab} → {delete}; an owner closes or hands over the salon first), your name, number and email are removed at once. Your support messages stay on the ticket without your name, number or email after you delete your account. |
| te | సెలూన్ మూసివేసినప్పుడు, యజమాని పేరు, చిరునామా, పత్రాలు, ఫోటోలు, వీడియో, సిబ్బంది పేర్లు, ఫోటోలు వెంటనే Clozest నుండి తొలగిపోతాయి. మీరు మీ అకౌంట్‌ను తొలగించినప్పుడు ({tab} → {delete}; యజమాని ముందు సెలూన్ మూసివేస్తారు లేదా అప్పగిస్తారు), మీ పేరు, నంబర్, ఈమెయిల్ వెంటనే తొలగిపోతాయి. మీరు అకౌంట్ తొలగించిన తర్వాత కూడా, సహాయానికి మీరు పంపిన సందేశాలు టికెట్‌పై ఉంటాయి, కానీ మీ పేరు, నంబర్ లేదా ఈమెయిల్ లేకుండా. | సెలూన్ మూసివేసినప్పుడు, యజమాని పేరు, చిరునామా, పత్రాలు, ఫోటోలు, వీడియో, సిబ్బంది పేర్లు, ఫోటోలు, వాక్-ఇన్ కస్టమర్ల నంబర్లు, పుట్టినరోజులు వెంటనే Clozest నుండి తొలగిపోతాయి. మీరు మీ అకౌంట్‌ను తొలగించినప్పుడు ({tab} → {delete}; యజమాని ముందు సెలూన్ మూసివేస్తారు లేదా అప్పగిస్తారు), మీ పేరు, నంబర్, ఈమెయిల్ వెంటనే తొలగిపోతాయి. మీరు అకౌంట్ తొలగించిన తర్వాత కూడా, సహాయానికి మీరు పంపిన సందేశాలు టికెట్‌పై ఉంటాయి, కానీ మీ పేరు, నంబర్ లేదా ఈమెయిల్ లేకుండా. |
| hi | जब सैलून बंद होता है, मालिक का नाम, पता, दस्तावेज़, फ़ोटो और वीडियो, और स्टाफ़ के नाम व फ़ोटो तुरंत Clozest से हटा दिए जाते हैं। जब आप अपना अकाउंट हटाते हैं ({tab} → {delete}; मालिक पहले सैलून बंद करते हैं या सौंपते हैं), आपका नाम, नंबर और ईमेल तुरंत हटा दिए जाते हैं। अकाउंट हटाने के बाद भी, सहायता को भेजे आपके संदेश टिकट पर रहते हैं, पर आपके नाम, नंबर या ईमेल के बिना। | जब सैलून बंद होता है, मालिक का नाम, पता, दस्तावेज़, फ़ोटो और वीडियो, स्टाफ़ के नाम व फ़ोटो, और वॉक-इन ग्राहकों के नंबर और जन्मदिन तुरंत Clozest से हटा दिए जाते हैं। जब आप अपना अकाउंट हटाते हैं ({tab} → {delete}; मालिक पहले सैलून बंद करते हैं या सौंपते हैं), आपका नाम, नंबर और ईमेल तुरंत हटा दिए जाते हैं। अकाउंट हटाने के बाद भी, सहायता को भेजे आपके संदेश टिकट पर रहते हैं, पर आपके नाम, नंबर या ईमेल के बिना। |
| ta | சலூன் மூடப்படும்போது, உரிமையாளரின் பெயர், முகவரி, ஆவணங்கள், புகைப்படங்கள், வீடியோ, ஊழியர்களின் பெயர்கள், புகைப்படங்கள் உடனே Clozest-லிருந்து நீக்கப்படும். நீங்கள் உங்கள் அக்கவுண்டை நீக்கும்போது ({tab} → {delete}; உரிமையாளர் முதலில் சலூனை மூடுவார் அல்லது ஒப்படைப்பார்), உங்கள் பெயர், நம்பர், ஈமெயில் உடனே நீக்கப்படும். நீங்கள் அக்கவுண்டை நீக்கிய பிறகும், உதவிக்கு நீங்கள் அனுப்பிய செய்திகள் டிக்கெட்டில் இருக்கும், ஆனால் உங்கள் பெயர், நம்பர் அல்லது ஈமெயில் இல்லாமல். | சலூன் மூடப்படும்போது, உரிமையாளரின் பெயர், முகவரி, ஆவணங்கள், புகைப்படங்கள், வீடியோ, ஊழியர்களின் பெயர்கள், புகைப்படங்கள், வாக்-இன் வாடிக்கையாளர்களின் நம்பர்கள், பிறந்தநாட்கள் உடனே Clozest-லிருந்து நீக்கப்படும். நீங்கள் உங்கள் அக்கவுண்டை நீக்கும்போது ({tab} → {delete}; உரிமையாளர் முதலில் சலூனை மூடுவார் அல்லது ஒப்படைப்பார்), உங்கள் பெயர், நம்பர், ஈமெயில் உடனே நீக்கப்படும். நீங்கள் அக்கவுண்டை நீக்கிய பிறகும், உதவிக்கு நீங்கள் அனுப்பிய செய்திகள் டிக்கெட்டில் இருக்கும், ஆனால் உங்கள் பெயர், நம்பர் அல்லது ஈமெயில் இல்லாமல். |
| kn | ಸಲೂನ್ ಮುಚ್ಚಿದಾಗ, ಮಾಲೀಕರ ಹೆಸರು, ವಿಳಾಸ, ದಾಖಲೆಗಳು, ಫೋಟೋ ಮತ್ತು ವೀಡಿಯೊ, ಮತ್ತು ಸಿಬ್ಬಂದಿಯ ಹೆಸರು, ಫೋಟೋಗಳು ತಕ್ಷಣ Clozest ನಿಂದ ತೆಗೆಯಲ್ಪಡುತ್ತವೆ. ನೀವು ನಿಮ್ಮ ಅಕೌಂಟ್ ಅಳಿಸಿದಾಗ ({tab} → {delete}; ಮಾಲೀಕರು ಮೊದಲು ಸಲೂನ್ ಮುಚ್ಚುತ್ತಾರೆ ಅಥವಾ ಹಸ್ತಾಂತರಿಸುತ್ತಾರೆ), ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್ ಮತ್ತು ಇಮೇಲ್ ತಕ್ಷಣ ತೆಗೆಯಲ್ಪಡುತ್ತವೆ. ನೀವು ಅಕೌಂಟ್ ಅಳಿಸಿದ ನಂತರವೂ, ಸಹಾಯಕ್ಕೆ ನೀವು ಕಳುಹಿಸಿದ ಸಂದೇಶಗಳು ಟಿಕೆಟ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ, ಆದರೆ ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್ ಅಥವಾ ಇಮೇಲ್ ಇಲ್ಲದೆ. | ಸಲೂನ್ ಮುಚ್ಚಿದಾಗ, ಮಾಲೀಕರ ಹೆಸರು, ವಿಳಾಸ, ದಾಖಲೆಗಳು, ಫೋಟೋ ಮತ್ತು ವೀಡಿಯೊ, ಸಿಬ್ಬಂದಿಯ ಹೆಸರು, ಫೋಟೋಗಳು, ಮತ್ತು ವಾಕ್-ಇನ್ ಗ್ರಾಹಕರ ನಂಬರ್‌ಗಳು, ಹುಟ್ಟುಹಬ್ಬಗಳು ತಕ್ಷಣ Clozest ನಿಂದ ತೆಗೆಯಲ್ಪಡುತ್ತವೆ. ನೀವು ನಿಮ್ಮ ಅಕೌಂಟ್ ಅಳಿಸಿದಾಗ ({tab} → {delete}; ಮಾಲೀಕರು ಮೊದಲು ಸಲೂನ್ ಮುಚ್ಚುತ್ತಾರೆ ಅಥವಾ ಹಸ್ತಾಂತರಿಸುತ್ತಾರೆ), ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್ ಮತ್ತು ಇಮೇಲ್ ತಕ್ಷಣ ತೆಗೆಯಲ್ಪಡುತ್ತವೆ. ನೀವು ಅಕೌಂಟ್ ಅಳಿಸಿದ ನಂತರವೂ, ಸಹಾಯಕ್ಕೆ ನೀವು ಕಳುಹಿಸಿದ ಸಂದೇಶಗಳು ಟಿಕೆಟ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ, ಆದರೆ ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್ ಅಥವಾ ಇಮೇಲ್ ಇಲ್ಲದೆ. |
| mr | सलून बंद झाल्यावर मालकाचे नाव, पत्ता, दस्तऐवज, फोटो आणि व्हिडिओ, आणि स्टाफची नावे व फोटो लगेच Clozest मधून काढले जातात. तुम्ही तुमचे अकाउंट हटवता ({tab} → {delete}; मालक आधी सलून बंद करतात किंवा सोपवतात) तेव्हा तुमचे नाव, नंबर आणि ईमेल लगेच काढले जातात. तुम्ही अकाउंट हटवल्यानंतरही, मदतीसाठी पाठवलेले तुमचे संदेश टिकिटावर राहतात, पण तुमचे नाव, नंबर किंवा ईमेल न ठेवता. | सलून बंद झाल्यावर मालकाचे नाव, पत्ता, दस्तऐवज, फोटो आणि व्हिडिओ, स्टाफची नावे व फोटो, आणि वॉक-इन ग्राहकांचे नंबर व वाढदिवस लगेच Clozest मधून काढले जातात. तुम्ही तुमचे अकाउंट हटवता ({tab} → {delete}; मालक आधी सलून बंद करतात किंवा सोपवतात) तेव्हा तुमचे नाव, नंबर आणि ईमेल लगेच काढले जातात. तुम्ही अकाउंट हटवल्यानंतरही, मदतीसाठी पाठवलेले तुमचे संदेश टिकिटावर राहतात, पण तुमचे नाव, नंबर किंवा ईमेल न ठेवता. |

### `privacy.json` · `keepLocked` (partner, round 6)

3.2 round 6 (`4aaf2b3`): only the last sentence changes; the first is the live text. The period is worded as on the
partner delete page (6.2, "8 years"), so the two pages agree. Revert note as drafts.md: if "8 years" is not approved,
this key and the delete page's line go back together.

| Language | Before | After |
|---|---|---|
| en | As the law requires (DPDP Rules, rule 8(3)), a locked, encrypted copy of what was removed is kept for one year, out of everyone's reach and used only if the law asks for it; then it is erased. Payment records are kept for as long as tax law requires. | As the law requires (DPDP Rules, rule 8(3)), a locked, encrypted copy of what was removed is kept for one year, out of everyone's reach and used only if the law asks for it; then it is erased. Payment records are kept for 8 years, as tax and company law require, then erased. |
| te | చట్టం ప్రకారం (DPDP నియమాలు, నియమం 8(3)), తొలగించిన దాని లాక్ చేసిన, ఎన్‌క్రిప్ట్ చేసిన ఒక కాపీ ఒక సంవత్సరం ఉంచబడుతుంది, ఎవరికీ అందుబాటులో లేకుండా, చట్టం అడిగితేనే ఉపయోగిస్తారు; తర్వాత దాన్ని తుడిచివేస్తారు. చెల్లింపు రికార్డులు పన్ను చట్టం అడిగినంత కాలం ఉంచబడతాయి. | చట్టం ప్రకారం (DPDP నియమాలు, నియమం 8(3)), తొలగించిన దాని లాక్ చేసిన, ఎన్‌క్రిప్ట్ చేసిన ఒక కాపీ ఒక సంవత్సరం ఉంచబడుతుంది, ఎవరికీ అందుబాటులో లేకుండా, చట్టం అడిగితేనే ఉపయోగిస్తారు; తర్వాత దాన్ని తుడిచివేస్తారు. చెల్లింపు రికార్డులు పన్ను, కంపెనీ చట్టాలు అడిగినట్టు 8 సంవత్సరాలు ఉంచబడతాయి, తర్వాత తుడిచివేస్తారు. |
| hi | कानून के अनुसार (DPDP नियम, नियम 8(3)), जो हटाया गया उसकी एक लॉक की हुई, एन्क्रिप्टेड कॉपी एक साल तक रखी जाती है, किसी की पहुँच से बाहर, और केवल कानून के माँगने पर उपयोग होती है; फिर उसे मिटा दिया जाता है। भुगतान के रिकॉर्ड उतने समय रखे जाते हैं जितना टैक्स कानून माँगता है। | कानून के अनुसार (DPDP नियम, नियम 8(3)), जो हटाया गया उसकी एक लॉक की हुई, एन्क्रिप्टेड कॉपी एक साल तक रखी जाती है, किसी की पहुँच से बाहर, और केवल कानून के माँगने पर उपयोग होती है; फिर उसे मिटा दिया जाता है। भुगतान के रिकॉर्ड 8 साल रखे जाते हैं, जैसा टैक्स और कंपनी कानून माँगता है, फिर मिटा दिए जाते हैं। |
| ta | சட்டப்படி (DPDP விதிகள், விதி 8(3)), நீக்கப்பட்டதன் பூட்டப்பட்ட, குறியாக்கம் செய்யப்பட்ட ஒரு நகல் ஒரு ஆண்டு வைக்கப்படும், யாருக்கும் எட்டாமல், சட்டம் கேட்டால் மட்டும் பயன்படுத்தப்படும்; பிறகு அழிக்கப்படும். கட்டணப் பதிவுகள் வரிச் சட்டம் கேட்கும் காலம் வரை வைக்கப்படும். | சட்டப்படி (DPDP விதிகள், விதி 8(3)), நீக்கப்பட்டதன் பூட்டப்பட்ட, குறியாக்கம் செய்யப்பட்ட ஒரு நகல் ஒரு ஆண்டு வைக்கப்படும், யாருக்கும் எட்டாமல், சட்டம் கேட்டால் மட்டும் பயன்படுத்தப்படும்; பிறகு அழிக்கப்படும். கட்டணப் பதிவுகள் வரி மற்றும் நிறுவனச் சட்டம் கேட்பதுபோல் 8 ஆண்டுகள் வைக்கப்படும், பிறகு அழிக்கப்படும். |
| kn | ಕಾನೂನಿನ ಪ್ರಕಾರ (DPDP ನಿಯಮಗಳು, ನಿಯಮ 8(3)), ತೆಗೆದದ್ದರ ಲಾಕ್ ಮಾಡಿದ, ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿದ ಒಂದು ಪ್ರತಿ ಒಂದು ವರ್ಷ ಇಡಲಾಗುತ್ತದೆ, ಯಾರಿಗೂ ಸಿಗದಂತೆ, ಕಾನೂನು ಕೇಳಿದರೆ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ; ನಂತರ ಅಳಿಸಲಾಗುತ್ತದೆ. ಪಾವತಿ ದಾಖಲೆಗಳನ್ನು ತೆರಿಗೆ ಕಾನೂನು ಕೇಳುವಷ್ಟು ಕಾಲ ಇಡಲಾಗುತ್ತದೆ. | ಕಾನೂನಿನ ಪ್ರಕಾರ (DPDP ನಿಯಮಗಳು, ನಿಯಮ 8(3)), ತೆಗೆದದ್ದರ ಲಾಕ್ ಮಾಡಿದ, ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿದ ಒಂದು ಪ್ರತಿ ಒಂದು ವರ್ಷ ಇಡಲಾಗುತ್ತದೆ, ಯಾರಿಗೂ ಸಿಗದಂತೆ, ಕಾನೂನು ಕೇಳಿದರೆ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ; ನಂತರ ಅಳಿಸಲಾಗುತ್ತದೆ. ಪಾವತಿ ದಾಖಲೆಗಳನ್ನು ತೆರಿಗೆ ಮತ್ತು ಕಂಪನಿ ಕಾನೂನು ಕೇಳುವಂತೆ 8 ವರ್ಷ ಇಡಲಾಗುತ್ತದೆ, ನಂತರ ಅಳಿಸಲಾಗುತ್ತದೆ. |
| mr | कायद्यानुसार (DPDP नियम, नियम 8(3)), जे काढले त्याची एक लॉक केलेली, एन्क्रिप्ट केलेली प्रत एक वर्ष ठेवली जाते, कोणाच्याही आवाक्याबाहेर, आणि फक्त कायद्याने मागितल्यास वापरली जाते; नंतर ती पुसली जाते. पेमेंटच्या नोंदी कर कायदा मागतो तितका काळ ठेवल्या जातात. | कायद्यानुसार (DPDP नियम, नियम 8(3)), जे काढले त्याची एक लॉक केलेली, एन्क्रिप्ट केलेली प्रत एक वर्ष ठेवली जाते, कोणाच्याही आवाक्याबाहेर, आणि फक्त कायद्याने मागितल्यास वापरली जाते; नंतर ती पुसली जाते. पेमेंटच्या नोंदी कर आणि कंपनी कायदा मागतो त्याप्रमाणे 8 वर्षे ठेवल्या जातात, नंतर पुसल्या जातात. |

### `privacy.json` · `ownerSees (new, under collectSalon)`

Round 7 (`9fb6545`): the free trial gives Clozest Pro. Before is the round 5/6 After; only the trial words change.

| Language | Before | After |
|---|---|---|
| en | On Clozest Pro, the owner sees each barber's visits and recorded income. | On Clozest Pro and in the free trial, the owner sees each barber's visits and recorded income. |
| te | Clozest Pro లో, యజమాని ప్రతి బార్బర్ విజిట్‌లు, నమోదైన ఆదాయం చూస్తారు. | Clozest Pro లో, ఫ్రీ ట్రయల్‌లో కూడా, యజమాని ప్రతి బార్బర్ విజిట్‌లు, నమోదైన ఆదాయం చూస్తారు. |
| hi | Clozest Pro पर, मालिक हर बार्बर की विज़िट और दर्ज की गई कमाई देखते हैं। | Clozest Pro पर और फ़्री ट्रायल में, मालिक हर बार्बर की विज़िट और दर्ज की गई कमाई देखते हैं। |
| ta | Clozest Pro-வில், உரிமையாளர் ஒவ்வொரு பார்பரின் வருகைகளையும் பதிவான வருமானத்தையும் பார்க்கிறார். | Clozest Pro-வில் மற்றும் இலவச ட்ரையலில், உரிமையாளர் ஒவ்வொரு பார்பரின் வருகைகளையும் பதிவான வருமானத்தையும் பார்க்கிறார். |
| kn | Clozest Pro ನಲ್ಲಿ, ಮಾಲೀಕರು ಪ್ರತಿ ಬಾರ್ಬರ್‌ನ ಭೇಟಿಗಳು ಮತ್ತು ದಾಖಲಾದ ಆದಾಯವನ್ನು ನೋಡುತ್ತಾರೆ. | Clozest Pro ನಲ್ಲಿ ಮತ್ತು ಉಚಿತ ಟ್ರಯಲ್‌ನಲ್ಲಿ, ಮಾಲೀಕರು ಪ್ರತಿ ಬಾರ್ಬರ್‌ನ ಭೇಟಿಗಳು ಮತ್ತು ದಾಖಲಾದ ಆದಾಯವನ್ನು ನೋಡುತ್ತಾರೆ. |
| mr | Clozest Pro वर, मालक प्रत्येक बार्बरच्या भेटी आणि नोंदवलेली कमाई पाहतात. | Clozest Pro वर आणि फ्री ट्रायलमध्ये, मालक प्रत्येक बार्बरच्या भेटी आणि नोंदवलेली कमाई पाहतात. |

### `privacy.json` · `shareWhatsApp`

3.2: only the part before the colon changes.

| Language | Before | After |
|---|---|---|
| en | Meta (WhatsApp), when you message us there: your number, your WhatsApp name, what you send us and our replies pass through Meta and our WhatsApp provider (360dialog). The chats are also kept in the WhatsApp Business app on our support phone. Meta may process them outside India. | Meta (WhatsApp), when you message us there, and when we send your customers' reminders and birthday wishes for your salon: your number, your WhatsApp name, what you send us and our replies pass through Meta and our WhatsApp provider (360dialog). The chats are also kept in the WhatsApp Business app on our support phone. Meta may process them outside India. |
| te | మీరు WhatsApp ద్వారా మాకు సందేశం పంపినప్పుడు Meta (WhatsApp): మీ నంబర్, మీ WhatsApp పేరు, మీరు మాకు పంపేవి మరియు మా జవాబులు Meta సంస్థ, మా WhatsApp సేవా సంస్థ (360dialog) ద్వారా వెళ్తాయి. ఈ చాట్‌లు మా సహాయ ఫోన్‌లోని WhatsApp Business యాప్‌లో కూడా ఉంచబడతాయి. Meta సంస్థ వీటిని భారతదేశం బయట ప్రాసెస్ చేయవచ్చు. | మీరు WhatsApp ద్వారా మాకు సందేశం పంపినప్పుడు, మరియు మీ సెలూన్ తరఫున మీ కస్టమర్లకు మేము రిమైండర్లు, పుట్టినరోజు శుభాకాంక్షలు పంపినప్పుడు Meta (WhatsApp): మీ నంబర్, మీ WhatsApp పేరు, మీరు మాకు పంపేవి మరియు మా జవాబులు Meta సంస్థ, మా WhatsApp సేవా సంస్థ (360dialog) ద్వారా వెళ్తాయి. ఈ చాట్‌లు మా సహాయ ఫోన్‌లోని WhatsApp Business యాప్‌లో కూడా ఉంచబడతాయి. Meta సంస్థ వీటిని భారతదేశం బయట ప్రాసెస్ చేయవచ్చు. |
| hi | Meta (WhatsApp), जब आप हमें वहाँ संदेश भेजते हैं: आपका नंबर, आपका WhatsApp नाम, आप जो हमें भेजते हैं और हमारे जवाब Meta कंपनी और हमारी WhatsApp सेवा देने वाली कंपनी (360dialog) से होकर जाते हैं। ये चैट हमारे सहायता फ़ोन के WhatsApp Business ऐप में भी रखी जाती हैं। Meta कंपनी इन्हें भारत के बाहर प्रोसेस कर सकती है। | Meta (WhatsApp), जब आप हमें वहाँ संदेश भेजते हैं, और जब हम आपके सैलून की ओर से आपके ग्राहकों को रिमाइंडर और जन्मदिन की शुभकामनाएँ भेजते हैं: आपका नंबर, आपका WhatsApp नाम, आप जो हमें भेजते हैं और हमारे जवाब Meta कंपनी और हमारी WhatsApp सेवा देने वाली कंपनी (360dialog) से होकर जाते हैं। ये चैट हमारे सहायता फ़ोन के WhatsApp Business ऐप में भी रखी जाती हैं। Meta कंपनी इन्हें भारत के बाहर प्रोसेस कर सकती है। |
| ta | நீங்கள் WhatsApp மூலம் எங்களுக்குச் செய்தி அனுப்பும்போது Meta (WhatsApp): உங்கள் நம்பர், உங்கள் WhatsApp பெயர், நீங்கள் எங்களுக்கு அனுப்புபவை மற்றும் எங்கள் பதில்கள் Meta நிறுவனம், எங்கள் WhatsApp சேவை நிறுவனம் (360dialog) வழியாகச் செல்கின்றன. இந்த உரையாடல்கள் எங்கள் உதவி போனில் உள்ள WhatsApp Business ஆப்பிலும் வைக்கப்படுகின்றன. Meta நிறுவனம் இவற்றை இந்தியாவுக்கு வெளியே செயலாக்கலாம். | நீங்கள் WhatsApp மூலம் எங்களுக்குச் செய்தி அனுப்பும்போதும், உங்கள் சலூனுக்காக உங்கள் வாடிக்கையாளர்களுக்கு நினைவூட்டல்களும் பிறந்தநாள் வாழ்த்துகளும் நாங்கள் அனுப்பும்போதும் Meta (WhatsApp): உங்கள் நம்பர், உங்கள் WhatsApp பெயர், நீங்கள் எங்களுக்கு அனுப்புபவை மற்றும் எங்கள் பதில்கள் Meta நிறுவனம், எங்கள் WhatsApp சேவை நிறுவனம் (360dialog) வழியாகச் செல்கின்றன. இந்த உரையாடல்கள் எங்கள் உதவி போனில் உள்ள WhatsApp Business ஆப்பிலும் வைக்கப்படுகின்றன. Meta நிறுவனம் இவற்றை இந்தியாவுக்கு வெளியே செயலாக்கலாம். |
| kn | ನೀವು WhatsApp ಮೂಲಕ ನಮಗೆ ಸಂದೇಶ ಕಳುಹಿಸಿದಾಗ Meta (WhatsApp): ನಿಮ್ಮ ನಂಬರ್, ನಿಮ್ಮ WhatsApp ಹೆಸರು, ನೀವು ನಮಗೆ ಕಳುಹಿಸುವವು ಮತ್ತು ನಮ್ಮ ಉತ್ತರಗಳು Meta ಸಂಸ್ಥೆ ಮತ್ತು ನಮ್ಮ WhatsApp ಸೇವಾ ಸಂಸ್ಥೆ (360dialog) ಮೂಲಕ ಹೋಗುತ್ತವೆ. ಈ ಚಾಟ್‌ಗಳನ್ನು ನಮ್ಮ ಸಹಾಯ ಫೋನ್‌ನಲ್ಲಿರುವ WhatsApp Business ಆ್ಯಪ್‌ನಲ್ಲೂ ಇಡಲಾಗುತ್ತದೆ. Meta ಸಂಸ್ಥೆ ಇವುಗಳನ್ನು ಭಾರತದ ಹೊರಗೆ ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಬಹುದು. | ನೀವು WhatsApp ಮೂಲಕ ನಮಗೆ ಸಂದೇಶ ಕಳುಹಿಸಿದಾಗ, ಮತ್ತು ನಿಮ್ಮ ಸಲೂನ್ ಪರವಾಗಿ ನಿಮ್ಮ ಗ್ರಾಹಕರಿಗೆ ನಾವು ರಿಮೈಂಡರ್‌ಗಳು ಮತ್ತು ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳನ್ನು ಕಳುಹಿಸಿದಾಗ Meta (WhatsApp): ನಿಮ್ಮ ನಂಬರ್, ನಿಮ್ಮ WhatsApp ಹೆಸರು, ನೀವು ನಮಗೆ ಕಳುಹಿಸುವವು ಮತ್ತು ನಮ್ಮ ಉತ್ತರಗಳು Meta ಸಂಸ್ಥೆ ಮತ್ತು ನಮ್ಮ WhatsApp ಸೇವಾ ಸಂಸ್ಥೆ (360dialog) ಮೂಲಕ ಹೋಗುತ್ತವೆ. ಈ ಚಾಟ್‌ಗಳನ್ನು ನಮ್ಮ ಸಹಾಯ ಫೋನ್‌ನಲ್ಲಿರುವ WhatsApp Business ಆ್ಯಪ್‌ನಲ್ಲೂ ಇಡಲಾಗುತ್ತದೆ. Meta ಸಂಸ್ಥೆ ಇವುಗಳನ್ನು ಭಾರತದ ಹೊರಗೆ ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಬಹುದು. |
| mr | तुम्ही WhatsApp वरून आम्हाला संदेश पाठवता तेव्हा Meta (WhatsApp): तुमचा नंबर, तुमचे WhatsApp नाव, तुम्ही आम्हाला पाठवता ते आणि आमची उत्तरे Meta कंपनी आणि आमची WhatsApp सेवा देणारी कंपनी (360dialog) यांच्यामार्फत जातात. हे चॅट आमच्या मदत फोनवरील WhatsApp Business ॲपमध्येही ठेवले जातात. Meta कंपनी ते भारताबाहेर प्रोसेस करू शकते. | तुम्ही WhatsApp वरून आम्हाला संदेश पाठवता तेव्हा, आणि तुमच्या सलूनतर्फे आम्ही तुमच्या ग्राहकांना रिमाइंडर व वाढदिवसाच्या शुभेच्छा पाठवतो तेव्हा Meta (WhatsApp): तुमचा नंबर, तुमचे WhatsApp नाव, तुम्ही आम्हाला पाठवता ते आणि आमची उत्तरे Meta कंपनी आणि आमची WhatsApp सेवा देणारी कंपनी (360dialog) यांच्यामार्फत जातात. हे चॅट आमच्या मदत फोनवरील WhatsApp Business ॲपमध्येही ठेवले जातात. Meta कंपनी ते भारताबाहेर प्रोसेस करू शकते. |

### `auth.json` · `agreePoint2`

3.2: the first sentence stays.

| Language | Before | After |
|---|---|---|
| en | Customers see your salon's public details, never your phone, email or documents. You see a customer's number only until their booking is over. | Customers see your salon's public details, never your phone, email or documents. You see the number of a customer who books you, or of a walk-in who gives it to you. |
| te | కస్టమర్లు మీ సెలూన్ పబ్లిక్ వివరాలు చూస్తారు, మీ ఫోన్, ఈమెయిల్ లేదా పత్రాలు ఎప్పుడూ కాదు. కస్టమర్ నంబర్ వారి బుకింగ్ పూర్తయ్యే వరకు మాత్రమే మీకు కనిపిస్తుంది. | కస్టమర్లు మీ సెలూన్ పబ్లిక్ వివరాలు చూస్తారు, మీ ఫోన్, ఈమెయిల్ లేదా పత్రాలు ఎప్పుడూ కాదు. మిమ్మల్ని బుక్ చేసిన కస్టమర్ నంబర్, లేదా నంబర్ ఇచ్చిన వాక్-ఇన్ కస్టమర్ నంబర్ మీకు కనిపిస్తుంది. |
| hi | ग्राहक आपके सैलून की सार्वजनिक जानकारी देखते हैं, आपका फ़ोन, ईमेल या दस्तावेज़ कभी नहीं। आप ग्राहक का नंबर केवल उसकी बुकिंग ख़त्म होने तक देखते हैं। | ग्राहक आपके सैलून की सार्वजनिक जानकारी देखते हैं, आपका फ़ोन, ईमेल या दस्तावेज़ कभी नहीं। आपको उस ग्राहक का नंबर दिखता है जो आपके यहाँ बुक करे, या उस वॉक-इन ग्राहक का जो आपको अपना नंबर दे। |
| ta | வாடிக்கையாளர்கள் உங்கள் சலூனின் பொது விவரங்களைப் பார்க்கிறார்கள், உங்கள் போன், ஈமெயில் அல்லது ஆவணங்களை ஒருபோதும் இல்லை. வாடிக்கையாளரின் நம்பர் அவர்களின் புக்கிங் முடியும் வரை மட்டுமே உங்களுக்குத் தெரியும். | வாடிக்கையாளர்கள் உங்கள் சலூனின் பொது விவரங்களைப் பார்க்கிறார்கள், உங்கள் போன், ஈமெயில் அல்லது ஆவணங்களை ஒருபோதும் இல்லை. உங்களிடம் புக் செய்யும் வாடிக்கையாளரின் நம்பரும், நம்பர் கொடுக்கும் வாக்-இன் வாடிக்கையாளரின் நம்பரும் உங்களுக்குத் தெரியும். |
| kn | ಗ್ರಾಹಕರು ನಿಮ್ಮ ಸಲೂನಿನ ಸಾರ್ವಜನಿಕ ವಿವರಗಳನ್ನು ನೋಡುತ್ತಾರೆ, ನಿಮ್ಮ ಫೋನ್, ಇಮೇಲ್ ಅಥವಾ ದಾಖಲೆಗಳನ್ನು ಎಂದಿಗೂ ಇಲ್ಲ. ಗ್ರಾಹಕರ ನಂಬರ್ ಅವರ ಬುಕಿಂಗ್ ಮುಗಿಯುವವರೆಗೆ ಮಾತ್ರ ನಿಮಗೆ ಕಾಣುತ್ತದೆ. | ಗ್ರಾಹಕರು ನಿಮ್ಮ ಸಲೂನಿನ ಸಾರ್ವಜನಿಕ ವಿವರಗಳನ್ನು ನೋಡುತ್ತಾರೆ, ನಿಮ್ಮ ಫೋನ್, ಇಮೇಲ್ ಅಥವಾ ದಾಖಲೆಗಳನ್ನು ಎಂದಿಗೂ ಇಲ್ಲ. ನಿಮ್ಮನ್ನು ಬುಕ್ ಮಾಡುವ ಗ್ರಾಹಕರ ನಂಬರ್, ಅಥವಾ ನಂಬರ್ ಕೊಡುವ ವಾಕ್-ಇನ್ ಗ್ರಾಹಕರ ನಂಬರ್ ನಿಮಗೆ ಕಾಣುತ್ತದೆ. |
| mr | ग्राहक तुमच्या सलूनची सार्वजनिक माहिती पाहतात, तुमचा फोन, ईमेल किंवा दस्तऐवज कधीही नाही. तुम्हाला ग्राहकाचा नंबर फक्त त्याचे बुकिंग संपेपर्यंत दिसतो. | ग्राहक तुमच्या सलूनची सार्वजनिक माहिती पाहतात, तुमचा फोन, ईमेल किंवा दस्तऐवज कधीही नाही. तुमच्याकडे बुक करणाऱ्या ग्राहकाचा, किंवा नंबर देणाऱ्या वॉक-इन ग्राहकाचा नंबर तुम्हाला दिसतो. |

### `day.json` · `walkInWaOk (replaces walkInWhatsappOk)`

3.2: taken from design/plan-features 7479d12 design/features/strings, so the design and the policy are one text.

| Language | Before | After |
|---|---|---|
| en | Customer is OK with WhatsApp reminders from Clozest for this salon | Customer is 18 or older and OK with WhatsApp messages from Clozest for this salon: visit reminders and birthday wishes. Reply STOP to stop. |
| te | ఈ సెలూన్ కోసం Clozest నుంచి WhatsApp రిమైండర్లు రావడానికి కస్టమర్ సరే అన్నారు | కస్టమర్ వయసు 18 ఏళ్లు లేదా అంతకంటే ఎక్కువ, ఈ సెలూన్ కోసం Clozest నుంచి WhatsApp మెసేజ్‌లు రావడానికి వాళ్లు సరే అన్నారు: విజిట్ రిమైండర్లు, పుట్టినరోజు శుభాకాంక్షలు. ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | ग्राहक इस सैलून के लिए Clozest से WhatsApp रिमाइंडर लेने को तैयार है | ग्राहक 18 साल या उससे बड़ा है और इस सैलून के लिए Clozest से WhatsApp मैसेज लेने को तैयार है: विज़िट रिमाइंडर और जन्मदिन की शुभकामनाएँ। रोकने के लिए STOP लिखकर जवाब दें। |
| ta | இந்த சலூனுக்காக Clozest-இலிருந்து WhatsApp ரிமைண்டர்கள் வர கஸ்டமருக்கு சம்மதம் | கஸ்டமருக்கு 18 வயது அல்லது அதற்கு மேல், இந்த சலூனுக்காக Clozest-இலிருந்து WhatsApp மெசேஜ்கள் வர சம்மதம்: வருகை ரிமைண்டர்கள், பிறந்தநாள் வாழ்த்துகள். நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | ಈ ಸಲೂನ್‌ಗಾಗಿ Clozest ನಿಂದ WhatsApp ರಿಮೈಂಡರ್‌ಗಳು ಬರಲು ಗ್ರಾಹಕರಿಗೆ ಒಪ್ಪಿಗೆ ಇದೆ | ಗ್ರಾಹಕರಿಗೆ 18 ವರ್ಷ ಅಥವಾ ಅದಕ್ಕಿಂತ ಹೆಚ್ಚು, ಮತ್ತು ಈ ಸಲೂನ್‌ಗಾಗಿ Clozest ನಿಂದ WhatsApp ಮೆಸೇಜ್‌ಗಳು ಬರಲು ಒಪ್ಪಿಗೆ ಇದೆ: ಭೇಟಿಯ ರಿಮೈಂಡರ್‌ಗಳು, ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು. ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | या सलूनसाठी Clozest कडून WhatsApp रिमाइंडर येणं ग्राहकाला चालेल | ग्राहकाचे वय 18 किंवा त्याहून जास्त आहे, आणि या सलूनसाठी Clozest कडून WhatsApp मेसेज येणं त्यांना चालेल: भेटीचे रिमाइंडर आणि वाढदिवसाच्या शुभेच्छा. थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `day.json` · `walkInWaHint (replaces walkInWhatsappHint)`

3.2: taken from design/plan-features 7479d12 design/features/strings, so the design and the policy are one text.

| Language | Before | After |
|---|---|---|
| en | Ask them first. Tick only if they say yes. Reminders start later. | Show or read this to the customer. Tick only if they say yes. Never tick for anyone under 18. |
| te | ముందు వాళ్లని అడగండి. సరే అంటేనే టిక్ చేయండి. రిమైండర్లు తర్వాత మొదలవుతాయి. | ఇది కస్టమర్‌కి చూపించండి లేదా చదివి వినిపించండి. సరే అంటేనే టిక్ చేయండి. 18 ఏళ్ల లోపు వాళ్లకి ఎప్పుడూ టిక్ చేయవద్దు. |
| hi | पहले उनसे पूछें। हाँ कहें तभी टिक करें। रिमाइंडर बाद में शुरू होंगे। | यह ग्राहक को दिखाएँ या पढ़कर सुनाएँ। हाँ कहें तभी टिक करें। 18 साल से छोटे किसी के लिए कभी टिक न करें। |
| ta | முதலில் அவர்களிடம் கேளுங்கள். சரி என்றால் மட்டும் டிக் செய்யுங்கள். ரிமைண்டர்கள் பின்னர் தொடங்கும். | இதைக் கஸ்டமரிடம் காட்டுங்கள் அல்லது படித்துச் சொல்லுங்கள். சரி என்றால் மட்டும் டிக் செய்யுங்கள். 18 வயதுக்குக் குறைவானவர்களுக்கு ஒருபோதும் டிக் செய்யாதீர்கள். |
| kn | ಮೊದಲು ಅವರನ್ನು ಕೇಳಿ. ಸರಿ ಅಂದರೆ ಮಾತ್ರ ಟಿಕ್ ಮಾಡಿ. ರಿಮೈಂಡರ್‌ಗಳು ನಂತರ ಶುರುವಾಗುತ್ತವೆ. | ಇದನ್ನು ಗ್ರಾಹಕರಿಗೆ ತೋರಿಸಿ ಅಥವಾ ಓದಿ ಹೇಳಿ. ಸರಿ ಅಂದರೆ ಮಾತ್ರ ಟಿಕ್ ಮಾಡಿ. 18 ವರ್ಷದೊಳಗಿನ ಯಾರಿಗೂ ಎಂದಿಗೂ ಟಿಕ್ ಮಾಡಬೇಡಿ. |
| mr | आधी त्यांना विचारा. हो म्हणाले तरच टिक करा. रिमाइंडर नंतर सुरू होतील. | हे ग्राहकाला दाखवा किंवा वाचून दाखवा. हो म्हणाले तरच टिक करा. 18 वर्षांखालील कोणासाठीही कधीच टिक करू नका. |

### `day.json` · `walkInBirthday (new)`

Round 8 (Lakshmi, 18 Dec): month first, as the picker (partner `lakshmi/round8-b2` `5d59c63`, customer `lakshmi/round8-b2` `4f66aa4`).

3.2: taken from design/plan-features 7479d12 design/features/strings, so the design and the policy are one text.

| Language | Before | After |
|---|---|---|
| en | — | Birthday (month and day, optional) |
| te | — | పుట్టినరోజు (నెల, తేదీ; ఇష్టమైతేనే) |
| hi | — | जन्मदिन (महीना और तारीख़, चाहें तो) |
| ta | — | பிறந்தநாள் (மாதம், தேதி; விருப்பப்பட்டால்) |
| kn | — | ಹುಟ್ಟುಹಬ್ಬ (ತಿಂಗಳು ಮತ್ತು ದಿನಾಂಕ, ಬೇಕಿದ್ದರೆ ಮಾತ್ರ) |
| mr | — | वाढदिवस (महिना आणि तारीख, ऐच्छिक) |

## WhatsApp (backend template)

### `first message to a number` · `first-message line`

3.2 (round 5, Aman): the line added to the first message; START moves to the reply to STOP (T5). Each language has its own fixed privacy link (`lang=te` …); `<br>` marks the line breaks, and each link ends its line.

| Language | Before | After |
|---|---|---|
| en | — | You get this because you said yes at {salon}.<br>See {salon} on Clozest: clozest.in/?from={salonCode}<br>Privacy: clozest.in/privacy?lang={lang}#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| te | — | మీరు {salon} లో సరే అన్నందుకు ఇది వస్తోంది.<br>Clozest లో {salon} చూడండి: clozest.in/?from={salonCode}<br>ప్రైవసీ: clozest.in/privacy?lang=te#walk-in<br>Clozest నుంచి వచ్చే అన్ని WhatsApp మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | आपको यह इसलिए मिल रहा है क्योंकि आपने {salon} पर हाँ कहा था।<br>Clozest पर {salon} देखें: clozest.in/?from={salonCode}<br>प्राइवेसी: clozest.in/privacy?lang=hi#walk-in<br>Clozest के सारे WhatsApp मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | {salon}-இல் நீங்கள் சரி சொன்னதால் இது வருகிறது.<br>Clozest-இல் {salon}-ஐப் பாருங்கள்: clozest.in/?from={salonCode}<br>பிரைவசி: clozest.in/privacy?lang=ta#walk-in<br>Clozest-இலிருந்து வரும் எல்லா WhatsApp மெசேஜ்களையும் நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | ನೀವು {salon} ನಲ್ಲಿ ಸರಿ ಅಂದಿದ್ದರಿಂದ ಇದು ಬರುತ್ತಿದೆ.<br>Clozest ನಲ್ಲಿ {salon} ನೋಡಿ: clozest.in/?from={salonCode}<br>ಪ್ರೈವಸಿ: clozest.in/privacy?lang=kn#walk-in<br>Clozest ನಿಂದ ಬರುವ ಎಲ್ಲಾ WhatsApp ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | तुम्ही {salon} मध्ये हो म्हणालात म्हणून हे येत आहे.<br>Clozest वर {salon} पाहा: clozest.in/?from={salonCode}<br>प्रायव्हसी: clozest.in/privacy?lang=mr#walk-in<br>Clozest कडून येणारे सगळे WhatsApp मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |


## Partner app, round 8 (Lakshmi, 18 Dec)

drafts.md §10.2. Before is partner `feat/grow-pro-app` `41d3941`, After is `lakshmi/round8` `ce4b121`, both copied from the files. The `…App` Play lines are the same words ending at “…in the Play Store.” (drafts.md §10.2's note); `plans.errNeedsPayment` was still English in the five languages, so it is here too.

### `subscription.json` · `approveOnce`

| Language | Before | After |
|---|---|---|
| en | Approve once with your UPI PIN. Razorpay takes ₹5 to check your AutoPay and gives it back automatically. Your first ₹{price} is on {day}, then every month. | Approve once with your UPI PIN. Razorpay takes ₹5 to check your AutoPay and gives it back automatically. Your first ₹{price} is on {day}, then every month. |
| te | మీ UPI PINతో ఒకసారి అప్రూవ్ చేయండి. ఈరోజు ఏమీ కట్ అవదు: మొదటి ₹{price} {day} న, ఆ తర్వాత ప్రతి నెలా. | మీ UPI PINతో ఒకసారి అప్రూవ్ చేయండి. మీ AutoPay చెక్ చేయడానికి Razorpay ₹5 తీసుకుని, ఆటోమేటిక్‌గా తిరిగి ఇచ్చేస్తుంది. మొదటి ₹{price} {day} న, ఆ తర్వాత ప్రతి నెలా. |
| hi | अपने UPI PIN से एक बार मंज़ूरी दें। आज कुछ नहीं कटेगा: पहले ₹{price} {day} को कटेंगे, फिर हर महीने। | अपने UPI PIN से एक बार मंज़ूरी दें। आपका AutoPay जाँचने के लिए Razorpay ₹5 लेता है और अपने-आप लौटा देता है। पहले ₹{price} {day} को कटेंगे, फिर हर महीने। |
| ta | உங்கள் UPI PIN மூலம் ஒரு முறை அப்ரூவ் செய்யுங்கள். இன்று எதுவும் எடுக்கப்படாது: முதல் ₹{price} {day} அன்று, பிறகு ஒவ்வொரு மாதமும். | உங்கள் UPI PIN மூலம் ஒரு முறை அப்ரூவ் செய்யுங்கள். உங்கள் AutoPay-ஐ செக் செய்ய Razorpay ₹5 எடுத்து, தானாகவே திருப்பித் தந்துவிடும். முதல் ₹{price} {day} அன்று, பிறகு ஒவ்வொரு மாதமும். |
| kn | ನಿಮ್ಮ UPI PIN ಹಾಕಿ ಒಂದು ಸಲ ಒಪ್ಪಿಗೆ ಕೊಡಿ. ಇಂದು ಏನೂ ಕಟ್ ಆಗುವುದಿಲ್ಲ: ಮೊದಲ ₹{price} {day} ರಂದು, ನಂತರ ಪ್ರತಿ ತಿಂಗಳು. | ನಿಮ್ಮ UPI PIN ಹಾಕಿ ಒಂದು ಸಲ ಒಪ್ಪಿಗೆ ಕೊಡಿ. ನಿಮ್ಮ AutoPay ಚೆಕ್ ಮಾಡಲು Razorpay ₹5 ತೆಗೆದುಕೊಂಡು, ತಾನಾಗಿಯೇ ವಾಪಸ್ ಕೊಡುತ್ತದೆ. ಮೊದಲ ₹{price} {day} ರಂದು, ನಂತರ ಪ್ರತಿ ತಿಂಗಳು. |
| mr | तुमच्या UPI PIN ने एकदा मंजुरी द्या. आज काहीही कापले जात नाही: पहिले ₹{price} {day} ला, नंतर दर महिन्याला. | तुमच्या UPI PIN ने एकदा मंजुरी द्या. तुमचे AutoPay तपासण्यासाठी Razorpay ₹5 घेते आणि आपोआप परत करते. पहिले ₹{price} {day} ला, नंतर दर महिन्याला. |

### `subscription.json` · `autoPayOnFirst`

| Language | Before | After |
|---|---|---|
| en | AutoPay is on. The ₹5 Razorpay took to check it comes back to you automatically. Your first ₹{price} is on {day}, then each month. | AutoPay is on. The ₹5 Razorpay took to check it comes back to you automatically. Your first ₹{price} is on {day}, then each month. |
| te | AutoPay ఆన్‌లో ఉంది. ఈరోజు ఏమీ కట్ అవదు; మొదటి ₹{price} {day} న, ఆ తర్వాత ప్రతి నెలా. | AutoPay ఆన్‌లో ఉంది. చెక్ చేయడానికి Razorpay తీసుకున్న ₹5 మీకు ఆటోమేటిక్‌గా తిరిగి వస్తాయి. మొదటి ₹{price} {day} న, ఆ తర్వాత ప్రతి నెలా. |
| hi | AutoPay चालू है। आज कुछ नहीं कटेगा; पहले ₹{price} {day} को कटेंगे, फिर हर महीने। | AutoPay चालू है। जाँच के लिए Razorpay ने जो ₹5 लिए थे, वे आपको अपने-आप वापस मिल जाएँगे। पहले ₹{price} {day} को कटेंगे, फिर हर महीने। |
| ta | AutoPay ஆன் ஆகிவிட்டது. இன்று எதுவும் எடுக்கப்படாது; முதல் ₹{price} {day} அன்று, பிறகு ஒவ்வொரு மாதமும். | AutoPay ஆன் ஆகிவிட்டது. செக் செய்ய Razorpay எடுத்த ₹5 தானாகவே உங்களுக்குத் திரும்ப வரும். முதல் ₹{price} {day} அன்று, பிறகு ஒவ்வொரு மாதமும். |
| kn | AutoPay ಆನ್ ಇದೆ. ಇಂದು ಏನೂ ಕಟ್ ಆಗುವುದಿಲ್ಲ; ಮೊದಲ ₹{price} {day} ರಂದು, ನಂತರ ಪ್ರತಿ ತಿಂಗಳು. | AutoPay ಆನ್ ಇದೆ. ಚೆಕ್ ಮಾಡಲು Razorpay ತೆಗೆದುಕೊಂಡ ₹5 ನಿಮಗೆ ತಾನಾಗಿಯೇ ವಾಪಸ್ ಬರುತ್ತದೆ. ಮೊದಲ ₹{price} {day} ರಂದು, ನಂತರ ಪ್ರತಿ ತಿಂಗಳು. |
| mr | AutoPay चालू आहे. आज काहीही कापले जात नाही; पहिले ₹{price} {day} ला, नंतर दर महिन्याला. | AutoPay चालू आहे. तपासण्यासाठी Razorpay ने घेतलेले ₹5 तुम्हाला आपोआप परत मिळतात. पहिले ₹{price} {day} ला, नंतर दर महिन्याला. |

### `subscription.json` · `bannerTrialEnds`

| Language | Before | After |
|---|---|---|
| en | Your free trial ends on {day}. Set up AutoPay (₹{price} a month, first taken on {day}) so customers can keep booking you. | Your free trial ends on {day}. Set up AutoPay (₹{price} a month, first taken on {day}) so customers can keep booking you. |
| te | మీ ఫ్రీ ట్రయల్ {day} న అయిపోతుంది. కస్టమర్లు మీ దగ్గర బుక్ చేస్తూ ఉండాలంటే AutoPay సెట్ చేయండి (నెలకు ₹{price}, అప్పటి వరకు ఏమీ కట్ అవదు). | మీ ఫ్రీ ట్రయల్ {day} న అయిపోతుంది. కస్టమర్లు మీ దగ్గర బుక్ చేస్తూ ఉండాలంటే AutoPay సెట్ చేయండి (నెలకు ₹{price}, మొదటిసారి {day} న కట్ అవుతుంది). |
| hi | आपका फ़्री ट्रायल {day} को ख़त्म हो रहा है। AutoPay चालू कर लें (₹{price} महीना, उससे पहले कुछ नहीं कटेगा) ताकि ग्राहक आपके यहाँ बुकिंग करते रहें। | आपका फ़्री ट्रायल {day} को ख़त्म हो रहा है। AutoPay चालू कर लें (₹{price} महीना, पहली बार {day} को कटेगा) ताकि ग्राहक आपके यहाँ बुकिंग करते रहें। |
| ta | உங்கள் இலவச ட்ரையல் {day} அன்று முடிகிறது. கஸ்டமர்கள் தொடர்ந்து புக் செய்ய AutoPay அமையுங்கள் (மாதம் ₹{price}; அதுவரை எதுவும் எடுக்கப்படாது). | உங்கள் இலவச ட்ரையல் {day} அன்று முடிகிறது. கஸ்டமர்கள் தொடர்ந்து புக் செய்ய AutoPay அமையுங்கள் (மாதம் ₹{price}; முதல் முறை {day} அன்று எடுக்கப்படும்). |
| kn | ನಿಮ್ಮ ಉಚಿತ ಟ್ರಯಲ್ {day} ರಂದು ಮುಗಿಯುತ್ತದೆ. ಗ್ರಾಹಕರು ಬುಕ್ ಮಾಡುತ್ತಿರಲು AutoPay ಸೆಟ್ ಮಾಡಿ (ತಿಂಗಳಿಗೆ ₹{price}, ಅದಕ್ಕೆ ಮುಂಚೆ ಏನೂ ಕಟ್ ಆಗುವುದಿಲ್ಲ). | ನಿಮ್ಮ ಉಚಿತ ಟ್ರಯಲ್ {day} ರಂದು ಮುಗಿಯುತ್ತದೆ. ಗ್ರಾಹಕರು ಬುಕ್ ಮಾಡುತ್ತಿರಲು AutoPay ಸೆಟ್ ಮಾಡಿ (ತಿಂಗಳಿಗೆ ₹{price}, ಮೊದಲ ಸಲ {day} ರಂದು ಕಟ್ ಆಗುತ್ತದೆ). |
| mr | तुमची फ्री ट्रायल {day} ला संपते. ग्राहकांना तुमच्याकडे बुकिंग करत राहता यावे म्हणून AutoPay सुरू करा (महिन्याला ₹{price}, त्याआधी काहीही कापले जात नाही). | तुमची फ्री ट्रायल {day} ला संपते. ग्राहकांना तुमच्याकडे बुकिंग करत राहता यावे म्हणून AutoPay सुरू करा (महिन्याला ₹{price}, पहिल्यांदा {day} ला कापले जातील). |

### `subscription.json` · `bannerPaidEnds`

| Language | Before | After |
|---|---|---|
| en | Your paid month ends on {day}. Set up AutoPay (₹{price} a month, first taken on {day}) so customers can keep booking you. | Your paid month ends on {day}. Set up AutoPay (₹{price} a month, first taken on {day}) so customers can keep booking you. |
| te | మీరు డబ్బు కట్టిన నెల {day} న అయిపోతుంది. కస్టమర్లు మీ దగ్గర బుక్ చేస్తూ ఉండాలంటే AutoPay సెట్ చేయండి (నెలకు ₹{price}, అప్పటి వరకు ఏమీ కట్ అవదు). | మీరు డబ్బు కట్టిన నెల {day} న అయిపోతుంది. కస్టమర్లు మీ దగ్గర బుక్ చేస్తూ ఉండాలంటే AutoPay సెట్ చేయండి (నెలకు ₹{price}, మొదటిసారి {day} న కట్ అవుతుంది). |
| hi | आपका पेमेंट वाला महीना {day} को ख़त्म हो रहा है। AutoPay चालू कर लें (₹{price} महीना, उससे पहले कुछ नहीं कटेगा) ताकि ग्राहक आपके यहाँ बुकिंग करते रहें। | आपका पेमेंट वाला महीना {day} को ख़त्म हो रहा है। AutoPay चालू कर लें (₹{price} महीना, पहली बार {day} को कटेगा) ताकि ग्राहक आपके यहाँ बुकिंग करते रहें। |
| ta | நீங்கள் பணம் கட்டிய மாதம் {day} அன்று முடிகிறது. கஸ்டமர்கள் தொடர்ந்து புக் செய்ய AutoPay அமையுங்கள் (மாதம் ₹{price}; அதுவரை எதுவும் எடுக்கப்படாது). | நீங்கள் பணம் கட்டிய மாதம் {day} அன்று முடிகிறது. கஸ்டமர்கள் தொடர்ந்து புக் செய்ய AutoPay அமையுங்கள் (மாதம் ₹{price}; முதல் முறை {day} அன்று எடுக்கப்படும்). |
| kn | ನೀವು ಹಣ ಕಟ್ಟಿದ ತಿಂಗಳು {day} ರಂದು ಮುಗಿಯುತ್ತದೆ. ಗ್ರಾಹಕರು ಬುಕ್ ಮಾಡುತ್ತಿರಲು AutoPay ಸೆಟ್ ಮಾಡಿ (ತಿಂಗಳಿಗೆ ₹{price}, ಅದಕ್ಕೆ ಮುಂಚೆ ಏನೂ ಕಟ್ ಆಗುವುದಿಲ್ಲ). | ನೀವು ಹಣ ಕಟ್ಟಿದ ತಿಂಗಳು {day} ರಂದು ಮುಗಿಯುತ್ತದೆ. ಗ್ರಾಹಕರು ಬುಕ್ ಮಾಡುತ್ತಿರಲು AutoPay ಸೆಟ್ ಮಾಡಿ (ತಿಂಗಳಿಗೆ ₹{price}, ಮೊದಲ ಸಲ {day} ರಂದು ಕಟ್ ಆಗುತ್ತದೆ). |
| mr | तुमचा पैसे भरलेला महिना {day} ला संपतो. ग्राहकांना तुमच्याकडे बुकिंग करत राहता यावे म्हणून AutoPay सुरू करा (महिन्याला ₹{price}, त्याआधी काहीही कापले जात नाही). | तुमचा पैसे भरलेला महिना {day} ला संपतो. ग्राहकांना तुमच्याकडे बुकिंग करत राहता यावे म्हणून AutoPay सुरू करा (महिन्याला ₹{price}, पहिल्यांदा {day} ला कापले जातील). |

### `subscription.json` · `goodNoRefund`

| Language | Before | After |
|---|---|---|
| en | Payments aren't refunded, except one we shouldn't have taken: that comes back in full by itself. | Payments aren't refunded, except one we shouldn't have taken: that comes back in full by itself. |
| te | కట్టిన డబ్బు రీఫండ్ ఇవ్వము. | కట్టిన డబ్బు రీఫండ్ ఇవ్వము, మేము తీసుకోకూడని పేమెంట్ తప్ప: అది మొత్తం దానంతట అదే తిరిగి వస్తుంది. |
| hi | पेमेंट का रिफ़ंड नहीं होता। | पेमेंट का रिफ़ंड नहीं होता, सिवाय ऐसे पेमेंट के जो हमें नहीं लेना चाहिए था: वह अपने-आप पूरा वापस आ जाता है। |
| ta | கட்டிய பணம் ரீஃபண்ட் செய்யப்படாது. | கட்டிய பணம் ரீஃபண்ட் செய்யப்படாது, நாங்கள் எடுத்திருக்கக் கூடாத பேமெண்ட் தவிர: அது முழுவதும் தானாகவே திரும்ப வரும். |
| kn | ಪೇಮೆಂಟ್‌ಗಳಿಗೆ ರೀಫಂಡ್ ಇಲ್ಲ. | ಪೇಮೆಂಟ್‌ಗಳಿಗೆ ರೀಫಂಡ್ ಇಲ್ಲ, ನಾವು ತೆಗೆದುಕೊಳ್ಳಬಾರದಿದ್ದ ಪೇಮೆಂಟ್ ಬಿಟ್ಟು: ಅದು ಪೂರ್ತಿಯಾಗಿ ತಾನಾಗಿಯೇ ವಾಪಸ್ ಬರುತ್ತದೆ. |
| mr | भरलेल्या पैशांचा रिफंड मिळत नाही. | भरलेल्या पैशांचा रिफंड मिळत नाही, आम्ही घ्यायला नको होते असे पेमेंट सोडून: ते आपोआप पूर्ण परत येते. |

### `subscription.json` · `inAppNotOpen`

| Language | Before | After |
|---|---|---|
| en | Paying in this app isn't open yet. We'll tell you when it is. | Paying in this app isn't open yet. We'll tell you when it is. |
| te | ఈ యాప్ నుండి పేమెంట్ ఇంకా మొదలు కాలేదు. మాకు రాయండి, పేమెంట్ చేయడంలో మేము సహాయం చేస్తాము. | ఈ యాప్ నుండి పేమెంట్ ఇంకా మొదలు కాలేదు. మొదలైనప్పుడు మీకు చెబుతాము. |
| hi | इस ऐप से पेमेंट अभी शुरू नहीं हुआ है। हमें लिखें, हम पेमेंट करने में आपकी मदद करेंगे। | इस ऐप से पेमेंट अभी शुरू नहीं हुआ है। शुरू होने पर हम आपको बताएँगे। |
| ta | இந்த ஆப்பில் இருந்து பணம் செலுத்துவது இன்னும் தொடங்கவில்லை. எங்களுக்கு எழுதுங்கள், பணம் செலுத்த உதவுவோம். | இந்த ஆப்பில் இருந்து பணம் செலுத்துவது இன்னும் தொடங்கவில்லை. தொடங்கியதும் உங்களுக்குச் சொல்வோம். |
| kn | ಈ ಆ್ಯಪ್‌ನಿಂದ ಪೇಮೆಂಟ್ ಇನ್ನೂ ಆರಂಭವಾಗಿಲ್ಲ. ನಮಗೆ ಬರೆಯಿರಿ, ಪೇಮೆಂಟ್ ಮಾಡಲು ನಾವು ಸಹಾಯ ಮಾಡುತ್ತೇವೆ. | ಈ ಆ್ಯಪ್‌ನಿಂದ ಪೇಮೆಂಟ್ ಇನ್ನೂ ಆರಂಭವಾಗಿಲ್ಲ. ಆರಂಭವಾದಾಗ ನಿಮಗೆ ತಿಳಿಸುತ್ತೇವೆ. |
| mr | या ॲपमधून पेमेंट अजून सुरू झालेले नाही. आम्हाला लिहा, पेमेंट करायला आम्ही मदत करू. | या ॲपमधून पेमेंट अजून सुरू झालेले नाही. सुरू झाल्यावर आम्ही तुम्हाला कळवू. |

### `subscription.json` · `playRetryingPaid`

| Language | Before | After |
|---|---|---|
| en | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store, or pay another way below. | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store, or pay another way below. |
| te | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store, or pay another way below. | Google Play మీ గత పేమెంట్ తీసుకోలేకపోయింది, మళ్లీ ప్రయత్నిస్తోంది. మీ సెలూన్‌కి {day} వరకు డబ్బు కట్టారు. Play Store లో మీ పేమెంట్ పద్ధతిని చూడండి, లేదా కింద వేరే పద్ధతిలో కట్టండి. |
| hi | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store, or pay another way below. | Google Play आपका पिछला पेमेंट नहीं ले पाया और फिर से कोशिश कर रहा है। आपके सैलून का पेमेंट {day} तक हो चुका है। Play Store में अपने पेमेंट का तरीका देखें, या नीचे किसी और तरीक़े से पेमेंट करें। |
| ta | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store, or pay another way below. | Google Play உங்கள் கடைசி பேமெண்டை எடுக்க முடியவில்லை, மீண்டும் முயற்சி செய்கிறது. உங்கள் சலூனுக்கு {day} வரை பணம் கட்டப்பட்டுள்ளது. Play Store-இல் உங்கள் பணம் செலுத்தும் முறையைப் பாருங்கள், அல்லது கீழே வேறு வழியில் பணம் கட்டுங்கள். |
| kn | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store, or pay another way below. | Google Play ನಿಮ್ಮ ಕೊನೆಯ ಪೇಮೆಂಟ್ ತೆಗೆದುಕೊಳ್ಳಲಾಗಲಿಲ್ಲ, ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುತ್ತಿದೆ. ನಿಮ್ಮ ಸಲೂನ್‌ಗೆ {day} ವರೆಗೆ ಹಣ ಕಟ್ಟಲಾಗಿದೆ. Play Store ನಲ್ಲಿ ನಿಮ್ಮ ಪೇಮೆಂಟ್ ವಿಧಾನ ನೋಡಿ, ಅಥವಾ ಕೆಳಗೆ ಬೇರೆ ರೀತಿಯಲ್ಲಿ ಹಣ ಕಟ್ಟಿ. |
| mr | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store, or pay another way below. | Google Play तुमचे मागचे पेमेंट घेऊ शकले नाही आणि पुन्हा प्रयत्न करत आहे. तुमच्या सलूनचे पैसे {day} पर्यंत भरले आहेत. Play Store मध्ये तुमची पेमेंटची पद्धत तपासा, किंवा खाली दुसऱ्या पद्धतीने पैसे भरा. |

### `subscription.json` · `playRetrying`

| Language | Before | After |
|---|---|---|
| en | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store, or pay another way below. | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store, or pay another way below. |
| te | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store, or pay another way below. | Google Play మీ గత పేమెంట్ తీసుకోలేకపోయింది, మళ్లీ ప్రయత్నిస్తోంది. Play Store లో మీ పేమెంట్ పద్ధతిని చూడండి, లేదా కింద వేరే పద్ధతిలో కట్టండి. |
| hi | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store, or pay another way below. | Google Play आपका पिछला पेमेंट नहीं ले पाया और फिर से कोशिश कर रहा है। Play Store में अपने पेमेंट का तरीका देखें, या नीचे किसी और तरीक़े से पेमेंट करें। |
| ta | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store, or pay another way below. | Google Play உங்கள் கடைசி பேமெண்டை எடுக்க முடியவில்லை, மீண்டும் முயற்சி செய்கிறது. Play Store-இல் உங்கள் பணம் செலுத்தும் முறையைப் பாருங்கள், அல்லது கீழே வேறு வழியில் பணம் கட்டுங்கள். |
| kn | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store, or pay another way below. | Google Play ನಿಮ್ಮ ಕೊನೆಯ ಪೇಮೆಂಟ್ ತೆಗೆದುಕೊಳ್ಳಲಾಗಲಿಲ್ಲ, ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುತ್ತಿದೆ. Play Store ನಲ್ಲಿ ನಿಮ್ಮ ಪೇಮೆಂಟ್ ವಿಧಾನ ನೋಡಿ, ಅಥವಾ ಕೆಳಗೆ ಬೇರೆ ರೀತಿಯಲ್ಲಿ ಹಣ ಕಟ್ಟಿ. |
| mr | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store, or pay another way below. | Google Play तुमचे मागचे पेमेंट घेऊ शकले नाही आणि पुन्हा प्रयत्न करत आहे. Play Store मध्ये तुमची पेमेंटची पद्धत तपासा, किंवा खाली दुसऱ्या पद्धतीने पैसे भरा. |

### `subscription.json` · `bannerPlayRetrying`

| Language | Before | After |
|---|---|---|
| en | Google Play couldn't take your last payment. Check your payment method in the Play Store, or pay another way. | Google Play couldn't take your last payment. Check your payment method in the Play Store, or pay another way. |
| te | Google Play couldn't take your last payment. Check your payment method in the Play Store, or pay another way. | Google Play మీ గత పేమెంట్ తీసుకోలేకపోయింది. Play Store లో మీ పేమెంట్ పద్ధతిని చూడండి, లేదా వేరే పద్ధతిలో కట్టండి. |
| hi | Google Play couldn't take your last payment. Check your payment method in the Play Store, or pay another way. | Google Play आपका पिछला पेमेंट नहीं ले पाया। Play Store में अपने पेमेंट का तरीका देखें, या किसी और तरीक़े से पेमेंट करें। |
| ta | Google Play couldn't take your last payment. Check your payment method in the Play Store, or pay another way. | Google Play உங்கள் கடைசி பேமெண்டை எடுக்க முடியவில்லை. Play Store-இல் உங்கள் பணம் செலுத்தும் முறையைப் பாருங்கள், அல்லது வேறு வழியில் பணம் கட்டுங்கள். |
| kn | Google Play couldn't take your last payment. Check your payment method in the Play Store, or pay another way. | Google Play ನಿಮ್ಮ ಕೊನೆಯ ಪೇಮೆಂಟ್ ತೆಗೆದುಕೊಳ್ಳಲಾಗಲಿಲ್ಲ. Play Store ನಲ್ಲಿ ನಿಮ್ಮ ಪೇಮೆಂಟ್ ವಿಧಾನ ನೋಡಿ, ಅಥವಾ ಬೇರೆ ರೀತಿಯಲ್ಲಿ ಹಣ ಕಟ್ಟಿ. |
| mr | Google Play couldn't take your last payment. Check your payment method in the Play Store, or pay another way. | Google Play तुमचे मागचे पेमेंट घेऊ शकले नाही. Play Store मध्ये तुमची पेमेंटची पद्धत तपासा, किंवा दुसऱ्या पद्धतीने पैसे भरा. |

### `subscription.json` · `playRetryingPaidApp`

| Language | Before | After |
|---|---|---|
| en | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store. | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store. |
| te | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store. | Google Play మీ గత పేమెంట్ తీసుకోలేకపోయింది, మళ్లీ ప్రయత్నిస్తోంది. మీ సెలూన్‌కి {day} వరకు డబ్బు కట్టారు. Play Store లో మీ పేమెంట్ పద్ధతిని చూడండి. |
| hi | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store. | Google Play आपका पिछला पेमेंट नहीं ले पाया और फिर से कोशिश कर रहा है। आपके सैलून का पेमेंट {day} तक हो चुका है। Play Store में अपने पेमेंट का तरीका देखें। |
| ta | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store. | Google Play உங்கள் கடைசி பேமெண்டை எடுக்க முடியவில்லை, மீண்டும் முயற்சி செய்கிறது. உங்கள் சலூனுக்கு {day} வரை பணம் கட்டப்பட்டுள்ளது. Play Store-இல் உங்கள் பணம் செலுத்தும் முறையைப் பாருங்கள். |
| kn | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store. | Google Play ನಿಮ್ಮ ಕೊನೆಯ ಪೇಮೆಂಟ್ ತೆಗೆದುಕೊಳ್ಳಲಾಗಲಿಲ್ಲ, ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುತ್ತಿದೆ. ನಿಮ್ಮ ಸಲೂನ್‌ಗೆ {day} ವರೆಗೆ ಹಣ ಕಟ್ಟಲಾಗಿದೆ. Play Store ನಲ್ಲಿ ನಿಮ್ಮ ಪೇಮೆಂಟ್ ವಿಧಾನ ನೋಡಿ. |
| mr | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store. | Google Play तुमचे मागचे पेमेंट घेऊ शकले नाही आणि पुन्हा प्रयत्न करत आहे. तुमच्या सलूनचे पैसे {day} पर्यंत भरले आहेत. Play Store मध्ये तुमची पेमेंटची पद्धत तपासा. |

### `subscription.json` · `playRetryingApp`

| Language | Before | After |
|---|---|---|
| en | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store. | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store. |
| te | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store. | Google Play మీ గత పేమెంట్ తీసుకోలేకపోయింది, మళ్లీ ప్రయత్నిస్తోంది. Play Store లో మీ పేమెంట్ పద్ధతిని చూడండి. |
| hi | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store. | Google Play आपका पिछला पेमेंट नहीं ले पाया और फिर से कोशिश कर रहा है। Play Store में अपने पेमेंट का तरीका देखें। |
| ta | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store. | Google Play உங்கள் கடைசி பேமெண்டை எடுக்க முடியவில்லை, மீண்டும் முயற்சி செய்கிறது. Play Store-இல் உங்கள் பணம் செலுத்தும் முறையைப் பாருங்கள். |
| kn | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store. | Google Play ನಿಮ್ಮ ಕೊನೆಯ ಪೇಮೆಂಟ್ ತೆಗೆದುಕೊಳ್ಳಲಾಗಲಿಲ್ಲ, ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುತ್ತಿದೆ. Play Store ನಲ್ಲಿ ನಿಮ್ಮ ಪೇಮೆಂಟ್ ವಿಧಾನ ನೋಡಿ. |
| mr | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store. | Google Play तुमचे मागचे पेमेंट घेऊ शकले नाही आणि पुन्हा प्रयत्न करत आहे. Play Store मध्ये तुमची पेमेंटची पद्धत तपासा. |

### `subscription.json` · `bannerPlayRetryingApp`

| Language | Before | After |
|---|---|---|
| en | Google Play couldn't take your last payment. Check your payment method in the Play Store. | Google Play couldn't take your last payment. Check your payment method in the Play Store. |
| te | Google Play couldn't take your last payment. Check your payment method in the Play Store. | Google Play మీ గత పేమెంట్ తీసుకోలేకపోయింది. Play Store లో మీ పేమెంట్ పద్ధతిని చూడండి. |
| hi | Google Play couldn't take your last payment. Check your payment method in the Play Store. | Google Play आपका पिछला पेमेंट नहीं ले पाया। Play Store में अपने पेमेंट का तरीका देखें। |
| ta | Google Play couldn't take your last payment. Check your payment method in the Play Store. | Google Play உங்கள் கடைசி பேமெண்டை எடுக்க முடியவில்லை. Play Store-இல் உங்கள் பணம் செலுத்தும் முறையைப் பாருங்கள். |
| kn | Google Play couldn't take your last payment. Check your payment method in the Play Store. | Google Play ನಿಮ್ಮ ಕೊನೆಯ ಪೇಮೆಂಟ್ ತೆಗೆದುಕೊಳ್ಳಲಾಗಲಿಲ್ಲ. Play Store ನಲ್ಲಿ ನಿಮ್ಮ ಪೇಮೆಂಟ್ ವಿಧಾನ ನೋಡಿ. |
| mr | Google Play couldn't take your last payment. Check your payment method in the Play Store. | Google Play तुमचे मागचे पेमेंट घेऊ शकले नाही. Play Store मध्ये तुमची पेमेंटची पद्धत तपासा. |

### `plans.json` · `bannerTrialEnds`

| Language | Before | After |
|---|---|---|
| en | Your free trial ends on {day}. Pick your plan and set up AutoPay (first payment on {day}) so customers can keep booking you. | Your free trial ends on {day}. Pick your plan and set up AutoPay (first payment on {day}) so customers can keep booking you. |
| te | మీ ఫ్రీ ట్రయల్ {day} న అయిపోతుంది. కస్టమర్లు మీ దగ్గర బుక్ చేస్తూ ఉండాలంటే మీ ప్లాన్ ఎంచుకుని AutoPay సెట్ చేయండి (అప్పటి వరకు ఏమీ కట్ అవదు). | మీ ఫ్రీ ట్రయల్ {day} న అయిపోతుంది. కస్టమర్లు మీ దగ్గర బుక్ చేస్తూ ఉండాలంటే మీ ప్లాన్ ఎంచుకుని AutoPay సెట్ చేయండి (మొదటి పేమెంట్ {day} న). |
| hi | आपका फ़्री ट्रायल {day} को ख़त्म हो रहा है। अपना प्लान चुनें और AutoPay चालू कर लें (उससे पहले कुछ नहीं कटेगा) ताकि ग्राहक आपके यहाँ बुकिंग करते रहें। | आपका फ़्री ट्रायल {day} को ख़त्म हो रहा है। अपना प्लान चुनें और AutoPay चालू कर लें (पहला पेमेंट {day} को) ताकि ग्राहक आपके यहाँ बुकिंग करते रहें। |
| ta | உங்கள் இலவச ட்ரையல் {day} அன்று முடிகிறது. கஸ்டமர்கள் தொடர்ந்து புக் செய்ய, உங்கள் பிளானைத் தேர்ந்தெடுத்து AutoPay அமையுங்கள் (அதுவரை எதுவும் எடுக்கப்படாது). | உங்கள் இலவச ட்ரையல் {day} அன்று முடிகிறது. கஸ்டமர்கள் தொடர்ந்து புக் செய்ய, உங்கள் பிளானைத் தேர்ந்தெடுத்து AutoPay அமையுங்கள் (முதல் பேமெண்ட் {day} அன்று). |
| kn | ನಿಮ್ಮ ಉಚಿತ ಟ್ರಯಲ್ {day} ರಂದು ಮುಗಿಯುತ್ತದೆ. ಗ್ರಾಹಕರು ಬುಕ್ ಮಾಡುತ್ತಿರಲು ನಿಮ್ಮ ಪ್ಲಾನ್ ಆರಿಸಿ AutoPay ಸೆಟ್ ಮಾಡಿ (ಅದಕ್ಕೆ ಮುಂಚೆ ಏನೂ ಕಟ್ ಆಗುವುದಿಲ್ಲ). | ನಿಮ್ಮ ಉಚಿತ ಟ್ರಯಲ್ {day} ರಂದು ಮುಗಿಯುತ್ತದೆ. ಗ್ರಾಹಕರು ಬುಕ್ ಮಾಡುತ್ತಿರಲು ನಿಮ್ಮ ಪ್ಲಾನ್ ಆರಿಸಿ AutoPay ಸೆಟ್ ಮಾಡಿ (ಮೊದಲ ಪೇಮೆಂಟ್ {day} ರಂದು). |
| mr | तुमची फ्री ट्रायल {day} ला संपते. ग्राहकांना तुमच्याकडे बुकिंग करत राहता यावे म्हणून तुमचा प्लॅन निवडा आणि AutoPay सुरू करा (त्याआधी काहीही कापले जात नाही). | तुमची फ्री ट्रायल {day} ला संपते. ग्राहकांना तुमच्याकडे बुकिंग करत राहता यावे म्हणून तुमचा प्लॅन निवडा आणि AutoPay सुरू करा (पहिले पेमेंट {day} ला). |

### `plans.json` · `downThen`

| Language | Before | After |
|---|---|---|
| en | From {day}: ₹{price} a month by AutoPay. | From {day}: ₹{price} a month by AutoPay. |
| te | ఈరోజు ఏమీ కట్ అవదు. {day} నుండి: AutoPay ద్వారా నెలకు ₹{price}. | {day} నుండి: AutoPay ద్వారా నెలకు ₹{price}. |
| hi | आज कुछ नहीं कटेगा। {day} से: AutoPay से ₹{price} महीना। | {day} से: AutoPay से ₹{price} महीना। |
| ta | இன்று எதுவும் எடுக்கப்படாது. {day} முதல்: AutoPay மூலம் மாதம் ₹{price}. | {day} முதல்: AutoPay மூலம் மாதம் ₹{price}. |
| kn | ಇಂದು ಏನೂ ಕಟ್ ಆಗುವುದಿಲ್ಲ. {day} ರಿಂದ: AutoPay ಮೂಲಕ ತಿಂಗಳಿಗೆ ₹{price}. | {day} ರಿಂದ: AutoPay ಮೂಲಕ ತಿಂಗಳಿಗೆ ₹{price}. |
| mr | आज काहीही कापले जात नाही. {day} पासून: AutoPay ने महिन्याला ₹{price}. | {day} पासून: AutoPay ने महिन्याला ₹{price}. |

### `plans.json` · `trialSwitch`

| Language | Before | After |
|---|---|---|
| en | Your free trial goes on as now until {day}; then ₹{price} a month by AutoPay. | Your free trial goes on as now until {day}; then ₹{price} a month by AutoPay. |
| te | మీ ఫ్రీ ట్రయల్ {day} వరకు ఇలాగే ఉంటుంది. ఈరోజు ఏమీ కట్ అవదు; తర్వాత AutoPay ద్వారా నెలకు ₹{price}. | మీ ఫ్రీ ట్రయల్ {day} వరకు ఇలాగే ఉంటుంది; తర్వాత AutoPay ద్వారా నెలకు ₹{price}. |
| hi | आपका फ़्री ट्रायल {day} तक ऐसे ही चलेगा। आज कुछ नहीं कटेगा; फिर AutoPay से ₹{price} महीना। | आपका फ़्री ट्रायल {day} तक ऐसे ही चलेगा; फिर AutoPay से ₹{price} महीना। |
| ta | உங்கள் இலவச ட்ரையல் {day} வரை இப்போது போலவே தொடரும். இன்று எதுவும் எடுக்கப்படாது; பிறகு AutoPay மூலம் மாதம் ₹{price}. | உங்கள் இலவச ட்ரையல் {day} வரை இப்போது போலவே தொடரும்; பிறகு AutoPay மூலம் மாதம் ₹{price}. |
| kn | ನಿಮ್ಮ ಉಚಿತ ಟ್ರಯಲ್ {day} ವರೆಗೆ ಈಗಿನಂತೆಯೇ ಇರುತ್ತದೆ. ಇಂದು ಏನೂ ಕಟ್ ಆಗುವುದಿಲ್ಲ; ನಂತರ AutoPay ಮೂಲಕ ತಿಂಗಳಿಗೆ ₹{price}. | ನಿಮ್ಮ ಉಚಿತ ಟ್ರಯಲ್ {day} ವರೆಗೆ ಈಗಿನಂತೆಯೇ ಇರುತ್ತದೆ; ನಂತರ AutoPay ಮೂಲಕ ತಿಂಗಳಿಗೆ ₹{price}. |
| mr | तुमची फ्री ट्रायल {day} पर्यंत आत्तासारखीच चालू राहते. आज काहीही कापले जात नाही; नंतर AutoPay ने महिन्याला ₹{price}. | तुमची फ्री ट्रायल {day} पर्यंत आत्तासारखीच चालू राहते; नंतर AutoPay ने महिन्याला ₹{price}. |

### `plans.json` · `newApproval`

| Language | Before | After |
|---|---|---|
| en | Your UPI app asks you to approve a new AutoPay once, with your UPI PIN. Your old AutoPay stops only after the new one is approved. Razorpay takes ₹5 to check it and gives it back automatically. | Your UPI app asks you to approve a new AutoPay once, with your UPI PIN. Your old AutoPay stops only after the new one is approved. Razorpay takes ₹5 to check it and gives it back automatically. |
| te | మీ UPI యాప్ కొత్త AutoPayని ఒకసారి మీ UPI PINతో అప్రూవ్ చేయమని అడుగుతుంది. కొత్తది అప్రూవ్ అయ్యాకే పాత AutoPay ఆగుతుంది. | మీ UPI యాప్ కొత్త AutoPayని ఒకసారి మీ UPI PINతో అప్రూవ్ చేయమని అడుగుతుంది. కొత్తది అప్రూవ్ అయ్యాకే పాత AutoPay ఆగుతుంది. దాన్ని చెక్ చేయడానికి Razorpay ₹5 తీసుకుని, ఆటోమేటిక్‌గా తిరిగి ఇచ్చేస్తుంది. |
| hi | आपका UPI ऐप एक बार नए AutoPay की मंज़ूरी माँगेगा, आपके UPI PIN से। पुराना AutoPay तभी रुकेगा जब नया मंज़ूर हो जाए। | आपका UPI ऐप एक बार नए AutoPay की मंज़ूरी माँगेगा, आपके UPI PIN से। पुराना AutoPay तभी रुकेगा जब नया मंज़ूर हो जाए। इसे जाँचने के लिए Razorpay ₹5 लेता है और अपने-आप लौटा देता है। |
| ta | புதிய AutoPay-ஐ உங்கள் UPI PIN மூலம் ஒரு முறை அப்ரூவ் செய்ய உங்கள் UPI ஆப் கேட்கும். புதியது அப்ரூவ் ஆன பிறகுதான் பழைய AutoPay நிற்கும். | புதிய AutoPay-ஐ உங்கள் UPI PIN மூலம் ஒரு முறை அப்ரூவ் செய்ய உங்கள் UPI ஆப் கேட்கும். புதியது அப்ரூவ் ஆன பிறகுதான் பழைய AutoPay நிற்கும். அதை செக் செய்ய Razorpay ₹5 எடுத்து, தானாகவே திருப்பித் தந்துவிடும். |
| kn | ನಿಮ್ಮ UPI ಆ್ಯಪ್ ಹೊಸ AutoPay ಗೆ ನಿಮ್ಮ UPI PIN ಹಾಕಿ ಒಂದು ಸಲ ಒಪ್ಪಿಗೆ ಕೇಳುತ್ತದೆ. ಹೊಸದಕ್ಕೆ ಒಪ್ಪಿಗೆ ಸಿಕ್ಕ ಮೇಲೆಯೇ ಹಳೆಯ AutoPay ನಿಲ್ಲುತ್ತದೆ. | ನಿಮ್ಮ UPI ಆ್ಯಪ್ ಹೊಸ AutoPay ಗೆ ನಿಮ್ಮ UPI PIN ಹಾಕಿ ಒಂದು ಸಲ ಒಪ್ಪಿಗೆ ಕೇಳುತ್ತದೆ. ಹೊಸದಕ್ಕೆ ಒಪ್ಪಿಗೆ ಸಿಕ್ಕ ಮೇಲೆಯೇ ಹಳೆಯ AutoPay ನಿಲ್ಲುತ್ತದೆ. ಅದನ್ನು ಚೆಕ್ ಮಾಡಲು Razorpay ₹5 ತೆಗೆದುಕೊಂಡು, ತಾನಾಗಿಯೇ ವಾಪಸ್ ಕೊಡುತ್ತದೆ. |
| mr | तुमचे UPI ॲप नवीन AutoPay ला तुमच्या UPI PIN ने एकदा मंजुरी द्यायला सांगेल. नवीनला मंजुरी मिळाल्यावरच जुने AutoPay थांबते. | तुमचे UPI ॲप नवीन AutoPay ला तुमच्या UPI PIN ने एकदा मंजुरी द्यायला सांगेल. नवीनला मंजुरी मिळाल्यावरच जुने AutoPay थांबते. ते तपासण्यासाठी Razorpay ₹5 घेते आणि आपोआप परत करते. |

### `plans.json` · `approveNext`

| Language | Before | After |
|---|---|---|
| en | Approve the new AutoPay on the next screen. Razorpay takes ₹5 to check it and gives it back automatically. | Approve the new AutoPay on the next screen. Razorpay takes ₹5 to check it and gives it back automatically. |
| te | తర్వాతి స్క్రీన్‌లో కొత్త AutoPayని అప్రూవ్ చేయండి. | తర్వాతి స్క్రీన్‌లో కొత్త AutoPayని అప్రూవ్ చేయండి. దాన్ని చెక్ చేయడానికి Razorpay ₹5 తీసుకుని, ఆటోమేటిక్‌గా తిరిగి ఇచ్చేస్తుంది. |
| hi | अगली स्क्रीन पर नए AutoPay को मंज़ूरी दें। | अगली स्क्रीन पर नए AutoPay को मंज़ूरी दें। इसे जाँचने के लिए Razorpay ₹5 लेता है और अपने-आप लौटा देता है। |
| ta | அடுத்த ஸ்கிரீனில் புதிய AutoPay-ஐ அப்ரூவ் செய்யுங்கள். | அடுத்த ஸ்கிரீனில் புதிய AutoPay-ஐ அப்ரூவ் செய்யுங்கள். அதை செக் செய்ய Razorpay ₹5 எடுத்து, தானாகவே திருப்பித் தந்துவிடும். |
| kn | ಮುಂದಿನ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ಹೊಸ AutoPay ಗೆ ಒಪ್ಪಿಗೆ ಕೊಡಿ. | ಮುಂದಿನ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ಹೊಸ AutoPay ಗೆ ಒಪ್ಪಿಗೆ ಕೊಡಿ. ಅದನ್ನು ಚೆಕ್ ಮಾಡಲು Razorpay ₹5 ತೆಗೆದುಕೊಂಡು, ತಾನಾಗಿಯೇ ವಾಪಸ್ ಕೊಡುತ್ತದೆ. |
| mr | पुढच्या स्क्रीनवर नवीन AutoPay ला मंजुरी द्या. | पुढच्या स्क्रीनवर नवीन AutoPay ला मंजुरी द्या. ते तपासण्यासाठी Razorpay ₹5 घेते आणि आपोआप परत करते. |

### `plans.json` · `approvedTooLate`

| Language | Before | After |
|---|---|---|
| en | Your AutoPay approval came after {time} on {deadline}, too close to the next payment, so we cancelled it: it won't take any payment, and the ₹5 check comes back to you automatically. {plan} stays until {day}; you can upgrade again from {after}. | Your AutoPay approval came after {time} on {deadline}, too close to the next payment, so we cancelled it: it won't take any payment, and the ₹5 check comes back to you automatically. {plan} stays until {day}; you can upgrade again from {after}. |
| te | మీ AutoPay అప్రూవల్ {deadline} న {time} తర్వాత వచ్చింది, తర్వాతి పేమెంట్‌కి చాలా దగ్గరగా, అందుకే దాన్ని రద్దు చేశాము: దానితో ఏ పేమెంట్ కట్ అవదు. {day} వరకు {plan} ఉంటుంది; మీరు {after} నుండి మళ్లీ అప్‌గ్రేడ్ చేయవచ్చు. | మీ AutoPay అప్రూవల్ {deadline} న {time} తర్వాత వచ్చింది, తర్వాతి పేమెంట్‌కి చాలా దగ్గరగా, అందుకే దాన్ని రద్దు చేశాము: దానితో ఏ పేమెంట్ కట్ అవదు, చెక్ కోసం తీసుకున్న ₹5 మీకు ఆటోమేటిక్‌గా తిరిగి వస్తాయి. {day} వరకు {plan} ఉంటుంది; మీరు {after} నుండి మళ్లీ అప్‌గ్రేడ్ చేయవచ్చు. |
| hi | आपकी AutoPay मंज़ूरी {deadline} को {time} के बाद आई, अगले पेमेंट के बहुत क़रीब, इसलिए हमने उसे रद्द कर दिया: उससे कोई पेमेंट नहीं कटेगा। {day} तक {plan} रहेगा; आप {after} से फिर अपग्रेड कर सकते हैं। | आपकी AutoPay मंज़ूरी {deadline} को {time} के बाद आई, अगले पेमेंट के बहुत क़रीब, इसलिए हमने उसे रद्द कर दिया: उससे कोई पेमेंट नहीं कटेगा, और जाँच के ₹5 आपको अपने-आप वापस मिल जाएँगे। {day} तक {plan} रहेगा; आप {after} से फिर अपग्रेड कर सकते हैं। |
| ta | உங்கள் AutoPay அப்ரூவல் {deadline} அன்று {time}-க்குப் பிறகு வந்தது, அடுத்த பேமெண்டுக்கு மிக அருகில்; அதனால் அதை ரத்து செய்தோம்: அதிலிருந்து எந்தப் பணமும் எடுக்கப்படாது. {day} வரை {plan} இருக்கும்; {after} முதல் மீண்டும் அப்கிரேடு செய்யலாம். | உங்கள் AutoPay அப்ரூவல் {deadline} அன்று {time}-க்குப் பிறகு வந்தது, அடுத்த பேமெண்டுக்கு மிக அருகில்; அதனால் அதை ரத்து செய்தோம்: அதிலிருந்து எந்தப் பணமும் எடுக்கப்படாது, செக் செய்ய எடுத்த ₹5 தானாகவே உங்களுக்குத் திரும்ப வரும். {day} வரை {plan} இருக்கும்; {after} முதல் மீண்டும் அப்கிரேடு செய்யலாம். |
| kn | ನಿಮ್ಮ AutoPay ಒಪ್ಪಿಗೆ {deadline} ರಂದು {time} ನಂತರ ಬಂತು, ಮುಂದಿನ ಪೇಮೆಂಟ್‌ಗೆ ತುಂಬಾ ಹತ್ತಿರ; ಹಾಗಾಗಿ ಅದನ್ನು ರದ್ದು ಮಾಡಿದ್ದೇವೆ: ಅದರಿಂದ ಯಾವ ಪೇಮೆಂಟ್ ಕೂಡ ಕಟ್ ಆಗುವುದಿಲ್ಲ. {day} ವರೆಗೆ {plan} ಇರುತ್ತದೆ; {after} ರಿಂದ ಮತ್ತೆ ಅಪ್‌ಗ್ರೇಡ್ ಮಾಡಬಹುದು. | ನಿಮ್ಮ AutoPay ಒಪ್ಪಿಗೆ {deadline} ರಂದು {time} ನಂತರ ಬಂತು, ಮುಂದಿನ ಪೇಮೆಂಟ್‌ಗೆ ತುಂಬಾ ಹತ್ತಿರ; ಹಾಗಾಗಿ ಅದನ್ನು ರದ್ದು ಮಾಡಿದ್ದೇವೆ: ಅದರಿಂದ ಯಾವ ಪೇಮೆಂಟ್ ಕೂಡ ಕಟ್ ಆಗುವುದಿಲ್ಲ, ಮತ್ತು ಚೆಕ್‌ಗಾಗಿ ತೆಗೆದುಕೊಂಡ ₹5 ನಿಮಗೆ ತಾನಾಗಿಯೇ ವಾಪಸ್ ಬರುತ್ತದೆ. {day} ವರೆಗೆ {plan} ಇರುತ್ತದೆ; {after} ರಿಂದ ಮತ್ತೆ ಅಪ್‌ಗ್ರೇಡ್ ಮಾಡಬಹುದು. |
| mr | तुमची AutoPay मंजुरी {deadline} ला {time} नंतर आली, पुढच्या पेमेंटच्या खूप जवळ, म्हणून आम्ही ती रद्द केली: तिच्याने कोणतेही पेमेंट कापले जाणार नाही. {day} पर्यंत {plan} राहतो; {after} पासून पुन्हा अपग्रेड करू शकता. | तुमची AutoPay मंजुरी {deadline} ला {time} नंतर आली, पुढच्या पेमेंटच्या खूप जवळ, म्हणून आम्ही ती रद्द केली: तिच्याने कोणतेही पेमेंट कापले जाणार नाही, आणि तपासणीचे ₹5 तुम्हाला आपोआप परत मिळतील. {day} पर्यंत {plan} राहतो; {after} पासून पुन्हा अपग्रेड करू शकता. |

### `plans.json` · `noGst`

| Language | Before | After |
|---|---|---|
| en | Prices are the full amount: no GST is added. | Prices are the full amount: no GST is added. |
| te | Prices are the full amount: no GST is added. | ఇవే పూర్తి ధరలు: పైన GST ఏమీ కలపరు. |
| hi | Prices are the full amount: no GST is added. | ये ही पूरे दाम हैं: ऊपर से कोई GST नहीं लगता। |
| ta | Prices are the full amount: no GST is added. | இவைதான் முழு விலைகள்: மேலே GST எதுவும் சேர்க்கப்படாது. |
| kn | Prices are the full amount: no GST is added. | ಇವೇ ಪೂರ್ತಿ ಬೆಲೆಗಳು: ಮೇಲೆ GST ಸೇರಿಸುವುದಿಲ್ಲ. |
| mr | Prices are the full amount: no GST is added. | याच पूर्ण किमती आहेत: वरून GST लागत नाही. |

### `plans.json` · `errNeedsPayment`

| Language | Before | After |
|---|---|---|
| en | Pay for this month another way first; then you can change your plan. | Pay for this month another way first; then you can change your plan. |
| te | Pay for this month another way first; then you can change your plan. | ముందు ఈ నెల డబ్బు వేరే పద్ధతిలో కట్టండి; తర్వాత మీ ప్లాన్ మార్చుకోవచ్చు. |
| hi | Pay for this month another way first; then you can change your plan. | पहले इस महीने का पेमेंट किसी और तरीक़े से करें; फिर आप अपना प्लान बदल सकते हैं। |
| ta | Pay for this month another way first; then you can change your plan. | முதலில் இந்த மாதப் பணத்தை வேறு வழியில் கட்டுங்கள்; பிறகு உங்கள் பிளானை மாற்றலாம். |
| kn | Pay for this month another way first; then you can change your plan. | ಮೊದಲು ಈ ತಿಂಗಳ ಹಣವನ್ನು ಬೇರೆ ರೀತಿಯಲ್ಲಿ ಕಟ್ಟಿ; ನಂತರ ನಿಮ್ಮ ಪ್ಲಾನ್ ಬದಲಿಸಬಹುದು. |
| mr | Pay for this month another way first; then you can change your plan. | आधी या महिन्याचे पैसे दुसऱ्या पद्धतीने भरा; मग तुम्ही तुमचा प्लॅन बदलू शकता. |

### `loyalty.json` · `customersSee`

| Language | Before | After |
|---|---|---|
| en | The rule for your customers | The rule for your customers |
| te | కస్టమర్లకు కనిపించేది | మీ కస్టమర్ల కోసం నియమం |
| hi | ग्राहकों को क्या दिखता है | आपके ग्राहकों के लिए नियम |
| ta | கஸ்டமர்களுக்குத் தெரிவது | உங்கள் கஸ்டமர்களுக்கான விதி |
| kn | ಗ್ರಾಹಕರಿಗೆ ಕಾಣುವುದು | ನಿಮ್ಮ ಗ್ರಾಹಕರಿಗೆ ನಿಯಮ |
| mr | ग्राहकांना काय दिसतं | तुमच्या ग्राहकांसाठी नियम |

### `day.json` · `walkInPhoneHint`

| Language | Before | After |
|---|---|---|
| en | Ask before you type it. Clozest keeps it for your salon until 12 months after their last visit (clozest.in/privacy#walk-in). | Ask before you type it. Clozest keeps it for your salon until 12 months after their last visit (clozest.in/privacy#walk-in). |
| te | Ask before you type it. Clozest keeps it for your salon until 12 months after their last visit (clozest.in/privacy#walk-in). | టైప్ చేసే ముందు కస్టమర్‌ని అడగండి. వాళ్ల చివరి విజిట్ తర్వాత 12 నెలల వరకు Clozest దీన్ని మీ సెలూన్ కోసం ఉంచుతుంది (clozest.in/privacy?lang=te#walk-in). |
| hi | Ask before you type it. Clozest keeps it for your salon until 12 months after their last visit (clozest.in/privacy#walk-in). | नंबर डालने से पहले ग्राहक से पूछ लें। Clozest इसे आपके सैलून के लिए उनकी आख़िरी विज़िट के 12 महीने बाद तक रखता है (clozest.in/privacy?lang=hi#walk-in)। |
| ta | Ask before you type it. Clozest keeps it for your salon until 12 months after their last visit (clozest.in/privacy#walk-in). | டைப் செய்வதற்கு முன் கஸ்டமரிடம் கேளுங்கள். அவர்களின் கடைசி வருகைக்குப் பிறகு 12 மாதங்கள் வரை Clozest இதை உங்கள் சலூனுக்காக வைத்திருக்கும் (clozest.in/privacy?lang=ta#walk-in). |
| kn | Ask before you type it. Clozest keeps it for your salon until 12 months after their last visit (clozest.in/privacy#walk-in). | ಟೈಪ್ ಮಾಡುವ ಮೊದಲು ಗ್ರಾಹಕರನ್ನು ಕೇಳಿ. ಅವರ ಕೊನೆಯ ಭೇಟಿಯ ನಂತರ 12 ತಿಂಗಳವರೆಗೆ Clozest ಇದನ್ನು ನಿಮ್ಮ ಸಲೂನ್‌ಗಾಗಿ ಇಡುತ್ತದೆ (clozest.in/privacy?lang=kn#walk-in). |
| mr | Ask before you type it. Clozest keeps it for your salon until 12 months after their last visit (clozest.in/privacy#walk-in). | टाइप करण्याआधी ग्राहकाला विचारा. त्यांच्या शेवटच्या भेटीनंतर 12 महिन्यांपर्यंत Clozest तो तुमच्या सलूनसाठी ठेवते (clozest.in/privacy?lang=mr#walk-in). |


## Customer app

### `privacy.json` · `why2`

3.3 (round 5)

| Language | Before | After |
|---|---|---|
| en | To let the salon you book see your name and booking, and your mobile number until the booking is over (to call you if you are late). | To let the salons you book see your name, your bookings and your mobile number, so they can serve you and call you about your visits. After a visit, only the salon's owner sees your number, while you have a Clozest account. |
| te | మీరు బుక్ చేసిన సెలూన్ మీ పేరు, బుకింగ్ చూడటానికి, మరియు బుకింగ్ పూర్తయ్యే వరకు మీ మొబైల్ నంబర్ (మీరు ఆలస్యమైతే కాల్ చేయడానికి). | మీరు బుక్ చేసే సెలూన్లు మీ పేరు, మీ బుకింగ్‌లు, మీ మొబైల్ నంబర్ చూడటానికి, తద్వారా వారు మీకు సేవ చేయగలరు, మీ విజిట్‌ల గురించి మీకు కాల్ చేయగలరు. విజిట్ తర్వాత, మీకు Clozest అకౌంట్ ఉన్నంత కాలం, మీ నంబర్ సెలూన్ యజమానికి మాత్రమే కనిపిస్తుంది. |
| hi | ताकि आप जिस सैलून में बुक करें वह आपका नाम और बुकिंग देख सके, और बुकिंग ख़त्म होने तक आपका मोबाइल नंबर (आपको देर होने पर कॉल करने के लिए)। | ताकि आप जिन सैलून में बुक करें वे आपका नाम, आपकी बुकिंग और आपका मोबाइल नंबर देख सकें, जिससे वे आपकी सेवा कर सकें और आपकी विज़िट के बारे में आपको कॉल कर सकें। विज़िट के बाद, जब तक आपका Clozest अकाउंट है, आपका नंबर केवल सैलून के मालिक को दिखता है। |
| ta | நீங்கள் புக் செய்யும் சலூன் உங்கள் பெயரையும் புக்கிங்கையும், புக்கிங் முடியும் வரை உங்கள் மொபைல் நம்பரையும் பார்க்க (நீங்கள் தாமதமானால் அழைக்க). | நீங்கள் புக் செய்யும் சலூன்கள் உங்கள் பெயர், உங்கள் புக்கிங்குகள், உங்கள் மொபைல் நம்பரைப் பார்க்க; அதன் மூலம் அவர்கள் உங்களுக்குச் சேவை செய்யவும், உங்கள் வருகைகள் பற்றி உங்களை அழைக்கவும் முடியும். வருகைக்குப் பிறகு, உங்களுக்கு Clozest அக்கவுண்ட் இருக்கும் வரை, சலூன் உரிமையாளர் மட்டுமே உங்கள் நம்பரைப் பார்ப்பார். |
| kn | ನೀವು ಬುಕ್ ಮಾಡುವ ಸಲೂನ್ ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಬುಕಿಂಗ್ ನೋಡಲು, ಮತ್ತು ಬುಕಿಂಗ್ ಮುಗಿಯುವವರೆಗೆ ನಿಮ್ಮ ಮೊಬೈಲ್ ನಂಬರ್ (ನೀವು ತಡವಾದರೆ ಕರೆ ಮಾಡಲು). | ನೀವು ಬುಕ್ ಮಾಡುವ ಸಲೂನ್‌ಗಳು ನಿಮ್ಮ ಹೆಸರು, ನಿಮ್ಮ ಬುಕಿಂಗ್‌ಗಳು ಮತ್ತು ನಿಮ್ಮ ಮೊಬೈಲ್ ನಂಬರ್ ನೋಡಲು, ಇದರಿಂದ ಅವರು ನಿಮಗೆ ಸೇವೆ ನೀಡಬಹುದು ಮತ್ತು ನಿಮ್ಮ ಭೇಟಿಗಳ ಬಗ್ಗೆ ನಿಮಗೆ ಕರೆ ಮಾಡಬಹುದು. ಭೇಟಿಯ ನಂತರ, ನಿಮಗೆ Clozest ಅಕೌಂಟ್ ಇರುವವರೆಗೆ, ಸಲೂನಿನ ಮಾಲೀಕರಿಗೆ ಮಾತ್ರ ನಿಮ್ಮ ನಂಬರ್ ಕಾಣುತ್ತದೆ. |
| mr | तुम्ही बुक करता त्या सलूनला तुमचे नाव आणि बुकिंग दिसावे, आणि बुकिंग संपेपर्यंत तुमचा मोबाईल नंबर (तुम्हाला उशीर झाल्यास कॉल करण्यासाठी). | तुम्ही बुक करता त्या सलूनना तुमचे नाव, तुमची बुकिंग आणि तुमचा मोबाईल नंबर दिसावा, म्हणजे ते तुमची सेवा करू शकतील आणि तुमच्या भेटींबद्दल तुम्हाला कॉल करू शकतील. भेटीनंतर, तुमचे Clozest अकाउंट असेपर्यंत, तुमचा नंबर फक्त सलूनच्या मालकालाच दिसतो. |

### `privacy.json` · `collectBirthday (new, after collectBookings)`

3.3 (round 5: the owner only)

| Language | Before | After |
|---|---|---|
| en | — | Birthday: the day and month only, if you add it, for birthday wishes from salons you visited in the last 12 months. Only the owner of each of those salons sees it. |
| te | — | పుట్టినరోజు: మీరు యాడ్ చేస్తే, తేదీ, నెల మాత్రమే, గత 12 నెలల్లో మీరు వెళ్లిన సెలూన్ల నుండి పుట్టినరోజు శుభాకాంక్షల కోసం. ఆ ప్రతి సెలూన్‌లో యజమానికి మాత్రమే ఇది కనిపిస్తుంది. |
| hi | — | जन्मदिन: केवल तारीख़ और महीना, अगर आप जोड़ें, पिछले 12 महीनों में जिन सैलून में आप गए उनसे जन्मदिन की शुभकामनाओं के लिए। उनमें से हर सैलून में केवल मालिक इसे देखते हैं। |
| ta | — | பிறந்தநாள்: நீங்கள் சேர்த்தால், தேதியும் மாதமும் மட்டும், கடந்த 12 மாதங்களில் நீங்கள் சென்ற சலூன்களிடமிருந்து பிறந்தநாள் வாழ்த்துகளுக்காக. அந்த ஒவ்வொரு சலூனிலும் உரிமையாளர் மட்டுமே இதைப் பார்ப்பார். |
| kn | — | ಹುಟ್ಟುಹಬ್ಬ: ನೀವು ಸೇರಿಸಿದರೆ, ದಿನಾಂಕ ಮತ್ತು ತಿಂಗಳು ಮಾತ್ರ, ಕಳೆದ 12 ತಿಂಗಳಲ್ಲಿ ನೀವು ಹೋದ ಸಲೂನ್‌ಗಳಿಂದ ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳಿಗಾಗಿ. ಆ ಪ್ರತಿ ಸಲೂನಿನಲ್ಲೂ ಮಾಲೀಕರಿಗೆ ಮಾತ್ರ ಇದು ಕಾಣುತ್ತದೆ. |
| mr | — | वाढदिवस: तुम्ही जोडल्यास, फक्त तारीख आणि महिना, गेल्या 12 महिन्यांत तुम्ही गेलेल्या सलूनकडून वाढदिवसाच्या शुभेच्छांसाठी. त्या प्रत्येक सलूनमध्ये फक्त मालकालाच तो दिसतो. |

### `privacy.json` · `keepDelete`

3.3: only the first sentence changes.

| Language | Before | After |
|---|---|---|
| en | When you delete your account ({tab} → {delete}), your name, number, email and saved addresses are removed from Clozest at once. As the law requires (DPDP Rules, rule 8(3)), a locked, encrypted copy is kept for one year, out of everyone's reach and used only if the law asks for it; then it is erased. Your past bookings stay without your details, for the salon's records. Your support messages stay on the ticket without your name, number or email after you delete your account. | When you delete your account ({tab} → {delete}), your name, number, email, birthday and saved addresses are removed from Clozest at once. As the law requires (DPDP Rules, rule 8(3)), a locked, encrypted copy is kept for one year, out of everyone's reach and used only if the law asks for it; then it is erased. Your past bookings stay without your details, for the salon's records. Your support messages stay on the ticket without your name, number or email after you delete your account. |
| te | మీరు మీ అకౌంట్‌ను తొలగించినప్పుడు ({tab} → {delete}), మీ పేరు, నంబర్, ఈమెయిల్, సేవ్ చేసిన చిరునామాలు వెంటనే Clozest నుండి తొలగిపోతాయి. చట్టం ప్రకారం (DPDP నియమాలు, నియమం 8(3)), లాక్ చేసిన, ఎన్‌క్రిప్ట్ చేసిన ఒక కాపీ ఒక సంవత్సరం ఉంచబడుతుంది, ఎవరికీ అందుబాటులో లేకుండా, చట్టం అడిగితేనే ఉపయోగిస్తారు; తర్వాత దాన్ని తుడిచివేస్తారు. మీ పాత బుకింగ్‌లు సెలూన్ రికార్డుల కోసం మీ వివరాలు లేకుండా ఉంటాయి. మీరు అకౌంట్ తొలగించిన తర్వాత కూడా, సహాయానికి మీరు పంపిన సందేశాలు టికెట్‌పై ఉంటాయి, కానీ మీ పేరు, నంబర్ లేదా ఈమెయిల్ లేకుండా. | మీరు మీ అకౌంట్‌ను తొలగించినప్పుడు ({tab} → {delete}), మీ పేరు, నంబర్, ఈమెయిల్, పుట్టినరోజు, సేవ్ చేసిన చిరునామాలు వెంటనే Clozest నుండి తొలగిపోతాయి. చట్టం ప్రకారం (DPDP నియమాలు, నియమం 8(3)), లాక్ చేసిన, ఎన్‌క్రిప్ట్ చేసిన ఒక కాపీ ఒక సంవత్సరం ఉంచబడుతుంది, ఎవరికీ అందుబాటులో లేకుండా, చట్టం అడిగితేనే ఉపయోగిస్తారు; తర్వాత దాన్ని తుడిచివేస్తారు. మీ పాత బుకింగ్‌లు సెలూన్ రికార్డుల కోసం మీ వివరాలు లేకుండా ఉంటాయి. మీరు అకౌంట్ తొలగించిన తర్వాత కూడా, సహాయానికి మీరు పంపిన సందేశాలు టికెట్‌పై ఉంటాయి, కానీ మీ పేరు, నంబర్ లేదా ఈమెయిల్ లేకుండా. |
| hi | जब आप अपना अकाउंट हटाते हैं ({tab} → {delete}), आपका नाम, नंबर, ईमेल और सेव किए पते तुरंत Clozest से हटा दिए जाते हैं। कानून के अनुसार (DPDP नियम, नियम 8(3)), एक लॉक की हुई, एन्क्रिप्टेड कॉपी एक साल तक रखी जाती है, किसी की पहुँच से बाहर, और केवल कानून के माँगने पर उपयोग होती है; फिर उसे मिटा दिया जाता है। आपकी पुरानी बुकिंग सैलून के रिकॉर्ड के लिए आपकी जानकारी के बिना रहती हैं। अकाउंट हटाने के बाद भी, सहायता को भेजे आपके संदेश टिकट पर रहते हैं, पर आपके नाम, नंबर या ईमेल के बिना। | जब आप अपना अकाउंट हटाते हैं ({tab} → {delete}), आपका नाम, नंबर, ईमेल, जन्मदिन और सेव किए पते तुरंत Clozest से हटा दिए जाते हैं। कानून के अनुसार (DPDP नियम, नियम 8(3)), एक लॉक की हुई, एन्क्रिप्टेड कॉपी एक साल तक रखी जाती है, किसी की पहुँच से बाहर, और केवल कानून के माँगने पर उपयोग होती है; फिर उसे मिटा दिया जाता है। आपकी पुरानी बुकिंग सैलून के रिकॉर्ड के लिए आपकी जानकारी के बिना रहती हैं। अकाउंट हटाने के बाद भी, सहायता को भेजे आपके संदेश टिकट पर रहते हैं, पर आपके नाम, नंबर या ईमेल के बिना। |
| ta | நீங்கள் உங்கள் அக்கவுண்டை நீக்கும்போது ({tab} → {delete}), உங்கள் பெயர், நம்பர், ஈமெயில், சேமித்த முகவரிகள் உடனே Clozest-லிருந்து நீக்கப்படும். சட்டப்படி (DPDP விதிகள், விதி 8(3)), பூட்டப்பட்ட, குறியாக்கம் செய்யப்பட்ட ஒரு நகல் ஒரு ஆண்டு வைக்கப்படும், யாருக்கும் எட்டாமல், சட்டம் கேட்டால் மட்டும் பயன்படுத்தப்படும்; பிறகு அழிக்கப்படும். உங்கள் பழைய புக்கிங்குகள் சலூனின் பதிவுகளுக்காக உங்கள் விவரங்கள் இல்லாமல் இருக்கும். நீங்கள் அக்கவுண்டை நீக்கிய பிறகும், உதவிக்கு நீங்கள் அனுப்பிய செய்திகள் டிக்கெட்டில் இருக்கும், ஆனால் உங்கள் பெயர், நம்பர் அல்லது ஈமெயில் இல்லாமல். | நீங்கள் உங்கள் அக்கவுண்டை நீக்கும்போது ({tab} → {delete}), உங்கள் பெயர், நம்பர், ஈமெயில், பிறந்தநாள், சேமித்த முகவரிகள் உடனே Clozest-லிருந்து நீக்கப்படும். சட்டப்படி (DPDP விதிகள், விதி 8(3)), பூட்டப்பட்ட, குறியாக்கம் செய்யப்பட்ட ஒரு நகல் ஒரு ஆண்டு வைக்கப்படும், யாருக்கும் எட்டாமல், சட்டம் கேட்டால் மட்டும் பயன்படுத்தப்படும்; பிறகு அழிக்கப்படும். உங்கள் பழைய புக்கிங்குகள் சலூனின் பதிவுகளுக்காக உங்கள் விவரங்கள் இல்லாமல் இருக்கும். நீங்கள் அக்கவுண்டை நீக்கிய பிறகும், உதவிக்கு நீங்கள் அனுப்பிய செய்திகள் டிக்கெட்டில் இருக்கும், ஆனால் உங்கள் பெயர், நம்பர் அல்லது ஈமெயில் இல்லாமல். |
| kn | ನೀವು ನಿಮ್ಮ ಅಕೌಂಟ್ ಅಳಿಸಿದಾಗ ({tab} → {delete}), ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್, ಇಮೇಲ್ ಮತ್ತು ಉಳಿಸಿದ ವಿಳಾಸಗಳು ತಕ್ಷಣ Clozest ನಿಂದ ತೆಗೆಯಲ್ಪಡುತ್ತವೆ. ಕಾನೂನಿನ ಪ್ರಕಾರ (DPDP ನಿಯಮಗಳು, ನಿಯಮ 8(3)), ಲಾಕ್ ಮಾಡಿದ, ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿದ ಒಂದು ಪ್ರತಿ ಒಂದು ವರ್ಷ ಇಡಲಾಗುತ್ತದೆ, ಯಾರಿಗೂ ಸಿಗದಂತೆ, ಕಾನೂನು ಕೇಳಿದರೆ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ; ನಂತರ ಅಳಿಸಲಾಗುತ್ತದೆ. ನಿಮ್ಮ ಹಳೆಯ ಬುಕಿಂಗ್‌ಗಳು ಸಲೂನಿನ ದಾಖಲೆಗಳಿಗಾಗಿ ನಿಮ್ಮ ವಿವರಗಳಿಲ್ಲದೆ ಉಳಿಯುತ್ತವೆ. ನೀವು ಅಕೌಂಟ್ ಅಳಿಸಿದ ನಂತರವೂ, ಸಹಾಯಕ್ಕೆ ನೀವು ಕಳುಹಿಸಿದ ಸಂದೇಶಗಳು ಟಿಕೆಟ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ, ಆದರೆ ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್ ಅಥವಾ ಇಮೇಲ್ ಇಲ್ಲದೆ. | ನೀವು ನಿಮ್ಮ ಅಕೌಂಟ್ ಅಳಿಸಿದಾಗ ({tab} → {delete}), ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್, ಇಮೇಲ್, ಹುಟ್ಟುಹಬ್ಬ ಮತ್ತು ಉಳಿಸಿದ ವಿಳಾಸಗಳು ತಕ್ಷಣ Clozest ನಿಂದ ತೆಗೆಯಲ್ಪಡುತ್ತವೆ. ಕಾನೂನಿನ ಪ್ರಕಾರ (DPDP ನಿಯಮಗಳು, ನಿಯಮ 8(3)), ಲಾಕ್ ಮಾಡಿದ, ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿದ ಒಂದು ಪ್ರತಿ ಒಂದು ವರ್ಷ ಇಡಲಾಗುತ್ತದೆ, ಯಾರಿಗೂ ಸಿಗದಂತೆ, ಕಾನೂನು ಕೇಳಿದರೆ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ; ನಂತರ ಅಳಿಸಲಾಗುತ್ತದೆ. ನಿಮ್ಮ ಹಳೆಯ ಬುಕಿಂಗ್‌ಗಳು ಸಲೂನಿನ ದಾಖಲೆಗಳಿಗಾಗಿ ನಿಮ್ಮ ವಿವರಗಳಿಲ್ಲದೆ ಉಳಿಯುತ್ತವೆ. ನೀವು ಅಕೌಂಟ್ ಅಳಿಸಿದ ನಂತರವೂ, ಸಹಾಯಕ್ಕೆ ನೀವು ಕಳುಹಿಸಿದ ಸಂದೇಶಗಳು ಟಿಕೆಟ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ, ಆದರೆ ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್ ಅಥವಾ ಇಮೇಲ್ ಇಲ್ಲದೆ. |
| mr | तुम्ही तुमचे अकाउंट हटवता ({tab} → {delete}) तेव्हा तुमचे नाव, नंबर, ईमेल आणि सेव्ह केलेले पत्ते लगेच Clozest मधून काढले जातात. कायद्यानुसार (DPDP नियम, नियम 8(3)), एक लॉक केलेली, एन्क्रिप्ट केलेली प्रत एक वर्ष ठेवली जाते, कोणाच्याही आवाक्याबाहेर, आणि फक्त कायद्याने मागितल्यास वापरली जाते; नंतर ती पुसली जाते. तुमची जुनी बुकिंग सलूनच्या नोंदींसाठी तुमच्या माहितीशिवाय राहतात. तुम्ही अकाउंट हटवल्यानंतरही, मदतीसाठी पाठवलेले तुमचे संदेश टिकिटावर राहतात, पण तुमचे नाव, नंबर किंवा ईमेल न ठेवता. | तुम्ही तुमचे अकाउंट हटवता ({tab} → {delete}) तेव्हा तुमचे नाव, नंबर, ईमेल, वाढदिवस आणि सेव्ह केलेले पत्ते लगेच Clozest मधून काढले जातात. कायद्यानुसार (DPDP नियम, नियम 8(3)), एक लॉक केलेली, एन्क्रिप्ट केलेली प्रत एक वर्ष ठेवली जाते, कोणाच्याही आवाक्याबाहेर, आणि फक्त कायद्याने मागितल्यास वापरली जाते; नंतर ती पुसली जाते. तुमची जुनी बुकिंग सलूनच्या नोंदींसाठी तुमच्या माहितीशिवाय राहतात. तुम्ही अकाउंट हटवल्यानंतरही, मदतीसाठी पाठवलेले तुमचे संदेश टिकिटावर राहतात, पण तुमचे नाव, नंबर किंवा ईमेल न ठेवता. |

### `privacy.json` · `walkInTitle (new)`

3.3

| Language | Before | After |
|---|---|---|
| en | — | If you give your number at a salon |
| te | — | మీరు సెలూన్‌లో మీ నంబర్ ఇస్తే |
| hi | — | अगर आप सैलून में अपना नंबर देते हैं |
| ta | — | சலூனில் நீங்கள் உங்கள் நம்பரைக் கொடுத்தால் |
| kn | — | ನೀವು ಸಲೂನ್‌ನಲ್ಲಿ ನಿಮ್ಮ ನಂಬರ್ ಕೊಟ್ಟರೆ |
| mr | — | तुम्ही सलूनमध्ये तुमचा नंबर दिलात तर |

### `privacy.json` · `walkIn1 (new)`

**Round 8 (Lakshmi, 18 Dec): translated** (drafts.md §10.1); the five rows are the customer app's `lakshmi/round8-privacy` `09d4e23`, copied.

3.3

| Language | Before | After |
|---|---|---|
| en | — | When you visit a salon that uses Clozest without booking, the salon may type your name and mobile number into Clozest to keep a record of your visits (and count them for the salon's loyalty reward, if it has one). Only that salon sees them. They are kept until 12 months after your last visit at that salon. |
| te | — | Clozest వాడే సెలూన్‌కి మీరు బుకింగ్ లేకుండా వెళ్తే, మీ విజిట్‌ల రికార్డ్ ఉంచడానికి (ఆ సెలూన్‌లో లాయల్టీ రివార్డ్ ఉంటే, దాని కోసం విజిట్‌లను లెక్కించడానికి కూడా) ఆ సెలూన్ మీ పేరు, మొబైల్ నంబర్‌ను Clozest లో టైప్ చేయవచ్చు. వాటిని ఆ సెలూన్ మాత్రమే చూస్తుంది. ఆ సెలూన్‌లో మీ చివరి విజిట్ తర్వాత 12 నెలల వరకు వాటిని ఉంచుతాము. |
| hi | — | जब आप बिना बुकिंग के ऐसे सैलून में जाते हैं जो Clozest इस्तेमाल करता है, तो सैलून आपकी विज़िट का रिकॉर्ड रखने के लिए (और, अगर सैलून में लॉयल्टी इनाम है, तो उनकी गिनती के लिए) आपका नाम और मोबाइल नंबर Clozest में लिख सकता है। इन्हें केवल वही सैलून देखता है। उस सैलून में आपकी आख़िरी विज़िट के 12 महीने बाद तक इन्हें रखा जाता है। |
| ta | — | Clozest பயன்படுத்தும் சலூனுக்கு நீங்கள் புக்கிங் இல்லாமல் சென்றால், உங்கள் வருகைகளின் பதிவுக்காக (அந்தச் சலூனில் லாயல்டி ரிவார்டு இருந்தால், அதற்காக வருகைகளை எண்ணவும்) அந்தச் சலூன் உங்கள் பெயரையும் மொபைல் நம்பரையும் Clozest-இல் டைப் செய்யலாம். அந்தச் சலூன் மட்டுமே அவற்றைப் பார்க்கும். அந்தச் சலூனில் உங்கள் கடைசி வருகைக்குப் பிறகு 12 மாதங்கள் வரை அவை வைக்கப்படும். |
| kn | — | Clozest ಬಳಸುವ ಸಲೂನ್‌ಗೆ ನೀವು ಬುಕಿಂಗ್ ಇಲ್ಲದೆ ಹೋದರೆ, ನಿಮ್ಮ ಭೇಟಿಗಳ ದಾಖಲೆ ಇಡಲು (ಮತ್ತು ಆ ಸಲೂನ್‌ನಲ್ಲಿ ಲಾಯಲ್ಟಿ ರಿವಾರ್ಡ್ ಇದ್ದರೆ, ಅದಕ್ಕಾಗಿ ಭೇಟಿಗಳನ್ನು ಎಣಿಸಲು) ಆ ಸಲೂನ್ ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಮೊಬೈಲ್ ನಂಬರ್ ಅನ್ನು Clozest ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಬಹುದು. ಅವುಗಳನ್ನು ಆ ಸಲೂನ್ ಮಾತ್ರ ನೋಡುತ್ತದೆ. ಆ ಸಲೂನ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಕೊನೆಯ ಭೇಟಿಯ ನಂತರ 12 ತಿಂಗಳವರೆಗೆ ಅವುಗಳನ್ನು ಇಡಲಾಗುತ್ತದೆ. |
| mr | — | Clozest वापरणाऱ्या सलूनमध्ये तुम्ही बुकिंगशिवाय गेलात, तर तुमच्या भेटींची नोंद ठेवण्यासाठी (आणि त्या सलूनचे लॉयल्टी बक्षीस असेल, तर त्यासाठी भेटी मोजण्यासाठी) ते सलून तुमचे नाव आणि मोबाईल नंबर Clozest मध्ये टाइप करू शकते. ते फक्त त्या सलूनलाच दिसतात. त्या सलूनमधील तुमच्या शेवटच्या भेटीनंतर 12 महिन्यांपर्यंत ते ठेवले जातात. |

### `privacy.json` · `walkIn2 (new)`

3.3

| Language | Before | After |
|---|---|---|
| en | — | If you say yes at the salon, and you are 18 or older, Clozest sends you WhatsApp messages for that salon: visit reminders and birthday wishes. They pass through Meta (WhatsApp) and our WhatsApp provider (360dialog), and Meta may process them outside India. |
| te | — | మీరు సెలూన్‌లో సరే అంటే, మీకు 18 ఏళ్లు లేదా అంతకంటే ఎక్కువ వయసు ఉంటే, ఆ సెలూన్ కోసం Clozest మీకు WhatsApp మెసేజ్‌లు పంపుతుంది: విజిట్ రిమైండర్లు, పుట్టినరోజు శుభాకాంక్షలు. ఇవి Meta (WhatsApp), మా WhatsApp సేవా సంస్థ (360dialog) ద్వారా వెళ్తాయి, Meta సంస్థ వీటిని భారతదేశం బయట ప్రాసెస్ చేయవచ్చు. |
| hi | — | अगर आप सैलून में हाँ कहते हैं, और आपकी उम्र 18 साल या उससे अधिक है, तो Clozest उस सैलून के लिए आपको WhatsApp मैसेज भेजता है: विज़िट रिमाइंडर और जन्मदिन की शुभकामनाएँ। ये Meta (WhatsApp) और हमारी WhatsApp सेवा देने वाली कंपनी (360dialog) से होकर जाते हैं, और Meta कंपनी इन्हें भारत के बाहर प्रोसेस कर सकती है। |
| ta | — | சலூனில் நீங்கள் சரி சொன்னால், உங்களுக்கு 18 வயது அல்லது அதற்கு மேல் இருந்தால், அந்தச் சலூனுக்காக Clozest உங்களுக்கு WhatsApp மெசேஜ்கள் அனுப்பும்: வருகை நினைவூட்டல்கள், பிறந்தநாள் வாழ்த்துகள். இவை Meta (WhatsApp), எங்கள் WhatsApp சேவை நிறுவனம் (360dialog) வழியாகச் செல்கின்றன; Meta நிறுவனம் இவற்றை இந்தியாவுக்கு வெளியே செயலாக்கலாம். |
| kn | — | ನೀವು ಸಲೂನ್‌ನಲ್ಲಿ ಸರಿ ಅಂದರೆ, ಮತ್ತು ನಿಮಗೆ 18 ವರ್ಷ ಅಥವಾ ಅದಕ್ಕಿಂತ ಹೆಚ್ಚು ವಯಸ್ಸಾಗಿದ್ದರೆ, ಆ ಸಲೂನ್‌ಗಾಗಿ Clozest ನಿಮಗೆ WhatsApp ಮೆಸೇಜ್‌ಗಳನ್ನು ಕಳುಹಿಸುತ್ತದೆ: ಭೇಟಿಯ ರಿಮೈಂಡರ್‌ಗಳು ಮತ್ತು ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು. ಇವು Meta (WhatsApp) ಮತ್ತು ನಮ್ಮ WhatsApp ಸೇವಾ ಸಂಸ್ಥೆ (360dialog) ಮೂಲಕ ಹೋಗುತ್ತವೆ, ಮತ್ತು Meta ಸಂಸ್ಥೆ ಇವುಗಳನ್ನು ಭಾರತದ ಹೊರಗೆ ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಬಹುದು. |
| mr | — | तुम्ही सलूनमध्ये हो म्हणालात, आणि तुमचे वय 18 किंवा त्याहून अधिक असेल, तर Clozest त्या सलूनसाठी तुम्हाला WhatsApp मेसेज पाठवते: भेटीचे रिमाइंडर आणि वाढदिवसाच्या शुभेच्छा. हे Meta (WhatsApp) आणि आमची WhatsApp सेवा देणारी कंपनी (360dialog) यांच्यामार्फत जातात, आणि Meta कंपनी ते भारताबाहेर प्रोसेस करू शकते. |

### `privacy.json` · `walkIn3 (new)`

**Round 8 (Lakshmi, 18 Dec): translated** (drafts.md §10.1); the five rows are the customer app's `lakshmi/round8-privacy` `09d4e23`, copied.

3.3

| Language | Before | After |
|---|---|---|
| en | — | They all come from one Clozest number, +91 63016 47629. Reply STOP to stop all WhatsApp messages from Clozest, for every salon. We then also delete the birthdays salons hold for your number. We keep your STOP so it goes on working. To get messages again from the salons you said yes to, send START to +91 63016 47629. |
| te | — | ఇవన్నీ ఒకే Clozest నంబర్ +91 63016 47629 నుంచి వస్తాయి. అన్ని సెలూన్ల కోసం Clozest నుంచి వచ్చే అన్ని WhatsApp మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. అప్పుడు మీ నంబర్ కోసం సెలూన్ల దగ్గర ఉన్న పుట్టినరోజులను కూడా తొలగిస్తాము. మీ STOP పని చేస్తూనే ఉండేలా దాన్ని మేము ఉంచుకుంటాము. మీరు సరే అన్న సెలూన్ల నుంచి మళ్లీ మెసేజ్‌లు కావాలంటే, +91 63016 47629 కి START అని పంపండి. |
| hi | — | ये सब एक ही Clozest नंबर, +91 63016 47629, से आते हैं। हर सैलून के लिए Clozest के सारे WhatsApp मैसेज रोकने के लिए STOP लिखकर जवाब दें। तब हम आपके नंबर के लिए सैलून के पास रखे जन्मदिन भी हटा देते हैं। आपका STOP हम सँभालकर रखते हैं, ताकि वह आगे भी काम करता रहे। जिन सैलून को आपने हाँ कहा था, उनसे फिर से मैसेज पाने के लिए +91 63016 47629 पर START भेजें। |
| ta | — | இவை எல்லாம் ஒரே Clozest நம்பர் +91 63016 47629-இலிருந்து வரும். எல்லா சலூன்களுக்கும், Clozest-இலிருந்து வரும் எல்லா WhatsApp மெசேஜ்களையும் நிறுத்த STOP என்று பதில் அனுப்புங்கள். அப்போது உங்கள் நம்பருக்காக சலூன்களிடம் உள்ள பிறந்தநாட்களையும் நீக்குவோம். உங்கள் STOP தொடர்ந்து வேலை செய்ய, அதை நாங்கள் வைத்திருப்போம். நீங்கள் சரி சொன்ன சலூன்களிடமிருந்து மீண்டும் மெசேஜ்கள் பெற, +91 63016 47629-க்கு START என்று அனுப்புங்கள். |
| kn | — | ಇವೆಲ್ಲವೂ ಒಂದೇ Clozest ನಂಬರ್ +91 63016 47629 ನಿಂದ ಬರುತ್ತವೆ. ಎಲ್ಲಾ ಸಲೂನ್‌ಗಳಿಗೂ Clozest ನಿಂದ ಬರುವ ಎಲ್ಲಾ WhatsApp ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. ಆಗ ನಿಮ್ಮ ನಂಬರ್‌ಗಾಗಿ ಸಲೂನ್‌ಗಳ ಬಳಿ ಇರುವ ಹುಟ್ಟುಹಬ್ಬಗಳನ್ನೂ ನಾವು ಅಳಿಸುತ್ತೇವೆ. ನಿಮ್ಮ STOP ಮುಂದೆಯೂ ಕೆಲಸ ಮಾಡಲು, ಅದನ್ನು ನಾವು ಇಟ್ಟುಕೊಳ್ಳುತ್ತೇವೆ. ನೀವು ಸರಿ ಅಂದ ಸಲೂನ್‌ಗಳಿಂದ ಮತ್ತೆ ಮೆಸೇಜ್‌ಗಳು ಬೇಕಿದ್ದರೆ, +91 63016 47629 ಗೆ START ಎಂದು ಕಳುಹಿಸಿ. |
| mr | — | हे सगळे एकाच Clozest नंबरवरून, +91 63016 47629, येतात. प्रत्येक सलूनसाठी Clozest कडून येणारे सगळे WhatsApp मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. मग तुमच्या नंबरसाठी सलूनकडे असलेले वाढदिवसही आम्ही काढून टाकतो. तुमचा STOP पुढेही लागू राहावा म्हणून आम्ही तो जपून ठेवतो. तुम्ही हो म्हणालेल्या सलूनकडून पुन्हा मेसेज हवे असतील, तर +91 63016 47629 वर START पाठवा. |


### `privacy.json` · `walkIn4 (new)`

**Round 8 (Lakshmi, 18 Dec):** drafts.md §10.1, its own bullet after `walkIn3`; as the customer app's `lakshmi/round8-privacy` `09d4e23`.

| Language | Before | After |
|---|---|---|
| en | — | To have a salon's record of your number removed, write to us or WhatsApp +91 63016 47629. |
| te | — | ఒక సెలూన్ దగ్గర ఉన్న మీ నంబర్ రికార్డ్ తీసేయించాలంటే, మాకు రాయండి లేదా +91 63016 47629 కి WhatsApp చేయండి. |
| hi | — | किसी सैलून के पास आपके नंबर का रिकॉर्ड हटवाने के लिए, हमें लिखें या +91 63016 47629 पर WhatsApp करें। |
| ta | — | ஒரு சலூனிடம் உள்ள உங்கள் நம்பரின் பதிவை நீக்க, எங்களுக்கு எழுதுங்கள் அல்லது +91 63016 47629-க்கு WhatsApp செய்யுங்கள். |
| kn | — | ಒಂದು ಸಲೂನ್ ಬಳಿ ಇರುವ ನಿಮ್ಮ ನಂಬರ್‌ನ ದಾಖಲೆಯನ್ನು ತೆಗೆಸಲು, ನಮಗೆ ಬರೆಯಿರಿ ಅಥವಾ +91 63016 47629 ಗೆ WhatsApp ಮಾಡಿ. |
| mr | — | एखाद्या सलूनकडील तुमच्या नंबरची नोंद काढून टाकण्यासाठी, आम्हाला लिहा किंवा +91 63016 47629 वर WhatsApp करा. |

### `auth.json` · `agreePoint2`

3.3

| Language | Before | After |
|---|---|---|
| en | The salon you book sees your name, and your number only until the booking is over. | The salons you book see your name and your number. |
| te | మీరు బుక్ చేసిన సెలూన్‌కు మీ పేరు కనిపిస్తుంది, మీ నంబర్ బుకింగ్ పూర్తయ్యే వరకు మాత్రమే. | మీరు బుక్ చేసే సెలూన్లకు మీ పేరు, మీ నంబర్ కనిపిస్తాయి. |
| hi | जिस सैलून में आप बुक करें वह आपका नाम देखता है, और आपका नंबर केवल बुकिंग ख़त्म होने तक। | आप जिन सैलून में बुक करें, वे आपका नाम और आपका नंबर देखते हैं। |
| ta | நீங்கள் புக் செய்யும் சலூன் உங்கள் பெயரைப் பார்க்கும், உங்கள் நம்பரை புக்கிங் முடியும் வரை மட்டும். | நீங்கள் புக் செய்யும் சலூன்கள் உங்கள் பெயரையும் உங்கள் நம்பரையும் பார்க்கும். |
| kn | ನೀವು ಬುಕ್ ಮಾಡುವ ಸಲೂನ್‌ಗೆ ನಿಮ್ಮ ಹೆಸರು ಕಾಣುತ್ತದೆ, ನಿಮ್ಮ ನಂಬರ್ ಬುಕಿಂಗ್ ಮುಗಿಯುವವರೆಗೆ ಮಾತ್ರ. | ನೀವು ಬುಕ್ ಮಾಡುವ ಸಲೂನ್‌ಗಳಿಗೆ ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ನಿಮ್ಮ ನಂಬರ್ ಕಾಣುತ್ತದೆ. |
| mr | तुम्ही बुक करता त्या सलूनला तुमचे नाव दिसते, आणि तुमचा नंबर फक्त बुकिंग संपेपर्यंत. | तुम्ही बुक करता त्या सलूनना तुमचे नाव आणि तुमचा नंबर दिसतो. |

### `booking screen (new key; file chosen by the developer)` · `the booking-screen line`

3.3

| Language | Before | After |
|---|---|---|
| en | — | The salon sees your name and number. |
| te | — | సెలూన్‌కి మీ పేరు, నంబర్ కనిపిస్తాయి. |
| hi | — | सैलून आपका नाम और नंबर देखता है। |
| ta | — | சலூன் உங்கள் பெயரையும் நம்பரையும் பார்க்கும். |
| kn | — | ಸಲೂನ್‌ಗೆ ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ನಂಬರ್ ಕಾಣುತ್ತದೆ. |
| mr | — | सलूनला तुमचे नाव आणि नंबर दिसतो. |

### `profile.json` · `birthday label (new)`

Round 8 (Lakshmi, 18 Dec): month first, as the picker (partner `lakshmi/round8-b2` `5d59c63`, customer `lakshmi/round8-b2` `4f66aa4`).

3.3: the same words as the partner walk-in form's `day.walkInBirthday`, so both apps say it one way.

| Language | Before | After |
|---|---|---|
| en | — | Birthday (month and day, optional) |
| te | — | పుట్టినరోజు (నెల, తేదీ; ఇష్టమైతేనే) |
| hi | — | जन्मदिन (महीना और तारीख़, चाहें तो) |
| ta | — | பிறந்தநாள் (மாதம், தேதி; விருப்பப்பட்டால்) |
| kn | — | ಹುಟ್ಟುಹಬ್ಬ (ತಿಂಗಳು ಮತ್ತು ದಿನಾಂಕ, ಬೇಕಿದ್ದರೆ ಮಾತ್ರ) |
| mr | — | वाढदिवस (महिना आणि तारीख, ऐच्छिक) |

### `profile.json` · `birthday line (new)`

3.3 (round 5: the owners)

| Language | Before | After |
|---|---|---|
| en | — | The owners of salons you visited in the last 12 months see it and can wish you on the day. Remove it any time. |
| te | — | గత 12 నెలల్లో మీరు వెళ్లిన సెలూన్ల ఓనర్లకు ఇది కనిపిస్తుంది, ఆ రోజు వారు మీకు శుభాకాంక్షలు చెప్పవచ్చు. ఎప్పుడైనా తీసేయవచ్చు. |
| hi | — | पिछले 12 महीनों में जिन सैलून में आप गए, उनके मालिक इसे देखते हैं और उस दिन आपको शुभकामना दे सकते हैं। इसे कभी भी हटा सकते हैं। |
| ta | — | கடந்த 12 மாதங்களில் நீங்கள் சென்ற சலூன்களின் ஓனர்கள் இதைப் பார்ப்பார்கள், அன்று உங்களுக்கு வாழ்த்துச் சொல்லலாம். எப்போது வேண்டுமானாலும் நீக்கலாம். |
| kn | — | ಕಳೆದ 12 ತಿಂಗಳಲ್ಲಿ ನೀವು ಹೋದ ಸಲೂನ್‌ಗಳ ಮಾಲೀಕರಿಗೆ ಇದು ಕಾಣುತ್ತದೆ, ಆ ದಿನ ಅವರು ನಿಮಗೆ ಶುಭಾಶಯ ಹೇಳಬಹುದು. ಯಾವಾಗ ಬೇಕಾದರೂ ತೆಗೆದುಹಾಕಬಹುದು. |
| mr | — | गेल्या 12 महिन्यांत तुम्ही गेलेल्या सलूनच्या मालकांना हा दिसतो, आणि त्या दिवशी ते तुम्हाला शुभेच्छा देऊ शकतात. कधीही काढून टाकता येतो. |

## Backend notice

### `notices/<lang>.properties (new key)` · `F5 launch notice`

Section 5, F5, **round 7** (`9fb6545`): the trial gives Clozest Pro, with up to 150 WhatsApp messages a month. Before is round 6.
The same words as the backend notice `SUBSCRIPTION_NEW_PLANS` (lakshmi/trial-pro), where the blank is `{day}` and "read them"
has no brackets, as the notice itself opens Terms.

| Language | Before (round 6) | After (round 7) |
|---|---|---|
| en | New plans. Clozest now has three plans: Clozest Start ₹499, Clozest Grow ₹999 and Clozest Pro ₹1,999 a month. Your salon has everything in Clozest Grow, at no extra cost, for at least 30 days from {release date}. See what each plan gives and pick yours in Subscription before then. Our terms, refund policy and privacy policy changed on {release date}: [read them]. | New plans. Clozest now has three plans: Clozest Start ₹499, Clozest Grow ₹999 and Clozest Pro ₹1,999 a month. Your salon has everything in Clozest Pro, at no extra cost, for at least 30 days from {release date}, with up to 150 WhatsApp messages a month. See what each plan gives and pick yours in Subscription before then. Our terms, refund policy and privacy policy changed on {release date}: [read them]. |
| te | కొత్త ప్లాన్లు. Clozest లో ఇప్పుడు మూడు ప్లాన్లు ఉన్నాయి: నెలకు Clozest Start ₹499, Clozest Grow ₹999, Clozest Pro ₹1,999. {release date} నుండి కనీసం 30 రోజుల వరకు మీ సెలూన్‌కి Clozest Grow లో ఉన్నవన్నీ ఉంటాయి, అదనంగా ఏమీ కట్టక్కర్లేదు. ప్రతి ప్లాన్‌లో ఏమి వస్తుందో చూసి, ఆ లోపు “సబ్‌స్క్రిప్షన్” లో మీ ప్లాన్ ఎంచుకోండి. మా నిబంధనలు, రిఫండ్ పాలసీ, ప్రైవసీ పాలసీ {release date} న మారాయి: [వాటిని చదవండి]. | కొత్త ప్లాన్లు. Clozest లో ఇప్పుడు మూడు ప్లాన్లు ఉన్నాయి: నెలకు Clozest Start ₹499, Clozest Grow ₹999, Clozest Pro ₹1,999. {release date} నుండి కనీసం 30 రోజుల వరకు మీ సెలూన్‌కి Clozest Pro లో ఉన్నవన్నీ ఉంటాయి, నెలకు 150 వరకు WhatsApp మెసేజ్‌లతో, అదనంగా ఏమీ కట్టక్కర్లేదు. ప్రతి ప్లాన్‌లో ఏమి వస్తుందో చూసి, ఆ లోపు “సబ్‌స్క్రిప్షన్” లో మీ ప్లాన్ ఎంచుకోండి. మా నిబంధనలు, రిఫండ్ పాలసీ, ప్రైవసీ పాలసీ {release date} న మారాయి: [వాటిని చదవండి]. |
| hi | नए प्लान। Clozest में अब तीन प्लान हैं: Clozest Start ₹499, Clozest Grow ₹999 और Clozest Pro ₹1,999 महीना। आपके सैलून को {release date} से कम से कम 30 दिन तक Clozest Grow का सब कुछ मिलता है, बिना कोई अलग पैसा दिए। हर प्लान में क्या मिलता है देखें और उससे पहले “सब्सक्रिप्शन” में अपना प्लान चुनें। हमारी शर्तें, रिफ़ंड पॉलिसी और प्राइवेसी पॉलिसी {release date} को बदली हैं: [इन्हें पढ़ें]। | नए प्लान। Clozest में अब तीन प्लान हैं: Clozest Start ₹499, Clozest Grow ₹999 और Clozest Pro ₹1,999 महीना। आपके सैलून को {release date} से कम से कम 30 दिन तक Clozest Pro का सब कुछ मिलता है, बिना कोई अलग पैसा दिए, महीने में 150 तक WhatsApp मैसेज के साथ। हर प्लान में क्या मिलता है देखें और उससे पहले “सब्सक्रिप्शन” में अपना प्लान चुनें। हमारी शर्तें, रिफ़ंड पॉलिसी और प्राइवेसी पॉलिसी {release date} को बदली हैं: [इन्हें पढ़ें]। |
| ta | புதிய பிளான்கள். Clozest-இல் இப்போது மூன்று பிளான்கள்: மாதம் Clozest Start ₹499, Clozest Grow ₹999, Clozest Pro ₹1,999. {release date} முதல் குறைந்தது 30 நாட்கள் வரை உங்கள் சலூனுக்கு Clozest Grow-இல் உள்ள எல்லாமும் உண்டு, கூடுதல் கட்டணம் இல்லாமல். ஒவ்வொரு பிளானிலும் என்ன கிடைக்கும் என்று பார்த்து, அதற்குள் “சப்ஸ்கிரிப்ஷன்”-இல் உங்கள் பிளானைத் தேர்ந்தெடுங்கள். எங்கள் விதிமுறைகள், ரீஃபண்ட் பாலிசி, பிரைவசி பாலிசி {release date} அன்று மாறின: [அவற்றைப் படியுங்கள்]. | புதிய பிளான்கள். Clozest-இல் இப்போது மூன்று பிளான்கள்: மாதம் Clozest Start ₹499, Clozest Grow ₹999, Clozest Pro ₹1,999. {release date} முதல் குறைந்தது 30 நாட்கள் வரை உங்கள் சலூனுக்கு Clozest Pro-இல் உள்ள எல்லாமும் உண்டு, மாதம் 150 வரை WhatsApp மெசேஜ்களுடன், கூடுதல் கட்டணம் இல்லாமல். ஒவ்வொரு பிளானிலும் என்ன கிடைக்கும் என்று பார்த்து, அதற்குள் “சப்ஸ்கிரிப்ஷன்”-இல் உங்கள் பிளானைத் தேர்ந்தெடுங்கள். எங்கள் விதிமுறைகள், ரீஃபண்ட் பாலிசி, பிரைவசி பாலிசி {release date} அன்று மாறின: [அவற்றைப் படியுங்கள்]. |
| kn | ಹೊಸ ಪ್ಲಾನ್‌ಗಳು. Clozest ನಲ್ಲಿ ಈಗ ಮೂರು ಪ್ಲಾನ್‌ಗಳಿವೆ: ತಿಂಗಳಿಗೆ Clozest Start ₹499, Clozest Grow ₹999 ಮತ್ತು Clozest Pro ₹1,999. {release date} ರಿಂದ ಕನಿಷ್ಠ 30 ದಿನ ನಿಮ್ಮ ಸಲೂನ್‌ಗೆ Clozest Grow ನಲ್ಲಿರುವ ಎಲ್ಲವೂ ಸಿಗುತ್ತದೆ, ಹೆಚ್ಚುವರಿ ಹಣ ಇಲ್ಲದೆ. ಪ್ರತಿ ಪ್ಲಾನ್‌ನಲ್ಲಿ ಏನು ಸಿಗುತ್ತದೆ ಎಂದು ನೋಡಿ, ಅದರೊಳಗೆ “ಸಬ್‌ಸ್ಕ್ರಿಪ್ಷನ್” ನಲ್ಲಿ ನಿಮ್ಮ ಪ್ಲಾನ್ ಆರಿಸಿ. ನಮ್ಮ ನಿಯಮಗಳು, ರೀಫಂಡ್ ಪಾಲಿಸಿ ಮತ್ತು ಪ್ರೈವಸಿ ಪಾಲಿಸಿ {release date} ರಂದು ಬದಲಾಗಿವೆ: [ಅವುಗಳನ್ನು ಓದಿ]. | ಹೊಸ ಪ್ಲಾನ್‌ಗಳು. Clozest ನಲ್ಲಿ ಈಗ ಮೂರು ಪ್ಲಾನ್‌ಗಳಿವೆ: ತಿಂಗಳಿಗೆ Clozest Start ₹499, Clozest Grow ₹999 ಮತ್ತು Clozest Pro ₹1,999. {release date} ರಿಂದ ಕನಿಷ್ಠ 30 ದಿನ ನಿಮ್ಮ ಸಲೂನ್‌ಗೆ Clozest Pro ನಲ್ಲಿರುವ ಎಲ್ಲವೂ ಸಿಗುತ್ತದೆ, ತಿಂಗಳಿಗೆ 150 ರವರೆಗೆ WhatsApp ಮೆಸೇಜ್‌ಗಳ ಜೊತೆ, ಹೆಚ್ಚುವರಿ ಹಣ ಇಲ್ಲದೆ. ಪ್ರತಿ ಪ್ಲಾನ್‌ನಲ್ಲಿ ಏನು ಸಿಗುತ್ತದೆ ಎಂದು ನೋಡಿ, ಅದರೊಳಗೆ “ಸಬ್‌ಸ್ಕ್ರಿಪ್ಷನ್” ನಲ್ಲಿ ನಿಮ್ಮ ಪ್ಲಾನ್ ಆರಿಸಿ. ನಮ್ಮ ನಿಯಮಗಳು, ರೀಫಂಡ್ ಪಾಲಿಸಿ ಮತ್ತು ಪ್ರೈವಸಿ ಪಾಲಿಸಿ {release date} ರಂದು ಬದಲಾಗಿವೆ: [ಅವುಗಳನ್ನು ಓದಿ]. |
| mr | नवीन प्लॅन. Clozest मध्ये आता तीन प्लॅन आहेत: महिन्याला Clozest Start ₹499, Clozest Grow ₹999 आणि Clozest Pro ₹1,999. {release date} पासून किमान 30 दिवस तुमच्या सलूनला Clozest Grow मधले सगळे मिळते, कोणतेही जास्तीचे पैसे न भरता. प्रत्येक प्लॅनमध्ये काय मिळते ते पाहा आणि त्याआधी “सबस्क्रिप्शन” मध्ये तुमचा प्लॅन निवडा. आमच्या अटी, रिफंड पॉलिसी आणि प्रायव्हसी पॉलिसी {release date} रोजी बदलल्या आहेत: [त्या वाचा]. | नवीन प्लॅन. Clozest मध्ये आता तीन प्लॅन आहेत: महिन्याला Clozest Start ₹499, Clozest Grow ₹999 आणि Clozest Pro ₹1,999. {release date} पासून किमान 30 दिवस तुमच्या सलूनला Clozest Pro मधले सगळे मिळते, महिन्याला 150 पर्यंत WhatsApp मेसेजसह, कोणतेही जास्तीचे पैसे न भरता. प्रत्येक प्लॅनमध्ये काय मिळते ते पाहा आणि त्याआधी “सबस्क्रिप्शन” मध्ये तुमचा प्लॅन निवडा. आमच्या अटी, रिफंड पॉलिसी आणि प्रायव्हसी पॉलिसी {release date} रोजी बदलल्या आहेत: [त्या वाचा]. |

### `notices/<lang>.properties` · `SHOP_APPROVED.trialPlan` (F10, round 7)

F10 round 7 (`9fb6545`): the approval message names the Pro trial and the three plans. In the files the text starts with a space
(`\ `), as today. {start}, {grow}, {pro} are filled from the plan catalogue with Indian grouping (₹1,999). As in lakshmi/trial-pro.

| Language | Before | After |
|---|---|---|
| en | Your free trial runs until {day}; then {plan}, ₹{price} a month. Nothing to pay now. | Your free trial, with everything in Clozest Pro, runs until {day}. Before then, pick your plan in Subscription: Clozest Start ₹{start}, Clozest Grow ₹{grow} or Clozest Pro ₹{pro} a month. Nothing to pay now. |
| te | మీ ఫ్రీ ట్రయల్ {day} వరకు ఉంది; తర్వాత {plan}, నెలకు ₹{price}. ఇప్పుడు ఏమీ కట్టక్కర్లేదు. | Clozest Pro లో ఉన్నవన్నీ ఉండే మీ ఫ్రీ ట్రయల్ {day} వరకు ఉంది. ఆ లోపు “సబ్‌స్క్రిప్షన్” లో మీ ప్లాన్ ఎంచుకోండి: నెలకు Clozest Start ₹{start}, Clozest Grow ₹{grow} లేదా Clozest Pro ₹{pro}. ఇప్పుడు ఏమీ కట్టక్కర్లేదు. |
| hi | आपका फ़्री ट्रायल {day} तक है; उसके बाद {plan}, ₹{price} महीना। अभी कुछ नहीं देना है। | आपका फ़्री ट्रायल, Clozest Pro के सब कुछ के साथ, {day} तक है। उससे पहले “सब्सक्रिप्शन” में अपना प्लान चुनें: Clozest Start ₹{start}, Clozest Grow ₹{grow} या Clozest Pro ₹{pro} महीना। अभी कुछ नहीं देना है। |
| ta | உங்கள் இலவச ட்ரையல் {day} வரை; அதன் பிறகு {plan}, மாதம் ₹{price}. இப்போது எதுவும் கட்ட வேண்டாம். | Clozest Pro-இல் உள்ள எல்லாமும் கொண்ட உங்கள் இலவச ட்ரையல் {day} வரை இருக்கும். அதற்குள் “சப்ஸ்கிரிப்ஷன்”-இல் உங்கள் பிளானைத் தேர்ந்தெடுங்கள்: மாதம் Clozest Start ₹{start}, Clozest Grow ₹{grow} அல்லது Clozest Pro ₹{pro}. இப்போது எதுவும் கட்ட வேண்டாம். |
| kn | ನಿಮ್ಮ ಉಚಿತ ಟ್ರಯಲ್ {day} ವರೆಗೆ ಇದೆ; ನಂತರ {plan}, ತಿಂಗಳಿಗೆ ₹{price}. ಈಗ ಏನೂ ಕಟ್ಟಬೇಕಿಲ್ಲ. | Clozest Pro ನಲ್ಲಿರುವ ಎಲ್ಲವೂ ಇರುವ ನಿಮ್ಮ ಉಚಿತ ಟ್ರಯಲ್ {day} ವರೆಗೆ ಇದೆ. ಅದರೊಳಗೆ “ಸಬ್‌ಸ್ಕ್ರಿಪ್ಷನ್” ನಲ್ಲಿ ನಿಮ್ಮ ಪ್ಲಾನ್ ಆರಿಸಿ: ತಿಂಗಳಿಗೆ Clozest Start ₹{start}, Clozest Grow ₹{grow} ಅಥವಾ Clozest Pro ₹{pro}. ಈಗ ಏನೂ ಕಟ್ಟಬೇಕಿಲ್ಲ. |
| mr | तुमची फ्री ट्रायल {day} पर्यंत आहे; नंतर {plan}, महिन्याला ₹{price}. आत्ता काही भरायचे नाही. | Clozest Pro मधले सगळे असलेली तुमची फ्री ट्रायल {day} पर्यंत आहे. त्याआधी “सबस्क्रिप्शन” मध्ये तुमचा प्लॅन निवडा: महिन्याला Clozest Start ₹{start}, Clozest Grow ₹{grow} किंवा Clozest Pro ₹{pro}. आता काहीही भरायचे नाही. |

### `plans screens (design/plans; key chosen by Riya)` · `cap line under Grow and Pro (new)`

2.2, Round 7 (`9fb6545`): the free trial gives Clozest Pro. Before is the round 5/6 After; only the trial words change. The trial's cap is 150 (a paid Pro month: 300).

| Language | Before | After |
|---|---|---|
| en | Up to 150 WhatsApp messages a month (Pro: 300). After that, none until the 1st. | Up to 150 WhatsApp messages a month (Pro: 300; the free trial: 150). After that, none until the 1st. |
| te | నెలకు 150 WhatsApp మెసేజ్‌ల వరకు (Pro: 300). ఆ తర్వాత, 1వ తేదీ వరకు ఏమీ వెళ్లవు. | నెలకు 150 WhatsApp మెసేజ్‌ల వరకు (Pro: 300; ఫ్రీ ట్రయల్: 150). ఆ తర్వాత, 1వ తేదీ వరకు ఏమీ వెళ్లవు. |
| hi | महीने में 150 WhatsApp मैसेज तक (Pro: 300)। उसके बाद, 1 तारीख़ तक कोई नहीं जाता। | महीने में 150 WhatsApp मैसेज तक (Pro: 300; फ़्री ट्रायल: 150)। उसके बाद, 1 तारीख़ तक कोई नहीं जाता। |
| ta | மாதம் 150 WhatsApp மெசேஜ்கள் வரை (Pro: 300). அதன் பிறகு, 1-ஆம் தேதி வரை எதுவும் போகாது. | மாதம் 150 WhatsApp மெசேஜ்கள் வரை (Pro: 300; இலவச ட்ரையல்: 150). அதன் பிறகு, 1-ஆம் தேதி வரை எதுவும் போகாது. |
| kn | ತಿಂಗಳಿಗೆ 150 WhatsApp ಮೆಸೇಜ್‌ಗಳವರೆಗೆ (Pro: 300). ಅದರ ನಂತರ, 1ನೇ ತಾರೀಖಿನವರೆಗೆ ಯಾವುದೂ ಹೋಗುವುದಿಲ್ಲ. | ತಿಂಗಳಿಗೆ 150 WhatsApp ಮೆಸೇಜ್‌ಗಳವರೆಗೆ (Pro: 300; ಉಚಿತ ಟ್ರಯಲ್: 150). ಅದರ ನಂತರ, 1ನೇ ತಾರೀಖಿನವರೆಗೆ ಯಾವುದೂ ಹೋಗುವುದಿಲ್ಲ. |
| mr | महिन्याला 150 पर्यंत WhatsApp मेसेज (Pro: 300). त्यानंतर, 1 तारखेपर्यंत एकही जात नाही. | महिन्याला 150 पर्यंत WhatsApp मेसेज (Pro: 300; फ्री ट्रायल: 150). त्यानंतर, 1 तारखेपर्यंत एकही जात नाही. |

### `loyalty.json (app branch feat/grow-pro-app)` · `terms`

Round 8 (Lakshmi, 18 Dec): Pooja's `{nth}` (the app's `ordinal()`: hi पहली…चौथी then 6वीं, mr पहिल्या…चौथ्या then 6व्या, te 6వ, ta 6-வது, kn 6ನೇ) in place of `{every}`+suffix; After as partner `lakshmi/terms-nth` `b001659`.

3.5, Round 7 (`9fb6545`): the free trial gives Clozest Pro. Before is the round 5/6 After; only the trial words change. A reward kept after the salon leaves Pro (or the trial ends) ends after 30 days, and no new visits count.

| Language | Before | After |
|---|---|---|
| en | Every {every}th visit {percent}% off at this salon. A visit counts once it is done, one a day. Visits, and a reward you've earned, count for 12 months after your last visit. With an offer, each service gets the lower price, and the reward is used when it lowers any service. If this reward ends at the salon, a reward you've earned stays for 30 days. If the salon closes on Clozest, its rewards end. | Every {nth} visit {percent}% off at this salon. A visit counts once it is done, one a day. Visits, and a reward you've earned, count for 12 months after your last visit. With an offer, each service gets the lower price, and the reward is used when it lowers any service. If this reward ends at the salon, a reward you've earned stays for 30 days, then ends, and no new visits count. If the salon closes on Clozest, its rewards end. |
| te | ఈ సెలూన్‌లో ప్రతి {every}వ విజిట్‌కు {percent}% డిస్కౌంట్. విజిట్ పూర్తయ్యాకే లెక్కలోకి వస్తుంది, రోజుకి ఒకటి. విజిట్‌లు, మీరు సంపాదించిన రివార్డ్, మీ చివరి విజిట్ తర్వాత 12 నెలల వరకు లెక్కలో ఉంటాయి. ఆఫర్ ఉంటే, ప్రతి సర్వీస్‌కి తక్కువ ధరే వస్తుంది; రివార్డ్ ఏదైనా ఒక సర్వీస్ ధరను తగ్గిస్తేనే దాన్ని వాడతారు. ఈ సెలూన్‌లో ఈ రివార్డ్ ఆగిపోతే, మీరు సంపాదించిన రివార్డ్ 30 రోజులు ఉంటుంది. సెలూన్ Clozest లో మూతపడితే, దాని రివార్డ్‌లు ముగుస్తాయి. | ఈ సెలూన్‌లో ప్రతి {nth} విజిట్‌కు {percent}% డిస్కౌంట్. విజిట్ పూర్తయ్యాకే లెక్కలోకి వస్తుంది, రోజుకి ఒకటి. విజిట్‌లు, మీరు సంపాదించిన రివార్డ్, మీ చివరి విజిట్ తర్వాత 12 నెలల వరకు లెక్కలో ఉంటాయి. ఆఫర్ ఉంటే, ప్రతి సర్వీస్‌కి తక్కువ ధరే వస్తుంది; రివార్డ్ ఏదైనా ఒక సర్వీస్ ధరను తగ్గిస్తేనే దాన్ని వాడతారు. ఈ సెలూన్‌లో ఈ రివార్డ్ ఆగిపోతే, మీరు సంపాదించిన రివార్డ్ 30 రోజులు ఉంటుంది, తర్వాత ముగుస్తుంది, కొత్త విజిట్‌లు లెక్కలోకి రావు. సెలూన్ Clozest లో మూతపడితే, దాని రివార్డ్‌లు ముగుస్తాయి. |
| hi | इस सैलून में हर {every}वीं विज़िट पर {percent}% छूट। विज़िट पूरी होने पर गिनी जाती है, दिन में एक। विज़िट, और आपका कमाया हुआ इनाम, आपकी आख़िरी विज़िट के बाद 12 महीने तक गिने रहते हैं। ऑफ़र होने पर हर सर्विस को कम वाला दाम मिलता है, और इनाम तभी इस्तेमाल होता है जब वह किसी सर्विस का दाम कम करे। सैलून में यह इनाम बंद हो, तो कमाया हुआ इनाम 30 दिन तक रहता है। सैलून Clozest पर बंद हो जाए, तो उसके इनाम ख़त्म हो जाते हैं। | इस सैलून में हर {nth} विज़िट पर {percent}% छूट। विज़िट पूरी होने पर गिनी जाती है, दिन में एक। विज़िट, और आपका कमाया हुआ इनाम, आपकी आख़िरी विज़िट के बाद 12 महीने तक गिने रहते हैं। ऑफ़र होने पर हर सर्विस को कम वाला दाम मिलता है, और इनाम तभी इस्तेमाल होता है जब वह किसी सर्विस का दाम कम करे। सैलून में यह इनाम बंद हो, तो कमाया हुआ इनाम 30 दिन तक रहता है, फिर ख़त्म हो जाता है, और नई विज़िट नहीं गिनी जातीं। सैलून Clozest पर बंद हो जाए, तो उसके इनाम ख़त्म हो जाते हैं। |
| ta | இந்த சலூனில் ஒவ்வொரு {every}-வது வருகைக்கும் {percent}% தள்ளுபடி. வருகை முடிந்த பிறகுதான் எண்ணப்படும், நாளுக்கு ஒன்று. வருகைகளும், நீங்கள் பெற்ற ரிவார்டும், உங்கள் கடைசி வருகைக்குப் பிறகு 12 மாதங்கள் வரை கணக்கில் இருக்கும். ஆஃபர் இருந்தால், ஒவ்வொரு சர்வீஸுக்கும் குறைந்த விலை கிடைக்கும்; ஏதாவது ஒரு சர்வீஸின் விலையைக் குறைத்தால் மட்டுமே ரிவார்டு பயன்படுத்தப்படும். இந்த சலூனில் இந்த ரிவார்டு நின்றுவிட்டால், நீங்கள் பெற்ற ரிவார்டு 30 நாட்கள் இருக்கும். சலூன் Clozest-இல் மூடப்பட்டால், அதன் ரிவார்டுகள் முடிந்துவிடும். | இந்த சலூனில் ஒவ்வொரு {nth} வருகைக்கும் {percent}% தள்ளுபடி. வருகை முடிந்த பிறகுதான் எண்ணப்படும், நாளுக்கு ஒன்று. வருகைகளும், நீங்கள் பெற்ற ரிவார்டும், உங்கள் கடைசி வருகைக்குப் பிறகு 12 மாதங்கள் வரை கணக்கில் இருக்கும். ஆஃபர் இருந்தால், ஒவ்வொரு சர்வீஸுக்கும் குறைந்த விலை கிடைக்கும்; ஏதாவது ஒரு சர்வீஸின் விலையைக் குறைத்தால் மட்டுமே ரிவார்டு பயன்படுத்தப்படும். இந்த சலூனில் இந்த ரிவார்டு நின்றுவிட்டால், நீங்கள் பெற்ற ரிவார்டு 30 நாட்கள் இருக்கும், பிறகு முடிந்துவிடும், புதிய வருகைகள் எண்ணப்படாது. சலூன் Clozest-இல் மூடப்பட்டால், அதன் ரிவார்டுகள் முடிந்துவிடும். |
| kn | ಈ ಸಲೂನ್‌ನಲ್ಲಿ ಪ್ರತಿ {every}ನೇ ಭೇಟಿಗೆ {percent}% ಕಡಿಮೆ. ಭೇಟಿ ಮುಗಿದ ಮೇಲೆ ಮಾತ್ರ ಎಣಿಕೆಯಾಗುತ್ತದೆ, ದಿನಕ್ಕೆ ಒಂದು. ಭೇಟಿಗಳು ಮತ್ತು ನೀವು ಗಳಿಸಿದ ರಿವಾರ್ಡ್, ನಿಮ್ಮ ಕೊನೆಯ ಭೇಟಿಯ ನಂತರ 12 ತಿಂಗಳವರೆಗೆ ಲೆಕ್ಕದಲ್ಲಿ ಇರುತ್ತವೆ. ಆಫರ್ ಇದ್ದರೆ, ಪ್ರತಿ ಸರ್ವೀಸ್‌ಗೆ ಕಡಿಮೆ ಬೆಲೆ ಸಿಗುತ್ತದೆ; ಯಾವುದಾದರೂ ಒಂದು ಸರ್ವೀಸ್‌ನ ಬೆಲೆ ಕಡಿಮೆ ಮಾಡಿದರೆ ಮಾತ್ರ ರಿವಾರ್ಡ್ ಬಳಸಲಾಗುತ್ತದೆ. ಈ ಸಲೂನ್‌ನಲ್ಲಿ ಈ ರಿವಾರ್ಡ್ ನಿಂತರೆ, ನೀವು ಗಳಿಸಿದ ರಿವಾರ್ಡ್ 30 ದಿನ ಉಳಿಯುತ್ತದೆ. ಸಲೂನ್ Clozest ನಲ್ಲಿ ಮುಚ್ಚಿದರೆ, ಅದರ ರಿವಾರ್ಡ್‌ಗಳು ಮುಗಿಯುತ್ತವೆ. | ಈ ಸಲೂನ್‌ನಲ್ಲಿ ಪ್ರತಿ {nth} ಭೇಟಿಗೆ {percent}% ಕಡಿಮೆ. ಭೇಟಿ ಮುಗಿದ ಮೇಲೆ ಮಾತ್ರ ಎಣಿಕೆಯಾಗುತ್ತದೆ, ದಿನಕ್ಕೆ ಒಂದು. ಭೇಟಿಗಳು ಮತ್ತು ನೀವು ಗಳಿಸಿದ ರಿವಾರ್ಡ್, ನಿಮ್ಮ ಕೊನೆಯ ಭೇಟಿಯ ನಂತರ 12 ತಿಂಗಳವರೆಗೆ ಲೆಕ್ಕದಲ್ಲಿ ಇರುತ್ತವೆ. ಆಫರ್ ಇದ್ದರೆ, ಪ್ರತಿ ಸರ್ವೀಸ್‌ಗೆ ಕಡಿಮೆ ಬೆಲೆ ಸಿಗುತ್ತದೆ; ಯಾವುದಾದರೂ ಒಂದು ಸರ್ವೀಸ್‌ನ ಬೆಲೆ ಕಡಿಮೆ ಮಾಡಿದರೆ ಮಾತ್ರ ರಿವಾರ್ಡ್ ಬಳಸಲಾಗುತ್ತದೆ. ಈ ಸಲೂನ್‌ನಲ್ಲಿ ಈ ರಿವಾರ್ಡ್ ನಿಂತರೆ, ನೀವು ಗಳಿಸಿದ ರಿವಾರ್ಡ್ 30 ದಿನ ಉಳಿಯುತ್ತದೆ, ನಂತರ ಮುಗಿಯುತ್ತದೆ, ಮತ್ತು ಹೊಸ ಭೇಟಿಗಳು ಎಣಿಕೆಯಾಗುವುದಿಲ್ಲ. ಸಲೂನ್ Clozest ನಲ್ಲಿ ಮುಚ್ಚಿದರೆ, ಅದರ ರಿವಾರ್ಡ್‌ಗಳು ಮುಗಿಯುತ್ತವೆ. |
| mr | या सलूनमध्ये दर {every}व्या भेटीला {percent}% सूट. भेट पूर्ण झाल्यावरच मोजली जाते, दिवसाला एक. भेटी, आणि तुम्ही मिळवलेलं बक्षीस, तुमच्या शेवटच्या भेटीनंतर 12 महिने मोजलेले राहतात. ऑफर असेल तर प्रत्येक सर्व्हिसला कमी किंमत मिळते, आणि बक्षीस तेव्हाच वापरलं जातं जेव्हा ते एखाद्या सर्व्हिसची किंमत कमी करतं. या सलूनमध्ये हे बक्षीस बंद झालं, तर तुम्ही मिळवलेलं बक्षीस 30 दिवस राहतं. सलून Clozest वर बंद झालं, तर त्याची बक्षिसं संपतात. | या सलूनमध्ये दर {nth} भेटीला {percent}% सूट. भेट पूर्ण झाल्यावरच मोजली जाते, दिवसाला एक. भेटी, आणि तुम्ही मिळवलेलं बक्षीस, तुमच्या शेवटच्या भेटीनंतर 12 महिने मोजलेले राहतात. ऑफर असेल तर प्रत्येक सर्व्हिसला कमी किंमत मिळते, आणि बक्षीस तेव्हाच वापरलं जातं जेव्हा ते एखाद्या सर्व्हिसची किंमत कमी करतं. या सलूनमध्ये हे बक्षीस बंद झालं, तर तुम्ही मिळवलेलं बक्षीस 30 दिवस राहतं, मग संपतं, आणि नव्या भेटी मोजल्या जात नाहीत. सलून Clozest वर बंद झालं, तर त्याची बक्षिसं संपतात. |

### `Meta / 360dialog, one template per language` · `T1 REMINDER · usual form`

3.6

| Language | Before | After |
|---|---|---|
| en | — | Reminder: your time at {salon} is today at {time}, with {barber}. Reply STOP to stop messages. |
| te | — | రిమైండర్: {salon} లో మీ టైమ్ ఈరోజు {time} కి, {barber} తో. మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | रिमाइंडर: {salon} में आपका समय आज {time} पर है, {barber} के साथ। मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | நினைவூட்டல்: {salon}-இல் உங்கள் நேரம் இன்று {time}, {barber} உடன். மெசேஜ்களை நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | ರಿಮೈಂಡರ್: {salon} ನಲ್ಲಿ ನಿಮ್ಮ ಸಮಯ ಇಂದು {time} ಕ್ಕೆ, {barber} ಜೊತೆ. ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | रिमाइंडर: {salon} मध्ये तुमची वेळ आज {time} ला आहे, {barber} सोबत. मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `Meta / 360dialog, one template per language` · `T1 REMINDER · first form`

3.6 (the usual words, with the first-message line in place of the STOP line)

| Language | Before | After |
|---|---|---|
| en | — | Reminder: your time at {salon} is today at {time}, with {barber}. You get this because you said yes at {salon}.<br>See {salon} on Clozest: clozest.in/?from={salonCode}<br>Privacy: clozest.in/privacy?lang=en#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| te | — | రిమైండర్: {salon} లో మీ టైమ్ ఈరోజు {time} కి, {barber} తో. మీరు {salon} లో సరే అన్నందుకు ఇది వస్తోంది.<br>Clozest లో {salon} చూడండి: clozest.in/?from={salonCode}<br>ప్రైవసీ: clozest.in/privacy?lang=te#walk-in<br>Clozest నుంచి వచ్చే అన్ని WhatsApp మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | रिमाइंडर: {salon} में आपका समय आज {time} पर है, {barber} के साथ। आपको यह इसलिए मिल रहा है क्योंकि आपने {salon} पर हाँ कहा था।<br>Clozest पर {salon} देखें: clozest.in/?from={salonCode}<br>प्राइवेसी: clozest.in/privacy?lang=hi#walk-in<br>Clozest के सारे WhatsApp मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | நினைவூட்டல்: {salon}-இல் உங்கள் நேரம் இன்று {time}, {barber} உடன். {salon}-இல் நீங்கள் சரி சொன்னதால் இது வருகிறது.<br>Clozest-இல் {salon}-ஐப் பாருங்கள்: clozest.in/?from={salonCode}<br>பிரைவசி: clozest.in/privacy?lang=ta#walk-in<br>Clozest-இலிருந்து வரும் எல்லா WhatsApp மெசேஜ்களையும் நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | ರಿಮೈಂಡರ್: {salon} ನಲ್ಲಿ ನಿಮ್ಮ ಸಮಯ ಇಂದು {time} ಕ್ಕೆ, {barber} ಜೊತೆ. ನೀವು {salon} ನಲ್ಲಿ ಸರಿ ಅಂದಿದ್ದರಿಂದ ಇದು ಬರುತ್ತಿದೆ.<br>Clozest ನಲ್ಲಿ {salon} ನೋಡಿ: clozest.in/?from={salonCode}<br>ಪ್ರೈವಸಿ: clozest.in/privacy?lang=kn#walk-in<br>Clozest ನಿಂದ ಬರುವ ಎಲ್ಲಾ WhatsApp ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | रिमाइंडर: {salon} मध्ये तुमची वेळ आज {time} ला आहे, {barber} सोबत. तुम्ही {salon} मध्ये हो म्हणालात म्हणून हे येत आहे.<br>Clozest वर {salon} पाहा: clozest.in/?from={salonCode}<br>प्रायव्हसी: clozest.in/privacy?lang=mr#walk-in<br>Clozest कडून येणारे सगळे WhatsApp मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `Meta / 360dialog, one template per language` · `T2 COME_BACK · usual form`

3.6

| Language | Before | After |
|---|---|---|
| en | — | Time for your next {service} at {salon}? Reply STOP to stop messages. |
| te | — | {salon} లో మీ తర్వాతి {service} కి టైమ్ అయిందా? మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | {salon} में फिर से {service} कराने का समय हो गया? मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | {salon}-இல் உங்கள் அடுத்த {service}-க்கு நேரம் ஆகிவிட்டதா? மெசேஜ்களை நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | {salon} ನಲ್ಲಿ ನಿಮ್ಮ ಮುಂದಿನ {service} ಗೆ ಸಮಯ ಆಯಿತೇ? ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | {salon} मध्ये पुढच्या {service} ची वेळ झाली का? मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `Meta / 360dialog, one template per language` · `T2 COME_BACK · first form`

3.6 (the usual words, with the first-message line in place of the STOP line)

| Language | Before | After |
|---|---|---|
| en | — | Time for your next {service} at {salon}? You get this because you said yes at {salon}.<br>See {salon} on Clozest: clozest.in/?from={salonCode}<br>Privacy: clozest.in/privacy?lang=en#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| te | — | {salon} లో మీ తర్వాతి {service} కి టైమ్ అయిందా? మీరు {salon} లో సరే అన్నందుకు ఇది వస్తోంది.<br>Clozest లో {salon} చూడండి: clozest.in/?from={salonCode}<br>ప్రైవసీ: clozest.in/privacy?lang=te#walk-in<br>Clozest నుంచి వచ్చే అన్ని WhatsApp మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | {salon} में फिर से {service} कराने का समय हो गया? आपको यह इसलिए मिल रहा है क्योंकि आपने {salon} पर हाँ कहा था।<br>Clozest पर {salon} देखें: clozest.in/?from={salonCode}<br>प्राइवेसी: clozest.in/privacy?lang=hi#walk-in<br>Clozest के सारे WhatsApp मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | {salon}-இல் உங்கள் அடுத்த {service}-க்கு நேரம் ஆகிவிட்டதா? {salon}-இல் நீங்கள் சரி சொன்னதால் இது வருகிறது.<br>Clozest-இல் {salon}-ஐப் பாருங்கள்: clozest.in/?from={salonCode}<br>பிரைவசி: clozest.in/privacy?lang=ta#walk-in<br>Clozest-இலிருந்து வரும் எல்லா WhatsApp மெசேஜ்களையும் நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | {salon} ನಲ್ಲಿ ನಿಮ್ಮ ಮುಂದಿನ {service} ಗೆ ಸಮಯ ಆಯಿತೇ? ನೀವು {salon} ನಲ್ಲಿ ಸರಿ ಅಂದಿದ್ದರಿಂದ ಇದು ಬರುತ್ತಿದೆ.<br>Clozest ನಲ್ಲಿ {salon} ನೋಡಿ: clozest.in/?from={salonCode}<br>ಪ್ರೈವಸಿ: clozest.in/privacy?lang=kn#walk-in<br>Clozest ನಿಂದ ಬರುವ ಎಲ್ಲಾ WhatsApp ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | {salon} मध्ये पुढच्या {service} ची वेळ झाली का? तुम्ही {salon} मध्ये हो म्हणालात म्हणून हे येत आहे.<br>Clozest वर {salon} पाहा: clozest.in/?from={salonCode}<br>प्रायव्हसी: clozest.in/privacy?lang=mr#walk-in<br>Clozest कडून येणारे सगळे WhatsApp मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `Meta / 360dialog, one template per language` · `T3 BIRTHDAY · usual form`

3.6

| Language | Before | After |
|---|---|---|
| en | — | Happy birthday, {name}! Wishes from {salon}, on Clozest. Reply STOP to stop messages. |
| te | — | పుట్టినరోజు శుభాకాంక్షలు, {name}! Clozest లో {salon} తరఫున. మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | जन्मदिन मुबारक, {name}! Clozest पर {salon} की ओर से शुभकामनाएँ। मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | பிறந்தநாள் வாழ்த்துகள், {name}! Clozest-இல் {salon} சார்பாக. மெசேஜ்களை நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು, {name}! Clozest ನಲ್ಲಿ {salon} ಪರವಾಗಿ. ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | वाढदिवसाच्या हार्दिक शुभेच्छा, {name}! Clozest वर {salon} कडून. मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `Meta / 360dialog, one template per language` · `T3 BIRTHDAY · first form`

3.6 (the usual words, with the first-message line in place of the STOP line)

| Language | Before | After |
|---|---|---|
| en | — | Happy birthday, {name}! Wishes from {salon}, on Clozest. You get this because you said yes at {salon}.<br>See {salon} on Clozest: clozest.in/?from={salonCode}<br>Privacy: clozest.in/privacy?lang=en#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| te | — | పుట్టినరోజు శుభాకాంక్షలు, {name}! Clozest లో {salon} తరఫున. మీరు {salon} లో సరే అన్నందుకు ఇది వస్తోంది.<br>Clozest లో {salon} చూడండి: clozest.in/?from={salonCode}<br>ప్రైవసీ: clozest.in/privacy?lang=te#walk-in<br>Clozest నుంచి వచ్చే అన్ని WhatsApp మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | जन्मदिन मुबारक, {name}! Clozest पर {salon} की ओर से शुभकामनाएँ। आपको यह इसलिए मिल रहा है क्योंकि आपने {salon} पर हाँ कहा था।<br>Clozest पर {salon} देखें: clozest.in/?from={salonCode}<br>प्राइवेसी: clozest.in/privacy?lang=hi#walk-in<br>Clozest के सारे WhatsApp मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | பிறந்தநாள் வாழ்த்துகள், {name}! Clozest-இல் {salon} சார்பாக. {salon}-இல் நீங்கள் சரி சொன்னதால் இது வருகிறது.<br>Clozest-இல் {salon}-ஐப் பாருங்கள்: clozest.in/?from={salonCode}<br>பிரைவசி: clozest.in/privacy?lang=ta#walk-in<br>Clozest-இலிருந்து வரும் எல்லா WhatsApp மெசேஜ்களையும் நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು, {name}! Clozest ನಲ್ಲಿ {salon} ಪರವಾಗಿ. ನೀವು {salon} ನಲ್ಲಿ ಸರಿ ಅಂದಿದ್ದರಿಂದ ಇದು ಬರುತ್ತಿದೆ.<br>Clozest ನಲ್ಲಿ {salon} ನೋಡಿ: clozest.in/?from={salonCode}<br>ಪ್ರೈವಸಿ: clozest.in/privacy?lang=kn#walk-in<br>Clozest ನಿಂದ ಬರುವ ಎಲ್ಲಾ WhatsApp ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | वाढदिवसाच्या हार्दिक शुभेच्छा, {name}! Clozest वर {salon} कडून. तुम्ही {salon} मध्ये हो म्हणालात म्हणून हे येत आहे.<br>Clozest वर {salon} पाहा: clozest.in/?from={salonCode}<br>प्रायव्हसी: clozest.in/privacy?lang=mr#walk-in<br>Clozest कडून येणारे सगळे WhatsApp मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `Meta / 360dialog, one template per language` · `T3 BIRTHDAY_NO_NAME · usual form`

3.6

| Language | Before | After |
|---|---|---|
| en | — | Happy birthday! Wishes from {salon}, on Clozest. Reply STOP to stop messages. |
| te | — | పుట్టినరోజు శుభాకాంక్షలు! Clozest లో {salon} తరఫున. మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | जन्मदिन मुबारक! Clozest पर {salon} की ओर से शुभकामनाएँ। मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | பிறந்தநாள் வாழ்த்துகள்! Clozest-இல் {salon} சார்பாக. மெசேஜ்களை நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು! Clozest ನಲ್ಲಿ {salon} ಪರವಾಗಿ. ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | वाढदिवसाच्या हार्दिक शुभेच्छा! Clozest वर {salon} कडून. मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `Meta / 360dialog, one template per language` · `T3 BIRTHDAY_NO_NAME · first form`

3.6 (the usual words, with the first-message line in place of the STOP line)

| Language | Before | After |
|---|---|---|
| en | — | Happy birthday! Wishes from {salon}, on Clozest. You get this because you said yes at {salon}.<br>See {salon} on Clozest: clozest.in/?from={salonCode}<br>Privacy: clozest.in/privacy?lang=en#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| te | — | పుట్టినరోజు శుభాకాంక్షలు! Clozest లో {salon} తరఫున. మీరు {salon} లో సరే అన్నందుకు ఇది వస్తోంది.<br>Clozest లో {salon} చూడండి: clozest.in/?from={salonCode}<br>ప్రైవసీ: clozest.in/privacy?lang=te#walk-in<br>Clozest నుంచి వచ్చే అన్ని WhatsApp మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | जन्मदिन मुबारक! Clozest पर {salon} की ओर से शुभकामनाएँ। आपको यह इसलिए मिल रहा है क्योंकि आपने {salon} पर हाँ कहा था।<br>Clozest पर {salon} देखें: clozest.in/?from={salonCode}<br>प्राइवेसी: clozest.in/privacy?lang=hi#walk-in<br>Clozest के सारे WhatsApp मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | பிறந்தநாள் வாழ்த்துகள்! Clozest-இல் {salon} சார்பாக. {salon}-இல் நீங்கள் சரி சொன்னதால் இது வருகிறது.<br>Clozest-இல் {salon}-ஐப் பாருங்கள்: clozest.in/?from={salonCode}<br>பிரைவசி: clozest.in/privacy?lang=ta#walk-in<br>Clozest-இலிருந்து வரும் எல்லா WhatsApp மெசேஜ்களையும் நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು! Clozest ನಲ್ಲಿ {salon} ಪರವಾಗಿ. ನೀವು {salon} ನಲ್ಲಿ ಸರಿ ಅಂದಿದ್ದರಿಂದ ಇದು ಬರುತ್ತಿದೆ.<br>Clozest ನಲ್ಲಿ {salon} ನೋಡಿ: clozest.in/?from={salonCode}<br>ಪ್ರೈವಸಿ: clozest.in/privacy?lang=kn#walk-in<br>Clozest ನಿಂದ ಬರುವ ಎಲ್ಲಾ WhatsApp ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | वाढदिवसाच्या हार्दिक शुभेच्छा! Clozest वर {salon} कडून. तुम्ही {salon} मध्ये हो म्हणालात म्हणून हे येत आहे.<br>Clozest वर {salon} पाहा: clozest.in/?from={salonCode}<br>प्रायव्हसी: clozest.in/privacy?lang=mr#walk-in<br>Clozest कडून येणारे सगळे WhatsApp मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `Meta / 360dialog, one template per language` · `T4 STARTED · usual form`

3.6

| Language | Before | After |
|---|---|---|
| en | — | You'll get WhatsApp messages from Clozest again. Reply STOP to stop messages. |
| te | — | Clozest నుంచి మీకు మళ్లీ WhatsApp మెసేజ్‌లు వస్తాయి. మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | आपको Clozest से फिर से WhatsApp मैसेज मिलेंगे। मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | Clozest-இலிருந்து உங்களுக்கு மீண்டும் WhatsApp மெசேஜ்கள் வரும். மெசேஜ்களை நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | Clozest ನಿಂದ ನಿಮಗೆ ಮತ್ತೆ WhatsApp ಮೆಸೇಜ್‌ಗಳು ಬರುತ್ತವೆ. ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | तुम्हाला Clozest कडून पुन्हा WhatsApp मेसेज येतील. मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `Meta / 360dialog, one template per language` · `T4 STARTED · first form`

3.6 (names no salon: only the privacy link and the STOP line)

| Language | Before | After |
|---|---|---|
| en | — | You'll get WhatsApp messages from Clozest again.<br>Privacy: clozest.in/privacy?lang=en#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| te | — | Clozest నుంచి మీకు మళ్లీ WhatsApp మెసేజ్‌లు వస్తాయి.<br>ప్రైవసీ: clozest.in/privacy?lang=te#walk-in<br>Clozest నుంచి వచ్చే అన్ని WhatsApp మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. |
| hi | — | आपको Clozest से फिर से WhatsApp मैसेज मिलेंगे।<br>प्राइवेसी: clozest.in/privacy?lang=hi#walk-in<br>Clozest के सारे WhatsApp मैसेज रोकने के लिए STOP लिखकर जवाब दें। |
| ta | — | Clozest-இலிருந்து உங்களுக்கு மீண்டும் WhatsApp மெசேஜ்கள் வரும்.<br>பிரைவசி: clozest.in/privacy?lang=ta#walk-in<br>Clozest-இலிருந்து வரும் எல்லா WhatsApp மெசேஜ்களையும் நிறுத்த STOP என்று பதில் அனுப்புங்கள். |
| kn | — | Clozest ನಿಂದ ನಿಮಗೆ ಮತ್ತೆ WhatsApp ಮೆಸೇಜ್‌ಗಳು ಬರುತ್ತವೆ.<br>ಪ್ರೈವಸಿ: clozest.in/privacy?lang=kn#walk-in<br>Clozest ನಿಂದ ಬರುವ ಎಲ್ಲಾ WhatsApp ಮೆಸೇಜ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಲು STOP ಎಂದು ರಿಪ್ಲೈ ಮಾಡಿ. |
| mr | — | तुम्हाला Clozest कडून पुन्हा WhatsApp मेसेज येतील.<br>प्रायव्हसी: clozest.in/privacy?lang=mr#walk-in<br>Clozest कडून येणारे सगळे WhatsApp मेसेज थांबवण्यासाठी STOP असं उत्तर पाठवा. |

### `Meta / 360dialog, one template per language` · `T5 STOPPED · the reply to STOP (new)`

3.6 (never a first message)

| Language | Before | After |
|---|---|---|
| en | — | Done. You won't get WhatsApp messages from Clozest any more. To get them again, send START to this number. |
| te | — | అయిపోయింది. ఇక Clozest నుంచి మీకు WhatsApp మెసేజ్‌లు రావు. మళ్లీ కావాలంటే, ఈ నంబర్‌కి START అని పంపండి. |
| hi | — | हो गया। अब आपको Clozest से WhatsApp मैसेज नहीं मिलेंगे। फिर से पाने के लिए इस नंबर पर START भेजें। |
| ta | — | முடிந்தது. இனி Clozest-இலிருந்து உங்களுக்கு WhatsApp மெசேஜ்கள் வராது. மீண்டும் பெற, இந்த நம்பருக்கு START என்று அனுப்புங்கள். |
| kn | — | ಆಯಿತು. ಇನ್ನು Clozest ನಿಂದ ನಿಮಗೆ WhatsApp ಮೆಸೇಜ್‌ಗಳು ಬರುವುದಿಲ್ಲ. ಮತ್ತೆ ಬೇಕಿದ್ದರೆ, ಈ ನಂಬರ್‌ಗೆ START ಎಂದು ಕಳುಹಿಸಿ. |
| mr | — | झालं. आता तुम्हाला Clozest कडून WhatsApp मेसेज येणार नाहीत. पुन्हा हवे असतील तर, या नंबरवर START पाठवा. |

## Account-deletion web pages (drafts.md 6, for the websites)

Lakshmi, 17 Dec 2026. drafts.md 6.1 and 6.2 (`d99be07`) in Telugu, Hindi, Tamil, Kannada and Marathi, exactly as they
stand on `clozest.in/delete-account` and `partner.clozest.in/delete-account` (clozest-websites
`websites-i18n-play-pages`). **Drafts for approval**, like 6 itself. The route is each app's own words (customer
`app.tabProfile` → `profile.deleteAccount`, partner `app.tabMore` → `profile.deleteMyAccount`); the locked copy is
partner `privacy.keepLocked`'s reviewed sentence, the owner's quoted line is partner `profile.deleteFirst*` joined as the app shows it, and the pause is each app's own word for it (customer `server.json`, online booking paused, with its "3 missed or late-cancelled bookings"); the support messages and security log as `keepClose` and `keepLog`
word them. Checked by script in every language: the numbers (15, 8, 8(3)), the email, the phone, Razorpay, Google
Play, AutoPay, UPI, DPDP and the bold labels. A list is one row per item.

### `clozest.in/delete-account` · `h1`

6.1: the heading (also the tab title).

| Language | Before | After |
|---|---|---|
| en | — | Delete your Clozest account |
| te | — | మీ Clozest అకౌంట్ డిలీట్ చేయండి |
| hi | — | अपना Clozest अकाउंट डिलीट करें |
| ta | — | உங்கள் Clozest அக்கவுண்டை நீக்குங்கள் |
| kn | — | ನಿಮ್ಮ Clozest ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಮಾಡಿ |
| mr | — | तुमचे Clozest अकाउंट डिलीट करा |

### `clozest.in/delete-account` · `block 1`

6.1

| Language | Before | After |
|---|---|---|
| en | — | This page is for the Clozest app (by Clozest Network Private Limited). |
| te | — | ఈ పేజీ Clozest యాప్ కోసం (Clozest Network Private Limited వారిది). |
| hi | — | यह पेज Clozest ऐप (Clozest Network Private Limited का) के लिए है। |
| ta | — | இந்தப் பக்கம் Clozest ஆப்புக்கானது (Clozest Network Private Limited நிறுவனத்தின் ஆப்). |
| kn | — | ಈ ಪುಟ Clozest ಆ್ಯಪ್‌ಗಾಗಿ (Clozest Network Private Limited ಅವರದು). |
| mr | — | हे पेज Clozest ॲपसाठी आहे (Clozest Network Private Limited चे). |

### `clozest.in/delete-account` · `block 2`

6.1

| Language | Before | After |
|---|---|---|
| en | — | **In the app (at once):** You → Delete my account. We send a code to your phone; enter it, and your account is deleted. Your upcoming bookings are cancelled. |
| te | — | **యాప్‌లో (వెంటనే):** ప్రొఫైల్ → నా అకౌంట్ డిలీట్ చేయండి. మీ ఫోన్‌కి ఒక కోడ్ పంపుతాం; అది ఎంటర్ చేస్తే, మీ అకౌంట్ డిలీట్ అవుతుంది. మీ రాబోయే బుకింగ్‌లు క్యాన్సిల్ అవుతాయి. |
| hi | — | **ऐप में (तुरंत):** प्रोफ़ाइल → मेरा अकाउंट डिलीट करें। हम आपके फ़ोन पर एक कोड भेजते हैं; उसे डालें, और आपका अकाउंट डिलीट हो जाता है। आपकी आने वाली बुकिंग कैंसल हो जाती हैं। |
| ta | — | **ஆப்பில் (உடனே):** ப்ரொஃபைல் → என் அக்கவுண்டை நீக்கு. உங்கள் போனுக்கு ஒரு கோட் அனுப்புவோம்; அதை உள்ளிட்டால், உங்கள் அக்கவுண்ட் நீக்கப்படும். உங்கள் வரவிருக்கும் புக்கிங்குகள் ரத்தாகும். |
| kn | — | **ಆ್ಯಪ್‌ನಲ್ಲಿ (ತಕ್ಷಣ):** ಪ್ರೊಫೈಲ್ → ನನ್ನ ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಮಾಡಿ. ನಿಮ್ಮ ಫೋನ್‌ಗೆ ಒಂದು ಕೋಡ್ ಕಳುಹಿಸುತ್ತೇವೆ; ಅದನ್ನು ನಮೂದಿಸಿದರೆ, ನಿಮ್ಮ ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಆಗುತ್ತದೆ. ನಿಮ್ಮ ಮುಂದಿನ ಬುಕಿಂಗ್‌ಗಳು ರದ್ದಾಗುತ್ತವೆ. |
| mr | — | **ॲपमध्ये (लगेच):** प्रोफाइल → माझे अकाउंट डिलीट करा. आम्ही तुमच्या फोनवर एक कोड पाठवतो; तो टाका, आणि तुमचे अकाउंट डिलीट होते. तुमच्या पुढच्या बुकिंग रद्द होतात. |

### `clozest.in/delete-account` · `block 3`

6.1

| Language | Before | After |
|---|---|---|
| en | — | If a booking is about to start or is going on, you can delete after it. While online booking is paused for you after 3 missed or late-cancelled bookings, you can delete once the pause ends. |
| te | — | ఏదైనా బుకింగ్ మొదలవబోతుంటే లేదా జరుగుతుంటే, అది అయిపోయాక డిలీట్ చేయవచ్చు. 3 బుకింగ్‌లకు రాకపోవడం లేదా ఆలస్యంగా క్యాన్సిల్ చేయడం వల్ల మీకు ఆన్‌లైన్ బుకింగ్ పాజ్ అయి ఉంటే, పాజ్ ముగిశాక డిలీట్ చేయవచ్చు. |
| hi | — | अगर कोई बुकिंग शुरू होने वाली है या चल रही है, तो उसके बाद डिलीट कर सकते हैं। 3 बार बुकिंग छोड़ने या देर से कैंसल करने की वजह से अगर आपके लिए ऑनलाइन बुकिंग रोक दी गई है, तो रोक हटने के बाद डिलीट कर सकते हैं। |
| ta | — | ஏதாவது ஒரு புக்கிங் தொடங்கப்போகிறது அல்லது நடந்துகொண்டிருக்கிறது என்றால், அது முடிந்த பிறகு நீக்கலாம். 3 புக்கிங்களைத் தவறவிட்டதால் அல்லது கடைசி நேரத்தில் ரத்து செய்ததால் உங்களுக்கு ஆன்லைன் புக்கிங் நிறுத்தி வைக்கப்பட்டிருந்தால், அந்த நிறுத்தம் முடிந்த பிறகு நீக்கலாம். |
| kn | — | ಯಾವುದಾದರೂ ಬುಕಿಂಗ್ ಶುರುವಾಗಲಿದ್ದರೆ ಅಥವಾ ನಡೆಯುತ್ತಿದ್ದರೆ, ಅದು ಮುಗಿದ ಮೇಲೆ ಡಿಲೀಟ್ ಮಾಡಬಹುದು. 3 ಬುಕಿಂಗ್‌ಗಳಿಗೆ ಬರದೇ ಇದ್ದದ್ದರಿಂದ ಅಥವಾ ತಡವಾಗಿ ರದ್ದು ಮಾಡಿದ್ದರಿಂದ ನಿಮಗೆ ಆನ್‌ಲೈನ್ ಬುಕಿಂಗ್ ನಿಲ್ಲಿಸಲಾಗಿದ್ದರೆ, ಅದು ಮತ್ತೆ ಶುರುವಾದ ಮೇಲೆ ಡಿಲೀಟ್ ಮಾಡಬಹುದು. |
| mr | — | एखादी बुकिंग सुरू होणार असेल किंवा चालू असेल, तर ती झाल्यावर डिलीट करू शकता. 3 बुकिंग चुकवल्यामुळे किंवा उशिरा रद्द केल्यामुळे तुमच्यासाठी ऑनलाइन बुकिंग थांबवले असेल, तर ते पुन्हा सुरू झाल्यावर डिलीट करू शकता. |

### `clozest.in/delete-account` · `block 4`

6.1

| Language | Before | After |
|---|---|---|
| en | — | **Without the app:** write to support@clozest.in from the email on your account, or send a WhatsApp message or call +91 63016 47629 from your account's number, and say "Delete my Clozest account". If we can't tell that it is you, we send a code to your account's number first. We delete it within 15 days and tell you when it is done. |
| te | — | **యాప్ లేకుండా:** మీ అకౌంట్‌లో ఉన్న ఈమెయిల్ నుంచి support@clozest.in కి రాయండి, లేదా మీ అకౌంట్ నంబర్ నుంచి +91 63016 47629 కి WhatsApp మెసేజ్ పంపండి లేదా కాల్ చేయండి, “నా Clozest అకౌంట్ డిలీట్ చేయండి” అని చెప్పండి. అది మీరేనని మాకు తెలియకపోతే, ముందు మీ అకౌంట్ నంబర్‌కి ఒక కోడ్ పంపుతాం. 15 రోజుల్లోపు డిలీట్ చేసి, అయిపోయాక మీకు చెబుతాం. |
| hi | — | **ऐप के बिना:** अपने अकाउंट वाले ईमेल से support@clozest.in पर लिखें, या अपने अकाउंट वाले नंबर से +91 63016 47629 पर WhatsApp मैसेज भेजें या कॉल करें, और कहें “मेरा Clozest अकाउंट डिलीट करें”। अगर हम पक्का न कर पाएँ कि यह आप ही हैं, तो पहले आपके अकाउंट वाले नंबर पर एक कोड भेजते हैं। हम 15 दिन के अंदर इसे डिलीट कर देते हैं और हो जाने पर आपको बताते हैं। |
| ta | — | **ஆப் இல்லாமல்:** உங்கள் அக்கவுண்டில் உள்ள ஈமெயிலிலிருந்து support@clozest.in-க்கு எழுதுங்கள், அல்லது உங்கள் அக்கவுண்ட் நம்பரிலிருந்து +91 63016 47629-க்கு WhatsApp மெசேஜ் அனுப்புங்கள் அல்லது அழையுங்கள், “என் Clozest அக்கவுண்டை நீக்குங்கள்” என்று சொல்லுங்கள். அது நீங்கள்தான் என்று எங்களால் உறுதிசெய்ய முடியாவிட்டால், முதலில் உங்கள் அக்கவுண்ட் நம்பருக்கு ஒரு கோட் அனுப்புவோம். 15 நாட்களுக்குள் நீக்கி, முடிந்ததும் உங்களுக்குச் சொல்வோம். |
| kn | — | **ಆ್ಯಪ್ ಇಲ್ಲದೆ:** ನಿಮ್ಮ ಅಕೌಂಟ್‌ನಲ್ಲಿರುವ ಇಮೇಲ್‌ನಿಂದ support@clozest.in ಗೆ ಬರೆಯಿರಿ, ಅಥವಾ ನಿಮ್ಮ ಅಕೌಂಟ್ ನಂಬರ್‌ನಿಂದ +91 63016 47629 ಗೆ WhatsApp ಮೆಸೇಜ್ ಕಳುಹಿಸಿ ಅಥವಾ ಕಾಲ್ ಮಾಡಿ, “ನನ್ನ Clozest ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಮಾಡಿ” ಎಂದು ಹೇಳಿ. ಅದು ನೀವೇ ಎಂದು ನಮಗೆ ಖಚಿತವಾಗದಿದ್ದರೆ, ಮೊದಲು ನಿಮ್ಮ ಅಕೌಂಟ್ ನಂಬರ್‌ಗೆ ಒಂದು ಕೋಡ್ ಕಳುಹಿಸುತ್ತೇವೆ. 15 ದಿನಗಳ ಒಳಗೆ ಡಿಲೀಟ್ ಮಾಡಿ, ಮುಗಿದಾಗ ನಿಮಗೆ ತಿಳಿಸುತ್ತೇವೆ. |
| mr | — | **ॲपशिवाय:** तुमच्या अकाउंटवरील ईमेलवरून support@clozest.in वर लिहा, किंवा तुमच्या अकाउंटच्या नंबरवरून +91 63016 47629 वर WhatsApp मेसेज पाठवा किंवा कॉल करा, आणि सांगा “माझे Clozest अकाउंट डिलीट करा”. ते तुम्हीच आहात हे आम्हाला कळले नाही, तर आधी तुमच्या अकाउंटच्या नंबरवर एक कोड पाठवतो. आम्ही 15 दिवसांच्या आत ते डिलीट करतो आणि झाल्यावर तुम्हाला सांगतो. |

### `clozest.in/delete-account` · `block 5`

6.1

| Language | Before | After |
|---|---|---|
| en | — | **What is deleted at once:** your name, number, email, birthday and saved addresses, the comments of your ratings, and your loyalty visits and rewards not yet used. |
| te | — | **వెంటనే ఏవి తొలగిపోతాయి:** మీ పేరు, నంబర్, ఈమెయిల్, పుట్టినరోజు, సేవ్ చేసిన చిరునామాలు, మీ రేటింగ్‌ల కామెంట్‌లు, మీ లాయల్టీ విజిట్‌లు, ఇంకా వాడని రివార్డ్‌లు. |
| hi | — | **तुरंत क्या हटता है:** आपका नाम, नंबर, ईमेल, जन्मदिन और सेव किए पते, आपकी रेटिंग के कमेंट, और आपकी लॉयल्टी विज़िट और अभी तक इस्तेमाल न हुए इनाम। |
| ta | — | **உடனே நீக்கப்படுபவை:** உங்கள் பெயர், நம்பர், ஈமெயில், பிறந்தநாள், சேமித்த முகவரிகள், உங்கள் ரேட்டிங்குகளின் கருத்துகள், உங்கள் லாயல்டி வருகைகள், இன்னும் பயன்படுத்தாத ரிவார்டுகள். |
| kn | — | **ತಕ್ಷಣ ಅಳಿಸಲಾಗುವುದು:** ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್, ಇಮೇಲ್, ಹುಟ್ಟುಹಬ್ಬ ಮತ್ತು ಉಳಿಸಿದ ವಿಳಾಸಗಳು, ನಿಮ್ಮ ರೇಟಿಂಗ್‌ಗಳ ಕಾಮೆಂಟ್‌ಗಳು, ಮತ್ತು ನಿಮ್ಮ ಲಾಯಲ್ಟಿ ಭೇಟಿಗಳು ಹಾಗೂ ಇನ್ನೂ ಬಳಸದ ರಿವಾರ್ಡ್‌ಗಳು. |
| mr | — | **लगेच काय काढले जाते:** तुमचे नाव, नंबर, ईमेल, वाढदिवस आणि सेव्ह केलेले पत्ते, तुमच्या रेटिंगच्या कमेंट, आणि तुमच्या लॉयल्टी भेटी व अजून न वापरलेली बक्षिसं. |

### `clozest.in/delete-account` · `block 6`

6.1

| Language | Before | After |
|---|---|---|
| en | — | **What stays, and for how long:** |
| te | — | **ఏవి ఉంటాయి, ఎంత కాలం:** |
| hi | — | **क्या रहता है, और कितने समय तक:** |
| ta | — | **எவை இருக்கும், எவ்வளவு காலம்:** |
| kn | — | **ಯಾವುದು ಉಳಿಯುತ್ತದೆ, ಎಷ್ಟು ಕಾಲ:** |
| mr | — | **काय राहते, आणि किती काळ:** |

### `clozest.in/delete-account` · `block 7, item 1`

6.1 (list)

| Language | Before | After |
|---|---|---|
| en | — | Your past bookings stay without your name, number or email, for the salons' records. Your ratings' stars stay in the salons' totals, without your name. |
| te | — | మీ పాత బుకింగ్‌లు సెలూన్ల రికార్డుల కోసం మీ పేరు, నంబర్ లేదా ఈమెయిల్ లేకుండా ఉంటాయి. మీ రేటింగ్‌ల స్టార్లు సెలూన్ల మొత్తం రేటింగ్‌లో ఉంటాయి, మీ పేరు లేకుండా. |
| hi | — | आपकी पुरानी बुकिंग सैलून के रिकॉर्ड के लिए आपके नाम, नंबर या ईमेल के बिना रहती हैं। आपकी रेटिंग के स्टार सैलून की कुल रेटिंग में रहते हैं, आपके नाम के बिना। |
| ta | — | உங்கள் பழைய புக்கிங்குகள் சலூன்களின் பதிவுகளுக்காக உங்கள் பெயர், நம்பர் அல்லது ஈமெயில் இல்லாமல் இருக்கும். உங்கள் ரேட்டிங்குகளின் ஸ்டார்கள் சலூன்களின் மொத்த ரேட்டிங்கில் இருக்கும், உங்கள் பெயர் இல்லாமல். |
| kn | — | ನಿಮ್ಮ ಹಿಂದಿನ ಬುಕಿಂಗ್‌ಗಳು ಸಲೂನ್‌ಗಳ ದಾಖಲೆಗಾಗಿ ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್ ಅಥವಾ ಇಮೇಲ್ ಇಲ್ಲದೆ ಉಳಿಯುತ್ತವೆ. ನಿಮ್ಮ ರೇಟಿಂಗ್‌ಗಳ ಸ್ಟಾರ್‌ಗಳು ಸಲೂನ್‌ಗಳ ಒಟ್ಟು ರೇಟಿಂಗ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ, ನಿಮ್ಮ ಹೆಸರು ಇಲ್ಲದೆ. |
| mr | — | तुमच्या जुन्या बुकिंग सलूनच्या नोंदींसाठी तुमचे नाव, नंबर किंवा ईमेल न ठेवता राहतात. तुमच्या रेटिंगचे स्टार सलूनच्या एकूण रेटिंगमध्ये राहतात, तुमच्या नावाशिवाय. |

### `clozest.in/delete-account` · `block 7, item 2`

6.1 (list)

| Language | Before | After |
|---|---|---|
| en | — | Your support messages stay on their ticket without your name, number or email. |
| te | — | సహాయానికి మీరు పంపిన సందేశాలు వాటి టికెట్‌పై ఉంటాయి, కానీ మీ పేరు, నంబర్ లేదా ఈమెయిల్ లేకుండా. |
| hi | — | सहायता को भेजे आपके संदेश उनके टिकट पर रहते हैं, पर आपके नाम, नंबर या ईमेल के बिना। |
| ta | — | உதவிக்கு நீங்கள் அனுப்பிய செய்திகள் அவற்றின் டிக்கெட்டில் இருக்கும், ஆனால் உங்கள் பெயர், நம்பர் அல்லது ஈமெயில் இல்லாமல். |
| kn | — | ಸಹಾಯಕ್ಕೆ ನೀವು ಕಳುಹಿಸಿದ ಸಂದೇಶಗಳು ಅವುಗಳ ಟಿಕೆಟ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ, ಆದರೆ ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್ ಅಥವಾ ಇಮೇಲ್ ಇಲ್ಲದೆ. |
| mr | — | मदतीसाठी पाठवलेले तुमचे संदेश त्यांच्या टिकिटावर राहतात, पण तुमचे नाव, नंबर किंवा ईमेल न ठेवता. |

### `clozest.in/delete-account` · `block 7, item 3`

6.1 (list)

| Language | Before | After |
|---|---|---|
| en | — | As the law requires (DPDP Rules, rule 8(3)), a locked, encrypted copy of what was deleted is kept for one year, out of everyone's reach and used only if the law asks for it; then it is erased. |
| te | — | చట్టం ప్రకారం (DPDP నియమాలు, నియమం 8(3)), తొలగించిన దాని లాక్ చేసిన, ఎన్‌క్రిప్ట్ చేసిన ఒక కాపీ ఒక సంవత్సరం ఉంచబడుతుంది, ఎవరికీ అందుబాటులో లేకుండా, చట్టం అడిగితేనే ఉపయోగిస్తారు; తర్వాత దాన్ని తుడిచివేస్తారు. |
| hi | — | कानून के अनुसार (DPDP नियम, नियम 8(3)), जो हटाया गया उसकी एक लॉक की हुई, एन्क्रिप्टेड कॉपी एक साल तक रखी जाती है, किसी की पहुँच से बाहर, और केवल कानून के माँगने पर उपयोग होती है; फिर उसे मिटा दिया जाता है। |
| ta | — | சட்டப்படி (DPDP விதிகள், விதி 8(3)), நீக்கப்பட்டதன் பூட்டப்பட்ட, குறியாக்கம் செய்யப்பட்ட ஒரு நகல் ஒரு ஆண்டு வைக்கப்படும், யாருக்கும் எட்டாமல், சட்டம் கேட்டால் மட்டும் பயன்படுத்தப்படும்; பிறகு அழிக்கப்படும். |
| kn | — | ಕಾನೂನಿನ ಪ್ರಕಾರ (DPDP ನಿಯಮಗಳು, ನಿಯಮ 8(3)), ತೆಗೆದದ್ದರ ಲಾಕ್ ಮಾಡಿದ, ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿದ ಒಂದು ಪ್ರತಿ ಒಂದು ವರ್ಷ ಇಡಲಾಗುತ್ತದೆ, ಯಾರಿಗೂ ಸಿಗದಂತೆ, ಕಾನೂನು ಕೇಳಿದರೆ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ; ನಂತರ ಅಳಿಸಲಾಗುತ್ತದೆ. |
| mr | — | कायद्यानुसार (DPDP नियम, नियम 8(3)), जे काढले त्याची एक लॉक केलेली, एन्क्रिप्ट केलेली प्रत एक वर्ष ठेवली जाते, कोणाच्याही आवाक्याबाहेर, आणि फक्त कायद्याने मागितल्यास वापरली जाते; नंतर ती पुसली जाते. |

### `clozest.in/delete-account` · `block 7, item 4`

6.1 (list)

| Language | Before | After |
|---|---|---|
| en | — | The security log (sign-ins and the device's network address) is kept for one year, then erased. |
| te | — | భద్రతా లాగ్ (సైన్-ఇన్‌లు, డివైస్ నెట్‌వర్క్ అడ్రస్) ఒక సంవత్సరం ఉంచి, తర్వాత తుడిచివేస్తారు. |
| hi | — | सुरक्षा लॉग (साइन-इन और डिवाइस का नेटवर्क पता) एक साल रखा जाता है, फिर मिटा दिया जाता है। |
| ta | — | பாதுகாப்புப் பதிவு (சைன்-இன்கள், சாதனத்தின் நெட்வொர்க் முகவரி) ஒரு ஆண்டு வைக்கப்பட்டு, பிறகு அழிக்கப்படும். |
| kn | — | ಭದ್ರತಾ ದಾಖಲೆಯನ್ನು (ಸೈನ್-ಇನ್‌ಗಳು ಮತ್ತು ಸಾಧನದ ನೆಟ್‌ವರ್ಕ್ ವಿಳಾಸ) ಒಂದು ವರ್ಷ ಇಟ್ಟು, ನಂತರ ಅಳಿಸಲಾಗುತ್ತದೆ. |
| mr | — | सुरक्षा लॉग (साइन-इन आणि डिव्हाइसचा नेटवर्क पत्ता) एक वर्ष ठेवला जातो, नंतर पुसला जातो. |

### `clozest.in/delete-account` · `block 8`

6.1

| Language | Before | After |
|---|---|---|
| en | — | **Only your birthday:** you can remove it any time in the app's profile, or ask us as above, without deleting your account. |
| te | — | **పుట్టినరోజు మాత్రమే:** అకౌంట్ డిలీట్ చేయకుండానే, యాప్‌లోని ప్రొఫైల్‌లో ఎప్పుడైనా దాన్ని తీసేయవచ్చు, లేదా పైన చెప్పినట్టు మమ్మల్ని అడగవచ్చు. |
| hi | — | **सिर्फ़ जन्मदिन:** आप इसे कभी भी ऐप की प्रोफ़ाइल में हटा सकते हैं, या ऊपर बताए तरीके से हमसे कह सकते हैं, अकाउंट डिलीट किए बिना। |
| ta | — | **பிறந்தநாள் மட்டும்:** அக்கவுண்டை நீக்காமலே, ஆப்பின் ப்ரொஃபைலில் எப்போது வேண்டுமானாலும் அதை நீக்கலாம், அல்லது மேலே சொன்னபடி எங்களிடம் கேட்கலாம். |
| kn | — | **ಹುಟ್ಟುಹಬ್ಬ ಮಾತ್ರ:** ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಮಾಡದೆಯೇ, ಆ್ಯಪ್‌ನ ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಯಾವಾಗ ಬೇಕಾದರೂ ಅದನ್ನು ತೆಗೆಯಬಹುದು, ಅಥವಾ ಮೇಲೆ ಹೇಳಿದಂತೆ ನಮ್ಮನ್ನು ಕೇಳಬಹುದು. |
| mr | — | **फक्त वाढदिवस:** अकाउंट डिलीट न करता, ॲपच्या प्रोफाइलमध्ये तो कधीही काढू शकता, किंवा वर सांगितल्याप्रमाणे आम्हाला सांगू शकता. |

### `clozest.in/delete-account` · `block 9`

6.1

| Language | Before | After |
|---|---|---|
| en | — | Our privacy policy: clozest.in/privacy |
| te | — | మా ప్రైవసీ పాలసీ: clozest.in/privacy |
| hi | — | हमारी प्राइवेसी पॉलिसी: clozest.in/privacy |
| ta | — | எங்கள் பிரைவசி பாலிசி: clozest.in/privacy |
| kn | — | ನಮ್ಮ ಪ್ರೈವಸಿ ಪಾಲಿಸಿ: clozest.in/privacy |
| mr | — | आमची प्रायव्हसी पॉलिसी: clozest.in/privacy |

### `partner.clozest.in/delete-account` · `h1`

6.2: the heading (also the tab title).

| Language | Before | After |
|---|---|---|
| en | — | Delete your Clozest Partner account |
| te | — | మీ Clozest Partner అకౌంట్ డిలీట్ చేయండి |
| hi | — | अपना Clozest Partner अकाउंट डिलीट करें |
| ta | — | உங்கள் Clozest Partner அக்கவுண்டை நீக்குங்கள் |
| kn | — | ನಿಮ್ಮ Clozest Partner ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಮಾಡಿ |
| mr | — | तुमचे Clozest Partner अकाउंट डिलीट करा |

### `partner.clozest.in/delete-account` · `block 1`

6.2

| Language | Before | After |
|---|---|---|
| en | — | This page is for the Clozest Partner app (by Clozest Network Private Limited), for salon owners, helpers and barbers. |
| te | — | ఈ పేజీ Clozest Partner యాప్ కోసం (Clozest Network Private Limited వారిది), సెలూన్ యజమానులు, హెల్పర్లు, బార్బర్ల కోసం. |
| hi | — | यह पेज Clozest Partner ऐप (Clozest Network Private Limited का) के लिए है, सैलून मालिकों, हेल्परों और बार्बरों के लिए। |
| ta | — | இந்தப் பக்கம் Clozest Partner ஆப்புக்கானது (Clozest Network Private Limited நிறுவனத்தின் ஆப்), சலூன் உரிமையாளர்கள், ஹெல்பர்கள், பார்பர்களுக்கு. |
| kn | — | ಈ ಪುಟ Clozest Partner ಆ್ಯಪ್‌ಗಾಗಿ (Clozest Network Private Limited ಅವರದು), ಸಲೂನ್ ಮಾಲೀಕರು, ಹೆಲ್ಪರ್‌ಗಳು ಮತ್ತು ಬಾರ್ಬರ್‌ಗಳಿಗಾಗಿ. |
| mr | — | हे पेज Clozest Partner ॲपसाठी आहे (Clozest Network Private Limited चे), सलून मालक, हेल्पर आणि बार्बरसाठी. |

### `partner.clozest.in/delete-account` · `block 2`

6.2

| Language | Before | After |
|---|---|---|
| en | — | **First, if you own a salon:** close it or hand it over. Under You, the app says "To delete your account, close or hand over your shop first.", with the links to do it. Closing stops your AutoPay at Razorpay and stops a Google Play subscription renewing. Days already paid are not refunded (refund policy). If you can't use the app, ask us as below and we close the salon for you first. |
| te | — | **ముందు, మీరు సెలూన్ యజమాని అయితే:** దాన్ని మూసివేయండి లేదా అప్పగించండి. ప్రొఫైల్‌లో యాప్ “మీ అకౌంట్ డిలీట్ చేయాలంటే, ముందు మీ షాప్‌ని మూసివేయడం లేదా అప్పగించడం చేయాలి.” అని చూపిస్తుంది, అది చేయడానికి లింక్‌లతో సహా. మూసివేస్తే Razorpay లో మీ AutoPay ఆగిపోతుంది, Google Play సబ్‌స్క్రిప్షన్ మళ్లీ రిన్యూ అవ్వదు. ఇప్పటికే కట్టిన రోజులకు రిఫండ్ ఉండదు (రిఫండ్ పాలసీ). మీరు యాప్ వాడలేకపోతే, కింద చెప్పినట్టు మమ్మల్ని అడగండి, ముందు మేమే మీ కోసం సెలూన్ మూసివేస్తాం. |
| hi | — | **पहले, अगर आप सैलून के मालिक हैं:** उसे बंद करें या किसी को सौंप दें। प्रोफ़ाइल में ऐप कहता है “अकाउंट डिलीट करने के लिए पहले अपनी दुकान बंद करें या किसी और को सौंप दें — उसके बाद ही अकाउंट डिलीट हो पाएगा।”, और साथ में ऐसा करने के लिंक होते हैं। बंद करने से Razorpay पर आपका AutoPay रुक जाता है और Google Play सब्सक्रिप्शन आगे रिन्यू नहीं होता। जिन दिनों का पेमेंट हो चुका है, उनका रिफ़ंड नहीं होता (रिफ़ंड पॉलिसी)। अगर आप ऐप इस्तेमाल नहीं कर सकते, तो नीचे बताए तरीके से हमसे कहें, हम पहले आपके लिए सैलून बंद कर देंगे। |
| ta | — | **முதலில், நீங்கள் சலூன் உரிமையாளர் என்றால்:** அதை மூடுங்கள் அல்லது ஒப்படையுங்கள். ப்ரொஃபைலில் ஆப் “அக்கவுண்டை நீக்க, முதலில் உங்கள் கடையை மூடுங்கள் அல்லது ஒப்படையுங்கள் — அதன் பிறகு நீக்கலாம்.” என்று காட்டும், அதைச் செய்வதற்கான லிங்குகளுடன். மூடினால் Razorpay-இல் உங்கள் AutoPay நிற்கும், Google Play சப்ஸ்கிரிப்ஷன் மீண்டும் புதுப்பிக்கப்படாது. ஏற்கனவே கட்டிய நாட்களுக்கு ரீஃபண்ட் கிடையாது (ரீஃபண்ட் பாலிசி). ஆப்பைப் பயன்படுத்த முடியாவிட்டால், கீழே சொன்னபடி எங்களிடம் கேளுங்கள், முதலில் நாங்களே உங்களுக்காக சலூனை மூடுவோம். |
| kn | — | **ಮೊದಲು, ನೀವು ಸಲೂನ್ ಮಾಲೀಕರಾಗಿದ್ದರೆ:** ಅದನ್ನು ಮುಚ್ಚಿ ಅಥವಾ ಹಸ್ತಾಂತರಿಸಿ. ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಆ್ಯಪ್ “ನಿಮ್ಮ ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಮಾಡಲು, ಮೊದಲು ನಿಮ್ಮ ಅಂಗಡಿಯನ್ನು ಮುಚ್ಚಿ ಅಥವಾ ಬೇರೆಯವರಿಗೆ ವಹಿಸಿಕೊಡಿ — ಆಮೇಲೆ ಡಿಲೀಟ್ ಮಾಡಬಹುದು.” ಎಂದು ತೋರಿಸುತ್ತದೆ, ಅದನ್ನು ಮಾಡುವ ಲಿಂಕ್‌ಗಳ ಜೊತೆಗೆ. ಮುಚ್ಚಿದರೆ Razorpay ನಲ್ಲಿ ನಿಮ್ಮ AutoPay ನಿಲ್ಲುತ್ತದೆ ಮತ್ತು Google Play ಸಬ್‌ಸ್ಕ್ರಿಪ್ಷನ್ ಮತ್ತೆ ರಿನ್ಯೂ ಆಗುವುದಿಲ್ಲ. ಈಗಾಗಲೇ ಕಟ್ಟಿದ ದಿನಗಳಿಗೆ ರೀಫಂಡ್ ಇಲ್ಲ (ರೀಫಂಡ್ ಪಾಲಿಸಿ). ನೀವು ಆ್ಯಪ್ ಬಳಸಲು ಆಗದಿದ್ದರೆ, ಕೆಳಗೆ ಹೇಳಿದಂತೆ ನಮ್ಮನ್ನು ಕೇಳಿ, ಮೊದಲು ನಾವೇ ನಿಮಗಾಗಿ ಸಲೂನ್ ಮುಚ್ಚುತ್ತೇವೆ. |
| mr | — | **आधी, तुम्ही सलूनचे मालक असाल तर:** ते बंद करा किंवा सोपवा. प्रोफाइलमध्ये ॲप “आधी तुमचे दुकान बंद करा किंवा दुसऱ्याला सोपवा — मग अकाउंट डिलीट करता येईल.” असे सांगते, ते करण्याच्या लिंकसह. बंद केल्याने Razorpay वरचे तुमचे AutoPay थांबते आणि Google Play सबस्क्रिप्शन पुन्हा रिन्यू होत नाही. आधीच भरलेल्या दिवसांचा रिफंड मिळत नाही (रिफंड पॉलिसी). तुम्हाला ॲप वापरता येत नसेल, तर खाली सांगितल्याप्रमाणे आम्हाला सांगा, आम्ही आधी तुमच्यासाठी सलून बंद करू. |

### `partner.clozest.in/delete-account` · `block 3`

6.2

| Language | Before | After |
|---|---|---|
| en | — | **In the app (at once):** You → Delete my account. We send a code to your phone; enter it, and your account is deleted. Bookings you made as a customer are cancelled. |
| te | — | **యాప్‌లో (వెంటనే):** ప్రొఫైల్ → నా అకౌంట్ డిలీట్ చేయండి. మీ ఫోన్‌కి ఒక కోడ్ పంపుతాం; అది ఎంటర్ చేస్తే, మీ అకౌంట్ డిలీట్ అవుతుంది. మీరు కస్టమర్‌గా చేసిన బుకింగ్‌లు క్యాన్సిల్ అవుతాయి. |
| hi | — | **ऐप में (तुरंत):** प्रोफ़ाइल → मेरा अकाउंट डिलीट करें। हम आपके फ़ोन पर एक कोड भेजते हैं; उसे डालें, और आपका अकाउंट डिलीट हो जाता है। ग्राहक के रूप में की गई आपकी बुकिंग कैंसल हो जाती हैं। |
| ta | — | **ஆப்பில் (உடனே):** ப்ரொஃபைல் → என் அக்கவுண்டை நீக்கு. உங்கள் போனுக்கு ஒரு கோட் அனுப்புவோம்; அதை உள்ளிட்டால், உங்கள் அக்கவுண்ட் நீக்கப்படும். நீங்கள் வாடிக்கையாளராகச் செய்த புக்கிங்குகள் ரத்தாகும். |
| kn | — | **ಆ್ಯಪ್‌ನಲ್ಲಿ (ತಕ್ಷಣ):** ಪ್ರೊಫೈಲ್ → ನನ್ನ ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಮಾಡಿ. ನಿಮ್ಮ ಫೋನ್‌ಗೆ ಒಂದು ಕೋಡ್ ಕಳುಹಿಸುತ್ತೇವೆ; ಅದನ್ನು ನಮೂದಿಸಿದರೆ, ನಿಮ್ಮ ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಆಗುತ್ತದೆ. ನೀವು ಗ್ರಾಹಕರಾಗಿ ಮಾಡಿದ ಬುಕಿಂಗ್‌ಗಳು ರದ್ದಾಗುತ್ತವೆ. |
| mr | — | **ॲपमध्ये (लगेच):** प्रोफाइल → माझे अकाउंट डिलीट करा. आम्ही तुमच्या फोनवर एक कोड पाठवतो; तो टाका, आणि तुमचे अकाउंट डिलीट होते. तुम्ही ग्राहक म्हणून केलेल्या बुकिंग रद्द होतात. |

### `partner.clozest.in/delete-account` · `block 4`

6.2

| Language | Before | After |
|---|---|---|
| en | — | If a booking is about to start or is going on, you can delete after it. While online booking is paused for you after 3 missed or late-cancelled bookings, you can delete once the pause ends. |
| te | — | ఏదైనా బుకింగ్ మొదలవబోతుంటే లేదా జరుగుతుంటే, అది అయిపోయాక డిలీట్ చేయవచ్చు. 3 బుకింగ్‌లకు రాకపోవడం లేదా ఆలస్యంగా క్యాన్సిల్ చేయడం వల్ల మీకు ఆన్‌లైన్ బుకింగ్ పాజ్ అయి ఉంటే, పాజ్ ముగిశాక డిలీట్ చేయవచ్చు. |
| hi | — | अगर कोई बुकिंग शुरू होने वाली है या चल रही है, तो उसके बाद डिलीट कर सकते हैं। 3 बार बुकिंग छोड़ने या देर से कैंसल करने की वजह से अगर आपके लिए ऑनलाइन बुकिंग रोक दी गई है, तो रोक हटने के बाद डिलीट कर सकते हैं। |
| ta | — | ஏதாவது ஒரு புக்கிங் தொடங்கப்போகிறது அல்லது நடந்துகொண்டிருக்கிறது என்றால், அது முடிந்த பிறகு நீக்கலாம். 3 புக்கிங்களைத் தவறவிட்டதால் அல்லது கடைசி நேரத்தில் ரத்து செய்ததால் உங்களுக்கு ஆன்லைன் புக்கிங் நிறுத்தி வைக்கப்பட்டிருந்தால், அந்த நிறுத்தம் முடிந்த பிறகு நீக்கலாம். |
| kn | — | ಯಾವುದಾದರೂ ಬುಕಿಂಗ್ ಶುರುವಾಗಲಿದ್ದರೆ ಅಥವಾ ನಡೆಯುತ್ತಿದ್ದರೆ, ಅದು ಮುಗಿದ ಮೇಲೆ ಡಿಲೀಟ್ ಮಾಡಬಹುದು. 3 ಬುಕಿಂಗ್‌ಗಳಿಗೆ ಬರದೇ ಇದ್ದದ್ದರಿಂದ ಅಥವಾ ತಡವಾಗಿ ರದ್ದು ಮಾಡಿದ್ದರಿಂದ ನಿಮಗೆ ಆನ್‌ಲೈನ್ ಬುಕಿಂಗ್ ನಿಲ್ಲಿಸಲಾಗಿದ್ದರೆ, ಅದು ಮತ್ತೆ ಶುರುವಾದ ಮೇಲೆ ಡಿಲೀಟ್ ಮಾಡಬಹುದು. |
| mr | — | एखादी बुकिंग सुरू होणार असेल किंवा चालू असेल, तर ती झाल्यावर डिलीट करू शकता. 3 बुकिंग चुकवल्यामुळे किंवा उशिरा रद्द केल्यामुळे तुमच्यासाठी ऑनलाइन बुकिंग थांबवले असेल, तर ते पुन्हा सुरू झाल्यावर डिलीट करू शकता. |

### `partner.clozest.in/delete-account` · `block 5`

6.2

| Language | Before | After |
|---|---|---|
| en | — | **Without the app:** write to support@clozest.in from the email on your account, or send a WhatsApp message or call +91 63016 47629 from your account's number, and say "Delete my Clozest Partner account". If we can't tell that it is you, we send a code to your account's number first. We delete it within 15 days and tell you when it is done. |
| te | — | **యాప్ లేకుండా:** మీ అకౌంట్‌లో ఉన్న ఈమెయిల్ నుంచి support@clozest.in కి రాయండి, లేదా మీ అకౌంట్ నంబర్ నుంచి +91 63016 47629 కి WhatsApp మెసేజ్ పంపండి లేదా కాల్ చేయండి, “నా Clozest Partner అకౌంట్ డిలీట్ చేయండి” అని చెప్పండి. అది మీరేనని మాకు తెలియకపోతే, ముందు మీ అకౌంట్ నంబర్‌కి ఒక కోడ్ పంపుతాం. 15 రోజుల్లోపు డిలీట్ చేసి, అయిపోయాక మీకు చెబుతాం. |
| hi | — | **ऐप के बिना:** अपने अकाउंट वाले ईमेल से support@clozest.in पर लिखें, या अपने अकाउंट वाले नंबर से +91 63016 47629 पर WhatsApp मैसेज भेजें या कॉल करें, और कहें “मेरा Clozest Partner अकाउंट डिलीट करें”। अगर हम पक्का न कर पाएँ कि यह आप ही हैं, तो पहले आपके अकाउंट वाले नंबर पर एक कोड भेजते हैं। हम 15 दिन के अंदर इसे डिलीट कर देते हैं और हो जाने पर आपको बताते हैं। |
| ta | — | **ஆப் இல்லாமல்:** உங்கள் அக்கவுண்டில் உள்ள ஈமெயிலிலிருந்து support@clozest.in-க்கு எழுதுங்கள், அல்லது உங்கள் அக்கவுண்ட் நம்பரிலிருந்து +91 63016 47629-க்கு WhatsApp மெசேஜ் அனுப்புங்கள் அல்லது அழையுங்கள், “என் Clozest Partner அக்கவுண்டை நீக்குங்கள்” என்று சொல்லுங்கள். அது நீங்கள்தான் என்று எங்களால் உறுதிசெய்ய முடியாவிட்டால், முதலில் உங்கள் அக்கவுண்ட் நம்பருக்கு ஒரு கோட் அனுப்புவோம். 15 நாட்களுக்குள் நீக்கி, முடிந்ததும் உங்களுக்குச் சொல்வோம். |
| kn | — | **ಆ್ಯಪ್ ಇಲ್ಲದೆ:** ನಿಮ್ಮ ಅಕೌಂಟ್‌ನಲ್ಲಿರುವ ಇಮೇಲ್‌ನಿಂದ support@clozest.in ಗೆ ಬರೆಯಿರಿ, ಅಥವಾ ನಿಮ್ಮ ಅಕೌಂಟ್ ನಂಬರ್‌ನಿಂದ +91 63016 47629 ಗೆ WhatsApp ಮೆಸೇಜ್ ಕಳುಹಿಸಿ ಅಥವಾ ಕಾಲ್ ಮಾಡಿ, “ನನ್ನ Clozest Partner ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಮಾಡಿ” ಎಂದು ಹೇಳಿ. ಅದು ನೀವೇ ಎಂದು ನಮಗೆ ಖಚಿತವಾಗದಿದ್ದರೆ, ಮೊದಲು ನಿಮ್ಮ ಅಕೌಂಟ್ ನಂಬರ್‌ಗೆ ಒಂದು ಕೋಡ್ ಕಳುಹಿಸುತ್ತೇವೆ. 15 ದಿನಗಳ ಒಳಗೆ ಡಿಲೀಟ್ ಮಾಡಿ, ಮುಗಿದಾಗ ನಿಮಗೆ ತಿಳಿಸುತ್ತೇವೆ. |
| mr | — | **ॲपशिवाय:** तुमच्या अकाउंटवरील ईमेलवरून support@clozest.in वर लिहा, किंवा तुमच्या अकाउंटच्या नंबरवरून +91 63016 47629 वर WhatsApp मेसेज पाठवा किंवा कॉल करा, आणि सांगा “माझे Clozest Partner अकाउंट डिलीट करा”. ते तुम्हीच आहात हे आम्हाला कळले नाही, तर आधी तुमच्या अकाउंटच्या नंबरवर एक कोड पाठवतो. आम्ही 15 दिवसांच्या आत ते डिलीट करतो आणि झाल्यावर तुम्हाला सांगतो. |

### `partner.clozest.in/delete-account` · `block 6`

6.2

| Language | Before | After |
|---|---|---|
| en | — | **What is deleted at once:** your name, number and email. When a salon is closed: the owner's name, the address, the documents, the photos and video, the staff's names and photos, and walk-ins' numbers and birthdays. |
| te | — | **వెంటనే ఏవి తొలగిపోతాయి:** మీ పేరు, నంబర్, ఈమెయిల్. సెలూన్ మూసివేసినప్పుడు: యజమాని పేరు, చిరునామా, పత్రాలు, ఫోటోలు, వీడియో, సిబ్బంది పేర్లు, ఫోటోలు, వాక్-ఇన్ కస్టమర్ల నంబర్లు, పుట్టినరోజులు. |
| hi | — | **तुरंत क्या हटता है:** आपका नाम, नंबर और ईमेल। सैलून बंद होने पर: मालिक का नाम, पता, दस्तावेज़, फ़ोटो और वीडियो, स्टाफ़ के नाम व फ़ोटो, और वॉक-इन ग्राहकों के नंबर और जन्मदिन। |
| ta | — | **உடனே நீக்கப்படுபவை:** உங்கள் பெயர், நம்பர், ஈமெயில். சலூன் மூடப்படும்போது: உரிமையாளரின் பெயர், முகவரி, ஆவணங்கள், புகைப்படங்கள், வீடியோ, ஊழியர்களின் பெயர்கள், புகைப்படங்கள், வாக்-இன் வாடிக்கையாளர்களின் நம்பர்கள், பிறந்தநாட்கள். |
| kn | — | **ತಕ್ಷಣ ಅಳಿಸಲಾಗುವುದು:** ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್ ಮತ್ತು ಇಮೇಲ್. ಸಲೂನ್ ಮುಚ್ಚಿದಾಗ: ಮಾಲೀಕರ ಹೆಸರು, ವಿಳಾಸ, ದಾಖಲೆಗಳು, ಫೋಟೋ ಮತ್ತು ವೀಡಿಯೊ, ಸಿಬ್ಬಂದಿಯ ಹೆಸರು, ಫೋಟೋಗಳು, ಮತ್ತು ವಾಕ್-ಇನ್ ಗ್ರಾಹಕರ ನಂಬರ್‌ಗಳು, ಹುಟ್ಟುಹಬ್ಬಗಳು. |
| mr | — | **लगेच काय काढले जाते:** तुमचे नाव, नंबर आणि ईमेल. सलून बंद झाल्यावर: मालकाचे नाव, पत्ता, दस्तऐवज, फोटो आणि व्हिडिओ, स्टाफची नावे व फोटो, आणि वॉक-इन ग्राहकांचे नंबर व वाढदिवस. |

### `partner.clozest.in/delete-account` · `block 7`

6.2

| Language | Before | After |
|---|---|---|
| en | — | **What stays, and for how long:** |
| te | — | **ఏవి ఉంటాయి, ఎంత కాలం:** |
| hi | — | **क्या रहता है, और कितने समय तक:** |
| ta | — | **எவை இருக்கும், எவ்வளவு காலம்:** |
| kn | — | **ಯಾವುದು ಉಳಿಯುತ್ತದೆ, ಎಷ್ಟು ಕಾಲ:** |
| mr | — | **काय राहते, आणि किती काळ:** |

### `partner.clozest.in/delete-account` · `block 8, item 1`

6.2 (list)

| Language | Before | After |
|---|---|---|
| en | — | The salon's name, area, city and pincode stay, so customers' past bookings still show where they were. |
| te | — | సెలూన్ పేరు, ఏరియా, నగరం, పిన్‌కోడ్ ఉంటాయి, అలా కస్టమర్ల పాత బుకింగ్‌లు ఎక్కడ జరిగాయో ఇంకా కనిపిస్తుంది. |
| hi | — | सैलून का नाम, इलाका, शहर और पिनकोड रहते हैं, ताकि ग्राहकों की पुरानी बुकिंग में अब भी दिखे कि वे कहाँ थीं। |
| ta | — | சலூனின் பெயர், பகுதி, நகரம், பின்கோடு இருக்கும், அதனால் வாடிக்கையாளர்களின் பழைய புக்கிங்குகள் எங்கே நடந்தன என்பது இன்னும் தெரியும். |
| kn | — | ಸಲೂನ್‌ನ ಹೆಸರು, ಏರಿಯಾ, ನಗರ ಮತ್ತು ಪಿನ್‌ಕೋಡ್ ಉಳಿಯುತ್ತವೆ, ಹೀಗಾಗಿ ಗ್ರಾಹಕರ ಹಿಂದಿನ ಬುಕಿಂಗ್‌ಗಳು ಎಲ್ಲಿ ಆಗಿದ್ದವು ಎಂದು ಇನ್ನೂ ಕಾಣುತ್ತದೆ. |
| mr | — | सलूनचे नाव, भाग, शहर आणि पिनकोड राहतात, म्हणजे ग्राहकांच्या जुन्या बुकिंग कुठे होत्या ते अजूनही दिसते. |

### `partner.clozest.in/delete-account` · `block 8, item 2`

6.2 (list)

| Language | Before | After |
|---|---|---|
| en | — | Your support messages stay on their ticket without your name, number or email. |
| te | — | సహాయానికి మీరు పంపిన సందేశాలు వాటి టికెట్‌పై ఉంటాయి, కానీ మీ పేరు, నంబర్ లేదా ఈమెయిల్ లేకుండా. |
| hi | — | सहायता को भेजे आपके संदेश उनके टिकट पर रहते हैं, पर आपके नाम, नंबर या ईमेल के बिना। |
| ta | — | உதவிக்கு நீங்கள் அனுப்பிய செய்திகள் அவற்றின் டிக்கெட்டில் இருக்கும், ஆனால் உங்கள் பெயர், நம்பர் அல்லது ஈமெயில் இல்லாமல். |
| kn | — | ಸಹಾಯಕ್ಕೆ ನೀವು ಕಳುಹಿಸಿದ ಸಂದೇಶಗಳು ಅವುಗಳ ಟಿಕೆಟ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ, ಆದರೆ ನಿಮ್ಮ ಹೆಸರು, ನಂಬರ್ ಅಥವಾ ಇಮೇಲ್ ಇಲ್ಲದೆ. |
| mr | — | मदतीसाठी पाठवलेले तुमचे संदेश त्यांच्या टिकिटावर राहतात, पण तुमचे नाव, नंबर किंवा ईमेल न ठेवता. |

### `partner.clozest.in/delete-account` · `block 8, item 3`

6.2 (list)

| Language | Before | After |
|---|---|---|
| en | — | Payment records (amounts, dates, plan and payment ids; never card numbers or UPI PINs) are kept for as long as tax and company law require: 8 years. |
| te | — | చెల్లింపు రికార్డులు (మొత్తాలు, తేదీలు, ప్లాన్, పేమెంట్ IDలు; కార్డ్ నంబర్లు లేదా UPI PINలు ఎప్పుడూ కాదు) పన్ను, కంపెనీ చట్టాలు అడిగినంత కాలం ఉంచబడతాయి: 8 సంవత్సరాలు. |
| hi | — | भुगतान के रिकॉर्ड (रकम, तारीखें, प्लान और पेमेंट ID; कार्ड नंबर या UPI PIN कभी नहीं) उतने समय रखे जाते हैं जितना टैक्स और कंपनी कानून माँगता है: 8 साल। |
| ta | — | கட்டணப் பதிவுகள் (தொகைகள், தேதிகள், பிளான் மற்றும் பேமெண்ட் ID-கள்; கார்டு எண்கள் அல்லது UPI PIN-கள் ஒருபோதும் இல்லை) வரி மற்றும் நிறுவனச் சட்டம் கேட்கும் காலம் வரை வைக்கப்படும்: 8 ஆண்டுகள். |
| kn | — | ಪಾವತಿ ದಾಖಲೆಗಳನ್ನು (ಮೊತ್ತಗಳು, ದಿನಾಂಕಗಳು, ಪ್ಲಾನ್ ಮತ್ತು ಪೇಮೆಂಟ್ ID ಗಳು; ಕಾರ್ಡ್ ನಂಬರ್ ಅಥವಾ UPI PIN ಎಂದಿಗೂ ಇಲ್ಲ) ತೆರಿಗೆ ಮತ್ತು ಕಂಪನಿ ಕಾನೂನು ಕೇಳುವಷ್ಟು ಕಾಲ ಇಡಲಾಗುತ್ತದೆ: 8 ವರ್ಷ. |
| mr | — | पेमेंटच्या नोंदी (रक्कम, तारखा, प्लान आणि पेमेंट ID; कार्ड नंबर किंवा UPI PIN कधीच नाही) कर आणि कंपनी कायदा मागतो तितका काळ ठेवल्या जातात: 8 वर्षे. |

### `partner.clozest.in/delete-account` · `block 8, item 4`

6.2 (list)

| Language | Before | After |
|---|---|---|
| en | — | As the law requires (DPDP Rules, rule 8(3)), a locked, encrypted copy of what was deleted is kept for one year, out of everyone's reach and used only if the law asks for it; then it is erased. |
| te | — | చట్టం ప్రకారం (DPDP నియమాలు, నియమం 8(3)), తొలగించిన దాని లాక్ చేసిన, ఎన్‌క్రిప్ట్ చేసిన ఒక కాపీ ఒక సంవత్సరం ఉంచబడుతుంది, ఎవరికీ అందుబాటులో లేకుండా, చట్టం అడిగితేనే ఉపయోగిస్తారు; తర్వాత దాన్ని తుడిచివేస్తారు. |
| hi | — | कानून के अनुसार (DPDP नियम, नियम 8(3)), जो हटाया गया उसकी एक लॉक की हुई, एन्क्रिप्टेड कॉपी एक साल तक रखी जाती है, किसी की पहुँच से बाहर, और केवल कानून के माँगने पर उपयोग होती है; फिर उसे मिटा दिया जाता है। |
| ta | — | சட்டப்படி (DPDP விதிகள், விதி 8(3)), நீக்கப்பட்டதன் பூட்டப்பட்ட, குறியாக்கம் செய்யப்பட்ட ஒரு நகல் ஒரு ஆண்டு வைக்கப்படும், யாருக்கும் எட்டாமல், சட்டம் கேட்டால் மட்டும் பயன்படுத்தப்படும்; பிறகு அழிக்கப்படும். |
| kn | — | ಕಾನೂನಿನ ಪ್ರಕಾರ (DPDP ನಿಯಮಗಳು, ನಿಯಮ 8(3)), ತೆಗೆದದ್ದರ ಲಾಕ್ ಮಾಡಿದ, ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿದ ಒಂದು ಪ್ರತಿ ಒಂದು ವರ್ಷ ಇಡಲಾಗುತ್ತದೆ, ಯಾರಿಗೂ ಸಿಗದಂತೆ, ಕಾನೂನು ಕೇಳಿದರೆ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ; ನಂತರ ಅಳಿಸಲಾಗುತ್ತದೆ. |
| mr | — | कायद्यानुसार (DPDP नियम, नियम 8(3)), जे काढले त्याची एक लॉक केलेली, एन्क्रिप्ट केलेली प्रत एक वर्ष ठेवली जाते, कोणाच्याही आवाक्याबाहेर, आणि फक्त कायद्याने मागितल्यास वापरली जाते; नंतर ती पुसली जाते. |

### `partner.clozest.in/delete-account` · `block 8, item 5`

6.2 (list)

| Language | Before | After |
|---|---|---|
| en | — | The security log (sign-ins and the device's network address) is kept for one year, then erased. |
| te | — | భద్రతా లాగ్ (సైన్-ఇన్‌లు, డివైస్ నెట్‌వర్క్ అడ్రస్) ఒక సంవత్సరం ఉంచి, తర్వాత తుడిచివేస్తారు. |
| hi | — | सुरक्षा लॉग (साइन-इन और डिवाइस का नेटवर्क पता) एक साल रखा जाता है, फिर मिटा दिया जाता है। |
| ta | — | பாதுகாப்புப் பதிவு (சைன்-இன்கள், சாதனத்தின் நெட்வொர்க் முகவரி) ஒரு ஆண்டு வைக்கப்பட்டு, பிறகு அழிக்கப்படும். |
| kn | — | ಭದ್ರತಾ ದಾಖಲೆಯನ್ನು (ಸೈನ್-ಇನ್‌ಗಳು ಮತ್ತು ಸಾಧನದ ನೆಟ್‌ವರ್ಕ್ ವಿಳಾಸ) ಒಂದು ವರ್ಷ ಇಟ್ಟು, ನಂತರ ಅಳಿಸಲಾಗುತ್ತದೆ. |
| mr | — | सुरक्षा लॉग (साइन-इन आणि डिव्हाइसचा नेटवर्क पत्ता) एक वर्ष ठेवला जातो, नंतर पुसला जातो. |

### `partner.clozest.in/delete-account` · `block 9`

6.2

| Language | Before | After |
|---|---|---|
| en | — | **A helper or barber:** deleting your account takes you off the salon; the salon's own records stay. |
| te | — | **హెల్పర్ లేదా బార్బర్:** మీ అకౌంట్ డిలీట్ చేస్తే మీరు సెలూన్ నుంచి తొలగిపోతారు; సెలూన్ సొంత రికార్డులు ఉంటాయి. |
| hi | — | **हेल्पर या बार्बर:** अकाउंट डिलीट करने से आप सैलून से हट जाते हैं; सैलून के अपने रिकॉर्ड रहते हैं। |
| ta | — | **ஹெல்பர் அல்லது பார்பர்:** உங்கள் அக்கவுண்டை நீக்கினால் நீங்கள் சலூனிலிருந்து நீக்கப்படுவீர்கள்; சலூனின் சொந்தப் பதிவுகள் இருக்கும். |
| kn | — | **ಹೆಲ್ಪರ್ ಅಥವಾ ಬಾರ್ಬರ್:** ನಿಮ್ಮ ಅಕೌಂಟ್ ಡಿಲೀಟ್ ಮಾಡಿದರೆ ನೀವು ಸಲೂನ್‌ನಿಂದ ಹೊರಗೆ ಹೋಗುತ್ತೀರಿ; ಸಲೂನ್‌ನ ಸ್ವಂತ ದಾಖಲೆಗಳು ಉಳಿಯುತ್ತವೆ. |
| mr | — | **हेल्पर किंवा बार्बर:** तुमचे अकाउंट डिलीट केल्यावर तुम्ही सलूनमधून निघता; सलूनच्या स्वतःच्या नोंदी राहतात. |

### `partner.clozest.in/delete-account` · `block 10`

6.2

| Language | Before | After |
|---|---|---|
| en | — | Our privacy policy: partner.clozest.in/privacy |
| te | — | మా ప్రైవసీ పాలసీ: partner.clozest.in/privacy |
| hi | — | हमारी प्राइवेसी पॉलिसी: partner.clozest.in/privacy |
| ta | — | எங்கள் பிரைவசி பாலிசி: partner.clozest.in/privacy |
| kn | — | ನಮ್ಮ ಪ್ರೈವಸಿ ಪಾಲಿಸಿ: partner.clozest.in/privacy |
| mr | — | आमची प्रायव्हसी पॉलिसी: partner.clozest.in/privacy |

### `partner.clozest.in/subscription` · `sub_open`

The button (Meera, clozest-websites 52c140f); “Subscription” as the app names the screen (`profile.subscription`).

| Language | Before | After |
|---|---|---|
| en | — | Open Subscription in Clozest Partner |
| te | — | Clozest Partner లో “సబ్‌స్క్రిప్షన్” తెరవండి |
| hi | — | Clozest Partner में “सब्सक्रिप्शन” खोलें |
| ta | — | Clozest Partner-இல் “சப்ஸ்கிரிப்ஷன்” திறங்கள் |
| kn | — | Clozest Partner ನಲ್ಲಿ “ಸಬ್‌ಸ್ಕ್ರಿಪ್ಷನ್” ತೆರೆಯಿರಿ |
| mr | — | Clozest Partner मध्ये “सबस्क्रिप्शन” उघडा |

### `partner.clozest.in/subscription` · `sub_none`

Under the button.

| Language | Before | After |
|---|---|---|
| en | — | Don't have the app on this phone? Open Clozest Partner on the phone you use for your salon. |
| te | — | ఈ ఫోన్‌లో యాప్ లేదా? మీ సెలూన్ కోసం వాడే ఫోన్‌లో Clozest Partner తెరవండి. |
| hi | — | इस फ़ोन में ऐप नहीं है? जिस फ़ोन से आप सैलून चलाते हैं, उसमें Clozest Partner खोलें। |
| ta | — | இந்த போனில் ஆப் இல்லையா? உங்கள் சலூனுக்குப் பயன்படுத்தும் போனில் Clozest Partner-ஐத் திறங்கள். |
| kn | — | ಈ ಫೋನ್‌ನಲ್ಲಿ ಆ್ಯಪ್ ಇಲ್ಲವೇ? ನಿಮ್ಮ ಸಲೂನ್‌ಗಾಗಿ ಬಳಸುವ ಫೋನ್‌ನಲ್ಲಿ Clozest Partner ತೆರೆಯಿರಿ. |
| mr | — | या फोनवर ॲप नाही? सलूनसाठी तुम्ही वापरता त्या फोनवर Clozest Partner उघडा. |
