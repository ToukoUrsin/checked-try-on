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
4. One colour name is said, the AI's. If it disagrees with the listing ("navy", but the listing says black), that is flagged and said. Colours are matched by family: teal is not navy and lilac is not pink, but cream and ivory, or burgundy and dark red, are the same.
5. The try-on's colour is measured against the shop's product photo: "The try-on's colour matches the shop photo (measured)." or "The try-on's colour differs from the shop photo (measured).", or why it could not tell. When the AI's word clashes with the listing but the measurement matches, it says so once: "so the AI's colour word may be off." The measured name and numbers are under "How it was measured", with the pixels it measured drawn small.
6. The AI's notes on print, collar, sleeves and type against the shop photo are read in both photos' words, marked "Described by AI, not checked".

The read-out is plain text a screen reader can repeat line by line, and a "Read it to me" button speaks it for people without one. Spoken, it is short and ordered by what matters, with the "read by AI" caveat said once at the end. On skirts, trousers and shorts it says nothing about sleeves.

## What is measured and what is AI

**Measured, no AI, same pictures, same answer: the colour check.** Clothsy changes the garment and leaves the rest of the picture almost untouched, so the try-on minus the person's photo is the garment. The browser measures its main colour in CIELAB, names it with the ISCC-NBS colour names, and compares it by CIEDE2000 with the garment in the shop photo (cut from its plain background). A difference under 10 counts as the same colour; that limit was chosen on the 30 first try-ons by a rule written down before the test. When it cannot isolate the garment (the pictures don't line up, a pale garment on a pale shop background, no single main colour) it says why and makes no colour claim. Measuring one try-on took a median 117 ms in the re-run of the test (one CPU core).

**Read by AI, and labelled so:** colour words and print, length, sleeves, garment. The AI's colour words are the one colour name said, because they beat the measured name in a blind test (below).

**The AI's comparison, said as such:** with no photo from before the try-on ("Read me any photo"), the colour cannot be measured, so when the AI's comparison with the product photo says the colour differs, that is flagged and said as the AI's, not a measurement. In our test it said so wrongly on 1 of 44 unchanged try-ons.

**Described by AI, not checked:** the shape notes against the shop photo. No ticks or flags, because asking the AI more times did not bring its false alarms down (below).

## How it uses the Clothsy API

The server uploads the person and the garment photo (POST /images), starts a try-on (POST /tryons with the listing title and consent), and polls GET /tryons/{id} until it is done. It sends a front view of the whole garment, not a back or detail shot. One Clothsy job per try-on: Back and Forward do not start a second. When a network has used its live try-ons for the day the app says so; the 35 saved try-ons still work. No key pasting needed.

## What the tests showed

Each test was written down before it ran (eval2/PROTOCOL.md, eval3/PROTOCOL4.md). Labellers are AI agents (Claude), each alone and blind to the method, not people; only the Fashionpedia length and sleeve labels are by people.

- **Clothsy:** on 30 garments it had never seen, it kept colour, print, collar, sleeves and type in 26 of 30 try-ons. Median 17.1 seconds per try-on (51 calls).
- **Colour check:** 51 labelled try-ons (30 first try-ons, 21 retries of the same garments). Those labels (all fields judged at once) found no colour change, so every "differs" there counts as a false alarm. It measured 43 and wrongly called 2 different (2 of 25 first try-ons, 0 of 18 retries). It refused 8 of 51, mostly pale garments it could not cut from a pale shop background.
- **Real colour changes (eval4/PROTOCOL5.md):** a second, colour-only labelling of all 60 Clothsy try-ons we have with known inputs. Both labellers called the colour different on 2: the check caught 1 (an ivory dress that came out peach-pink, difference 12.0) and missed 1 (a tan print with a burgundy grid that came out brick red; its main colour measured 2.6 apart). It also said "differs" on 4 that both did not call different, and refused 16. Two real changes are too few to give a catch rate.
- **Synthetic changes:** Turning the garment's hue 40 degrees, it caught 17 of 17 colourful garments but 26 of 43 overall (black, white and grey barely change). The 21 retries share garments and people with the 30 first try-ons, so they are not independent.
- **Colour names:** on the 35 saved try-ons, two labellers graded three descriptions in random order. Right by both: AI colour words 33 of 35, measured ISCC-NBS name 25 of 35, our first AI read 19 of 35. The measured name is worse, so the AI's words are the one colour name said.
- **Shape notes:** five fresh AI looks at each of the 51 try-ons, five voting rules; none reached 10% false alarms. The app's rule described a difference on 8 of 26 unchanged first try-ons and 14 of 18 unchanged retries. Requiring two looks to agree cut that to 4 of 26 but caught 1 of 4 real changes instead of 3 of 4. The wrong notes repeat on every look, so voting cannot remove them.
- **Length and sleeves:** on 60 Fashionpedia photos labelled by people (val2020, CC BY 4.0), the read-out got 79% right; a general AI photo description got 50%.

## What we changed because of the tests

A second Clothsy call with the shop's next photo fixed none of the 3 real changes it was asked to fix, so it is off and each try-on costs one credit. The shape notes used to be warnings ("the collar may differ"); after the vote test they are descriptions with no flag, and only the measured colour gets a tick or a flag.

## For shops

A shop adds two lines to a product page and gets a "Hear this try-on" button that reads the try-on against its own product photo and, if it points the button at its product title, against its own words. Demo: /demo-shop.html (a saved Clothsy try-on of a lilac knit dress). The "For shops" page leads with the measured colour check for each saved try-on: the same colour as the shop photo on 25 of 35, different on 1 (which two AI labellers marked unchanged, so not a proven catch), not measured on 9 with the reason. The AI's shape notes are collapsed under each, marked not checked, next to the labellers' verdict.

## Real vs made

- Every try-on is real Clothsy output. 35 are saved in the catalogue so the demo works even if live try-ons are busy.
- The models are AI-generated people, labelled as such on every screen. Garment photos are Smithsonian NMAAHC, CC0.
- Scripts, labels and numbers are in the repo (eval/, eval2/, eval3/, public/numbers.json); the colour test runs the same measure.js file as the app, and its inputs (the 51 Clothsy outputs and the shop photos) are in eval2/.

## Limits

- One main colour is a poor summary of a print, and the colour check has not yet met a real colour change.
- The measured colour needs the person's photo from before the try-on, so "Read me any photo" gives the AI's colour words and the AI's comparison with the product photo, said as the AI's.
- Hem length is the weakest read; the read-out says when the feet are cut off.
- No blind shopper has used it yet. That is the next step, not a claim.
- Photos are not kept, but the photo-check model (MediaPipe, served from our site) sends Google its usage logs (no photos).

## What's next

Run it with visually impaired shoppers, starting with the questions from the Sheffield study: which colour, where it ends, and whether the picture is the garment that will arrive.

Track: Fashion for Everyone. Code: https://github.com/ToukoUrsin/checked-try-on (the tests are in eval2/ and eval3/).

Built by AI agents (Claude) run by Touko Ursin.
