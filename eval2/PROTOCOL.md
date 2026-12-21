# eval2 protocol (written 2026-12-11 before any label exists)

Question: does checking every Clothsy try-on against the shop's photos, and asking once more when a detail changed, cut the share of try-ons a shopper is shown with a changed garment?

Cases: 30 garments never tried on before (eval2/cases.json, seeded pick from the 35 catalogue garments not used in earlier tests), each with all of its museum listing photos (Smithsonian NMAAHC, CC0), one AI-generated model each (round-robin p01-p08). Committed in 256e636 before the first try-on.

Arms (eval2/run.py):
- A (what a store's try-on button sends): listing photo 1 + the listing title, one Clothsy call.
- Pipeline: picker ranks the listing photos (front, whole garment, not worn first); try-on; check against that photo (compare_prompt.json, two looks); if a detail changed, one more Clothsy call with the next-ranked photo and the changed details named in the title (in the shop photo's words), check again; ship the try-on with fewer changes.
- C (control, re-roll): the same request as A sent again, for up to 8 cases where A was flagged. Tells whether a plain retry fixes as much as the repair.

Labels: two fresh labeller agents that never saw the method, the arms or the checker output. Each gets every try-on image as an item with a random id, plus all listing photos of its garment, and marks colour, pattern, collar, sleeves and type as same or changed (LABELLER2.md). A field counts as changed when both labellers mark it; single-labeller numbers are reported too.

Primary metric: share of the 30 cases whose shipped try-on has at least one agreed change. A vs pipeline, paired bootstrap 95% interval of the difference (10,000 resamples, seed 1).
Secondary: fix rate of repair vs re-roll on the flagged cases; checker precision and recall on the A try-ons against the agreed labels; Clothsy seconds per call (median, p90) and pipeline seconds per case (median, p90), extra credits per case.
Whatever comes out is reported, including a null or negative result.
