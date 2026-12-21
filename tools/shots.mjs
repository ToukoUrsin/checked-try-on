// screenshots of the live staging app for review packs (run in erun: node test/shots.mjs OUTDIR)
import { createRequire } from 'module';
const { chromium } = createRequire((process.env.NODE_PATH || '/usr/lib/node_modules') + '/')('playwright');
const out = process.argv[2] || 'shots'; const base = process.env.BASE || 'https://hk-htf-next.fly.dev';
const b = await chromium.launch();
for (const [w, h, dsf] of [[390, 844, 2], [1440, 900, 1]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dsf });
  for (const [name, hash, act] of [['home', '#/', null], ['ask', '#/ask', null], ['ask-ex1', '#/ask', async () => { const t = await p.$('.ex, [data-ex], .examples button, .examples a'); if (t) { await t.click(); await p.waitForTimeout(9000); } }], ['result', '#/r/g13/p06', null], ['result-q-colour', '#/r/g13/p06', async () => { const t = await p.getByRole('button', { name: /What colour is it/ }); await t.click().catch(() => {}); await p.waitForTimeout(1500); }]]) {
    await p.goto(base + '/' + hash, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500); if (act) await act();
    await p.screenshot({ path: out + '/' + name + '-' + w + '.png', fullPage: true });
  }
  await p.goto(base + '/demo-shop.html', { waitUntil: 'networkidle' }); await p.waitForTimeout(6000); await p.screenshot({ path: out + '/demo-shop-' + w + '.png', fullPage: true });
}
await b.close(); console.log('shots done');
