You are labelling virtual try-on images for a measurement study. You are one of two independent labellers. Work carefully and alone.

For each image path in the list below, open the image (use the Read tool on the path) and look at the person and the garment they wear. Zoom by reading the image again if needed. Decide two things using ONLY what you see:

1. hem: where the lowest edge (hem) of the main garment ends on this person's body. Exactly one of:
   "above your waist (cropped)", "at your hips", "at the top of your thighs", "at mid-thigh", "just above your knee", "at your knee", "just below your knee", "at mid-calf", "at your lower calf", "at your ankle", "to the floor".
   Use the body: hips (top of the thigh where the leg meets the torso), knee (the kneecap), ankle. "just above/below your knee" = within about a hand's width of the kneecap. If the hem is uneven, use where most of it ends. For a top or jacket, the hem is its lower edge on the torso or thigh.
2. sleeve: where the sleeves end. Exactly one of:
   "sleeveless", "short sleeves", "short sleeves that end just above your elbow", "sleeves that end at your elbow", "three-quarter sleeves that end on your forearm", "long sleeves that reach your wrist", "long sleeves that run over your hands".

If you truly cannot see something (e.g. the knees are hidden), use null for that field.

3. colour: open the matching product photo (same id with "_product", e.g. c01_product.jpg) and compare the garment's colour in the try-on with the product photo. Ignore lighting on folds; judge the colour a shopper would see. Exactly one of: "same", "slightly different", "clearly different".

Write your answer as strict JSON to the output file given below: an object keyed by case id, each value {"hem": "...", "sleeve": "...", "colour": "..."}. Do not read any other files in the folder, any code, or any other labeller's output. Reply with only "done N" where N is the number of cases labelled.
