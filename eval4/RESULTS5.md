# Results 5: does the measured colour check catch real colour changes? (eval4)

Protocol: PROTOCOL5.md (written before labelling). Check frozen from eval3: measure.js sha256 bb957a44e5f9ac672bfdd351ed4e85477472728da5f1b4d47f75672eaab233f7, threshold CIEDE2000 10. 60 Clothsy try-ons with known inputs (eval2 A 30, eval2 B2/C 8, catalogue 5, other 17). Two blind AI labellers (Claude Opus), colour only.

## Headline

- Both labellers said "different" on 2 of 60 try-ons; at least one did on 3. L1 said "different" 2 times, L2 3.
- The check measured 5 as "differs", 39 as "same" and refused 16.
- Truth = both say different: precision 1/5 (20%, 95% CI [4%, 62%]), recall 1/2 (50%, 95% CI [10%, 91%]) (refusals count as missed), recall among measured 1/2 (50%, 95% CI [10%, 91%]).
- Truth = either says different: precision 2/5 (40%, 95% CI [12%, 77%]), recall 2/3 (67%, 95% CI [21%, 94%]), recall among measured 2/3 (67%, 95% CI [21%, 94%]).
- "Slightly different": L1 33, L2 31, both 23.

## Per set

| set | n | measured same / differs / refused | changed (both) | changed (either) | precision (both) | recall (both) | precision (either) | recall (either) |
|---|---|---|---|---|---|---|---|---|
| eval2 A | 30 | 23 / 2 / 5 | 1 | 2 | 0/2 (0%, 95% CI [0%, 66%]) | 0/1 (0%, 95% CI [0%, 79%]) | 1/2 (50%, 95% CI [10%, 91%]) | 1/2 (50%, 95% CI [10%, 91%]) |
| eval2 B2/C | 8 | 7 / 0 / 1 | 0 | 0 | 0/0 (undefined) | 0/0 (undefined) | 0/0 (undefined) | 0/0 (undefined) |
| catalogue | 5 | 2 / 0 / 3 | 0 | 0 | 0/0 (undefined) | 0/0 (undefined) | 0/0 (undefined) | 0/0 (undefined) |
| other | 17 | 7 / 3 / 7 | 1 | 1 | 1/3 (33%, 95% CI [6%, 79%]) | 1/1 (100%, 95% CI [21%, 100%]) | 1/3 (33%, 95% CI [6%, 79%]) | 1/1 (100%, 95% CI [21%, 100%]) |
| catalogue + other (fresher) | 22 | 9 / 3 / 10 | 1 | 1 | 1/3 (33%, 95% CI [6%, 79%]) | 1/1 (100%, 95% CI [21%, 100%]) | 1/3 (33%, 95% CI [6%, 79%]) | 1/1 (100%, 95% CI [21%, 100%]) |
| all | 60 | 39 / 5 / 16 | 2 | 3 | 1/5 (20%, 95% CI [4%, 62%]) | 1/2 (50%, 95% CI [10%, 91%]) | 2/5 (40%, 95% CI [12%, 77%]) | 2/3 (67%, 95% CI [21%, 94%]) |

## Confusion, all 60

| measured | changed (both) | not changed (both) | changed (either) | not changed (either) |
|---|---|---|---|---|
| same | 1 | 38 | 1 | 38 |
| differs | 1 | 4 | 2 | 3 |
| refused | 0 | 16 | 0 | 16 |

## Every try-on either labeller called "different"

| # | set | try-on | L1 | L2 | measured | dE | shop main / try-on main (measured names) |
|---|---|---|---|---|---|---|---|
| 24 | eval2 A | eval2/out/p06_g39_A.jpg | different | different | same | 2.56 | moderate reddish brown / dark red |
| 28 | eval2 A | eval2/out/p08_g16_A.jpg | slightly | different | differs | 10.12 | yellowish gray / pinkish white |
| 53 | other | eval/prov/img/tryon_met_81527-in.jpg | different | different | differs | 11.96 | light gray / pale yellowish pink |

Labellers' notes for these: #24 L1 "tan ground with burgundy grid became rust-red overall", L2 "tan ground with maroon grid became overall brick red"; #28 L1 "yellowish cream ground became cooler white", L2 "beige-cream ground became near white, black pattern same"; #53 L1 "ivory cream became peach-pink", L2 "ivory dress became blush peach-pink overall".

## Every try-on the check measured as "differs"

| # | set | try-on | dE | L1 | L2 |
|---|---|---|---|---|---|
| 3 | eval2 A | eval2/out/p01_g26_A.jpg | 13.35 | slightly | slightly |
| 28 | eval2 A | eval2/out/p08_g16_A.jpg | 10.12 | slightly | different |
| 53 | other | eval/prov/img/tryon_met_81527-in.jpg | 11.96 | different | different |
| 59 | other | eval/prov/img/tryon_met_87018-prep.jpg | 27.87 | same | same |
| 60 | other | eval/prov/img/tryon_met_105336-in.jpg | 10.48 | same | slightly |

## Secondary: catalogue try-ons against the shop photo the app shows

- public/catalogue/tryons/p02_g03.jpg: refused (shop_no_dominant) vs refused against the photo Clothsy received
- public/catalogue/tryons/p03_g05.jpg: refused (shop_shop_small) vs refused against the photo Clothsy received
- public/catalogue/tryons/p04_g14.jpg: refused (shop_shop_small) vs refused against the photo Clothsy received
- public/catalogue/tryons/p05_g21.jpg: same (dE 9.25) vs same (dE 9.26) against the photo Clothsy received
- public/catalogue/tryons/p06_g13.jpg: same (dE 1.78) vs same (dE 1.77) against the photo Clothsy received

## Labeller agreement

Exact agreement 42/60. Rows L1, columns L2 (same / slightly / different):

- L1 same: 17 / 8 / 0
- L1 slightly: 9 / 23 / 1
- L1 different: 0 / 0 / 2

## Caveats

- The eval2 images were already looked at in eval3 (the threshold was chosen on the 30 eval2 A images), so the eval2 sets are not a fresh test of the threshold; the catalogue and other sets are fresher but small (22 pairs).
- The labellers are AI agents, not shoppers. Intervals are Wilson 95%.
- Refusals are the check declining to make a colour claim; they are counted as not caught in recall.
