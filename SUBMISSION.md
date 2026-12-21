# Checked Try-On

For blind and low-vision shoppers: ask a Clothsy try-on "What colour is it?" and hear a checked answer, or an honest "I can't tell".

**Live:** https://hk-hackthefashion-global.fly.dev · **Video:** https://youtu.be/2Zw_vqFwqyw · **Code:** https://github.com/ToukoUrsin/checked-try-on (MIT)

## "I have to take them at their word"

Sofia Gallo is legally blind. Looking for a lilac sweater, she found one called "lilac" at three shops, then asked her sister what colour each really was: one was "a white-ish purple", another "closer to light pink". In her words: "if a website calls something 'lilac,' I have to take them at their word." (Sofia Gallo, "Is This Sweater Purple or Lilac?", Equal Entry, 2019.)

She is not alone. "What color... what color is this skirt?" is a real question: a blind person photographed a skirt with a phone and asked it aloud, and ten sighted strangers answered: white (nine of them), grey (one). It comes from VizWiz (Gurari et al., CVPR 2018, CC BY 4.0), a public set of 24,842 photos blind people took, each with the question they asked. 1,583 of those questions are about clothes. 1,026 of them ask one thing: what colour is it.

Online, a blind shopper cannot ask a stranger about the product photo. A virtual try-on on your own photo is the only picture of a garment on your body, which makes it worth hearing: read aloud, it tells you where the hem ends on you and what colour you would be wearing. But it is also one more picture to take on trust, and a try-on can quietly change the garment: a collar, a print, a colour.

## What it does

Checked Try-On lets a blind or low-vision shopper ask a Clothsy try-on the question they already ask about their own clothes, and hear an answer that says what was measured and what was read by AI.

1. Pick a garment (40 dresses, coats and blouses from the Smithsonian's open collection, CC0) and a person: one of 8 labelled AI-generated models, or your own full-length photo.
2. Clothsy puts the garment on the person, live; the screen counts the seconds.
3. Three buttons ask the questions people ask: **What colour is it? Any print? Same as the shop photo?** Each answer is spoken and shown, marked "measured" or "read by AI". "Read it to me" reads the whole slip: colour and print, where the hem ends on your body, the sleeves, and any clash with the listing's words.
4. The try-on's colour is **measured** against the shop's own product photo, with no AI: Clothsy changes the garment and leaves the rest of the picture almost untouched, so the try-on minus your photo is the garment. Its main colour is measured in CIELAB and compared with the shop photo's garment by CIEDE2000. When it cannot isolate the garment, it says why instead of guessing.
5. **Ask about your clothes**: photograph any garment and ask. If the photo is too dark or blurry, or the garment you named is not in it, it says so and how to take it again, instead of naming a colour.
6. **For shops**: two lines on a product page give the shop's own try-on image a checked text alternative. A screen reader hears "Clothsy try-on: lilac belted dress, ends just above the knee, short sleeves; colour matches the product photo (measured)" instead of "image".

## The test

We put the real VizWiz colour questions to the app's question prompt and to the same AI model asked the person's own question, scored against what the ten sighted helpers answered. On 343 real questions about clothing colour, not the 332 the prompt was revised against, **the app named a wrong colour 32 times; the same AI asked plainly named one 55 times** (95% CI of the difference -36 to -11), and it was right as often (291 vs 285). On the 332 it was revised against, which include 82 photos most helpers could not read: 43 wrong or unsupported colours against 98, and on 63 of those 82 photos it said it could not tell, with how to take the photo again, instead of guessing. The protocol was written before the first run; every change after it is logged in eval5/PROTOCOL.md.

## How it uses the Clothsy API

- The shopper's photo is uploaded once (POST /images) and its id is reused for every garment for 20 hours; garments likewise.
- POST /tryons with the listing title (Clothsy's own advice for better placement), consent and an idempotency key; GET /tryons/{id} is polled. Back, Forward and double taps join the running job instead of spending a second credit.
- The picker sends a front view of the whole garment, not a back or detail shot.
- Clothsy's measured speed on 30 garments it had never seen: median 17.1 s. On those 30 it kept colour, print, collar, sleeves and type in 26.
- Clothsy's own colour fidelity, measured from the pixels with no AI against labels we did not make (the Smithsonian's catalogue descriptions): on 43 real Clothsy try-ons of 32 museum garments, wherever the museum's own photo measured in the colour family its catalogue names (25 try-ons), the try-on did too (25 of 25). Across all 43 the try-on measured in that family 30 times (eval6/).
- The measured colour check depends on how Clothsy works: it is only possible because Clothsy changes the garment and keeps the person and background.

## For judges

Live try-ons run on the hackathon key during judging (1–8 Jan), rationed per day so every day has some; 35 saved try-ons always work, as do "Ask about your clothes", "Read me any photo", the demo shop page and the For shops page.

## Real vs made

- Every try-on is real Clothsy output. The models are AI-generated people, labelled on every screen. Garment photos: Smithsonian NMAAHC, CC0. Real questions and photos: VizWiz, CC BY 4.0.
- Colour words, print, length and sleeves are read by a vision model (gpt-6-luna) and labelled as such; only the colour check against the shop photo is measured.
- Scripts, prompts, labels and numbers are in the repo (eval5/ for the VizWiz test; eval2/ to eval4/ for the try-on tests).

## Limits

- The VizWiz test uses everyday photos of people's own clothes, not try-ons; on try-ons the colour words were right on 33 of 35 saved try-ons by two blind AI labellers, a small set.
- The colour check has met only 2 real colour changes in our try-ons (it caught 1), too few for a catch rate.
- Hem length is the weakest read; it says when the feet are cut off.
- No blind shopper has used this app yet; that is the next step.

Track: Fashion for Everyone. New build, started 8 Dec 2026; first submitted 9 Dec, updated 21 Dec (real questions from blind people, "Ask about your clothes", question buttons and checked alt text on try-ons, new film). The 9 Dec version stays reachable at https://hk-htf-v1.fly.dev.

Built by AI agents (Claude) run by Touko Ursin.
