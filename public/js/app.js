// Checked Try-On: hash-routed, one thing per screen.
import { sleeveVsListing, colourVsListing, lengthOf, parseListing, hemVsListing, readAloud, isBottom, shapeChanges, shapeWords, differentGarment, lightnessWord, nameOf, gname, FW, andList } from './listing.js';
const qs = (s, r = document) => r.querySelector(s);
const view = qs('#view'), sayBox = qs('#say'), liveEl = qs('#live');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + src)); i.src = src; });
const getJSON = (u, d = null) => fetch(u).then(r => r.ok ? r.json() : d).catch(() => d);

const ICON = {
  ok: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="10" fill="none" stroke="currentColor" stroke-width="1.5"/><path class="draw" d="M6.5 11.3l3.1 3.1 6-6.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  flag: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2.5l9 16H2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path class="draw" d="M11 8.5v5M11 15.8v.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  unsure: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 3"/><path class="draw" d="M7 11h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  read: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="10" fill="none" stroke="currentColor" stroke-width="1.5"/><circle class="dot" cx="11" cy="11" r="3.2" fill="currentColor"/></svg>',
  wait: '<svg class="spin" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9" fill="none" stroke="currentColor" stroke-opacity=".2" stroke-width="2"/><path d="M11 2a9 9 0 0 1 9 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  speak: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13 7a4 4 0 0 1 0 6M15.5 4.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  back: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrow: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h11M10 5l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ai: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><text x="11" y="15" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" font-family="inherit">AI</text></svg>',
  camera: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 6.5h3l1.5-2h6l1.5 2h3v9h-15z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="10" cy="10.5" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};

// ---------- data ----------
const DATA = Promise.all([getJSON('/catalogue/garments.json', []), getJSON('/catalogue/people.json', []), getJSON('/catalogue/checks.json', {}), getJSON('/numbers.json', null), getJSON('/catalogue/tryons/index.json', []), getJSON('/catalogue/readings.json', {}), getJSON('/catalogue/compares.json', {})])
  .then(([g, p, checks, numbers, saved, readings, compares]) => ({ compares, G: Object.fromEntries(g.map(x => [x.id, x])), garments: g, P: Object.fromEntries(p.map(x => [x.id, x])), people: p, checks, numbers, saved: new Set(saved), readings }));
const modelLabel = p => p.short || (p.description || '').split(' — ')[0];
const credit = g => esc(g.object_date ? g.object_date + ' · ' : '') + 'Smithsonian NMAAHC · <a href="' + esc(g.source_url) + '" target="_blank" rel="noopener">CC0</a>';

// ---------- photo check for the try-on upload: loaded lazily, never blocks the first screen ----------
let modelsP = null;
const models = () => modelsP ||= import('/js/pose.js').then(async m => { await m.initModels('/'); return m; });

// ---------- measured colour: public/js/measure.js (CIELAB, CIEDE2000, ISCC-NBS names; no AI). Same file as the eval3 test. ----------
let measP = null;
const measurer = () => measP ||= Promise.all([import('/js/measure.js'), fetch('/js/iscc-nbs.json').then(r => r.json())]).then(([M, t]) => ({ M, names: M.prepareNames(t) }));
async function pixelsOf(src) {
  const im = typeof src === 'string' ? await loadImg(src) : src; const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height); return { width: d.width, height: d.height, data: d.data };
}
// tryon + person: the garment is where the try-on differs from the person photo; shop: the shop's product photo
async function measureColour({ tryon, person, shop }) {
  const { M, names } = await measurer(); const out = { M, tryon: null, shop: null, cmp: null };
  if (shop) { await sleep(0); try { out.shop = M.measureShop(await pixelsOf(shop), names); } catch { out.shop = { ok: false, code: 'unreadable', reason: 'The shop photo could not be read.' }; } }
  if (tryon && person) { await sleep(0); try { const tp = await pixelsOf(tryon); out.tryon = M.measureTryon(await pixelsOf(person), tp, names); out.px = tp; } catch { out.tryon = { ok: false, code: 'unreadable', reason: 'The try-on could not be read.' }; } }
  if (out.shop && out.tryon) out.cmp = M.compareMain(out.shop, out.tryon);
  return out;
}
const measureSoon = (args, ms = 6000) => Promise.race([measureColour(args).catch(() => null), sleep(ms).then(() => null)]);
const personSrc = p => '/catalogue/' + (p.file || 'people/' + p.id + '.jpg');
// how long a live try-on takes, from numbers.json (eval2: Clothsy calls on held-out garments): median and p90, never a fixed time
const liveTime = D => { const l = (D && D.numbers && D.numbers.eval2 && D.numbers.eval2.clothsy_latency_s) || { median: 17.1, p90: 26 }; return { med: Math.round(l.median), p90: Math.round(l.p90) }; };
const VISITOR_MSG = 'This network has used its live try-ons for today. The saved try-ons still work.';

// ---------- speech ----------
const canSpeak = 'speechSynthesis' in window;
function speak(text, onend) { sayBox.textContent = ''; setTimeout(() => sayBox.textContent = text, 60); if (!canSpeak) { onend && onend(); return null; } speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 0.98; if (onend) { u.onend = onend; u.onerror = onend; } speechSynthesis.speak(u); return u; }
const LABEL_SPEAK = ICON.speak + 'Read it to me', LABEL_STOP = ICON.speak + 'Stop reading';
function speakButton(b, text, before) {
  b.disabled = false;
  let last = 0;
  b.onclick = () => { const now = Date.now(); if (now - last < 500) return; last = now; if (b.getAttribute('aria-pressed') === 'true') { speechSynthesis.cancel(); return; }
    const idle = b.dataset.idle || b.innerHTML; b.dataset.idle = idle; before && before();
    b.setAttribute('aria-pressed', 'true'); b.innerHTML = LABEL_STOP;
    speak(text, () => { b.setAttribute('aria-pressed', 'false'); b.innerHTML = idle; }); };
}

// ---------- status pill ----------
async function status() { const s = await getJSON('/api/status', null); if (!s) return null; lastStatus = s; liveEl.hidden = false; liveEl.dataset.on = isLive(s) ? '1' : '0'; liveEl.textContent = byoKey ? 'Live on your key' : s.live ? 'Live try-ons on' : s.reason === 'visitor_limit' ? 'Live try-ons used today' : 'Try-ons paused'; return s; }
let lastStatus = null; let byoKey = null; // a visitor's own Clothsy key: memory only, gone on reload
const isLive = s => !!(byoKey || (s && s.live));
// a live try-on made earlier today is kept on the server; ask for it before saying "paused"
async function cachedTry(gid, pid) { try { const r = await fetch('/api/tryon', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ garment: gid, model: pid }) }); if (r.status !== 200) return false; const j = await r.json(); return j.status === 'success'; } catch { return false; } }
const statusQuick = () => Promise.race([status(), new Promise(ok => setTimeout(() => ok(lastStatus), 3000))]);

// ---------- read-out ----------
function lineHTML(key, label, icon, value, note = '', cls = '') {
  return '<li class="line ' + cls + '" data-k="' + key + '"><span class="ic">' + ICON[icon] + '</span><span class="k">' + esc(label) + '</span><span class="v">' + value + '</span>' + (note ? '<span class="n">' + note + '</span>' : '') + '</li>';
}
const waitLines = (bottom = false) => lineHTML('colour', 'Colour', 'wait', 'Waiting for the picture', '', 'wait') + lineHTML('hem', 'Length', 'wait', 'Waiting for the picture', '', 'wait') + (bottom ? '' : lineHTML('sleeve', 'Sleeves', 'wait', 'Waiting for the picture', '', 'wait'));
const ends = h => h === 'to the floor' ? 'reaches the floor' : 'ends ' + h;
// try-on vs the shop's own product photo: the AI's shape notes. Too many false alarms in eval2/checker2 to tick or flag, so they are said as the AI's, not checked.
// the AI's shape notes against the shop photo (print, collar, sleeves, type): shown, never ticked or flagged. Colour is measured instead.
const AI_NOTE = 'Described by AI, not checked';
const AI_READ = 'read by AI';
// skirts, trousers, shorts: the AI's sleeve and collar notes are about the model's own top, so they are dropped
const shapeOnly = (c, bottom = false) => shapeChanges(c, bottom);
const diffList = (ch, mine) => ch.map(x => esc(FW[x.field] || x.field) + ': shop photo ' + esc(String(x.shop).toLowerCase()) + (mine ? ', your photo ' : ', try-on ') + esc(String(x.tryon).toLowerCase())).join(' · ');
function keptLine(c, mine = false, bottom = false) {
  const K = mine ? 'Vs product photo, shape' : 'Vs shop photo, shape';
  if (!c) return lineHTML('kept', K, 'ai', 'The AI could not compare it with the ' + (mine ? 'product' : 'shop') + ' photo.', AI_NOTE);
  const ch = shapeOnly(c, bottom), src = mine ? 'the product photo' : 'the shop photo';
  // a different garment is the loudest warning: flagged, and listed first (see firstIfDifferent)
  if (differentGarment(c, bottom)) return lineHTML('kept', mine ? 'Vs product photo' : 'Vs shop photo', 'flag', 'Warning: the AI says this may be a different garment', 'the AI\'s comparison with ' + src + ' · ' + diffList(ch, mine), 'flag');
  // the same words as the spoken read-out (listing.js shapeWords)
  return lineHTML('kept', K, 'ai', esc(cap(shapeWords(c, bottom, src))), ch.length ? diffList(ch, mine) : '');
}
const firstIfDifferent = (lines, c, bottom) => differentGarment(c, bottom) ? [lines[lines.length - 1], ...lines.slice(0, -1)] : lines;
// the same request twice in this visit (Back/Forward, "Read it" again) is answered from memory: no second AI call
const memo = new Map(); const strHash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return s.length + ':' + (h >>> 0).toString(16); };
async function once(path, body, fn) { const k = path + ' ' + strHash(JSON.stringify(body)); if (memo.has(k)) return { ...memo.get(k), cached: true }; const j = await fn(); memo.set(k, j); if (memo.size > 40) memo.delete(memo.keys().next().value); return j; }
const comparePhoto = body => once('/api/compare', body, () => comparePhoto1(body));
async function comparePhoto1(body) {
  const r = await fetch('/api/compare', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The checker did not answer.'); return j;
}
// a black-and-white photo carries no colour: say so instead of guessing grey
function isBlankImg(im) { try { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; let s = 0, s2 = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) { const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; s += l; s2 += l * l; } return Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)) < 6; } catch { return false; } }
function isGreyImg(im) { try { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 18) n++; if (n < 48 * 48 * 0.03) return true;
  // tinted monochrome (sepia): nearly every pixel carries the same hue, background included
  let k = 0, cs = 0, sn = 0; for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; if (Math.max(r, g, b) - Math.min(r, g, b) <= 10) continue; k++; const h = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b); cs += Math.cos(h); sn += Math.sin(h); }
  // in a tinted black-and-white photo the colour depends only on brightness; in a warm colour photo, same-brightness pixels differ in colour
  if (!(k > 48 * 48 * 0.85 && Math.hypot(cs, sn) / k > 0.97)) return false; const B = Array.from({ length: 16 }, () => [0, 0, 0, 0, 0]); const px = [];
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], L = (r + g + b) / 3, j = Math.min(15, L >> 4); B[j][0] += r - L; B[j][1] += g - L; B[j][2] += b - L; B[j][3]++; px.push([j, r - L, g - L, b - L]); }
  let e = 0; for (const [j, a, g, b] of px) { const m = B[j]; e += (a - m[0] / m[3]) ** 2 + (g - m[1] / m[3]) ** 2 + (b - m[2] / m[3]) ** 2; } if (Math.sqrt(e / px.length) >= 5.2) return false; const q = []; for (let i = 0; i < d.length; i += 4) q.push(Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])); q.sort((a, b) => a - b); return q[Math.floor(q.length * 0.95)] < 85; } catch { return false; } }
const cropWhy = c => c === 'seated' ? 'the person seems to be sitting' : c === 'none' ? 'the pose check found no person, so it is from the AI alone, not measured' : 'the feet are out of the picture';
const lowerFirst = s => s && !/^I\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
const pctOf = x => Math.round(x * 100) + '%';
// ---------- colour: one colour name (the AI's words); every conflict is shown with a flag and said aloud ----------
// the measured ISCC-NBS name and CIELAB numbers only go into "How it was measured", never into speech
let NUM = null; DATA.then(d => { NUM = d.numbers; });
// the AI's own comparison with the shop/product photo, colour field only (same:false with a visible shop value)
const aiColour = c => c && c !== 'wait' && c.changed ? c.changed.find(x => x.field === 'colour') || null : null;
const aiColourFA = () => { const f = NUM && NUM.checker2 && NUM.checker2.colour_field; return f ? f.false_alarms + ' of ' + f.unchanged : null; };
function measuredWhy(mc, mine) {
  if (mine) return 'measuring needs the photo from before the try-on';
  if (!mc || mc === 'wait') return 'the measurement did not finish';
  const c = mc.cmp || {}; return c.reason ? lowerFirst(c.reason).replace(/\.$/, '') : !mc.shop ? 'no shop photo' : 'no measurement';
}
// a measured colour near black or white: said under the measured line ("the try-on garment measures very dark")
function lightDetail(mc) {
  if (!mc || mc === 'wait') return ''; const t = mc.tryon && mc.tryon.ok ? lightnessWord(mc.tryon.main.lab) : '', s = mc.shop && mc.shop.ok ? lightnessWord(mc.shop.main.lab) : '';
  return t && t === s ? ' · both measure ' + t : t ? ' · the try-on garment measures ' + t : s ? ' · the shop photo garment measures ' + s : '';
}
function colourLine(rd, g, mc) {
  if (rd.bw) return lineHTML('colour', 'Colour', 'unsure', 'The photo is black and white or tinted, so I can\'t tell the colour.', '', 'flag');
  const aiw = rd.say || rd.colour; const cc = colourVsListing(rd, g); const m = mc && mc !== 'wait' && mc.cmp && mc.cmp.ok ? mc.cmp : null;
  if (!aiw) return lineHTML('colour', 'Colour', 'unsure', 'I could not tell the colour.', g && g.colour_name ? 'the listing says ' + esc(g.colour_name) : '', 'flag');
  if (cc && !cc.agree) return lineHTML('colour', 'Colour', 'flag', esc(cap(aiw)), AI_READ + ' · the listing says ' + esc(cc.listing) + (cc.colourAgree ? ', but this looks plain, so the print may be off' : m && m.same ? '; the try-on\'s colour matches the shop photo (measured), so the AI word may be off' : ', so the colour may be off'), 'flag');
  return lineHTML('colour', 'Colour', 'ai', esc(cap(aiw)), AI_READ + (cc ? ' · ' + (cc.print ? 'a print; the listing says ' : 'matches the listing: ') + esc(cc.listing) : g && g.colour_name ? ' · listing: ' + esc(g.colour_name) : ''));
}
// the try-on (or your photo) against the shop's photo: measured when it can be, else the AI's comparison, labelled as such
function sameLine(mc, cmp, mine = false) {
  const K = mine ? 'Colour vs product photo' : 'Colour vs shop photo', src = mine ? 'product photo' : 'shop photo';
  const c = mc && mc !== 'wait' && mc.cmp;
  if (c && c.ok) return lineHTML('same', K, c.same ? 'ok' : 'flag', c.same ? 'Same colour as the shop photo' : 'The colour differs from the shop photo', 'measured from the pixels, no AI' + lightDetail(mc) + ' · the numbers are under How it was measured', c.same ? '' : 'flag');
  if (mc === 'wait' || cmp === 'wait') return lineHTML('same', K, 'wait', mine ? 'The AI is comparing it with the product photo…' : 'Measuring the colour…', '', 'wait');
  const ac = aiColour(cmp), fa = aiColourFA(), why = measuredWhy(mc, mine);
  if (ac) return lineHTML('same', K, 'flag', 'The AI\'s comparison says the colour differs', 'AI comparison, not measured · ' + src + ': ' + esc(String(ac.shop).toLowerCase()) + ', ' + (mine ? 'your photo: ' : 'try-on: ') + esc(String(ac.tryon).toLowerCase()) + (fa ? ' · in our test it said this wrongly on ' + fa + ' unchanged try-ons' : '') + ' · not measured: ' + esc(why), 'flag');
  if (cmp) return lineHTML('same', K, 'ai', 'The AI\'s comparison saw no colour difference', 'AI comparison, not measured · not measured: ' + esc(why));
  if (mine) return null;
  return lineHTML('same', K, 'unsure', 'Not compared', 'not measured: ' + esc(why), 'flag');
}
function readLines(rd, g, o = {}) {
  const cropped = o.cropped || false; const out = []; if (cropped === 'none' && !rd.hem) rd = { ...rd, noPerson: true };
  out.push(colourLine(rd, g, o.mc)); const sl = o.mc === undefined && o.cmp === undefined ? null : sameLine(o.mc, o.cmp, o.mine); if (sl) out.push(sl);
  const hc = rd.hem && !cropped ? hemVsListing(rd, g) : null;
  out.push(rd.noPerson ? lineHTML('hem', 'Length', 'unsure', 'I couldn\'t find a whole person in the photo, so I can\'t tell where it ends on the body.', '', 'flag') : !rd.hem ? lineHTML('hem', 'Length', 'unsure', 'I can\'t tell where it ends in this picture.', '', 'flag') : cropped ? lineHTML('hem', 'Length', 'ai', cap(esc(ends(rd.hem))) + '?', AI_READ + ' · ' + (cropped === 'none' ? 'from the AI alone, not measured: the pose check found no person' : cropWhy(cropped) + ', so this is a guess'))
    : hc && !hc.agree ? lineHTML('hem', 'Length', 'flag', cap(esc(ends(rd.hem))), AI_READ + ' · the listing says ' + esc(hc.listing) + (g.pasted ? ', so the length may be off' : ', so the try-on may have changed the length'), 'flag') : lineHTML('hem', 'Length', 'ai', cap(esc(ends(rd.hem))), AI_READ + (hc ? ' · matches the listing: ' + esc(hc.listing) : '')));
  // skirts, trousers, shorts: the sleeves in the picture are the model's own top, so no Sleeves line
  if (isBottom(g, rd)) return out;
  const c = rd.sleeve ? sleeveVsListing(rd, g) : null;
  out.push(!rd.sleeve ? lineHTML('sleeve', 'Sleeves', 'unsure', 'I can\'t see the sleeves well enough.', '', 'flag') : c && !c.agree ? lineHTML('sleeve', 'Sleeves', 'flag', cap(esc(rd.sleeve)), AI_READ + ' · the listing says ' + esc(c.listing) + (g.pasted ? ', so the photo may not match it' : ', so the try-on may have changed them'), 'flag') : lineHTML('sleeve', 'Sleeves', 'ai', cap(esc(rd.sleeve)), AI_READ + (c ? ' · matches the listing: ' + esc(c.listing) : '')));
  return out;
}
// the spoken read-out (public/js/listing.js readAloud, the same sentences as the shop button): shape notes only when o.shape
function readText(rd, g, o = {}) {
  const cropped = o.cropped || false; if (cropped === 'none' && !rd.hem) rd = { ...rd, noPerson: true };
  const c = o.mc && o.mc !== 'wait' && o.mc.cmp, measured = c && c.ok ? c : null, ac = !measured && !rd.bw ? aiColour(o.cmp) : null;
  return readAloud(rd, g, { name: nameOf(rd, g), measured, aiColour: ac, notCompared: !measured && !ac && !o.mine && o.mc ? measuredWhy(o.mc, o.mine) : null, cmp: o.shape ? (o.cmp || null) : undefined,
    src: o.mine ? 'the product photo' : 'the shop photo', it: o.mine ? 'your photo' : 'the try-on', cropWhy: cropped ? cropWhy(cropped) : '', extra: o.extra });
}
// "How it was measured": the measured names and numbers, the pictures' fingerprints, and the garment masks drawn small
function howHTML(mc, mine = false) {
  // nothing measured: no "How it was measured" heading at all
  if (!mc || mc === 'wait' || !((mc.tryon && mc.tryon.ok) || (mc.shop && mc.shop.ok))) return '';
  const { M } = mc, t = mc.tryon, s = mc.shop, c = mc.cmp;
  const one = (m, what) => !m ? '' : '<li><b>' + what + ':</b> ' + (m.ok ? esc(m.main.name) + ' (ISCC-NBS name), ' + M.labWords(m.main.lab) + (m.colours.length > 1 ? '; also ' + m.colours.slice(1).map(x => esc(x.name) + ' ' + pctOf(x.share)).join(', ') : '') : 'not measured: ' + esc(lowerFirst(m.reason))) + '</li>';
  const fp = [t && t.input ? 'try-on ' + t.input.tryon + ', photo before it ' + t.input.person : '', s && s.input ? (mine ? 'product photo ' : 'shop photo ') + s.input.shop + ' (worked at ' + s.input.work + ')' : ''].filter(Boolean).join('; ');
  return '<details class="how"><summary>How it was measured</summary><div class="howb"><ul>' + one(t, 'Try-on garment') + (mine ? '<li><b>Your photo:</b> not measured. Measuring needs the photo from before the try-on, to find the pixels that changed.</li>' : '') + one(s, mine ? 'Product photo garment' : 'Shop photo garment') +
    (c && c.ok ? '<li><b>Difference:</b> CIEDE2000 ' + c.dE.toFixed(1) + '; under ' + c.threshold + ' counts as the same colour (the limit was set by a rule written before the test; the two photos are lit differently).</li>' : '') + '</ul>' +
    '<div class="masks"></div>' +
    '<p>Same pictures, same answer: nothing in the measurement is random, and no AI is used. Pictures measured' + (fp ? ': ' + esc(fp) : '') + '. The code is public/js/measure.js.</p></div></details>';
}
// draw a mask small: measured pixels in their own colour, the rest faded
function maskImg(px, w, h, on, alt) {
  const W = 120, k = W / w, H = Math.max(1, Math.round(h * k)), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), o = x.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { const sx = Math.min(w - 1, Math.floor(X / k)), sy = Math.min(h - 1, Math.floor(y / k)), i = sy * w + sx, j = (y * W + X) * 4, f = on && on[i] ? 0 : 0.86;
    for (let ch = 0; ch < 3; ch++) o.data[j + ch] = px[i * 4 + ch] * (1 - f) + 255 * f; o.data[j + 3] = 255; }
  x.putImageData(o, 0, 0); const im = new Image(); im.src = c.toDataURL('image/png'); im.alt = alt; im.width = W; im.height = H; return im;
}
function setHow(slip, mc, mine = false) {
  const old = qs('.how', slip); if (old) old.remove(); const h = howHTML(mc, mine); if (!h) return;
  qs('.lines', slip).insertAdjacentHTML('afterend', h); const box = qs('.how .masks', slip);
  try {
    const t = mc.tryon, s = mc.shop, fig = (im, cap) => { const f = document.createElement('figure'); f.append(im); f.insertAdjacentHTML('beforeend', '<figcaption>' + cap + '</figcaption>'); box.append(f); };
    if (t && t.masks && mc.px) fig(maskImg(mc.px.data, t.masks.w, t.masks.h, t.masks.measured || t.masks.changed, 'The pixels Clothsy changed, the garment that was measured; the rest faded.'), 'The pixels Clothsy changed = the garment we measured');
    if (s && s.masks) fig(maskImg(s.masks.img.data, s.masks.w, s.masks.h, s.masks.measured || s.masks.garment, (mine ? 'The product photo' : 'The shop photo') + ' with the garment cut from its background; the background faded.'), (mine ? 'Product' : 'Shop') + ' photo: the garment cut from its background');
  } catch { }
}
function slipHTML(head, opts = {}) {
  return '<section class="slip" aria-label="Read-out">' + head + '<div class="say row">' + (canSpeak ? '<button class="btn ghost" type="button" data-speak disabled>' + ICON.speak + 'Read it to me</button>' : '') + '</div>' +
    '<ul class="lines">' + (opts.lines || '') + '</ul><p class="total">' + (opts.total || '') + '</p>' + (opts.next ? '<div class="next">' + opts.next + '</div>' : '') + '</section>';
}
const garmentHead = g => '<h2>' + esc(g.title) + '</h2><p class="meta">' + credit(g) + '</p>';
async function printLines(slip, htmls) {
  const ul = qs('.lines', slip); let prev = null;
  for (const h of htmls) {
    const key = /data-k="(\w+)"/.exec(h)[1]; const old = qs('[data-k="' + key + '"]', ul);
    const t = document.createElement('template'); t.innerHTML = h.trim(); const li = t.content.firstChild; li.classList.add('in');
    if (old) old.replaceWith(li); else if (prev && prev.parentNode === ul) prev.after(li); else if (!prev) ul.prepend(li); else ul.append(li); prev = li;
    if (!reduce) await sleep(260);
  }
}
function wireSpeak(root, text) { const b = qs('[data-speak]', root); if (b) speakButton(b, text); }
const readPhoto = body => once('/api/read', body, () => readPhoto1(body));
async function readPhoto1(body) {
  const r = await fetch('/api/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The reader did not answer. Try again in a minute.'); return j;
}

// ---------- screens ----------
async function home() {
  const D = await DATA; const ex = D.checks.example; const g = ex && D.G[ex.garment]; const p = ex && D.P[ex.person]; const rd = ex && D.readings[ex.person + '_' + ex.garment];
  const proof = D.numbers && D.numbers.home ? '<p class="proof wide">' + (D.numbers.home_kept ? esc(D.numbers.home_kept) + ' ' : '') + esc(D.numbers.home) + ' <a href="https://github.com/ToukoUrsin/checked-try-on#the-number">How it was tested</a></p>' : '';
  view.innerHTML = '<div class="home"><div class="intro"><h1 tabindex="-1">Hear the try-on <span class="a">before you buy.</span></h1>' +
    '<p class="lede">Try a garment on with Clothsy, then hear the try-on read aloud: the colour, where it ends on the body and the sleeves. It measures the try-on\'s colour from the pixels and checks it against the shop\'s own photo; the AI\'s notes on print, collar and sleeves are said as the AI\'s, not checked. Made for shoppers who can\'t see the picture.</p>' +
    (ex && rd ? '<div class="row"><button class="btn primary big" type="button" id="hear" aria-pressed="false">' + ICON.speak + 'Hear the example</button></div>' : '') +
    '<div class="row second"><a class="btn ghost" href="#/pick" id="tryBtn">Try on a garment' + ICON.arrow + '</a><a class="btn ghost" href="#/read">Read me any photo</a><a class="btn ghost" href="#/shops">For shops</a></div>' + proof + '</div>' +
    (ex && rd ? '<div class="pair"><figure class="plate" style="--ar:' + ex.w + '/' + ex.h + '"><div class="pic"><img src="/catalogue/home.jpg" width="' + ex.w + '" height="' + ex.h + '" alt="AI-generated try-on: ' + esc(g.title) + ' on an AI-generated model." fetchpriority="high"><span class="tag">AI-generated try-on</span>' + '<span class="inset"><img src="' + ((D.compares[ex.person + '_' + ex.garment] || {}).photo ? '/catalogue/' + D.compares[ex.person + '_' + ex.garment].photo : '/catalogue/thumbs/' + g.id + '.jpg') + '" alt="The shop\'s photo of the garment, for comparison." loading="lazy"><span>Shop photo</span></span>' + '</div>' +
      '<figcaption>Saved example made with Clothsy. The model is AI-generated (' + esc(modelLabel(p)) + ').</figcaption></figure>' + slipHTML(garmentHead(g), { total: '<span>saved try-on · Clothsy · ' + D.numbers.example.latency_s.toFixed(1) + ' s</span><span>read-out and shop-photo check saved with it</span>' }) + '</div>' : '') + proof.replace('proof wide', 'proof narrow') + '</div>';
  if (ex && rd) { const slip = qs('.slip', view); const cx = D.compares[ex.person + '_' + ex.garment]; const sid = ex.person + '_' + ex.garment; const mc = await measureSoon({ tryon: '/catalogue/tryons/' + sid + '.jpg', person: personSrc(p), shop: cx && cx.photo ? '/catalogue/' + cx.photo : '/catalogue/thumbs/' + g.id + '.jpg' });
    const lines = cx ? firstIfDifferent([...readLines(rd, g, { mc, cmp: cx }), keptLine(cx, false, isBottom(g, rd))], cx, isBottom(g, rd)) : readLines(rd, g, { mc, cmp: null }), text = readText(rd, g, { mc, cmp: cx || null, shape: !!cx, extra: 'This is a saved try-on.' });
    await printLines(slip, lines); setHow(slip, mc); wireSpeak(slip, text);
    // the big button: read it aloud and print the slip again as it is spoken
    speakButton(qs('#hear', view), text, () => { qs('.lines', slip).innerHTML = ''; printLines(slip, lines); }); }
  const my = nav; status().then(s => { if (my !== nav || !s || isLive(s)) return; const b = qs('#tryBtn', view); if (b) b.innerHTML = 'Saved try-ons' + ICON.arrow; });
}

async function pick() {
  const D = await DATA; const s = await statusQuick(); const paused = !isLive(s);
  const has = g => [...D.saved].some(k => k.endsWith('_' + g.id)); const list = paused ? D.garments.filter(has) : D.garments; const nSaved = D.garments.filter(has).length;
  const item = g => { const on = !paused || has(g); const tag = paused ? (on ? '<em class="chip ready">Saved try-on</em>' : '<em class="chip">Paused</em>') : ''; const inner = '<span class="im"><img loading="lazy" src="/catalogue/thumbs/' + g.id + '.jpg" alt="">' + tag + '</span><b>' + esc(g.title) + '</b><small>' + esc(cap(g.garment_type)) + (g.object_date ? ' · ' + esc(g.object_date) : '') + '</small>';
    return '<li>' + (on ? '<a class="item" href="#/who/' + g.id + '">' + inner + '</a>' : '<span class="item off" aria-label="' + esc(g.title) + ', paused">' + inner + '</span>') + '</li>'; };
  view.innerHTML = '<a class="back" href="#/">' + ICON.back + 'Home</a><div class="head"><h1 tabindex="-1">Pick a garment</h1><p>' + D.garments.length + ' garments from the Smithsonian\'s open collection, free to use (CC0). ' + (paused ? (s && s.reason === 'visitor_limit' ? 'This network has used its live try-ons for today, so here are the ' : 'Live try-ons are paused, so here are the ') + nSaved + ' with a saved try-on. The other ' + (D.garments.length - nSaved) + ' come back with live try-ons, or with your own Clothsy key below.' : 'Pick one to try on.') + '</p></div>' +
    '<ul class="grid">' + list.map(item).join('') + '</ul>' + (paused ? '<div class="upload" style="max-width:560px;margin-top:28px">' + byoHTML + '</div>' : '');
  if (paused) wireByo(view);
}

const byoHTML = '<details class="byo"><summary>Have a Clothsy API key? Run try-ons live on your own credits</summary><p class="note">The key goes with your try-ons only. It is kept in this page\'s memory and never stored; a reload forgets it.</p><div class="row"><input type="password" id="byo" autocomplete="off" spellcheck="false" aria-label="Your Clothsy API key" placeholder="Clothsy API key"><button class="btn ghost" type="button" id="byoGo">Use my key</button></div><p class="err" role="alert" hidden></p></details>';
function wireByo(view) {
  const bi = qs('#byo', view), bg = qs('#byoGo', view), be = qs('.byo .err', view);
  bg.onclick = async () => { const k = bi.value.trim(); be.hidden = true; if (!k) { be.textContent = 'Paste your key first.'; be.hidden = false; return bi.focus(); } bg.disabled = true; bg.textContent = 'Checking…';
    const r = await fetch('/api/key-check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apiKey: k }) }).catch(() => null); const j = r ? await r.json().catch(() => ({})) : {};
    if (r && r.ok && j.ok) { byoKey = k; if (j.credits < 1) { byoKey = null; be.textContent = 'That key has no credits left.'; be.hidden = false; } else { status(); route(); return; } } else { be.textContent = j.error || 'Could not check the key. Try again.'; be.hidden = false; }
    bg.disabled = false; bg.textContent = 'Use my key'; };
  bi.onkeydown = e => { if (e.key === 'Enter') bg.click(); };
}
let myPhoto = null; // {url, check}, kept in memory only
async function who(gid) {
  const D = await DATA; const g = D.G[gid]; if (!g) return notFound();
  const st = Promise.resolve(await statusQuick()); models(); // start loading the photo check while the visitor chooses
  view.innerHTML = '<a class="back" href="#/pick">' + ICON.back + 'All garments</a>' +
    '<div class="chosen"><img src="/catalogue/thumbs/' + g.id + '.jpg" alt=""><div><b>' + esc(g.title) + '</b><small>' + credit(g) + '</small></div></div>' +
    '<div class="head" style="margin-top:22px"><h1 tabindex="-1">Who should wear it?</h1></div>' +
    '<div class="choices"><section aria-labelledby="h-m"><h2 id="h-m">An AI-generated model</h2><p class="sub">These people are not real; they were made with an image model for this demo. Saved try-ons show at once; live ones usually take about ' + liveTime(D).med + ' s (9 in 10 within ' + liveTime(D).p90 + ' s in our test), up to a minute when busy.</p>' +
    '<ul class="models"></ul></section>' +
    '<section aria-labelledby="h-y"><h2 id="h-y">Your own photo</h2><p class="sub">One full-length photo of you, head to feet, facing the camera. Fitted clothes and a plain wall work best.</p>' +
    '<div class="upload"><div class="file"><span class="btn ghost">' + ICON.camera + 'Choose or take a photo</span><input type="file" accept="image/jpeg,image/png" aria-label="Choose or take a full-length photo of yourself"></div>' +
    '<div class="preview" hidden><img alt="Your photo"><p class="note" role="status"></p></div>' +
    '<label class="check"><input type="checkbox" id="consent"> <span>This is a photo of me, I am 18 or over, and I agree to send it to Clothsy to make the try-on.</span></label>' +
    '<button class="btn primary" type="button" id="go" disabled>Try it on' + ICON.arrow + '</button><p class="err" hidden></p></div></section></div>';
  const drawModels = live => { qs('.models', view).innerHTML = [...D.people].sort((a, b) => D.saved.has(b.id + '_' + g.id) - D.saved.has(a.id + '_' + g.id)).map(p => { const s = D.saved.has(p.id + '_' + g.id); const inner = '<img loading="lazy" src="/catalogue/thumbs/' + p.id + '.jpg" alt=""><span><em' + (s ? ' class="ready"' : '') + '>' + (s ? 'Ready' : live ? 'Live · ~' + liveTime(D).med + ' s, up to 1 min' : 'Paused') + '</em><br>' + esc(modelLabel(p)) + '</span>'; return '<li>' + (s || live ? '<a href="#/r/' + g.id + '/' + p.id + '" aria-label="' + esc(modelLabel(p)) + (s ? ', saved try-on' : ', live try-on, usually about ' + liveTime(D).med + ' seconds, up to a minute when busy') + '">' + inner + '</a>' : '<span class="off" aria-label="' + esc(modelLabel(p)) + ', paused">' + inner + '</span>') + '</li>'; }).join(''); };
  drawModels(isLive(lastStatus));
  const inp = qs('input[type=file]', view), pv = qs('.preview', view), note = qs('.note', view), go = qs('#go', view), consent = qs('#consent', view), err = qs('.err', view);
  let ok = false; const upd = () => go.disabled = !(ok && consent.checked);
  consent.onchange = upd;
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return; ok = false; upd(); err.hidden = true;
    pv.hidden = false; note.className = 'note'; note.textContent = 'Checking your photo…';
    try {
      const url = await shrink(f); qs('img', pv).src = url;
      const m = await models(); const c = m.checkPersonPhoto(await loadImg(url));
      note.textContent = c.say; note.classList.toggle('bad', !c.ok || !c.full); speak(c.say);
      ok = c.ok; myPhoto = c.ok ? { url, check: c } : null; upd();
    } catch (e) { note.textContent = 'That file could not be read as a photo. Try a JPEG or PNG.'; note.classList.add('bad'); }
  };
  go.onclick = () => { if (go.disabled) return; go.disabled = true; location.hash = '/r/' + g.id + '/me'; };
  st.then(s => { if (s && !isLive(s)) { const ready = D.people.filter(p => D.saved.has(p.id + '_' + g.id)); const ul = qs('.models', view);
      if (ready.length) { ul.classList.add('few'); ul.innerHTML = ready.map(p => '<li><a href="#/r/' + g.id + '/' + p.id + '" aria-label="' + esc(modelLabel(p)) + ', saved try-on"><img loading="lazy" src="/catalogue/thumbs/' + p.id + '.jpg" alt=""><span><em class="ready">Ready</em><br>' + esc(modelLabel(p)) + '</span></a></li>').join(''); ul.insertAdjacentHTML('afterend', '<p class="more">' + (D.people.length - ready.length) + ' more models come back when live try-ons resume.</p>'); }
      else { ul.outerHTML = '<p class="more">No saved try-on of this garment yet, and live try-ons are paused. <a href="#/r/g13/p06">See a saved one</a>.</p>'; }
      qs('.choices .sub', view).textContent = 'These people are not real; they were made with an image model for this demo.'; qs('.upload', view).innerHTML = '<p class="note">' + (s.reason === 'visitor_limit' ? VISITOR_MSG : 'Live try-ons are paused right now, so your own photo can\'t be tried on today.') + ' You can still hear any photo of an outfit read aloud.</p><a class="btn ghost" href="#/read">Read me any photo</a>' +
        byoHTML;
      wireByo(view); } });
}
async function shrink(file, max = 1280) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.9);
}

let nav = 0;
// try-ons finished in this visit (memory only): Back and Forward show them again without asking Clothsy or the AI again
const DONE = new Map();
const doneKey = (g, p) => g.id + '/' + (p ? p.id : 'me:' + (myPhoto ? myPhoto.url.length + ':' + myPhoto.url.slice(-96) : ''));
const secs = ms => (ms / 1000).toFixed(1);
async function result(gid, pid) {
  const t0 = performance.now(); // the click: the hash changes on the click, so this is where the wait starts
  const my = ++nav; const D = await DATA; const g = D.G[gid]; const p = pid === 'me' ? null : D.P[pid];
  if (!g || (pid !== 'me' && !p)) return notFound();
  const key = doneKey(g, p), done = (pid !== 'me' || myPhoto) ? DONE.get(key) : null;
  if (!done) {
    if (pid === 'me' && !myPhoto) await statusQuick();
    if (pid === 'me' && !myPhoto && isLive(lastStatus)) { view.innerHTML = '<a class="back" href="#/who/' + g.id + '">' + ICON.back + 'Back</a><div class="head"><h1 tabindex="-1">Choose your photo again</h1><p>Your photo is kept only while this page is open, so it is gone after a reload.</p></div><a class="btn primary" href="#/who/' + g.id + '">Choose a photo</a>'; return; }
    if (!(p && D.saved.has(p.id + '_' + g.id))) { const s = await statusQuick(); if (my !== nav) return; if (s && !isLive(s) && !(p && await cachedTry(g.id, p.id))) { if (my !== nav) return; const vl = s.reason === 'visitor_limit'; view.innerHTML = '<a class="back" href="#/who/' + g.id + '">' + ICON.back + 'Change who wears it</a><div class="head"><h1 tabindex="-1">' + (vl ? 'Today\'s live try-ons are used' : 'Live try-ons are paused') + '</h1></div><div class="stop"><p>' + (vl ? VISITOR_MSG + ' Nothing was sent.' : p ? 'This try-on isn\'t saved, and the demo\'s live try-ons are paused right now, so nothing was sent.' : 'Live try-ons are paused right now, so your own photo can\'t be tried on today. Nothing was sent.') + '</p><div class="row"><a class="btn primary" href="' + (D.people.some(q => D.saved.has(q.id + '_' + g.id)) ? '#/who/' + g.id : '#/pick') + '">See the saved ones</a><a class="btn ghost" href="#/read">Read me any photo</a></div></div>'; return; } }
  }
  view.innerHTML = '<a class="back" href="#/who/' + g.id + '">' + ICON.back + 'Change who wears it</a><div class="result"><h1 tabindex="-1">' + esc(cap(g.garment_type)) + (p ? ' on an AI-generated model' : ' on you') + '</h1>' +
    '<div class="pair"><figure class="plate"><div class="pic"><div class="wait-art"><div><b aria-hidden="true">0 s</b><span class="w" role="status">' + (done ? 'Showing it again…' : 'Sending to Clothsy…') + '</span></div></div></div><figcaption>' + (p ? 'Model: AI-generated (' + esc(modelLabel(p)) + ').' : 'Your photo is used only for this try-on.') + '</figcaption></figure>' +
    slipHTML(garmentHead(g), { next: '<a class="btn primary" href="#/pick">Try another garment</a>', lines: waitLines(isBottom(g)) }) + '</div></div>';
  const pic = qs('.pic', view), slip = qs('.slip', view), clock = qs('.wait-art b', view); let w = qs('.wait-art .w', view);
  const showPic = (ti, res, status) => { pic.parentElement.style.setProperty('--ar', ti.naturalWidth + '/' + ti.naturalHeight); ti.alt = 'AI-generated try-on of the ' + g.garment_type + (p ? ' on an AI-generated model.' : ' on you.');
    pic.innerHTML = ''; pic.append(ti); pic.insertAdjacentHTML('beforeend', '<span class="tag">AI-generated try-on' + (res && res.live ? ' · live' : res && res.saved ? ' · saved' : '') + '</span>' + (res ? '<span class="inset"><img src="' + shopSrc(g, res, D, p) + '" alt="The shop\'s photo of the garment, for comparison." loading="lazy"><span>Shop photo</span></span>' : '') + (status ? '<span class="tag st" role="status">' + esc(status) + '</span>' : '')); w = qs('.tag.st', pic) || w; };
  if (done) { // shown again from this visit: same picture, same read-out, same measurement; no new calls
    try { const ti = await loadImg(done.res.url); if (my !== nav) return; showPic(ti, done.res); await printLines(slip, done.lines); setHow(slip, done.mc); qs('.total', slip).innerHTML = done.total + '<span>shown again from this visit: nothing sent again</span>'; if (done.res.repair && done.res.first && done.res.first.url) showFirst(pic, done.res, g); wireSpeak(view, done.text); sayBox.textContent = done.text; }
    catch (e) { DONE.delete(key); if (my === nav) route(); }
    return;
  }
  // elapsed seconds all through a live run: on the waiting card, then on the status tag once Clothsy's picture shows
  let lastState = ''; const tick = setInterval(() => { if (my !== nav) return clearInterval(tick); const el = Math.round((performance.now() - t0) / 1000) + ' s'; if (clock.isConnected) clock.textContent = el; else { const st = qs('.tag.st', pic); if (st) st.textContent = (lastState ? lastState + ' · ' : '') + el; } }, 500);
  sayBox.textContent = 'Making the try-on. This usually takes about ' + liveTime(D).med + ' seconds, up to a minute when busy.';
  let res, early = null, tPic = 0;
  try { res = await tryon(g, p, my, (s, firstUrl) => { w.textContent = s; lastState = s;
      // Clothsy's picture is ready while the server checks it: show it now, not after the check
      if (firstUrl && !early) { early = loadImg(firstUrl).then(ti => { if (my !== nav || tPic) return; tPic = performance.now(); showPic(ti, null, s); }, () => { }); } }); }
  catch (e) { clearInterval(tick); if (my !== nav) return; pic.innerHTML = '<div class="wait-art"><div>' + esc(e.message) + '</div></div>'; await printLines(slip, [lineHTML('colour', 'Colour', 'unsure', 'Not read', ''), lineHTML('hem', 'Length', 'unsure', 'Not read', ''), lineHTML('sleeve', 'Sleeves', 'unsure', 'Not read', '')]); speak(e.message); return; }
  clearInterval(tick); if (my !== nav) return;
  try {
    const ti = await loadImg(res.url); if (my !== nav) return; if (!tPic) tPic = performance.now();
    showPic(ti, res);
    const t1 = performance.now(); sayBox.textContent = 'Reading the try-on…'; const sid = p ? p.id + '_' + g.id : null, inCat = !!(sid && D.saved.has(sid));
    const saved = res.saved && inCat ? D.readings[sid] : null; const cbody = res.job ? { job: res.job } : { saved: sid };
    let tc = 0; const sc = res.saved && inCat ? D.compares[sid] : null; if (sc && sc.repair && !res.repair) { res.repair = sc.repair; res.first = sc.first; } const cmpP = sc ? Promise.resolve(sc) : res.verified ? Promise.resolve(res.check || null) : comparePhoto(cbody).then(c => { tc = performance.now(); return c; }, () => null);
    const mcP = measureSoon({ tryon: ti, person: p ? personSrc(p) : myPhoto && myPhoto.url, shop: shopSrc(g, res, D, p) }, 8000);
    const rd = saved || await readPhoto(cbody); if (my !== nav) return; const [mc, cmp] = await Promise.all([mcP, cmpP]); if (my !== nav) return;
    const tot = qs('.total', slip);
    const made = inCat ? 'saved try-on, made earlier with Clothsy' : res.live ? 'live try-on, made earlier for this same request (Clothsy ' + (+res.latency || 0).toFixed(1) + ' s' + (res.total_s ? ', ready ' + res.total_s.toFixed(1) + ' s after it started' : '') + '); shown again, no new credit used' : res.saved ? 'try-on made earlier today with Clothsy' + (res.latency ? ' (' + res.latency.toFixed(1) + ' s)' : '') : 'live try-on: picture ' + secs(tPic - t0) + ' s after your click (Clothsy ' + res.latency.toFixed(1) + ' s' + (res.repair && res.repair.latency ? ' + ' + res.repair.latency.toFixed(1) + ' s retry' : '') + (res.wait_s >= 0.1 ? ', waiting in the queue ' + res.wait_s.toFixed(1) + ' s' : '') + ')';
    tot.innerHTML = '<span>' + made + '</span><span>' + (saved ? 'read-out saved with it' : rd.cached ? (res.saved ? 'read earlier (same picture)' : 'read-out reused: Clothsy sent back a picture it had made before') : 'read in ' + secs(performance.now() - t1) + ' s') + '</span>';
    const lines = [...firstIfDifferent([...readLines(rd, g, { mc, cmp }), keptLine(cmp, false, isBottom(g, rd))], cmp, isBottom(g, rd)), ...(res.repair ? [fixLine(res)] : [])];
    await printLines(slip, lines); if (my !== nav) return; setHow(slip, mc);
    if (res.repair && res.first && res.first.url) showFirst(pic, res, g);
    if (cmp) tot.insertAdjacentHTML('beforeend', '<span>' + (cmp.saved || sc ? 'shop-photo check saved with it' : res.verified ? ((res.check_s || 0) < 0.1 ? 'check reused (same picture as an earlier try-on)' : 'checked against the shop photo in ' + res.check_s.toFixed(1) + ' s') : cmp.cached ? 'compared earlier (same pictures)' : 'compared live in ' + secs(tc - t1) + ' s') + '</span>');
    if (mc && mc.tryon) tot.insertAdjacentHTML('beforeend', '<span>colour measured in this browser (CIELAB, CIEDE2000)</span>');
    if (!res.saved) tot.insertAdjacentHTML('beforeend', '<span>read-out ready ' + secs(performance.now() - t0) + ' s after your click</span>');
    const text = readText(rd, g, { mc, cmp, shape: true, extra: [fixText(res), res.saved && !res.live ? 'This is a saved try-on.' : ''].filter(Boolean).join(' ') }); wireSpeak(view, text); sayBox.textContent = text;
    DONE.set(key, { res, lines, mc, total: tot.innerHTML, text });
  } catch (e) { if (my !== nav) return; await printLines(slip, [lineHTML('colour', 'Colour', 'flag', esc(e.message), '', 'flag')]); }
}
// the first try changed a detail: the server asked Clothsy once more with the shop's next photo and the changed detail named in the title
function shopSrc(g, res, D, p) { const sc = res.saved && p ? D.compares[p.id + '_' + g.id] : null; if (sc && sc.photo) return '/catalogue/' + sc.photo; const r = res.repair || (sc && sc.repair), f = res.first || (sc && sc.first); const n = r && r.used && r.photo ? r.photo : res.photo || (f && f.photo) || (g.pick && g.pick[0]); return n ? '/catalogue/listing/' + g.id + '/' + n + '.jpg' : '/catalogue/' + (g.file || 'garments/' + g.id + '.jpg'); }
function fixedFields(res) { const a = ((res.first && res.first.check && res.first.check.changed) || []).map(x => x.field); const b = new Set(((res.repair && res.repair.check && res.repair.check.changed) || []).map(x => x.field)); return { was: a, fixed: a.filter(f => !b.has(f)) }; }
function fixLine(res) { const r = res.repair; if (!r) return ''; if (r.error) return lineHTML('fix', 'Second try', 'unsure', 'The retry failed', esc(r.error)); const f = fixedFields(res); const how = 'retried with shop photo ' + r.photo + ' and the shop\'s words in the request' + (r.latency ? ', ' + r.latency.toFixed(1) + ' s' : '');
  if (r.used && f.fixed.length) return lineHTML('fix', 'Second try', 'ai', 'The AI says the second try fixed the ' + esc(andList(f.fixed.map(x => FW[x] || x))), AI_NOTE + ' · the AI said the first try changed the ' + esc(andList(f.was.map(x => FW[x] || x))) + '; ' + how);
  return lineHTML('fix', 'Second try', 'ai', 'Asked again; the AI says it still changed', AI_NOTE + ' · the AI said the first try changed the ' + esc(andList(f.was.map(x => FW[x] || x))) + '; ' + how + '. Showing the closer one.'); }
function fixText(res) { const r = res.repair; if (!r || r.error) return ''; const f = fixedFields(res); if (r.used && f.fixed.length) return 'Clothsy\'s first try changed the ' + andList(f.was.map(x => FW[x] || x)) + '. I asked again with the shop\'s other photo, and the ' + andList(f.fixed.map(x => FW[x] || x)) + (f.fixed.length > 1 ? ' now match.' : ' now matches.'); return 'Clothsy\'s first try changed the ' + andList(f.was.map(x => FW[x] || x)) + '. I asked again, and it still did.'; }
function showFirst(pic, res, g) { const fig = pic.closest('figure'); if (!fig || qs('.firsttry', fig)) return; const u = res.repair.used ? res.first.url : res.repair.url; if (!u) return; fig.insertAdjacentHTML('beforeend', '<div class="firsttry"><img src="' + esc(u) + '" alt="' + (res.repair.used ? 'Clothsy\'s first try, before the fix.' : 'Clothsy\'s second try, which still changed it.') + '" loading="lazy"><span>' + (res.repair.used ? 'First try, before the fix' : 'Second try') + '</span></div>'); }
async function tryon(g, p, my, onState) {
  const body = p ? { garment: g.id, model: p.id } : { garment: g.id, photo: myPhoto.url, consent: true }; if (byoKey) body.apiKey = byoKey;
  const r = await fetch('/api/tryon', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 200 && j.status === 'success') return { url: j.url, saved: !!j.saved, live: j.made === 'live', latency: j.latency || 0, total_s: j.total_s || 0, wait_s: j.wait_s, photo: j.photo, verified: !!j.check, check: j.check || null };
  if (r.status !== 202) throw new Error(j.reason === 'visitor_limit' ? VISITOR_MSG : j.error || 'The try-on service did not answer. Try again in a minute.');
  for (;;) {
    await sleep(1500); if (my !== nav) throw new Error('cancelled');
    const s = await getJSON('/api/job/' + j.job, null); if (!s) continue;
    if (s.status === 'queued') onState(s.position > 1 ? 'In the queue: ' + (s.position - 1) + ' ahead of you' : 'Next in the queue');
    else if (s.status === 'uploading') onState('Sending to Clothsy…');
    else if (s.status === 'pending') onState('Clothsy is making the try-on…');
    else if (s.status === 'checking') onState(s.repair ? 'Checking the second try…' : 'Made by Clothsy. Checking it against the shop photo…', s.repair ? null : s.first && s.first.url);
    else if (s.status === 'repairing') onState('Clothsy changed the ' + andList(((s.first && s.first.check && s.first.check.changed) || []).map(x => FW[x.field] || x.field)) + '. Asking again…');
    else if (s.status === 'success') return { url: s.url, saved: false, latency: s.latency, photo: s.photo, wait_s: s.wait_s, job: j.job, verified: s.check !== undefined, check: s.check, first: s.first, repair: s.repair, clothsy_s: s.clothsy_s, check_s: s.check_s, total_s: s.total_s };
    else if (s.status === 'failed') throw new Error('The try-on failed (' + (s.error || 'unknown') + '). No credit was used. Try another photo or garment.');
  }
}

// any photo of a person in an outfit (a try-on from another shop, or a photo of you): read it aloud
async function readAny() {
  view.innerHTML = '<a class="back" href="#/">' + ICON.back + 'Home</a><div class="head"><h1 tabindex="-1">Read me a photo</h1><p>Any photo of a person in an outfit: a try-on from another shop, or a photo of you. I\'ll say the colour, where the garment ends and the sleeves.</p></div>' +
    '<div class="upload" style="max-width:560px"><div class="file"><span class="btn ghost">' + ICON.camera + '<span class="fl">Choose or take a photo</span></span><input type="file" accept="image/jpeg,image/png" aria-label="Choose or take a photo of a person in an outfit"></div>' +
    '<div class="picked" hidden><img alt=""><span></span></div><p class="note" role="status" hidden></p>' +
    '<label class="listing"><span>The shop\'s listing <small>(optional)</small></span><textarea id="listing" rows="2" placeholder="Paste the product name or description, e.g. Navy midi dress, long sleeves"></textarea><small>I\'ll check the colour, length and sleeves against it.</small></label>' +
    '<div class="listing prodbox"><span>The shop\'s product photo <small>(optional)</small></span><div class="file"><span class="btn ghost">' + ICON.camera + '<span class="fl2">Add the product photo</span></span><input type="file" id="prod" accept="image/jpeg,image/png" aria-label="Add the shop\'s product photo (optional)"></div><div class="picked prodp" hidden><img alt=""><span></span></div><small>The AI compares the photo with it: a colour difference is flagged as the AI\'s comparison, not measured (measuring needs the photo from before a try-on); print, collar and sleeves are noted, not checked.</small></div>' +
    '<label class="check"><input type="checkbox" id="consent"> <span>I may use this photo, and anyone in it is me or agreed to it and is 18 or over. It is sent to an AI model to be read and is not kept by this site.</span></label>' +
    '<button class="btn primary" type="button" id="go" disabled aria-describedby="hint">Read it' + ICON.arrow + '</button><p class="hint" id="hint"></p><p class="err" role="alert" hidden></p></div><div class="out" aria-live="off"></div>';
  const inp = qs('input[type=file]', view), go = qs('#go', view), consent = qs('#consent', view), err = qs('.err', view), out = qs('.out', view), picked = qs('.picked', view), note = qs('.note', view);
  let url = null, prodUrl = null, bw = false, cropped = false, okPerson = false, busy = false, done = false; models();
  const pinp = qs('#prod', view), prodp = qs('.prodp', view);
  pinp.onchange = async () => { const f = pinp.files && pinp.files[0]; if (!f) return; err.hidden = true; try { prodUrl = await shrink(f, 1600); } catch { prodUrl = null; prodp.hidden = true; return fail('That product photo could not be read. Try a JPEG or PNG.'); } prodp.hidden = false; qs('img', prodp).src = prodUrl; qs('span', prodp).textContent = f.name; qs('.fl2', view).textContent = 'Change the product photo'; };
  const hint = qs('.hint', view); const upd = () => { go.disabled = busy || !(url && okPerson && consent.checked); go.hidden = done; hint.textContent = busy || done || !go.disabled || !err.hidden ? '' : !url ? 'Choose a photo first.' : !okPerson ? '' : 'Tick the box to say you may use this photo.'; }; consent.onchange = upd; upd();
  const fail = m => { err.textContent = m; err.hidden = false; };
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return; err.hidden = true; note.hidden = true; out.innerHTML = ''; sayBox.textContent = ''; consent.checked = false; done = false; window.speechSynthesis && speechSynthesis.cancel(); okPerson = false; url = null; upd();
    try { url = await shrink(f); } catch { picked.hidden = true; return fail('That file could not be read as a photo. Try a JPEG or PNG.'); }
    picked.hidden = false; qs('img', picked).src = url; qs('span', picked).textContent = f.name; qs('.fl', view).textContent = 'Choose another photo';
    note.hidden = false; note.className = 'note'; note.textContent = 'Looking for a person…';
    try { const li = await loadImg(url); if (isBlankImg(li)) { url = null; okPerson = false; note.hidden = true; picked.hidden = true; upd(); return fail('I can\'t see anything in this photo: it looks blank or like noise. Try a photo of someone wearing the outfit.'); } bw = isGreyImg(li); const m = await Promise.race([models(), new Promise(ok => setTimeout(() => ok(null), 2500))]); if (!m) { okPerson = true; cropped = false; note.textContent = 'Ready. (The person check is still loading, so I\'ll read the photo as it is.)'; if (bw) note.textContent += ' The photo is black and white or tinted, so I can\'t say the colour.'; upd(); return; } const c = m.checkPersonPhoto(li);
      okPerson = true; const none = !c.ok && c.code === 'NO_PERSON'; cropped = none ? 'none' : !c.issues ? false : c.issues.some(x => /sitting/.test(x)) ? 'seated' : c.issues.some(x => /feet/.test(x));
      note.textContent = none ? 'The pose check could not find a person, so the length will be the AI\'s alone, not measured. You can still try.' : c.code === 'MANY' ? 'More than one person: I\'ll read the main one.' : cropped ? cap(cropWhy(cropped)) + ', so the length will be a guess.' : c.partial ? 'A person, found on a closer look. Ready.' : 'A person in full view. Ready.'; if (bw) note.textContent += ' The photo is black and white or tinted, so I can\'t say the colour.'; note.classList.toggle('bad', none);
    } catch { okPerson = true; note.hidden = true; }
    upd();
  };
  go.onclick = async () => {
    if (go.disabled) return; busy = true; err.hidden = true; sayBox.textContent = ''; upd(); const mine = nav;
    go.innerHTML = ICON.wait + 'Reading your photo…'; out.setAttribute('aria-busy', 'true');
    out.innerHTML = '<div class="pair"><figure class="plate"><div class="pic"><img alt="The photo you chose."></div></figure>' + slipHTML('<h2 tabindex="-1">Your photo</h2>', { lines: waitLines() }) + '</div>';
    const im = qs('img', out); im.onload = () => qs('.plate', out).style.setProperty('--ar', im.naturalWidth + '/' + im.naturalHeight); im.src = url;
    qs('.slip', out).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    try { const t1 = performance.now(); let tc = 0; const cmpP = prodUrl ? comparePhoto({ photo: url, product: prodUrl, consent: true }).then(c => { tc = performance.now(); return c; }, () => null) : null;
      const rd0 = await readPhoto({ photo: url, consent: true, noperson: cropped === 'none' }); if (mine !== nav) return; const rd = bw ? { ...rd0, bw: true } : rd0;
      const slip = qs('.slip', out); const took = rd.cached ? 'read earlier (same photo)' : 'read in ' + ((performance.now() - t1) / 1000).toFixed(1) + ' s';
      if ((!rd.colour && !rd.hem && !rd.sleeve) || /no (garment|clothing)|not visible|^none$/i.test(rd.garment || '')) { out.innerHTML = ''; fail('I couldn\'t find any clothing in this photo. Try a photo of someone wearing the outfit.'); speak('I couldn\'t find any clothing in this photo.'); }
      else { const gl = parseListing(qs('#listing', view).value); if (nameOf(rd, gl)) qs('h2', slip).textContent = cap(nameOf(rd, gl)); const mc = prodUrl && !bw ? await measureSoon({ shop: prodUrl }) : null; if (mine !== nav) return;
        await printLines(slip, [...readLines(rd, gl, { cropped, mc, cmp: cmpP ? 'wait' : undefined, mine: true }), ...(cmpP ? [lineHTML('kept', 'Vs product photo, shape', 'wait', 'The AI is comparing it with the product photo…', '', 'wait')] : [])]); if (mine !== nav) return; if (isBottom(gl, rd)) { const sl = qs('[data-k="sleeve"]', slip); if (sl) sl.remove(); }
        let cmp = cmpP ? await cmpP : null; if (cmp && bw && cmp.changed) cmp = { ...cmp, changed: cmp.changed.filter(x => x.field !== 'colour') }; if (mine !== nav) return; if (cmpP) await printLines(slip, [bw ? lineHTML('same', 'Colour vs product photo', 'unsure', 'Not compared', 'the photo is black and white or tinted', 'flag') : sameLine(mc, cmp, true) || lineHTML('same', 'Colour vs product photo', 'unsure', 'Not compared', '', 'flag'), keptLine(cmp, true, isBottom(gl, rd))]); { const kl = qs('[data-k="kept"].flag', slip); if (kl) qs('.lines', slip).prepend(kl); } if (mc) setHow(slip, mc, true);
        qs('.total', slip).innerHTML = '<span>' + took + '</span><span>' + (gl ? 'checked against your listing' : 'no listing to check against') + '</span>' + (cmp ? '<span>' + (cmp.cached ? 'compared earlier (same photos)' : 'compared with the product photo in ' + secs(tc - t1) + ' s') + '</span>' : ''); const text = readText(rd, gl, { cropped, mc, cmp, mine: true, shape: !!cmpP }); wireSpeak(out, text); sayBox.textContent = text; done = true;
        slip.insertAdjacentHTML('beforeend', '<div class="next"><button class="btn ghost" type="button" id="again">Read another photo</button></div>'); qs('#again', slip).onclick = () => { inp.value = ''; qs('#listing', view).value = ''; pinp.value = ''; prodUrl = null; prodp.hidden = true; qs('.fl2', view).textContent = 'Add the product photo'; bw = false; out.innerHTML = ''; sayBox.textContent = ''; consent.checked = false; err.hidden = true; picked.hidden = true; note.hidden = true; url = null; okPerson = false; done = false; qs('.fl', view).textContent = 'Choose or take a photo'; upd(); window.scrollTo(0, 0); inp.click(); };
        qs('h2', slip).focus({ preventScroll: true }); } }
    catch (e) { if (mine !== nav) return; out.innerHTML = ''; fail(e.message); speak(e.message); }
    out.removeAttribute('aria-busy'); go.innerHTML = 'Read it' + ICON.arrow; busy = false; upd();
  };
}

// for shops: every saved try-on's measured colour check against the shop's own photo (eval3/catalogue_colour.mjs -> public/catalogue/measured.json),
// the AI's shape notes only collapsed under it, marked not checked, with the AI labellers' verdict beside them
async function shops() {
  const D = await DATA; const MS = ((await getJSON('/catalogue/measured.json', null)) || {}).rows || {}; const N = D.numbers && D.numbers.shops_colour;
  const ids = [...D.saved].filter(id => D.compares[id]);
  const row = id => { const [pid, gid] = id.split('_'); const g = D.G[gid], c = D.compares[id], m = MS[id], bottom = isBottom(g); const ch = shapeOnly(c, bottom);
    const [ic, head, note] = !m ? ['unsure', 'Colour not measured', ''] : m.verdict === 'same' ? ['ok', 'Same colour as the shop photo', 'measured from the pixels, no AI · CIEDE2000 ' + m.dE.toFixed(1) + ', under ' + m.threshold + ' counts as the same']
      : m.verdict === 'differs' ? ['flag', 'The colour differs from the shop photo', 'measured from the pixels, no AI · CIEDE2000 ' + m.dE.toFixed(1) + ', ' + m.threshold + ' or more counts as different'] : ['unsure', 'Colour not measured', lowerFirst(m.reason).replace(/\.$/, '')];
    const notes = ch.some(x => x.field === 'type') || ch.length >= 4 ? 'The AI says it may be a different garment' : ch.length ? 'The AI says the ' + andList(ch.map(x => FW[x.field] || x.field)) + ' may differ' : 'The AI saw no difference in ' + (bottom ? 'the print' : 'print, collar or sleeves');
    const lab = c.labels ? 'Held-out test, two AI labellers: ' + (c.labels.agreed.length ? andList(c.labels.agreed.map(x => FW[x] || x)) + ' changed' : 'garment kept') : 'Not labelled in the held-out test';
    return '<li><a href="#/r/' + gid + '/' + pid + '"><span class="pp"><img src="/catalogue/thumbs/' + gid + '.jpg" alt="" loading="lazy"><img src="/catalogue/tryons/' + id + '.jpg" alt="" loading="lazy"></span><span class="tx"><b>' + esc(g.title) + '</b>' +
      '<em class="m-' + ic + '">' + ICON[ic] + '<span>' + esc(head) + '</span></em>' + (note ? '<small>' + esc(note) + '</small>' : '') + '</span></a>' +
      '<details class="notes"><summary>AI shape notes, not checked</summary><p>' + esc(notes) + '.' + (ch.length ? ' ' + ch.map(x => esc(cap(FW[x.field] || x.field)) + ': shop photo ' + esc(x.shop.toLowerCase()) + ', try-on ' + esc(x.tryon.toLowerCase())).join('. ') + '.' : '') + '</p><p class="lab">' + esc(lab) + '</p></details></li>'; };
  const snip = '<script src="' + location.origin + '/embed.js" defer></' + 'script>\n<div data-hear-tryon="#tryon-img" data-product="#product-img" data-listing="#product-title"></div>';
  const sub = N ? 'The colour of each saved Clothsy try-on, measured from the pixels against the shop\'s own photo: the same on ' + N.same + ' of ' + N.n + ', different on ' + N.differs + ', and not measured on ' + N.refused + ', each with the reason. ' +
      (N.labelled_colour_change_both === 0 ? 'Two AI labellers checked ' + N.labelled + ' of them and agreed that none changed colour, so a "differs" here is not a proven catch. ' : '') +
      (N.shape_notes ? 'Under each, collapsed: the AI\'s notes on print, collar and sleeves (a possible difference on ' + N.shape_notes.described + ' of ' + N.shape_notes.of + '). They are AI descriptions, not checks, shown with what two AI labellers decided.' : '')
    : 'The colour of each saved Clothsy try-on, measured against the shop\'s own photo.';
  view.innerHTML = '<a class="back" href="#/">' + ICON.back + 'Home</a><div class="head"><h1 tabindex="-1">For shops</h1><p>A try-on can quietly change your garment. Check each one against your own product photo before a shopper sees it, and give shoppers who can\'t see the picture a button that reads it aloud.</p></div>' +
    '<h2 class="sh">Your try-ons, colour checked</h2><p class="sub">' + esc(sub) + '</p><ul class="shoplist">' + ids.map(row).join('') + '</ul>' +
    (D.numbers && (D.numbers.shops || D.numbers.home_kept) ? '<p class="proof">' + esc(D.numbers.shops || D.numbers.home_kept) + ' <a href="https://github.com/ToukoUrsin/checked-try-on#did-the-try-on-keep-the-garment">How it was tested</a></p>' : '') +
    '<h2 class="sh">Put it on your product page</h2><p class="sub">Two lines next to your Try It On button. The try-on and product images must be readable by your page (same site, or served with CORS). data-listing is optional: point it at your product title or description, and a colour, length or sleeve the try-on says differently from your own words is said aloud. Photos are not kept.</p><pre class="snip"><code>' + esc(snip) + '</code></pre>' +
    '<div class="row"><a class="btn primary" href="/demo-shop.html">See it on a demo product page' + ICON.arrow + '</a></div>';
}
function notFound() { document.title = 'Not found · Checked Try-On'; view.innerHTML = '<div class="head"><h1 tabindex="-1">Nothing here</h1><p>That page does not exist.</p></div><a class="btn primary" href="#/">Home</a>'; }

// ---------- router ----------
const TITLES = { '': 'Checked Try-On', pick: 'Pick a garment · Checked Try-On', who: 'Who should wear it? · Checked Try-On', r: 'Your try-on, read aloud · Checked Try-On', read: 'Read me a photo · Checked Try-On', shops: 'For shops · Checked Try-On' };
async function route() {
  if (canSpeak) speechSynthesis.cancel(); sayBox.textContent = ''; if (liveEl.hidden) status();
  if (location.hash && !location.hash.startsWith('#/')) { if (route.ran) return; history.replaceState(null, '', '#/'); }
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); nav++;
  document.title = TITLES[parts[0] || ''] || TITLES[''];
  const first = !route.ran; route.ran = true;
  if (!parts.length) await home(); else if (parts[0] === 'pick') await pick(); else if (parts[0] === 'who') await who(parts[1]); else if (parts[0] === 'r') await result(parts[1], parts[2]); else if (parts[0] === 'read') await readAny(); else if (parts[0] === 'shops') await shops(); else notFound();
  if (!first) { window.scrollTo(0, 0); const h = qs('h1', view); if (h) h.focus({ preventScroll: true }); }
}
addEventListener('hashchange', route); route();
