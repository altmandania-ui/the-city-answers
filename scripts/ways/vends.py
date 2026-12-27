from lib import *
from PIL import ImageDraw
import pickle,sys
E=pickle.load(open('ends.pkl','rb')); cx,cy,H=map(float,sys.argv[1:4]); im,to=photo(cx,cy,H,z=20); s=1500/im.size[0]; im=im.resize((1500,1500)); d=ImageDraw.Draw(im)
for a,b,_,lit,src,seen in E:
    if abs(a[0]-cx)<H+9 and abs(a[1]-cy)<H+9:
        p,q=[tuple(v*s for v in to(*t)) for t in(a,b)]; d.line([p,q],fill='#ff2222' if lit else '#7CFF5B',width=4 if seen else 2)
        for t in(p,q): d.ellipse([t[0]-5,t[1]-5,t[0]+5,t[1]+5],fill='#00e5ff' if seen else '#ff00ff')
im.save(sys.argv[4],quality=88)
