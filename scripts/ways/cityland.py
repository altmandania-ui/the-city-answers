from pieces import *
import pickle,time
def allof(n,where,fields):
    out=[];off=0
    while 1:
        q=dict(where=where,outSR=2039,outFields=fields,returnGeometry='true',resultOffset=off,orderByFields='',f='json')
        d=json.loads(subprocess.run(['curl','-s','--compressed','-m','55','--get',f'{B}/IView2/MapServer/{n}/query']+sum([['--data-urlencode',f'{k}={v}'] for k,v in q.items() if v!=''],[]),capture_output=True).stdout)
        out+=d['features']
        if not d.get('exceededTransferLimit'): return out
        off+=len(d['features'])
import sys
if sys.argv[1]=='lots':
    fs=allof(837,"t_yeud_rashi LIKE 'תחבורה%'",'t_yeud_rashi,t_yeud_karka'); print(len(fs)); pickle.dump(fs,open('c_lots.pkl','wb'))
elif sys.argv[1]=='lines':
    fs=allof(387,'1=1','t_rechov'); print(len(fs)); pickle.dump(fs,open('c_lines.pkl','wb'))
else:
    fs=allof(547,'1=1','*'); print(len(fs),fs[0]); pickle.dump(fs,open('c_sig.pkl','wb'))
