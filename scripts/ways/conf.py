import zeb,pickle,sys,collections
from zeb import *
from shapely import STRtree
import httpx
def junctions(lines):
    n=collections.Counter()
    for l in lines:
        for c in (l.coords[0],l.coords[-1]): n[(round(c[0]),round(c[1]))]+=1
    pts=[Point(k) for k in n]; T=STRtree(pts); out=[]
    LT=STRtree(lines)
    for p in pts:
        ends=sum(n[(round(pts[j].x),round(pts[j].y))] for j in T.query(p,predicate='dwithin',distance=2))
        thru=len(LT.query(p,predicate='dwithin',distance=1.5))
        if ends>=3 or thru>=3 or (thru>=2 and ends==1): out.append(p)
    return out
def pick(Z,lines,strict=lambda z:z['amp']>=11 and z['long']>=1.5 and z['wide']>=2.2):
    J=STRtree(junctions(lines)); keep=[]
    for z in Z:
        z['j']=len(J.query(Point(z['at']),predicate='dwithin',distance=24))>0
    big=[z for z in Z if z['j'] and z['long']*z['wide']>=5]; B=STRtree([Point(z['at']) for z in big])
    for z in Z:
        if z['j'] or z['long']*z['wide']>=7 or len(B.query(Point(z['at']),predicate='dwithin',distance=14))>1: keep.append(z)
    return keep
def response(im,to,z):
    """how strongly the same bars are in this photo, at the best place within 2 m"""
    x,y=z['at']; dx,dy=z['dir']; l=LineString([(x-dx*6,y-dy*6),(x+dx*6,y+dy*6)])
    S,_,_,_=ribbon(im,to,l,8,.125); v=S.astype('f4').mean(2); m,n=v.shape
    a=cv2.blur(v,(13,1)); hp=a-cv2.GaussianBlur(a,(1,33),0,sigmaY=8); o=np.arange(m)*.125
    sd=np.sqrt(cv2.GaussianBlur(hp*hp,(1,49),0,sigmaY=12))+3; b=np.zeros_like(v)
    for p in (.85,.95,1.05,1.2):
        c,s=np.cos(2*np.pi*o/p)[:,None],np.sin(2*np.pi*o/p)[:,None]
        r=2*np.hypot(cv2.GaussianBlur((hp*c).astype('f4'),(1,41),0,sigmaY=9),cv2.GaussianBlur((hp*s).astype('f4'),(1,41),0,sigmaY=9)); b=np.maximum(b,np.where(r/sd/1.414>.5,r,0))
    q=b[m//2-16:m//2+16,n//2-14:n//2+14]; q=cv2.erode(q,np.ones((9,9)))
    return float(q.max())
def patch(z,yr=2025): return photo(z['at'][0],z['at'][1],10.5,z=20,yr=yr)
def dark(z):
    """how dark the darkest tenth of the place is: bars on asphalt are never very dark, a car's windows and its shadow are"""
    im,to=patch(z,2026); x,y=z['at']; dx,dy=z['dir']
    S=ribbon(np.array(im),to,LineString([(x-dx*6,y-dy*6),(x+dx*6,y+dy*6)]),8,.125)[0]; h,w=S.shape[:2]
    return float(np.percentile(S[h//2-12:h//2+12,w//2-10:w//2+10].astype('f4').mean(2),10))
def paint(z):
    """of the ones that were checked: paint, and not a parked car, a wall or a road's arrows (the edges are from 56 places looked at by eye)"""
    if not z['sure'] and not z['j']: return z['wide']>=2.8 and z['p10']>=85
    return z['long']<=6 and not (z['p10']<60 and z['long']*z['wide']<12)
def fetch(K):
    """the tiles of last year's photo under all of them, before they are read"""
    px=2*R/2**28; need=set()
    for z in K:
        x,y=z['at']; (X0,Y0),(X1,Y1)=T.transform(x-10.5,y-10.5),T.transform(x+10.5,y+10.5)
        need|={(a,b) for a in range(int((X0+R)/px//256),int((X1+R)/px//256)+1) for b in range(int((R-Y1)/px//256),int((R-Y0)/px//256)+1)}
    name=lambda t:f'/tmp/w/tiles/2025_20_{t[0]}_{t[1]}.jpg'
    todo=[t for t in need if not os.path.exists(name(t))]; print('tiles',len(todo),flush=True)
    c=httpx.Client(timeout=30,limits=httpx.Limits(max_connections=14),verify=os.environ.get('SSL_CERT_FILE') or True); n=[0]
    def go(t):
        for _ in range(3):
            try:
                r=c.get(f'{B}/WM/IView2Ortho2025WM/MapServer/tile/20/{t[1]}/{t[0]}')
                if r.status_code==200 and r.content: open(name(t),'wb').write(r.content); break
            except Exception: pass
        n[0]+=1
        if n[0]%1000==0: print(n[0],flush=True)
    with ThreadPoolExecutor(14) as ex: list(ex.map(go,todo))
def confirm(Z,lines,pool=8):
    """sure ones stay; a small or faint one stays only when last year's photo shows the same bars (or the open map has a crossing there)"""
    O=STRtree([Point(W.transform(e['lon'],e['lat'])) for e in json.load(open('osmx.json'))['elements'] if e['tags'].get('highway')!='traffic_signals'])
    Z=merge(Z,6.5); S=[];K=[];F=[]
    for z in Z:
        if not z['sure']: 
            if z['amp']>=15 and z['long']*z['wide']<5: continue               # small and bright: a parked car
            if not len(O.query(Point(z['at']),predicate='dwithin',distance=6)): F.append(z)   # at a crossing of the open map there is nothing to add
        elif (z['long']*z['wide']<9 or z['wide']<2.5) and not len(O.query(Point(z['at']),predicate='dwithin',distance=9)): K.append(z)
        else: S.append(z)
    K+=pick(F,lines); print('sure',len(S),'to check',len(K),flush=True)
    fetch(K)
    def f(z):
        try: im,to=patch(z); return response(np.array(im),to,z)
        except Exception: return 0
    with ThreadPoolExecutor(pool) as ex:
        for i,(z,r) in enumerate(zip(K,ex.map(f,K))):
            z['r']=r
            if i%200==0: print(i,flush=True)
    return S+[z for z in K if z['r']>=8]
if __name__=='__main__':
    f=sys.argv[1]; W_,Z=pickle.load(open(f,'rb')); lines=pickle.load(open('city.pkl','rb'))[1]
    done=f.replace('Run','Seen')
    if not os.path.exists(done): pickle.dump(confirm(Z,lines),open(done,'wb'))
    Z=pickle.load(open(done,'rb')); K=[z for z in Z if 'r' in z]; pick(K,lines)
    from multiprocessing import Pool
    with Pool(4) as p:
        for z,v in zip(K,p.map(dark,K,chunksize=20)): z['p10']=v
    Z=[z for z in Z if 'r' not in z or paint(z)]; print(len(Z)); pickle.dump((W_,Z),open(f.replace('Run','Conf'),'wb'))
