from pieces import *
import pickle
AMP=9;RAT=.67;AREA=3.2;OP=9
def ribbon(im,to,line,half=14,step=.125):
    n=int(line.length/step); m=int(2*half/step); s=(np.arange(n)+.5)*step
    g=lambda v:np.array([line.interpolate(min(max(x,0),line.length)).coords[0] for x in v])
    P=g(s); Q=g(s+3)-g(s-3); Q/=np.linalg.norm(Q,axis=1)[:,None]; N=np.stack([-Q[:,1],Q[:,0]],1); o=(np.arange(m)+.5)*step-half
    E_=P[None,:,0]+o[:,None]*N[None,:,0]; N_=P[None,:,1]+o[:,None]*N[None,:,1]
    e0,n0=P.mean(0); a=np.array(to(e0,n0)); ux=(np.array(to(e0+10,n0))-a)/10; uy=(np.array(to(e0,n0+10))-a)/10
    mx=a[0]+(E_-e0)*ux[0]+(N_-n0)*uy[0]; my=a[1]+(E_-e0)*ux[1]+(N_-n0)*uy[1]
    return cv2.remap(im,mx.astype('f4'),my.astype('f4'),cv2.INTER_LINEAR),E_,N_,Q
def zebras(im,to,line,half=14,step=.125,amp=9,rat=.42):
    if line.length<4: return []
    S,E_,N_,Q=ribbon(im,to,line,half,step); v=S.astype('f4').mean(2); m,n=v.shape
    a=cv2.blur(v,(13,1))          # 1.6 m along the street keeps only marks that run with it
    hp=a-cv2.GaussianBlur(a,(1,0) if 0 else (1,33),0,sigmaY=8)
    best=np.zeros_like(v)
    o=np.arange(m)*step
    sd=np.sqrt(cv2.GaussianBlur(hp*hp,(1,49),0,sigmaY=12))+3
    strong=np.zeros_like(v)
    for p in (.85,.95,1.05,1.2):
        c,s=np.cos(2*np.pi*o/p)[:,None],np.sin(2*np.pi*o/p)[:,None]
        r=2*np.hypot(cv2.GaussianBlur((hp*c).astype('f4'),(1,49),0,sigmaY=10),cv2.GaussianBlur((hp*s).astype('f4'),(1,49),0,sigmaY=10)); f=r/sd/1.414
        strong=np.maximum(strong,np.where((r>9)&(f>.67),r,0)); best=np.maximum(best,np.where((r>6)&(f>.55),r,0))
    def find(B,op,area,sure):
        mask=cv2.morphologyEx((B>0).astype('u1'),cv2.MORPH_OPEN,np.ones((op,op),'u1')); out=[]
        k,lab,st,ce=cv2.connectedComponentsWithStats(mask)
        for i in range(1,k):
            w,h=st[i][2]*step,st[i][3]*step
            if w>=1.2 and h>=1.6 and st[i][4]*step*step>=area and w<9:
                yy,xx=np.where(lab==i); w8=B[yy,xx]; x=int(np.average(xx,weights=w8)); y=int(np.average(yy,weights=w8))
                out.append(dict(at=(float(E_[y,x]),float(N_[y,x])),long=w,wide=h,amp=float(np.percentile(w8,80)),sure=sure,dir=(float(Q[x][0]),float(Q[x][1]))))
        return out
    return find(strong,9,3.2,True)+find(best,7,2.4,False)
def merge(z,r=5):
    z=sorted(z,key=lambda q:(not q['sure'],-q['amp']*q['long']*q['wide'])); out=[]
    for q in z:
        if all(math.hypot(q['at'][0]-p['at'][0],q['at'][1]-p['at'][1])>r for p in out): out.append(q)
    return out
if __name__=='__main__':
    from PIL import ImageDraw
    a=np.load('arn20.npy'); cx,cy=179842,666214
    _,to=photo(cx,cy,345,z=20)
    lines=pickle.load(open('arnlines.pkl','rb')); Z=[]
    for l in lines.geoms:
        l=l.intersection(box(cx-335,cy-335,cx+335,cy+335))
        for q in getattr(l,'geoms',[l]):
            if q.length>4: Z+=zebras(a,to,q)
    print(len(Z)); Z=merge(Z); print(len(Z)); pickle.dump(Z,open('arnZ.pkl','wb'))
    im=Image.fromarray(a); d=ImageDraw.Draw(im)
    for i,z in enumerate(Z):
        x,y=to(*z['at']); d.ellipse([x-24,y-24,x+24,y+24],outline='yellow',width=5); d.text((x+28,y-10),str(i),fill='yellow',font_size=30)
    h=im.size[0]//2
    for k in range(4): im.crop((h*(k%2),h*(k//2),h*(k%2+1),h*(k//2+1))).resize((1500,1500)).save(f'zb{k}.jpg',quality=85)
