// Checked Try-On: hash-routed, one thing per screen.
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
  camera: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 6.5h3l1.5-2h6l1.5 2h3v9h-15z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="10" cy="10.5" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};

// ---------- data ----------
const DATA = Promise.all([getJSON('/catalogue/garments.json', []), getJSON('/catalogue/people.json', []), getJSON('/catalogue/checks.json', {}), getJSON('/numbers.json', null), getJSON('/catalogue/tryons/index.json', []), getJSON('/catalogue/readings.json', {}), getJSON('/catalogue/compares.json', {})])
  .then(([g, p, checks, numbers, saved, readings, compares]) => ({ compares, G: Object.fromEntries(g.map(x => [x.id, x])), garments: g, P: Object.fromEntries(p.map(x => [x.id, x])), people: p, checks, numbers, saved: new Set(saved), readings }));
const modelLabel = p => p.short || (p.description || '').split(' — ')[0];
const credit = g => esc(g.object_date ? g.object_date + ' · ' : '') + 'Smithsonian NMAAHC · <a href="' + esc(g.source_url) + '" target="_blank" rel="noopener">CC0</a>';

// ---------- photo check for the try-on upload: loaded lazily, never blocks the first screen ----------
let modelsP = null;
const models = () => modelsP ||= import('/js/measure.js').then(async m => { await m.initModels('/'); return m; });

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
async function status() { const s = await getJSON('/api/status', null); if (!s) return null; lastStatus = s; liveEl.hidden = false; liveEl.dataset.on = isLive(s) ? '1' : '0'; liveEl.textContent = byoKey ? 'Live on your key' : s.live ? 'Live try-ons on' : 'Try-ons paused'; return s; }
let lastStatus = null; let byoKey = null; // a visitor's own Clothsy key: memory only, gone on reload
const isLive = s => !!(byoKey || (s && s.live));
// a live try-on made earlier today is kept on the server; ask for it before saying "paused"
async function cachedTry(gid, pid) { try { const r = await fetch('/api/tryon', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ garment: gid, model: pid }) }); if (r.status !== 200) return false; const j = await r.json(); return j.status === 'success'; } catch { return false; } }
const statusQuick = () => Promise.race([status(), new Promise(ok => setTimeout(() => ok(lastStatus), 3000))]);

// ---------- read-out ----------
// sleeve classes, coarse: the listing gives one word, the read-out one of seven phrases
const SLV_CLASS = { 'sleeveless': 0, 'short sleeves': 1, 'short sleeves that end just above your elbow': 1, 'sleeves that end at your elbow': 2, 'three-quarter sleeves that end on your forearm': 3, 'long sleeves that reach your wrist': 4, 'long sleeves that run over your hands': 4 };
const LIST_CLASS = { none: 0, short: 1, elbow: 2, 'three-quarter': 3, long: 4 };
const LIST_WORDS = { none: 'no sleeves', short: 'short sleeves', elbow: 'elbow-length sleeves', 'three-quarter': 'three-quarter sleeves', long: 'long sleeves' };
function sleeveVsListing(rd, g) {
  if (!g || !rd.sleeve || !(g.sleeve in LIST_CLASS)) return null;
  const a = SLV_CLASS[rd.sleeve], b = LIST_CLASS[g.sleeve];
  return { agree: a === b || (a > 0 && b > 0 && Math.abs(a - b) === 1), listing: LIST_WORDS[g.sleeve] };
}
// a line ticked against the listing, but the shop-photo check says that detail may differ: don't leave the tick
function reconcile(root, cmp) { if (!cmp || !cmp.changed) return; const at = { colour: 'colour', pattern: 'colour', sleeves: 'sleeve', length: 'hem' };
  for (const ch of cmp.changed) { const li = at[ch.field] && root.querySelector('li.line[data-k="' + at[ch.field] + '"]'); if (!li || li.classList.contains('flag')) continue; const n = li.querySelector('.n'); if (n && !/shop photo/.test(n.textContent)) n.textContent += '; the shop photo check says the ' + (FW[ch.field] || ch.field) + ' may differ'; li.querySelector('.ic').innerHTML = ICON.unsure; } }
function lineHTML(key, label, icon, value, note = '', cls = '') {
  return '<li class="line ' + cls + '" data-k="' + key + '"><span class="ic">' + ICON[icon] + '</span><span class="k">' + esc(label) + '</span><span class="v">' + value + '</span>' + (note ? '<span class="n">' + note + '</span>' : '') + '</li>';
}
const waitLines = () => lineHTML('colour', 'Colour', 'wait', 'Waiting for the picture', '', 'wait') + lineHTML('hem', 'Length', 'wait', 'Waiting for the picture', '', 'wait') + lineHTML('sleeve', 'Sleeves', 'wait', 'Waiting for the picture', '', 'wait');
const FAM = { red: 'red', burgundy: 'red', maroon: 'red', crimson: 'red', wine: 'red', scarlet: 'red', ruby: 'red', cherry: 'red', brick: 'red', oxblood: 'red', rust: 'red orange', pink: 'pink', rose: 'pink', blush: 'pink', magenta: 'pink purple', fuchsia: 'pink purple', coral: 'pink orange', salmon: 'pink orange', orange: 'orange', peach: 'orange pink light', apricot: 'orange', champagne: 'light yellow', yellow: 'yellow', mustard: 'yellow', gold: 'yellow', golden: 'yellow', green: 'green', olive: 'green', mint: 'green', sage: 'green', emerald: 'green', teal: 'green blue', turquoise: 'blue green', aqua: 'blue green', blue: 'blue', navy: 'blue', cobalt: 'blue', denim: 'blue', cornflower: 'blue', sky: 'blue', indigo: 'blue purple', purple: 'purple', lilac: 'purple', lavender: 'purple', violet: 'purple', plum: 'purple', mauve: 'purple pink', brown: 'brown', tan: 'brown', camel: 'brown', taupe: 'brown grey', chocolate: 'brown', khaki: 'brown green', beige: 'brown light', white: 'light', ivory: 'light', cream: 'light', ecru: 'light', 'off-white': 'light', silver: 'grey light', grey: 'grey', gray: 'grey', charcoal: 'grey black', black: 'black' };
const famsOf = s => new Set(String(s || '').toLowerCase().split(/[^a-z-]+/).flatMap(w => (FAM[w] || '').split(' ').filter(Boolean)));
// the listing's main colour: the words before "with" or "on" ("red on white (print)" -> red); "/" and "and" give alternatives
// a print ("red on white (print)", "black with pink stripes") has several colours: a one-word read-out of any of them is not a mismatch
const isPrint = s => /print|stripe|dots|floral|check| with | on /.test(s);
function colourVsListing(rd, g) { if (!g || !g.colour_name || !rd.colour) return null; const print = isPrint(g.colour_name); const main = g.colour_name.replace(/ \(print\)/, '').split(/ with | on /)[0]; const a = famsOf(rd.colour), b = famsOf(main); if (!a.size || !b.size) return null;
  // the colour read says whether there is a print; a listing print on a plain garment is a mismatch too
  const plain = print && rd.say != null && !rd.print; return { agree: !plain && [...a].some(x => b.has(x)), plain, listing: g.colour_name, print }; }
// a pasted listing (or a catalogue title): colour, sleeve and length words, no AI
const HEM_I = ['above your waist (cropped)', 'at your hips', 'at the top of your thighs', 'at mid-thigh', 'just above your knee', 'at your knee', 'just below your knee', 'at mid-calf', 'at your lower calf', 'at your ankle', 'to the floor'];
const LEN = [[/\bmini\b/, 'mini', [2, 4]], [/knee[- ]length|\bknee\b/, 'knee-length', [4, 6]], [/\bmidi\b|tea[- ]length|calf[- ]length/, 'midi', [6, 8]], [/\bmaxi\b|ankle[- ]length|floor[- ]length|full[- ]length|\bgown\b/, 'maxi', [9, 10]]];
function lengthOf(text) { const t = String(text || '').toLowerCase(); for (const [re, word, range] of LEN) if (re.test(t)) return { word, range }; return null; }
function parseListing(text) {
  const t = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim(); if (!t) return null;
  const cols = []; let run = []; for (const w of t.split(/[^a-z-]+/)) { if (FAM[w]) run.push(w); else { if (run.length) cols.push(run.join(' ')); run = []; } } if (run.length) cols.push(run.join(' '));
  const print = /print|floral|stripe|dots|check|plaid|pattern/.test(t);
  // sleeve words written out beat what a garment type implies ("tank top with long sleeves" -> long)
  const sleeve = /sleeveless|strapless|spaghetti/.test(t) ? 'none' : /three[- ]quarter|3\/4/.test(t) ? 'three-quarter' : /elbow/.test(t) ? 'elbow' : /long[- ]sleeve/.test(t) ? 'long' : /short[- ]sleeve|cap[- ]sleeve/.test(t) ? 'short' : /\bcami|tank|halter/.test(t) ? 'none' : /t-shirt|\btee\b/.test(t) ? 'short' : null;
  return { colour_name: cols.length ? [...new Set(cols)].slice(0, 3).join(' and ') + (print && cols.length ? ' (print)' : '') : null, sleeve, len: lengthOf(t), pasted: true };
}
function hemVsListing(rd, g) { const L = g && (g.len || lengthOf(g.title)); const i = HEM_I.indexOf(rd.hem); if (!L || i < 0) return null; return { agree: i >= L.range[0] && i <= L.range[1], listing: L.word }; }
const ends = h => h === 'to the floor' ? 'reaches the floor' : 'ends ' + h;
// try-on vs the shop's own product photo: what may differ. Tested on 30 new garments (eval2): it found 3 of the 4 changes two labellers agreed on, and also flagged 10 of the 26 try-ons they judged unchanged, so it says "may differ", never "changed".
const FW = { colour: 'colour', pattern: 'print or surface', collar: 'collar', sleeves: 'sleeves', length: 'length', type: 'garment type' };
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const diffList = (c, mine) => c.changed.map(x => esc(FW[x.field] || x.field) + ': shop photo ' + esc(x.shop.toLowerCase()) + (mine ? ', your photo ' : ', try-on ') + esc(x.tryon.toLowerCase())).join(' · ');
function keptLine(c, mine = false) {
  if (!c) return lineHTML('kept', 'Vs shop photo', 'unsure', 'I could not compare it with the shop photo.', '', 'flag');
  if (c.changed.some(x => x.field === 'type') || c.changed.length >= 4) return lineHTML('kept', 'Vs shop photo', 'flag', 'May be a different garment', diffList(c, mine), 'flag');
  if (!c.changed.length) return lineHTML('kept', 'Vs shop photo', 'ok', 'Looks the same', 'colour, print, collar and sleeves match the shop photo');
  return lineHTML('kept', 'Vs shop photo', 'flag', 'The ' + esc(andList(c.changed.map(x => FW[x.field] || x.field))) + ' may differ', diffList(c, mine), 'flag');
}
function keptText(c, mine = false) {
  if (!c) return '';
  const src = mine ? 'the product photo' : 'the shop photo', it = mine ? 'your photo' : 'the try-on';
  const each = c.changed.map(x => cap(FW[x.field] || x.field) + ': ' + x.shop.toLowerCase().replace(/\.$/, '') + ' in ' + src + ', ' + x.tryon.toLowerCase().replace(/\.$/, '') + ' in ' + it + '.').join(' ');
  if (c.changed.some(x => x.field === 'type') || c.changed.length >= 4) return 'This may be a different garment from ' + src + '. ' + each;
  if (!c.changed.length) return 'It looks the same as ' + src + ': colour, print, collar and sleeves.';
  return 'Compared with ' + src + ', the ' + andList(c.changed.map(x => FW[x.field] || x.field)) + (c.changed.length > 1 ? ' may be' : ' may be') + ' different. ' + each;
}
async function comparePhoto(body) {
  const r = await fetch('/api/compare', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The checker did not answer.'); return j;
}
// a black-and-white photo carries no colour: say so instead of guessing grey
function isBlankImg(im) { try { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; let s = 0, s2 = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) { const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; s += l; s2 += l * l; } return Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)) < 6; } catch { return false; } }
// the garment name without sleeve words: the Sleeves line says the sleeves, so the heading can't contradict it
const gname = s => String(s || '').replace(/\b(long|short|half|cap|three[- ]quarter|3\/4|elbow)[- ]sleeved?\b|\bsleeveless\b|\b(knee|ankle|floor|calf|tea|hip|thigh|full|mid[- ]calf)[- ]length\b|\b(midi|maxi|mini|cropped)\b/gi, '').replace(/\s+/g, ' ').replace(/^[\s,-]+|[\s,-]+$/g, '').trim();
function isGreyImg(im) { try { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 18) n++; if (n < 48 * 48 * 0.03) return true;
  // tinted monochrome (sepia): nearly every pixel carries the same hue, background included
  let k = 0, cs = 0, sn = 0; for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; if (Math.max(r, g, b) - Math.min(r, g, b) <= 10) continue; k++; const h = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b); cs += Math.cos(h); sn += Math.sin(h); }
  // in a tinted black-and-white photo the colour depends only on brightness; in a warm colour photo, same-brightness pixels differ in colour
  if (!(k > 48 * 48 * 0.85 && Math.hypot(cs, sn) / k > 0.97)) return false; const B = Array.from({ length: 16 }, () => [0, 0, 0, 0, 0]); const px = [];
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], L = (r + g + b) / 3, j = Math.min(15, L >> 4); B[j][0] += r - L; B[j][1] += g - L; B[j][2] += b - L; B[j][3]++; px.push([j, r - L, g - L, b - L]); }
  let e = 0; for (const [j, a, g, b] of px) { const m = B[j]; e += (a - m[0] / m[3]) ** 2 + (g - m[1] / m[3]) ** 2 + (b - m[2] / m[3]) ** 2; } if (Math.sqrt(e / px.length) >= 5.2) return false; const q = []; for (let i = 0; i < d.length; i += 4) q.push(Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])); q.sort((a, b) => a - b); return q[Math.floor(q.length * 0.95)] < 85; } catch { return false; } }
const cropWhy = c => c === 'seated' ? 'the person seems to be sitting' : 'the feet are out of the picture';
function readLines(rd, g, cropped = false) {
  const out = []; if (cropped === 'none') rd = { ...rd, hem: null, noPerson: true };
  const cc = rd.bw ? null : colourVsListing(rd, g);
  out.push(rd.bw ? lineHTML('colour', 'Colour', 'unsure', 'The photo is black and white or tinted, so I can\'t tell the colour.', '', 'flag') : !rd.colour ? lineHTML('colour', 'Colour', 'unsure', 'I could not tell the colour.', '', 'flag') : cc && !cc.agree ? lineHTML('colour', 'Colour', 'flag', esc(cap(rd.say || rd.colour)), 'the listing says ' + esc(cc.listing) + (cc.plain ? ', but this looks plain, so the print may be off' : ', so the colour may be off'), 'flag') : cc ? lineHTML('colour', 'Colour', 'ok', esc(cap(rd.say || rd.colour)), (cc.print ? 'a print: the listing says ' : 'matches the listing: ') + esc(cc.listing)) : lineHTML('colour', 'Colour', 'read', esc(cap(rd.say || rd.colour)), g && g.colour_name ? 'read from the picture · listing: ' + esc(g.colour_name) : 'read from the picture'));
  const hc = rd.hem && !cropped ? hemVsListing(rd, g) : null;
  out.push(rd.noPerson ? lineHTML('hem', 'Length', 'unsure', 'I couldn\'t find a whole person in the photo, so I can\'t tell where it ends on the body.', '', 'flag') : !rd.hem ? lineHTML('hem', 'Length', 'unsure', 'I can\'t tell where it ends in this picture.', '', 'flag') : cropped ? lineHTML('hem', 'Length', 'unsure', cap(esc(ends(rd.hem))) + '?', cropWhy(cropped) + ', so this is a guess', 'flag') : hc && !hc.agree ? lineHTML('hem', 'Length', 'flag', cap(esc(ends(rd.hem))), 'the listing says ' + esc(hc.listing) + (g.pasted ? ', so the length may be off' : ', so the try-on may have changed the length'), 'flag') : hc ? lineHTML('hem', 'Length', 'ok', cap(esc(ends(rd.hem))), 'matches the listing: ' + esc(hc.listing)) : lineHTML('hem', 'Length', 'read', cap(esc(ends(rd.hem))), 'read from the picture'));
  const c = rd.sleeve ? sleeveVsListing(rd, g) : null;
  if (!rd.sleeve) out.push(lineHTML('sleeve', 'Sleeves', 'unsure', 'I can\'t see the sleeves well enough.', '', 'flag'));
  else if (c && !c.agree) out.push(lineHTML('sleeve', 'Sleeves', 'flag', cap(esc(rd.sleeve)), 'the listing says ' + c.listing + (g.pasted ? ', so the photo may not match it' : ', so the try-on may have changed them'), 'flag'));
  else out.push(c ? lineHTML('sleeve', 'Sleeves', 'ok', cap(esc(rd.sleeve)), 'checked: matches the listing') : lineHTML('sleeve', 'Sleeves', 'read', cap(esc(rd.sleeve)), 'read from the picture'));
  return out;
}
function readText(rd, g, extra = '', cropped = false) {
  const s = []; if (cropped === 'none') rd = { ...rd, hem: null, noPerson: true };
  const bw = rd.bw; if (bw) rd = { ...rd, colour: '' }; const gn = gname(rd.garment); const what = rd.say && !bw ? (gn ? cap(gn) + ': ' + rd.say.replace(/^solid /i, '') : cap(rd.say)) : gn && rd.colour && gn.toLowerCase().includes(String(rd.colour).toLowerCase()) ? gn : [rd.colour, gn].filter(Boolean).join(' '); if (what) s.push(cap(what) + '.'); if (bw) s.push('The photo is black and white or tinted, so I can\'t tell the colour.'); const cc = colourVsListing(rd, g); const lw = cc ? cc.listing.replace(/ \(print\)/, ' print') : ''; if (cc && !cc.agree) s.push('But the listing says ' + lw + (cc.plain ? ', and this looks plain, so the print may be off.' : ', so the colour may be off.')); else if (cc) s.push(cc.print ? 'It is a print: the listing says ' + lw + '.' : lw.toLowerCase() === String(rd.colour).toLowerCase() ? 'Same colour as the listing.' : 'That matches the listing, which says ' + lw + '.');
  const hc = rd.hem && !cropped ? hemVsListing(rd, g) : null;
  s.push(rd.noPerson ? 'I couldn\'t find a whole person in the photo, so I can\'t tell where it ends on the body.' : !rd.hem ? 'I can\'t tell where it ends in this picture.' : cropped ? cap(cropWhy(cropped)) + ', so the length is a guess: it may ' + (rd.hem === 'to the floor' ? 'reach the floor' : 'end ' + rd.hem) + '.' : 'It ' + ends(rd.hem) + (hc ? (hc.agree ? ', as the listing says.' : '. But the listing says ' + hc.listing + ', so the length may be off.') : '.'));
  const c = rd.sleeve ? sleeveVsListing(rd, g) : null;
  if (rd.sleeve) s.push(cap(rd.sleeve) + (c ? (c.agree ? ', as the listing says.' : '. But the listing says ' + c.listing + (g.pasted ? ', so the photo may not match it.' : ', so the try-on may have changed them.')) : '.'));
  return s.join(' ') + (extra ? ' ' + extra : '');
}
function slipHTML(head, opts = {}) {
  return '<section class="slip" aria-label="Read-out">' + head + '<div class="say row">' + (canSpeak ? '<button class="btn ghost" type="button" data-speak disabled>' + ICON.speak + 'Read it to me</button>' : '') + '</div>' +
    '<ul class="lines">' + (opts.lines || '') + '</ul><p class="total">' + (opts.total || '') + '</p>' + (opts.next ? '<div class="next">' + opts.next + '</div>' : '') + '</section>';
}
const garmentHead = g => '<h2>' + esc(g.title) + '</h2><p class="meta">' + credit(g) + '</p>';
async function printLines(slip, htmls) {
  const ul = qs('.lines', slip);
  for (const h of htmls) {
    const key = /data-k="(\w+)"/.exec(h)[1]; const old = qs('[data-k="' + key + '"]', ul);
    const t = document.createElement('template'); t.innerHTML = h.trim(); const li = t.content.firstChild; li.classList.add('in');
    if (old) old.replaceWith(li); else ul.append(li);
    if (!reduce) await sleep(260);
  }
}
function wireSpeak(root, text) { const b = qs('[data-speak]', root); if (b) speakButton(b, text); }
async function readPhoto(body) {
  const r = await fetch('/api/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The reader did not answer. Try again in a minute.'); return j;
}

// ---------- screens ----------
async function home() {
  const D = await DATA; const ex = D.checks.example; const g = ex && D.G[ex.garment]; const p = ex && D.P[ex.person]; const rd = ex && D.readings[ex.person + '_' + ex.garment];
  const proof = D.numbers && D.numbers.home ? '<p class="proof wide">' + (D.numbers.home_kept ? esc(D.numbers.home_kept) + ' ' : '') + esc(D.numbers.home) + ' <a href="https://github.com/ToukoUrsin/checked-try-on#the-number">How it was tested</a></p>' : '';
  view.innerHTML = '<div class="home"><div class="intro"><h1 tabindex="-1">Hear the try-on <span class="a">before you buy.</span></h1>' +
    '<p class="lede">Try a garment on with Clothsy, then hear the try-on read aloud: the colour, where it ends on the body and the sleeves. It checks the try-on against the shop\'s own photo and listing, and tells you what may differ. Made for shoppers who can\'t see the picture.</p>' +
    (ex && rd ? '<div class="row"><button class="btn primary big" type="button" id="hear" aria-pressed="false">' + ICON.speak + 'Hear the example</button></div>' : '') +
    '<div class="row second"><a class="btn ghost" href="#/pick" id="tryBtn">Try on a garment' + ICON.arrow + '</a><a class="btn ghost" href="#/read">Read me any photo</a><a class="btn ghost" href="#/shops">For shops</a></div>' + proof + '</div>' +
    (ex && rd ? '<div class="pair"><figure class="plate" style="--ar:' + ex.w + '/' + ex.h + '"><div class="pic"><img src="/catalogue/home.jpg" width="' + ex.w + '" height="' + ex.h + '" alt="AI-generated try-on: ' + esc(g.title) + ' on an AI-generated model." fetchpriority="high"><span class="tag">AI-generated try-on</span>' + '<span class="inset"><img src="' + ((D.compares[ex.person + '_' + ex.garment] || {}).photo ? '/catalogue/' + D.compares[ex.person + '_' + ex.garment].photo : '/catalogue/thumbs/' + g.id + '.jpg') + '" alt="The shop\'s photo of the garment, for comparison." loading="lazy"><span>Shop photo</span></span>' + '</div>' +
      '<figcaption>Saved example made with Clothsy. The model is AI-generated (' + esc(modelLabel(p)) + ').</figcaption></figure>' + slipHTML(garmentHead(g), { total: '<span>saved try-on · Clothsy · ' + D.numbers.example.latency_s.toFixed(1) + ' s</span><span>read-out and shop-photo check saved with it</span>' }) + '</div>' : '') + proof.replace('proof wide', 'proof narrow') + '</div>';
  if (ex && rd) { const slip = qs('.slip', view); const cx = D.compares[ex.person + '_' + ex.garment]; const lines = [...readLines(rd, g), ...(cx ? [keptLine(cx)] : [])], text = readText(rd, g, [cx ? keptText(cx) : '', 'This is a saved try-on.'].filter(Boolean).join(' '));
    await printLines(slip, lines); wireSpeak(slip, text);
    // the big button: read it aloud and print the slip again as it is spoken
    speakButton(qs('#hear', view), text, () => { qs('.lines', slip).innerHTML = ''; printLines(slip, lines); }); }
  const my = nav; status().then(s => { if (my !== nav || !s || isLive(s)) return; const b = qs('#tryBtn', view); if (b) b.innerHTML = 'Saved try-ons' + ICON.arrow; });
}

async function pick() {
  const D = await DATA; const s = await statusQuick(); const paused = !isLive(s);
  const has = g => [...D.saved].some(k => k.endsWith('_' + g.id)); const list = paused ? D.garments.filter(has) : D.garments; const nSaved = D.garments.filter(has).length;
  const item = g => { const on = !paused || has(g); const tag = paused ? (on ? '<em class="chip ready">Saved try-on</em>' : '<em class="chip">Paused</em>') : ''; const inner = '<span class="im"><img loading="lazy" src="/catalogue/thumbs/' + g.id + '.jpg" alt="">' + tag + '</span><b>' + esc(g.title) + '</b><small>' + esc(cap(g.garment_type)) + (g.object_date ? ' · ' + esc(g.object_date) : '') + '</small>';
    return '<li>' + (on ? '<a class="item" href="#/who/' + g.id + '">' + inner + '</a>' : '<span class="item off" aria-label="' + esc(g.title) + ', paused">' + inner + '</span>') + '</li>'; };
  view.innerHTML = '<a class="back" href="#/">' + ICON.back + 'Home</a><div class="head"><h1 tabindex="-1">Pick a garment</h1><p>' + D.garments.length + ' garments from the Smithsonian\'s open collection, free to use (CC0). ' + (paused ? 'Live try-ons are paused, so here are the ' + nSaved + ' with a saved try-on. The other ' + (D.garments.length - nSaved) + ' come back with live try-ons, or with your own Clothsy key below.' : 'Pick one to try on.') + '</p></div>' +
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
    '<div class="choices"><section aria-labelledby="h-m"><h2 id="h-m">An AI-generated model</h2><p class="sub">These people are not real; they were made with an image model for this demo. Saved try-ons show at once; live ones take about 20 seconds.</p>' +
    '<ul class="models"></ul></section>' +
    '<section aria-labelledby="h-y"><h2 id="h-y">Your own photo</h2><p class="sub">One full-length photo of you, head to feet, facing the camera. Fitted clothes and a plain wall work best.</p>' +
    '<div class="upload"><div class="file"><span class="btn ghost">' + ICON.camera + 'Choose or take a photo</span><input type="file" accept="image/jpeg,image/png" aria-label="Choose or take a full-length photo of yourself"></div>' +
    '<div class="preview" hidden><img alt="Your photo"><p class="note" role="status"></p></div>' +
    '<label class="check"><input type="checkbox" id="consent"> <span>This is a photo of me, I am 18 or over, and I agree to send it to Clothsy to make the try-on.</span></label>' +
    '<button class="btn primary" type="button" id="go" disabled>Try it on' + ICON.arrow + '</button><p class="err" hidden></p></div></section></div>';
  const drawModels = live => { qs('.models', view).innerHTML = [...D.people].sort((a, b) => D.saved.has(b.id + '_' + g.id) - D.saved.has(a.id + '_' + g.id)).map(p => { const s = D.saved.has(p.id + '_' + g.id); const inner = '<img loading="lazy" src="/catalogue/thumbs/' + p.id + '.jpg" alt=""><span><em' + (s ? ' class="ready"' : '') + '>' + (s ? 'Ready' : live ? 'Live · 20 s' : 'Paused') + '</em><br>' + esc(modelLabel(p)) + '</span>'; return '<li>' + (s || live ? '<a href="#/r/' + g.id + '/' + p.id + '" aria-label="' + esc(modelLabel(p)) + (s ? ', saved try-on' : ', live try-on') + '">' + inner + '</a>' : '<span class="off" aria-label="' + esc(modelLabel(p)) + ', paused">' + inner + '</span>') + '</li>'; }).join(''); };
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
      qs('.choices .sub', view).textContent = 'These people are not real; they were made with an image model for this demo.'; qs('.upload', view).innerHTML = '<p class="note">Live try-ons are paused right now, so your own photo can\'t be tried on today. You can still hear any photo of an outfit read aloud.</p><a class="btn ghost" href="#/read">Read me any photo</a>' +
        byoHTML;
      wireByo(view); } });
}
async function shrink(file, max = 1280) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.9);
}

let nav = 0;
async function result(gid, pid) {
  const my = ++nav; const D = await DATA; const g = D.G[gid]; const p = pid === 'me' ? null : D.P[pid];
  if (!g || (pid !== 'me' && !p)) return notFound();
  if (pid === 'me' && !myPhoto) await statusQuick();
  if (pid === 'me' && !myPhoto && isLive(lastStatus)) { view.innerHTML = '<a class="back" href="#/who/' + g.id + '">' + ICON.back + 'Back</a><div class="head"><h1 tabindex="-1">Choose your photo again</h1><p>Your photo is kept only while this page is open, so it is gone after a reload.</p></div><a class="btn primary" href="#/who/' + g.id + '">Choose a photo</a>'; return; }
  if (!(p && D.saved.has(p.id + '_' + g.id))) { const s = await statusQuick(); if (my !== nav) return; if (s && !isLive(s) && !(p && await cachedTry(g.id, p.id))) { if (my !== nav) return; view.innerHTML = '<a class="back" href="#/who/' + g.id + '">' + ICON.back + 'Change who wears it</a><div class="head"><h1 tabindex="-1">Live try-ons are paused</h1></div><div class="stop"><p>' + (p ? 'This try-on isn\'t saved, and the demo\'s live try-ons are paused right now, so nothing was sent.' : 'Live try-ons are paused right now, so your own photo can\'t be tried on today. Nothing was sent.') + '</p><div class="row"><a class="btn primary" href="' + (D.people.some(q => D.saved.has(q.id + '_' + g.id)) ? '#/who/' + g.id : '#/pick') + '">See the saved ones</a><a class="btn ghost" href="#/read">Read me any photo</a></div></div>'; return; } }
  view.innerHTML = '<a class="back" href="#/who/' + g.id + '">' + ICON.back + 'Change who wears it</a><div class="result"><h1 tabindex="-1">' + esc(cap(g.garment_type)) + (p ? ' on an AI-generated model' : ' on you') + '</h1>' +
    '<div class="pair"><figure class="plate"><div class="pic"><div class="wait-art"><div><b aria-hidden="true">0 s</b><span class="w" role="status">Sending to Clothsy…</span></div></div></div><figcaption>' + (p ? 'Model: AI-generated (' + esc(modelLabel(p)) + ').' : 'Your photo is used only for this try-on.') + '</figcaption></figure>' +
    slipHTML(garmentHead(g), { next: '<a class="btn primary" href="#/pick">Try another garment</a>', lines: waitLines() }) + '</div></div>';
  const pic = qs('.pic', view), slip = qs('.slip', view), clock = qs('.wait-art b', view), w = qs('.wait-art .w', view);
  const t0 = performance.now(); const tick = setInterval(() => { if (my !== nav) return clearInterval(tick); clock.textContent = Math.round((performance.now() - t0) / 1000) + ' s'; }, 500);
  sayBox.textContent = 'Making the try-on. This usually takes about 20 seconds.';
  let res;
  try { res = await tryon(g, p, my, s => { w.textContent = s; }); }
  catch (e) { clearInterval(tick); if (my !== nav) return; qs('.wait-art', view).innerHTML = '<div>' + esc(e.message) + '</div>'; await printLines(slip, [lineHTML('colour', 'Colour', 'unsure', 'Not read', ''), lineHTML('hem', 'Length', 'unsure', 'Not read', ''), lineHTML('sleeve', 'Sleeves', 'unsure', 'Not read', '')]); speak(e.message); return; }
  clearInterval(tick); if (my !== nav) return;
  try {
    const ti = await loadImg(res.url); if (my !== nav) return;
    pic.parentElement.style.setProperty('--ar', ti.naturalWidth + '/' + ti.naturalHeight);
    ti.alt = 'AI-generated try-on of the ' + g.garment_type + (p ? ' on an AI-generated model.' : ' on you.');
    pic.innerHTML = ''; pic.append(ti); pic.insertAdjacentHTML('beforeend', '<span class="tag">AI-generated try-on' + (res.saved ? ' · saved' : '') + '</span>' + '<span class="inset"><img src="' + shopSrc(g, res, D, p) + '" alt="The shop\'s photo of the garment, for comparison." loading="lazy"><span>Shop photo</span></span>');
    const t1 = performance.now(); sayBox.textContent = 'Reading the try-on…';
    const saved = res.saved && p ? D.readings[p.id + '_' + g.id] : null; const cbody = res.job ? { job: res.job } : { saved: p.id + '_' + g.id };
    let tc = 0; const sc = res.saved && p ? D.compares[p.id + '_' + g.id] : null; if (sc && sc.repair && !res.repair) { res.repair = sc.repair; res.first = sc.first; } const cmpP = sc ? Promise.resolve(sc) : res.verified ? Promise.resolve(res.check || null) : comparePhoto(cbody).then(c => { tc = performance.now(); return c; }, () => null);
    const rd = saved || await readPhoto(cbody); if (my !== nav) return;
    const tot = qs('.total', slip); tot.innerHTML = '<span>' + (res.saved ? 'saved try-on, made earlier with Clothsy' : 'live try-on by Clothsy in ' + res.latency.toFixed(1) + ' s' + (res.repair && res.repair.latency ? ' + ' + res.repair.latency.toFixed(1) + ' s retry' : '')) + '</span><span>' + (saved ? 'read-out saved with it' : rd.cached ? (res.saved ? 'read earlier (same picture)' : 'read-out reused: Clothsy sent back a picture it had made before') : 'read in ' + ((performance.now() - t1) / 1000).toFixed(1) + ' s') + '</span>';
    await printLines(slip, [...readLines(rd, g), lineHTML('kept', 'Vs shop photo', 'wait', 'Comparing with the shop photo…', '', 'wait')]);
    const cmp = await cmpP; if (my !== nav) return; await printLines(slip, [keptLine(cmp), ...(res.repair ? [fixLine(res)] : [])]); reconcile(slip, cmp);
    if (res.repair && res.first && res.first.url) showFirst(pic, res, g);
    if (cmp) tot.insertAdjacentHTML('beforeend', '<span>' + (cmp.saved || sc ? 'shop-photo check saved with it' : res.verified ? ((res.check_s || 0) < 0.1 ? 'check reused (same picture as an earlier try-on), ' : 'checked against the shop photo in ' + res.check_s.toFixed(1) + ' s, ') + (res.total_s || 0).toFixed(0) + ' s in all' : cmp.cached ? 'compared earlier (same pictures)' : 'compared live in ' + ((tc - t1) / 1000).toFixed(1) + ' s') + '</span>');
    const text = readText(rd, g, [fixText(res), keptText(cmp), res.saved ? 'This is a saved try-on.' : ''].filter(Boolean).join(' ')); wireSpeak(view, text); sayBox.textContent = text;
  } catch (e) { if (my !== nav) return; await printLines(slip, [lineHTML('colour', 'Colour', 'flag', esc(e.message), '', 'flag')]); }
}
// the first try changed a detail: the server asked Clothsy once more with the shop's next photo and the changed detail named in the title
function shopSrc(g, res, D, p) { const sc = res.saved && p ? D.compares[p.id + '_' + g.id] : null; if (sc && sc.photo) return '/catalogue/' + sc.photo; const r = res.repair || (sc && sc.repair), f = res.first || (sc && sc.first); const n = r && r.used && r.photo ? r.photo : f && f.photo; return n ? '/catalogue/listing/' + g.id + '/' + n + '.jpg' : '/catalogue/thumbs/' + g.id + '.jpg'; }
function fixedFields(res) { const a = ((res.first && res.first.check && res.first.check.changed) || []).map(x => x.field); const b = new Set(((res.repair && res.repair.check && res.repair.check.changed) || []).map(x => x.field)); return { was: a, fixed: a.filter(f => !b.has(f)) }; }
function fixLine(res) { const r = res.repair; if (!r) return ''; if (r.error) return lineHTML('fix', 'Second try', 'unsure', 'The retry failed', esc(r.error)); const f = fixedFields(res); const how = 'retried with shop photo ' + r.photo + ' and the shop\'s words in the request' + (r.latency ? ', ' + r.latency.toFixed(1) + ' s' : '');
  if (r.used && f.fixed.length) return lineHTML('fix', 'Second try', 'ok', 'Fixed the ' + esc(andList(f.fixed.map(x => FW[x] || x))), 'first try changed the ' + esc(andList(f.was.map(x => FW[x] || x))) + '; ' + how);
  return lineHTML('fix', 'Second try', 'flag', 'Asked again, still changed', 'first try changed the ' + esc(andList(f.was.map(x => FW[x] || x))) + '; ' + how + '. Showing the closer one.', 'flag'); }
function fixText(res) { const r = res.repair; if (!r || r.error) return ''; const f = fixedFields(res); if (r.used && f.fixed.length) return 'Clothsy\'s first try changed the ' + andList(f.was.map(x => FW[x] || x)) + '. I asked again with the shop\'s other photo, and the ' + andList(f.fixed.map(x => FW[x] || x)) + (f.fixed.length > 1 ? ' now match.' : ' now matches.'); return 'Clothsy\'s first try changed the ' + andList(f.was.map(x => FW[x] || x)) + '. I asked again, and it still did.'; }
function showFirst(pic, res, g) { const fig = pic.closest('figure'); if (!fig || qs('.firsttry', fig)) return; const u = res.repair.used ? res.first.url : res.repair.url; if (!u) return; fig.insertAdjacentHTML('beforeend', '<div class="firsttry"><img src="' + esc(u) + '" alt="' + (res.repair.used ? 'Clothsy\'s first try, before the fix.' : 'Clothsy\'s second try, which still changed it.') + '" loading="lazy"><span>' + (res.repair.used ? 'First try, before the fix' : 'Second try') + '</span></div>'); }
async function tryon(g, p, my, onState) {
  const body = p ? { garment: g.id, model: p.id } : { garment: g.id, photo: myPhoto.url, consent: true }; if (byoKey) body.apiKey = byoKey;
  const r = await fetch('/api/tryon', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 200 && j.status === 'success') return { url: j.url, saved: !!j.saved, latency: 0 };
  if (r.status !== 202) throw new Error(j.error || 'The try-on service did not answer. Try again in a minute.');
  for (;;) {
    await sleep(1500); if (my !== nav) throw new Error('cancelled');
    const s = await getJSON('/api/job/' + j.job, null); if (!s) continue;
    if (s.status === 'queued') onState(s.position > 1 ? 'In the queue: ' + (s.position - 1) + ' ahead of you' : 'Next in the queue');
    else if (s.status === 'uploading') onState('Sending to Clothsy…');
    else if (s.status === 'pending') onState('Clothsy is making the try-on…');
    else if (s.status === 'checking') onState(s.repair ? 'Checking the second try…' : 'Checking it against the shop photo…');
    else if (s.status === 'repairing') onState('Clothsy changed the ' + andList(((s.first && s.first.check && s.first.check.changed) || []).map(x => FW[x.field] || x.field)) + '. Asking again…');
    else if (s.status === 'success') return { url: s.url, saved: false, latency: s.latency, job: j.job, verified: s.check !== undefined, check: s.check, first: s.first, repair: s.repair, clothsy_s: s.clothsy_s, check_s: s.check_s, total_s: s.total_s };
    else if (s.status === 'failed') throw new Error('The try-on failed (' + (s.error || 'unknown') + '). No credit was used. Try another photo or garment.');
  }
}

// any photo of a person in an outfit (a try-on from another shop, or a photo of you): read it aloud
async function readAny() {
  view.innerHTML = '<a class="back" href="#/">' + ICON.back + 'Home</a><div class="head"><h1 tabindex="-1">Read me a photo</h1><p>Any photo of a person in an outfit: a try-on from another shop, or a photo of you. I\'ll say the colour, where the garment ends and the sleeves.</p></div>' +
    '<div class="upload" style="max-width:560px"><div class="file"><span class="btn ghost">' + ICON.camera + '<span class="fl">Choose or take a photo</span></span><input type="file" accept="image/jpeg,image/png" aria-label="Choose or take a photo of a person in an outfit"></div>' +
    '<div class="picked" hidden><img alt=""><span></span></div><p class="note" role="status" hidden></p>' +
    '<label class="listing"><span>The shop\'s listing <small>(optional)</small></span><textarea id="listing" rows="2" placeholder="Paste the product name or description, e.g. Navy midi dress, long sleeves"></textarea><small>I\'ll check the colour, length and sleeves against it.</small></label>' +
    '<div class="listing prodbox"><span>The shop\'s product photo <small>(optional)</small></span><div class="file"><span class="btn ghost">' + ICON.camera + '<span class="fl2">Add the product photo</span></span><input type="file" id="prod" accept="image/jpeg,image/png" aria-label="Add the shop\'s product photo (optional)"></div><div class="picked prodp" hidden><img alt=""><span></span></div><small>For a try-on: I\'ll say what may differ from the real garment (colour, print, collar, sleeves).</small></div>' +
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
      note.textContent = none ? 'I could not find a person wearing this, so I can only say the colour and sleeves, and may get them wrong. You can still try.' : c.code === 'MANY' ? 'More than one person: I\'ll read the main one.' : cropped ? cap(cropWhy(cropped)) + ', so the length will be a guess.' : 'A person in full view. Ready.'; if (bw) note.textContent += ' The photo is black and white or tinted, so I can\'t say the colour.'; note.classList.toggle('bad', none);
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
      else { if (gname(rd.garment)) qs('h2', slip).textContent = cap(gname(rd.garment)); const gl = parseListing(qs('#listing', view).value); await printLines(slip, [...readLines(rd, gl, cropped), ...(cmpP ? [lineHTML('kept', 'Vs shop photo', 'wait', 'Comparing with the product photo…', '', 'wait')] : [])]); if (mine !== nav) return;
        let cmp = cmpP ? await cmpP : null; if (cmp && bw && cmp.changed) cmp = { ...cmp, changed: cmp.changed.filter(x => x.field !== 'colour') }; if (mine !== nav) return; if (cmpP) await printLines(slip, [keptLine(cmp, true)]);
        qs('.total', slip).innerHTML = '<span>' + took + '</span><span>' + (gl ? 'checked against your listing' : 'no listing to check against') + '</span>' + (cmp ? '<span>' + (cmp.cached ? 'compared earlier (same photos)' : 'compared with the product photo in ' + ((tc - t1) / 1000).toFixed(1) + ' s') + '</span>' : ''); const text = readText(rd, gl, cmpP ? keptText(cmp, true) : '', cropped); wireSpeak(out, text); sayBox.textContent = text; done = true;
        slip.insertAdjacentHTML('beforeend', '<div class="next"><button class="btn ghost" type="button" id="again">Read another photo</button></div>'); qs('#again', slip).onclick = () => { inp.value = ''; qs('#listing', view).value = ''; pinp.value = ''; prodUrl = null; prodp.hidden = true; qs('.fl2', view).textContent = 'Add the product photo'; bw = false; out.innerHTML = ''; sayBox.textContent = ''; consent.checked = false; err.hidden = true; picked.hidden = true; note.hidden = true; url = null; okPerson = false; done = false; qs('.fl', view).textContent = 'Choose or take a photo'; upd(); window.scrollTo(0, 0); inp.click(); };
        qs('h2', slip).focus({ preventScroll: true }); } }
    catch (e) { if (mine !== nav) return; out.innerHTML = ''; fail(e.message); speak(e.message); }
    out.removeAttribute('aria-busy'); go.innerHTML = 'Read it' + ICON.arrow; busy = false; upd();
  };
}

// for shops: every saved try-on checked against the shop's own photo, and the button for a product page
async function shops() {
  const D = await DATA; const ids = [...D.saved].filter(id => D.compares[id]); const nChanged = ids.filter(id => D.compares[id].changed.length).length;
  const row = id => { const [pid, gid] = id.split('_'); const g = D.G[gid], c = D.compares[id]; const ch = c.changed;
    return '<li><a href="#/r/' + gid + '/' + pid + '"><span class="pp"><img src="/catalogue/thumbs/' + gid + '.jpg" alt="" loading="lazy"><img src="/catalogue/tryons/' + id + '.jpg" alt="" loading="lazy"></span><span class="tx"><b>' + esc(g.title) + '</b>' +
      (ch.length ? '<em class="bad">The ' + esc(andList(ch.map(x => FW[x.field] || x.field))) + ' may differ</em><small>' + ch.map(x => esc(FW[x.field] || x.field) + ': shop photo ' + esc(x.shop.toLowerCase()) + ', try-on ' + esc(x.tryon.toLowerCase())).join(' · ') + '</small>' : '<em>Looks the same</em><small>colour, print, collar and sleeves match the shop photo</small>') + (c.labels ? '<small class="lab">Held-out test, two labellers: ' + (c.labels.agreed.length ? esc(andList(c.labels.agreed.map(x => FW[x] || x))) + ' changed' : 'garment kept') + '</small>' : '') + '</span></a></li>'; };
  const snip = '<script src="' + location.origin + '/embed.js" defer></' + 'script>\n<div data-hear-tryon="#tryon-img" data-product="#product-img"></div>';
  view.innerHTML = '<a class="back" href="#/">' + ICON.back + 'Home</a><div class="head"><h1 tabindex="-1">For shops</h1><p>A try-on can quietly change your garment: a collar, a print. Check each one against your own product photo before a shopper sees it, and give shoppers who can\'t see the picture a button that reads it aloud.</p></div>' +
    '<h2 class="sh">Your try-ons, checked</h2><p class="sub">' + nChanged + ' of the ' + ids.length + ' saved Clothsy try-ons were flagged by the check as possibly different from the shop photo. Checked once and saved.</p><ul class="shoplist">' + ids.map(row).join('') + '</ul>' +
    (D.numbers && D.numbers.home_kept ? '<p class="proof">' + esc(D.numbers.home_kept) + ' <a href="https://github.com/ToukoUrsin/checked-try-on#did-the-try-on-keep-the-garment">How it was tested</a></p>' : '') +
    '<h2 class="sh">Put it on your product page</h2><p class="sub">Two lines next to your Try It On button. The try-on and product images must be readable by your page (same site, or served with CORS). Photos are not kept.</p><pre class="snip"><code>' + esc(snip) + '</code></pre>' +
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
