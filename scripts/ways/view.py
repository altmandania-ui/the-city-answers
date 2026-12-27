from lib import *
from PIL import ImageDraw
import pickle,sys
C,V=pickle.load(open('asm.pkl','rb')); cx,cy,H=float(sys.argv[1]),float(sys.argv[2]),float(sys.argv[3])
im,to=photo(cx,cy,H,z=20); d=ImageDraw.Draw(im); col={0:'#999',1:'#ff1f5a',2:'#ffc21f',3:'#17c3d6'}
for i,L,w,m in V:
    if m.distance(__import__('shapely').Point(cx,cy))<H*1.5:
        P=[to(*c) for c in m.coords]; d.line(P,fill=col[L],width=7)
        if len(sys.argv)>5: q=P[len(P)//2]; d.text(q,f'{i}:{w:.1f}',fill='white',font_size=22,stroke_width=2,stroke_fill='black')
for p,l,s in C:
    if abs(p[0]-cx)<H and abs(p[1]-cy)<H:
        x,y=to(*p); d.ellipse([x-20,y-20,x+20,y+20],outline={'photo':'#7CFF5B','photo+osm':'white','osm':'#ff00ff','eye':'#00e5ff'}[s],width=5)
        if l: d.ellipse([x-9,y-9,x+9,y+9],fill='red')
im.resize((1500,1500)).save(sys.argv[4],quality=85)
