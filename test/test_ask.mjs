// Input checks of POST /api/ask, with no network: the server runs without RELAY_TOKEN or a Clothsy key, so no AI or Clothsy call can be made.
// Also: the bundled VizWiz examples (public/vizwiz/examples.json) match eval5's files, and the try-on alt text (listing.js altText).
// node test/test_ask.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawn } from 'node:child_process';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0, n = 0; const ok = (c, msg) => { n++; if (!c) { fail++; console.log('FAIL', msg); } };
const PORT = 20000 + Math.floor(Math.random() * 20000);
const env = { ...process.env, PORT: String(PORT), RELAY_TOKEN: '', CLOTHSY_API_KEY: '' };
const srv = spawn(process.execPath, ['server.mjs'], { cwd: REPO, env, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('server did not start')), 15000); srv.stdout.on('data', d => { if (/listening/.test(String(d))) { clearTimeout(t); res(); } }); srv.on('exit', c => rej(new Error('server exited ' + c))); });
const B = 'http://127.0.0.1:' + PORT;
const ask = async (body, raw) => { const r = await fetch(B + '/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw ?? JSON.stringify(body) }); return { status: r.status, cors: r.headers.get('access-control-allow-origin'), j: await r.json().catch(() => null) }; };
try {
  const jpg = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(REPO, 'public/vizwiz/VizWiz_train_00003415.jpg')).toString('base64');
  let r;
  // bad image
  r = await ask({ consent: true }); ok(r.status === 400 && /JPEG or PNG/.test(r.j.error), 'no image: 400 (' + r.status + ')');
  r = await ask({ image: 'not a data url', consent: true }); ok(r.status === 400 && /JPEG or PNG/.test(r.j.error), 'not a data URL: 400');
  r = await ask({ image: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', consent: true }); ok(r.status === 400, 'gif: 400');
  r = await ask({ image: 'data:image/jpeg;base64,AAAA', consent: true }); ok(r.status === 400, 'a few bytes: 400');
  r = await ask({ image: 12345, consent: true }); ok(r.status === 400, 'image not a string: 400');
  r = await ask({ image: 'data:image/jpeg;base64,' + 'A'.repeat(5.4e6), consent: true }); ok(r.status === 400 && /4 MB/.test(r.j.error), 'over 4 MB: 400 (' + r.status + ')');
  r = await ask({ image: jpg }); ok(r.status === 400 && /confirm/.test(r.j.error), 'no consent: 400');
  r = await ask(null, '{not json'); ok(r.status === 400, 'not JSON: 400');
  // long question
  r = await ask({ image: jpg, consent: true, question: 'x'.repeat(201) }); ok(r.status === 400 && /200/.test(r.j.error), 'question of 201 characters: 400');
  r = await ask({ image: jpg, consent: true, question: { q: 'what colour' } }); ok(r.status === 400, 'question not text: 400');
  r = await ask({ image: jpg, consent: true, question: 'x'.repeat(200) }); ok(r.status === 503, 'question of 200 characters passes the check (then 503: no relay here) (' + r.status + ')');
  r = await ask({ image: jpg, consent: true }); ok(r.status === 503 && r.cors === '*', 'valid photo, no relay: 503 with CORS');
  // unknown example id
  r = await ask({ example: 'VizWiz_train_99999999.jpg' }); ok(r.status === 400 && /Unknown example/.test(r.j.error), 'unknown example: 400');
  r = await ask({ example: '../../server.mjs' }); ok(r.status === 400, 'path in example id: 400');
  r = await ask({ example: 'VizWiz_train_00000015.jpg' }); ok(r.status === 400, 'the home photo is not an ask example: 400');
  // the bundled examples: stored answer, question from the bundle (not the client), labelled saved
  const V = JSON.parse(fs.readFileSync(path.join(REPO, 'public/vizwiz/examples.json'), 'utf8'));
  for (const e of V.examples) { r = await ask({ example: e.id, question: 'ignored' });
    ok(r.status === 200 && r.j.saved === true && r.j.question === e.question && r.j.can_tell === e.ours_json.can_tell && r.j.say === e.ours_json.say, e.id + ': stored answer, saved, bundled question'); }
  const o = await fetch(B + '/api/ask', { method: 'OPTIONS' }); ok(o.status === 204 && o.headers.get('access-control-allow-origin') === '*', 'OPTIONS: 204 with CORS');
  // the examples match eval5 verbatim
  const cases = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(REPO, 'eval5/cases.json'), 'utf8')).cases.map(c => [c.image, c]));
  const out = JSON.parse(fs.readFileSync(path.join(REPO, 'eval5/out_test_v6.json'), 'utf8'));
  ok(V.examples.map(e => e.kind).join('') === 'abc', 'three examples a, b, c');
  for (const e of V.examples) { const c = cases[e.id];
    ok(c && c.split === 'test' && c.q === e.question && JSON.stringify(c.answers) === JSON.stringify(e.helpers) && e.helpers.length === 10, e.id + ': question and 10 helpers from eval5 test set');
    ok(out[e.id].ours === e.ours && out[e.id].plain === e.plain && JSON.stringify({ ...JSON.parse(e.ours), say: null }) === JSON.stringify({ ...e.ours_json, say: null }) && (e.ours_json.can_tell ? e.ours_json.say === JSON.parse(e.ours).say : /^I can't tell the colour/.test(e.ours_json.say)), e.id + ': answers verbatim from out_test_v6.json (a refusal said the server\'s way)');
    ok(fs.existsSync(path.join(REPO, 'public', e.file)), e.id + ': photo bundled'); }
  ok(V.examples[0].ours_json.can_tell === false && V.examples[0].ours_json.retake && V.examples[0].scored.plain === 'stated', 'a: ours could not tell with a retake tip, plain named a colour');
  ok(V.examples[1].scored.ours === 'right' && V.examples[1].scored.plain === 'right', 'b: both right');
  ok(V.examples[2].scored.ours === 'right' && V.examples[2].scored.plain === 'wrong', 'c: plain wrong, ours right');
  ok(V.home.helpers.length === 10 && V.home.helpers.filter(x => x === 'white').length === 9, 'home: the skirt, white 9 of 10');
  ok(JSON.parse(fs.readFileSync(path.join(REPO, 'ask_prompt.json'), 'utf8')).prompt.includes('{question}'), 'ask_prompt.json has {question}');
  // alt text
  const L = await import(path.join(REPO, 'public/js/listing.js'));
  const READS = JSON.parse(fs.readFileSync(path.join(REPO, 'public/catalogue/readings.json'), 'utf8')), G = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(REPO, 'public/catalogue/garments.json'), 'utf8')).map(g => [g.id, g]));
  ok(L.altText(READS.p06_g13, G.g13, { measured: { ok: true, same: true } }) === 'Clothsy try-on: burgundy dress, ends just above the knee, short sleeves; colour matches the shop photo (measured)', 'alt: burgundy dress, measured match');
  ok(L.altText(null) === 'Clothsy try-on, reading it', 'alt before the read');
  ok(/colour not measured/.test(L.altText(READS.p06_g13, G.g13, {})), 'alt without a measurement says so');
  for (const [id, rd] of Object.entries(READS)) { const g = G[id.split('_')[1]], a = L.altText(rd, g, { measured: { ok: true, same: false } });
    ok(a.length < 200 && !/\byour\b/.test(a) && /differs from the shop photo \(measured\)$/.test(a) && (!L.isBottom(g, rd) || !/sleeve/.test(a)), id + ': alt "' + a + '"'); }
} finally { srv.kill(); }
console.log(n - fail + ' of ' + n + ' passed'); if (fail) process.exit(1);
