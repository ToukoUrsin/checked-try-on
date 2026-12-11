**Live:** https://hk-hackthefashion-global.fly.dev

**Video:** https://youtu.be/zmj3BE3un3w

## "I have to take them at their word"

Sofia Gallo is legally blind. She went looking for a lilac sweater, searched three brands she likes for "lilac", and found one on each. Then she asked her sister what colour each really was. One was "a white-ish purple, even lighter than lilac". Another was "closer to light pink". In her words: "if a website calls something 'lilac,' I have to take them at their word." (Sofia Gallo, "Is This Sweater Purple or Lilac?", Equal Entry, 2019.)

She is not alone. In a University of Sheffield interview study of how visually impaired people shop for clothes online (Alluqmani, Harvey and Zhang, 2023), participant 1L described a delivery: "It was a black dress with red flowers on it, and the description was a white dress with black flowers."

A virtual try-on is one more picture she has to take on trust. And a try-on can quietly change the garment it shows: a collar, a print, a sleeve. A sighted shopper might notice. She would not, unless something says it out loud.

## What it does

Checked Try-On lets you hear a Clothsy try-on.

1. Pick a garment (40 dresses, coats and blouses from the Smithsonian's open collection, CC0) and a model, or your own photo.
2. Clothsy puts the garment on the person, live. The screen shows how many seconds it takes.
3. The try-on is read aloud: the colour and print ("black with pink and white flowers"), where the hem ends on your body ("just above your knee"), and the sleeves.
4. It compares the try-on with the shop's own product photo (colour, print, collar, sleeves, garment type) and says what may differ, in the shop photo's words next to the try-on's: "Collar: wide flat turn-down collar in the shop photo, raised rounded stand collar in the try-on."
5. Each fact is checked against the listing title, then spoken by the browser.

The read-out is plain text a screen reader can repeat line by line, and a "Read it to me" button speaks it for people without one.

## How it uses the Clothsy API

The server uploads the person and the garment photo (POST /images), starts a try-on (POST /tryons with the listing title and consent), and polls GET /tryons/{id} until it is done. It picks which shop photo to send: a front view of the whole garment, not a back or a detail shot. The finished image is read by a vision model and compared with the shop photo in two independent looks. No key pasting is needed to try it.

## Tested on garments it had never seen

We wrote the test before running it (eval2/PROTOCOL.md, committed before the first try-on): 30 garments that had never been through Clothsy, one try-on each, then two labellers who never saw how the images were made marked colour, print, collar, sleeves and type as same or changed.

- Clothsy kept all five details in 26 of 30 try-ons. A second, closer pass by two more labellers found 27 of 30.
- Clothsy took 17.1 seconds per try-on (median of 51 calls), 26 seconds at the 90th percentile.
- Our check found 3 of the 4 changes both labellers agreed on. It also flagged 10 of the 26 try-ons they judged unchanged.

Colour and print, the details in 1L's story, now have their own read. On all 35 saved try-ons, two labellers who did not know which description was which judged the colour and print right in 34 of 35 with the new read, against 15 of 35 with the single colour word we had before.

The read-out was tested separately on 60 Fashionpedia photos with human attribute labels: it got 79% of hem lengths and sleeve lengths right, where a general AI photo description got 50% (it never said where the garment ends in 27 of the 60).

## What we changed because of the test

We expected a second Clothsy call to fix what the first one changed: send the shop's next photo and name the changed detail in the request. On these 30 garments it fixed none of the 3 real changes it was asked to fix. On 8 flagged try-ons we also simply sent the same request again: the retry and the plain re-send came out clean in the same 8 of 8, because those flags were false alarms to begin with. So the retry is off; each shopper's try-on costs one credit, not two.

The check's false alarms changed its words. It no longer says "the try-on changed the collar". It says "the collar may differ" and gives both descriptions, so the shopper can decide. An earlier version of the check looked better (17 of 20 changes caught across two runs, 2 false alarms) but that test used the same 20 pairs the check was written on; the 30 new garments are the honest number.

## For shops

A shop adds two lines to a product page and gets a "Hear this try-on" button that reads the try-on and compares it with its own product photo. Demo: /demo-shop.html. The "For shops" page lists every saved try-on with what the check said.

## Real vs made

- Every try-on is real Clothsy output. 35 are saved in the catalogue so the demo works even if live try-ons are busy.
- The models are AI-generated people, labelled as such on every screen. Garment photos are Smithsonian NMAAHC, CC0.
- The try-on labellers are AI agents (Claude), each working alone and blind to the method. The 79% test uses human labels (Fashionpedia val2020, CC BY 4.0).
- All scripts, labels, images and numbers are in the repo (eval/, eval2/, public/numbers.json).

## Limits

- Hem length is the weakest read: a dress form makes garments look longer, so the photo check skips length and the read-out says when the feet are cut off.
- The print read can invent a motif on a textured solid fabric (1 of 35 in the test: crinkled cream read as "textured floral motifs").
- No blind shopper has used it yet. That is the next step, not a claim.

## What's next

Run it with visually impaired shoppers, starting with the questions from the Sheffield study: which colour, where it ends, and whether the picture is the garment that will arrive.

Track: Fashion for Everyone. Code: https://github.com/ToukoUrsin/checked-try-on (the held-out test is in eval2/).

Built by AI agents (Claude) run by Touko Ursin.
