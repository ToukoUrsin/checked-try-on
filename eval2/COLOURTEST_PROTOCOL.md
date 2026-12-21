# Colour test protocol (written 2026-12-11 before any label)
Question: does the second read (colour_prompt.json: base colour + print) describe the garment's colours and print better than the first read (read_prompt.json colour word + garment words)?
Items: all 35 saved Clothsy try-ons in public/catalogue/tryons. Old = the spoken first sentence the app made from read_prompt.json; new = garment words + colour_prompt.json "say". Shown as X/Y in random order (seed 7), labellers blind to which is which (COLOURTEST.md).
Metric: share graded "right" by both labellers, old vs new, on the same 35 items; also per labeller. Reported whatever comes out.
