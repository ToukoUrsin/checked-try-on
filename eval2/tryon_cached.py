import os, sys, time, uuid, json, hashlib, requests, fcntl
# usage: tryon_cached.py PERSON GARMENT "TITLE" OUT.jpg [--tag NAME]
# Caches by sha256(person+garment+title). Logs every live call to cache/ledger.jsonl. Refuses when account credits <= FLOOR.
K=os.environ.get('CLOTHSY_HACK_API_KEY') or os.environ['CLOTHSY_API_KEY']; B='https://api.clothsyai.fabricvton.com/api/v1'; H={'Authorization':'Bearer '+K}
W=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); C=os.path.join(W,'cache','tryons'); os.makedirs(C,exist_ok=True)
FLOOR=int(os.environ.get('CLOTHSY_FLOOR','8'))
a=sys.argv[1:]; tag=''
if '--tag' in a: i=a.index('--tag'); tag=a[i+1]; del a[i:i+2]
salt=''
if '--salt' in a: i=a.index('--salt'); salt=a[i+1]; del a[i:i+2]
person, garment, title, out = a[:4]
h=hashlib.sha256(open(person,'rb').read()+b'|'+open(garment,'rb').read()+b'|'+title.encode()+(b'|'+salt.encode() if salt else b'')).hexdigest()[:20]
cj=os.path.join(C,h+'.json'); ci=os.path.join(C,h+'.jpg')
if os.path.exists(cj):
    r=json.load(open(cj)); r['cached']=True
    if os.path.exists(ci): open(out,'wb').write(open(ci,'rb').read())
    print(json.dumps(r)); sys.exit(0)
acct=requests.get(B+'/account',headers=H,timeout=30).json()
if acct.get('credits',0)<=FLOOR: print(json.dumps({'error':'credit floor reached','credits':acct.get('credits')})); sys.exit(3)
def up(p):
    t=time.time(); ct='image/png' if p.lower().endswith('png') else 'image/jpeg'
    r=requests.post(B+'/images',headers=H,files={'file':(os.path.basename(p),open(p,'rb'),ct)},timeout=60); r.raise_for_status(); return r.json()['id'], time.time()-t
pid,tu1=up(person); gid,tu2=up(garment)
t0=time.time()
r=requests.post(B+'/tryons',headers={**H,'Idempotency-Key':str(uuid.uuid4()),'Content-Type':'application/json'},json={'personImageId':pid,'garmentImageId':gid,'title':title,'consent':True},timeout=60)
if r.status_code!=202: print(json.dumps({'error':'create','code':r.status_code,'body':r.text[:400]})); sys.exit(1)
tid=r.json()['id']
while True:
    time.sleep(2.5)
    g=requests.get(B+'/tryons/'+tid,headers=H,timeout=30).json()
    if g['status']!='pending': break
res={'key':h,'id':tid,'status':g['status'],'latency_s':round(time.time()-t0,1),'upload_s':[round(tu1,1),round(tu2,1)],'message':g.get('message'),'code':g.get('code') or g.get('errorCode'),'person':os.path.basename(person),'garment':os.path.basename(garment),'title':title,'tag':tag,'salt':salt,'at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())}
if g['status']=='success':
    img=requests.get(g['resultUrl'],timeout=60).content; open(ci,'wb').write(img); open(out,'wb').write(img); res['bytes']=len(img)
json.dump(res,open(cj,'w'))
with open(os.path.join(W,'cache','ledger.jsonl'),'a') as f: fcntl.flock(f,fcntl.LOCK_EX); f.write(json.dumps(res)+'\n')
print(json.dumps(res))
