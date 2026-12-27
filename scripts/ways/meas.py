"""measures kerb offset along the street edge in windows, Viterbi-smoothed"""
from pieces import *
from det import *
import warnings; warnings.simplefilter('ignore')
CB=.06; SL=.12
WIN=100 # cols = 10 m
def profile(S):
    a=S.astype('f4'); m,n=a.shape[:2]; o=(np.arange(m)+.5)*STEP-INN
    r,g,b=a[...,0],a[...,1],a[...,2]; v=a.mean(2)
    veg=((2*g-r-b>14)&(v<150))|(v<38)
    # painted green cycle lanes are bright and saturated: keep
    veg=cv2.dilate(veg.astype('u1'),np.ones((3,3)))>0
    lab=cv2.cvtColor(S,cv2.COLOR_RGB2LAB).astype('f4'); warm=lab[...,1]+lab[...,2]-256; L=lab[...,0]
    top=np.maximum(cv2.blur(np.roll(v,-4,0),(1,3)),cv2.blur(np.roll(v,4,0),(1,3)))
    line=np.where(veg,np.nan,np.clip(cv2.blur(v,(3,1))-top,-10,40))
    busy=np.clip(cv2.blur(np.abs(cv2.Sobel(cv2.GaussianBlur(v,(5,5),0),cv2.CV_32F,1,0,ksize=3)),(1,3)),0,60); busy[veg]=np.nan
    w0=np.cumsum(np.vstack([np.zeros((1,n)),(~veg).astype('f4')]),0)
    def med(x0,ofs,h):
        c=np.cumsum(np.vstack([np.zeros((1,n)),np.where(veg,0,x0)]),0)
        i0=np.clip(np.arange(m)+ofs,0,m); i1=np.clip(np.arange(m)+ofs+h,0,m); cnt=w0[i1]-w0[i0]
        return np.where(cnt>=h*.6,(c[i1]-c[i0])/np.maximum(cnt,1),np.nan)
    A=lambda x:med(x,-9,7)-med(x,3,9)
    dw,dl=np.clip(A(warm),-12,12),np.clip(A(L),-25,25)
    K=max(1,round(n/WIN)); out=[]; see=[]
    for k in range(K):
        q=slice(n*k//K,n*(k+1)//K); ln=line[:,q]
        seen=1-np.isnan(ln).mean(1)
        s=.22*np.clip(np.nanmean(ln,1),-5,18)+.16*np.clip(np.nan_to_num(np.nanmedian(dw[:,q],1)),-6,10)+.05*np.clip(np.nan_to_num(np.nanmedian(dl[:,q],1)),-12,20)
        bz=np.nan_to_num(np.nanmean(busy[:,q],1),nan=np.nanmean(busy) if np.isfinite(np.nanmean(busy)) else 0); c=np.concatenate([[0],np.cumsum(bz)]); I=np.arange(m)
        rng=lambda a0,b0:(c[np.clip(I+b0,0,m)]-c[np.clip(I+a0,0,m)])/np.maximum(1,np.clip(I+b0,0,m)-np.clip(I+a0,0,m))
        s=s+CB*np.clip(rng(4,17)-rng(-15,-3),-25,15)
        out.append(np.nan_to_num(s)*np.clip(seen/.5,0,1)); see.append(seen)
    return np.array(out),np.array(see),o
def solve(P,see,o,lim):
    """lim: per window, the farthest the kerb can be"""
    K,m=P.shape; pri=np.where(o<.9,-9,0)-np.clip(o-5,0,9)*.12-SL*o
    U=P+pri; U=np.where(o[None]>np.array(lim)[:,None],-20,U)
    ok=np.abs(o[:,None]-o[None]); C=np.where(ok<=.15,0,np.where(ok<=.35,.35,2.2+.25*ok))
    D=U[0].copy(); bk=[]
    for k in range(1,K):
        M=D[:,None]-C; j=M.argmax(0); bk.append(j); D=M.max(0)+U[k]
    i=int(D.argmax()); path=[i]
    for j in bk[::-1]: i=int(j[i]); path.append(i)
    path=path[::-1]
    segs=[];a=0
    for k in range(1,K+1):
        if k==K or abs(o[path[k]]-o[path[k-1]])>.35:
            q=range(a,k); w=float(np.median([o[path[t]] for t in q]))
            ev=sum(P[t,path[t]] for t in q); evw=sum(np.clip(see[t][path[t]]/.5,0,1) for t in q)
            tot=sum(P[t] for t in q); far=np.abs(o-w)>.6; alt=float(np.max(np.where(far&(o>.9)&(o<min(lim[t] for t in q)),tot,-99)))
            segs.append(dict(a=a/K,b=k/K,w=round(w,2),s=round(ev/max(evw,.01),2),ev=round(float(ev),2),alt=round(alt,2),seen=round(evw/len(q),2))); a=k
    return segs
def limits(piece,lines,land,K,far=24):
    L=[]
    for k in range(K):
        s=piece.length*(k+.5)/K; p=piece.interpolate(s); q0=piece.interpolate(max(0,s-1)); q1=piece.interpolate(min(piece.length,s+1))
        dx,dy=q1.x-q0.x,q1.y-q0.y; h=math.hypot(dx,dy) or 1; n=(-dy/h,dx/h)
        ray=LineString([(p.x+n[0]*.2,p.y+n[1]*.2),(p.x+n[0]*far,p.y+n[1]*far)])
        ray=min((g for g in getattr(ray.intersection(land),'geoms',[ray.intersection(land)]) if g.length>0),key=lambda g:g.distance(p),default=None)
        if ray is None or ray.is_empty: L.append(0);continue
        x=ray.intersection(lines); L.append(min(8.6,x.distance(p)-1.3) if not x.is_empty else 0)
    return L
def streets(env): 
    out=[]
    for f in layer(387,env,fields='t_rechov'):
        for p in f['geometry']['paths']:
            if len(p)>1: out.append(LineString(p))
    return unary_union(out)
def measure(ps,land,lines,a,to):
    R=[]
    for p in ps:
        S=strip(a,to,p); P,see,o=profile(S); K=len(P); lim=limits(p,lines,land,K)
        good=[x for x in lim if x>1.2]
        if len(good)<K*.4: R.append(None); continue
        md=float(np.median(good)); lim=[x if x>1.2 else md for x in lim]
        R.append(solve(P,see,o,lim))
    return R
