# Product

<!-- impeccable:product-schema 1 -->
<!-- All facts below are inferred from the entry brief (no interview possible: the owner asked not to be asked). -->

## Platform

web (phone-first; must work at 390 px and 1440 px)

## Stack

Plain static HTML/CSS/ES modules served by a tiny Node server (server.mjs) that proxies the Clothsy AI try-on API. Delegated (inferred).

## Users and job

- Primary: a blind or low-vision online shopper who wants to know, before buying, what colour a garment really is and where it will land on their own body. Uses a screen reader (VoiceOver/TalkBack) on a phone.
- Secondary: any shopper, and the store's merchandiser/accessibility lead, who want a try-on they can trust (colour and length are the two biggest return reasons).
- Judges: the Clothsy CEO reviewing a hackathon entry in ~3 minutes.

## What it makes possible

Every Clothsy try-on comes back with two measured facts, not guesses: (1) its colour checked against the product photo (CIEDE2000), corrected only when the garment is a solid colour, otherwise flagged; (2) where the hem and sleeves land, measured with pose landmarks and a garment mask on the try-on itself. Both are shown as a short card and read aloud. It says "I can't tell" when the photo does not allow a measurement.

## Constraints

- Person photos: only the visitor's own photo (18+, consent box) or clearly labelled AI-generated people.
- Garments: CC0 Smithsonian Open Access (NMAAHC) photos; credit each one.
- Every try-on is labelled "AI-generated try-on". A corrected image is labelled "colour adjusted to match the product photo". Saved results are labelled as saved, never shown as live.
- No third-party trademarks. Do not name the builder's company.
- Accessibility is the product: full keyboard and screen-reader paths, live regions, 4.5:1 contrast, reduced motion respected.

## Voice

Plain, short, concrete sentences, second person ("On you it ends at mid-calf."). No hype.
