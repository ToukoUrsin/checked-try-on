# Checked Try-On

Every Clothsy virtual try-on comes back checked: its colour measured against the product photo, and where the hem and sleeves land measured on the body, shown as a short slip and read aloud for blind and low-vision shoppers.

**Live:** https://hk-hackthefashion-global.fly.dev

## The number

_Pending: the baseline test (measured checks vs. the cheapest alternative on 30 real try-ons) is being run. Results and the command to reproduce them will be here._

## How it works

1. The visitor picks a garment (40 CC0 garments from the Smithsonian National Museum of African American History and Culture) and a person: their own full-length photo (18+, consent) or one of 8 labelled AI-generated people.
2. `server.mjs` (Node 22, no dependencies) uploads both images to the Clothsy try-on API and polls the job. Starts run one at a time (parallel starts fail), with retries on 5xx, a credit floor and per-visitor limits. The API key never reaches the browser.
3. In the browser, `public/js/measure.js` runs MediaPipe pose landmarks and a clothes segmenter on the try-on:
   - **Colour:** garment mask = clothes ∩ pixels that changed from the person photo. Median Lab colour and a k-means palette are compared with the product photo using CIEDE2000. Under 3 = matches. A solid garment that drifted is adjusted inside the feathered mask and labelled "colour adjusted"; a patterned one is flagged, never silently changed.
   - **Length:** the hem row inside the hip band is placed on a body scale (0 hip, 1 knee, 2 ankle) and read as plain words ("ends just above your knee"). If the feet or knees are not in the frame, it says it can't tell.
   - **Sleeves:** walk the garment mask from shoulder through elbow to wrist.
4. The slip is printed line by line and can be read aloud (speechSynthesis plus an aria-live region).

## What is real and what is synthetic

- Real: every try-on is a real Clothsy API result; garments are real museum photos (CC0); all measurements are computed on the shown image.
- Synthetic: the 8 model people are AI-generated (FLUX.1-schnell, Apache-2.0) and labelled as such. Saved try-ons are labelled "saved", never shown as live.

## Limits

- Needs a full-length photo for length; it says so instead of guessing.
- Colour adjustment only for solid garments; patterns are flagged.
- Live try-ons are capped per visitor and per day to keep the demo's credits for judges.

## Run it

```
CLOTHSY_API_KEY=... node server.mjs   # http://localhost:8080
```

Built by Touko Ursin with AI agents (Claude). MIT licence. Fonts: IBM Plex (OFL). MediaPipe Tasks Vision (Apache-2.0).
