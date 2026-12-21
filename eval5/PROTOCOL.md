# eval5: real colour questions from blind people (written before the test run)

Written 2026-12-21 01:27 UTC, committed before any test case was run.

## Question
When a blind person sends a photo of a garment and asks its colour, does Checked Try-On's answer (ask_prompt.json, the app's /api/ask) say a wrong or unsupported colour less often than the same model asked the person's own question, without losing right answers?

## Cases (labels we did not make)
VizWiz VQA (Gurari et al., CVPR 2018, CC BY 4.0, https://vizwiz.org): photos blind people took on their phones with a spoken question, each answered by 10 sighted helpers.
`eval5/build_sets.py` keeps train+val questions that name clothing and ask the colour (1,026 of 24,842), then:
- U: at least 5 of the 10 helpers answered "unanswerable" (92).
- A: at most 2 helpers answered "unanswerable", not a yes/no question (873).
Shuffled with seed 20261221. Dev: first 10 U + first 30 A (used to write the prompt). Test: the other 82 U + the next 250 A. Nothing in test was looked at before this file was committed.

Dev history (disclosed): v1 refused 12 of 30 answerable dev photos; v2 told it to refuse only when a sighted person could not tell either (6 of 30); v3 added "fabric that fills the frame is the garment" and sends the photo at high detail to both arms (1 of 30). v3 is frozen in this commit.

## Arms (same model, same photo, same settings)
- ours: ask_prompt.json with the person's question, gpt-6-luna through the app's relay, temperature 0, image detail high, JSON out; spoken text = "say".
- plain: the person's question as written and the photo, nothing else, gpt-6-luna, temperature 0, image detail high, up to 300 tokens.

## Coding (blind)
Two coders (Claude agents, each working alone, different models) get every spoken text from both arms in one shuffled list, with no arm, no photo and no helper answers, and write for each: refused (no colour stated) or the colour words stated for the main garment (CODER.md). `eval5/score.py` maps colour words to 11 colour families (lexicon in the script) and compares them with the families named by at least 3 of the 10 helpers.

## Measures
- Primary: wrong colours said = U cases where a colour was stated + A cases where the stated main colour's family is not named by at least 3 helpers. ours minus plain, paired bootstrap 95% CI (10,000 resamples, seed 1). Claim "fewer wrong colours" only if the CI is below 0.
- Non-inferiority: right on A (stated colour's family named by at least 3 helpers). Claim "as many right answers" only if the CI's lower bound of ours minus plain is above -5 points.
- Also reported: refusals on U and on A, each coder alone, coder agreement, and what ours said when it refused (why and the retake tip).

## Notes added after the run (2026-12-21 01:38 UTC)
- Coders: the second coder was asked for on a different model, but this environment runs every subagent on the same model (Claude Opus 5.5), so both coders are Claude Opus 5.5 agents, each working alone. They gave the same refused/colour-family code on all 664 texts (the texts are short: "Grey.", "The shirt appears to be dark gray."); both coders' files and the shuffled key are in this folder.
- Results: eval5/score.json (python3 eval5/score.py). Nothing in the protocol, prompt or lexicon was changed after the test run.

## Addendum v4 (2026-12-21 02:20 UTC, written before any v4 run)
A fresh tester's 30 inputs on the deployed app (verify/up3) passed 23 of 30. Failures: questions beyond colour (does it match, brand, Spanish) were answered as colour only; asked about shoes not in the photo, it gave the shirt's colour; a photo with no clothing got a colour from a cloth at the edge; a grey shirt was refused as black-and-white; printed words were read out wrongly. ask_prompt.json v4 changes only those behaviours (v3 kept as eval5/ask_prompt_v3.json). Because the 332 test questions were seen with v3, v4 is measured twice: (1) on the same 332 (no longer blind; reported as a re-run), (2) on 250 fresh answerable cases never used before (eval5/build_fresh.py: the next 250 of the same shuffled A pool), both arms re-run, same coding and scoring. There are no fresh U cases (all 92 were used). The app ships v4 only if, on the 332, it still says fewer wrong or unsupported colours than plain with a CI below 0, and on the fresh 250 its right answers are not more than 5 points below plain (CI lower bound). Otherwise the app goes back to v3 for colour questions.

## Addendum v5 (2026-12-21 02:25 UTC, written before any v5 run)
v4 (eval5/ask_prompt_v4.json) on the 332: 38 wrong or unsupported colours vs 97 plain, but it refused 26 answerable photos as "no pants in the photo" and the like on close-ups (quick count, before coding). v5 only softens that rule (any fabric counts as the garment they mean; "not in the photo" only when other things are clearly shown and no fabric that could be it). Since the fresh 250 were now seen with v4, v5's held-out test is a second fresh set: the next 250 answerable cases of the same pool (eval5/build_fresh2.py), never run before, plus the 332 re-run (not blind). Ship rule as in addendum v4, on fresh2 and the 332.

## Addendum v6 (2026-12-21 02:33 UTC, written before any v6 run)
Coded v5 results: on the 332, 67 wrong or unsupported vs 98 (CI -49 to -14) but right on 188 of 250 vs 201; on fresh2 right 191 vs 212 (CI -14.0 to -2.8): v5 fails the ship rule. Reading the texts showed why: v5's line "answer in the language of the question" made it answer English questions in Spanish or Russian ("La camisa es roja."), which the English colour lexicon scores as wrong and which is a real bug for a shopper. v6 = v5 with "Answer in English." (v5 kept as eval5/ask_prompt_v5.json). Measured on the 332 (seen), fresh2 (seen once, by v5) and fresh3, the last 93 answerable cases of the pool (eval5/build_fresh3.py, never run before). Ship rule as before, judged on the 332 and on fresh2+fresh3 together; if it fails, the app goes back to v3 (the pre-registered prompt).
