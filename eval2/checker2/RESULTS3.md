# Checker vote test (protocol 3), 2026-12-11

Protocol: PROTOCOL3.md (written before any call). Raw looks: looks.json (255 looks, 0 failed). Numbers: results3.json. Scripts: run3.py, score3.py.
Same prompt and model as the server (gpt-6-luna, compare_prompt.json), 5 fresh looks per image on all 51 eval2 try-ons. "Changed" = both labellers marked a field changed.

## Result in one line
No rule reached the 10% false-alarm bar. The pre-registered selection therefore picked the rule with the lowest false-alarm share, R2 (both of 2 looks must agree; tied with R5 on 4/26, R2 uses fewer looks). R2 halves false alarms on the A images (8 -> 4 of 26) but loses real catches: it catches 1 of 4 real changes instead of 3 of 4. On the held-out B2/C images it catches 0 of 3 and still false-alarms on 8 of 18. This is not a fix.

## Every rule, A images (30: 4 changed, 26 unchanged; selection set)
| rule | flagged | caught/changed | false alarms/unchanged (Wilson 95%) |
|---|---|---|---|
| R1 | 11 | 3/4 | 8/26 = 31% (17%-50%) |
| R2 | 5 | 1/4 | 4/26 = 15% (6%-34%) |
| R3 | 7 | 2/4 | 5/26 = 19% (9%-38%) |
| R4 | 8 | 2/4 | 6/26 = 23% (11%-42%) |
| R5 | 5 | 1/4 | 4/26 = 15% (6%-34%) |

## Every rule, B2 + C images (21: 3 changed, 18 unchanged; held out from the choice)
| rule | flagged | caught/changed | false alarms/unchanged (Wilson 95%) |
|---|---|---|---|
| R1 | 15 | 1/3 | 14/18 = 78% (55%-91%) |
| R2 | 8 | 0/3 | 8/18 = 44% (25%-66%) |
| R3 | 14 | 1/3 | 13/18 = 72% (49%-88%) |
| R4 | 15 | 1/3 | 14/18 = 78% (55%-91%) |
| R5 | 10 | 1/3 | 9/18 = 50% (29%-71%) |

R1 = either of looks 1-2 (today), R2 = both of looks 1-2, R3 = 2 of looks 1-3, R4 = 3 of 5, R5 = 4 of 5.

## Chosen rule R2
- A: flagged 5, caught 1/4, false alarms 4/26 = 15% (6%-34%)
- B2/C: flagged 8, caught 0/3, false alarms 8/18 = 44% (25%-66%)
- All 51: flagged 13, caught 1/7, false alarms 12/44 = 27% (16%-42%)
- Real changes lost against R1: p06_g31_A, p05_g38_A, p07_g32_B2 (R1 itself also missed p08_g33_A, p08_g33_B2, p05_g38_B2; no look flagged the labelled field on those three).
- Remaining false alarms by field (images, A / B2+C): sleeves 2/3, pattern 2/3, collar 1/4, colour 0/1. Most are the model being consistently wrong, not noisy: p07_g12 "sleeveless -> cap sleeves" 5 of 5 looks, p05_g22 "long -> three-quarter sleeves" and "flecked -> raised pattern" 5 of 5 on all three of its images, p02_g27_C "button-down -> open collar" 5 of 5, p02_g18_A "solid -> raised geometric pattern" 5 of 5. Only 1 of the 12 (p02_g04_A collar) was marked changed by one labeller. Voting cannot remove errors every look repeats.
- Extra time: 0 s (R2 uses the same 2 parallel looks as today). For reference, waiting for 3 looks adds median 0.0 s (p90 0.13 s), 5 looks median 0.09 s (p90 0.38 s, max 1.7 s) when launched in parallel. Median per-look time 2.5 s. On 8 of 51 images the relay returned HTTP 429 three times before answering, which put those images at about 51 s (p90 of wall time); that is rate limiting with 5 calls at once, and it hit looks 1-2 too.

## Other things seen
- R1 rerun: 11 of 30 A flagged, 8 false alarms (eval2 original: 13 flagged, 10 false alarms). Run-to-run variation and the "not visible" filter (the old eval2 script did not apply it) are the likely reasons for the difference; not tested separately.
- R1's catch on p06_g31_A comes from a sleeves vote in one look; the real change there is pattern, which no look flagged. So R1's real field-level catch on A is 2 of 4.
- With 4 and 3 changed images, every catch share has a wide interval (e.g. 1/4 = 25%, 95% CI 5%-70%).

## What this means
More looks of the same prompt do not fix the checker. The false alarms are stable misreadings (sleeve class on wide-shouldered sleeveless garments, coarse woven textures read as patterns, collar subtypes), so voting trades catches for false alarms roughly one for one. Lowering false alarms will need a change to what the checker is asked or shown, not a vote.
