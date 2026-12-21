// Scores test (b) of PROTOCOL4.md. node eval3/score_colourtest.mjs <eval3 dir> <out json>
import fs from 'node:fs'; import path from 'node:path';
const [D, OUT] = process.argv.slice(2); const rd = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const key = rd('colourtest3_key.json'), L1 = rd('colourtest3_L1.json'), L2 = rd('colourtest3_L2.json'), measured = rd('colourtest3_measured.json');
const DEV = new Set(['p01_g01', 'p02_g04', 'p05_g22', 'p07_g32']); const G = ['right', 'partly', 'wrong', 'none'];
function score(ids) {
  const out = {};
  for (const m of ['old', 'new', 'measured']) {
    const z = () => Object.fromEntries(G.map(g => [g, 0])); const o = { L1: z(), L2: z(), agreed: z(), agreed_n: 0, disagreed: 0 };
    for (const id of ids) { const k = key[id]; const slot = 'ABC'.split('').find(s => k[s] === m); const a = L1[id][slot], b = L2[id][slot]; o.L1[a]++; o.L2[b]++; if (a === b) { o.agreed[a]++; o.agreed_n++; } else o.disagreed++; }
    o.right_by_both = o.agreed.right; out[m] = o;
  }
  return out;
}
const ids = Object.keys(key).sort(); const missing = ids.filter(id => !L1[id] || !L2[id]);
const res = { n: ids.length, missing, all: score(ids), without_dev: score(ids.filter(id => !DEV.has(key[id].id))), n_without_dev: ids.filter(id => !DEV.has(key[id].id)).length,
  measured_refused: Object.values(measured).filter(m => !m.ok).length, measured_refusal_codes: Object.values(measured).filter(m => !m.ok).map(m => m.code),
  items: ids.map(id => { const k = key[id]; const g = m => { const s = 'ABC'.split('').find(x => k[x] === m); return [L1[id][s], L2[id][s]]; }; return { id: k.id, measured_text: measured[k.id].text, old: g('old'), new: g('new'), measured: g('measured'), note_L1: L1[id].note, note_L2: L2[id].note }; }) };
fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
const { items, ...head } = res; console.log(JSON.stringify(head, null, 1));
