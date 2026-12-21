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
// ---------- colour words ----------
// Each colour word has hue groups (h) and, for some, a lightness (l: dark, mid, light; none = any). Two colour phrases match when
// they share a hue group and their lightness is not dark against light. Lighting shifts inside a family still match
// (cream/ivory, burgundy/dark red, lilac/light purple, charcoal/black); neighbouring families do not (teal/navy, lilac/pink, black/navy).
const C = (h, l = null) => ({ h: h.split(' '), l });
export const FAM = {
  black: C('black', 'dark'), jet: C('black', 'dark'), ebony: C('black', 'dark'), charcoal: C('grey black', 'dark'), graphite: C('grey black', 'dark'),
  grey: C('grey'), gray: C('grey'), slate: C('grey blue'), pewter: C('grey'), silver: C('grey white', 'light'),
  white: C('white', 'light'), 'off-white': C('white beige', 'light'), ivory: C('white beige', 'light'), cream: C('white beige', 'light'), ecru: C('white beige', 'light'), oatmeal: C('white beige', 'light'), champagne: C('white beige yellow', 'light'),
  beige: C('beige', 'light'), sand: C('beige'), stone: C('beige grey'), nude: C('beige pink'), taupe: C('beige grey brown'), khaki: C('beige green'), tan: C('beige brown'), camel: C('beige brown'),
  brown: C('brown'), chocolate: C('brown', 'dark'), coffee: C('brown', 'dark'), mocha: C('brown'), chestnut: C('brown red'), cognac: C('brown orange'),
  rust: C('orange red brown'), terracotta: C('orange red brown'), copper: C('orange brown'), brick: C('red orange brown'),
  red: C('red'), scarlet: C('red'), cherry: C('red'), crimson: C('red'), ruby: C('red'), burgundy: C('red wine', 'dark'), maroon: C('red wine brown', 'dark'), wine: C('red wine', 'dark'), oxblood: C('red wine', 'dark'), claret: C('red wine', 'dark'),
  pink: C('pink'), rose: C('pink'), blush: C('pink', 'light'), fuchsia: C('pink purple'), magenta: C('pink purple'), coral: C('pink orange'), salmon: C('pink orange'), peach: C('orange pink', 'light'), apricot: C('orange', 'light'),
  orange: C('orange'), tangerine: C('orange'),
  yellow: C('yellow'), lemon: C('yellow', 'light'), mustard: C('yellow brown'), ochre: C('yellow brown'), gold: C('yellow beige'), golden: C('yellow beige'),
  green: C('green'), emerald: C('green'), forest: C('green', 'dark'), olive: C('green brown'), sage: C('green grey'), mint: C('green', 'light'), lime: C('green yellow'), jade: C('green teal'),
  teal: C('teal'), turquoise: C('teal'), aqua: C('teal', 'light'), cyan: C('teal'), petrol: C('teal', 'dark'), 'blue-green': C('teal'), 'green-blue': C('teal'),
  blue: C('blue'), navy: C('blue', 'dark'), cobalt: C('blue'), denim: C('blue'), cornflower: C('blue'), sapphire: C('blue'), sky: C('blue', 'light'), powder: C('blue', 'light'), indigo: C('blue purple', 'dark'), periwinkle: C('blue purple', 'light'),
  purple: C('purple'), violet: C('purple'), grape: C('purple'), plum: C('purple wine', 'dark'), aubergine: C('purple wine', 'dark'), eggplant: C('purple wine', 'dark'), lilac: C('purple', 'light'), lavender: C('purple', 'light'), mauve: C('purple pink'), orchid: C('purple pink')
};
// a lightness word counts only right before a colour word ("light purple", "dark grey")
const MOD = { light: 'light', pale: 'light', pastel: 'light', baby: 'light', dark: 'dark', deep: 'dark', bright: 'mid', vivid: 'mid', mid: 'mid', medium: 'mid', hot: 'mid' };
const wordsOf = s => String(s || '').toLowerCase().split(/[^a-z-]+/).flatMap(w => FAM[w] || MOD[w] || !w.includes('-') ? [w] : w.split('-'));
// "navy blue with pink stripes" -> [{h: blue, l: dark}, {h: pink}]: runs of colour words, each run one phrase
export function phrasesOf(s) {
  const out = []; let run = null, mod = null;
  const end = () => { if (run) { if (mod) run.l = mod; out.push(run); } run = null; mod = null; };
  for (const w of wordsOf(s)) {
    if (MOD[w] && !run) { mod = MOD[w]; continue; }
    const c = FAM[w]; if (!c) { end(); continue; }
    if (!run) run = { h: new Set(), l: null, ls: new Set(), words: [] };
    c.h.forEach(x => run.h.add(x)); if (c.l) run.ls.add(c.l); run.words.push(w);
    run.l = run.ls.size === 1 ? [...run.ls][0] : null;
    // dark grey reads as near-black, light grey as near-white
    if (w === 'grey' || w === 'gray') { if (mod === 'dark') run.h.add('black'); if (mod === 'light') run.h.add('white'); }
  }
  end(); return out.map(({ h, l, words }) => ({ h, l, words }));
}
const okLight = (a, b) => !(a && b && ((a === 'dark' && b === 'light') || (a === 'light' && b === 'dark')));
export const phrasesMatch = (want, have) => want.some(w => have.some(h => [...w.h].some(x => h.h.has(x)) && okLight(w.l, h.l)));
export const coloursMatch = (a, b) => phrasesMatch(phrasesOf(a), phrasesOf(b));
export const famsOf = s => new Set(phrasesOf(s).flatMap(p => [...p.h]));
export const isPrint = s => /print|stripe|dots|floral|check| with | on /.test(s);
// "A with B": A is the ground colour; "A on B": either; a print with no such words ("brick red print"): any colour the AI names.
// A clear colour clash is a colour mismatch (colourAgree false); a print listing on a plain garment of the right colour is a print mismatch (plain).
export function colourVsListing(rd, g) {
  if (!g || !g.colour_name) return null; const base = rd.colour || rd.say; if (!base) return null;
  const L = g.colour_name.replace(/ \(print\)/, ''), print = isPrint(g.colour_name); let want, have = phrasesOf(base);
  if (/ on /.test(L)) want = phrasesOf(L); else if (/ with /.test(L)) want = phrasesOf(L.split(/ with /)[0]); else if (print) { want = phrasesOf(L); have = [...have, ...phrasesOf(rd.say)]; } else want = phrasesOf(L);
  if (!want.length || !have.length) return null;
  const colourAgree = phrasesMatch(want, have);
  // the colour read says whether there is a print
  const plain = colourAgree && print && rd.say != null && !rd.print;
  return { agree: colourAgree && !plain, colourAgree, plain, listing: g.colour_name, print };
}
// a pasted listing (or a catalogue title): colour, sleeve and length words, no AI
export const HEM_I = ['above your waist (cropped)', 'at your hips', 'at the top of your thighs', 'at mid-thigh', 'just above your knee', 'at your knee', 'just below your knee', 'at mid-calf', 'at your lower calf', 'at your ankle', 'to the floor'];
const LEN = [[/\bmini\b/, 'mini', [2, 4]], [/knee[- ]length|\bknee\b/, 'knee-length', [4, 6]], [/\bmidi\b|tea[- ]length|calf[- ]length/, 'midi', [6, 8]], [/\bmaxi\b|ankle[- ]length|floor[- ]length|full[- ]length|\bgown\b/, 'maxi', [9, 10]]];
export function lengthOf(text) { const t = String(text || '').toLowerCase(); for (const [re, word, range] of LEN) if (re.test(t)) return { word, range }; return null; }
const colsOf = t => { const cols = []; let run = [], mod = ''; for (const w of wordsOf(t)) { if (FAM[w]) run.push(w); else { if (run.length) cols.push((mod ? mod + ' ' : '') + run.join(' ')); run = []; mod = MOD[w] ? w : ''; } } if (run.length) cols.push((mod ? mod + ' ' : '') + run.join(' ')); return [...new Set(cols)]; };
export function parseListing(text) {
  const t = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim(); if (!t) return null;
  const cols = colsOf(t);
  const print = /print|floral|stripe|dots|check|plaid|pattern/.test(t);
  // sleeve words written out beat what a garment type implies ("tank top with long sleeves" -> long)
  const sleeve = /sleeveless|strapless|spaghetti/.test(t) ? 'none' : /three[- ]quarter|3\/4/.test(t) ? 'three-quarter' : /elbow/.test(t) ? 'elbow' : /long[- ]sleeve/.test(t) ? 'long' : /short[- ]sleeve|cap[- ]sleeve/.test(t) ? 'short' : /\bcami|tank|halter/.test(t) ? 'none' : /t-shirt|\btee\b/.test(t) ? 'short' : null;
  const type = (TYPE_RE.exec(t) || [])[1] || null;
  // every listed colour is kept: "yellow blouse with green and blue stripes" -> "yellow with green and blue stripes" (ground colour first)
  let colour_name = cols.length ? cols.join(' and ') + (print ? ' (print)' : '') : null;
  const wi = t.indexOf(' with '), pw = wi > 0 ? /\b(stripes?|polka dots|dots|florals?|flowers|checks?|plaid|print|pattern)\b/.exec(t.slice(wi + 6)) : null;
  if (print && pw) { const gc = colsOf(t.slice(0, wi)), pc = colsOf(t.slice(wi + 6)); if (gc.length && pc.length) colour_name = gc.join(' and ') + ' with ' + pc.join(' and ') + ' ' + pw[1]; }
  return { colour_name, sleeve, len: lengthOf(t), type, pasted: true };
}
export function hemVsListing(rd, g) { const L = g && (g.len || lengthOf(g.title)); const i = HEM_I.indexOf(rd.hem); if (!L || i < 0) return null; return { agree: i >= L.range[0] && i <= L.range[1], listing: L.word }; }

// ---------- garment type ----------
const TYPE_RE = /\b(dress|gown|skirt|trousers|pants|shorts|jeans|leggings|culottes|jumpsuit|blouse|shirt|t-shirt|tee|top|jacket|coat|blazer|cardigan|sweater|jumper|hoodie|cami|tank)\b/;
const BOTTOM_RE = /\b(skirts?|trousers|pants|shorts|jeans|leggings|culottes|joggers)\b/i;
// skirts, trousers, shorts: the picture's sleeves are the model's own top, so sleeves are not read or compared
export function isBottom(g, rd) { const t = g && (g.garment_type || g.type); return t ? BOTTOM_RE.test(t) : BOTTOM_RE.test((rd && rd.garment) || ''); }
// the garment name without sleeve or length words: the Sleeves and Length lines say those, so the name can't contradict them
export const gname = s => String(s || '').replace(/\b(long|short|half|cap|three[- ]quarter|3\/4|elbow)[- ]sleeved?\b|\bsleeveless\b|\b(knee|ankle|floor|calf|tea|hip|thigh|full|mid[- ]calf)[- ]length\b|\b(midi|maxi|mini|cropped)\b/gi, '').replace(/\s+/g, ' ').replace(/^[\s,-]+|[\s,-]+$/g, '').trim();
// what to call it aloud: the AI's garment words, unless a catalogue garment's own type says otherwise (a skirt the AI called a tank top)
export function nameOf(rd, g) { const gn = gname(rd && rd.garment); if (g && g.garment_type && !g.pasted) return gn && new RegExp('\\b' + g.garment_type + 's?\\b', 'i').test(gn) ? gn : g.garment_type; return gn; }

// ---------- the AI's shape notes against the shop photo (print, collar, sleeves, type): described, never checked ----------
export const FW = { colour: 'colour', pattern: 'print or surface', collar: 'collar', sleeves: 'sleeves', length: 'length', type: 'garment type' };
export const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
export const shapeChanges = (c, bottom = false) => c && c.changed ? c.changed.filter(x => x.field !== 'colour' && !(bottom && (x.field === 'sleeves' || x.field === 'collar'))) : [];
// the AI's comparison says the try-on may be a different garment altogether: the loudest warning, said first
export const differentGarment = (c, bottom = false) => { const ch = shapeChanges(c, bottom); return ch.some(x => x.field === 'type') || ch.length >= 4; };
export function shapeWords(c, bottom = false, src = 'the shop photo') {
  if (!c) return 'the AI could not compare it with ' + src;
  const ch = shapeChanges(c, bottom), head = 'the AI\'s shape notes are not checked: it ';
  if (ch.some(x => x.field === 'type') || ch.length >= 4) return head + 'says this may be a different garment';
  if (!ch.length) return head + 'saw no difference in ' + (bottom ? 'the print' : 'print, collar or sleeves');
  return head + 'says the ' + andList(ch.map(x => FW[x.field] || x.field)) + ' may differ';
}
// a measured colour this dark or light is near black or white whatever its hue (CIELAB L and chroma)
export const lightnessWord = lab => { if (!lab) return ''; const c = Math.hypot(lab[1], lab[2]); return lab[0] < 22 && c < 12 ? 'very dark' : lab[0] >= 88 && c < 12 ? 'very light' : ''; };

// ---------- the try-on picture's alt text (WCAG 1.1.1): one short checked sentence ----------
// "Clothsy try-on: burgundy dress, ends just above the knee, short sleeves; colour matches the shop photo (measured)"
// o: name, measured ({ok, same} from measure.js compareMain, or null), src (what the shop's photo is called)
export const ALT_READING = 'Clothsy try-on, reading it';
export function altText(rd, g, o = {}) {
  if (!rd) return ALT_READING;
  const the = s => String(s || '').replace(/\byour\b/g, 'the').replace(/\.$/, '').trim();
  const bottom = isBottom(g, rd), name = o.name != null ? o.name : nameOf(rd, g), m = o.measured, src = o.src || 'the shop photo';
  const col = rd.bw ? '' : low(rd.colour || ''), pr = rd.bw || !rd.print ? '' : low(rd.print);
  const what = [col, name || 'garment'].filter(Boolean).join(' ') + (pr ? ' with ' + pr : '');
  const parts = [what, rd.hem ? the(ends(rd.hem)) : '', !bottom && rd.sleeve ? the(rd.sleeve) : ''].filter(Boolean);
  const check = rd.bw ? 'black and white, so no colour' : m && m.ok ? 'colour ' + (m.same ? 'matches ' : 'differs from ') + src + ' (measured)' : 'colour not measured against ' + src;
  return 'Clothsy try-on: ' + parts.join(', ') + '; ' + check;
}

// ---------- the spoken read-out: ordered by what matters, each warning once, the "read by AI" caveat once at the end ----------
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const low = v => String(v).toLowerCase().replace(/\.$/, '');
const ends = h => h === 'to the floor' ? 'reaches the floor' : 'ends ' + h;
// o: name, measured ({ok, same} from measure.js compareMain, or null), aiColour (the AI comparison's colour field, or null), notCompared (why the
// colour was not measured, or null), cmp (the AI comparison; undefined = none asked), src/it (what the photos are called), cropWhy, extra
export function readAloud(rd, g, o = {}) {
  const src = o.src || 'the shop photo', it = o.it || 'the try-on', bottom = isBottom(g, rd), s = [], name = o.name ? cap(o.name) + '. ' : '';
  const diff = o.cmp && differentGarment(o.cmp, bottom);
  if (diff) s.push('Warning: the AI\'s comparison says this may be a different garment from ' + src + '.');
  const aiw = rd.bw ? '' : rd.say || rd.colour, cc = aiw ? colourVsListing(rd, g) : null, lw = cc ? cc.listing.replace(/ \(print\)/, ' print') : '';
  if (rd.bw) s.push(name + 'The photo is black and white or tinted, so I can\'t tell the colour.');
  else if (!aiw) s.push(name + 'I could not tell the colour.');
  else s.push(name + 'Colour: ' + aiw + (!cc ? '.' : !cc.colourAgree ? ', but the listing says ' + lw + '.' : cc.plain ? ', but the listing says ' + lw + ' and this looks plain.' : cc.print ? '. The listing says ' + lw + '.' : ', matching the listing\'s ' + lw + '.'));
  const m = o.measured;
  if (!rd.bw) {
    if (m && m.ok) s.push(cap(it) + '\'s colour ' + (m.same ? 'matches ' : 'differs from ') + src + ' (measured)' + (m.same && cc && !cc.colourAgree ? ', so the AI\'s colour word may be off.' : '.'));
    else if (o.aiColour) s.push('The AI\'s comparison, not a measurement, says the colour differs from ' + src + ': ' + low(o.aiColour.shop) + ' there, ' + low(o.aiColour.tryon) + ' in ' + it + '.');
    else if (o.notCompared) s.push('The colour was not compared with ' + src + ': ' + o.notCompared + '.');
  }
  if (rd.noPerson) s.push('I couldn\'t find a whole person, so I can\'t tell where it ends.');
  else if (!rd.hem) s.push('I can\'t tell where it ends.');
  else if (o.cropWhy) s.push('The length is a guess, ' + o.cropWhy + ': it may ' + (rd.hem === 'to the floor' ? 'reach the floor' : 'end ' + rd.hem) + '.');
  else { const hc = hemVsListing(rd, g); s.push(cap(ends(rd.hem)) + (hc ? (hc.agree ? ', as the listing says.' : ', but the listing says ' + hc.listing + '.') : '.')); }
  if (!bottom) { if (!rd.sleeve) s.push('I can\'t see the sleeves well enough.'); else { const c = sleeveVsListing(rd, g); s.push(cap(rd.sleeve) + (c ? (c.agree ? ', as the listing says.' : ', but the listing says ' + c.listing + '.') : '.')); } }
  let cav = rd.colour || rd.hem || rd.sleeve ? (bottom ? 'Colour words and length are read by AI' : 'Colour words, length and sleeves are read by AI') : '';
  if (o.cmp !== undefined && !diff) { const sh = shapeWords(o.cmp, bottom, src); cav = cav ? cav + '; ' + sh : cap(sh); }
  if (cav) s.push(cav + '.');
  if (o.extra) s.push(o.extra);
  return s.join(' ');
}
