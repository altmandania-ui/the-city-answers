import pickle,os,threading,time,httpx,collections
from concurrent.futures import ThreadPoolExecutor
tl=sorted(pickle.load(open('tl.pkl','rb'))); D='/tmp/w/tiles'
todo=[t for t in tl if not os.path.exists(f'{D}/2026_20_{t[0]}_{t[1]}.jpg')]
c=httpx.Client(timeout=30,limits=httpx.Limits(max_connections=10),verify=os.environ.get('SSL_CERT_FILE') or True)
U='https://gisn.tel-aviv.gov.il/arcgis/rest/services/WM/IView2Ortho2026WM/MapServer/tile/20/{}/{}'
n=collections.Counter(); t0=time.time()
def go(t):
    for k in range(3):
        try:
            r=c.get(U.format(t[1],t[0]))
            if r.status_code==200 and r.content: open(f'{D}/2026_20_{t[0]}_{t[1]}.jpg','wb').write(r.content); n['ok']+=1; break
            n[r.status_code]+=1
            if r.status_code==404: break
        except Exception as e: n[type(e).__name__]+=1; time.sleep(1)
    s=sum(n.values())
    if s%500==0: print(int(time.time()-t0),dict(n),len(todo),flush=True)
with ThreadPoolExecutor(10) as ex: list(ex.map(go,todo))
print('done',dict(n),flush=True)
