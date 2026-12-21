// Checked Try-On colour measurement. Pure functions, no dependencies, no DOM: the browser and the
// eval (Node) run this same file. An image is {width, height, data} with RGBA bytes, like ImageData.
//
// Try-on: Clothsy keeps the rest of the picture almost pixel-identical, so the garment is where the
// try-on differs from the person photo. Shop photo: the background is the colour region connected to
// the border. Colour: CIELAB (D65), CIEDE2000, weighted k-means, nearest ISCC-NBS centroid name.
// Every refusal carries a plain reason.
//
// Same pictures, same answer: nothing here is random. Each picture is measured at its own natural size
// (the shop photo scaled to 400 px by a fixed area average), k-means starts from the heaviest colour bin and
// then the farthest points, and ties go to the first in pixel order. The result carries a fingerprint of the
// pixels it measured, so two runs can be checked to have had the same input.

export const PARAMS = Object.freeze({
  diffThreshold: 60,      // |dR|+|dG|+|dB| (0-765) above this: the pixel changed
  medianSize: 9,          // majority (binary median) filter window on the changed-pixel map
  maxOutsideMedian: 12,   // median difference outside the garment above this: the pictures don't line up
  maxAspectDiff: 0.03,    // person photo and try-on must have the same shape within 3%
  minMaskShare: 0.03,     // garment under 3% of the picture: too small to measure
  maxMaskShare: 0.6,      // over 60%: most of the picture changed, not just the garment
  erode: 2,               // pixels trimmed off every mask edge before sampling colour
  skinHueTol: 15,         // try-on garment pixels that are skin-like and within 15 degrees of hue and 15 chroma of the skin are dropped
  skinChromaTol: 15,      //   (lightness is left free: legs in the shade of a skirt are darker than the face)
  skinMinPixels: 500,     // skin-like pixels needed outside the garment to estimate the skin colour
  skinMaxDrop: 0.5,       // if skin removal would drop more than half the garment, keep it all (garment is skin-coloured)
  shopMaxSide: 400,       // shop photo is measured at this size
  bgDE: 12,               // background: within this CIEDE2000 of a border colour, connected to the border
  minBorderFit: 0.8,      // share of the border the background colours must explain
  minShopShare: 0.05, maxShopShare: 0.9,
  k: 4,                   // at most 4 colours
  mergeDE: 10,            // colours closer than this (CIEDE2000, lightness weight 1/2) are one colour in light and shade
  minColourShare: 0.04,   // colours under 4% of the garment are not reported
  dominantShare: 0.5,     // the main colour must cover at least half of the garment ...
  dominantRatio: 1.5,     // ... and 1.5 times the next colour, or there is no single main colour
  maxSamples: 60000,
  sameDE: 10,             // try-on vs shop photo: under this counts as the same colour, allowing for different lighting (set by the eval3 test)
});

// ---------- colour science ----------
const LIN = new Float64Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const Xn = 0.95047, Yn = 1.0, Zn = 1.08883, EPS = 216 / 24389, KAP = 24389 / 27;
const fLab = t => t > EPS ? Math.cbrt(t) : (KAP * t + 16) / 116;
export function srgbToLab(r, g, b) {
  const R = LIN[r], G = LIN[g], B = LIN[b];
  const fx = fLab((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / Xn);
  const fy = fLab((0.2126729 * R + 0.7151522 * G + 0.0721750 * B) / Yn);
  const fz = fLab((0.0193339 * R + 0.1191920 * G + 0.9503041 * B) / Zn);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export function labToSrgb(L, a, b) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = t => { const t3 = t * t * t; return t3 > EPS ? t3 : (116 * t - 16) / KAP; };
  const X = inv(fx) * Xn, Y = (L > KAP * EPS ? fy * fy * fy : L / KAP) * Yn, Z = inv(fz) * Zn;
  const g = c => { const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(v * 255))); };
  return [g(3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z), g(-0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z), g(0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z)];
}
export const hexToRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const labToHex = lab => '#' + labToSrgb(lab[0], lab[1], lab[2]).map(v => v.toString(16).padStart(2, '0')).join('');
const RAD = Math.PI / 180;
// CIEDE2000 (Sharma, Wu, Dalal 2005). kL > 1 weighs lightness less (used for light/shade tolerance).
export function deltaE2000(l1, l2, kL = 1) {
  const L1 = l1[0], a1 = l1[1], b1 = l1[2], L2 = l2[0], a2 = l2[1], b2 = l2[2];
  const Cb = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, Cb7 = Math.pow(Cb, 7);
  const G = 0.5 * (1 - Math.sqrt(Cb7 / (Cb7 + 6103515625)));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2, C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h1p = (b1 === 0 && a1p === 0) ? 0 : (Math.atan2(b1, a1p) / RAD + 360) % 360;
  const h2p = (b2 === 0 && a2p === 0) ? 0 : (Math.atan2(b2, a2p) / RAD + 360) % 360;
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dhp = 0; if (C1p * C2p !== 0) { dhp = h2p - h1p; if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360; }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(dhp * RAD / 2);
  const Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p;
  if (C1p * C2p !== 0) hbp = Math.abs(h1p - h2p) > 180 ? (h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2) : (h1p + h2p) / 2;
  const T = 1 - 0.17 * Math.cos((hbp - 30) * RAD) + 0.24 * Math.cos(2 * hbp * RAD) + 0.32 * Math.cos((3 * hbp + 6) * RAD) - 0.20 * Math.cos((4 * hbp - 63) * RAD);
  const dTh = 30 * Math.exp(-Math.pow((hbp - 275) / 25, 2)), Cbp7 = Math.pow(Cbp, 7);
  const Rc = 2 * Math.sqrt(Cbp7 / (Cbp7 + 6103515625));
  const Sl = 1 + 0.015 * (Lbp - 50) * (Lbp - 50) / Math.sqrt(20 + (Lbp - 50) * (Lbp - 50));
  const Sc = 1 + 0.045 * Cbp, Sh = 1 + 0.015 * Cbp * T, Rt = -Math.sin(2 * dTh * RAD) * Rc;
  const x = dLp / (kL * Sl), y = dCp / Sc, z = dHp / Sh;
  return Math.sqrt(x * x + y * y + z * z + Rt * y * z);
}

// ---------- images ----------
// Resize RGBA by area averaging (down) or bilinear sampling (up). Same code in the browser and the eval.
export function resize(img, w, h) {
  const { width: W, height: H, data: s } = img; if (W === w && H === h) return img;
  const out = new Uint8ClampedArray(w * h * 4), sx = W / w, sy = H / h;
  if (sx >= 1 && sy >= 1) {
    for (let y = 0; y < h; y++) {
      const y0 = y * sy, y1 = y0 + sy;
      for (let x = 0; x < w; x++) {
        const x0 = x * sx, x1 = x0 + sx; let r = 0, g = 0, b = 0, a = 0, wt = 0;
        for (let yy = Math.floor(y0); yy < Math.min(H, Math.ceil(y1)); yy++) {
          const wy = Math.min(yy + 1, y1) - Math.max(yy, y0);
          for (let xx = Math.floor(x0); xx < Math.min(W, Math.ceil(x1)); xx++) {
            const ww = wy * (Math.min(xx + 1, x1) - Math.max(xx, x0)), i = (yy * W + xx) * 4;
            r += s[i] * ww; g += s[i + 1] * ww; b += s[i + 2] * ww; a += s[i + 3] * ww; wt += ww;
          }
        }
        const o = (y * w + x) * 4; out[o] = r / wt; out[o + 1] = g / wt; out[o + 2] = b / wt; out[o + 3] = a / wt;
      }
    }
  } else {
    for (let y = 0; y < h; y++) {
      const fy = Math.max(0, Math.min(H - 1, (y + 0.5) * sy - 0.5)), y0 = Math.floor(fy), y1 = Math.min(H - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < w; x++) {
        const fx = Math.max(0, Math.min(W - 1, (x + 0.5) * sx - 0.5)), x0 = Math.floor(fx), x1 = Math.min(W - 1, x0 + 1), tx = fx - x0, o = (y * w + x) * 4;
        for (let c = 0; c < 4; c++) {
          const top = s[(y0 * W + x0) * 4 + c] * (1 - tx) + s[(y0 * W + x1) * 4 + c] * tx, bot = s[(y1 * W + x0) * 4 + c] * (1 - tx) + s[(y1 * W + x1) * 4 + c] * tx;
          out[o + c] = top * (1 - ty) + bot * ty;
        }
      }
    }
  }
  return { width: w, height: h, data: out };
}
// binary median (majority) filter with an n x n window, via an integral image
export function majority(m, w, h, n) {
  const r = n >> 1, I = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += m[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const ya = Math.max(0, y - r), yb = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const xa = Math.max(0, x - r), xb = Math.min(w, x + r + 1);
      const s = I[yb * (w + 1) + xb] - I[ya * (w + 1) + xb] - I[yb * (w + 1) + xa] + I[ya * (w + 1) + xa];
      out[y * w + x] = 2 * s > (yb - ya) * (xb - xa) ? 1 : 0;
    }
  }
  return out;
}
export function erode(m, w, h, r) {
  let cur = m;
  for (let k = 0; k < r; k++) {
    const o = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; o[i] = cur[i] & cur[i - 1] & cur[i + 1] & cur[i - w] & cur[i + w]; }
    cur = o;
  }
  return cur;
}
const share = (m) => { let n = 0; for (let i = 0; i < m.length; i++) n += m[i]; return n / m.length; };
// FNV-1a over the RGBA bytes: "832x1216 3f2a9c01". Same decoded pixels give the same fingerprint.
export function fingerprint(img) {
  const d = img.data; let h = 0x811c9dc5; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
  return img.width + 'x' + img.height + ' ' + (h >>> 0).toString(16).padStart(8, '0');
}

// ---------- try-on garment mask ----------
// person and tryon: RGBA images. The person photo is resized to the try-on's size first.
export function tryonMask(person, tryon, P = PARAMS) {
  const w = tryon.width, h = tryon.height;
  if (Math.abs(person.width / person.height - w / h) > P.maxAspectDiff * (w / h))
    return { ok: false, code: 'misaligned', reason: 'The try-on and the person photo do not line up (different shapes), so I can\'t find the garment by comparing them.' };
  const p = resize(person, w, h), a = p.data, b = tryon.data, N = w * h;
  const d = new Uint16Array(N), raw = new Uint8Array(N);
  for (let i = 0, j = 0; i < N; i++, j += 4) { const v = Math.abs(a[j] - b[j]) + Math.abs(a[j + 1] - b[j + 1]) + Math.abs(a[j + 2] - b[j + 2]); d[i] = v; raw[i] = v > P.diffThreshold ? 1 : 0; }
  const mask = majority(raw, w, h, P.medianSize);
  const hist = new Uint32Array(766); let nOut = 0;
  for (let i = 0; i < N; i++) if (!mask[i]) { hist[d[i]]++; nOut++; }
  let acc = 0, med = 0; for (let v = 0; v < 766; v++) { acc += hist[v]; if (acc * 2 >= nOut) { med = v; break; } }
  const sh = share(mask), base = { w, h, mask, share: sh, outsideMedian: med, person: p };
  if (med > P.maxOutsideMedian) return { ...base, ok: false, code: 'misaligned', reason: 'The try-on and the person photo do not line up (the picture outside the garment changed too: median difference ' + med + ' of 765), so I can\'t find the garment by comparing them.' };
  if (sh < P.minMaskShare) return { ...base, ok: false, code: 'mask_small', reason: 'Too little of the picture changed (' + Math.round(sh * 100) + '%) to find the garment.' };
  if (sh > P.maxMaskShare) return { ...base, ok: false, code: 'mask_large', reason: 'Too much of the picture changed (' + Math.round(sh * 100) + '%): the pictures may not line up, so I can\'t tell the garment from the rest.' };
  return { ...base, ok: true };
}

// ---------- skin ----------
// skin-like in CIELAB: warm hue, moderate chroma. Light, medium and dark skin all pass; grey walls and black clothes do not.
export function isSkinLab(L, a, b) { const C = Math.hypot(a, b), hue = Math.atan2(b, a) / RAD; return L > 12 && L < 92 && C > 8 && C < 50 && hue > 15 && hue < 85; }
// skin colour estimated from person-photo pixels outside the garment mask (face, arms, legs that did not change)
export function skinColour(person, mask, P = PARAMS) {
  const d = person.data, N = person.width * person.height, Ls = [], As = [], Bs = [];
  const step = Math.max(1, Math.floor(N / 200000));
  for (let i = 0; i < N; i += step) { if (mask[i]) continue; const lab = srgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); if (isSkinLab(lab[0], lab[1], lab[2])) { Ls.push(lab[0]); As.push(lab[1]); Bs.push(lab[2]); } }
  if (Ls.length * step < P.skinMinPixels) return null;
  const med = v => { v.sort((x, y) => x - y); return v[v.length >> 1]; };
  const lab = [med(Ls), med(As), med(Bs)];
  return { lab, hue: Math.atan2(lab[2], lab[1]) / RAD, chroma: Math.hypot(lab[1], lab[2]), pixels: Ls.length * step };
}
export function isSkinLike(lab, skin, P = PARAMS) {
  if (!isSkinLab(lab[0], lab[1], lab[2])) return false;
  const hue = Math.atan2(lab[2], lab[1]) / RAD, C = Math.hypot(lab[1], lab[2]);
  return Math.abs(hue - skin.hue) <= P.skinHueTol && Math.abs(C - skin.chroma) <= P.skinChromaTol;
}

// ---------- shop photo garment mask ----------
export function shopMask(shop, P = PARAMS) {
  const k = Math.min(1, P.shopMaxSide / Math.max(shop.width, shop.height));
  const img = k < 1 ? resize(shop, Math.round(shop.width * k), Math.round(shop.height * k)) : shop;
  const w = img.width, h = img.height, N = w * h, d = img.data, lab = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const c = srgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); lab[i * 3] = c[0]; lab[i * 3 + 1] = c[1]; lab[i * 3 + 2] = c[2]; }
  const at = i => [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]];
  const border = []; const bw = 3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < bw || y < bw || x >= w - bw || y >= h - bw) border.push(i2(x, y));
  function i2(x, y) { return y * w + x; }
  const bc = kmeans(binLab(border.map(at)), 3).filter(c => c.share >= 0.05).map(c => c.lab);
  const near = i => { const c = at(i); for (const b of bc) if (deltaE2000(c, b) <= P.bgDE) return true; return false; };
  let fit = 0; for (const i of border) if (near(i)) fit++; fit /= border.length;
  if (fit < P.minBorderFit) return { ok: false, code: 'shop_background', reason: 'The shop photo\'s background is not plain, so I can\'t separate the garment from it.', img, w, h, borderFit: fit };
  const bg = new Uint8Array(N), q = new Int32Array(N); let qh = 0, qt = 0;
  for (const i of border) if (!bg[i] && near(i)) { bg[i] = 1; q[qt++] = i; }
  while (qh < qt) { const i = q[qh++], x = i % w, y = (i - x) / w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && !bg[j] && near(j)) { bg[j] = 1; q[qt++] = j; } }
  // garment: the largest connected region that is not background
  const lbl = new Int32Array(N); let best = 0, bestN = 0, cur = 0;
  for (let s = 0; s < N; s++) { if (bg[s] || lbl[s]) continue; cur++; let n = 0; qh = qt = 0; q[qt++] = s; lbl[s] = cur;
    while (qh < qt) { const i = q[qh++], x = i % w, y = (i - x) / w; n++;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && !bg[j] && !lbl[j]) { lbl[j] = cur; q[qt++] = j; } }
    if (n > bestN) { bestN = n; best = cur; } }
  const mask = new Uint8Array(N); for (let i = 0; i < N; i++) mask[i] = lbl[i] === best ? 1 : 0;
  const sh = bestN / N, base = { img, w, h, mask, share: sh, borderFit: fit, background: bc };
  if (sh < P.minShopShare) return { ...base, ok: false, code: 'shop_small', reason: 'I can\'t separate the garment from the background in the shop photo (it blends in).' };
  if (sh > P.maxShopShare) return { ...base, ok: false, code: 'shop_large', reason: 'I can\'t separate the garment from the background in the shop photo (the garment seems to fill it).' };
  return { ...base, ok: true };
}

// ---------- colours ----------
// quantise Lab samples into 2-unit bins: weighted points for k-means (weight = pixel count)
export function binLab(labs) {
  const m = new Map();
  for (const c of labs) { const key = Math.round(c[0] / 2) + ',' + Math.round(c[1] / 2) + ',' + Math.round(c[2] / 2); const e = m.get(key); if (e) { e[0] += c[0]; e[1] += c[1]; e[2] += c[2]; e[3]++; } else m.set(key, [c[0], c[1], c[2], 1]); }
  return [...m.values()].map(e => ({ lab: [e[0] / e[3], e[1] / e[3], e[2] / e[3]], w: e[3] }));
}
// weighted k-means in Lab (Euclidean assignment), deterministic farthest-point start from the heaviest bin
export function kmeans(pts, k, iters = 25) {
  if (!pts.length) return [];
  const total = pts.reduce((s, p) => s + p.w, 0);
  let heavy = pts[0]; for (const p of pts) if (p.w > heavy.w) heavy = p;
  const C = [heavy.lab.slice()], dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  while (C.length < Math.min(k, pts.length)) { let bp = null, bd = -1; for (const p of pts) { let m = Infinity; for (const c of C) m = Math.min(m, dist2(p.lab, c)); const s = m * p.w; if (s > bd) { bd = s; bp = p; } } if (bd <= 0) break; C.push(bp.lab.slice()); }
  const asg = new Int32Array(pts.length);
  for (let it = 0; it < iters; it++) {
    let moved = false;
    for (let i = 0; i < pts.length; i++) { let bi = 0, bd = Infinity; for (let c = 0; c < C.length; c++) { const v = dist2(pts[i].lab, C[c]); if (v < bd) { bd = v; bi = c; } } if (asg[i] !== bi || it === 0) { moved = moved || asg[i] !== bi; asg[i] = bi; } }
    const S = C.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < pts.length; i++) { const s = S[asg[i]], p = pts[i]; s[0] += p.lab[0] * p.w; s[1] += p.lab[1] * p.w; s[2] += p.lab[2] * p.w; s[3] += p.w; }
    for (let c = 0; c < C.length; c++) if (S[c][3]) C[c] = [S[c][0] / S[c][3], S[c][1] / S[c][3], S[c][2] / S[c][3]];
    if (!moved && it > 0) break;
  }
  const W = C.map(() => 0); for (let i = 0; i < pts.length; i++) W[asg[i]] += pts[i].w;
  return C.map((lab, c) => ({ lab, share: W[c] / total })).filter(c => c.share > 0).sort((a, b) => b.share - a.share);
}
// colours of the masked pixels: k-means, then light and shade of one colour merged, tiny colours dropped
export function palette(img, mask, P = PARAMS) {
  const d = img.data, N = img.width * img.height; let n = 0; for (let i = 0; i < N; i++) n += mask[i];
  if (!n) return { colours: [], pixels: 0 };
  const step = Math.max(1, Math.ceil(n / P.maxSamples)), labs = []; let seen = 0;
  for (let i = 0; i < N; i++) if (mask[i]) { if (seen++ % step === 0) labs.push(srgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])); }
  let cl = kmeans(binLab(labs), P.k);
  for (;;) { // merge the closest pair while closer than mergeDE (lightness weighed half: shade, not a new colour)
    let bi = -1, bj = -1, bd = Infinity;
    for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) { const v = deltaE2000(cl[i].lab, cl[j].lab, 2); if (v < bd) { bd = v; bi = i; bj = j; } }
    if (bi < 0 || bd >= P.mergeDE) break;
    const a = cl[bi], b = cl[bj], s = a.share + b.share;
    const m = { lab: [0, 1, 2].map(t => (a.lab[t] * a.share + b.lab[t] * b.share) / s), share: s };
    cl = cl.filter((_, t) => t !== bi && t !== bj).concat([m]).sort((x, y) => y.share - x.share);
  }
  const kept = cl.filter(c => c.share >= P.minColourShare);
  return { colours: kept.map(c => ({ lab: c.lab.map(v => +v.toFixed(2)), share: +c.share.toFixed(4), hex: labToHex(c.lab) })), pixels: n };
}

// ---------- names ----------
// table: the parsed iscc-nbs.json. Returns a list ready for nearestName.
export function prepareNames(table) { return table.names.map(([no, name, hex]) => ({ no, name, hex, lab: srgbToLab(...hexToRgb(hex)) })); }
export function nearestName(lab, names) { let best = null, bd = Infinity; for (const c of names) { const v = deltaE2000(lab, c.lab); if (v < bd) { bd = v; best = c; } } return best ? { name: best.name, no: best.no, dE: +bd.toFixed(2) } : null; }

// ---------- whole measurements ----------
function finish(pal, names, P, extra) {
  const cs = pal.colours.map(c => ({ ...c, name: names ? nearestName(c.lab, names).name : null }));
  if (!cs.length) return { ok: false, code: 'no_colour', reason: 'I found no garment pixels to measure.', colours: cs, ...extra };
  const top = cs[0], next = cs[1];
  const dominant = top.share >= P.dominantShare && (!next || top.share >= P.dominantRatio * next.share);
  const out = { colours: cs, main: dominant ? top : null, ...extra };
  if (!dominant) return { ...out, ok: false, code: 'no_dominant', reason: 'No single main colour: ' + cs.map(c => c.name + ' ' + Math.round(c.share * 100) + '%').join(', ') + '.' };
  return { ...out, ok: true };
}
export function measureTryon(person, tryon, names, P = PARAMS) {
  const m = tryonMask(person, tryon, P);
  const stats = { maskShare: m.share != null ? +m.share.toFixed(4) : null, outsideMedian: m.outsideMedian ?? null };
  if (!m.ok) { const r = { ok: false, code: m.code, reason: m.reason, ...stats }; if (m.mask) Object.defineProperty(r, 'masks', { value: { w: m.w, h: m.h, changed: m.mask, measured: null } }); return r; }
  let core = erode(m.mask, m.w, m.h, P.erode);
  const skin = skinColour(m.person, m.mask, P); let skinDropped = 0, skinKept = false;
  if (skin) {
    const d = tryon.data, keep = new Uint8Array(core.length); let n = 0, k = 0;
    for (let i = 0; i < core.length; i++) if (core[i]) { n++; const lab = srgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); if (!isSkinLike(lab, skin, P)) { keep[i] = 1; k++; } }
    skinDropped = n ? 1 - k / n : 0;
    if (skinDropped <= P.skinMaxDrop) core = keep; else skinKept = true;
  }
  const pal = palette(tryon, core, P);
  const out = finish(pal, names, P, { ...stats, skin: skin ? skin.lab.map(v => +v.toFixed(1)) : null, skinDropped: +skinDropped.toFixed(4), skinKept, pixels: pal.pixels, input: { tryon: fingerprint(tryon), person: fingerprint(person) } });
  // not enumerable: the masks are for drawing, not for JSON
  Object.defineProperty(out, 'masks', { value: { w: m.w, h: m.h, changed: m.mask, measured: core } });
  return out;
}
export function measureShop(shop, names, P = PARAMS) {
  const m = shopMask(shop, P);
  const stats = { shopShare: m.share != null ? +m.share.toFixed(4) : null, borderFit: +m.borderFit.toFixed(3) };
  if (!m.ok) { const r = { ok: false, code: m.code, reason: m.reason, ...stats }; if (m.mask) Object.defineProperty(r, 'masks', { value: { w: m.w, h: m.h, img: m.img, garment: m.mask, measured: null } }); return r; }
  const core = erode(m.mask, m.w, m.h, P.erode);
  const pal = palette(m.img, core, P);
  const out = finish(pal, names, P, { ...stats, pixels: pal.pixels, input: { shop: fingerprint(shop), work: m.w + 'x' + m.h } });
  Object.defineProperty(out, 'masks', { value: { w: m.w, h: m.h, img: m.img, garment: m.mask, measured: core } });
  return out;
}
// try-on vs shop photo
export function compareMain(shopM, tryM, P = PARAMS) {
  if (!shopM || !shopM.ok || !tryM || !tryM.ok) return { ok: false, code: (!shopM || !shopM.ok) ? 'shop_' + (shopM ? shopM.code : 'none') : 'tryon_' + (tryM ? tryM.code : 'none'), reason: (!shopM || !shopM.ok) ? (shopM ? shopM.reason : 'No shop photo.') : tryM ? tryM.reason : 'No try-on.' };
  const dE = deltaE2000(shopM.main.lab, tryM.main.lab);
  return { ok: true, dE: +dE.toFixed(2), same: dE < P.sameDE, threshold: P.sameDE };
}

// ---------- words ----------
const r0 = v => Math.round(v) || 0;
export const labWords = lab => 'CIELAB ' + r0(lab[0]) + ' ' + r0(lab[1]) + ' ' + r0(lab[2]);
const pct = s => Math.round(s * 100) + '%';
const lowerFirst = s => s && !/^I\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
// the measured colours in words: "purplish black, with light grayish red (6%)"
export function colourWords(m) {
  if (!m || !m.ok) return null;
  const others = m.colours.slice(1);
  return m.main.name + (others.length ? ', with ' + others.map(c => c.name + ' (' + pct(c.share) + ')').join(' and ') : '');
}
const also = m => { const o = m.colours.slice(1); return o.length ? ' Also ' + o.map(c => c.name + ' (' + pct(c.share) + ')').join(' and ') + '.' : ''; };
// "Measured from the shop photo: light purplish pink (ISCC-NBS), CIELAB 78 14 -6."
export function describe(m, where = 'the photo') {
  if (!m) return '';
  if (!m.ok) return 'Colour of ' + where + ' not measured: ' + lowerFirst(m.reason);
  return 'Measured from ' + where + ': ' + m.main.name + ' (ISCC-NBS), ' + labWords(m.main.lab) + '.' + also(m);
}
// "Same colour in the try-on: difference 2.1 (CIEDE2000; under 10 counts as the same here, ...)."
export function describeCompare(cmp) {
  if (!cmp) return '';
  if (!cmp.ok) return 'Colour not compared: ' + lowerFirst(cmp.reason);
  return (cmp.same ? 'Same colour in the try-on: difference ' : 'Colour differs in the try-on: difference ') + cmp.dE.toFixed(1) + ' (CIEDE2000; under ' + cmp.threshold + ' counts as the same here, as the shop photo and the try-on are lit differently).';
}
