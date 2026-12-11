# Measured colour test (protocol 4), 2026-12-11

Protocol: PROTOCOL4.md, written before anything beyond 4 development try-ons was measured. Method files unchanged since the protocol (sha256 match): no; re-run on 2026-12-11 with the files recorded in the protocol's addendum (sha256 match), see the end. Scripts: run_agreement.mjs, score_agreement.mjs, make_colourtest.mjs, score_colourtest.mjs, report.mjs; unit tests: test_measure.mjs. Every step of the measurement runs in public/js/measure.js, the file the app runs in the browser; the eval only decodes the JPEGs with PIL.

## (a) Does the try-on keep the shop photo's colour? 51 labelled Clothsy try-ons

No try-on had a colour change marked by both labellers, so every "colour differs" here is a false alarm. dE = CIEDE2000 between the main colour measured on the shop photo and on the try-on.

| threshold | A (30, selection set) | B2 + C (21, held out) | all 51 |
|---|---|---|---|
| 5 | 12/25 = 48% (30%-66.5%) | 7/18 = 38.9% (20.3%-61.4%) | 19/43 = 44.2% (30.4%-58.9%) |
| 8 | 6/25 = 24% (11.5%-43.4%) | 3/18 = 16.7% (5.8%-39.2%) | 9/43 = 20.9% (11.4%-35.2%) |
| 10 | 2/25 = 8% (2.2%-25%) | 0/18 = 0% (0%-17.6%) | 2/43 = 4.7% (1.3%-15.5%) |
| 12 | 1/25 = 4% (0.7%-19.5%) | 0/18 = 0% (0%-17.6%) | 1/43 = 2.3% (0.4%-12.1%) |

Shares are false alarms among measured images, Wilson 95% intervals. Refused (no colour claim made): A 5/30, B2 + C 3/21, all 8/51 = 15.7% (8.2%-28%). Reasons: 1 no single main colour in the try-on, 7 shop photo garment not separable from its background.

**Chosen threshold: 10** (rule met: smallest threshold with at most 10% false alarms on the measured A images). A: 2/25 = 8% (2.2%-25%). Held out B2 + C: 0/18 = 0% (0%-17.6%). All 51: 2/43 = 4.7% (1.3%-15.5%).

False alarms at 10: p08_g16_A (dE 10.12: shop yellowish gray, try-on pinkish white); p01_g26_A (dE 13.35: shop brownish pink, try-on yellowish white). Near the line (8 to 10): p07_g12_C 9.34, p05_g38_A 9.2, p05_g38_B2 9.55, p04_g09_A 8.34, p07_g12_B2 9.34, p07_g12_A 9.23, p04_g29_A 9.41.

Median dE 4.95, largest 13.35. p07_g24_A (colour change marked by one labeller only): refused, shop_shop_small.

Without the 4 development try-ons: A at 10: 2/21 = 9.5% (2.7%-28.9%); all: 2/39 = 5.1% (1.4%-16.9%).

Time: median 117 ms to measure one try-on in Node on one CPU core.

### Sensitivity check (SYNTHETIC, not real try-ons)

The try-on garment pixels were hue-rotated in CIELAB (lightness and chroma kept), then measured again with the same code. Caught = measured and dE >= 10.

| hue turn | caught, all measured pairs | caught, colourful garments (shop chroma >= 15) |
|---|---|---|
| 20 degrees | 15/43 = 34.9% (22.4%-49.8%) | 12/17 = 70.6% (46.9%-86.7%) |
| 40 degrees | 26/43 = 60.5% (45.6%-73.6%) | 17/17 = 100% (81.6%-100%) |
| 60 degrees | 30/43 = 69.8% (54.9%-81.4%) | 17/17 = 100% (81.6%-100%) |

A hue turn hardly changes a black, grey or white garment, so most misses are those (26 of the 43 pairs have shop chroma under 15). Refusals after the turn count as misses (1 / 2 / 1 at 20 / 40 / 60 degrees).

## (b) Colour naming, graded blind by two fresh labellers (35 saved try-ons)

Each item had three descriptions in a random order (A/B/C): old = the first AI read, new = the AI colour read the app uses today, measured = ISCC-NBS name of the measured main colour plus other colours with shares. Same garment words for all three.

| method | right, both labellers | L1 right / partly / wrong / none | L2 right / partly / wrong / none | both agree: right / partly / wrong / none |
|---|---|---|---|---|
| old | 19/35 | 20 / 14 / 1 / 0 | 19 / 15 / 1 / 0 | 19 / 14 / 1 / 0 |
| new | 33/35 | 34 / 1 / 0 / 0 | 33 / 2 / 0 / 0 | 33 / 1 / 0 / 0 |
| measured | 25/35 | 26 / 6 / 1 / 2 | 25 / 7 / 1 / 2 | 25 / 6 / 1 / 2 |

Without the 4 development items (31): right by both, old 17, new 29, measured 22.

Measured, not right: p02_g03 (none/none): "Sleeveless maxi dress: colour not measured (no single main colour: light grayish red 52%, moderate reddish brown 48%)."; p04_g37 (none/none): "Double-breasted blazer: colour not measured (no single main colour: light grayish yellowish brown 59%, brownish gray 41%)."; p04_g14 (wrong/wrong): "Long-sleeved midi dress: brownish pink, with moderate yellowish brown (7%)."; p01_g26 (partly/partly): "Brocade jacket: yellowish white."; p07_g24 (partly/partly): "Collared blouse: pinkish white, with black (16%)."; p02_g35 (partly/partly): "Decorative jacket: pale yellowish pink, with dark grayish yellowish brown (6%) and grayish reddish orange (5%)."; p02_g04 (partly/partly): "Shirt dress: brilliant blue."; p08_g25 (partly/partly): "Embroidered jacket: white, with light grayish yellowish brown (8%) and bluish black (4%)."; p08_g33 (right/partly): "Embroidered peplum top: pinkish white."; p03_g08 (partly/partly): "Sleeveless dress: strong red.".

## What this means

- As a same/different colour check, the measurement at 10 raised 2 false alarms in 43 measured try-ons and refused 8 of 51, most of them pale garments on a pale shop background. There were no real colour changes in this set, so how many real changes it catches is only known from the synthetic hue turns above.
- As a colour name, the ISCC-NBS name was graded right by both labellers on 25 of 35, the AI colour read on 33 and the first AI read on 19. The measured name is the weaker describer; its strength is same pictures, same answer, and it refuses instead of guessing.
- Limits: the held-out B2 and C images are the same garments and people as the A images; no real colour change was available to test catches; the hue turn is synthetic; a single main colour is a poor summary of a print.

## Re-run, 2026-12-11, after wording and determinism fixes

public/js/measure.js changed after the tests: a wording fix in one refusal reason, and each result now carries a fingerprint of its input pictures and the garment masks (protocol addendum). No measuring step changed. Re-run from the repo (eval2/out, eval2/listing) with sha256 bb957a44…233f7 (matches the addendum: yes).

- Test (a): every row equal to the first run except the time taken: yes. The numbers above are the re-run's; the median time to measure one try-on was 105 ms in the first run and 117 ms in the re-run (it depends on the machine's load).
- Test (b): the re-made measured descriptions and the blind key are byte-identical to the graded ones: yes, so the blind grades stand.
