Checked Try-On lets blind and low-vision shoppers hear a virtual try-on: the colour, where it ends on your body and the sleeves. It also checks the try-on against the shop's own photo and listing and says what changed. On 20 real Clothsy try-ons, two blind AI labellers both saw 10 changes; in two runs it caught 8 and 9 of them, with 1 false alarm in 86 unchanged details each run. On 60 photos labelled by people it got 79% of lengths and sleeves right; a general AI photo description got 50%.

Live: https://hk-hackthefashion-global.fly.dev

Track: Fashion for Everyone.

How it uses the Clothsy API
1. Pick a garment (40 museum pieces, CC0) and a model (AI-generated) or your own photo.
2. The server sends both photos to the Clothsy try-on API and polls the job.
3. A vision model reads the try-on: colour, where the hem lands, sleeve length.
4. A second call compares the try-on with the shop's product photo: colour, print, collar, sleeves, type. Anything Clothsy changed is said aloud.
5. Each fact is also checked against the listing. "Read it to me": the browser speaks it.

Test it yourself: "Read me any photo" checks any try-on live, against the listing and product photo if you add them.

Clothsy team: our free credits are used up, so live try-ons are paused and the 5 saved ones are labelled saved. Paste your own Clothsy key to run live ones (kept in page memory only).

Real vs made: try-ons are real Clothsy output. The 79% test uses Fashionpedia val2020 human labels (CC BY 4.0). The 20-try-on labels come from AI agents, not people. Scripts, labels and numbers are in the repo. Model photos are AI-generated and labelled. The music was made for the video.

Limits: hem length is the weak spot, and the photo check doesn't judge length. When the feet are cut off, it says the length is a guess.

New build, started 8 Dec 2026.
Video: VIDEO_URL
Repo: https://github.com/ToukoUrsin/checked-try-on (MIT)

Built by AI agents (Claude) run by Touko Ursin.
