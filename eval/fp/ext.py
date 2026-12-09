import json, zipfile, urllib.request, os, shutil
pick = json.load(open('cases.json')); want = {c['file'] for c in pick}
urllib.request.urlretrieve('https://s3.amazonaws.com/ifashionist-dataset/images/val_test2020.zip', '/tmp/vt.zip')
z = zipfile.ZipFile('/tmp/vt.zip'); os.makedirs('img', exist_ok=True); n = 0
for nm in z.namelist():
    b = os.path.basename(nm)
    if b in want: open('img/' + b, 'wb').write(z.read(nm)); n += 1
print('extracted', n, 'of', len(want)); os.remove('/tmp/vt.zip')
