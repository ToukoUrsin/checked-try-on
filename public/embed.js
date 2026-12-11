// Checked Try-On button for a shop's product page: reads the try-on aloud and checks it against the product photo.
// <script src="https://hk-hackthefashion-global.fly.dev/embed.js" defer></script>
// <div data-hear-tryon="#tryon-img" data-product="#product-img"></div>
// Both images must be readable by the page (same site, or served with CORS). Nothing is kept on our side.
(() => {
  const API = new URL(document.currentScript ? document.currentScript.src : location.href).origin;
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
  const FW = { colour: 'colour', pattern: 'print or surface', collar: 'collar', sleeves: 'sleeves', length: 'length', type: 'garment type' };
  const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const strip = s => String(s || '').replace(/\b(long|short|half|cap|three[- ]quarter|3\/4|elbow)[- ]sleeved?\b|\bsleeveless\b|\b(knee|ankle|floor|calf|tea|hip|thigh|full|mid[- ]calf)[- ]length\b|\b(midi|maxi|mini|cropped)\b/gi, '').replace(/\s+/g, ' ').trim();
  const load = el => new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => no(new Error('That image could not be read. If it is on another site, that site must allow it (CORS).')); im.src = el.currentSrc || el.src; });
  async function dataUrl(sel, max) {
    const el = document.querySelector(sel); if (!el) throw new Error('No image at ' + sel);
    const im = await load(el); const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.9);
  }
  const post = async (p, b) => { const r = await fetch(API + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The check did not answer.'); return j; };
  function textOf(rd, cx) {
    const s = []; const what = [rd.say || rd.colour, strip(rd.garment)].filter(Boolean).join(' '); if (what) s.push(cap(what) + '.');
    if (rd.hem) s.push(rd.hem === 'to the floor' ? 'It reaches the floor.' : 'It ends ' + rd.hem + '.'); if (rd.sleeve) s.push(cap(rd.sleeve) + '.');
    if (cx) { const ch = cx.changed || []; const src = 'the product photo';
      if (!ch.length) s.push('It matches ' + src + ': same colour, print, collar and sleeves.');
      else s.push((ch.some(x => x.field === 'type') || ch.length >= 4 ? 'This may be a different garment from ' + src + '. ' : 'Compared with ' + src + ', the ' + and(ch.map(x => FW[x.field] || x.field)) + ' may differ. ') + ch.map(x => cap(FW[x.field] || x.field) + ': ' + String(x.shop).toLowerCase().replace(/\.$/, '') + ' in ' + src + ', ' + String(x.tryon).toLowerCase().replace(/\.$/, '') + ' in the try-on.').join(' ')); }
    return s.join(' ');
  }
  for (const box of document.querySelectorAll('[data-hear-tryon]')) {
    box.innerHTML = '<button type="button" style="font-family:inherit;font-weight:600;font-size:16px;line-height:1.2;padding:12px 20px;border-radius:999px;border:2px solid currentColor;background:transparent;color:inherit;cursor:pointer">Hear this try-on</button><p aria-live="polite" style="font-family:inherit;font-size:15px;line-height:1.5;margin:10px 0 0;max-width:46ch"></p><small style="font-family:inherit;font-size:12px;line-height:1.4;opacity:.75">Read aloud and checked against the product photo by Checked Try-On</small>';
    const btn = box.querySelector('button'), out = box.querySelector('p');
    btn.onclick = async () => {
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); btn.textContent = 'Hear this try-on'; return; }
      btn.disabled = true; btn.textContent = 'Reading the try-on…'; out.textContent = '';
      try {
        const photo = await dataUrl(box.dataset.hearTryon, 1280); const product = box.dataset.product ? await dataUrl(box.dataset.product, 1600) : null;
        // a saved Clothsy try-on from this demo's own catalogue: its read-out and check are saved with it
        const sid = (() => { try { const u = new URL(document.querySelector(box.dataset.hearTryon).src, location.href); const m = u.origin === API && /\/catalogue\/tryons\/(p\d+_g\d+)\.jpg$/.exec(u.pathname); return m ? m[1] : null; } catch { return null; } })();
        const [rd, cx] = sid ? await Promise.all([post('/api/read', { saved: sid }), post('/api/compare', { saved: sid }).catch(() => null)]) : await Promise.all([post('/api/read', { photo, consent: true }), product ? post('/api/compare', { photo, product, consent: true }).catch(() => null) : null]);
        const t = textOf(rd, cx); out.textContent = t; const u = new SpeechSynthesisUtterance(t); u.onend = () => { btn.textContent = 'Hear this try-on'; }; speechSynthesis.cancel(); speechSynthesis.speak(u); btn.textContent = 'Stop reading';
      } catch (e) { out.textContent = e.message; btn.textContent = 'Hear this try-on'; }
      btn.disabled = false;
    };
  }
})();
