// Unit tests for public/js/listing.js: the listing's colour words against the AI's colour read, and the spoken read-out.
// node test/test_listing.mjs
// The colour words come from public/catalogue/garments.json titles and the AI reads saved in public/catalogue/readings.json;
// teal, light purple and dark red are added because judges tested them (teal vs a "Navy midi dress" listing).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = await import(path.join(REPO, 'public/js/listing.js'));
const rd = f => JSON.parse(fs.readFileSync(path.join(REPO, f), 'utf8'));
const G = Object.fromEntries(rd('public/catalogue/garments.json').map(g => [g.id, g])), READS = rd('public/catalogue/readings.json');
let fail = 0, n = 0; const ok = (c, msg) => { n++; if (!c) { fail++; console.log('FAIL', msg); } };

// 1. listing word vs read word, both ways round: [a, b, same family?]
const PAIRS = [
  // same family: lighting shifts and near names
  ['cream', 'ivory', true], ['white', 'cream', true], ['ivory', 'white', true], ['cream', 'beige', true], ['silver', 'white', true], ['silver', 'grey', true],
  ['grey', 'charcoal', true], ['black', 'charcoal', true], ['charcoal grey', 'charcoal', true], ['dark grey', 'charcoal', true], ['mid grey', 'charcoal', true],
  ['red', 'burgundy', true], ['burgundy', 'dark red', true], ['red / magenta', 'pink', true], ['brick red', 'burgundy', true],
  ['lilac', 'light purple', true], ['lilac', 'mauve', true], ['lavender', 'mauve', true], ['lilac purple', 'lilac', true],
  ['navy', 'navy blue', true], ['blue', 'navy', true], ['sky blue', 'blue', true], ['pale blue', 'blue', true], ['denim blue', 'blue', true], ['cornflower blue', 'blue', true],
  ['turquoise', 'turquoise blue', true], ['turquoise', 'teal', true], ['beige', 'taupe', true], ['beige', 'tan', true], ['peach', 'pale pink', true], ['pink', 'pale pink', true],
  ['yellow', 'gold', true], ['peach / champagne', 'cream', true],
  // different families
  ['teal', 'navy', false], ['green', 'pink', false], ['black', 'navy', false], ['lilac', 'pink', false], ['lavender', 'pink', false], ['turquoise', 'navy', false],
  ['sky blue', 'navy', false], ['navy', 'dark purple', false], ['lilac', 'dark purple', false], ['red', 'pink', false], ['orange', 'yellow', false], ['yellow', 'green', false],
  ['green', 'blue', false], ['grey', 'blue', false], ['cream', 'black', false], ['black', 'white', false], ['peach', 'lilac', false], ['taupe', 'navy', false], ['red', 'orange', false]
];
for (const [a, b, want] of PAIRS) for (const [x, y] of [[a, b], [b, a]]) {
  const c = L.colourVsListing({ colour: y, say: 'solid ' + y, print: '' }, { colour_name: x });
  ok(c && c.colourAgree === want && c.agree === want, 'listing "' + x + '" vs read "' + y + '": ' + (want ? 'match' : 'mismatch') + ' (got ' + JSON.stringify(c) + ')');
}
console.log(PAIRS.length + ' pairs (' + PAIRS.filter(p => p[2]).length + ' same family, ' + PAIRS.filter(p => !p[2]).length + ' different), each both ways round');

// 2. every saved AI read against its garment's listing colour (garments.json colour_name): only the chevron dress clashes (read navy, listing black)
const CLASH = new Set(['p07_g12']);
for (const [id, r] of Object.entries(READS)) { const g = G[id.split('_')[1]], c = L.colourVsListing(r, g);
  ok(c && c.colourAgree === !CLASH.has(id) && !c.plain, id + ': "' + g.colour_name + '" vs read "' + r.say + '" ' + (CLASH.has(id) ? 'clash' : 'match') + ' (got ' + JSON.stringify(c) + ')'); }

// 3. pasted listings (Read me any photo): a clear colour clash with a print listing is a colour mismatch, not a print mismatch
const P = t => L.parseListing(t);
let c = L.colourVsListing({ colour: 'teal', say: 'solid teal', print: '' }, P('Navy midi dress')); ok(c && !c.agree && !c.colourAgree && !c.plain, 'teal gown vs "Navy midi dress": colour mismatch');
c = L.colourVsListing({ colour: 'green', say: 'solid green', print: '' }, P('Pink floral midi dress')); ok(c && !c.colourAgree && !c.plain, 'green garment vs "Pink floral midi dress": colour mismatch, not print');
c = L.colourVsListing({ colour: 'pink', say: 'solid pink', print: '' }, P('Pink floral midi dress')); ok(c && c.colourAgree && c.plain && !c.agree, 'plain pink vs "Pink floral midi dress": print mismatch');
c = L.colourVsListing({ colour: 'pink', say: 'pink with white flowers', print: 'white flowers' }, P('Pink floral midi dress')); ok(c && c.agree, 'pink with flowers vs "Pink floral midi dress": match');
c = L.colourVsListing({ colour: 'lilac', say: 'solid lilac', print: '' }, P('Light purple wrap dress')); ok(c && c.agree, 'lilac vs "Light purple wrap dress": match');
ok(P('Light purple wrap dress').colour_name === 'light purple', 'parseListing keeps "light" in "light purple"');
ok(P('Navy maxi skirt with red waistband').type === 'skirt' && L.isBottom(P('Navy maxi skirt with red waistband')), 'a pasted skirt listing is a bottom');
ok(L.isBottom(G.g20) && L.isBottom(G.g19) && !L.isBottom(G.g12) && !L.isBottom(G.g28), 'catalogue skirts are bottoms, dresses and blouses are not');
ok(L.isBottom(null, { garment: 'wide-leg trousers' }) && !L.isBottom(null, { garment: 'wrap dress' }), 'with no listing, the AI garment word decides');

// every listed colour is kept in the parse and the paraphrase: ground colour first, then each print colour
ok(P('Yellow blouse with green and blue stripes').colour_name === 'yellow with green and blue stripes', 'parseListing keeps every stripe colour: ' + P('Yellow blouse with green and blue stripes').colour_name);
ok(G.g27.colour_name === 'yellow with green and blue stripes', 'catalogue g27 listing keeps the blue stripe');
c = L.colourVsListing({ colour: 'yellow', say: 'yellow with green and blue stripes', print: 'green and blue stripes' }, P('Yellow blouse with green and blue stripes')); ok(c && c.agree && /green and blue stripes/.test(c.listing), 'yellow striped read vs the striped listing: match, listing said whole');
ok(/The listing says yellow with green and blue stripes\./.test(L.readAloud({ colour: 'yellow', say: 'yellow with green stripes', print: 'green stripes', hem: 'at your hips', sleeve: 'long sleeves that reach your wrist', garment: 'blouse' }, P('Yellow blouse with green and blue stripes'), {})), 'the blue stripe is said aloud from the listing');

// 4. the spoken read-out
const g12 = G.g12, r12 = READS.p07_g12, cmp12 = { changed: [{ field: 'sleeves', shop: 'sleeveless', tryon: 'short cap sleeves' }] };
let s = L.readAloud(r12, g12, { name: L.nameOf(r12, g12), measured: { ok: true, same: true }, cmp: cmp12 });
ok(/Colour: navy with pink and white chevron stripes, but the listing says black with pink stripes\./.test(s), 'chevron: AI word and listing said once: ' + s);
ok(/The try-on's colour matches the shop photo \(measured\), so the AI's colour word may be off\./.test(s), 'chevron: the measured match explains the clash');
ok(!/so the colour may be off/.test(s) && (s.match(/read by AI/g) || []).length === 1, 'chevron: no opposite answers, "read by AI" said once');
ok(/the AI's shape notes are not checked: it says the sleeves may differ\./.test(s), 'chevron: the shape warning kept');
ok(s.indexOf('Colour:') < s.indexOf('measured') && s.indexOf('measured') < s.indexOf('Ends') && s.indexOf('Ends') < s.indexOf('Short sleeves') && s.indexOf('Short sleeves') < s.indexOf('read by AI'), 'chevron: colour, measured check, length, sleeves, then the caveat');
s = L.readAloud(r12, g12, { name: 'dress', measured: { ok: true, same: false }, cmp: cmp12 }); ok(/differs from the shop photo \(measured\)\./.test(s) && !/may be off/.test(s), 'measured differs: said, no "may be off"');
const g20 = G.g20, r20 = READS.p04_g20, cmp20 = { changed: [{ field: 'sleeves', shop: 'none', tryon: 'tank top straps' }, { field: 'collar', shop: 'none', tryon: 'scoop neck' }] };
s = L.readAloud(r20, g20, { name: L.nameOf(r20, g20), measured: { ok: true, same: true }, cmp: cmp20 });
ok(!/sleeve/i.test(s) && !/collar/i.test(s), 'skirt: nothing about sleeves or the collar: ' + s);
ok(/^Skirt\./.test(s), 'skirt: called a skirt, not the AI\'s "tank top"');
ok(/Colour words and length are read by AI; the AI's shape notes are not checked: it saw no difference in the print\./.test(s), 'skirt: caveat without sleeves');
s = L.readAloud({ colour: 'green', say: 'solid green', print: '', hem: 'at mid-calf', sleeve: 'sleeveless', garment: 'wrap dress' }, P('Pink floral midi dress'), { name: 'wrap dress', src: 'the product photo', it: 'your photo' });
ok(/Colour: solid green, but the listing says pink print\./.test(s) && !/plain/.test(s), 'green vs pink print listing: a colour mismatch aloud: ' + s);
s = L.readAloud({ colour: 'teal', say: 'solid teal', print: '', hem: 'at mid-calf', sleeve: 'sleeveless', garment: 'wrap dress' }, P('Navy midi dress'), { name: 'wrap dress' });
ok(/Colour: solid teal, but the listing says navy\./.test(s) && !/matching/.test(s), 'teal vs "Navy midi dress": the clash said aloud');
ok(L.lightnessWord([16.1, 4.5, -7.2]) === 'very dark' && L.lightnessWord([27, 2, -4.3]) === '' && L.lightnessWord([90.5, 0.9, 10.3]) === 'very light' && L.lightnessWord([53, 58, 24]) === '', 'very dark / very light from CIELAB L and chroma');

// a different garment is the loudest warning: said first, not buried in the not-checked caveat
s = L.readAloud(r12, g12, { name: L.nameOf(r12, g12), measured: { ok: true, same: true }, cmp: { changed: [{ field: 'type', shop: 'dress', tryon: 'jumpsuit' }] } });
ok(/^Warning: the AI's comparison says this may be a different garment from the shop photo\./.test(s) && !/shape notes are not checked/.test(s), 'different garment: warning said first: ' + s);

console.log(fail ? fail + ' of ' + n + ' FAILED' : 'all ' + n + ' passed'); process.exit(fail ? 1 : 0);
