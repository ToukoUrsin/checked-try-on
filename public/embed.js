// Checked Try-On button for a shop's product page: reads the try-on aloud and checks it against the product photo.
// <script src="https://hk-hackthefashion-global.fly.dev/embed.js" defer></script>
// <div data-hear-tryon="#tryon-img" data-product="#product-img" data-person="#person-img"></div>
// Images must be readable by the page (same site, or served with CORS). Nothing is kept on our side.
// The colour is measured in the browser (CIELAB, CIEDE2000, ISCC-NBS names; /js/measure.js): the shop photo's garment,
// and the try-on's garment when the photo from before the try-on is given (data-person) or the try-on is one of our saved ones.
(() => {
  const API = new URL(document.currentScript ? document.currentScript.src : location.href).origin;
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
  const FW = { colour: 'colour', pattern: 'print or surface', collar: 'collar', sleeves: 'sleeves', length: 'length', type: 'garment type' };
  const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const strip = s => String(s || '').replace(/\b(long|short|half|cap|three[- ]quarter|3\/4|elbow)[- ]sleeved?\b|\bsleeveless\b|\b(knee|ankle|floor|calf|tea|hip|thigh|full|mid[- ]calf)[- ]length\b|\b(midi|maxi|mini|cropped)\b/gi, '').replace(/\s+/g, ' ').trim();
  const load = el => new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => no(new Error('That image could not be read. If it is on another site, that site must allow it (CORS).')); im.src = el.currentSrc || el.src; });
  let mP = null;
  const measurer = () => mP ||= Promise.all([import(API + '/js/measure.js'), fetch(API + '/js/iscc-nbs.json').then(r => r.json())]).then(([M, t]) => ({ M, names: M.prepareNames(t) }));
  const pixels = im => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height); return { width: d.width, height: d.height, data: d.data }; };
  const loadSrc = src => new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => no(new Error('unreadable')); im.src = src; });
  async function measure(tryEl, prodEl, personSrc) {
    try { const { M, names } = await measurer(); const out = { M, tryon: null, shop: null, cmp: null };
      if (prodEl) { try { out.shop = M.measureShop(pixels(await load(prodEl)), names); } catch { out.shop = { ok: false, code: 'unreadable', reason: 'The product photo could not be read.' }; } }
      if (personSrc) { try { out.tryon = M.measureTryon(pixels(await loadSrc(personSrc)), pixels(await load(tryEl)), names); } catch { out.tryon = { ok: false, code: 'unreadable', reason: 'The try-on or the photo before it could not be read.' }; } }
      if (out.shop && out.tryon) out.cmp = M.compareMain(out.shop, out.tryon); return out;
    } catch { return null; }
  }
  async function dataUrl(sel, max) {
    const el = document.querySelector(sel); if (!el) throw new Error('No image at ' + sel);
    const im = await load(el); const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.9);
  }
  const post = async (p, b) => { const r = await fetch(API + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The check did not answer.'); return j; };
  // colour: measured (no AI); garment, length, sleeves and shape notes: the AI's description, said as such
  function textOf(rd, cx, mc) {
    const s = [], NOTE = 'Described by AI, not checked: ', src = 'the product photo';
    const aiw = rd.say || rd.colour, mw = m => m && m.ok ? m.main.name + (m.colours.length > 1 ? ', with ' + m.colours.slice(1).map(x => x.name).join(' and ') : '') : null, t = mc && mc.tryon, c = mc && mc.cmp;
    s.push(aiw ? 'Colour, read by AI: ' + aiw + '.' : t && t.ok ? 'Colour, measured: ' + mw(t) + '.' : 'I could not tell the colour.');
    if (aiw && t && t.ok) s.push('Measured from the pixels: ' + mw(t) + '.');
    if (c && c.ok) s.push(c.same ? 'The try-on keeps the product photo\'s colour: measured difference ' + c.dE.toFixed(1) + ', under the limit of ' + c.threshold + '.' : 'The colour in the try-on differs from the product photo: measured difference ' + c.dE.toFixed(1) + ', over the limit of ' + c.threshold + '. The product photo measures ' + mc.shop.main.name + '.');
    else if (t && mc.shop) { const why = (!mc.shop.ok ? mc.shop : !t.ok ? t : c || {}).reason; s.push('Colour not compared with the product photo' + (why ? ': ' + why.replace(/\.$/, '') : '') + '.'); }
    const ai = []; if (strip(rd.garment)) ai.push(cap(strip(rd.garment))); if (rd.hem) ai.push(rd.hem === 'to the floor' ? 'It reaches the floor' : 'It ends ' + rd.hem); if (rd.sleeve) ai.push(cap(rd.sleeve));
    if (ai.length) s.push('Read by AI: ' + ai.join('. ') + '.');
    if (cx) { const ch = (cx.changed || []).filter(x => x.field !== 'colour');
      if (!ch.length) s.push(NOTE + 'the AI saw no difference in print, collar or sleeves from ' + src + '.');
      else s.push(NOTE + (ch.some(x => x.field === 'type') || ch.length >= 4 ? 'the AI says this may be a different garment from ' + src + '. ' : 'compared with ' + src + ', the AI says the ' + and(ch.map(x => FW[x.field] || x.field)) + ' may differ. ') + ch.map(x => cap(FW[x.field] || x.field) + ': ' + String(x.shop).toLowerCase().replace(/\.$/, '') + ' in ' + src + ', ' + String(x.tryon).toLowerCase().replace(/\.$/, '') + ' in the try-on.').join(' ')); }
    return s.join(' ');
  }
  for (const box of document.querySelectorAll('[data-hear-tryon]')) {
    box.innerHTML = '<button type="button" style="font-family:inherit;font-weight:600;font-size:16px;line-height:1.2;padding:12px 20px;border-radius:999px;border:2px solid currentColor;background:transparent;color:inherit;cursor:pointer">Hear this try-on</button><p aria-live="polite" style="font-family:inherit;font-size:15px;line-height:1.5;margin:10px 0 0;max-width:46ch"></p><small style="font-family:inherit;font-size:12px;line-height:1.4;opacity:.75">Colour measured in your browser; other details described by AI. By Checked Try-On</small>';
    const btn = box.querySelector('button'), out = box.querySelector('p');
    btn.onclick = async () => {
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); btn.textContent = 'Hear this try-on'; return; }
      btn.disabled = true; btn.textContent = 'Reading the try-on…'; out.textContent = '';
      try {
        const photo = await dataUrl(box.dataset.hearTryon, 1280); const product = box.dataset.product ? await dataUrl(box.dataset.product, 1600) : null;
        // a saved Clothsy try-on from this demo's own catalogue: its read-out and check are saved with it
        const sid = (() => { try { const u = new URL(document.querySelector(box.dataset.hearTryon).src, location.href); const m = u.origin === API && /\/catalogue\/tryons\/(p\d+_g\d+)\.jpg$/.exec(u.pathname); return m ? m[1] : null; } catch { return null; } })();
        const personSrc = box.dataset.person ? (() => { const el = document.querySelector(box.dataset.person); return el ? el.currentSrc || el.src : null; })() : sid ? API + '/catalogue/people/' + sid.split('_')[0] + '.jpg' : null;
        const mcP = measure(document.querySelector(box.dataset.hearTryon), box.dataset.product ? document.querySelector(box.dataset.product) : null, personSrc);
        const [rd, cx] = sid ? await Promise.all([post('/api/read', { saved: sid }), post('/api/compare', { saved: sid }).catch(() => null)]) : await Promise.all([post('/api/read', { photo, consent: true }), product ? post('/api/compare', { photo, product, consent: true }).catch(() => null) : null]);
        const t = textOf(rd, cx, await mcP); out.textContent = t; const u = new SpeechSynthesisUtterance(t); u.onend = () => { btn.textContent = 'Hear this try-on'; }; speechSynthesis.cancel(); speechSynthesis.speak(u); btn.textContent = 'Stop reading';
      } catch (e) { out.textContent = e.message; btn.textContent = 'Hear this try-on'; }
      btn.disabled = false;
    };
  }
})();
