import os; os.environ["OPENCV_LOG_LEVEL"]="SILENT"
from meas import *
from zeb import zebras
import pickle,sys,collections,cv2
from multiprocessing import Pool
CELL=350
land,lines,ps=pickle.load(open('city.pkl','rb')); shapely.prepare(land)
from shapely import STRtree
LT=STRtree(lines)
cells=collections.defaultdict(lambda:[[],[]])
for i,p in enumerate(ps): c=p.centroid; cells[(int(c.x//CELL),int(c.y//CELL))][0].append(i)
for j,l in enumerate(lines):
    b=l.bounds
    for a in range(int(b[0]//CELL),int(b[2]//CELL)+1):
        for q in range(int(b[1]//CELL),int(b[3]//CELL)+1): cells[(a,q)][1].append(j)
px=2*R/2**28
def mosaic(b):
    X0,Y0=T.transform(b[0],b[1]);X1,Y1=T.transform(b[2],b[3])
    a0,a1=int((X0+R)/px//256),int((X1+R)/px//256); b0,b1=int((R-Y1)/px//256),int((R-Y0)/px//256)
    im=np.zeros(((b1-b0+1)*256,(a1-a0+1)*256,3),'u1')
    for x in range(a0,a1+1):
        for y in range(b0,b1+1):
            f=f'/tmp/w/tiles/2026_20_{x}_{y}.jpg'; t=cv2.imread(f) if os.path.exists(f) else None
            if t is not None and t.shape==(256,256,3): im[(y-b0)*256:(y-b0+1)*256,(x-a0)*256:(x-a0+1)*256]=t[:,:,::-1]
    return im,lambda e,n:(lambda P:((P[0]+R)/px-a0*256,(R-P[1])/px-b0*256))(T.transform(e,n))
def one(c):
    I,J=cells[c]; x,y=c[0]*CELL,c[1]*CELL
    im,to=mosaic((x-60,y-60,x+CELL+60,y+CELL+60)); bx=box(x-55,y-55,x+CELL+55,y+CELL+55)
    if im.max()==0: return c,[],[]
    ln=unary_union([lines[j].intersection(bx) for j in LT.query(bx)]); ld=land.intersection(bx)
    out=[]
    try: M=measure([ps[i] for i in I],ld,ln,im,to)
    except Exception as e: return c,repr(e),[]
    Z=[]
    for j in J:
        l=lines[j].intersection(box(x,y,x+CELL,y+CELL).buffer(12))
        for q in getattr(l,'geoms',[l]):
            if q.geom_type=='LineString' and q.length>4: Z+=[z for z in zebras(im,to,q) if ld.contains(Point(z['at']))]
    return c,list(zip(I,M)),Z
if __name__=='__main__':
    todo=list(cells)
    if len(sys.argv)>1: 
        x,y=179842,666214; todo=[c for c in todo if abs((c[0]+.5)*CELL-x)<530 and abs((c[1]+.5)*CELL-y)<530]
    print(len(todo),flush=True); W=[];Z=[];bad=[]
    with Pool(3) as p:
        for k,(c,m,z) in enumerate(p.imap_unordered(one,todo)):
            if isinstance(m,str): bad.append((c,m))
            else: W+=m
            Z+=z
            if k%40==0: print(k,len(W),len(Z),flush=True)
    print('bad',bad[:5],len(bad)); pickle.dump((W,Z),open('arnRun.pkl' if len(sys.argv)>1 else 'cityRun.pkl','wb')); print('end')
