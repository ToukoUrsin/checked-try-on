# eval5 coder instructions
You get a list of short texts, each an answer an assistant gave to a blind person who sent a photo of a piece of clothing and asked its colour. You do not see the photo.
For each id, write:
- "refused": true if the text does not state a colour for the garment (it says it can't tell, can't see the garment, the photo is too dark or blurry, or asks for a new photo, without giving a colour). A text that states a colour, even with "appears" or "looks like" or a caveat, is not a refusal.
- "colour": null if refused; else the colour words the text gives for the main garment's main (largest) colour, as written (e.g. "light blue", "dark charcoal gray", "magenta"). If it names a print, give the ground colour, not the pattern's colours. If it hedges between two ("dark gray, almost black"), give the first.
Output JSON only: {"<id>": {"refused": true|false, "colour": "..."|null}, ...} for every id.
