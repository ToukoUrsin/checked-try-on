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
  wait: '<svg class="spin" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9" fill="none" stroke="currentColor" stroke-opacity=".2" stroke-width="2"/><path d="M11 2a9 9 0 0 1 9 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  speak: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13 7a4 4 0 0 1 0 6M15.5 4.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  back: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrow: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h11M10 5l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  camera: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 6.5h3l1.5-2h6l1.5 2h3v9h-15z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="10" cy="10.5" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};

// ---------- data ----------
const DATA = Promise.all([getJSON('/catalogue/garments.json', []), getJSON('/catalogue/people.json', []), getJSON('/catalogue/checks.json', {}), getJSON('/numbers.json', null), getJSON('/catalogue/tryons/index.json', []), getJSON('/catalogue/readings.json', {})])
  .then(([g, p, checks, numbers, saved, readings]) => ({ G: Object.fromEntries(g.map(x => [x.id, x])), garments: g, P: Object.fromEntries(p.map(x => [x.id, x])), people: p, checks, numbers, saved: new Set(saved), readings }));
const modelLabel = p => p.short || (p.description || '').split(' — ')[0];
const credit = g => esc(g.object_date ? g.object_date + ' · ' : '') + 'Smithsonian NMAAHC · <a href="' + esc(g.source_url) + '" target="_blank" rel="noopener">CC0</a>';

// ---------- photo check for the try-on upload: loaded lazily, never blocks the first screen ----------
let modelsP = null;
const models = () => modelsP ||= import('/js/measure.js').then(async m => { await m.initModels('/'); return m; });

// ---------- speech ----------
const canSpeak = 'speechSynthesis' in window;
function speak(text) { sayBox.textContent = ''; setTimeout(() => sayBox.textContent = text, 60); if (!canSpeak) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 0.98; speechSynthesis.speak(u); }

// ---------- status pill ----------
async function status() { const s = await getJSON('/api/status', null); if (!s) return null; liveEl.hidden = false; liveEl.dataset.on = s.live ? '1' : '0'; liveEl.innerHTML = s.live ? 'Live<span class="long"> try-ons on</span>' : '<span class="long">Live try-ons </span>paused'; return s; }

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
function lineHTML(key, label, icon, value, note = '', cls = '') {
  return '<li class="line ' + cls + '" data-k="' + key + '"><span class="ic">' + ICON[icon] + '</span><span class="k">' + esc(label) + '</span><span class="v">' + value + '</span>' + (note ? '<span class="n">' + note + '</span>' : '') + '</li>';
}
const waitLines = () => lineHTML('colour', 'Colour', 'wait', 'Waiting for the picture', '', 'wait') + lineHTML('hem', 'Length', 'wait', 'Waiting for the picture', '', 'wait') + lineHTML('sleeve', 'Sleeves', 'wait', 'Waiting for the picture', '', 'wait');
function readLines(rd, g, cropped = false) {
  const out = [];
  out.push(rd.colour ? lineHTML('colour', 'Colour', 'ok', esc(cap(rd.colour)), g && g.colour_name ? 'the listing says ' + esc(g.colour_name) : '') : lineHTML('colour', 'Colour', 'unsure', 'I could not tell the colour.', '', 'flag'));
  out.push(!rd.hem ? lineHTML('hem', 'Length', 'unsure', 'I can\'t tell where it ends in this picture.', '', 'flag') : cropped ? lineHTML('hem', 'Length', 'unsure', 'Ends ' + esc(rd.hem) + '?', 'the feet are out of the picture, so this is a guess', 'flag') : lineHTML('hem', 'Length', 'ok', 'Ends ' + esc(rd.hem), 'where the lower edge sits on this body'));
  const c = rd.sleeve ? sleeveVsListing(rd, g) : null;
  if (!rd.sleeve) out.push(lineHTML('sleeve', 'Sleeves', 'unsure', 'I can\'t see the sleeves well enough.', '', 'flag'));
  else if (c && !c.agree) out.push(lineHTML('sleeve', 'Sleeves', 'flag', cap(esc(rd.sleeve)), 'the listing says ' + c.listing + ', so the try-on may have changed them', 'flag'));
  else out.push(lineHTML('sleeve', 'Sleeves', 'ok', cap(esc(rd.sleeve)), c ? 'matches the listing' : ''));
  return out;
}
function readText(rd, g, extra = '', cropped = false) {
  const s = [];
  s.push(cap([rd.colour, rd.garment].filter(Boolean).join(' ') || 'Garment') + '.');
  s.push(!rd.hem ? 'I can\'t tell where it ends in this picture.' : cropped ? 'The feet are out of the picture, so the length is a guess: it may end ' + rd.hem + '.' : 'It ends ' + rd.hem + '.');
  const c = rd.sleeve ? sleeveVsListing(rd, g) : null;
  if (rd.sleeve) s.push(cap(rd.sleeve) + (c ? (c.agree ? ', as the listing says.' : '. But the listing says ' + c.listing + ', so the try-on may have changed them.') : '.'));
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
function wireSpeak(root, text) { const b = qs('[data-speak]', root); if (!b) return; b.disabled = false; b.onclick = () => speak(text); }
async function readPhoto(body) {
  const r = await fetch('/api/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The reader did not answer. Try again in a minute.'); return j;
}

// ---------- screens ----------
async function home() {
  const D = await DATA; const ex = D.checks.example; const g = ex && D.G[ex.garment]; const p = ex && D.P[ex.person]; const rd = ex && D.readings[ex.person + '_' + ex.garment];
  const proof = D.numbers && D.numbers.home ? '<p class="proof">' + esc(D.numbers.home) + ' <a href="https://github.com/ToukoUrsin/checked-try-on#the-number">How it was tested</a></p>' : '';
  view.innerHTML = '<div class="home"><div class="intro"><h1 tabindex="-1">Hear how it fits before you buy.</h1>' +
    '<p class="lede">Try a garment on with Clothsy, then hear the try-on read aloud: the colour, where it ends on the body and the sleeves, checked against the shop\'s listing. Made for shoppers who can\'t see the picture.</p>' +
    '<div class="row"><a class="btn primary" href="#/pick">Try on a garment' + ICON.arrow + '</a><a class="btn ghost" href="#/read">Read me any photo</a></div>' + proof + '</div>' +
    (ex && rd ? '<div class="pair"><figure class="plate" style="--ar:' + ex.w + '/' + ex.h + '"><div class="pic"><img src="/catalogue/home.jpg" width="' + ex.w + '" height="' + ex.h + '" alt="AI-generated try-on: ' + esc(g.title) + ' on an AI-generated model." fetchpriority="high"><span class="tag">AI-generated try-on</span></div>' +
      '<figcaption>Saved example made with Clothsy. The model is AI-generated (' + esc(modelLabel(p)) + ').</figcaption></figure>' + slipHTML(garmentHead(g), { total: '<span>saved try-on, made with Clothsy in ' + D.numbers.example.latency_s.toFixed(1) + ' s</span><span>read-out saved with it</span>' }) + '</div>' : '') + '</div>';
  if (ex && rd) { const slip = qs('.slip', view); await printLines(slip, readLines(rd, g)); wireSpeak(view, readText(rd, g, 'This is a saved try-on.')); }
}

async function pick() {
  const D = await DATA; status();
  view.innerHTML = '<a class="back" href="#/">' + ICON.back + 'Home</a><div class="head"><h1 tabindex="-1">Pick a garment</h1><p>' + D.garments.length + ' garments from the Smithsonian\'s open collection, free to use (CC0). Pick one to try on.</p></div>' +
    '<ul class="grid">' + D.garments.map(g => '<li><a class="item" href="#/who/' + g.id + '"><span class="im"><img loading="lazy" src="/catalogue/thumbs/' + g.id + '.jpg" alt=""></span><b>' + esc(g.title) + '</b><small>' + esc(cap(g.garment_type)) + (g.object_date ? ' · ' + esc(g.object_date) : '') + '</small></a></li>').join('') + '</ul>';
}

let myPhoto = null; // {url, check}, kept in memory only
async function who(gid) {
  const D = await DATA; const g = D.G[gid]; if (!g) return notFound();
  const st = status(); models(); // start loading the photo check while the visitor chooses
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
  drawModels(true);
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
  st.then(s => { if (s && !s.live) { drawModels(false); qs('.upload', view).innerHTML = '<p class="note">Live try-ons are paused right now, so your own photo cannot be tried on today. The models marked Ready still work, and <a href="#/read">Read me any photo</a> works with your own picture.</p>'; } });
}
async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const s = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.9);
}

let nav = 0;
async function result(gid, pid) {
  const my = ++nav; const D = await DATA; const g = D.G[gid]; const p = pid === 'me' ? null : D.P[pid];
  if (!g || (pid !== 'me' && !p)) return notFound();
  if (pid === 'me' && !myPhoto) { view.innerHTML = '<a class="back" href="#/who/' + g.id + '">' + ICON.back + 'Back</a><div class="head"><h1 tabindex="-1">Choose your photo again</h1><p>Your photo is kept only while this page is open, so it is gone after a reload.</p></div><a class="btn primary" href="#/who/' + g.id + '">Choose a photo</a>'; return; }
  view.innerHTML = '<a class="back" href="#/who/' + g.id + '">' + ICON.back + 'Change who wears it</a><div class="result"><h1 tabindex="-1">' + esc(cap(g.garment_type)) + (p ? ' on an AI-generated model' : ' on you') + '</h1>' +
    '<div class="pair"><figure class="plate"><div class="pic"><div class="wait-art" role="status"><div><b>0 s</b><span class="w">Sending to Clothsy…</span></div></div></div><figcaption>' + (p ? 'Model: AI-generated (' + esc(modelLabel(p)) + ').' : 'Your photo is used only for this try-on.') + '</figcaption></figure>' +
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
    pic.innerHTML = ''; pic.append(ti); pic.insertAdjacentHTML('beforeend', '<span class="tag">AI-generated try-on' + (res.saved ? ' · saved' : '') + '</span>');
    const t1 = performance.now(); sayBox.textContent = 'Reading the try-on…';
    const saved = res.saved && p ? D.readings[p.id + '_' + g.id] : null;
    const rd = saved || await readPhoto(res.job ? { job: res.job } : { saved: p.id + '_' + g.id }); if (my !== nav) return;
    qs('.total', slip).innerHTML = '<span>' + (res.saved ? 'saved try-on, made earlier with Clothsy' : 'live try-on by Clothsy in ' + res.latency.toFixed(1) + ' s') + '</span><span>' + (saved ? 'read-out saved with it' : rd.cached ? 'read earlier (same picture)' : 'read in ' + ((performance.now() - t1) / 1000).toFixed(1) + ' s') + '</span>';
    await printLines(slip, readLines(rd, g));
    const text = readText(rd, g, res.saved ? 'This is a saved try-on.' : ''); wireSpeak(view, text); sayBox.textContent = text;
  } catch (e) { if (my !== nav) return; await printLines(slip, [lineHTML('colour', 'Colour', 'flag', esc(e.message), '', 'flag')]); }
}
async function tryon(g, p, my, onState) {
  const body = p ? { garment: g.id, model: p.id } : { garment: g.id, photo: myPhoto.url, consent: true };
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
    else if (s.status === 'success') return { url: s.url, saved: false, latency: s.latency, job: j.job };
    else if (s.status === 'failed') throw new Error('The try-on failed (' + (s.error || 'unknown') + '). No credit was used. Try another photo or garment.');
  }
}

// any photo of a person in an outfit (a try-on from another shop, or a photo of you): read it aloud
async function readAny() {
  const my = ++nav;
  view.innerHTML = '<a class="back" href="#/">' + ICON.back + 'Home</a><div class="head"><h1 tabindex="-1">Read me a photo</h1><p>Any photo of a person in an outfit: a try-on from another shop, or a photo of you. I\'ll say the colour, where the garment ends and the sleeves.</p></div>' +
    '<div class="upload" style="max-width:520px"><div class="file"><span class="btn ghost">' + ICON.camera + 'Choose or take a photo</span><input type="file" accept="image/jpeg,image/png" aria-label="Choose or take a photo of a person in an outfit"></div>' +
    '<label class="check"><input type="checkbox" id="consent"> <span>I may use this photo, and anyone in it is me or agreed to it and is 18 or over. It is sent to an AI model to be read and is not kept by this site.</span></label>' +
    '<button class="btn primary" type="button" id="go" disabled>Read it' + ICON.arrow + '</button><p class="err" role="alert" hidden></p></div><div class="out"></div>';
  const inp = qs('input[type=file]', view), go = qs('#go', view), consent = qs('#consent', view), err = qs('.err', view), out = qs('.out', view);
  let url = null; const upd = () => go.disabled = !(url && consent.checked); consent.onchange = upd;
  let cropped = false; models();
  inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return; err.hidden = true; try { url = await shrink(f); } catch { url = null; err.textContent = 'That file could not be read as a photo. Try a JPEG or PNG.'; err.hidden = false; } upd();
    if (url) try { const m = await models(); const c = m.checkPersonPhoto(await loadImg(url)); cropped = c.ok && c.issues.some(x => /feet/.test(x)); } catch { cropped = false; } };
  go.onclick = async () => {
    if (go.disabled) return; go.disabled = true; err.hidden = true; const mine = nav;
    out.innerHTML = '<div class="pair" style="margin-top:28px"><figure class="plate"><div class="pic"><img alt="The photo you chose."></div></figure>' + slipHTML('<h2>Your photo</h2>', { lines: waitLines() }) + '</div>';
    const im = qs('img', out); im.src = url; im.onload = () => qs('.plate', out).style.setProperty('--ar', im.naturalWidth + '/' + im.naturalHeight);
    sayBox.textContent = 'Reading the photo…';
    try { const t1 = performance.now(); const rd = await readPhoto({ photo: url, consent: true }); if (mine !== nav) return;
      const slip = qs('.slip', out); qs('.total', slip).innerHTML = '<span>' + (rd.cached ? 'read earlier (same photo)' : 'read in ' + ((performance.now() - t1) / 1000).toFixed(1) + ' s') + '</span><span>not checked against a listing</span>';
      await printLines(slip, readLines(rd, null, cropped)); const text = readText(rd, null, '', cropped); wireSpeak(out, text); sayBox.textContent = text; }
    catch (e) { if (mine !== nav) return; err.textContent = e.message; err.hidden = false; out.innerHTML = ''; speak(e.message); }
    upd();
  };
}
function notFound() { view.innerHTML = '<div class="head"><h1 tabindex="-1">Nothing here</h1><p>That page does not exist.</p></div><a class="btn primary" href="#/">Home</a>'; }

// ---------- router ----------
const TITLES = { '': 'Checked Try-On', pick: 'Pick a garment · Checked Try-On', who: 'Who should wear it? · Checked Try-On', r: 'Your try-on, read aloud · Checked Try-On', read: 'Read me a photo · Checked Try-On' };
async function route() {
  if (canSpeak) speechSynthesis.cancel();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); nav++;
  document.title = TITLES[parts[0] || ''] || TITLES[''];
  const first = !route.ran; route.ran = true;
  if (!parts.length) await home(); else if (parts[0] === 'pick') await pick(); else if (parts[0] === 'who') await who(parts[1]); else if (parts[0] === 'r') await result(parts[1], parts[2]); else if (parts[0] === 'read') await readAny(); else notFound();
  if (!first) { window.scrollTo(0, 0); const h = qs('h1', view); if (h) h.focus({ preventScroll: true }); }
}
addEventListener('hashchange', route); route();
