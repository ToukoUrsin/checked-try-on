# checker2 protocol 3: fewer false alarms from more looks (written 2026-12-11, before any new LLM call)

Question: can a vote over more looks at the same (shop photo, try-on) pair cut the checker's false alarms without losing the real changes it catches?

## Test set
All 51 Clothsy outputs of eval2 (pack_map.json): 30 "A" first try-ons, 13 "B2" retries, 8 "C" re-rolls; images in eval2/out/.
Shop photo (image 1) = the exact file that arm sent to Clothsy, as in eval2/run.py: eval2/listing/<garment>/<photo>.jpg with photo = results.json A.photo for A (1), B.repair.photo for B2, and 1 for C (run.py re-sends L[0]; C has no 'photo' key). Note: public/catalogue/listing/<garment>/<n>.jpg is the same picture re-encoded afterwards by build_catalogue.py (same size, quality 84, different bytes); the eval2/listing file is the one Clothsy actually received and the one the original eval2 check used, so it is the one used here. For all 51 images photo = 1.
Image 2 = the try-on (pack_map 'img').

## Calls
For each image, 5 independent looks, launched at the same time (one image at a time, so at most 5 concurrent relay calls), with exactly the request compareOut sends: model and prompt from compare_prompt.json (model gpt-6-luna), content [prompt text, image 1, image 2] as base64 JPEG data URLs, max_tokens 500, response_format json_object. POST https://hk-llm-relay.fly.dev/v1/chat/completions. HTTP retry as compareOut (5xx/429 up to 3 retries). A look whose reply is not valid JSON or fails after retries is re-asked up to 3 more times; if it still fails it is recorded as failed and casts no votes. Every raw reply and its latency is saved in checker2/looks.json. Nothing is reused from older runs or caches.
Looks are numbered 1-5 in launch order (fixed index, not finish order).

## Field vote
Fields: colour, pattern, collar, sleeves, type (length is not used, as in the server). A look votes "changed" for a field if field.same === false and the shop value, after the server's cleaning (strip < >, trim, first 60 chars), is non-empty and does not match /not visible/i.

## Candidate rules (an image is flagged if any field passes)
- R1: >= 1 vote among looks 1-2 (today's rule)
- R2: 2 votes among looks 1-2
- R3: >= 2 votes among looks 1-3
- R4: >= 3 votes among looks 1-5
- R5: >= 4 votes among looks 1-5

## Ground truth
As eval2/score.py: labels/L1_*.json and L2_*.json, id from pack_map.json per (case, arm). An image is "changed" if some field is marked changed by both labellers; otherwise "unchanged".

## Selection (fixed now; uses the 30 A images only)
Among rules whose false-alarm share on unchanged A images is <= 10%, pick the one with the most changed A images caught. If no rule is <= 10%, pick the rule with the lowest false-alarm share. Ties -> fewer looks (R1, R2: 2; R3: 3; R4, R5: 5); if still tied, lower false-alarm share, then lower rule number.

## Metrics reported
For every rule, on A (30) and on B2+C (21), and for the chosen rule also on all 51: flagged, caught/changed, false alarms/unchanged, with Wilson 95% intervals for the false-alarm share (and for catch share). The chosen rule's numbers on B2+C are held out from the choice.
For the chosen rule: the fields that carry the remaining false alarms (count per field over flagged unchanged images).
Time: per image, wall time of a rule using k looks = the slowest of looks 1..k (all launched together, first attempt start to final success); extra seconds = wall(k) - wall(looks 1-2), median and p90 over the 51 images; also the measured wall time of the whole 5-look batch per image.
Whatever comes out is reported, including if the chosen rule loses real catches.
