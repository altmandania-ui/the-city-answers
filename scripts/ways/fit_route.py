from pieces import *
import pickle,re,itertools
from shapely.strtree import STRtree
s=open('/tmp/site/repo/src/web/streets.ts').read()
we=json.loads(re.sub(r'(\w+):',r'"\1":',re.search(r'WALK_EDGES = (\{.*?\}) *as|WALK_EDGES = (\{.*\})',s)[0].split('= ',1)[1].replace(' as','')).replace("'",'"')) if 0 else None
m=re.search(r'WALK_EDGES = \{ a: (\[\[.*?\]\]), b: (\[\[.*?\]\])',s); A=json.loads(m[1]);Bb=json.loads(m[2])
CE=json.loads(re.search(r'CROSSING_ENDS[^=]*= (\{.*?\})\n',s)[1])
pts=np.array(A+Bb+[p for v in CE.values() for p in v]); print(len(pts))
wt=np.array([1.]*(len(A)+len(Bb))+[8.]*12)
L={}
for f in pickle.load(open('c_lines.pkl','rb')):
    n=(f['attributes']['t_rechov'] or '').strip()
    for p in f['geometry']['paths']:
        l=LineString(p)
        if len(p)>1 and l.distance(Point(179842,666214))<500: L.setdefault(n,[]).append(l)
L={k:unary_union(v) for k,v in L.items()}
print([k for k in L])
key=lambda w:next(k for k in L if w in k)
J=lambda a,b:L[key(a)].intersection(L[key(b)])
for a,b in (('ילין','מוסנזון'),('ילין','אפשטיין')): print(a,b,J(a,b))
land,_,_=pickle.load(open('city.pkl','rb')); edge=land.intersection(box(179300,665700,180400,666800)).boundary
j1=np.array(J('ילין','מוסנזון').centroid.coords[0]); j2=np.array(J('ילין','אפשטיין').centroid.coords[0])
a1=np.array([1357.,1410.])  # crossing 1 is beside the junction
a2=np.array([(1780.1+1858)/2+30,(1691+1745)/2+40])
def errs(M):  # M: frame -> grid
    g=pts@M[:2].T.T if 0 else np.c_[pts,np.ones(len(pts))]@M
    return g,np.array([edge.distance(Point(*p)) for p in g])
best=[]
for q in np.arange(.35,1.0,.03):
  for off1 in (-40,0,40,80):
    for flip in (1,):
        u1=np.array([a1[0]+off1,-(a1[1]+off1*.6)/q]);u2=np.array([a2[0],-a2[1]/q])
        z=complex(*(j2-j1))/complex(*(u2-u1)); 
        R=np.array([[z.real,-z.imag],[z.imag,z.real]]) # grid = R u + t
        t=j1-R@u1
        M=np.array([[R[0,0],R[1,0]],[R[0,1]*-1/q,R[1,1]*-1/q],[t[0],t[1]]])
        # icp
        for it in range(40):
            g,e=errs(M); w=wt/(1+(e/3)**2)
            near=np.array([edge.interpolate(edge.project(Point(*p))).coords[0] for p in g])
            X=np.c_[pts,np.ones(len(pts))]; W=np.sqrt(w)[:,None]
            M=np.linalg.lstsq(X*W,near*W,rcond=None)[0]
        g,e=errs(M); best.append((np.median(e[-12:]),e.max(),e.mean(),q,off1,M))
best.sort(key=lambda b:b[2]+b[0]+.05*b[1])
for b in best[:4]: print([round(float(x),3) for x in b[:5]])
M=best[0][5]; print(M); print(np.linalg.inv(np.c_[M,[0,0,1]])); print(errs(M)[1][-12:].round(2))
pickle.dump(M,open('Mroute.pkl','wb'))
