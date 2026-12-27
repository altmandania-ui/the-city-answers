import json,subprocess,urllib.parse,math,os,io
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
from PIL import Image
B='https://gisn.tel-aviv.gov.il/arcgis/rest/services'
T=Transformer.from_crs(2039,3857,always_xy=True); W=Transformer.from_crs(4326,2039,always_xy=True)
def layer(n,env,where='1=1',fields='*'):
    out=[];off=0
    while 1:
        q=dict(where=where,geometry=','.join(map(str,env)),geometryType='esriGeometryEnvelope',inSR=2039,outSR=2039,spatialRel='esriSpatialRelIntersects',outFields=fields,returnGeometry='true',resultOffset=off,f='json')
        d=json.loads(subprocess.run(['curl','-s','--compressed','-m','50',f'{B}/IView2/MapServer/{n}/query?'+urllib.parse.urlencode(q)],capture_output=True).stdout)
        out+=d['features']
        if not d.get('exceededTransferLimit'): return out
        off+=len(d['features'])
R=20037508.342787
def tile(z,x,y,yr=2026):
    f=f'/tmp/w/tiles/{yr}_{z}_{x}_{y}.jpg'
    if not os.path.exists(f):
        subprocess.run(['curl','-s','-m','30','-o',f,f'{B}/WM/IView2Ortho{yr}WM/MapServer/tile/{z}/{y}/{x}'])
    try: return Image.open(f).convert('RGB')
    except Exception: os.path.exists(f) and os.remove(f); return Image.new('RGB',(256,256),'grey')
def photo(cx,cy,half,z=21,yr=2026):
    """north-up image around grid point; returns image and function grid->pixel"""
    px=2*R/2**(z+8)
    X0,Y0=T.transform(cx-half,cy-half);X1,Y1=T.transform(cx+half,cy+half)
    a=[int((X0+R)/px//256),int((X1+R)/px//256)];b=[int((R-Y1)/px//256),int((R-Y0)/px//256)]
    os.makedirs('/tmp/w/tiles',exist_ok=True)
    im=Image.new('RGB',((a[1]-a[0]+1)*256,(b[1]-b[0]+1)*256))
    jobs=[(x,y) for x in range(a[0],a[1]+1) for y in range(b[0],b[1]+1)]
    with ThreadPoolExecutor(8) as ex:
        for (x,y),t in zip(jobs,ex.map(lambda j:tile(z,j[0],j[1],yr),jobs)): im.paste(t,((x-a[0])*256,(y-b[0])*256))
    def to(e,n):
        X,Y=T.transform(e,n); return ((X+R)/px-a[0]*256,(R-Y)/px-b[0]*256)
    p,q=to(cx-half,cy+half),to(cx+half,cy-half)
    c=im.crop((int(p[0]),int(p[1]),int(q[0]),int(q[1])))
    return c,(lambda e,n:(lambda u:(u[0]-int(p[0]),u[1]-int(p[1])))(to(e,n)))
