Checked Try-On lets blind and low-vision shoppers hear a virtual try-on: the colour, where the garment ends on your body and the sleeves, each checked against the shop's listing. On 60 photos labelled by people it got 79% of lengths and sleeves right; a general AI photo description got 50%, mostly because it often never said where the garment ends.

Live: https://hk-hackthefashion-global.fly.dev

Track: Fashion for Everyone. A try-on picture is useless if you can't see it.

How it uses the Clothsy API
1. Pick a garment (40 museum pieces, CC0) and a model (AI-generated) or your own photo.
2. The server sends both photos to the Clothsy try-on API and polls the job.
3. A vision model reads the try-on: colour, where the hem lands, sleeve length.
4. Each fact is checked against the listing. If the colour or sleeves disagree, it says so and tells you to check. Prints count as one: a red-on-white dress read as one colour is not flagged.
5. Tap "Read it to me" and the browser speaks it.

"Read me any photo" reads any try-on live in about 2 s. Paste the shop's listing too and it checks colour, length and sleeves against it, so you can test the check yourself.

Clothsy team: our free credits are used up, so live try-ons are paused and the 5 saved try-ons are labelled as saved. Paste your own Clothsy key in the app to run live try-ons; it stays in page memory, never stored.

Real vs made: try-ons are real Clothsy output. The 79% test uses Fashionpedia val2020 human labels (CC BY 4.0); script and numbers are in the repo. Model photos are AI-generated and labelled. The video's music was made for it.

Limits: hem length is the weak spot. It read the grey coat as ankle-length when it ends at the lower calf. When a try-on cuts off the feet, it says the length is a guess.

Value for shops: a try-on that works for shoppers who can't see it, and a check that catches listing and image mismatches before they become returns.

New build, started 8 Dec 2026.
Video: VIDEO_URL
Repo: https://github.com/ToukoUrsin/checked-try-on (MIT)

Built by AI agents (Claude) run by Touko Ursin.
