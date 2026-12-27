import re,numpy as np,pickle
from scipy.spatial import cKDTree
def V(f):
    s=open(f).read(); out=[]
    for d in re.findall(r' d="([^"]*)"',s):
        x=y=0
        for c,a in re.findall(r'([MLHVC])([^MLHVCZ]*)',d):
            n=[float(v) for v in re.findall(r'-?\d*\.?\d+(?:e-?\d+)?',a)]
            if c=='H':x=n[-1]
            elif c=='V':y=n[-1]
            elif len(n)>1:x,y=n[-2:]
            out.append((x,y))
    return np.unique(np.round(np.array(out),1),axis=0)
r=V('/tmp/site/repo/public/maps/route.svg');g=V('/tmp/site/repo/public/maps/gate.svg'); print(len(r),len(g),g.min(0),g.max(0))
T=cKDTree(g); res=[]
P=np.array([[1989.2,1844.3],[2757.6,2475],[2411.6,2110.1]]);Q=np.array([[175.7,827.8],[1932,2347.4],[1141,1468.3]])
for s in np.arange(2.0,2.8,.04):
    M=np.array([[s,0],[0,s],(Q-P*s).mean(0)]); 
    for it in range(60):
        p=np.c_[r,np.ones(len(r))]@M; k=(p[:,0]>0)&(p[:,0]<2384)&(p[:,1]>0)&(p[:,1]<2880)
        d,i=T.query(p[k]); c=np.percentile(d,45); w=d<=max(c,.3); X=np.c_[r,np.ones(len(r))][k][w]
        M=np.linalg.lstsq(X,g[i[w]],rcond=None)[0]
    res.append((np.median(d),s,M))
res.sort(key=lambda a:a[0]); print([(round(a[0],2),round(a[1],2)) for a in res[:4]]); print(res[0][2]); pickle.dump(res[0][2],open('Mgate.pkl','wb'))
