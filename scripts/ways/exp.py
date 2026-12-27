from lib import *
import numpy as np
import pickle,sys
from shapely import STRtree
from shapely.geometry import Polygon,Point,box
from shapely.ops import unary_union
V=pickle.load(open(sys.argv[1],'rb'))[1]; C=pickle.load(open('ends.pkl','rb')); pos=pickle.load(open('pos.pkl','rb')); _,rect=pickle.load(open('rect.pkl','rb'))
only=sys.argv[2:] or list(pos)
Mr=pickle.load(open('Mroute.pkl','rb')); fr=Polygon([tuple(np.array([a,b,1])@Mr) for a,b in((0,0),(4768,0),(4768,2960),(0,2960))])
SH=[(179901.9,666301.0,'מכולת שכונתית','מוזר 5'),(179928.07,666366.61,'ספר שכונתי','מספרת אילונה, מוזר 16')]
TV=STRtree([v[3] for v in V]); TC=STRtree([Point((c[0][0]+c[1][0])/2,(c[0][1]+c[1][1])/2) for c in C]); tot=0; few=[]
for i in only:
    x,y=pos[i]; A=box(x-332,y-332,x+332,y+332)
    if i in rect: A=unary_union([A,rect[i].buffer(4)])
    if i=='30015': A=unary_union([A,fr.buffer(6)])
    f=lambda p:(round((p[0]-x)*10),round((p[1]-y)*10)); W_=[]
    for j in sorted(TV.query(A)):
        _,L,w,m=V[j]; g=m.intersection(A)
        for q in getattr(g,'geoms',[g]):
            if q.geom_type!='LineString' or q.length<4: continue
            dm=round(w*10) if L else 0
            if L==1: dm=min(max(dm,1),19)
            if L==2: dm=min(max(dm,20),34)
            if L==3: dm=max(dm,35)
            W_.append([dm]+[c for p in q.simplify(.2).coords for c in f(p)])
    K=[[*f(C[j][0]),*f(C[j][1]),int(C[j][3])] for j in sorted(TC.query(A,predicate='intersects'))]
    d=dict(walks=W_,crossings=K)
    if i=='30015': d['shops']=[dict(at=f(s),title=s[2],note=s[3]) for s in SH]
    s=json.dumps(d,ensure_ascii=False,separators=(',',':')); open(f'/tmp/site/repo/public/ways/{i}.json','w').write(s); tot+=len(s)
    if len(W_)<15 or len(K)<5: few.append((i,len(W_),len(K)))
print(len(only),tot//1024,'KB',few)
