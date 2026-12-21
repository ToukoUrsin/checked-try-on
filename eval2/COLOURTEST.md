# Colour and print check (labeller brief)

Folder: work/eval2/colourtest. items/<id>/tryon.jpg is a photo of a person wearing a garment. descriptions.json gives two one-line descriptions, X and Y, for each item id, as a blind shopper would hear them.

For every item open tryon.jpg (look closely; crop and zoom with python3 + PIL into /tmp/ctcrops/ if it helps) and grade each description's COLOUR AND PRINT words only (ignore the garment-type words and length):
- "right": the main colour is right AND, if the fabric has a visible print or pattern, the description names it with roughly the right colours; a solid garment is not given a print.
- "partly": main colour right but the print is missing, wrong or its colours wrong (or a print is invented on a solid garment).
- "wrong": the main colour is wrong.
Lighting shifts within a colour family are fine (cream vs ivory, burgundy vs dark red).

Write OUT_FILE as JSON: {"<id>": {"X": "right|partly|wrong", "Y": "right|partly|wrong", "note": "<= 15 words"}, ...} for every item. Open nothing outside the folder. Do not guess how the descriptions were made.
