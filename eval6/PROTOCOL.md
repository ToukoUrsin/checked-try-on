# eval6: Clothsy on its own output, against the museum's own colour words (written before any scoring)

Written 2026-12-21 07:26 UTC, committed before any museum label was extracted and before any measurement or AI answer for this test was looked at. One museum record (nmaahc_2007.3.946, garment g01) was fetched once before writing this, only to see the API's field names.

## Question
On real Clothsy try-ons, is the garment still the colour the museum that owns it says it is? Two ways of finding out what colour it is:
(a) measured from the pixels, no AI (public/js/measure.js), and
(b) what a shopper hears from the app (the AI colour read, colour_prompt.json) against the same model asked plainly.

## Cases (fixed now)
Every Clothsy try-on we hold whose garment is known: the 60 pairs of eval4/inventory.json (sha256 1780945f762bb9e1e05151faf2672ab5b95d970ffb26274421a732d9a5edc689, see eval4/PROTOCOL5.md), keeping those whose garment is a catalogue garment (public/catalogue/garments.json) with a Smithsonian NMAAHC record (its source_url): **46 try-ons of 35 garments**.
- eval2 A (30), eval2 B2/C (8, second try-ons of 8 of the same garments on the same people), catalogue (5), and the 3 "upgrade-spike" try-ons made from another museum photo of g05, g13, g14.
- Left out, garment has no NMAAHC record: 3 test-card T-shirts, 3 "true-colour" garments (magenta dress, blue beaded vest, green embroidered dress; their source is not recorded in this repo), 8 Metropolitan Museum garments (a different museum; not this label source).
No new try-ons are made and the Clothsy API is not called.

## Museum label (labels the build did not make)
Source: the Smithsonian Open Access API record of each garment, https://api.si.edu/openaccess/api/v1.0/content/edanmdm:<id>?api_key=DEMO_KEY (<id> from source_url, e.g. nmaahc_2007.3.946); if it refuses, https://api.si.edu/openaccess/api/v1.0/search?q=<id>&api_key=DEMO_KEY. Each record is fetched once and cached in eval6/si/<id>.json (eval6/fetch_si.py). The text used is the freetext note labelled "Description", written by the museum's cataloguers.

Rule (eval6/labels.py, fixed now):
1. Sentence 1 = the Description up to the first ". ".
2. Colour words = the lexicon of eval5/score.py (FAM, 11 families, copied unchanged), whole words, case-insensitive; "multicolored" and the like name no family.
3. R1: the colour words in sentence 1 before the first garment noun (dress, skirt, jacket, blouse, coat, tunic, suit, qipao, cheongsam, top, shirt, vest, gown, ensemble, jumpsuit, sweater, cardigan, cape, caftan, robe, pants, trousers, belt). The museum label = the union of their families (so "pink and silver brocade jacket" = pink, grey).
4. If R1 finds none, R2: the colour words in sentence 1 up to the first " with ", " trimmed", " lined", " printed", " embroidered", " decorated" or " featuring".
5. If neither finds a colour word: no label, left out.
Hand check: I read every Description in full and mark each rule label "ok" or "ambiguous" with a reason (eval6/labels.json). Ambiguous = the words the rule picked do not name the main fabric's colour (a lining, trim, flower, metal), the description contradicts itself, or the main colour is not stated. Ambiguous cases are left out, not corrected; their number is reported. The hand check is done before any measurement or AI answer below is looked at.

## Measures
### (a) Clothsy colour fidelity, no AI
Frozen measurement (same code and hashes as eval4/PROTOCOL5.md; script eval4/measure5.mjs, run in an erun sandbox, output eval6/measured.json; it must reproduce eval4/measured5.json on these rows).
- Try-on: measureTryon(person photo, try-on) main colour, ISCC-NBS name. Its family = the FAM family of the name's last word (the hue noun: "dark grayish red" is red, "yellowish white" is white; gray = grey, violet = purple, olive = green).
- Match = that family is in the museum label's families. A refusal is not a match.
- Primary: X of N try-ons match, Wilson 95% CI. Also: among measured (not refused), and first try-on per garment only (one per garment).
- Reference: the same on the shop photo (measureShop), the museum's own photo of the garment: how often the measurement itself agrees with the museum's words. Paired difference try-on minus shop photo, bootstrap 95% CI resampling garments (10,000, seed 1).
- Secondary (lenient): a match if any word of the ISCC-NBS name (incl. "reddish", "purplish" ...) falls in the museum's families.

### (b) What a shopper hears
- App: the spoken colour, `say` (the app speaks say || colour). For the 35 try-ons the app holds a saved reading for (public/catalogue/readings.json; 30 eval2 A try-ons are byte-identical to catalogue try-ons, plus the 5 catalogue ones) the saved reading is what the app says, and is used as is. Those were made on 2026-12-11 with the colour prompt as it was then (cf541b2; the prompt's "ground colour" wording was added on 2026-12-12, 1e74903). For the other 11 try-ons (8 B2/C, 3 upgrade-spike): colour_prompt.json as now, gpt-6-luna via the relay (https://hk-llm-relay.fly.dev/v1), temperature 0, response_format json_object, the try-on bytes as sent by server.mjs (colourOut).
- Plain: the same model, the try-on bytes the same way, the text "What colour is this garment?" and nothing else, temperature 0, max_tokens 300.
- Secondary app arm: colour_prompt.json as now, run fresh on all 46 the same way (so both arms are same-day, temperature 0).
- At most one relay call every 2 s. Script eval6/run_ai.py; outputs eval6/ai.json (every raw answer kept).
- Scored colour = the families of the first colour word in the text (lexicon above, earliest match; a longer phrase wins at the same position, e.g. "off white"). No colour word = no match.
- Match = those families meet the museum label's families.
- Primary: share matching, app minus plain, paired bootstrap 95% CI resampling garments (10,000, seed 1). Also each arm's X of N with Wilson CI, and per-case rows.
- Secondary (lenient): a match if any colour word in the text is in the museum's families (this favours longer answers).

## What will be claimed (pre-registered)
(a)
- The README states X of N with its CI, and the shop-photo reference with its CI, as "the measured colour of the garment in Clothsy's try-on is in the museum's colour family in X of N".
- If the try-on-minus-shop CI includes 0: "Clothsy's try-ons agree with the museum about as often as the museum's own photo measured the same way; this test shows no colour drift by Clothsy" (not "no drift").
- If the CI is below 0: "Clothsy's try-ons drift from the museum's colour more often than the measurement on the museum's photo", with the cases.
- If above 0: reported as is, with the shop-photo cases that disagree.
(b)
- CI above 0: "on real Clothsy try-ons, the colour the app says matched the museum's own words more often than the same AI asked plainly".
- CI below 0: "the same AI asked plainly matched the museum's words more often than the app's colour read"; this is stated in the README.
- CI includes 0: "no difference shown between the app's colour and the AI asked plainly" and no claim that the app is better.
- The secondary arm and the lenient scores are reported beside the primary, never instead of it.

## Limits (stated with the results)
The museum's words describe the garment, not the photo or the try-on; lighting, fading and the photo can differ from them. The people in eval2 and the catalogue are AI-generated model photos. n is small (46 try-ons, 35 garments) and 11 try-ons repeat a garment. The catalogue's listing titles were written from the museum titles, but neither arm of (b) nor the measurement sees the listing or the title. Colour family is coarse (navy and sky blue are both blue); cream and ivory count as white or brown.

## Notes added before scoring (2026-12-21 07:32 UTC)
- Records: the DEMO_KEY allowed 10 calls from this machine and then answered HTTP 429 (OVER_RATE_LIMIT, retry-after about 16 h) on both the content and the search URL, after 9 of the 35 records. The other 26 were read from the Smithsonian's public Open Access bulk copy of the same records on AWS Open Data (s3://smithsonian-open-access/metadata/edan/nmaahc/, no sign-up; eval6/fetch_s3.py, run in an erun sandbox). For the 9 records fetched both ways the Descriptions are identical (eval6/si_bulk_check.json).
- Labels (eval6/labels.json), hand check done before any measurement or AI answer was looked at: 32 garments labelled; 2 without a colour in sentence 1 (g36 "A wool single breasted man's jacket", g16 "A 'fit n' flair' cotton eyelet dress with black flocking"); 1 ambiguous and left out (g35: "pink and silver brocade" in sentence 1, "peach silk satin brocade" in sentence 2). Cases scored: 43 try-ons of 32 garments.
- Measurement: eval4/measure5.mjs ran in an erun sandbox into eval6/measured.json; score.py asserts it equals eval4/measured5.json on every scored row. (The sandbox log printed the verdict lines of the 8 Met pairs, which are not in this test.)
## After scoring (2026-12-21 07:36 UTC)
Results: eval6/score.json (python3 eval6/score.py), summarised in README.md ("Clothsy on its own output"). Nothing in the rule, labels or arms was changed after the AI answers and measurements were looked at. One descriptive number was added to score.py afterwards and is not pre-registered: the pairs where both the try-on and the museum photo were measured (a_measured.both_measured). The primary (b) interval's upper end is exactly 0.0, which the protocol counts as including 0: "no difference shown".
