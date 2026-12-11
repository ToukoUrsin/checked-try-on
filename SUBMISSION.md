**Live:** https://hk-hackthefashion-global.fly.dev

**Video:** https://youtu.be/zmj3BE3un3w

## "I have to take them at their word"

Sofia Gallo is legally blind. She went looking for a lilac sweater, searched three brands she likes for "lilac", and found one on each. Then she asked her sister what colour each really was. One was "a white-ish purple, even lighter than lilac". Another was "closer to light pink". In her words: "if a website calls something 'lilac,' I have to take them at their word." (Sofia Gallo, "Is This Sweater Purple or Lilac?", Equal Entry, 2019.)

She is not alone. In a University of Sheffield interview study of how visually impaired people shop for clothes online (Alluqmani, Harvey and Zhang, 2023), participant 1L described a delivery: "It was a black dress with red flowers on it, and the description was a white dress with black flowers."

A virtual try-on is one more picture she has to take on trust. And a try-on can quietly change the garment it shows: a collar, a print, a sleeve. A sighted shopper might notice. She would not, unless something says it out loud.

## What it does

Checked Try-On lets you hear a Clothsy try-on, and says which parts were measured and which were read by AI.

1. Pick a garment (40 dresses, coats and blouses from the Smithsonian's open collection, CC0) and a model, or your own photo.
2. Clothsy puts the garment on the person, live. The screen shows how many seconds it takes.
3. The try-on is read aloud: the colour and print ("black with pink and white flowers"), where the hem ends on your body ("just above your knee"), and the sleeves.
4. The try-on's colour is measured against the shop's product photo: "The try-on keeps the shop photo's colour", "The colour in the try-on differs", or why it could not tell.
5. The AI's notes on print, collar, sleeves and type against the shop photo are read in both photos' words, marked "Described by AI, not checked".

The read-out is plain text a screen reader can repeat line by line, and a "Read it to me" button speaks it for people without one.

## What is measured and what is AI

**Measured, no AI, same answer every time: the colour.** Clothsy changes the garment and leaves the rest of the picture almost untouched, so the try-on minus the person's photo is the garment. The browser measures its main colour in CIELAB, names it with the ISCC-NBS colour names, and compares it by CIEDE2000 with the garment in the shop photo (cut from its plain background). A difference under 10 counts as the same colour; that limit was chosen on the 30 first try-ons by a rule written down before the test. When it cannot isolate the garment (the pictures don't line up, a pale garment on a pale shop background, no single main colour) it says why and makes no colour claim. Measuring one try-on took a median 105 ms in the test (one CPU core).

**Read by AI, and labelled so:** colour words and print, length, sleeves, garment. The AI's colour words are spoken first because they beat the measured name in a blind test (below); the measured colour follows.

**Described by AI, not checked:** the shape notes against the shop photo. No ticks or flags, because asking the AI more times did not bring its false alarms down (below).

## How it uses the Clothsy API

The server uploads the person and the garment photo (POST /images), starts a try-on (POST /tryons with the listing title and consent), and polls GET /tryons/{id} until it is done. It sends a front view of the whole garment, not a back or detail shot. One Clothsy job per try-on: Back and Forward do not start a second. When a network has used its live try-ons for the day the app says so; the 35 saved try-ons still work. No key pasting needed.

## What the tests showed

Each test was written down before it ran (eval2/PROTOCOL.md, eval3/PROTOCOL4.md). Labellers are AI agents (Claude), each alone and blind to the method.

- **Clothsy:** on 30 garments it had never seen, it kept colour, print, collar, sleeves and type in 26 of 30 try-ons. Median 17.1 seconds per try-on (51 calls).
- **Colour check:** 51 labelled try-ons (30 first try-ons, 21 retries of the same garments). None changed colour, so every "differs" is a false alarm. It measured 43 and wrongly called 2 different (2 of 25 first try-ons, 0 of 18 retries). It refused 8 of 51, mostly pale garments it could not cut from a pale shop background.
- **What that cannot show:** with no real colour change in the set, catches are known only from synthetic ones. Turning the garment's hue 40 degrees, it caught 17 of 17 colourful garments but 26 of 43 overall (black, white and grey barely change). The 21 retries share garments and people with the 30 first try-ons, so they are not independent.
- **Colour names:** on the 35 saved try-ons, two labellers graded three descriptions in random order. Right by both: AI colour words 33 of 35, measured ISCC-NBS name 25 of 35, our first AI read 19 of 35. The measured name is worse, so the AI's words stay the spoken colour.
- **Shape notes:** five fresh AI looks at each of the 51 try-ons, five voting rules; none reached 10% false alarms. The app's rule described a difference on 8 of 26 unchanged first try-ons and 14 of 18 unchanged retries. Requiring two looks to agree cut that to 4 of 26 but caught 1 of 4 real changes instead of 3 of 4. The wrong notes repeat on every look, so voting cannot remove them.
- **Length and sleeves:** on 60 Fashionpedia photos labelled by people (val2020, CC BY 4.0), the read-out got 79% right; a general AI photo description got 50%.

## What we changed because of the tests

A second Clothsy call with the shop's next photo fixed none of the 3 real changes it was asked to fix, so it is off and each try-on costs one credit. The shape notes used to be warnings ("the collar may differ"); after the vote test they are descriptions with no flag, and only the measured colour gets a tick or a flag.

## For shops

A shop adds two lines to a product page and gets a "Hear this try-on" button that reads the try-on against its own product photo. Demo: /demo-shop.html. The "For shops" page lists every saved try-on with the AI's notes, marked not checked, and how far to trust each line.

## Real vs made

- Every try-on is real Clothsy output. 35 are saved in the catalogue so the demo works even if live try-ons are busy.
- The models are AI-generated people, labelled as such on every screen. Garment photos are Smithsonian NMAAHC, CC0.
- Scripts, labels and numbers are in the repo (eval/, eval2/, eval3/, public/numbers.json); the colour test runs the same measure.js file as the app.

## Limits

- One main colour is a poor summary of a print, and the colour check has not yet met a real colour change.
- The measured colour needs the person's photo from before the try-on, so "Read me any photo" gives only the AI's colour words.
- Hem length is the weakest read; the read-out says when the feet are cut off.
- No blind shopper has used it yet. That is the next step, not a claim.

## What's next

Run it with visually impaired shoppers, starting with the questions from the Sheffield study: which colour, where it ends, and whether the picture is the garment that will arrive.

Track: Fashion for Everyone. Code: https://github.com/ToukoUrsin/checked-try-on (the tests are in eval2/ and eval3/).

Built by AI agents (Claude) run by Touko Ursin.
