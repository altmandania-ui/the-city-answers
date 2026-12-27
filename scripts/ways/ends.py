"""from where to where each crossing goes: the painted bars in the photo, carried on to the kerbs.
   in: asm.pkl; out: ends.pkl = [(end, end, half the length of the bars, lit, source, measured in the photo)]"""
import os; os.environ["OPENCV_LOG_LEVEL"]="SILENT"
from meas import *
from zeb import ribbon
from run import mosaic
from shapely import STRtree
import pickle,sys
from multiprocessing import Pool
C,V=pickle.load(open('asm.pkl','rb')); land,lines,ps=pickle.load(open('city.pkl','rb'))
Z={z['at']:z for z in pickle.load(open('cityConf.pkl','rb'))[1]}
K=[]
for i,L,w,m in V:
    k=m.offset_curve((w or 2)/2)
    if k.geom_type!='LineString' or k.length<2: k=m
    c=np.array(k.coords); a=c[0]-c[1]; b=c[-1]-c[-2]; f=lambda v:v/max(np.linalg.norm(v),1e-6)*7
    K.append(LineString([c[0]+f(a),*c,c[-1]+f(b)]))
KT=STRtree(K); LT=STRtree(lines)
R1=14; ST=.125
def look(im,to,at,d,reach):
    """the bars seen across the street of direction d: best place along it, strength, and from where to where across"""
    e=reach+3; l=LineString([(at[0]-d[0]*e,at[1]-d[1]*e),(at[0]+d[0]*e,at[1]+d[1]*e)])
    S=ribbon(im,to,l,R1,ST)[0]; v=S.astype('f4').mean(2); m,n=v.shape; o=np.arange(m)*ST
    a=cv2.blur(v,(17,1)); hp=a-cv2.GaussianBlur(a,(1,33),0,sigmaY=8); sd=np.sqrt(cv2.GaussianBlur(hp*hp,(1,33),0,sigmaY=7))+3
    B=np.zeros_like(v); F=np.zeros_like(v)
    for p in (.85,.95,1.05,1.2):
        c,s=np.cos(2*np.pi*o/p)[:,None],np.sin(2*np.pi*o/p)[:,None]
        r=2*np.hypot(cv2.GaussianBlur((hp*c).astype('f4'),(1,33),0,sigmaY=6),cv2.GaussianBlur((hp*s).astype('f4'),(1,33),0,sigmaY=6)); B=np.maximum(B,r); F=np.maximum(F,r/sd/1.414)
    Q=np.where((B>5)&(F>.5),B,0); x0,x1=int(3/ST),n-int(3/ST)
    mid=slice(m//2-int(2.5/ST),m//2+int(2.5/ST)); w=cv2.blur(Q,(13,1))[mid].mean(0)[x0:x1]
    if not len(w) or w.max()<=0: return 0,0,None
    x=x0+int(np.average(np.arange(len(w)),weights=(w>w.max()*.7)*w)); q=Q[:,max(0,x-8):x+9].mean(1); top=np.percentile(q[mid],90); on=q>max(3.5,.3*top)
    c=np.where(on[mid])[0]
    if not len(c): return 0,0,None
    k=mid.start+c[np.argmin(abs(c-len(on[mid])//2))]; lo=hi=k; gap=int(3.4/ST)
    while True:
        j=np.where(on[max(0,lo-gap):lo])[0]
        if not len(j): break
        lo=max(0,lo-gap)+j[0]
    while True:
        j=np.where(on[hi+1:hi+1+gap])[0]
        if not len(j): break
        hi=hi+1+j[-1]
    return float(top),(x-n/2)*ST,((lo-m/2)*ST,(hi-m/2)*ST)
def ray(at,d):
    """the kerbs on both sides of a place, across a street of direction d"""
    n=(-d[1],d[0]); out=[]
    for s in(-1,1):
        r=LineString([at,(at[0]+n[0]*s*26,at[1]+n[1]*s*26)]); best=None
        for j in KT.query(r,predicate='intersects'):
            for g in getattr(K[j].intersection(r),'geoms',[K[j].intersection(r)]):
                if g.geom_type!='Point': continue
                t=K[j].project(g); u,w=K[j].interpolate(max(0,t-1)),K[j].interpolate(t+1); e=math.hypot(w.x-u.x,w.y-u.y) or 1
                if abs((w.x-u.x)*d[0]+(w.y-u.y)*d[1])/e<.8: continue
                h=math.dist(at,(g.x,g.y))
                if h>.8 and (best is None or h<best): best=h
        out.append(best)
    return out
def dirs(at,far):
    c=[]
    for j in LT.query(Point(at),predicate='dwithin',distance=18):
        l=lines[j]; t=l.project(Point(at)); a,b=l.interpolate(max(0,t-4)),l.interpolate(min(l.length,t+4)); e=math.hypot(b.x-a.x,b.y-a.y)
        if e<1: continue
        d=((b.x-a.x)/e,(b.y-a.y)/e); q=l.distance(Point(at))
        if all(abs(d[0]*o[0]+d[1]*o[1])<.96 for _,o in c): c.append((q,d))
    c.sort(); return [d for q,d in c if q<=c[0][0]+far][:4]
def one(i):
    at,lit,src=C[i]; im,to=mosaic((at[0]-24,at[1]-24,at[0]+24,at[1]+24)); z=Z.get(at)
    D=[z['dir']] if z else dirs(at,2.5 if src=='osm' else 18)
    if not D:      # a side lane or a car park that the city has no street line for: any direction, as the bars say
        D=[(math.cos(t*math.pi/12),math.sin(t*math.pi/12)) for t in range(12)]
        t=max(D,key=lambda d:look(im,to,at,d,2)[0]); D=[t]
        if look(im,to,at,t,2)[0]<8:
            j=LT.nearest(Point(at)); l=lines[j]
            if l.distance(Point(at))>40: return None
            u=l.project(Point(at)); a,b=l.interpolate(max(0,u-4)),l.interpolate(min(l.length,u+4)); e=math.hypot(b.x-a.x,b.y-a.y)
            if e<1: return None
            D=[((b.x-a.x)/e,(b.y-a.y)/e)]
    best=None
    for r,d in enumerate(D):
        s,along,ex=look(im,to,at,d,1.5 if z else 5 if src=='osm' else 2)
        v=s*(1 if r==0 else .85)
        if best is None or v>best[0]: best=(v,s,along,ex,d)
    _,s,along,ex,d=best; seen=ex is not None and s>=(5 if z else 8) and ex[1]-ex[0]>=1.5
    def reach(seen,d,along):
        c=(at[0]+d[0]*along,at[1]+d[1]*along); kb=ray(c,d); w=[]
        for q,sg in((0,-1),(1,1)):
            k=kb[q]; e=(ex[1] if sg>0 else -ex[0]) if seen else None
            # past the kerb there are only roofs and paving that look like bars
            if seen: h=k if k is not None and e-k>1.5 and k>2.5 else k if k is not None and -1.5<=k-e<=4.5 else e+.4
            else: h=min(k,9) if k is not None else 4
            w.append(h)
        return c,w
    if not seen: d=D[0]; along=0
    c,w=reach(seen,d,along)
    if seen and sum(w)<5.5:      # most of it is under a car or a tree: from kerb to kerb
        if not z: d=D[0]
        c,w=reach(False,d,along if z else 0); seen=False
    n=(-d[1],d[0]); return ((c[0]-n[0]*w[0],c[1]-n[1]*w[0]),(c[0]+n[0]*w[1],c[1]+n[1]*w[1]),d,lit,src,bool(seen))
def by_eye(E):
    """around ארנון: the few that the photo shows and the measuring got wrong (view, then pixel or metres as in asm.py)"""
    A={'0':(179680,666379),'1':(180007,666379),'2':(179680,666049),'3':(180007,666049)}
    at=lambda v,X,Y,dx=0,dy=0:(A[v][0]-172+X/1500*344+dx,A[v][1]+172-Y/1500*344+dy)
    J=('2',1005,380); N=('1',1235,975)
    new=[(at('0',665,283),at('0',722,291),1),(at('1',1003,1074),at('1',1046,1080),0),(at(*N,-7,1),at(*N,4,8),0),
         (at(*J,-1,15),at(*J,-3,7),1),(at(*J,-3,5),at(*J,-5,-1),1),(at(*J,-.5,-5.7),at(*J,-6.7,-10.2),0),(at('2',379,160),at('2',371,214),1),
         (at('2',1202,1252),at('2',1197,1286),0),(at('3',593,218),at('3',585,250),0),((180171.2,666056.8),(180173,666048.6),1)]
    mid=lambda a,b:((a[0]+b[0])/2,(a[1]+b[1])/2)
    gone=[mid(a,b) for a,b,_ in new]+[at('2',985,370),at('0',540,764),(179978.2,666161.),(180172.2,666054.2),at(*J,-6,-6)]
    E=[e for e in E if all(math.dist(mid(e[0],e[1]),g)>5 for g in gone)]
    for a,b,lit in new+[(at('0',545,742),at('0',537,783),0)]:
        l=math.dist(a,b); n=((b[0]-a[0])/l,(b[1]-a[1])/l); E.append((a,b,(n[1],-n[0]),bool(lit),'eye',True))
    return E
def tidy(E):
    """two that run into each other are one, or stop where the other begins"""
    E=sorted(E,key=lambda e:(not e[5],-math.dist(e[0],e[1]))); out=[]; mids=lambda e:((e[0][0]+e[1][0])/2,(e[0][1]+e[1][1])/2)
    cell={}
    for e in E:
        a,b,d,*r=e; n=(-d[1],d[0]); m=mids(e); near=[o for gx in(-1,0,1) for gy in(-1,0,1) for o in cell.get((int(m[0]//30)+gx,int(m[1]//30)+gy),[])]; keep=True
        for o in near:
            if abs(o[2][0]*d[0]+o[2][1]*d[1])<.9: 
                if math.dist(mids(o),m)<3: keep=False
                continue
            al=lambda p:(p[0]-m[0])*d[0]+(p[1]-m[1])*d[1]; ac=lambda p:(p[0]-m[0])*n[0]+(p[1]-m[1])*n[1]
            if abs(al(mids(o)))>4.5: continue
            lo,hi=sorted((ac(o[0]),ac(o[1]))); L,H=sorted((ac(a),ac(b)))
            ov=min(hi,H)-max(lo,L)
            if ov<=0: continue
            if ov>.6*(H-L): keep=False; break
            if lo<L: L=hi+.8
            else: H=lo-.8
            a=(m[0]+n[0]*L,m[1]+n[1]*L); b=(m[0]+n[0]*H,m[1]+n[1]*H)
            if H-L<2: keep=False; break
            e=(a,b,d,*r); m=mids(e)
        if keep: out.append(e); m=mids(e); cell.setdefault((int(m[0]//30),int(m[1]//30)),[]).append(e)
    return out
if __name__=='__main__':
    I=range(len(C))
    if len(sys.argv)>1:
        x,y,h=map(float,sys.argv[1:4]); I=[i for i in I if abs(C[i][0][0]-x)<h and abs(C[i][0][1]-y)<h]
    with Pool(4) as p: E=[e for e in p.imap(one,I,chunksize=20) if e]
    n=len(E); E=by_eye(tidy(E)); print(len(I),n,len(E),'seen',sum(e[5] for e in E)); pickle.dump(E,open('ends.pkl','wb'))
