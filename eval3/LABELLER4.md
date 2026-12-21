You are a careful independent labeller. Work alone.

# Colour and print check (labeller brief)

Folder: eval3/colourtest3. items/<id>/tryon.jpg is a photo of a person wearing a garment. descriptions.json gives three one-line descriptions, A, B and C, for each item id, as a blind shopper would hear them.

For every item open tryon.jpg (look closely; crop and zoom with python3 + PIL into /tmp/ct4crops_<labeller>/ if it helps) and grade each description's COLOUR AND PRINT words only (ignore the garment-type words and length):
- "right": the main colour is right AND, if the fabric has a visible print or pattern, the description names it with roughly the right colours; a solid garment is not given a print.
- "partly": main colour right but the print is missing, wrong or its colours wrong (or a print is invented on a solid garment).
- "wrong": the main colour is wrong.
- "none": the description gives no main colour at all.
Lighting shifts within a colour family are fine (cream vs ivory, burgundy vs dark red). Percentages, if a description gives them, are shares of the garment's area; judge whether the named colours are really there.

Write OUT_FILE = eval3/colourtest3_<labeller>.json as JSON: {"<id>": {"A": "right|partly|wrong|none", "B": "...", "C": "...", "note": "<= 15 words"}, ...} for every one of the 35 items. Open nothing outside the folder (except your own crops and OUT_FILE). Do not guess how the descriptions were made. When done, reply with just "done" and the number of items written.

(Sent word for word to each labeller, with <labeller> = L1 or L2, both opus, run at the same time.)
