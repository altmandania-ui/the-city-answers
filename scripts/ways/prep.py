from pieces import *
import pickle,glob,re
env=(170000,655000,190000,675000)
fs=layer(461,env); a=fs[0]['attributes']; key=[k for k in a if k in('ms_mosad','semel_mosad','oid_mosad','id_mosad')]
print(a.keys())
ids={re.search(r'(\w+)\.json',f)[1] for f in glob.glob('/tmp/site/repo/public/plans/*.json')}-{'index'}
best=max(a,key=lambda k:sum(str(f['attributes'][k]).split('.')[0] in ids for f in fs)); print(best)
pos={str(f['attributes'][best]).split('.')[0]:(f['geometry']['x'],f['geometry']['y']) for f in fs if f.get('geometry') and str(f['attributes'][best]).split('.')[0] in ids}
print(len(ids),len(pos),ids-set(pos)); pickle.dump(pos,open('pos.pkl','wb'))
from shapely.geometry import box
area=unary_union([box(x-330,y-330,x+330,y+330) for x,y in pos.values()]); 
import numpy as np
KN={'school-arnon':[3.2,-139.1],'school-kochav-hatzafon':[-270.6,-154.0],'school-shapira':[287.7,-131.4],'school-bialik':[-118.0,-247.4],'school-nofim':[-187.0,-100.8],'school-dizengoff':[27.4,8.9]}
W={}
for f in glob.glob('/tmp/site/repo/public/plans/*.json'):
    d=json.load(open(f))
    if isinstance(d,dict) and d.get('school',{}).get('known') in KN: W[d['school']['id']]=d['school']['known']
rect={}
for i,k in W.items():
    t=open(f'/tmp/site/repo/src/sheets/worlds/{k}.ts').read(); w,h=json.loads(re.search(r'"size": (\[.*?\])',t)[1]); dx,dy=KN[k]; x,y=pos[i]
    rect[i]=box(x-330+dx/7.4,y+330-(dy+h)/5.476,x-330+(dx+w)/7.4,y+330-dy/5.476)
Mr=pickle.load(open('Mroute.pkl','rb')); fr=Polygon([tuple(np.array([a,b,1])@Mr) for a,b in((0,0),(4768,0),(4768,2960),(0,2960))])
rect['30015']=unary_union([rect['30015'],fr]); print(W); pickle.dump((W,rect),open('rect.pkl','wb'))
area=unary_union([area,*rect.values()]); print('km2',area.area/1e6)
polys=[]
for f in pickle.load(open('c_lots.pkl','rb')):
    at=f['attributes']; use=f"{(at['t_yeud_rashi'] or '').strip()} / {(at['t_yeud_karka'] or '').strip()}"
    if any(w in use for w in NOT): continue
    s=None
    for r in f['geometry']['rings']:
        if len(r)<4: continue
        p=Polygon(r).buffer(0); s=p if s is None else s.symmetric_difference(p)
    if s is not None: polys.append(s.buffer(.08,join_style='mitre'))
land=unary_union(polys); land=land.intersection(area.buffer(60)) 
lines=[LineString(p) for f in pickle.load(open('c_lines.pkl','rb')) for p in f['geometry']['paths'] if len(p)>1]
lines=[l for l in lines if l.intersects(area.buffer(40))]
shapely.prepare(area)
ps=pieces(land,area); print(len(ps),sum(p.length for p in ps)/1000,'km')
pickle.dump((land,lines,ps),open('city.pkl','wb'))
px=2*R/2**28; tl=set()
for p in ps:
    for s in range(0,int(p.length)+10,10):
        q=p.interpolate(min(s,p.length))
        for dx in(-9,9):
            for dy in (-9,9):
                X,Y=T.transform(q.x+dx,q.y+dy); tl.add((int((X+R)/px//256),int((R-Y)/px//256)))
print('tiles',len(tl)); pickle.dump(tl,open('tl.pkl','wb'))
