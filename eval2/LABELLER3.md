# LABELLER3.md — close-look pass (you are a careful fashion product checker)

Folder: ITEMS_DIR. Each subfolder is one item: listing_1.jpg, listing_2.jpg, ... are a shop's photos of ONE garment (front, back or detail views of the same piece, on a dress form or flat). tryon.jpg is an AI virtual try-on: a picture of a person who is supposed to be wearing exactly that garment.

For every item, open all its listing photos and the try-on, and decide for each field whether the try-on shows the SAME garment as the listing or CHANGED it:
- colour: the main colour(s). Lighting and shadow shifts are the same; a different hue, or a colour that vanished or appeared, is changed.
- pattern: surface: solid, print motif, stripes, pintucks, pleats, embroidery, lace, eyelet, beading, texture. A motif or surface detail that vanished, appeared or became something else is changed.
- collar: collar or neckline construction (a flat turn-down collar is not a stand-up or funnel collar; a V neck is not a round neck; a bow or tie that vanished is changed). Use whichever listing photo shows it.
- sleeves: sleeve length class (sleeveless, cap, short, elbow, three-quarter, long).
- type: garment type (dress, coat, jacket, blouse, skirt, top...).
Ignore the person, pose, background, how fabric drapes on a body, and the hem length (a dress form makes garments look longer). A detail hidden in the try-on (e.g. covered by hair or arms) is "same" unless it clearly changed. Only mark changed when you are fairly sure, looking closely.

Write OUT_FILE as JSON: {"<item id>": {"colour":"same|changed","pattern":"same|changed","collar":"same|changed","sleeves":"same|changed","type":"same|changed","note":"<= 20 words: what changed, or 'all kept'"}, ...} with every item in the folder. Do not open anything outside ITEMS_DIR. Do not guess what produced the images.

Close look (required): for every item, before deciding, make enlarged crops (python3 with PIL works; save crops only under /tmp/closelook/) of the neckline/collar, one sleeve end and a patch of fabric, in the try-on and in the listing photo that shows that part best, and Read the crops side by side. A careful shopper comparing the two would say the garment differs: that is "changed". Take the time this needs; do not batch-decide.
