# Checked Try-On

Try a garment on with the Clothsy try-on API, then hear the try-on read aloud: the colour, where the garment ends on the body and the sleeves. One colour name is said, the AI's; the try-on's colour is also measured from the pixels and compared with the shop's own product photo, and every colour conflict (with the listing's words, with the shop photo measured, or with the shop photo per the AI's comparison) is flagged and said aloud. Built for blind and low-vision shoppers, who can't see a try-on picture.

**Live:** https://hk-hackthefashion-global.fly.dev

**Video:** https://youtu.be/2Zw_vqFwqyw

**Previous version (as first submitted on 9 Dec, kept for reference, saved try-ons only):** https://hk-htf-v1.fly.dev

Why: Sofia Gallo, who is legally blind, asked her sister what colour three "lilac" sweaters really were (one "a white-ish purple", one "closer to light pink") and wrote: "if a website calls something 'lilac,' I have to take them at their word" ("Is This Sweater Purple or Lilac?", Equal Entry, 2019). A try-on picture is one more thing she would have to take on trust.

## Asked by blind people

VizWiz (Gurari et al., CVPR 2018, CC BY 4.0, https://vizwiz.org) is a set of photos blind people took on their phones, each with the question they asked aloud and answered by 10 sighted helpers. Of its 24,842 questions (train and val), 1,583 are about clothes, and 1,026 of those ask the colour. The home page opens with one of them, "What color... what color is this skirt?" (helpers: white 9, grey 1). **Ask about your clothes** (`#/ask`, `POST /api/ask`, prompt `ask_prompt.json`) answers that kind of question about your own photo, and shows three real VizWiz test questions with the helpers' answers and what the same AI said when asked plainly (`public/vizwiz/`, made by `eval5/make_examples.py`). On a try-on, the slip has the same questions as buttons: "What colour is it?", "Any print?", "Same as the shop photo?".

### eval5: the person's own question, asked our way and plainly

**Headline (questions the prompt was not revised against):** on 343 real colour questions from blind people where the helpers could tell, the app named a wrong colour **32** times; the same AI asked the person's own question, **55** (paired bootstrap 95% CI of the difference [-36, -11]); right 291 vs 285. 93 of these were never run before the final prompt; the other 250 were run once with v5 (see below). The numbers on the 332 it was revised against follow.

Protocol committed before the first test run (`eval5/PROTOCOL.md`, with every later change written down there before it ran). Both arms use the same model (gpt-6-luna), the same photo, temperature 0 and image detail high; "plain" is the person's question and the photo, nothing else. Two coders (Claude Opus agents, each working alone, without the arm, photo or helper answers) wrote down for every spoken text whether it refused or which colour it stated. A stated colour is right when its colour family was named by at least 3 of the 10 helpers (`eval5/score.py`). Test: 332 questions, 82 where at least 5 of the 10 helpers could not tell and 250 where at most 2 could not.

| | this app (`ask_prompt.json`, v6) | same AI asked plainly |
|---|---|---|
| **wrong or unsupported colours said (of 332)** | **43** | **98** |
| a colour stated where most helpers could not tell (of 82) | 19 | 54 |
| right, where the helpers could tell (of 250) | 212 | 201 |
| wrong, where the helpers could tell | 24 | 44 |
| no colour given, where the helpers could tell | 14 | 5 |

Wrong colours: 55 fewer, paired bootstrap 95% CI [-71, -39]. Right answers: +4.4 points, 95% CI [-0.8, 9.6]: as many right (the protocol's -5-point margin), not proven more.

How v6 came about, in order (all in `eval5/PROTOCOL.md`): the pre-registered prompt (v3, `eval5/ask_prompt_v3.json`) scored 48 vs 98 wrong or unsupported on these 332, right 211 vs 201. A fresh tester's 30 inputs on the app then passed only 23 (it answered about the wrong item when the named garment was missing, gave a colour for a photo with no clothing, read printed words out wrongly, and ignored questions beyond colour). v4 and v5 fixed those and failed the protocol's ship rule (v5 also answered English questions in Spanish); v6 passed it. Because the 332 had been seen, v6 was also run on 343 answerable cases never used for v3 (250 seen once by v5, 93 never run before): **32 vs 55 wrong colours** (CI [-36, -11]), right 291 vs 285 (+1.7 points, CI [-2.0, 5.5]). The coders gave the same code on 1,349 of the 1,350 v6 texts.

What this does not show: these are everyday photos people took of their own clothes, not try-ons; one model (gpt-6-luna); both coders were Claude Opus agents (the protocol asked for two different models; this environment ran both on the same one), and their near-total agreement says the short texts were easy to code, not that the coding is independent of the model family. The three examples on `#/ask` are sent to the model as 900-px copies, so a live answer can differ from the stored one; without a relay token the page shows the stored answer, labelled as saved.

Reproduce:

```
python3 eval5/build_sets.py <VizWiz Annotations dir>     # train.json + val.json -> eval5/cases.json (then build_fresh*.py)
OUT=eval5/out_test_v6.json OPENAI_API_KEY=... python3 eval5/run.py test      # both arms
# code eval5/coder_input_v6.json with eval5/CODER.md (two coders, each alone) -> eval5/coder_v6_c1.json, eval5/coder_v6_c2.json
python3 eval5/score.py eval5/coder_key_v6.json eval5/coder_v6_c1.json eval5/coder_v6_c2.json test eval5/score_v6_test.json
python3 eval/make_numbers.py                             # -> public/numbers.json ("vizwiz")
```

## What is measured and what is AI

| | how | shown as |
|---|---|---|
| same or different colour from the shop photo | measured in the browser, no AI (`public/js/measure.js`) | "The try-on's colour matches the shop photo (measured)." or "The try-on's colour differs from the shop photo (measured).", tick or flag; the measured name and numbers only under "How it was measured", with "very dark" or "very light" when the measured colour is near black or white |
| colour words and print, length, sleeves, garment | vision model (`read_prompt.json`, `colour_prompt.json`) | "read by AI"; the one colour name said; flagged when it disagrees with the listing. When the AI's word clashes with the listing but the measured check matches the shop photo, it says so once: "Colour: navy, but the listing says black. The try-on's colour matches the shop photo (measured), so the AI's colour word may be off." |
| colour against the product photo when there is no photo from before the try-on (**Read me any photo**, shop button without it) | vision model (`compare_prompt.json`, colour field) | flag "The AI's comparison says the colour differs", said as the AI's, not a measurement; it said so wrongly on 1 of 44 unchanged try-ons (`eval2/checker2/results3.json`) |
| print, collar, sleeves, type against the shop photo | vision model (`compare_prompt.json`) | "Described by AI, not checked", no tick or flag |

How the colour is measured: Clothsy leaves the rest of the picture almost untouched, so where the try-on differs from the person's photo is the garment. Its main colour is measured in CIELAB (weighted k-means) and named with the nearest ISCC-NBS colour name. The shop photo's garment is what is left after removing the background connected to the border. The two main colours are compared by CIEDE2000; under 10 counts as the same colour. It refuses, saying why, when the pictures don't line up, the garment can't be separated from the shop photo's background, or there is no single main colour.

Listing colours are matched by colour family (`public/js/listing.js`, no AI): a lighting shift inside a family still matches (cream and ivory, burgundy and dark red, lilac and light purple, charcoal and black), a neighbouring family does not (teal and navy, lilac and pink, black and navy), and dark against light is a clash (navy and sky blue). A print listing on a garment of another colour is a colour mismatch; a print listing on a plain garment of the right colour is a print mismatch. Unit tests: `node test/test_listing.mjs` (52 listing-vs-read pairs from the catalogue's titles and saved AI reads, each both ways round, plus all 35 saved reads against their listings).

The spoken read-out is ordered by what matters: garment, colour and any clash with the listing, the measured check, length, sleeves, then once at the end what was read by AI and the AI's shape notes, not checked. On skirts, trousers and shorts nothing is said about sleeves, and the AI's sleeve and collar notes are dropped: the sleeves in the picture are the model's own top.

Same pictures, same answer: nothing in the measurement is random (the k-means starts are fixed), and the app always measures the same full-size shop photo, on a first visit and on a return. Under "How it was measured" each slip shows the measured ISCC-NBS name, the CIELAB numbers, the CIEDE2000 difference, a fingerprint of each picture measured, and the two garment masks: the pixels Clothsy changed (the garment we measured) and the garment cut from the shop photo.

## The number

On 60 fashion photos whose garment length and sleeve length were labelled by people (Fashionpedia val2020, not by us), the read-out got **79.2%** of length and sleeve facts right. The cheapest alternative a blind shopper has today, a general AI photo description from the same model ("describe the outfit so I can decide whether to buy it"), got **50%**: **+29.2 points, 95% CI [20, 39.2]** (paired bootstrap).

| | read-out | general description |
|---|---|---|
| length right | 78.3% | 40% |
| sleeves right | 80% | 60% |
| never said where it ends | 0 of 60 | 27 of 60 |

Most of the gap is that the general description often leaves the length out; when it does state a length it is right 24/33, close to the read-out's 47/60.

How it was scored: both texts per photo were shuffled with the source hidden and coded by two coders (Claude agents, each working alone) into length and sleeve classes (`eval/fp/EXTRACTOR.md`); a fact counts only if it is stated and matches the human label. Pre-set mapping from Fashionpedia attributes in `eval/fp/score_fp.py`.

Reproduce (needs an OpenAI-compatible endpoint; the images are fetched from Fashionpedia's public bucket):

```
cd eval/fp && python3 sel.py && python3 ext.py            # pick 60 photos (seeded), fetch them into img/
OPENAI_API_KEY=... python3 arms.py cases.json img arms.json   # both read-outs
# code texts.json with EXTRACTOR.md (two coders) -> coder1.json, coder2.json
python3 score_fp.py . > score.json && cd ../.. && python3 eval/make_numbers.py
```

Secondary check on real Clothsy output (small, not the headline): on an earlier set of 17 Clothsy try-ons (not the same set as the 20 pairs of the earlier check below), the read-out matched two AI labellers (Claude agents, each working alone) on sleeves 15/17 and on length 5/9. Most of those try-ons cut the person off at the shins, where the length is a guess; the app now says so when the feet are out of the picture.

## Colour and print

The AI colour read (`colour_prompt.json`) names the base colour and the print with its colours ("black with pink and white flowers"). In `eval3` (protocol `eval3/PROTOCOL4.md`) two fresh labellers (Claude agents, each alone) graded three descriptions of each of the 35 saved try-ons in random order, blind to where each came from. Right by both: **AI colour read 33 of 35, measured ISCC-NBS name 25 of 35, first AI read 19 of 35** (without the 4 development items: 29, 22, 17 of 31). The measured name is worse, so the AI's colour words are the one colour name shown and said; the measured name is only under "How it was measured".

## Did the try-on keep the garment?

A try-on can quietly change the garment: on our saved red dress Clothsy turned a flat shirt collar into a stand-up collar. A shopper who can't see the picture would never know.

### Clothsy on 30 garments never tried before (eval2/)

Written down before the first try-on (`eval2/PROTOCOL.md`, cases in `eval2/cases.json`, commit 256e636). Two labellers (Claude agents, each alone, blind to the method; `eval2/LABELLER2.md`) marked colour, print, collar, sleeves and type as same or changed. Clothsy kept all five in **26 of 30** first try-ons (a close-look pass by two more labellers: 27 of 30), **17.1 s median** per try-on (26.0 s p90, 51 calls). A second Clothsy call with the shop's next photo fixed 0 of the 3 real changes it retried, so it is off (`REPAIR=1` turns it on) and a try-on costs one credit. Scores: `python3 eval2/score.py`.

### The colour check (eval3/)

On all 51 labelled eval2 try-ons (30 first try-ons, 21 retries of the same garments). No image had a colour change marked by both labellers, so every "differs" is a false alarm. Wilson 95% intervals.

| limit (CIEDE2000) | 30 first try-ons (limit chosen here) | 21 retries | all 51 |
|---|---|---|---|
| 5 | 12/25 = 48% (30-66.5%) | 7/18 = 38.9% (20.3-61.4%) | 19/43 = 44.2% |
| 8 | 6/25 = 24% (11.5-43.4%) | 3/18 = 16.7% (5.8-39.2%) | 9/43 = 20.9% |
| **10 (used)** | **2/25 = 8% (2.2-25%)** | **0/18 = 0% (0-17.6%)** | **2/43 = 4.7% (1.3-15.5%)** |
| 12 | 1/25 = 4% (0.7-19.5%) | 0/18 = 0% (0-17.6%) | 1/43 = 2.3% |

The limit rule was fixed before measuring: the smallest of 5, 8, 10, 12 with at most 10% false alarms on the measured first try-ons. Refused, with no colour claim: **8 of 51** (15.7%, 8.2-28%); 7 because the shop photo's garment could not be cut from its background (mostly pale on pale), 1 with no single main colour. Measuring one try-on took a median 117 ms (Node, one CPU core; re-run on 2026-12-11 after wording and determinism fixes, with every result the same as the first run, which took 105 ms).

What this test cannot show: there was no real colour change to catch. On synthetic changes (the try-on garment's hue turned in CIELAB, lightness and chroma kept) it caught 15/43 at 20 degrees, 26/43 at 40 and 30/43 at 60; on colourful garments (shop chroma at least 15) 12/17, 17/17 and 17/17. Black, white and grey barely change when the hue turns. The 21 retries share garments and people with the 30 first try-ons, so they are not an independent held-out set.

### Real colour changes, colour-only labels (eval4/)

Protocol eval4/PROTOCOL5.md, written before labelling. All 60 Clothsy try-ons we hold whose inputs we can identify (eval2 30 + 8 distinct retries, 5 catalogue, 17 others), shown to two blind AI labellers (Claude) with one question: would a shopper call the try-on a different colour from the shop photo? Both said "different" on 2. The frozen check (measure.js, limit 10) caught 1 (an ivory dress that came out peach-pink, CIEDE2000 12.0) and missed 1 (a tan print with a burgundy grid that came out brick red; main colour 2.6 apart). It said "differs" on 4 others (both labellers did not say different) and refused 16. Two real changes give no usable catch rate; eval4/caught/ has both pictures. Re-run: `node eval4/measure5.mjs && node eval4/score5.mjs`.

### Shape notes: not checked, and why

The AI's notes on print, collar, sleeves and type against the shop photo are shown as "Described by AI, not checked". We asked the same prompt and model 5 fresh times on each of the 51 try-ons and scored 5 voting rules. None reached 10% false alarms:

| rule | first try-ons: caught / false alarms | retries: caught / false alarms |
|---|---|---|
| either of 2 looks (the app) | 3/4 / 8/26 = 30.8% | 1/3 / 14/18 = 77.8% |
| both of 2 looks | 1/4 / 4/26 = 15.4% | 0/3 / 8/18 = 44.4% |
| 2 of 3, 3 of 5, 4 of 5 | 1-2 of 4 / 15.4-23.1% | 1/3 / 50-77.8% |

The wrong notes repeat on every look (a sleeveless garment read as cap sleeves, a coarse weave read as a print), so voting trades catches for false alarms. Lowering them needs a different question or picture, not more votes.

An earlier version of this check scored 17 of 20 changes with 2 false alarms on 20 pairs, but those were the pairs its prompt was written on (`eval/kept/`); the tests above replace it.

## Clothsy on its own output (eval6/)

Labels the build did not make: for every Clothsy try-on we hold of a museum garment, the colour the Smithsonian's cataloguers wrote in the garment's own record (NMAAHC Open Access, the first sentence of the "Description", e.g. "A black silk twill mid length dress printed with pink and blue flowers"), mapped to 11 colour families by a fixed word rule and checked by hand on all 35 records: 32 labelled, 1 ambiguous (pink in one sentence, peach in the next) and 2 with no colour in the first sentence, left out. Cases: **43 try-ons of 32 garments** (eval4/inventory.json; no new try-ons). Protocol committed before scoring: `eval6/PROTOCOL.md`.

| | in the museum's colour family | Wilson 95% CI |
|---|---|---|
| measured main colour of the garment in the try-on (no AI, `measure.js`) | **30 of 43** (69.8%) | 54.9 to 81.4 |
| the same measurement on the museum's own photo | 25 of 43 (58.1%) | 43.3 to 71.6 |
| colour the app says (`colour_prompt.json`) | **37 of 43** (86.0%) | 72.7 to 93.4 |
| same AI asked plainly "What colour is this garment?" | 38 of 43 (88.4%) | 75.5 to 94.9 |

- Clothsy's colour, measured: in no case did the museum photo measure inside the museum's colour family and the try-on outside it (0 of 25). The try-on did better than the museum photo (+11.6 points, paired bootstrap over garments, 95% CI [2.4, 22.5]) mostly because the measurement refused 10 museum photos where the garment fills too little of the frame; where both sides were measured, 27 and 25 of 32. So this test shows no colour drift by Clothsy; it does not prove there is none. Of the 13 misses, 5 are pairs where the museum photo also measured outside the family (peach, red, black and taupe garments), 2 are refusals, and 6 are pale garments (5 cream, 1 pale green) measured as pale yellowish pink, brownish pink, pinkish white or pale orange yellow, where the museum photo could not be measured.
- What a shopper hears: the app's colour and the plain answer matched the museum about equally often, -2.3 points (95% CI [-7.7, 0.0]): **no difference shown**, and no claim that the app's colour word is better. They differ on one garment (g39, "a plaid red jacket" of red and tan wool: the app said "tan with burgundy", plainly "reddish-brown"). Both said pink for the museum's red qipao (g08), where the measurement said strong red. The app's answers here are the saved readings it serves for 32 catalogue try-ons (made with the colour prompt of 11 Dec) and fresh ones for the other 11; the current prompt run fresh on all 43 scored 36 of 43 (CI of the difference [-12.5, 0.0]).

Limits: the museum's words describe the garment as catalogued, not the photo or the try-on (fading and lighting can differ); colour families are coarse (navy and sky blue are both blue; cream counts as white or brown); the people in most try-ons are AI-generated model photos; n is small and 11 try-ons repeat a garment. The DEMO_KEY allowed 9 records before HTTP 429; the other 26 came from the Smithsonian's public bulk copy of the same records (identical Descriptions on the 9 fetched both ways).

Reproduce:

```
python3 eval6/fetch_si.py; python3 eval6/fetch_s3.py   # records -> eval6/si/ (cached)
python3 eval6/labels.py                                 # rule -> eval6/labels_rule.json (hand check in eval6/labels.json)
node eval4/measure5.mjs eval6/measured.json             # the frozen measurement
OPENAI_API_KEY=... python3 eval6/run_ai.py              # both AI arms -> eval6/ai.json
python3 eval6/score.py && python3 eval/make_numbers.py  # -> eval6/score.json, public/numbers.json ("eval6")
```

## What we tried first and dropped

Our first browser measurement (MediaPipe pose and a clothes segmenter) got sleeves right less often than the vision model, and correcting the try-on's colour was dropped with it. The colour measurement now in the app is a different method: it uses the person's own photo to find the garment, which only works because Clothsy leaves the rest of the picture alone. MediaPipe is still used for the photo check (is the whole body in the frame?).

## For shops

`#/shops` lists every saved Clothsy try-on (35) with its measured colour check against the shop's product photo as the headline: the same colour on 25, different on 1 (the peach brocade jacket, CIEDE2000 13.3, which two AI labellers marked unchanged, so it is not a proven catch), not measured on 9, each with the reason (`public/catalogue/measured.json`, made by `node eval3/catalogue_colour.mjs` with the same `measure.js`; the browser gives the same 35 results). The AI's notes on print, collar and sleeves sit collapsed under each, marked not checked, beside what two AI labellers decided on the held-out test. A shop can put the same read-out on its product page, next to its Try It On button:

```html
<script src="https://hk-hackthefashion-global.fly.dev/embed.js" defer></script>
<div data-hear-tryon="#tryon-img" data-product="#product-img" data-listing="#product-title"></div>
```

Both images must be readable by the page (same site, or served with CORS). `data-listing` is optional: it points at the product title or description, and a colour, length or sleeve that the try-on reads differently from those words is said aloud. `data-person` (optional) points at the photo from before the try-on, which lets the button measure the colour. Demo: [/demo-shop.html](https://hk-hackthefashion-global.fly.dev/demo-shop.html) (a stand-in product page with a saved Clothsy try-on of a lilac knit dress, not a real shop).

## How it works

1. Pick one of 40 CC0 garments (Smithsonian National Museum of African American History and Culture) and a person: one of 8 labelled AI-generated people, or your own full-length photo (18+, consent).
2. `server.mjs` (Node 22, no dependencies) picks the shop photo to send (a front view of the whole garment, `picker_prompt.json`), sends both images to the Clothsy try-on API (POST /images, POST /tryons, then GET /tryons/{id} until done); one job per try-on, starts one at a time, with retries, a credit floor and per-visitor limits. Keys never reach the browser. When a network has used its live try-ons for the day, the app says so.
3. The browser measures the try-on's colour against the person photo and the shop photo (`public/js/measure.js`).
4. The finished try-on goes to the vision model (`read_prompt.json`, `colour_prompt.json`) for colour words, print, garment, length and sleeves; length and sleeves are checked against the listing.
5. A second call describes the try-on against the shop photo (`compare_prompt.json`, two looks); the notes are shown, not flagged.
6. The slip is printed line by line and read aloud (speechSynthesis + an aria-live region). Three question buttons above it ("What colour is it?", "Any print?", "Same as the shop photo?") say the answer and highlight its lines, each marked measured or read by AI. The try-on picture's alt text becomes one checked sentence once the read-out exists, e.g. "Clothsy try-on: burgundy dress, ends just above the knee, short sleeves; colour matches the shop photo (measured)" (`public/js/listing.js` altText; the shop button sets it on the shop's own image too). **Read me any photo** does the same for any photo of a person in an outfit; with no before-photo it cannot measure the garment's colour, so it gives the AI's colour words. Black-and-white photos are detected and the colour is not guessed.

## What is real and what is synthetic

- Real: try-ons are real Clothsy API results; garments are real museum photos (CC0); the Fashionpedia test photos and labels are real.
- Synthetic: the 8 model people are AI-generated (FLUX.1-schnell) and labelled. Saved try-ons are labelled "saved", never shown as live. The hue-turn catches above are synthetic. The try-on labellers are AI agents.

## Limits

- The colour check has not met a real colour change; one main colour is a poor summary of a print.
- The read-out is a model's reading of a picture, not a tape measure: 1 in 5 length and sleeve facts was wrong in the test.
- Lengths are guesses when the feet are out of the picture; the app says so.
- On skirts the AI can read the model's own top for the length (the saved black midi skirt is read as ending at the hips, and flagged against the listing).
- No blind or low-vision shopper has used it yet.
- Live try-ons run on the hackathon's Clothsy credits, with a daily cap; if they run low, the 35 saved try-ons and "Read me any photo" still work. Anyone with a Clothsy API key can run live try-ons on their own credits ("Have a Clothsy API key?"); the key stays in the page's memory, goes to the server only with that visitor's try-ons, and is never stored or logged.

## Run it

```
CLOTHSY_API_KEY=... RELAY_TOKEN=... node server.mjs   # http://localhost:8080
```

## Re-run eval3 (measured colour)

Needs Node 22 and Python 3 with Pillow (only to decode JPEGs; every measuring step runs in `public/js/measure.js`). The inputs are in the repo, byte for byte as used: the 51 Clothsy outputs (`eval2/out/`, made by `eval2/run.py` with the Clothsy API), the shop photos (`eval2/listing/<g>/1.jpg`), `eval2/pack_map.json` and the labels (`eval2/labels/`).

```
node eval3/test_measure.mjs          # unit tests, including same pictures, same answer
node eval3/run_agreement.mjs         # (a) colour check on the 51 try-ons -> eval3/agreement_rows.json
node eval3/score_agreement.mjs eval3/agreement_rows.json eval3/agreement_scores.json
node eval3/make_colourtest.mjs       # (b) measured descriptions and blind key -> /tmp/colourtest3
node eval3/score_colourtest.mjs eval3 eval3/colourtest3_scores.json
node eval3/report.mjs                # results4.json and RESULTS4.md, with the check against the first run
node eval3/numbers4.mjs              # the eval3 numbers in public/numbers.json
node eval3/catalogue_colour.mjs      # the colour check on the 35 saved try-ons -> public/catalogue/measured.json, numbers.json shops_colour
node test/test_listing.mjs           # listing colour, length and sleeve matching and the spoken read-out
```

`measure.js` changed after the test (a refusal sentence, and a fingerprint of the input pictures plus the garment masks in each result; no measuring step). The re-run of 2026-12-11 with the new file is recorded in an addendum to `eval3/PROTOCOL4.md` (sha256); every row of (a) equals the first run (`eval3/agreement_rows_run1.json`) except the time taken, and the measured descriptions graded in (b) came out byte-identical. The 35 downscaled images of the blind colour-name folder are not in the repo; they are only needed to grade (b) again.

The AI comparison test (protocol `eval2/checker2/PROTOCOL3.md`, 5 looks on each of the 51 try-ons) is in `eval2/checker2/`: `run3.py` (needs `RELAY_URL` and `RELAY_TOKEN` for an OpenAI-compatible endpoint), `looks.json` (the answers), `score3.py` and `results3.json`.

## Who labelled what

- **People:** the garment length and sleeve labels of the 60 Fashionpedia photos (Fashionpedia's own annotators, not us).
- **AI labellers (Claude agents, each working alone, blind to the method), not people:** coding the two texts per Fashionpedia photo into length and sleeve classes (`eval/fp/EXTRACTOR.md`); the 17-try-on secondary check; the 20 pairs of the earlier check (`eval/kept/`); the eval2 same/changed labels for colour, print, collar, sleeves and type on the 51 Clothsy try-ons (`eval2/LABELLER2.md`, `eval2/labels/`) and the close-look pass (`eval2/LABELLER3.md`); the blind colour-name grades of eval3 (`eval3/LABELLER4.md`).
- **Blind people and sighted helpers (VizWiz), not us:** the photos, questions and 10 helper answers of eval5.
- **AI coders:** the eval5 spoken texts (`eval5/CODER.md`, two Claude Opus agents, each alone).
- No person who is blind or has low vision has tested this app yet; eval5 uses their questions, not their use of the app.

Privacy: photos are not kept. On the photo pages the pose model (MediaPipe Tasks Vision, served from this site) runs in the browser; MediaPipe itself sends Google usage logs (which model ran, timings, device type; no photos) to odml.pa.googleapis.com, and we found no documented option to switch that off.

Built by AI agents (Claude) run by Touko Ursin. MIT licence. Fonts: IBM Plex (OFL). MediaPipe Tasks Vision (Apache-2.0). Fashionpedia annotations CC BY 4.0. VizWiz photos, questions and answers (Gurari et al., CVPR 2018) CC BY 4.0.