"""Fetch OSM roads, water, buildings and named temples for a lat/lon box from the Overpass API and save them as GeoJSON-ish JSON.

usage: python fetch_osm.py <out.json> <lat_s> <lon_w> <lat_n> <lon_e>
OSM data (c) OpenStreetMap contributors, ODbL. Credit it in upload.txt.
"""
import json, sys, time, urllib.parse, urllib.request

UA = {'User-Agent': 'map-research-script'}
EPS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']

out = sys.argv[1]
s, w, n, e = map(float, sys.argv[2:6])
bb = f'{s},{w},{n},{e}'
q = f"""[out:json][timeout:180];
(
  way["highway"]({bb});
  way["natural"="water"]({bb});
  way["water"]({bb});
  way["landuse"="reservoir"]({bb});
  way["building"]({bb});
  node["amenity"="place_of_worship"]({bb});
  way["amenity"="place_of_worship"]({bb});
  node["natural"="peak"]({bb});
);
out geom tags;"""
for k in range(6):
    ep = EPS[k % len(EPS)]
    try:
        r = urllib.request.urlopen(urllib.request.Request(ep, data=urllib.parse.urlencode({'data': q}).encode(), headers=UA), timeout=240)
        d = json.load(r)
        break
    except Exception as ex:
        print('retry', ep, ex)
        time.sleep(5 + 5 * k)
else:
    sys.exit('overpass failed')
els = d['elements']
json.dump(d, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
cnt = {}
for el in els:
    t = el.get('tags', {})
    key = 'highway' if 'highway' in t else 'building' if 'building' in t else 'water' if ('natural' in t or 'water' in t or 'landuse' in t) else 'poi'
    cnt[key] = cnt.get(key, 0) + 1
print(out, len(els), cnt)
