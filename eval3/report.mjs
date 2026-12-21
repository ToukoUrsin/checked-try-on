// Builds results4.json and RESULTS4.md from the scored files. node eval3/report.mjs [eval3 dir] [re-made colourtest dir, default /tmp/colourtest3]
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { REPO } from './lib.mjs';
const D = process.argv[2] || path.join(REPO, 'eval3'), CT = process.argv[3] || '/tmp/colourtest3'; const rd = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const ag = rd('agreement_scores.json'), ct = rd('colourtest3_scores.json');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(REPO, f))).digest('hex');
const hashes = { 'public/js/measure.js': sha('public/js/measure.js'), 'public/js/iscc-nbs.json': sha('public/js/iscc-nbs.json') };
const proto = fs.readFileSync(path.join(D, 'PROTOCOL4.md'), 'utf8'), [main, addendum = ''] = proto.split(/\n## Addendum/);
const frozen = Object.entries(hashes).every(([f, h]) => main.includes(h + '  ' + f)), rerunHash = Object.entries(hashes).every(([f, h]) => addendum.includes(h + '  ' + f));
const addDate = (/^, (\d{4}-\d\d-\d\d)/.exec(addendum) || [])[1] || null;
// the re-run against the first run: every row equal except the time it took
const noMs = f => JSON.stringify(JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), (k, v) => k === 'tryon_ms' ? undefined : v);
const rowsSame = fs.existsSync(path.join(D, 'agreement_rows_run1.json')) ? noMs('agreement_rows_run1.json') === noMs('agreement_rows.json') : null;
const same = f => fs.existsSync(path.join(CT, f)) ? fs.readFileSync(path.join(CT, f)).equals(fs.readFileSync(path.join(D, f))) : null;
const ctSame = same('colourtest3_measured.json') && same('colourtest3_key.json');
const rerun = addendum ? { date: addDate, hashes_match_addendum: rerunHash, rows_equal_to_first_run_except_time: rowsSame, colourtest_descriptions_and_key_identical: ctSame, first_run_ms_median: (() => { const r = JSON.parse(fs.readFileSync(path.join(D, 'agreement_rows_run1.json'), 'utf8')).rows.map(x => x.tryon_ms).sort((a, b) => a - b); return r[r.length >> 1]; })() } : null;
const results = { protocol: 'PROTOCOL4.md', method_files_unchanged_since_protocol: frozen, hashes, rerun, agreement: ag, naming: ct };
fs.writeFileSync(path.join(D, 'results4.json'), JSON.stringify(results, null, 1));
const P = x => x == null ? 'n/a' : (Math.round(x * 1000) / 10) + '%', CI = c => c[0] == null ? '' : ' (' + P(c[0]) + '-' + P(c[1]) + ')';
const fa = (b, T) => { const x = b.by_T[T]; return x.false_alarms + '/' + b.measured + ' = ' + P(x.of_measured) + CI(x.ci95_measured); };
const T = ag.chosen_T, rows = ag.rows;
let md = '# Measured colour test (protocol 4), ' + new Date().toISOString().slice(0, 10) + '\n\n';
md += 'Protocol: PROTOCOL4.md, written before anything beyond 4 development try-ons was measured. Method files unchanged since the protocol (sha256 match): ' + (frozen ? 'yes' : rerun && rerunHash ? 'no; re-run on ' + rerun.date + ' with the files recorded in the protocol\'s addendum (sha256 match), see the end' : 'NO') + '. Scripts: run_agreement.mjs, score_agreement.mjs, make_colourtest.mjs, score_colourtest.mjs, report.mjs; unit tests: test_measure.mjs. Every step of the measurement runs in public/js/measure.js, the file the app runs in the browser; the eval only decodes the JPEGs with PIL.\n\n';
md += '## (a) Does the try-on keep the shop photo\'s colour? 51 labelled Clothsy try-ons\n\n';
md += 'No try-on had a colour change marked by both labellers, so every "colour differs" here is a false alarm. dE = CIEDE2000 between the main colour measured on the shop photo and on the try-on.\n\n';
md += '| threshold | A (30, selection set) | B2 + C (21, held out) | all 51 |\n|---|---|---|---|\n';
for (const t of [5, 8, 10, 12]) md += '| ' + t + ' | ' + fa(ag.A, t) + ' | ' + fa(ag.heldout_B2_C, t) + ' | ' + fa(ag.all, t) + ' |\n';
md += '\nShares are false alarms among measured images, Wilson 95% intervals. Refused (no colour claim made): A ' + ag.A.refused + '/30, B2 + C ' + ag.heldout_B2_C.refused + '/21, all ' + ag.all.refused + '/51 = ' + P(ag.all.refusal_share) + CI(ag.all.refusal_ci95) + '. Reasons: ' + Object.entries(ag.all.refusal_codes).map(([k, v]) => v + ' ' + ({ shop_shop_small: 'shop photo garment not separable from its background', tryon_no_dominant: 'no single main colour in the try-on' }[k] || k)).join(', ') + '.\n\n';
md += '**Chosen threshold: ' + T + '** (' + (ag.rule_met ? 'rule met: smallest threshold with at most 10% false alarms on the measured A images' : 'no threshold met the 10% bar; 12 used') + '). A: ' + fa(ag.A, T) + '. Held out B2 + C: ' + fa(ag.heldout_B2_C, T) + '. All 51: ' + fa(ag.all, T) + '.\n\n';
md += 'False alarms at ' + T + ': ' + rows.filter(r => r.dE != null && r.dE >= T).map(r => r.id + ' (dE ' + r.dE + ': shop ' + r.shop + ', try-on ' + r.tryon + ')').join('; ') + '. Near the line (' + (T - 2) + ' to ' + T + '): ' + rows.filter(r => r.dE != null && r.dE >= T - 2 && r.dE < T).map(r => r.id + ' ' + r.dE).join(', ') + '.\n\n';
md += 'Median dE ' + ag.all.dE_median + ', largest ' + ag.all.dE_max + '. p07_g24_A (colour change marked by one labeller only): ' + (ag.p07_g24_A.dE != null ? 'dE ' + ag.p07_g24_A.dE : 'refused, ' + ag.p07_g24_A.refusal) + '.\n\n';
md += 'Without the 4 development try-ons: A at ' + T + ': ' + fa(ag.A_without_dev, T) + '; all: ' + fa(ag.all_without_dev, T) + '.\n\n';
md += 'Time: median ' + ag.tryon_ms_median + ' ms to measure one try-on in Node on one CPU core.\n\n';
md += '### Sensitivity check (SYNTHETIC, not real try-ons)\n\nThe try-on garment pixels were hue-rotated in CIELAB (lightness and chroma kept), then measured again with the same code. Caught = measured and dE >= ' + T + '.\n\n| hue turn | caught, all measured pairs | caught, colourful garments (shop chroma >= 15) |\n|---|---|---|\n';
for (const [deg, b] of Object.entries(ag.synthetic.by_angle)) md += '| ' + deg + ' degrees | ' + b.caught + '/' + b.of + ' = ' + P(b.share) + CI(b.ci95) + ' | ' + b.chromatic_caught + '/' + b.chromatic_of + ' = ' + P(b.chromatic_share) + CI(b.chromatic_ci95) + ' |\n';
md += '\nA hue turn hardly changes a black, grey or white garment, so most misses are those (' + (ag.synthetic.n - ag.synthetic.n_chromatic) + ' of the ' + ag.synthetic.n + ' pairs have shop chroma under 15). Refusals after the turn count as misses (' + Object.values(ag.synthetic.by_angle).map(b => b.refused).join(' / ') + ' at 20 / 40 / 60 degrees).\n\n';
md += '## (b) Colour naming, graded blind by two fresh labellers (35 saved try-ons)\n\nEach item had three descriptions in a random order (A/B/C): old = the first AI read, new = the AI colour read the app uses today, measured = ISCC-NBS name of the measured main colour plus other colours with shares. Same garment words for all three.\n\n| method | right, both labellers | L1 right / partly / wrong / none | L2 right / partly / wrong / none | both agree: right / partly / wrong / none |\n|---|---|---|---|---|\n';
const g4 = o => ['right', 'partly', 'wrong', 'none'].map(k => o[k]).join(' / ');
for (const m of ['old', 'new', 'measured']) { const o = ct.all[m]; md += '| ' + m + ' | ' + o.right_by_both + '/' + ct.n + ' | ' + g4(o.L1) + ' | ' + g4(o.L2) + ' | ' + g4(o.agreed) + ' |\n'; }
md += '\nWithout the 4 development items (' + ct.n_without_dev + '): right by both, old ' + ct.without_dev.old.right_by_both + ', new ' + ct.without_dev.new.right_by_both + ', measured ' + ct.without_dev.measured.right_by_both + '.\n\n';
md += 'Measured, not right: ' + ct.items.filter(x => x.measured.some(g => g !== 'right')).map(x => x.id + ' (' + x.measured.join('/') + '): "' + x.measured_text + '"').join('; ') + '.\n\n';
md += '## What this means\n\n';
md += '- As a same/different colour check, the measurement at ' + T + ' raised ' + ag.chosen.all.false_alarms + ' false alarm' + (ag.chosen.all.false_alarms === 1 ? '' : 's') + ' in ' + ag.all.measured + ' measured try-ons and refused ' + ag.all.refused + ' of 51, most of them pale garments on a pale shop background. There were no real colour changes in this set, so how many real changes it catches is only known from the synthetic hue turns above.\n';
md += '- As a colour name, the ISCC-NBS name was graded right by both labellers on ' + ct.all.measured.right_by_both + ' of ' + ct.n + ', the AI colour read on ' + ct.all.new.right_by_both + ' and the first AI read on ' + ct.all.old.right_by_both + '. The measured name is the weaker describer; its strength is same pictures, same answer, and it refuses instead of guessing.\n';
md += '- Limits: the held-out B2 and C images are the same garments and people as the A images; no real colour change was available to test catches; the hue turn is synthetic; a single main colour is a poor summary of a print.\n';
if (rerun) {
  md += '\n## Re-run, ' + rerun.date + ', after wording and determinism fixes\n\n';
  md += 'public/js/measure.js changed after the tests: a wording fix in one refusal reason, and each result now carries a fingerprint of its input pictures and the garment masks (protocol addendum). No measuring step changed. Re-run from the repo (eval2/out, eval2/listing) with sha256 ' + hashes['public/js/measure.js'].slice(0, 8) + '…' + hashes['public/js/measure.js'].slice(-5) + ' (matches the addendum: ' + (rerunHash ? 'yes' : 'NO') + ').\n\n';
  md += '- Test (a): every row equal to the first run except the time taken: ' + (rowsSame ? 'yes' : rowsSame === false ? 'NO' : 'not checked') + '. The numbers above are the re-run\'s; the median time to measure one try-on was ' + rerun.first_run_ms_median + ' ms in the first run and ' + ag.tryon_ms_median + ' ms in the re-run (it depends on the machine\'s load).\n';
  md += '- Test (b): the re-made measured descriptions and the blind key are byte-identical to the graded ones: ' + (ctSame ? 'yes' : ctSame === false ? 'NO' : 'not checked') + ', so the blind grades stand.\n';
}
fs.writeFileSync(path.join(D, 'RESULTS4.md'), md); console.log(md);
