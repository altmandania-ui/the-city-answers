from lib import *
import numpy as np, shapely, cv2
from shapely.geometry import *
from shapely.ops import unary_union, linemerge
NOT=("חניה","תחנת","רכבת","מסוף","נתיב")
def land_of(env):
    fs=layer(837,env,fields='t_yeud_rashi,t_yeud_karka')
    st=[];
    for f in fs:
        use=f"{(f['attributes'].get('t_yeud_rashi') or '').strip()} / {(f['attributes'].get('t_yeud_karka') or '').strip()}"
        if not use.startswith('תחבורה') or any(w in use for w in NOT): continue
        s=None
        for r in f['geometry']['rings']:
            if len(r)<4: continue
            p=Polygon(r).buffer(0); s=p if s is None else s.symmetric_difference(p)
        st.append(s.buffer(.08,join_style='mitre'))
    return unary_union(st)
def pieces(land,clip,minlen=9,turn=16,maxlen=70):
    """straight-ish runs of the edge of the street land, direction such that the street lies on the left; list of coords"""
    out=[]
    polys=[land] if land.geom_type=='Polygon' else list(land.geoms)
    for p in polys:
        p=shapely.geometry.polygon.orient(p.simplify(.25),1.0)
        for ring in (p.exterior,*p.interiors):
            c=list(ring.coords)[:-1]; n=len(c)
            if n<3: continue
            ang=[math.atan2(c[(i+1)%n][1]-c[i][1],c[(i+1)%n][0]-c[i][0]) for i in range(n)]
            d=lambda a,b:abs((a-b+math.pi)%(2*math.pi)-math.pi)
            brk=[i for i in range(n) if d(ang[i],ang[i-1])>math.radians(turn)]
            if not brk: brk=[0]
            for a,b in zip(brk,brk[1:]+[brk[0]+n]):
                run=LineString([c[i%n] for i in range(a,b+1)])
                k=max(1,round(run.length/maxlen))
                for j in range(k):
                    q=shapely.ops.substring(run,run.length*j/k,run.length*(j+1)/k)
                    if q.length>=minlen and clip.contains(q.centroid): out.append(q)
    return out
def strip(im,to,line,step=.1,out=9.0,inn=1.0):
    """rectified: rows = offset into the street (from -inn), cols = along"""
    n=int(line.length/step); m=int((out+inn)/step)
    s=(np.arange(n)+.5)*step
    P=np.array([line.interpolate(v).coords[0] for v in s]); Q=np.array([line.interpolate(min(line.length,v+1)).coords[0] for v in s])-np.array([line.interpolate(max(0,v-1)).coords[0] for v in s])
    Q/=np.linalg.norm(Q,axis=1)[:,None]; N=np.stack([-Q[:,1],Q[:,0]],1)
    o=(np.arange(m)+.5)*step-inn
    E_=P[None,:,0]+o[:,None]*N[None,:,0]; N_=P[None,:,1]+o[:,None]*N[None,:,1]
    # local affine
    e0,n0=P.mean(0); a=np.array(to(e0,n0)); b=np.array(to(e0+10,n0)); c=np.array(to(e0,n0+10))
    ux,uy=(b-a)/10,(c-a)/10
    mx=a[0]+(E_-e0)*ux[0]+(N_-n0)*uy[0]; my=a[1]+(E_-e0)*ux[1]+(N_-n0)*uy[1]
    return cv2.remap(im,mx.astype('f4'),my.astype('f4'),cv2.INTER_LINEAR)
