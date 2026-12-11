// Unit tests for public/js/measure.js (node eval3/test_measure.mjs). Synthetic images only.
import { M, NAMES } from './lib.mjs';
let fail = 0; const ok = (c, msg) => { if (!c) { fail++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const near = (a, b, t) => Math.abs(a - b) <= t;
// sRGB -> Lab (D65)
let l = M.srgbToLab(255, 255, 255); ok(near(l[0], 100, 0.01) && near(l[1], 0, 0.01) && near(l[2], 0, 0.01), 'white is L 100, a 0, b 0');
l = M.srgbToLab(255, 0, 0); ok(near(l[0], 53.24, 0.02) && near(l[1], 80.09, 0.03) && near(l[2], 67.20, 0.03), 'sRGB red is 53.24 80.09 67.20');
l = M.srgbToLab(0, 0, 255); ok(near(l[0], 32.30, 0.02) && near(l[1], 79.19, 0.03) && near(l[2], -107.86, 0.03), 'sRGB blue is 32.30 79.19 -107.86');
ok(M.labToSrgb(...M.srgbToLab(120, 60, 200)).join() === '120,60,200', 'Lab round trip');
// CIEDE2000: Sharma, Wu, Dalal (2005) test pairs
const SH = [[[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615], [[50, 0, 0], [50, -1, 2], 2.3669], [[50, 2.5, 0], [73, 25, -18], 27.1492], [[50, 2.5, 0], [50, 0, -2.5], 4.3065], [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644], [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373], [[90.8027, -2.0831, 1.441], [91.1528, -1.6435, 0.0447], 1.4441], [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082]];
for (const [a, b, e] of SH) ok(near(M.deltaE2000(a, b), e, 0.0001) && near(M.deltaE2000(b, a), e, 0.0001), 'CIEDE2000 ' + a + ' vs ' + b + ' = ' + e);
// names
ok(NAMES.length === 267, '267 ISCC-NBS names');
ok(M.nearestName(M.srgbToLab(0xf2, 0xf3, 0xf4), NAMES).name === 'white', 'centroid of white is named white');
ok(M.nearestName(M.srgbToLab(0x22, 0x22, 0x22), NAMES).name === 'black', 'centroid of black is named black');
ok(M.nearestName(M.srgbToLab(0xd5, 0x97, 0xae), NAMES).name === 'moderate purplish pink', 'a centroid names itself');
// synthetic person / try-on: grey wall, skin-coloured figure, a red garment painted on the try-on
const W = 200, H = 300, SKIN = [200, 150, 120];
function img(f) { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = f(x, y), i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } return { width: W, height: H, data: d }; }
const body = (x, y) => x > 70 && x < 130 && y > 30 && y < 280;
const person = img((x, y) => body(x, y) ? (y > 80 && y < 160 ? [90, 90, 90] : SKIN) : [200, 200, 200]);
const dress = (x, y) => x > 60 && x < 140 && y > 80 && y < 200;
// the dress replaces a grey top; below the old top (y 160-200) the new dress also covers, and legs (200-240) become bare skin where leggings were grey
const person2 = img((x, y) => body(x, y) ? (y > 80 && y < 240 ? [90, 90, 90] : SKIN) : [200, 200, 200]);
const tryon = img((x, y) => dress(x, y) ? [180, 30, 40] : body(x, y) ? SKIN : [200, 200, 200]);
let m = M.tryonMask(person2, tryon); ok(m.ok && m.outsideMedian === 0, 'mask found, nothing changed outside it');
let r = M.measureTryon(person2, tryon, NAMES);
ok(r.ok && r.colours.length === 1 && M.deltaE2000(r.main.lab, M.srgbToLab(180, 30, 40)) < 1, 'try-on main colour is the red garment, bare legs dropped as skin (' + (r.main && r.main.name) + ', skin dropped ' + r.skinDropped + ')');
// shifted person photo: pictures do not line up
const shifted = img((x, y) => (x + y) % 7 < 3 ? [40, 40, 40] : [230, 230, 230]);
r = M.measureTryon(shifted, tryon, NAMES); ok(!r.ok && r.code === 'mask_large', 'a different picture refused: ' + r.reason);
const brighter = img((x, y) => { const c = dress(x, y) ? [180, 30, 40] : body(x, y) ? SKIN : [200, 200, 200]; return c.map(v => v + 15); });
r = M.measureTryon(person2, brighter, NAMES); ok(!r.ok && r.code === 'misaligned', 're-exposed picture refused as not lining up: ' + r.reason);
r = M.measureTryon(tryon, tryon, NAMES); ok(!r.ok && r.code === 'mask_small', 'identical pictures refused (mask too small)');
// half-and-half garment: no dominant colour
const two = img((x, y) => dress(x, y) ? (x < 100 ? [180, 30, 40] : [30, 60, 160]) : body(x, y) ? SKIN : [200, 200, 200]);
r = M.measureTryon(person2, two, NAMES); ok(!r.ok && r.code === 'no_dominant' && r.colours.length === 2, 'two equal colours refused as no main colour: ' + r.reason);
// shop photo: white background with a soft shadow, a navy garment
const shop = img((x, y) => dress(x, y) ? [30, 40, 90] : [245 - Math.round(y / 30), 245 - Math.round(y / 30), 243 - Math.round(y / 30)]);
r = M.measureShop(shop, NAMES); ok(r.ok && M.deltaE2000(r.main.lab, M.srgbToLab(30, 40, 90)) < 1 && near(r.shopShare, 80 * 120 / (W * H), 0.03), 'shop garment separated from background (' + (r.main && r.main.name) + ', share ' + r.shopShare + ')');
const busy = img((x, y) => [(x * 37) % 255, (y * 53) % 255, ((x + y) * 17) % 255]);
r = M.measureShop(busy, NAMES); ok(!r.ok && r.code === 'shop_background', 'busy background refused: ' + r.reason);
const blend = img((x, y) => dress(x, y) ? [240, 240, 238] : [245, 245, 243]);
r = M.measureShop(blend, NAMES); ok(!r.ok && r.code === 'shop_small', 'white garment on white refused: ' + r.reason);
// compare
const a = { ok: true, main: { lab: [50, 10, 10] } }, b = { ok: true, main: { lab: [50, 10, 12] } };
ok(M.compareMain(a, b).same === true, 'small difference reads as same');
ok(M.compareMain(a, { ok: false, code: 'no_dominant', reason: 'x' }).ok === false, 'a refusal propagates');
// same pictures, same answer: two runs on the same pixels give identical results and fingerprints
const run1 = M.measureTryon(person2, tryon, NAMES), run2 = M.measureTryon(person2, img((x, y) => dress(x, y) ? [180, 30, 40] : body(x, y) ? SKIN : [200, 200, 200]), NAMES);
ok(JSON.stringify(run1) === JSON.stringify(run2) && run1.input.tryon === run2.input.tryon, 'same pictures, same answer (try-on): ' + run1.input.tryon);
const s1 = M.measureShop(shop, NAMES), s2 = M.measureShop({ ...shop, data: new Uint8ClampedArray(shop.data) }, NAMES);
ok(JSON.stringify(s1) === JSON.stringify(s2), 'same pictures, same answer (shop photo): ' + s1.input.shop);
const pts = M.binLab([[50, 10, 10], [50, 10, 10], [20, -5, 30], [80, 0, 0], [20, -5, 30]]);
ok(JSON.stringify(M.kmeans(pts, 2)) === JSON.stringify(M.kmeans(pts.map(p => ({ lab: p.lab.slice(), w: p.w })), 2)), 'k-means start is fixed (heaviest bin, then farthest)');
ok(M.fingerprint(tryon) !== M.fingerprint(brighter), 'different pixels, different fingerprint');
ok(run1.masks && run1.masks.measured.length === W * H && !Object.keys(run1).includes('masks'), 'garment mask returned for drawing, not in JSON');
// resize
const small = M.resize(person, 100, 150); ok(small.width === 100 && small.data[(75 * 100 + 5) * 4] === 200, 'area resize keeps flat colour');
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
