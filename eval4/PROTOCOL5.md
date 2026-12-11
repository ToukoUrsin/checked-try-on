# Protocol 5: does the measured colour check catch real colour changes Clothsy makes? (written 2026-12-11 10:22 UTC, before any labelling)

## Why
The measured colour check (public/js/measure.js; eval3, PROTOCOL4.md) says "differs" when the main colour of the garment in a Clothsy try-on is CIEDE2000 10 or more from the main colour of the shop photo. In eval3 it said "differs" on 2 of the 51 eval2 try-ons, but the eval2 labellers judged five details at once and marked no colour change anywhere, so there were no real positives to test it on. This test gets colour-only labels on every Clothsy try-on we hold, and scores the frozen check against them. No new try-ons are made (no Clothsy credits are spent) and no AI model is called by the check.

## Items (fixed before labelling)
Every Clothsy try-on we hold whose inputs are known, deduplicated by the sha256 of the try-on image: 60 pairs (eval4/inventory.json, sha256 1780945f762bb9e1e05151faf2672ab5b95d970ffb26274421a732d9a5edc689; made by eval4/inventory.py).
- eval2 A (30): eval2/out/*_A.jpg; person public/catalogue/people/<p>.jpg; shop photo eval2/listing/<g>/1.jpg (every eval2 arm was made from photo 1).
- eval2 B2/C (8): the B2 and C try-ons that are not byte-identical to an A try-on (Clothsy often returned the same picture).
- catalogue (5): saved catalogue try-ons not identical to an eval2 output (p02_g03, p03_g05, p04_g14, p05_g21, p06_g13). Shop photo = the bytes Clothsy received: public/catalogue/garments/<g>.jpg (the app's shop photo for these is a re-encoded copy in public/catalogue/listing/).
- other (17): the remaining try-ons in our try-on cache: 14 on Clothsy's sample model (3 test-card T-shirts, 3 colour-test garments, 8 museum garment photos: 5 as photographed, 3 as cut-out "prep" versions) and 3 on our model photos made from another photo of a catalogue garment.
Identification: tryon_cached.py stores each try-on under sha256(person bytes | shop photo bytes | title [| salt])[:20]; 58 of the 60 are matched to their inputs by recomputing that key. The other 2 (catalogue p02_g03, p05_g21) were saved by the app's server, which at that commit sent catalogue/garments/<g>.jpg and the model photo (server.mjs and garments.json at that commit).
Left out: one try-on in eval/prov/img (orange trench on Clothsy's sample model) whose shop photo cannot be identified for certain.

## Method under test (frozen from eval3; no change of any kind)
```
bb957a44e5f9ac672bfdd351ed4e85477472728da5f1b4d47f75672eaab233f7  public/js/measure.js
7d118c8b84725ee4b304e5a1c9ed4732d3ad4850a4164ce6f8d97e2dde5b12d1  public/js/iscc-nbs.json
0b58ecbbb198778d452c3e75a89a69db96f551dbd10c754bce78468f3e71e327  eval3/lib.mjs
6d17d45d32469c884c67e0e5393d0a236d0f638de9f3fd60658200e2dcb0800e  eval3/decode.py
```
PARAMS.sameDE = 10. Each pair: measureShop(shop photo) and measureTryon(person photo, try-on), then compareMain: "same" if dE < 10, "differs" if dE >= 10, "refused" if either side refuses (no colour claim). Images are decoded with Pillow exactly as in eval3 (eval3/lib.mjs, eval3/decode.py). Script: eval4/measure5.mjs. The measurement is run but not looked at until both labellers have finished.
Secondary, reported but not scored as primary: for the 5 catalogue pairs, the same check against the shop photo the app shows (public/catalogue/compares.json "photo").

## Labels (colour only)
Two fresh labeller agents (Claude Opus), each working alone, blind to any measurement and to each other, started together (at most 2 at a time). Each sees, for every pair, one picture: the shop photo on the left and the try-on on the right, side by side, with no masks, numbers, names or file paths. Ids are neutral random ids; each labeller gets its own shuffled order (seeded). Brief: eval4/LABELLER5.md (copied below).

> Would a shopper who received the garment in the shop photo say the try-on shows it in a different colour or shade?
> Answer one of:
> - same
> - slightly different (same colour name, a little lighter/darker/warmer)
> - different (a shopper would call it another colour or clearly another shade)
> Judge only the garment's colour. Ignore the lighting of the scene, the print scale, and the shape or fit. For a garment with several colours, judge its colours as a whole (a change of any main colour counts).

## Truth and metrics
- changed (primary) = both labellers say "different"; changed (either) = at least one says "different"; not changed = neither says "different".
- Confusion of measured (same / differs / refused) against changed-both, changed-either and not changed.
- Precision = pairs measured "differs" that are changed / pairs measured "differs". Recall = changed pairs measured "differs" / all changed pairs (a refusal counts as not caught); recall among measured pairs is also given. Wilson 95% intervals on each.
- For both truths (both / either), per set (eval2 A, eval2 B2/C, catalogue, other), for all 60, and for the fresher pairs (catalogue + other).
- "Slightly different" counts per labeller and where both say it; the labellers' 3x3 agreement table.
- Every pair either labeller called "different", with its dE (or refusal reason).
- One side-by-side picture (shop photo | try-on | measured swatches with dE) for each pair both labellers called different: eval4/caught/.

## What this test can and cannot say
- The eval2 images were already looked at in eval3 (the threshold 10 was chosen on the 30 A images, and both eval3 "differs" cases are eval2 A images), so they are not a fresh test of the threshold. The catalogue and other pairs were not used to set the threshold; the catalogue verdicts were computed (public/catalogue/measured.json) after it was fixed, and some "other" pairs had colour judged before in a multi-detail labelling (eval/kept), so they are fresher, not unseen.
- Labellers are AI agents, not shoppers; small numbers; intervals are wide.
- Whatever comes out is reported, including a check that catches nothing real.

Results: eval4/results5.json and RESULTS5.md.
