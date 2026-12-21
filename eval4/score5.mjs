// eval4 step 4: score the frozen measured colour check against the two colour-only labellers (PROTOCOL5.md).
// node eval4/score5.mjs   reads eval4/{inventory.json,pack_key.json,labels_L1.json,labels_L2.json,measured5.json}; writes eval4/results5.json and eval4/RESULTS5.md
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const D = path.dirname(fileURLToPath(import.meta.url));
const rd = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const inv = rd('inventory.json').items, key = rd('pack_key.json'), L1 = rd('labels_L1.json'), L2 = rd('labels_L2.json'), MS = rd('measured5.json');
const idOf = Object.fromEntries(Object.entries(key).map(([id, h]) => [h, id]));
const ANS = ['same', 'slightly', 'different'];
for (const [n, L] of [['L1', L1], ['L2', L2]]) { const ids = Object.keys(L); if (ids.length !== inv.length || !Object.keys(key).every(i => L[i] && ANS.includes(L[i].answer))) throw new Error(n + ' labels incomplete or invalid'); }
function wilson(k, n) { if (!n) return null; const z = 1.959964, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [+((c - m) / d).toFixed(3), +((c + m) / d).toFixed(3)]; }
const rows = inv.map(it => { const id = idOf[it.sha256], m = MS.rows[it.sha256], a = L1[id].answer, b = L2[id].answer;
  return { n: it.n, id, set: it.set, source: it.source, tryon: it.tryon, shop: it.shop, person: it.person, L1: a, L2: b, L1_note: L1[id].note, L2_note: L2[id].note,
    changed_both: a === 'different' && b === 'different', changed_either: a === 'different' || b === 'different',
    measured: m.verdict, dE: m.dE, refusal: m.code, refusal_reason: m.reason, shop_main: m.shop.name || null, tryon_main: m.tryon.name || null, app_photo: m.app_photo ? { photo: m.app_photo.photo, measured: m.app_photo.verdict, dE: m.app_photo.dE, refusal: m.app_photo.code } : undefined }; });
const SETS = { eval2_A: r => r.set === 'eval2_A', eval2_B2C: r => r.set === 'eval2_B2C', catalogue: r => r.set === 'catalogue', other: r => r.set === 'other', fresher_catalogue_other: r => r.set === 'catalogue' || r.set === 'other', all: () => true };
function score(sub, truth) {
  const t = r => r[truth], conf = {}; for (const v of ['same', 'differs', 'refused']) conf[v] = { changed: sub.filter(r => r.measured === v && t(r)).length, not_changed: sub.filter(r => r.measured === v && !t(r)).length };
  const flagged = conf.differs.changed + conf.differs.not_changed, pos = sub.filter(t).length, posMeasured = sub.filter(r => t(r) && r.measured !== 'refused').length;
  return { n: sub.length, changed: pos, confusion: conf,
    precision: { k: conf.differs.changed, n: flagged, value: flagged ? +(conf.differs.changed / flagged).toFixed(3) : null, wilson95: wilson(conf.differs.changed, flagged) },
    recall: { k: conf.differs.changed, n: pos, value: pos ? +(conf.differs.changed / pos).toFixed(3) : null, wilson95: wilson(conf.differs.changed, pos), note: 'refusals count as not caught' },
    recall_measured: { k: conf.differs.changed, n: posMeasured, value: posMeasured ? +(conf.differs.changed / posMeasured).toFixed(3) : null, wilson95: wilson(conf.differs.changed, posMeasured) },
    false_alarms: { k: conf.differs.not_changed, n: sub.length - pos, of_measured_not_changed: sub.filter(r => !t(r) && r.measured !== 'refused').length } };
}
const results = {}; for (const [s, f] of Object.entries(SETS)) { const sub = rows.filter(f); results[s] = { both: score(sub, 'changed_both'), either: score(sub, 'changed_either'),
  slightly: { L1: sub.filter(r => r.L1 === 'slightly').length, L2: sub.filter(r => r.L2 === 'slightly').length, both: sub.filter(r => r.L1 === 'slightly' && r.L2 === 'slightly').length },
  different: { L1: sub.filter(r => r.L1 === 'different').length, L2: sub.filter(r => r.L2 === 'different').length, both: sub.filter(r => r.changed_both).length, either: sub.filter(r => r.changed_either).length },
  measured: { same: sub.filter(r => r.measured === 'same').length, differs: sub.filter(r => r.measured === 'differs').length, refused: sub.filter(r => r.measured === 'refused').length } }; }
const agree = {}; for (const a of ANS) { agree[a] = {}; for (const b of ANS) agree[a][b] = rows.filter(r => r.L1 === a && r.L2 === b).length; }
const exact = ANS.reduce((s, a) => s + agree[a][a], 0);
const listed = rows.filter(r => r.changed_either).map(r => ({ n: r.n, set: r.set, source: r.source, tryon: r.tryon, L1: r.L1, L2: r.L2, both: r.changed_both, measured: r.measured, dE: r.dE, refusal: r.refusal, shop_main: r.shop_main, tryon_main: r.tryon_main, L1_note: r.L1_note, L2_note: r.L2_note, app_photo: r.app_photo }));
const flaggedRows = rows.filter(r => r.measured === 'differs').map(r => ({ n: r.n, set: r.set, source: r.source, tryon: r.tryon, dE: r.dE, L1: r.L1, L2: r.L2, shop_main: r.shop_main, tryon_main: r.tryon_main }));
const out = { what: 'eval4: the frozen measured colour check (measure.js, CIEDE2000 threshold 10) against colour-only labels from two blind labellers, on every Clothsy try-on we hold with known inputs', protocol: 'eval4/PROTOCOL5.md', made_by: 'eval4/score5.mjs',
  code_sha256: MS.code_sha256, sameDE: MS.sameDE, n: rows.length, by_set: Object.fromEntries(Object.entries(SETS).map(([s, f]) => [s, rows.filter(f).length])), labeller_agreement: { table_L1_rows_L2_cols: agree, exact, n: rows.length },
  results, either_said_different: listed, measured_differs: flaggedRows, rows };
fs.writeFileSync(path.join(D, 'results5.json'), JSON.stringify(out, null, 1));
// RESULTS5.md: every number below is read from the results object above
const pct = (k, n) => n ? Math.round(100 * k / n) + '%' : 'n/a', ci = w => w ? '[' + Math.round(w[0] * 100) + '%, ' + Math.round(w[1] * 100) + '%]' : '';
const fr = (x) => x.n ? x.k + '/' + x.n + ' (' + pct(x.k, x.n) + ', 95% CI ' + ci(x.wilson95) + ')' : '0/0 (undefined)';
const NAMES = { eval2_A: 'eval2 A', eval2_B2C: 'eval2 B2/C', catalogue: 'catalogue', other: 'other', fresher_catalogue_other: 'catalogue + other (fresher)', all: 'all' };
let md = '# Results 5: does the measured colour check catch real colour changes? (eval4)\n\n';
md += 'Protocol: PROTOCOL5.md (written before labelling). Check frozen from eval3: measure.js sha256 ' + MS.code_sha256['public/js/measure.js'] + ', threshold CIEDE2000 ' + MS.sameDE + '. ';
md += rows.length + ' Clothsy try-ons with known inputs (' + Object.entries(out.by_set).filter(([s]) => !['all', 'fresher_catalogue_other'].includes(s)).map(([s, n]) => NAMES[s] + ' ' + n).join(', ') + '). Two blind AI labellers (Claude Opus), colour only.\n\n';
const A = results.all;
md += '## Headline\n\n';
md += '- Both labellers said "different" on ' + A.different.both + ' of ' + rows.length + ' try-ons; at least one did on ' + A.different.either + '. L1 said "different" ' + A.different.L1 + ' times, L2 ' + A.different.L2 + '.\n';
md += '- The check measured ' + A.measured.differs + ' as "differs", ' + A.measured.same + ' as "same" and refused ' + A.measured.refused + '.\n';
md += '- Truth = both say different: precision ' + fr(A.both.precision) + ', recall ' + fr(A.both.recall) + ' (refusals count as missed), recall among measured ' + fr(A.both.recall_measured) + '.\n';
md += '- Truth = either says different: precision ' + fr(A.either.precision) + ', recall ' + fr(A.either.recall) + ', recall among measured ' + fr(A.either.recall_measured) + '.\n';
md += '- "Slightly different": L1 ' + A.slightly.L1 + ', L2 ' + A.slightly.L2 + ', both ' + A.slightly.both + '.\n\n';
md += '## Per set\n\n| set | n | measured same / differs / refused | changed (both) | changed (either) | precision (both) | recall (both) | precision (either) | recall (either) |\n|---|---|---|---|---|---|---|---|---|\n';
for (const s of Object.keys(SETS)) { const R = results[s]; md += '| ' + NAMES[s] + ' | ' + R.both.n + ' | ' + R.measured.same + ' / ' + R.measured.differs + ' / ' + R.measured.refused + ' | ' + R.both.changed + ' | ' + R.either.changed + ' | ' + fr(R.both.precision) + ' | ' + fr(R.both.recall) + ' | ' + fr(R.either.precision) + ' | ' + fr(R.either.recall) + ' |\n'; }
md += '\n## Confusion, all ' + rows.length + '\n\n| measured | changed (both) | not changed (both) | changed (either) | not changed (either) |\n|---|---|---|---|---|\n';
for (const v of ['same', 'differs', 'refused']) md += '| ' + v + ' | ' + A.both.confusion[v].changed + ' | ' + A.both.confusion[v].not_changed + ' | ' + A.either.confusion[v].changed + ' | ' + A.either.confusion[v].not_changed + ' |\n';
md += '\n## Every try-on either labeller called "different"\n\n| # | set | try-on | L1 | L2 | measured | dE | shop main / try-on main (measured names) |\n|---|---|---|---|---|---|---|---|\n';
for (const r of listed) md += '| ' + r.n + ' | ' + NAMES[r.set] + ' | ' + r.tryon + ' | ' + r.L1 + ' | ' + r.L2 + ' | ' + r.measured + (r.refusal ? ' (' + r.refusal + ')' : '') + ' | ' + (r.dE ?? '') + ' | ' + (r.shop_main || '-') + ' / ' + (r.tryon_main || '-') + ' |\n';
md += '\nLabellers\' notes for these: ' + listed.map(r => '#' + r.n + ' L1 "' + r.L1_note + '", L2 "' + r.L2_note + '"').join('; ') + '.\n';
md += '\n## Every try-on the check measured as "differs"\n\n| # | set | try-on | dE | L1 | L2 |\n|---|---|---|---|---|---|\n';
for (const r of flaggedRows) md += '| ' + r.n + ' | ' + NAMES[r.set] + ' | ' + r.tryon + ' | ' + r.dE + ' | ' + r.L1 + ' | ' + r.L2 + ' |\n';
const cat = rows.filter(r => r.app_photo);
md += '\n## Secondary: catalogue try-ons against the shop photo the app shows\n\n' + cat.map(r => '- ' + r.source + ': ' + r.app_photo.measured + (r.app_photo.dE != null ? ' (dE ' + r.app_photo.dE + ')' : r.app_photo.refusal ? ' (' + r.app_photo.refusal + ')' : '') + ' vs ' + r.measured + (r.dE != null ? ' (dE ' + r.dE + ')' : '') + ' against the photo Clothsy received').join('\n') + '\n';
md += '\n## Labeller agreement\n\nExact agreement ' + exact + '/' + rows.length + '. Rows L1, columns L2 (same / slightly / different):\n\n' + ANS.map(a => '- L1 ' + a + ': ' + ANS.map(b => agree[a][b]).join(' / ')).join('\n') + '\n';
md += '\n## Caveats\n\n- The eval2 images were already looked at in eval3 (the threshold was chosen on the 30 eval2 A images), so the eval2 sets are not a fresh test of the threshold; the catalogue and other sets are fresher but small (' + out.by_set.fresher_catalogue_other + ' pairs).\n- The labellers are AI agents, not shoppers. Intervals are Wilson 95%.\n- Refusals are the check declining to make a colour claim; they are counted as not caught in recall.\n';
fs.writeFileSync(path.join(D, 'RESULTS5.md'), md);
console.log(JSON.stringify({ all: results.all, fresher: results.fresher_catalogue_other.both }, null, 1));
