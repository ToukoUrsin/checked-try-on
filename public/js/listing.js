// Checked Try-On: the listing's words (colour, sleeves, length) against the AI's read of a picture. No AI here, no DOM:
// the app and the shop button (embed.js) both use this file.
// sleeve classes, coarse: the listing gives one word, the read-out one of seven phrases
const SLV_CLASS = { 'sleeveless': 0, 'short sleeves': 1, 'short sleeves that end just above your elbow': 1, 'sleeves that end at your elbow': 2, 'three-quarter sleeves that end on your forearm': 3, 'long sleeves that reach your wrist': 4, 'long sleeves that run over your hands': 4 };
const LIST_CLASS = { none: 0, short: 1, elbow: 2, 'three-quarter': 3, long: 4 };
const LIST_WORDS = { none: 'no sleeves', short: 'short sleeves', elbow: 'elbow-length sleeves', 'three-quarter': 'three-quarter sleeves', long: 'long sleeves' };
export function sleeveVsListing(rd, g) {
  if (!g || !rd.sleeve || !(g.sleeve in LIST_CLASS)) return null;
  const a = SLV_CLASS[rd.sleeve], b = LIST_CLASS[g.sleeve];
  return { agree: a === b || (a > 0 && b > 0 && Math.abs(a - b) === 1), listing: LIST_WORDS[g.sleeve] };
}
export const FAM = { red: 'red', burgundy: 'red', maroon: 'red', crimson: 'red', wine: 'red', scarlet: 'red', ruby: 'red', cherry: 'red', brick: 'red', oxblood: 'red', rust: 'red orange', pink: 'pink', rose: 'pink', blush: 'pink', magenta: 'pink purple', fuchsia: 'pink purple', coral: 'pink orange', salmon: 'pink orange', orange: 'orange', peach: 'orange pink light', apricot: 'orange', champagne: 'light yellow', yellow: 'yellow', mustard: 'yellow', gold: 'yellow', golden: 'yellow', green: 'green', olive: 'green', mint: 'green', sage: 'green', emerald: 'green', teal: 'green blue', turquoise: 'blue green', aqua: 'blue green', blue: 'blue', navy: 'blue', cobalt: 'blue', denim: 'blue', cornflower: 'blue', sky: 'blue', indigo: 'blue purple', purple: 'purple', lilac: 'purple', lavender: 'purple', violet: 'purple', plum: 'purple', mauve: 'purple pink', brown: 'brown', tan: 'brown', camel: 'brown', taupe: 'brown grey', chocolate: 'brown', khaki: 'brown green', beige: 'brown light', white: 'light', ivory: 'light', cream: 'light', ecru: 'light', 'off-white': 'light', silver: 'grey light', grey: 'grey', gray: 'grey', charcoal: 'grey black', black: 'black' };
export const famsOf = s => new Set(String(s || '').toLowerCase().split(/[^a-z-]+/).flatMap(w => (FAM[w] || '').split(' ').filter(Boolean)));
export const isPrint = s => /print|stripe|dots|floral|check| with | on /.test(s);
// "A with B": A is the ground colour; "A on B": either; a print with no such words ("brick red print"): any colour the AI names
export function colourVsListing(rd, g) {
  if (!g || !g.colour_name) return null; const base = rd.colour || rd.say; if (!base) return null;
  const L = g.colour_name.replace(/ \(print\)/, ''), print = isPrint(g.colour_name); let want, have = famsOf(base);
  if (/ on /.test(L)) want = famsOf(L); else if (/ with /.test(L)) want = famsOf(L.split(/ with /)[0]); else if (print) { want = famsOf(L); have = new Set([...have, ...famsOf(rd.say)]); } else want = famsOf(L);
  if (!want.size || !have.size) return null;
  // the colour read says whether there is a print; a listing print on a plain garment is a mismatch too
  const plain = print && rd.say != null && !rd.print; return { agree: !plain && [...have].some(x => want.has(x)), plain, listing: g.colour_name, print };
}
// a pasted listing (or a catalogue title): colour, sleeve and length words, no AI
export const HEM_I = ['above your waist (cropped)', 'at your hips', 'at the top of your thighs', 'at mid-thigh', 'just above your knee', 'at your knee', 'just below your knee', 'at mid-calf', 'at your lower calf', 'at your ankle', 'to the floor'];
const LEN = [[/\bmini\b/, 'mini', [2, 4]], [/knee[- ]length|\bknee\b/, 'knee-length', [4, 6]], [/\bmidi\b|tea[- ]length|calf[- ]length/, 'midi', [6, 8]], [/\bmaxi\b|ankle[- ]length|floor[- ]length|full[- ]length|\bgown\b/, 'maxi', [9, 10]]];
export function lengthOf(text) { const t = String(text || '').toLowerCase(); for (const [re, word, range] of LEN) if (re.test(t)) return { word, range }; return null; }
export function parseListing(text) {
  const t = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim(); if (!t) return null;
  const cols = []; let run = []; for (const w of t.split(/[^a-z-]+/)) { if (FAM[w]) run.push(w); else { if (run.length) cols.push(run.join(' ')); run = []; } } if (run.length) cols.push(run.join(' '));
  const print = /print|floral|stripe|dots|check|plaid|pattern/.test(t);
  // sleeve words written out beat what a garment type implies ("tank top with long sleeves" -> long)
  const sleeve = /sleeveless|strapless|spaghetti/.test(t) ? 'none' : /three[- ]quarter|3\/4/.test(t) ? 'three-quarter' : /elbow/.test(t) ? 'elbow' : /long[- ]sleeve/.test(t) ? 'long' : /short[- ]sleeve|cap[- ]sleeve/.test(t) ? 'short' : /\bcami|tank|halter/.test(t) ? 'none' : /t-shirt|\btee\b/.test(t) ? 'short' : null;
  return { colour_name: cols.length ? [...new Set(cols)].slice(0, 3).join(' and ') + (print && cols.length ? ' (print)' : '') : null, sleeve, len: lengthOf(t), pasted: true };
}
export function hemVsListing(rd, g) { const L = g && (g.len || lengthOf(g.title)); const i = HEM_I.indexOf(rd.hem); if (!L || i < 0) return null; return { agree: i >= L.range[0] && i <= L.range[1], listing: L.word }; }
