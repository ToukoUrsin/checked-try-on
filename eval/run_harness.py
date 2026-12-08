import json, sys, base64, os, subprocess, time
from playwright.sync_api import sync_playwright
cases, outdir = sys.argv[1], sys.argv[2]; os.makedirs(outdir, exist_ok=True)
srv = subprocess.Popen(['node', 'eval/serve.mjs', '.', '8765']); time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox']); pg = b.new_page()
        pg.on('console', lambda m: print('console:', m.text[:300]))
        pg.goto('http://127.0.0.1:8765/eval/harness.html?cases=' + cases)
        pg.wait_for_function('window.__done === true', timeout=1800000)
        err = pg.evaluate('window.__error || null')
        if err: print('ERROR', err); sys.exit(1)
        res = pg.evaluate('window.__results')
        b.close()
finally:
    srv.kill()
for r in res:
    for k in ('corrected', 'overlay'):
        if r.get(k):
            open(os.path.join(outdir, r['id'] + '_' + k + '.jpg'), 'wb').write(base64.b64decode(r[k].split(',')[1])); r[k] = r['id'] + '_' + k + '.jpg'
json.dump(res, open(os.path.join(outdir, 'results.json'), 'w'), indent=1)
for r in res: print(r['id'], json.dumps({'colour': r['result']['colour'] and {k: r['result']['colour'][k] for k in ('status','deltaE','paletteDeltaE','productName','tryonName','drift')}, 'hem': r['result']['fit'].get('hem'), 'sleeve': r['result']['fit'].get('sleeve'), 'mask': r['result']['maskSource'], 'ms': r['result']['ms']}), '\n  ', r['text'])
