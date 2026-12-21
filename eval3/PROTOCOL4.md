# Protocol 4: measured colour (written 2026-12-11 05:50 UTC, before any measurement beyond the 4 development examples)

Question: can a deterministic measurement (CIELAB, CIEDE2000, ISCC-NBS names), with no AI in the loop, (a) say whether a Clothsy try-on kept the shop photo's colour without false alarms, and (b) describe a try-on's colours as well as the AI read does?

## Method under test (frozen)
public/js/measure.js and public/js/iscc-nbs.json as they are now:
```
552e5720ea6d51291568f090b2fb75508f3a8d3b4583ba9444534b508d5eb1ab  public/js/measure.js
7d118c8b84725ee4b304e5a1c9ed4732d3ad4850a4164ce6f8d97e2dde5b12d1  public/js/iscc-nbs.json
854fe64f546c3776826a948f011ab014b383131dd68e74e915c0038eedb7ceb6  eval3/test_measure.mjs
```
- Try-on garment mask: person photo resized to the try-on size (area average); pixel changed if |dR|+|dG|+|dB| > 60; 9x9 majority filter. Refuse if the median difference outside the mask is over 12 of 765 (pictures don't line up), the mask is under 3% or over 60% of the picture, or the shapes differ by more than 3%.
- Skin: median CIELAB of skin-like person-photo pixels outside the mask (L 12-92, chroma 8-50, hue 15-85 degrees); mask pixels that are skin-like and within 15 degrees of hue and 15 chroma of it are dropped, unless that would drop more than half the garment.
- Shop photo: scaled to 400 px; 3 border colours by k-means; background = pixels connected to the border within CIEDE2000 12 of a border colour; garment = the largest remaining region. Refuse if the border colours explain under 80% of the border, or the garment is under 5% or over 90% of the picture.
- Colours: mask eroded by 2 px; weighted k-means (k = 4) in CIELAB on 2-unit bins; colours closer than CIEDE2000 10 (lightness weighted 1/2) merged; colours under 4% dropped. Main colour = the largest, only if it is at least 50% of the garment and 1.5 times the next colour; else refuse ("no single main colour", with the top colours and shares).
- Name: nearest of the 267 ISCC-NBS centroids by CIEDE2000.
- The only value left open is PARAMS.sameDE (the same/different threshold); it is set by the rule in (a) and nothing else in measure.js changes before both tests are run.

Development: the parameters were set by looking at 4 try-ons only (p01_g01_A, p02_g04_A, p05_g22_A, p07_g32_A, with their person photos and shop photo 1) and at synthetic unit tests (eval3/test_measure.mjs). These 4 are among the 30 A images and the 35 naming items, so every result is also reported without them.

## (a) Try-on colour agreement
Items: all 51 labelled Clothsy outputs in eval2/out (30 A, 13 B2, 8 C). Person photo: public/catalogue/people/<person>.jpg. Shop photo: eval2/listing/<garment>/1.jpg (for every arm, as given).
Truth: no image has a colour change marked by both labellers (eval2 labels L1, L2). One image, p07_g24_A, has a colour change marked by L1 only; it is counted as unchanged like the rest and its result is also reported on its own.
Measure: measureShop(shop) and measureTryon(person, try-on); dE = CIEDE2000 between the two main colours. A refusal on either side = no colour claim.
Report, per threshold T in {5, 8, 10, 12}: false alarms = images with dE >= T, as a share of measured images (primary) and of all images, with Wilson 95% intervals; refusal share with the reason codes; split A / B2+C / all 51.
Threshold rule (fixed now): on the 30 A images only, the smallest T in {5, 8, 10, 12} whose false-alarm share among measured A images is <= 10%. If none qualifies, T = 12 and the report says no threshold met the bar. The chosen T is then reported on the 21 B2/C images (held out from the choice) and becomes PARAMS.sameDE in the app.
Sensitivity (synthetic, labelled as such): for every image measured on both sides, rotate the CIELAB hue angle of every try-on pixel inside its garment mask by +20, +40 and +60 degrees (L and chroma kept, back to sRGB with clipping), re-run measureTryon on the changed try-on, and count a catch when it is measured and dE >= T. Report catches / images per angle, for all and for chromatic garments (shop main colour chroma >= 15) separately; refusals on changed images count as not caught and are reported.

## (b) Colour naming
Items: the 35 colourtest items (eval2/colourtest_map.json); measured on the full-size catalogue try-on (public/catalogue/tryons/<id>.jpg) with its person photo.
Measured description: "<garment words>: <colour words>." Garment words are the same AI garment words the old descriptions use (public/catalogue/readings.json "garment", capitalised); colour words are colourWords() from measure.js (main ISCC-NBS name, then other colours with shares). On a refusal: "<garment words>: colour not measured (<reason>)."
Blind grading: a new folder (eval3/colourtest3) with the same downscaled item images, new random item ids, and three descriptions per item, A/B/C in a seeded random order per item: old and new (eval2/colourtest/descriptions.json via colourtest_map.json) and measured. Two fresh labeller agents (opus) that never saw the methods, run in parallel, with the eval2 brief (COLOURTEST.md) adapted to three descriptions; a description that names no colour is graded "none".
Report per method: right / partly / wrong (/ none) for each labeller, and counts where both labellers agree; primary = items graded "right" by both. Also without the 4 development items.

Whatever comes out is reported, including a null or negative result. Results: eval3/results4.json and RESULTS4.md.

## Addendum, 2026-12-11: re-run after wording and determinism fixes

Written after both tests. Changes to public/js/measure.js since the hash above, none to a measuring step:
1. Wording: a refusal reason that starts with "I" is no longer lower-cased.
2. Determinism: each result now carries a fingerprint of the pictures it measured (input) and the garment masks, so the app can show which pixels were measured. Same pictures, same answer: the app had measured a small thumbnail of the shop photo on a return visit and the full shop photo on the first, which gave slightly different numbers; it now always measures the same shop photo, and the measurement itself has nothing random in it (tested in eval3/test_measure.mjs).

The 51 Clothsy outputs (eval2/out) and the 30 shop photos (eval2/listing/<g>/1.jpg) used by test (a) are now in the repo, byte for byte, so the test can be re-run from the repo alone. Re-run of tests (a) and (b) with these files, same scripts, same thresholds, same rules:

bb957a44e5f9ac672bfdd351ed4e85477472728da5f1b4d47f75672eaab233f7  public/js/measure.js
7d118c8b84725ee4b304e5a1c9ed4732d3ad4850a4164ce6f8d97e2dde5b12d1  public/js/iscc-nbs.json

The first run's rows are kept in eval3/agreement_rows_run1.json; the re-run's in eval3/agreement_rows.json. report.mjs compares the two. The blind grades of test (b) are not redone: they apply only if the re-made measured descriptions and the blind key are byte-identical to the graded ones, which report.mjs checks.
