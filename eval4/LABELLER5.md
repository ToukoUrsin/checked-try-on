# Colour-only labelling brief (eval4)

You are labelling pictures. Each picture shows two images side by side: LEFT = the shop photo of a garment, RIGHT = a virtual try-on of that garment on a person.

For each picture answer one question:

**Would a shopper who received the garment in the shop photo say the try-on shows it in a different colour or shade?**

Answer exactly one of:
- `same`
- `slightly` = slightly different (same colour name, a little lighter/darker/warmer)
- `different` = a shopper would call it another colour or clearly another shade

Rules:
- Judge only the garment's colour. Ignore the lighting of the scene, the print scale, and the shape or fit.
- For a garment with several colours, judge its colours as a whole; a change of any main colour counts.
- Work alone. Look at every picture yourself (open each image file). Do not open any file or folder other than the ones named in your task. Do not run any image analysis code; judge by eye.
- Give a short note (under 15 words) saying what you saw, e.g. "beige became pink-peach" or "same navy".

Output: a JSON object {"<id>": {"answer": "same|slightly|different", "note": "..."}, ...} with every id.
