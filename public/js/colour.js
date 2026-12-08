// Colour science helpers: sRGB <-> CIELAB (D65) and CIEDE2000. Pure functions, no DOM.
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const gam = c => { const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(v * 255))); };
const Xn = 0.95047, Yn = 1.0, Zn = 1.08883;
const f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
const fi = t => { const t3 = t * t * t; return t3 > 216 / 24389 ? t3 : (116 * t - 16) / (24389 / 27); };
// sRGB -> Lab table for speed (per channel linearisation)
const LIN = new Float64Array(256); for (let i = 0; i < 256; i++) LIN[i] = lin(i);
export function rgb2lab(r, g, b) {
  const R = LIN[r], G = LIN[g], B = LIN[b];
  const X = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / Xn;
  const Y = (0.2126729 * R + 0.7151522 * G + 0.0721750 * B) / Yn;
  const Z = (0.0193339 * R + 0.1191920 * G + 0.9503041 * B) / Zn;
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export function lab2rgb(L, a, b) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const X = fi(fx) * Xn, Y = fi(fy) * Yn, Z = fi(fz) * Zn;
  const R = 3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z;
  const G = -0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z;
  const B = 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z;
  return [gam(R), gam(G), gam(B)];
}
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
export function deltaE00(l1, l2) {
  const [L1, a1, b1] = l1, [L2, a2, b2] = l2;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cb, 7) / (Math.pow(Cb, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h1p = (b1 === 0 && a1p === 0) ? 0 : (deg(Math.atan2(b1, a1p)) + 360) % 360;
  const h2p = (b2 === 0 && a2p === 0) ? 0 : (deg(Math.atan2(b2, a2p)) + 360) % 360;
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dhp = 0; if (C1p * C2p !== 0) { dhp = h2p - h1p; if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360; }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2));
  const Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p; if (C1p * C2p !== 0) { if (Math.abs(h1p - h2p) > 180) hbp = (h1p + h2p + (h1p + h2p < 360 ? 360 : -360)) / 2; else hbp = (h1p + h2p) / 2; }
  const T = 1 - 0.17 * Math.cos(rad(hbp - 30)) + 0.24 * Math.cos(rad(2 * hbp)) + 0.32 * Math.cos(rad(3 * hbp + 6)) - 0.20 * Math.cos(rad(4 * hbp - 63));
  const dTh = 30 * Math.exp(-Math.pow((hbp - 275) / 25, 2));
  const Rc = 2 * Math.sqrt(Math.pow(Cbp, 7) / (Math.pow(Cbp, 7) + Math.pow(25, 7)));
  const Sl = 1 + 0.015 * Math.pow(Lbp - 50, 2) / Math.sqrt(20 + Math.pow(Lbp - 50, 2));
  const Sc = 1 + 0.045 * Cbp, Sh = 1 + 0.015 * Cbp * T, Rt = -Math.sin(rad(2 * dTh)) * Rc;
  return Math.sqrt(Math.pow(dLp / Sl, 2) + Math.pow(dCp / Sc, 2) + Math.pow(dHp / Sh, 2) + Rt * (dCp / Sc) * (dHp / Sh));
}
// Plain fashion colour names (sRGB hex). Nearest by CIEDE2000.
const NAMES = [
 ['white','#f4f4f2'],['off-white','#ece8dc'],['ivory','#efe8d2'],['cream','#e8dcbc'],['beige','#d6c4a0'],['sand','#c8b08a'],['camel','#b48a5a'],['tan','#a8835c'],['brown','#6b4a32'],['chocolate brown','#4a3022'],
 ['light grey','#c4c4c2'],['grey','#8e8e8c'],['charcoal','#4a4a4c'],['black','#1c1c1e'],
 ['navy','#1f2a4a'],['royal blue','#2f4fb0'],['denim blue','#4a6a96'],['sky blue','#86b2dc'],['powder blue','#b4c8e2'],['teal','#1f7a7a'],['turquoise','#2fb4b4'],['aqua','#7ad4cc'],
 ['forest green','#2a4e32'],['green','#3f8a4a'],['olive','#77703a'],['khaki','#9c9466'],['sage','#9cac8c'],['mint','#b2dcc0'],['lime','#a8c83c'],
 ['yellow','#e8cc32'],['mustard','#c49a2a'],['gold','#c8a24a'],['orange','#e0782a'],['rust','#a4482a'],['terracotta','#b45e44'],['peach','#f0b896'],['coral','#ec7a6a'],
 ['red','#c42a2a'],['crimson','#a8142e'],['burgundy','#6e1a2a'],['wine','#5a1a2e'],['pink','#ec9ab4'],['blush pink','#e8c0c0'],['hot pink','#e03c8a'],['magenta','#b8287a'],
 ['purple','#6a3a8a'],['plum','#6a2e52'],['lavender','#b8a8d8'],['lilac','#c8a8d0'],['mauve','#a8808e'],['violet','#7a4ab4']
];
const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
const NAMED = NAMES.map(([n, h]) => ({ name: n, hex: h, lab: rgb2lab(...hex(h)) }));
export function colourName(lab) { let best = null, bd = 1e9; for (const c of NAMED) { const d = deltaE00(lab, c.lab); if (d < bd) { bd = d; best = c; } } return best.name; }
export const labToHex = lab => '#' + lab2rgb(...lab).map(v => v.toString(16).padStart(2, '0')).join('');
