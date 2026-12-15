"""Build the offline European basemap (EPSG:4326 GeoJSON, rendered in ETRS89-LAEA / EPSG:3035 by the app).
Source: Natural Earth 1:10m Admin-0 countries v5 (public domain), https://www.naturalearthdata.com/
Usage: python scripts/build_basemap.py
"""
import json, os, urllib.request
from shapely.geometry import shape, box, mapping
from shapely.ops import unary_union
HERE=os.path.dirname(os.path.abspath(__file__)); CACHE=os.path.join(HERE,'_cache'); OUT=os.path.join(HERE,'..','data')
NE='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/{}.geojson'
def get(name):
    p=os.path.join(CACHE,name+'.geojson')
    if not os.path.exists(p):
        os.makedirs(CACHE,exist_ok=True); urllib.request.urlretrieve(NE.format(name),p)
    return json.load(open(p,encoding='utf-8'))
BBOX=box(-32.5,26.0,46.0,72.5)   # Azores/Canaries to Caspian edge, Crete/Cyprus/Turkey to North Cape
def rnd(g,n=4):
    def r(c):
        if isinstance(c[0],(int,float)): return [round(c[0],n),round(c[1],n)]
        return [r(x) for x in c]
    m=mapping(g); return {'type':m['type'],'coordinates':r(m['coordinates'])}
def main():
    ne=get('ne_10m_admin_0_countries')
    feats=[]
    for f in ne['features']:
        g=shape(f['geometry'])
        if not g.intersects(BBOX): continue
        g=g.intersection(BBOX).simplify(0.006,preserve_topology=True)
        if g.is_empty: continue
        p=f['properties']
        feats.append({'type':'Feature','properties':{'name':p['NAME'],'admin':p['ADMIN'],'iso2':p['ISO_A2_EH'],'continent':p['CONTINENT']},'geometry':rnd(g)})
    fc={'type':'FeatureCollection','name':'europe_countries_ne10m','attribution':'Made with Natural Earth (public domain), 1:10m Admin-0 countries v5.x','features':feats}
    s=json.dumps(fc,separators=(',',':'),ensure_ascii=False)
    open(os.path.join(OUT,'basemap_europe.geojson'),'w',encoding='utf-8').write(s)
    open(os.path.join(OUT,'basemap_europe.js'),'w',encoding='utf-8').write('window.LTE2LL_BASEMAP='+s+';\n')
    print('countries',len(feats),'bytes',len(s))
if __name__=='__main__': main()
