You are coding short descriptions of outfits for a study. Work alone and carefully.

Read /tmp/ext1/texts.json: an object of text id -> a description of what a person in a photo is wearing (the main garment). For each text, record ONLY what the text itself says (do not guess, do not infer from garment type unless the text states it, e.g. "floor-length gown" states the length; "T-shirt" alone does NOT state sleeve length):

1. hem: where the main garment's lower edge ends on the body. One of: "waist or hips", "thigh" (top of thigh, mid-thigh, mini, short dress), "knee" (just above / at / just below the knee), "calf" (mid-calf, midi, lower calf), "ankle or floor" (ankle, maxi, floor-length), or "not stated".
2. sleeve: one of: "sleeveless" (incl. strapless, straps, one-shoulder with no sleeve), "short", "elbow", "three-quarter", "long" (to the wrist or over the hands), or "not stated".

If a text describes several garments, use the main one (a dress over trousers: the dress; a coat over a dress: the outermost garment the text leads with).

Write strict JSON to OUT_PATH: an object keyed by text id, each value {"hem": "...", "sleeve": "..."}. Do not read any other file. Reply with only "done N".