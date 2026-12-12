// Photo check for uploads (MediaPipe pose + segmenter, loaded lazily). Was public/js/measure.js; the colour measurement now lives there.
// Runs fully in the browser (MediaPipe Tasks Vision, CPU delegate). The same file runs the eval harness.
import { rgb2lab, lab2rgb, deltaE00, colourName, labToHex } from './colour.js';

let pose = null, seg = null;
export async function initModels(base = '/') {
  if (pose) return;
  const mp = await import(base + 'vendor/mp/vision_bundle.mjs');
  const fs = await mp.FilesetResolver.forVisionTasks(base + 'vendor/mp');
  pose = await mp.PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: base + 'models/pose_landmarker_full.task', delegate: 'CPU' }, runningMode: 'IMAGE', numPoses: 2, minPoseDetectionConfidence: 0.4 });
  seg = await mp.ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: base + 'models/selfie_multiclass_256x256.tflite', delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false });
}

export function toCanvas(img, w, h) {
  w = w || img.naturalWidth || img.width; h = h || img.naturalHeight || img.height;
  const c = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); return c;
}
const pixels = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);

function categoryMask(canvas) {
  const r = seg.segment(canvas); const m = r.categoryMask;
  const out = { w: m.width, h: m.height, d: new Uint8Array(m.getAsUint8Array()) }; r.close(); return out;
}
// 0 background, 1 hair, 2 body skin, 3 face skin, 4 clothes, 5 others
function resizeNearest(m, w, h) {
  if (m.w === w && m.h === h) return m.d;
  const o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { const sy = Math.min(m.h - 1, Math.floor(y * m.h / h)); for (let x = 0; x < w; x++) o[y * w + x] = m.d[sy * m.w + Math.min(m.w - 1, Math.floor(x * m.w / w))]; }
  return o;
}
// MediaPipe's pose graph assumes a square input ("NORM_RECT without IMAGE_DIMENSIONS"): on a tall photo the
// landmarks drift. Pad to a square (top-left anchored), detect, then map back to the original's normalised coords.
function landmarks(canvas) {
  const w = canvas.width, h = canvas.height, S = Math.max(w, h);
  const sq = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(S, S) : Object.assign(document.createElement('canvas'), { width: S, height: S });
  const x = sq.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, S, S); x.drawImage(canvas, 0, 0);
  const r = pose.detect(sq);
  const map = lms => lms.map(p => ({ ...p, x: p.x * S / w, y: p.y * S / h }));
  if (r.landmarks.length) return { n: r.landmarks.length, lm: map(r.landmarks[0]) };
  // a full-length street photo padded to a square leaves the person small for the detector (it runs at 224 px):
  // look again at square crops of the photo's centre and top, where the person is larger
  const s = Math.min(w, h);
  for (const [ox, oy] of [[(w - s) / 2, (h - s) / 2], [(w - s) / 2, 0]]) {
    const c2 = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(s, s) : Object.assign(document.createElement('canvas'), { width: s, height: s });
    c2.getContext('2d').drawImage(canvas, ox, oy, s, s, 0, 0, s, s); const r2 = pose.detect(c2);
    if (r2.landmarks.length) return { n: r2.landmarks.length, partial: true, lm: r2.landmarks[0].map(p => ({ ...p, x: (p.x * s + ox) / w, y: (p.y * s + oy) / h })) };
  }
  return { n: 0, lm: null };
}
function boxBlurLab(id) { // returns Float32Array L,a,b per pixel after 3x3 blur
  const { width: w, height: h, data } = id; const lab = new Float32Array(w * h * 3);
  const tmp = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) { const [L, a, b] = rgb2lab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); tmp[i * 3] = L; tmp[i * 3 + 1] = a; tmp[i * 3 + 2] = b; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s0 = 0, s1 = 0, s2 = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; const j = (yy * w + xx) * 3; s0 += tmp[j]; s1 += tmp[j + 1]; s2 += tmp[j + 2]; n++; } }
    const i = (y * w + x) * 3; lab[i] = s0 / n; lab[i + 1] = s1 / n; lab[i + 2] = s2 / n;
  }
  return { lab, raw: tmp };
}
function components(mask, w, h, minFrac) { // keep connected components >= minFrac of total mask area
  const lab = new Int32Array(w * h).fill(-1); const sizes = []; let total = 0;
  for (let i = 0; i < w * h; i++) if (mask[i]) total++;
  const st = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || lab[i] >= 0) continue; const id = sizes.length; let sp = 0, n = 0; st[sp++] = i; lab[i] = id;
    while (sp) { const p = st[--sp]; n++; const x = p % w, y = (p / w) | 0;
      if (x > 0 && mask[p - 1] && lab[p - 1] < 0) { lab[p - 1] = id; st[sp++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && lab[p + 1] < 0) { lab[p + 1] = id; st[sp++] = p + 1; }
      if (y > 0 && mask[p - w] && lab[p - w] < 0) { lab[p - w] = id; st[sp++] = p - w; }
      if (y < h - 1 && mask[p + w] && lab[p + w] < 0) { lab[p + w] = id; st[sp++] = p + w; } }
    sizes.push(n);
  }
  const keep = sizes.map(s => s >= minFrac * total); const o = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (lab[i] >= 0 && keep[lab[i]]) o[i] = 1; return o;
}
function erode(m, w, h, r) { let cur = m; for (let k = 0; k < r; k++) { const o = new Uint8Array(w * h); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; o[i] = cur[i] && cur[i - 1] && cur[i + 1] && cur[i - w] && cur[i + w] ? 1 : 0; } cur = o; } return cur; }
function dilate(m, w, h, r) { let cur = m; for (let k = 0; k < r; k++) { const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; o[i] = cur[i] || (x > 0 && cur[i - 1]) || (x < w - 1 && cur[i + 1]) || (y > 0 && cur[i - w]) || (y < h - 1 && cur[i + w]) ? 1 : 0; } cur = o; } return cur; }

function sampleLab(raw, mask, cap = 30000) {
  const idx = []; for (let i = 0; i < mask.length; i++) if (mask[i]) idx.push(i);
  const step = Math.max(1, Math.floor(idx.length / cap)); const out = [];
  for (let k = 0; k < idx.length; k += step) { const i = idx[k] * 3; out.push([raw[i], raw[i + 1], raw[i + 2]]); }
  return out;
}
const median = a => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : NaN; };
const medLab = px => [median(px.map(p => p[0])), median(px.map(p => p[1])), median(px.map(p => p[2]))];
function kmeans(px, k = 4, it = 12) {
  if (px.length < k) return [{ c: medLab(px), share: 1 }];
  let cs = [px[0]]; // deterministic k-means++ (farthest point)
  while (cs.length < k) { let best = 0, bi = 0; for (let i = 0; i < px.length; i += 7) { let d = 1e9; for (const c of cs) d = Math.min(d, (px[i][0] - c[0]) ** 2 + (px[i][1] - c[1]) ** 2 + (px[i][2] - c[2]) ** 2); if (d > best) { best = d; bi = i; } } cs.push(px[bi]); }
  let as = new Int32Array(px.length);
  for (let t = 0; t < it; t++) {
    for (let i = 0; i < px.length; i++) { let bd = 1e9, b = 0; for (let j = 0; j < k; j++) { const c = cs[j]; const d = (px[i][0] - c[0]) ** 2 + (px[i][1] - c[1]) ** 2 + (px[i][2] - c[2]) ** 2; if (d < bd) { bd = d; b = j; } } as[i] = b; }
    cs = cs.map((c, j) => { let s0 = 0, s1 = 0, s2 = 0, n = 0; for (let i = 0; i < px.length; i++) if (as[i] === j) { s0 += px[i][0]; s1 += px[i][1]; s2 += px[i][2]; n++; } return n ? [s0 / n, s1 / n, s2 / n] : c; });
  }
  const cnt = new Array(k).fill(0); for (const a of as) cnt[a]++;
  return cs.map((c, j) => ({ c, share: cnt[j] / px.length })).sort((a, b) => b.share - a.share);
}
function paletteDE(pP, pT) { // weighted mean of nearest-match CIEDE2000 from product palette into try-on palette
  let s = 0, w = 0; for (const p of pP) { if (p.share < 0.05) continue; let d = 1e9; for (const t of pT) if (t.share >= 0.05) d = Math.min(d, deltaE00(p.c, t.c)); s += p.share * d; w += p.share; } return s / w;
}

// ---- product photo garment mask (plain studio / museum background) ----
export function productColour(productImg) {
  const sc = Math.min(1, 640 / Math.max(productImg.naturalWidth || productImg.width, productImg.naturalHeight || productImg.height));
  const c = toCanvas(productImg, Math.round((productImg.naturalWidth || productImg.width) * sc), Math.round((productImg.naturalHeight || productImg.height) * sc));
  const id = pixels(c), w = c.width, h = c.height; const { lab, raw } = boxBlurLab(id);
  const bw = Math.max(3, Math.round(Math.min(w, h) * 0.03)); const border = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < bw || y < bw || x >= w - bw || y >= h - bw) border.push([lab[(y * w + x) * 3], lab[(y * w + x) * 3 + 1], lab[(y * w + x) * 3 + 2]]);
  const bg = medLab(border);
  let m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { const dL = lab[i * 3] - bg[0], da = lab[i * 3 + 1] - bg[1], db = lab[i * 3 + 2] - bg[2]; m[i] = Math.sqrt(dL * dL + da * da + db * db) > 14 ? 1 : 0; }
  m = components(m, w, h, 0.25); m = erode(m, w, h, 3);
  const px = sampleLab(raw, m); const pal = kmeans(px);
  return { med: medLab(px), palette: pal, area: px.length, bg, mask: m, w, h };
}

// ---- photo check before spending a credit ----
export function checkPersonPhoto(img) {
  const c = toCanvas(img); const { n, lm, partial } = landmarks(c);
  if (n === 0) return { ok: false, code: 'NO_PERSON', say: 'I could not find a person in this photo.' };
  // a garment on a mannequin or a flat lay can fool the pose model: a person shows some skin or hair
  { const cm = categoryMask(c); let s = 0; for (let i = 0; i < cm.d.length; i++) { const v = cm.d[i]; if (v === 1 || v === 2 || v === 3) s++; }
    if (s / cm.d.length < 0.004) return { ok: false, code: 'NO_PERSON', say: 'I could not find a person in this photo.' }; }
  if (n > 1) return { ok: false, code: 'MANY', say: 'There is more than one person in this photo. Use a photo of just you.' };
  // found only in a crop: a person is there, but head-to-feet framing can't be judged from the crop
  if (partial) return { ok: true, full: false, partial: true, issues: [], say: 'I found a person on a closer look, but could not check that your head and feet are both in the frame.' };
  const v = i => lm[i].visibility ?? 1;
  const top = lm[0].y, feet = Math.max(lm[27].y, lm[28].y, lm[29]?.y ?? 0, lm[30]?.y ?? 0);
  const issues = [];
  if (top < 0.03) issues.push('your head is cut off at the top');
  // a long hem can hide the ankles; the heel and toe points still show the feet are in the frame
  if (feet > 0.985 || Math.min(Math.max(v(27), v(29), v(31)), Math.max(v(28), v(30), v(32))) < 0.4) issues.push('your feet are out of the frame');
  if (Math.min(v(11), v(12)) < 0.5) issues.push('your shoulders are hidden');
  // sitting: the thighs run sideways, so a hem can't be placed on the body
  { const hy = (lm[23].y + lm[24].y) / 2, ky = (lm[25].y + lm[26].y) / 2, sy = (lm[11].y + lm[12].y) / 2; if (Math.min(v(25), v(26)) > 0.5 && hy > sy && ky - hy < 0.35 * (hy - sy)) issues.push('you seem to be sitting'); }
  const full = issues.length === 0;
  return { ok: true, full, issues, say: full ? 'Good photo: your whole body is in the frame.' : 'I can try this on, but ' + issues.join(' and ') + ', so I can\'t tell where a hem lands. Step back so your head and feet are both in the frame.' };
}

const HEM_BINS = [[-9, -0.25, 'above your waist (cropped)'], [-0.25, 0.08, 'at your hips'], [0.08, 0.33, 'at the top of your thighs'], [0.33, 0.66, 'at mid-thigh'], [0.66, 0.9, 'just above your knee'], [0.9, 1.1, 'at your knee'], [1.1, 1.33, 'just below your knee'], [1.33, 1.66, 'at mid-calf'], [1.66, 1.9, 'at your lower calf'], [1.9, 2.12, 'at your ankle'], [2.12, 9, 'to the floor']];
const SLEEVE_BINS = [[-1, 0.08, 'sleeveless'], [0.08, 0.3, 'short sleeves'], [0.3, 0.46, 'short sleeves that end just above your elbow'], [0.46, 0.6, 'sleeves that end at your elbow'], [0.6, 0.86, 'three-quarter sleeves that end on your forearm'], [0.86, 1.04, 'long sleeves that reach your wrist'], [1.04, 9, 'long sleeves that run over your hands']];
const bin = (B, u) => { for (let i = 0; i < B.length; i++) if (u >= B[i][0] && u < B[i][1]) return { i, text: B[i][2] }; return { i: -1, text: '' }; };
export const HEM_LABELS = HEM_BINS.map(b => b[2]); export const SLEEVE_LABELS = SLEEVE_BINS.map(b => b[2]);

// ---- main: analyse a try-on ----
export function analyse({ personImg, tryonImg, productImg, garment = {} }) {
  const t0 = performance.now();
  const tc = toCanvas(tryonImg); const w = tc.width, h = tc.height; const tid = pixels(tc);
  const tcat = resizeNearest(categoryMask(tc), w, h);
  const { lab: tlab, raw: traw } = boxBlurLab(tid);
  let diff = null;
  if (personImg) { const pc = toCanvas(personImg, w, h); const { lab: plab } = boxBlurLab(pixels(pc)); diff = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) { const dL = tlab[i * 3] - plab[i * 3], da = tlab[i * 3 + 1] - plab[i * 3 + 1], db = tlab[i * 3 + 2] - plab[i * 3 + 2]; diff[i] = (dL * dL + da * da + db * db) > 100 ? 1 : 0; } }
  let clothes = new Uint8Array(w * h); let nClothes = 0; for (let i = 0; i < w * h; i++) if (tcat[i] === 4) { clothes[i] = 1; nClothes++; }
  let gm = new Uint8Array(w * h), nG = 0; if (diff) for (let i = 0; i < w * h; i++) if (clothes[i] && diff[i]) { gm[i] = 1; nG++; }
  let maskSource = 'clothes∩changed';
  if (!diff || nG < 0.25 * nClothes) { gm = clothes; maskSource = 'clothes'; }
  gm = components(dilate(erode(gm, w, h, 2), w, h, 2), w, h, 0.04);
  // keep only garment pixels whose colour resembles the product photo's palette (drops trousers or a tank top
  // that the try-on re-rendered next to the garment); skipped when it would remove most of the mask
  const prod = productImg ? productColour(productImg) : null;
  if (prod && prod.area > 200 && prod.palette && prod.palette.length) {
    const cl = prod.palette.filter(p => p.share >= 0.05).map(p => p.c); const g2 = new Uint8Array(w * h); let n0 = 0, n1 = 0;
    for (let i = 0; i < w * h; i++) if (gm[i]) { n0++; const L = tlab[i * 3], a = tlab[i * 3 + 1], b = tlab[i * 3 + 2];
      for (const c of cl) { const dL = 0.6 * (L - c[0]), da = a - c[1], db = b - c[2]; if (dL * dL + da * da + db * db < 900) { g2[i] = 1; n1++; break; } } }
    if (n1 >= 0.35 * n0) { gm = components(dilate(erode(g2, w, h, 1), w, h, 2), w, h, 0.04); maskSource += '∩productColour'; }
  }
  // colour
  const core = erode(gm, w, h, 3); const tpx = sampleLab(traw, core);
  const tOk = tpx.length > 200; const tMed = tOk ? medLab(tpx) : null, tPal = tOk ? kmeans(tpx) : [];
  let colour = null;
  if (prod && prod.area > 200 && prod.med && tOk && tMed) {
    const dE = deltaE00(prod.med, tMed); const pDE = paletteDE(prod.palette, tPal);
    // "solid": share of pixels whose palette cluster is within ΔE00 10 of the dominant colour (folds and shading count as the same colour)
    const fam = pal => pal.filter(p => deltaE00(p.c, pal[0].c) < 10).reduce((a, p) => a + p.share, 0);
    const solid = fam(prod.palette) >= 0.75 && fam(tPal) >= 0.7;
    const dL = tMed[0] - prod.med[0], dC = Math.hypot(tMed[1], tMed[2]) - Math.hypot(prod.med[1], prod.med[2]);
    let dh = (Math.atan2(tMed[2], tMed[1]) - Math.atan2(prod.med[2], prod.med[1])) * 180 / Math.PI; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
    const drift = [];
    if (Math.abs(dL) >= 3) drift.push(dL > 0 ? 'lighter' : 'darker');
    if (Math.abs(dC) >= 3) drift.push(dC > 0 ? 'more saturated' : 'duller');
    if (Math.abs(dh) >= 8 && Math.hypot(prod.med[1], prod.med[2]) > 8) drift.push(dh > 0 ? 'warmer' : 'cooler');
    let status = dE < 3 ? 'match' : (solid ? 'corrected' : 'flag');
    colour = { status, deltaE: +dE.toFixed(2), paletteDeltaE: +pDE.toFixed(2), productName: colourName(prod.med), tryonName: colourName(tMed), productHex: labToHex(prod.med), tryonHex: labToHex(tMed), drift, solid, productShare: +fam(prod.palette).toFixed(2), tryonShare: +fam(tPal).toFixed(2), shift: [prod.med[0] - tMed[0], prod.med[1] - tMed[1], prod.med[2] - tMed[2]] };
  }
  // fit
  const { n, lm } = landmarks(tc); let fit = { ok: false, reason: 'no person found on the try-on' };
  if (lm) {
    const P = i => ({ x: lm[i].x * w, y: lm[i].y * h, v: lm[i].visibility ?? 1 });
    const sh = [P(11), P(12)], hp = [P(23), P(24)], kn = [P(25), P(26)], an = [P(27), P(28)];
    const shY = (sh[0].y + sh[1].y) / 2, hipY = (hp[0].y + hp[1].y) / 2, kneeY = (kn[0].y + kn[1].y) / 2, ankY = (an[0].y + an[1].y) / 2;
    const feetIn = Math.max(an[0].y, an[1].y) < h * 0.985 && Math.min(an[0].v, an[1].v) > 0.3;
    // hem: per column lowest garment row in the hip band
    const hw = Math.abs(hp[0].x - hp[1].x); const x0 = Math.max(0, Math.round(Math.min(hp[0].x, hp[1].x) - 0.6 * hw)), x1 = Math.min(w - 1, Math.round(Math.max(hp[0].x, hp[1].x) + 0.6 * hw));
    const lows = []; for (let x = x0; x <= x1; x++) { let ly = -1; for (let y = h - 1; y >= Math.round(shY); y--) if (gm[y * w + x]) { ly = y; break; } if (ly > 0) lows.push(ly); }
    lows.sort((a, b) => a - b); const hemY = lows.length ? lows[Math.floor(lows.length * 0.75)] : null;
    let hem = null;
    if (hemY != null) {
      let u; if (hemY <= hipY) u = (hemY - hipY) / (hipY - shY); else if (hemY <= kneeY) u = (hemY - hipY) / (kneeY - hipY); else u = 1 + (hemY - kneeY) / (ankY - kneeY);
      const touchesBottom = hemY >= h * 0.985; const b = bin(HEM_BINS, u);
      hem = { y: hemY, u: +u.toFixed(3), bin: b.i, text: touchesBottom ? 'past the bottom of the photo' : b.text, sure: feetIn && !touchesBottom && Math.min(kn[0].v, kn[1].v) > 0.2 };
      if (u > 1.0 && !feetIn) hem.sure = false;
    }
    // sleeves: walk shoulder -> elbow -> wrist (+ a little past the wrist onto the hand) and read the segmenter's
    // class under each step: the sleeve ends where bare skin starts (a run of skin, not one stray pixel)
    const cls = (x, y) => { let sk = 0, cl = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy)); const c = tcat[yy * w + xx]; if (c === 2) sk++; else if (c === 4 || gm[yy * w + xx]) cl++; } return sk >= 13 ? 'skin' : cl >= 9 ? 'cloth' : 'other'; };
    const arm = (s, e, wr) => { const pts = []; for (let k = 0; k <= 40; k++) { const t = k / 40; const a = t <= 0.5 ? s : e, b = t <= 0.5 ? e : wr, tt = t <= 0.5 ? t * 2 : (t - 0.5) * 2; pts.push([t, a.x + (b.x - a.x) * tt, a.y + (b.y - a.y) * tt]); }
      for (let k = 1; k <= 6; k++) { const t = 1 + k * 0.025; pts.push([t, wr.x + (wr.x - e.x) * (t - 1) * 2, wr.y + (wr.y - e.y) * (t - 1) * 2]); }
      const seq = pts.filter(([t, x, y]) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1).map(([t, x, y]) => [t, cls(Math.round(x), Math.round(y))]);
      // skip the first 8% (shoulder seam / strap area), then find the first run of 3 skin steps
      let lastCloth = 0, run = 0;
      for (const [t, c] of seq) { if (t < 0.08) { if (c === 'cloth') lastCloth = t; continue; } if (c === 'skin') { if (++run >= 3) return lastCloth; } else { run = 0; if (c === 'cloth') lastCloth = t; } }
      return seq.length && seq[seq.length - 1][0] >= 1 ? Math.max(lastCloth, 1.0) : lastCloth; };
    const L = arm(P(11), P(13), P(15)), R = arm(P(12), P(14), P(16));
    const armVis = [Math.min(P(13).v, P(15).v), Math.min(P(14).v, P(16).v)];
    const ends = [L, R].filter((_, i) => armVis[i] > 0.4); const sl = ends.length ? ends.reduce((a, b) => a + b, 0) / ends.length : null;
    const sleeve = sl == null ? null : { t: +sl.toFixed(3), bin: bin(SLEEVE_BINS, sl).i, text: bin(SLEEVE_BINS, sl).text, sure: ends.length === 2 ? Math.abs(L - R) < 0.25 : true };
    fit = { ok: true, persons: n, hem, sleeve, feetIn, landmarks: { shY, hipY, kneeY, ankY } };
  }
  return { w, h, colour, fit, maskSource, garmentArea: core.reduce((a, b) => a + b, 0), ms: Math.round(performance.now() - t0), _gm: gm, _tid: tid };
}

// ---- colour correction inside the garment mask (only when analyse() said 'corrected') ----
export function correctedCanvas(result, force = false) {
  const { w, h, _gm: gm, _tid: tid, colour } = result; const out = new ImageData(new Uint8ClampedArray(tid.data), w, h);
  if (!colour || (colour.status !== 'corrected' && !force)) return out;
  // feathered alpha: box blur of the mask, radius 3
  const al = new Float32Array(w * h); const r = 3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -r; dx <= r; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; s += gm[yy * w + xx]; n++; } } al[y * w + x] = s / n; }
  const [sL, sa, sb] = colour.shift;
  for (let i = 0; i < w * h; i++) { const a = al[i]; if (a <= 0) continue; const d = out.data; const [L, A, B] = rgb2lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); const [R, G, Bl] = lab2rgb(L + 0.5 * sL * a, A + sa * a, B + sb * a); d[i * 4] = R; d[i * 4 + 1] = G; d[i * 4 + 2] = Bl; }
  return out;
}

// ---- words ----
export function describe(result, garment = {}) {
  const c = result.colour, f = result.fit; const type = garment.garment_type || 'garment'; const s = [];
  const name = c ? c.productName : null;
  s.push((name ? cap(name) + ' ' : '') + type + '.');
  if (c) {
    if (c.status === 'match') s.push('Colour checked: the try-on matches the product photo.');
    else if (c.status === 'corrected') s.push('Colour checked: the try-on came out ' + (c.drift.length ? c.drift.join(' and ') : 'a little off') + ', so I adjusted it to the product photo.');
    else s.push('Colour warning: this try-on may not show the true colour' + (c.drift.length ? ' (it came out ' + c.drift.join(' and ') + ')' : '') + '. The product photo is ' + c.productName + '.');
  }
  if (f.ok) {
    if (f.hem) s.push(f.hem.sure ? 'On you it ends ' + f.hem.text + '.' : 'I can\'t tell exactly where it ends: ' + (f.feetIn ? 'the knee is hidden' : 'your feet are out of the frame') + '.');
    if (f.sleeve) s.push(f.sleeve.sure ? cap(f.sleeve.text) + '.' : 'I\'m not sure about the sleeves in this photo.');
  } else s.push('I can\'t measure the fit on this try-on.');
  return s.join(' ');
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
