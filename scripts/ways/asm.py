from pieces import *
from zeb import merge
import pickle,sys,collections
from shapely.ops import substring
from shapely import STRtree
def good(g): return g['ev']>.8 and g['s']>.6 and g['ev']-g['alt']>.12*g['ev']
def level(w): return 1 if w<2 else 2 if w<3.5 else 3
def crossings(Z,land):
    osm=[];sig=[]
    for e in json.load(open('osmx.json'))['elements']:
        p=W.transform(e['lon'],e['lat']); t=e['tags']
        # "marked" says there is paint, not whether there is a light
        if t.get('highway')=='traffic_signals': sig.append(p)
        elif t.get('crossing') not in ('unmarked','no'): osm.append((p,t.get('crossing')=='traffic_signals' or t.get('crossing:signals')=='yes', t.get('crossing') in ('traffic_signals','uncontrolled') or 'crossing:signals' in t))
    osm+=[(tuple(p),False,False) for p in json.load(open('/tmp/site/repo/server/data/crossings.json'))['crossings'] if all(math.dist(p,o[0])>6 for o in osm)]
    jun=[(f['geometry']['x'],f['geometry']['y']) for f in pickle.load(open('c_sig.pkl','rb')) if f['attributes'].get('sw_ramzor')==1]
    # one crossing seen on two lanes of a street is one, unless an island is between them
    Z=merge(Z,6.5); used=set(); out=[]
    To=STRtree([Point(o[0]) for o in osm]); Ts=STRtree([Point(p) for p in sig]); Tj=STRtree([Point(p) for p in jun])
    near=lambda T,p,r:len(T.query(Point(p),predicate='dwithin',distance=r))>0
    for z in Z:
        c=sorted((math.dist(osm[j][0],z['at']),int(j)) for j in To.query(Point(z['at']),predicate='dwithin',distance=9) if int(j) not in used)
        if c: used.add(c[0][1]); o=osm[c[0][1]]; lit=o[1] or (not o[2] and (near(Ts,z['at'],22) or near(Tj,z['at'],24))) or near(Ts,z['at'],8)
        else:
            q=[osm[int(j)][1] for j in To.query(Point(z['at']),predicate='dwithin',distance=22)]
            lit=any(q) or near(Ts,z['at'],22) or near(Tj,z['at'],24)
        out.append((z['at'],bool(lit),'photo+osm' if c else 'photo'))
    for j,o in enumerate(osm):
        if j in used or any(math.dist(o[0],x[0])<9 for x in out if abs(x[0][0]-o[0][0])<9): continue
        out.append((o[0],bool(o[1] or near(Ts,o[0],12) or near(Tj,o[0],20)),'osm'))
    return out
def by_eye(C):
    """around the Arnon school every crossing was checked by eye in the 2026 photo: what to drop, what to add (view centre + metres)"""
    A={'0':(179680,666379),'1':(180007,666379),'2':(179680,666049),'3':(180007,666049)}
    at=lambda v,X,Y,dx=0,dy=0:(A[v][0]-172+X/1500*344+dx,A[v][1]+172-Y/1500*344+dy)
    drop=[at('0',660,14),at('0',617,330),at('0',697,324),at('0',662,348),at('0',662,621),at('0',610,1003),at('1',772,724),at('1',920,312),at('2',763,355),at('2',278,922),at('2',340,1095),at('3',350,75),at('3',960,717),at('3',512,569),at('3',1470,740,16,-8)]
    add=[(at('0',560,1060,5,-1),1),(at('1',720,310,-3,-7),1),(at('1',1000,310,13,2),1),(at('1',1000,310,13,-7),1),(at('1',1390,310,0,-4),0),(at('1',1235,975,-1,4),0),(at('2',1330,410,-2,-6),0),(at('2',1005,380,-2,10),1),(at('3',1330,1440,-5,-5),0),(at('3',1330,1440,6,-6),0)]
    C=[c for c in C if all(math.dist(c[0],d)>4 for d in drop)]
    return C+[(p,bool(l),'eye') for p,l in add if all(math.dist(p,c[0])>4 for c in C)]
def walks(Wd,ps):
    out=[]
    for i,M in Wd:
        if not M: continue
        p=ps[i]; run=[]
        for g in M:
            ok=good(g); L=level(g['w']) if ok else 0; w=g['w'] if ok else 0
            if run and run[-1][2]==L: 
                a,b,_,w0=run[-1]; t=g['b']-g['a']; run[-1]=[a,g['b'],L,(w0*(b-a)+w*t)/(b-a+t)]
            else: run.append([g['a'],g['b'],L,w])
        for a,b,L,w in run:
            q=substring(p,p.length*a,p.length*b).simplify(.15)
            if q.length<4: continue
            m=q.offset_curve((w or 2)/2)
            if m.is_empty or m.geom_type!='LineString': m=q
            out.append((i,L,w,m))
    return out
if __name__=='__main__':
    land,lines,ps=pickle.load(open('city.pkl','rb'))
    Wd,Z=pickle.load(open(sys.argv[1],'rb'))
    C=by_eye(crossings(Z,land)); V=walks(Wd,ps)
    print(collections.Counter(c[2] for c in C),collections.Counter(c[1] for c in C)); 
    km=collections.Counter()
    for _,L,w,m in V: km[L]+=m.length
    print({k:round(v/1000,1) for k,v in km.items()})
    pickle.dump((C,V),open('asm.pkl','wb'))
