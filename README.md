# Checked Try-On

Try a garment on with the Clothsy try-on API, then hear the try-on read aloud: the colour, where the garment ends on the body and the sleeves, checked against the shop's listing and against the shop's own product photo, so you hear when the try-on may differ from the garment. Built for blind and low-vision shoppers, who can't see a try-on picture.

**Live:** https://hk-hackthefashion-global.fly.dev

**Video:** https://youtu.be/zmj3BE3un3w

Why: Sofia Gallo, who is legally blind, asked her sister what colour three "lilac" sweaters really were (one "a white-ish purple", one "closer to light pink") and wrote: "if a website calls something 'lilac,' I have to take them at their word" ("Is This Sweater Purple or Lilac?", Equal Entry, 2019). A try-on picture is one more thing she would have to take on trust.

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

Secondary check on real Clothsy output (small, not the headline): on an earlier set of 17 Clothsy try-ons (not the same set as the 20 below), the read-out matched two AI labellers (Claude agents, each working alone) on sleeves 15/17 and on length 5/9. Most of those try-ons cut the person off at the shins, where the length is a guess; the app now says so when the feet are out of the picture.

## Colour and print

The first read gave one colour word ("black floral dress" for a black dress with pink flowers; "white shirt" for a lilac blouse with navy dots). A second call in parallel (`colour_prompt.json`) now names the base colour and the print with its colours ("black with pink and white flowers"). Test (`eval2/COLOURTEST_PROTOCOL.md`, written before labelling): all 35 saved Clothsy try-ons, the old and the new spoken description shown as X and Y in random order to two labellers (Claude agents, each alone, blind to which is which). Colour and print graded right by both: **34 of 35 new, 15 of 35 old** (per labeller: new 34 and 34, old 18 and 15). The one miss: a crinkled cream dress read as "textured floral motifs". Labels: `eval2/colourtest_*.json`.

## Did the try-on keep the garment?

A try-on can quietly change the garment: on our saved red dress Clothsy turned a flat shirt collar into a stand-up collar. A shopper who can't see the picture would never know. So the app also sends the shop's product photo and the try-on to the vision model together (`compare_prompt.json`) and says what may differ: colour, print or surface, collar, sleeves, garment type.

### Held-out test: 30 garments never tried before (eval2/)

Written down before the first try-on (`eval2/PROTOCOL.md`, cases in `eval2/cases.json`, commit 256e636): 30 catalogue garments never sent to Clothsy before, one AI-generated model each, every museum photo of each garment. Two fresh labellers (Claude agents, each alone, never shown the method, the arm or the check's output; `eval2/LABELLER2.md`) marked colour, print, collar, sleeves and type as same or changed on every image, shuffled under random ids. A second, close-look pass by two more labellers (`eval2/LABELLER3.md`, crops of collar, sleeve and fabric) is reported beside it.

| | result |
|---|---|
| Clothsy kept all five details | **26 of 30** (close-look pass: 27 of 30) |
| Clothsy time per try-on | **17.1 s median**, 26.0 s p90 (51 calls) |
| check found a change both labellers saw | 3 of 4 |
| check flagged a try-on both labellers called unchanged | 10 of 26 |
| a second Clothsy call with the shop's next photo and the changed detail named in the title | fixed 0 of the 3 real changes it retried; on 8 flagged cases it and a plain re-send of the same request came out clean in the same 8 |
| labellers agreed on | 98.8% of details |

What we did with it: the retry is off (`REPAIR=1` turns it back on), so a try-on costs one credit; and because 10 of 26 unchanged try-ons were flagged, the app says "the collar may differ" with both descriptions, never "the try-on changed the collar". Scores: `python3 eval2/score.py` (`eval2/scores.json`, `eval2/scores3.json` for the close-look pass); every image is in `public/catalogue/tryons/` and `eval2/`.

### Earlier test, on the pairs the check was written on

Checked on **20 real Clothsy try-ons** (5 in the app, 15 made on Clothsy's sample model photo, which we don't republish). Two AI labellers (Claude agents, each working alone, never shown the check's output) marked which details changed; they agreed on 96 of 100 calls and both saw 10 changes. The app takes two looks at each pair and reports a detail if either look says it changed. In two separate runs over all 20 pairs it caught **8 and 9 of the 10** changes (85%), with **1 false alarm in 86** details both labellers called unchanged, each run. Misses: an ivory gown rendered peach, a garbled text print.

What we changed after looking at results, so these numbers are measured on the pairs we tuned on: the prompt also asks about length, but the app does not report it (11 of 11 length flags over 4 passes were wrong: a garment on a mannequin or laid flat looks longer than on a person); one look alone caught 32 of 40, so the app takes two; temperature 0 was worse (`passes_temp0.json`). Labels, raw answers and the scorer: `eval/kept/` (`python3 eval/kept/score.py`).

In the app: saved try-ons show the check saved with them; live try-ons are checked live; on **Read me any photo** you can add the shop's product photo and the check runs live on your two photos.

## What we tried first and dropped

We first measured fit and colour with computer vision in the browser (MediaPipe pose + a clothes segmenter, CIEDE2000 colour). On held Clothsy try-ons it lost: the vision model reading the try-on got sleeves right far more often than our measurement, and in blind side-by-sides people did not prefer our colour-corrected try-ons over the raw ones. So the app no longer claims measured colour or fit. The code is still in `public/js/measure.js` and `eval/`; only the photo check (is the whole body in the frame?) is used.

## For shops

`#/shops` lists every saved Clothsy try-on (35) with what the check said against the shop's own product photo. A shop can put the same check on its product page, next to its Try It On button:

```html
<script src="https://hk-hackthefashion-global.fly.dev/embed.js" defer></script>
<div data-hear-tryon="#tryon-img" data-product="#product-img"></div>
```

The button reads the try-on aloud and says what may differ from the product photo. Both images must be readable by the page (same site, or served with CORS). Demo: [/demo-shop.html](https://hk-hackthefashion-global.fly.dev/demo-shop.html) (a stand-in product page, not a real shop).

## How it works

1. Pick one of 40 CC0 garments (Smithsonian National Museum of African American History and Culture) and a person: one of 8 labelled AI-generated people, or your own full-length photo (18+, consent).
2. `server.mjs` (Node 22, no dependencies) picks the shop photo to send (a front view of the whole garment, `picker_prompt.json`), sends both images to the Clothsy try-on API and polls the job; starts run one at a time, with retries, a credit floor and per-visitor limits. Keys never reach the browser.
3. The finished try-on goes to one vision-model call (`read_prompt.json`, the exact prompt that was tested) that returns garment, colour, length and sleeves from fixed word lists.
4. The app checks the colour and the sleeves against the listing and says so when they differ ("the listing says red on white print, so the colour may be off"), then prints the slip line by line and reads it aloud (speechSynthesis + an aria-live region).
5. A second call compares the try-on with the shop's product photo (`compare_prompt.json`) and the slip adds a line: "Vs shop photo: the collar may differ" with what each photo shows.
6. **Read me any photo** does the same for any photo of a person in an outfit, such as a try-on from another shop; paste the listing and add the product photo to check against them. Black-and-white photos are detected in the browser and the colour is not guessed.

## What is real and what is synthetic

- Real: try-ons are real Clothsy API results; garments are real museum photos (CC0); the test photos and labels are real (Fashionpedia).
- Synthetic: the 8 model people are AI-generated (FLUX.1-schnell) and labelled. Saved try-ons are labelled "saved", never shown as live.

## Limits

- The read-out is a model's reading of a picture, not a tape measure: 1 in 5 facts was wrong in the test.
- Lengths are guesses when the feet are out of the picture; the app says so.
- The shop-photo check does not judge length, over-warns (10 of 26 unchanged try-ons flagged on new garments) and was labelled by AI agents, not people.
- No blind or low-vision shopper has used it yet.
- Live try-ons run on the hackathon's Clothsy credits, with a daily cap; if they run low, the 35 saved try-ons and "Read me any photo" still work.
- Anyone with a Clothsy API key can run live try-ons on their own credits: open a garment and use "Have a Clothsy API key?". The key stays in the page's memory, goes to the server only with that visitor's try-ons, and is never stored or logged.

## Run it

```
CLOTHSY_API_KEY=... RELAY_TOKEN=... node server.mjs   # http://localhost:8080
```

Built by AI agents (Claude) run by Touko Ursin. MIT licence. Fonts: IBM Plex (OFL). MediaPipe Tasks Vision (Apache-2.0). Fashionpedia annotations CC BY 4.0.
