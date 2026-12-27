import subprocess,json
q='[out:json][timeout:50];node[highway~"^(crossing|traffic_signals)$"](32.02,34.73,32.15,34.86);out;'
for s in ('https://overpass.kumi.systems/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.private.coffee/api/interpreter'):
    r=subprocess.run(['curl','-s','-m','50','-A','site-check','--data-urlencode','data='+q,s],capture_output=True,text=True).stdout
    if r.lstrip().startswith('{'): open('osmx.json','w').write(r); print(s,len(json.loads(r)['elements']));break
