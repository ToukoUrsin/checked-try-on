// Checked Try-On server: static files, a thin rate-limited proxy to the Clothsy AI try-on API, and the read-out
// (one vision-model call through an OpenAI-compatible relay, prompt in read_prompt.json).
// Keys stay here (env CLOTHSY_API_KEY, RELAY_TOKEN); the browser never sees them.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const PORT = +process.env.PORT || 8080; const ROOT = path.resolve('public');
const KEY = process.env.CLOTHSY_API_KEY || ''; const API = 'https://api.clothsyai.fabricvton.com/api/v1';
const FLOOR = +(process.env.CREDIT_FLOOR || 5);          // never spend below this many credits
// before judging, keep the try-on allowance for the judges: live try-ons open on the submission deadline
const JUDGING_FROM = Date.parse(process.env.JUDGING_FROM || '2026-12-31T22:00:00Z');
const floor = () => Date.now() < JUDGING_FROM ? +(process.env.CREDIT_FLOOR_PRE || 24) : FLOOR;
const JUDGING_TO = Date.parse(process.env.JUDGING_TO || '2027-01-09T00:00:00Z');
// spread what is left over the judging days so a judge late in the week still gets a live try-on
const dayCap = () => { const daysLeft = Math.max(1, Math.ceil((JUDGING_TO - Date.now()) / 864e5)); const spare = credits == null ? DAY_CAP : Math.max(0, credits - FLOOR); return Math.min(DAY_CAP, Math.max(3, Math.ceil(spare / daysLeft))); };
const PER_IP_DAY = +(process.env.PER_IP_DAY || 4);       // live try-ons per visitor per day
const DAY_CAP = +(process.env.DAY_CAP || 25);            // live try-ons per day in total
// before judging opens a reserve is kept for the judges (1-8 Jan 2027)
const JUDGING_FROM = Date.parse(process.env.JUDGING_FROM || '2026-12-31T22:00:00Z');
const floor = () => Date.now() < JUDGING_FROM ? +(process.env.CREDIT_FLOOR_PRE || 24) : FLOOR;
const JUDGING_TO = Date.parse(process.env.JUDGING_TO || '2027-01-09T00:00:00Z');
// during judging, spread what is left over the days left, so the last judge still gets live try-ons
const dayCap = () => { if (Date.now() < JUDGING_FROM) return +(process.env.DAY_CAP_PRE || 8); const daysLeft = Math.max(1, Math.ceil((JUDGING_TO - Date.now()) / 864e5)); const spare = credits == null ? DAY_CAP : Math.max(0, credits - FLOOR); return Math.min(DAY_CAP, Math.max(4, Math.ceil(spare / daysLeft))); };
const RELAY = 'https://hk-llm-relay.fly.dev/v1/chat/completions'; const RELAY_TOKEN = process.env.RELAY_TOKEN || '';
const READ = JSON.parse(fs.readFileSync(path.resolve('read_prompt.json'), 'utf8'));
const SAVED_READ = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalogue/readings.json'), 'utf8')), SAVED_CMP = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalogue/compares.json'), 'utf8'));
// the same catalogue picture, sent as a file instead of by id, gets the same stored reading (sha256 of the bytes -> readings.json)
const SAVED_BY_SHA = new Map(); for (const id of Object.keys(SAVED_READ)) { try { SAVED_BY_SHA.set(crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'catalogue/tryons', id + '.jpg'))).digest('hex'), id); } catch { } }
const COL = JSON.parse(fs.readFileSync(path.resolve('colour_prompt.json'), 'utf8'));   // base colour + print, a second call in parallel (eval/colour)   // the exact prompt the test in eval/fp scored
const CMP = JSON.parse(fs.readFileSync(path.resolve('compare_prompt.json'), 'utf8'));   // try-on vs shop photo
// "Ask about your clothes": a blind person's own question about a photo (eval5: real VizWiz colour questions), one call, sent exactly as eval5/run.py sends it
const ASK = JSON.parse(fs.readFileSync(path.resolve('ask_prompt.json'), 'utf8')); const ASK_DEFAULT = 'What colour is it?';
// the real VizWiz examples (public/vizwiz/examples.json, eval5/make_examples.py): photo and question from the bundle, never from the client
const VZ = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'vizwiz/examples.json'), 'utf8')); } catch { return { examples: [] }; } })();
const VZ_EX = new Map(VZ.examples.map(e => [e.id, e]));
const READ_PER_IP_DAY = +(process.env.READ_PER_IP_DAY || 20), READ_DAY_CAP = +(process.env.READ_DAY_CAP || 300);
const TMP = '/tmp/checked'; fs.mkdirSync(TMP, { recursive: true });
const GARMENTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalogue/garments.json'), 'utf8'));
const PEOPLE = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalogue/people.json'), 'utf8'));
const G = Object.fromEntries(GARMENTS.map(g => [g.id, g])); const PP = Object.fromEntries(PEOPLE.map(p => [p.id, p]));
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.tflite': 'application/octet-stream', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };

const H = k => ({ Authorization: 'Bearer ' + (k || KEY) });
// a visitor's own Clothsy key (e.g. the sponsor's): used for that visitor's try-ons only, kept in memory for the job, never logged or stored
const KEY_RE = /^[\x21-\x7e]{16,200}$/; const keyCredits = new Map(); // sha(key) -> {c, at}
async function creditsOf(k) { const h = crypto.createHash('sha256').update(k).digest('hex'); const m = keyCredits.get(h); if (m && Date.now() - m.at < 30000) return m.c; try { const r = await fetch(API + '/account', { headers: H(k) }); if (!r.ok) return null; const c = (await r.json()).credits; keyCredits.set(h, { c, at: Date.now() }); if (keyCredits.size > 200) keyCredits.delete(keyCredits.keys().next().value); return c; } catch { return null; } }
const byoIp = new Map(); let byoDay = day0(); function day0() { return new Date().toISOString().slice(0, 10); }
function byoAllowed(ip, n = 30) { if (byoDay !== day0()) { byoDay = day0(); byoIp.clear(); } return (byoIp.get(ip) || 0) < n; } function byoBump(ip) { byoIp.set(ip, (byoIp.get(ip) || 0) + 1); }
let credits = null, creditsAt = 0;
async function getCredits(force) { if (!KEY) return 0; if (!force && Date.now() - creditsAt < 60000 && credits != null) return credits; try { const r = await fetch(API + '/account', { headers: H() }); const j = await r.json(); credits = j.credits; creditsAt = Date.now(); } catch { } return credits; }
async function upload(buf, name, k) { const fd = new FormData(); fd.append('file', new Blob([buf], { type: 'image/jpeg' }), name); const r = await fetch(API + '/images', { method: 'POST', headers: H(k), body: fd }); if (!r.ok) throw new Error('upload ' + r.status + ' ' + (await r.text()).slice(0, 200)); return (await r.json()).id; }
const imgIds = new Map(); // sha -> {id, at}
async function imageId(buf, name, k) { const h = crypto.createHash('sha256').update(buf).digest('hex') + (k ? ':' + crypto.createHash('sha256').update(k).digest('hex').slice(0, 16) : ''); const c = imgIds.get(h); if (c && Date.now() - c.at < 20 * 3600e3) return c.id; const id = await upload(buf, name, k); imgIds.set(h, { id, at: Date.now() }); if (imgIds.size > 2000) imgIds.delete(imgIds.keys().next().value); return id; }

// one Clothsy start at a time (parallel starts return 502)
const jobs = new Map(); const queue = []; let busy = false;
const day = () => new Date().toISOString().slice(0, 10); const ipCount = new Map(); let dayCount = { d: day(), n: 0 };
function bump(ip) { if (dayCount.d !== day()) { dayCount = { d: day(), n: 0 }; ipCount.clear(); } dayCount.n++; ipCount.set(ip, (ipCount.get(ip) || 0) + 1); }
const readIp = new Map(); let readDay = { d: day(), n: 0 };
function readAllowed(ip) { if (readDay.d !== day()) { readDay = { d: day(), n: 0 }; readIp.clear(); } return readDay.n < READ_DAY_CAP && (readIp.get(ip) || 0) < READ_PER_IP_DAY; }
function readBump(ip) { readDay.n++; readIp.set(ip, (readIp.get(ip) || 0) + 1); }
const readCache = new Map(); // sha -> reading
async function readOut(buf, noperson = false) {
  const sid = SAVED_BY_SHA.get(crypto.createHash('sha256').update(buf).digest('hex')); if (sid) return { ...SAVED_READ[sid], saved: true };
  const h = crypto.createHash('sha256').update(buf).update(noperson ? 'np' : '').digest('hex'); if (readCache.has(h)) return { ...readCache.get(h), cached: true };
  const t0 = Date.now(); let r, tries = 0; const colP = noperson ? Promise.resolve(null) : colourOut(buf).catch(() => null);
  const bodyJ = { model: READ.model, messages: [{ role: 'user', content: [{ type: 'text', text: READ.prompt + (noperson ? ' Also add key "clothing": true if a garment is clearly visible (worn or laid flat), false if the photo shows no garment (blank, noise, scenery, an object) Also add key "readable": false if the photo is so dark, blurry or burned out that a sighted person could not tell the colour, else true.' : '') }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + buf.toString('base64') } }] }], max_tokens: READ.max_tokens, temperature: READ.temperature ?? 0, response_format: { type: 'json_object' } };
  while (true) { r = await fetch(RELAY, { method: 'POST', headers: { Authorization: 'Bearer ' + RELAY_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(bodyJ) }); if (r.ok || tries++ >= 2 || r.status < 500) break; await new Promise(ok => setTimeout(ok, 2000 * tries)); }
  if (!r.ok) throw new Error('reader ' + r.status);
  let j = {}; try { j = JSON.parse((await r.json()).choices[0].message.content); } catch { }
  const clean = v => { const s = String(v || '').trim(); return /^(unknown|not visible|none|n\/a|unclear|no garment|-)$/i.test(s) ? '' : s; };
  if (noperson && j.readable === false) { const out = { garment: '', colour: '', hem: null, sleeve: null, unreadable: true, ms: Date.now() - t0 }; readCache.set(h, out); return out; }
  if (noperson && j.clothing === false) { const out = { garment: 'no garment', colour: '', hem: null, sleeve: null, ms: Date.now() - t0 }; readCache.set(h, out); return out; }
  const out = { garment: clean(j.garment).slice(0, 60), colour: clean(j.colour).replace(/\bgray\b/g, 'grey').replace(/\bGray\b/g, 'Grey').slice(0, 40), hem: READ.hem.includes(j.hem) ? j.hem : null, sleeve: READ.sleeve.includes(j.sleeve) ? j.sleeve : null, ms: Date.now() - t0 };
  if (noperson) out.hem = null; // no person in the photo: where it ends on a body cannot be read
  const col = await colP; if (col && clean(col.colour)) { out.colour = clean(col.colour).replace(/\bgray\b/gi, 'grey').slice(0, 40); out.print = clean(col.print).slice(0, 60); out.say = clean(col.say).replace(/\bgray\b/gi, 'grey').slice(0, 80); out.ms = Date.now() - t0; }
  readCache.set(h, out); if (readCache.size > 500) readCache.delete(readCache.keys().next().value); return out;
}
async function colourOut(buf) {
  const bodyJ = { model: COL.model, messages: [{ role: 'user', content: [{ type: 'text', text: COL.prompt }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + buf.toString('base64') } }] }], max_tokens: COL.max_tokens, temperature: COL.temperature ?? 0, response_format: { type: 'json_object' } };
  let r, tries = 0; while (true) { r = await fetch(RELAY, { method: 'POST', headers: { Authorization: 'Bearer ' + RELAY_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(bodyJ) }); if (r.ok || tries++ >= 2 || r.status < 500) break; await new Promise(ok => setTimeout(ok, 2000 * tries)); }
  if (!r.ok) return null; try { return JSON.parse((await r.json()).choices[0].message.content); } catch { return null; }
}
const askCache = new Map(); // sha(image) + question -> answer
const askKey = (buf, q) => crypto.createHash('sha256').update(buf).update('\n' + q).digest('hex');
async function askOut(buf, mime, q) {
  const h = askKey(buf, q); if (askCache.has(h)) return { ...askCache.get(h), cached: true };
  const t0 = Date.now();
  const bodyJ = { model: ASK.model, temperature: 0, max_tokens: ASK.max_tokens, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [{ type: 'text', text: ASK.prompt.split('{question}').join(q) }, { type: 'image_url', image_url: { url: 'data:image/' + mime + ';base64,' + buf.toString('base64'), detail: 'high' } }] }] };
  let r, tries = 0; while (true) { r = await fetch(RELAY, { method: 'POST', headers: { Authorization: 'Bearer ' + RELAY_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(bodyJ) }); if (r.ok || tries++ >= 2 || r.status < 500) break; await new Promise(ok => setTimeout(ok, 2000 * tries)); }
  if (!r.ok) throw new Error('ask ' + r.status);
  let j; try { j = JSON.parse((await r.json()).choices[0].message.content); } catch { throw new Error('ask: not JSON'); }
  const out = { ...askClean(j), ms: Date.now() - t0 };
  askCache.set(h, out); if (askCache.size > 300) askCache.delete(askCache.keys().next().value); return out;
}
// the model's JSON, kept to its six keys; "gray" said the way the rest of the app says it
const askClean = j => { const s = (v, n) => v == null || v === '' ? null : String(v).replace(/[<>]/g, '').replace(/\bgray\b/g, 'grey').replace(/\bGray\b/g, 'Grey').trim().slice(0, n) || null;
  const can = j.can_tell === false ? false : !!s(j.colour, 40); const why = can ? null : s(j.why_not, 60), re = can ? null : s(j.retake, 120); const dot = t => t.replace(/[.!\s]+$/, ''); const up = t => t.charAt(0).toUpperCase() + t.slice(1);
  // a refusal is said the same way every time, built here from its parts (the model's own wording of it varied)
  const w = why ? dot(why).replace(/\s+to (identify|tell|see|name)( the)?( garment)?('s)? colou?r$/i, '') : null;
  const say = can ? s(j.say, 200) : (w && /^no\b/i.test(w) ? up(w) + '.' : 'I can\'t tell the colour' + (w ? ': ' + w : ' from this photo') + '.') + (re ? ' ' + up(dot(re)) + '.' : '');
  return { can_tell: can, why_not: why, retake: re, colour: can ? s(j.colour, 40) : null, print: can ? s(j.print, 80) : null, say }; };
// did the try-on keep the garment? one vision call with the shop photo and the try-on; returns only the fields it changed
const cmpCache = new Map();
async function compareOut(prod, tryon) {
  const h = crypto.createHash('sha256').update(prod).update(tryon).digest('hex'); if (cmpCache.has(h)) return { ...cmpCache.get(h), cached: true };
  const t0 = Date.now(); const img = b => ({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + b.toString('base64') } });
  const bodyJ = JSON.stringify({ model: CMP.model, messages: [{ role: 'user', content: [{ type: 'text', text: CMP.prompt }, img(prod), img(tryon)] }], max_tokens: CMP.max_tokens, response_format: { type: 'json_object' } });
  const once = async () => { let r, tries = 0; while (true) { r = await fetch(RELAY, { method: 'POST', headers: { Authorization: 'Bearer ' + RELAY_TOKEN, 'Content-Type': 'application/json' }, body: bodyJ }); if (r.ok || tries++ >= 3 || (r.status < 500 && r.status !== 429)) break; await new Promise(ok => setTimeout(ok, (r.status === 429 ? 8000 : 2000) * tries)); }
    if (!r.ok) throw new Error('compare ' + r.status); try { return JSON.parse((await r.json()).choices[0].message.content); } catch { return null; } };
  // two looks at the same pair; a field counts as changed if either look is sure it changed (one look misses about 1 in 10)
  const looks = (await Promise.allSettled([once(), once()])).filter(x => x.status === 'fulfilled' && x.value).map(x => x.value); if (!looks.length) throw new Error('compare failed');
  const s = v => String(v || '').replace(/[<>]/g, '').trim().slice(0, 60);
  const changed = [], kept = [];
  for (const f of CMP.fields) { const x = looks.map(j => j[f]).find(x => x && typeof x === 'object' && x.same === false && s(x.shop) && !/not visible/i.test(x.shop)); if (x) changed.push({ field: f, shop: s(x.shop), tryon: s(x.tryon) }); else kept.push(f); }
  let other = s(looks.map(j => j.other).find(o => o && !/consistent|unchanged|no (clear |other )?change|^none\.?$|same/i.test(o))).slice(0, 120);
  const out = { changed, kept, other, looks: looks.length, ms: Date.now() - t0 };
  cmpCache.set(h, out); if (cmpCache.size > 300) cmpCache.delete(cmpCache.keys().next().value); return out;
}
// a garment's listing: its shop photos in the order the picker ranked them (front, whole garment, not worn first)
function garmentJob(g) { if (!g.pick || !g.pick.length) return { garment: fs.readFileSync(path.join(ROOT, 'catalogue', g.file || ('garments/' + g.id + '.jpg'))), photoNo: 1, verify: true };
  const f = n => fs.readFileSync(path.join(ROOT, 'catalogue/listing', g.id, n + '.jpg')); const a = g.pick[1] ? { buf: f(g.pick[1]), no: g.pick[1] } : null;
  return { garment: f(g.pick[0]), photoNo: g.pick[0], alt: a, verify: true }; }
// the shop photo a try-on of g was made from (photo number n of its listing), as sent to Clothsy
function shopPhoto(g, n) { if (g.pick && g.pick.length) { const f = path.join(ROOT, 'catalogue/listing', g.id, (n || g.pick[0]) + '.jpg'); if (fs.existsSync(f)) return fs.readFileSync(f); } return fs.readFileSync(path.join(ROOT, 'catalogue', g.file || ('garments/' + g.id + '.jpg'))); }
function savedMeta(f) { try { const j = JSON.parse(fs.readFileSync(f + '.json', 'utf8')); return { photo: j.photo, check: j.check || null, latency: j.latency, total_s: j.total_s, wait_s: j.wait_s }; } catch { return {}; } }
function allowed(ip) { return !limitReason(ip); }
// why a live try-on on the demo key is refused today: 'day_cap' (all visitors), 'visitor_limit' (this visitor), or null
function limitReason(ip) { if (dayCount.d !== day()) return null; if (dayCount.n >= dayCap()) return 'day_cap'; if ((ipCount.get(ip) || 0) >= PER_IP_DAY) return 'visitor_limit'; return null; }
// a try-on already queued or running for the same person photo + garment (+ key): a second POST (Back/Forward, double tap) joins it instead of spending a second credit
const inflight = new Map(); // dedupe key -> job
const dedupeKey = (person, gid, k) => crypto.createHash('sha256').update(person).digest('hex') + ':' + gid + (k ? ':' + crypto.createHash('sha256').update(k).digest('hex').slice(0, 16) : '');
function addJob(job) { jobs.set(job.id, job); if (job.dk) inflight.set(job.dk, job); queue.push(job); pump(); }
// one Clothsy run: upload (ids reused for 20 h), start, poll; returns the image and Clothsy's own time
async function runClothsy(job, garmentBuf, garmentName, title, k) {
  const pid = await imageId(job.person, 'person.jpg', k); const gid = await imageId(garmentBuf, garmentName, k);
  const t0 = Date.now(); let r, tries = 0; const idem = crypto.randomUUID();
  while (true) { r = await fetch(API + '/tryons', { method: 'POST', headers: { ...H(k), 'Content-Type': 'application/json', 'Idempotency-Key': idem }, body: JSON.stringify({ personImageId: pid, garmentImageId: gid, title: title.slice(0, 120), consent: true }) }); if (r.status === 202 || r.status === 200 || tries++ >= 2 || r.status < 500) break; await new Promise(ok => setTimeout(ok, 1500)); }
  const j = await r.json().catch(() => ({}));
  if (r.status !== 202 && r.status !== 200) throw new Error((j.error && (j.error.code || j.error.message)) || j.code || ('start ' + r.status));
  let g = j; const tid = j.id;
  while (g.status === 'pending' || g.status === 'processing') { await new Promise(ok => setTimeout(ok, 2500)); g = await (await fetch(API + '/tryons/' + tid, { headers: H(k) })).json(); }
  if (g.status !== 'success') throw new Error(g.code || g.errorCode || g.message || 'failed');
  const img = Buffer.from(await (await fetch(g.resultUrl)).arrayBuffer());
  if (!k) { credits = credits != null ? credits - 1 : null; }
  return { img, latency: +((Date.now() - t0) / 1000).toFixed(1) };
}
// the repaired request names the details the first try changed, in the shop's own words
function repairedTitle(title, changed) { const extra = changed.map(c => c.shop).filter(Boolean).join(', '); return (extra ? title + ', ' + extra : title).slice(0, 120); }
// eval2 (30 new garments): a second call fixed no more than a plain re-roll, so the retry is off unless REPAIR=1
async function canRepair(job) { if (process.env.REPAIR !== '1') return false; if (job.key) { const kc = await creditsOf(job.key); return kc != null && kc >= 1; } const c = await getCredits(true); return c != null && c > floor() + 1 && dayCount.n < dayCap(); }
async function pump() {
  if (busy || !queue.length) return; busy = true; const job = queue.shift();
  try {
    job.status = 'uploading'; const k = job.key; job.startedAt = Date.now();
    job.status = 'pending';
    const first = await runClothsy(job, job.garment, job.garmentId + '.jpg', job.title, k);
    fs.writeFileSync(path.join(TMP, job.id + '.jpg'), first.img);
    job.first = { url: '/api/result/' + job.id + '.jpg', latency: first.latency, photo: job.photoNo };
    let finalImg = first.img, finalCheck = null, checkMs = 0;
    if (job.verify && RELAY_TOKEN) {
      job.status = 'checking'; let t = Date.now();
      try { finalCheck = await compareOut(job.garment, first.img); } catch { finalCheck = null; } checkMs += Date.now() - t; job.first.check = finalCheck;
      if (finalCheck && finalCheck.changed.length && await canRepair(job)) {
        job.status = 'repairing'; const alt = job.alt || { buf: job.garment, no: job.photoNo }; const title2 = repairedTitle(job.title, finalCheck.changed);
        if (!k) bump('repair');
        try {
          const second = await runClothsy(job, alt.buf, job.garmentId + '-' + alt.no + '.jpg', title2, k);
          fs.writeFileSync(path.join(TMP, job.id + '-2.jpg'), second.img);
          job.status = 'checking'; t = Date.now(); let c2 = null; try { c2 = await compareOut(alt.buf, second.img); } catch { } checkMs += Date.now() - t;
          job.repair = { url: '/api/result/' + job.id + '-2.jpg', latency: second.latency, photo: alt.no, title: title2, check: c2, why: finalCheck.changed.map(c => c.field) };
          if (c2 && c2.changed.length < finalCheck.changed.length) { finalImg = second.img; finalCheck = c2; job.repair.used = true; fs.writeFileSync(path.join(TMP, job.id + '.jpg'), second.img); fs.writeFileSync(path.join(TMP, job.id + '-1.jpg'), first.img); job.first.url = '/api/result/' + job.id + '-1.jpg'; }
        } catch (e) { job.repair = { error: String(e.message || e).slice(0, 160) }; }
      }
    }
    const photo = job.repair && job.repair.used ? job.repair.photo : job.photoNo;
    Object.assign(job, { status: 'success', url: '/api/result/' + job.id + '.jpg', photo, latency: job.first.latency, clothsy_s: +(job.first.latency + (job.repair && job.repair.latency || 0)).toFixed(1), check_s: +(checkMs / 1000).toFixed(1), total_s: +((Date.now() - job.startedAt) / 1000).toFixed(1), wait_s: +((job.startedAt - job.created) / 1000).toFixed(1), check: finalCheck });
    // a model try-on kept for the day: the picture, plus which shop photo it was made from and its check, so a revisit shows the same thing without new calls
    if (job.cacheAs) { fs.mkdirSync(path.dirname(job.cacheAs), { recursive: true }); fs.writeFileSync(job.cacheAs, finalImg); fs.writeFileSync(job.cacheAs + '.json', JSON.stringify({ photo, check: finalCheck, latency: job.latency, total_s: job.total_s, wait_s: job.wait_s })); }
  } catch (e) { job.status = 'failed'; job.error = String(e.message || e).slice(0, 200); }
  finally { if (job.dk && inflight.get(job.dk) === job) inflight.delete(job.dk); job.person = job.garment = job.key = job.alt = null; busy = false; setTimeout(pump, 300); }
}
setInterval(() => { const now = Date.now(); for (const [id, j] of jobs) if (now - j.created > 3600e3) { jobs.delete(id); fs.rm(path.join(TMP, id + '.jpg'), () => { }); } }, 600e3);

// the read and compare APIs answer any origin, so a shop's own product page can use /embed.js (no cookies, same per-visitor limits)
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(obj)); };
async function body(req, max = 6e6) { const ch = []; let n = 0; for await (const c of req) { n += c.length; if (n > max) throw new Error('too large'); ch.push(c); } return Buffer.concat(ch); }
function ipOf(req) { return (req.headers['fly-client-ip'] || req.socket.remoteAddress || '').toString(); }

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'); const p = url.pathname;
    if (req.method === 'OPTIONS' && (p === '/api/read' || p === '/api/compare' || p === '/api/ask')) { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' }); return res.end(); }
    if (p === '/api/status') { const c = await getCredits(); const why = !KEY || c == null || c <= floor() ? 'credits' : limitReason(ipOf(req)); return send(res, 200, { live: !why, ...(why ? { reason: why } : {}), queue: queue.length + (busy ? 1 : 0) }); }
    if (p === '/api/tryon' && req.method === 'POST') {
      const j = JSON.parse((await body(req)).toString()); const g = G[j.garment]; if (!g) return send(res, 400, { error: 'Unknown garment.' });
      let person, cacheAs = null;
      if (j.model) { const m = PP[j.model]; if (!m) return send(res, 400, { error: 'Unknown model.' });
        const saved = path.join(ROOT, 'catalogue/tryons', m.id + '_' + g.id + '.jpg');
        if (fs.existsSync(saved)) return send(res, 200, { status: 'success', url: '/catalogue/tryons/' + m.id + '_' + g.id + '.jpg', saved: true });
        person = fs.readFileSync(path.join(ROOT, 'catalogue', m.file || ('people/' + m.id + '.jpg')));
        cacheAs = path.join(TMP, 'saved', m.id + '_' + g.id + '.jpg');
        if (fs.existsSync(cacheAs)) return send(res, 200, { status: 'success', url: '/api/saved/' + m.id + '_' + g.id + '.jpg', saved: true, made: 'live', ...savedMeta(cacheAs) });
      } else {
        if (j.consent !== true) return send(res, 400, { error: 'Please confirm the photo is of you and you are 18 or over.' });
        const m = /^data:image\/(jpeg|png);base64,(.+)$/.exec(j.photo || ''); if (!m) return send(res, 400, { error: 'Please send a JPEG or PNG photo.' });
        person = Buffer.from(m[2], 'base64'); if (person.length > 4e6) return send(res, 400, { error: 'The photo must be under 4 MB.' });
      }
      const ip = ipOf(req);
      const dk = dedupeKey(person, g.id, j.apiKey != null ? String(j.apiKey).trim() : ''); const dup = inflight.get(dk);
      if (dup && dup.status !== 'success' && dup.status !== 'failed') return send(res, 202, { job: dup.id, position: dup.status === 'queued' ? queue.indexOf(dup) + 1 : 0, joined: true });
      if (j.apiKey != null) { const uk = String(j.apiKey).trim(); if (!KEY_RE.test(uk)) return send(res, 400, { error: 'That does not look like a Clothsy API key.' });
        if (!byoAllowed(ip)) return send(res, 429, { error: 'This demo runs 30 try-ons per visitor per day, even on your own key.', reason: 'visitor_limit' });
        const kc = await creditsOf(uk); if (kc == null) return send(res, 401, { error: 'Clothsy did not accept that key.' }); if (kc < 1) return send(res, 402, { error: 'That Clothsy key has no credits left.', reason: 'credits' });
        byoBump(ip); const id = crypto.randomUUID(); const job = { id, dk, created: Date.now(), status: 'queued', person, key: uk, ...garmentJob(g), garmentId: g.id, title: g.title, cacheAs };
        addJob(job); return send(res, 202, { job: id, position: queue.length }); }
      const c = await getCredits();
      if (!KEY || c == null || c <= floor()) return send(res, 503, { error: 'Live try-ons are paused: the demo has used its try-on allowance. Saved results still work.', live: false, reason: 'credits' });
      const why = limitReason(ip);
      if (why === 'day_cap') return send(res, 429, { error: 'Live try-ons have reached today\'s limit for this demo. Saved results still work.', live: false, reason: 'day_cap' });
      if (why) return send(res, 429, { error: 'This demo allows ' + PER_IP_DAY + ' live try-ons per visitor per day. Saved results still work.', live: false, reason: 'visitor_limit' });
      bump(ip);
      const id = crypto.randomUUID(); const job = { id, dk, created: Date.now(), status: 'queued', person, ...garmentJob(g), garmentId: g.id, title: g.title, cacheAs };
      addJob(job);
      return send(res, 202, { job: id, position: queue.length });
    }
    if (p === '/api/read' && req.method === 'POST') {
      const j = JSON.parse((await body(req)).toString()); let buf;
      if (j.saved) { const id = String(j.saved); if (!/^p\d+_g\d+$/.test(id)) return send(res, 400, { error: 'Unknown try-on.' }); if (SAVED_READ[id]) return send(res, 200, { ...SAVED_READ[id], saved: true });
        const f = [path.join(ROOT, 'catalogue/tryons', id + '.jpg'), path.join(TMP, 'saved', id + '.jpg')].find(x => fs.existsSync(x)); if (!f) return send(res, 404, { error: 'That try-on is not saved.' }); buf = fs.readFileSync(f); }
      else if (j.job) { const jb = jobs.get(String(j.job)); const f = jb && jb.status === 'success' && path.join(TMP, jb.id + '.jpg'); if (!f || !fs.existsSync(f)) return send(res, 404, { error: 'That try-on is no longer here. Make it again.' }); buf = fs.readFileSync(f); }
      else { if (j.consent !== true) return send(res, 400, { error: 'Please confirm you may use this photo and any person in it is you or agreed, and 18 or over.' });
        const m = /^data:image\/(jpeg|png);base64,(.+)$/.exec(j.photo || ''); if (!m) return send(res, 400, { error: 'Please send a JPEG or PNG photo.' });
        buf = Buffer.from(m[2], 'base64'); if (buf.length > 4e6) return send(res, 400, { error: 'The photo must be under 4 MB.' }); }
      const ip = ipOf(req);
      if (!RELAY_TOKEN) return send(res, 503, { error: 'Reading is switched off on this server.' });
      if (!readAllowed(ip)) return send(res, 429, { error: 'This demo reads ' + READ_PER_IP_DAY + ' photos per visitor per day. Saved results still work.' });
      readBump(ip);
      try { return send(res, 200, await readOut(buf, j.noperson !== false)); } catch (e) { return send(res, 502, { error: 'The reader did not answer. Try again in a minute.' }); }
    }
    if (p === '/api/ask' && req.method === 'POST') {
      let j; try { j = JSON.parse((await body(req)).toString()); } catch { return send(res, 400, { error: 'Please send the photo and question as JSON.' }); }
      if (!j || typeof j !== 'object') return send(res, 400, { error: 'Please send the photo and question as JSON.' });
      let buf, mime = 'jpeg', q, ex = null;
      if (j.example != null) { ex = VZ_EX.get(String(j.example)); if (!ex) return send(res, 400, { error: 'Unknown example.' });
        q = ex.question; try { buf = fs.readFileSync(path.join(ROOT, 'vizwiz', path.basename(ex.id))); } catch { return send(res, 404, { error: 'That example photo is missing.' }); } }
      else {
        if (j.question != null && typeof j.question !== 'string') return send(res, 400, { error: 'The question must be text.' });
        q = String(j.question || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim() || ASK_DEFAULT;
        if (q.length > 200) return send(res, 400, { error: 'Please keep the question under 200 characters.' });
        if (j.consent !== true) return send(res, 400, { error: 'Please confirm you may use this photo and any person in it is you or agreed, and 18 or over.' });
        const m = /^data:image\/(jpeg|png);base64,(.+)$/.exec(typeof j.image === 'string' ? j.image : ''); if (!m) return send(res, 400, { error: 'Please send a JPEG or PNG photo.' });
        buf = Buffer.from(m[2], 'base64'); mime = m[1]; if (buf.length < 100) return send(res, 400, { error: 'Please send a JPEG or PNG photo.' }); if (buf.length > 4e6) return send(res, 400, { error: 'The photo must be under 4 MB.' });
      }
      // an example's answer from the eval5 test run, verbatim: shown when no live answer can be had, so the page still works
      const stored = ex ? { ...ex.ours_json, question: q, example: ex.id, saved: true } : null;
      const ip = ipOf(req);
      if (!RELAY_TOKEN) return stored ? send(res, 200, stored) : send(res, 503, { error: 'Asking is switched off on this server.' });
      const hit = askCache.get(askKey(buf, q)); if (hit) return send(res, 200, { ...hit, cached: true, question: q, ...(ex ? { example: ex.id } : {}) }); // asked before: no new call, not counted
      if (!readAllowed(ip)) return stored ? send(res, 200, stored) : send(res, 429, { error: 'This demo answers ' + READ_PER_IP_DAY + ' photos per visitor per day.' });
      readBump(ip);
      try { return send(res, 200, { ...(await askOut(buf, mime, q)), question: q, ...(ex ? { example: ex.id } : {}) }); }
      catch (e) { return stored ? send(res, 200, stored) : send(res, 502, { error: 'The reader did not answer. Try again in a minute.' }); }
    }
    if (p === '/api/compare' && req.method === 'POST') {
      const j = JSON.parse((await body(req)).toString()); let prod, tbuf;
      const img64 = d => { const m = /^data:image\/(jpeg|png);base64,(.+)$/.exec(d || ''); return m ? Buffer.from(m[2], 'base64') : null; };
      if (j.saved) { const id = String(j.saved); if (!/^p\d+_g\d+$/.test(id)) return send(res, 400, { error: 'Unknown try-on.' }); if (SAVED_CMP[id]) return send(res, 200, { ...SAVED_CMP[id], saved: true }); const g = G[id.split('_')[1]];
        const f = [path.join(ROOT, 'catalogue/tryons', id + '.jpg'), path.join(TMP, 'saved', id + '.jpg')].find(x => fs.existsSync(x)); if (!f || !g) return send(res, 404, { error: 'That try-on is not saved.' });
        const meta = savedMeta(f); if (meta.check) return send(res, 200, { ...meta.check, cached: true, saved: true });
        tbuf = fs.readFileSync(f); prod = shopPhoto(g, meta.photo); }
      else if (j.job) { const jb = jobs.get(String(j.job)); const f = jb && jb.status === 'success' && path.join(TMP, jb.id + '.jpg'); const g = jb && G[jb.garmentId]; if (!f || !fs.existsSync(f) || !g) return send(res, 404, { error: 'That try-on is no longer here. Make it again.' }); if (jb.check) return send(res, 200, { ...jb.check, cached: true }); tbuf = fs.readFileSync(f); prod = shopPhoto(g, jb.photo); }
      else { if (j.consent !== true) return send(res, 400, { error: 'Please confirm you may use these photos.' }); tbuf = img64(j.photo); prod = img64(j.product); if (!tbuf || !prod) return send(res, 400, { error: 'Please send two JPEG or PNG photos.' }); if (tbuf.length > 4e6 || prod.length > 4e6) return send(res, 400, { error: 'Each photo must be under 4 MB.' }); }
      const ip = ipOf(req);
      if (!RELAY_TOKEN) return send(res, 503, { error: 'Checking is switched off on this server.' });
      if (!readAllowed(ip)) return send(res, 429, { error: 'This demo checks ' + READ_PER_IP_DAY + ' photos per visitor per day.' });
      readBump(ip);
      try { return send(res, 200, await compareOut(prod, tbuf)); } catch (e) { return send(res, 502, { error: 'The checker did not answer. Try again in a minute.' }); }
    }
    if (p === '/api/key-check' && req.method === 'POST') { const j = JSON.parse((await body(req, 4000)).toString()); const uk = String(j.apiKey || '').trim(); if (!KEY_RE.test(uk)) return send(res, 400, { error: 'That does not look like a Clothsy API key.' }); const ip = ipOf(req); if (!byoAllowed(ip, 20)) return send(res, 429, { error: 'Too many key checks today.' }); byoBump(ip); const kc = await creditsOf(uk); if (kc == null) return send(res, 401, { error: 'Clothsy did not accept that key.' }); return send(res, 200, { ok: true, credits: kc }); }
    if (p.startsWith('/api/job/')) { const j = jobs.get(p.slice(9)); if (!j) return send(res, 404, { error: 'Unknown job.' }); return send(res, 200, { status: j.status, url: j.url, photo: j.photo, wait_s: j.wait_s, latency: j.latency, error: j.error, position: j.status === 'queued' ? queue.indexOf(j) + 1 : 0, first: j.first && { url: j.first.url, latency: j.first.latency, photo: j.first.photo, check: j.first.check }, repair: j.repair, check: j.check, clothsy_s: j.clothsy_s, check_s: j.check_s, total_s: j.total_s }); }
    if (p.startsWith('/api/result/') || p.startsWith('/api/saved/')) { const f = p.startsWith('/api/result/') ? path.join(TMP, path.basename(p)) : path.join(TMP, 'saved', path.basename(p)); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600' }); return fs.createReadStream(f).pipe(res); }
    // static
    let f = path.join(ROOT, decodeURIComponent(p)); if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }); return res.end('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Not found · Checked Try-On</title><body style="font:17px/1.5 system-ui,sans-serif;margin:40px 20px;color:#161616;background:#ebebeb"><h1>Nothing here</h1><p>That page does not exist. <a href="/">Go to Checked Try-On</a></p>'); }
    const ext = path.extname(f); const long = /\/(vendor|models|catalogue)\//.test(f);
    res.writeHead(200, { 'content-type': T[ext] || 'application/octet-stream', 'access-control-allow-origin': '*', 'cache-control': long ? 'public, max-age=604800' : 'no-cache' });
    fs.createReadStream(f).pipe(res);
  } catch (e) { send(res, 500, { error: 'Server error.' }); }
}).listen(PORT, () => console.log('listening', PORT));
