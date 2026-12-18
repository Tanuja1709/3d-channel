"""Build a walking route along OSM roads through ordered waypoints, and prepare terrain data for three.js.

usage: python route.py <geo_dir> <points.json> <out_dir> [origin_lat origin_lon]

Reads <geo_dir>/dem.png+dem.json, sat.json and osm.json, plus points.json (ordered list of {name, lat, lon}).
The loop is closed back to the first point.

Writes, to <out_dir>:
  route.json: polyline [[x, y, z], ...] in local metres (x east, y up, z south), plus per-waypoint indices and the cumulative km.
  terrain.json: the local extents of dem and sat, and the height-decode info for the browser.
  roads.json: other main roads (primary/secondary/tertiary) as local polylines, for drawing near the route.
"""
import heapq, json, math, os, sys
import numpy as np
from PIL import Image

R = 6378137.0


def merc_px(lat, lon, z):
    n = 2 ** z
    return (lon + 180) / 360 * n * 256, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n * 256


geo, pts_f, out = sys.argv[1:4]
pts = json.load(open(pts_f, encoding='utf-8'))
pts = pts['points'] if isinstance(pts, dict) else pts
olat, olon = (float(sys.argv[4]), float(sys.argv[5])) if len(sys.argv) > 5 else (pts[0]['lat'], pts[0]['lon'])
kx = math.cos(math.radians(olat)) * math.pi * R / 180  # metres per degree lon
ky = math.pi * R / 180


def local(lat, lon):
    return (lon - olon) * kx, -(lat - olat) * ky  # x east, z south


dm = json.load(open(os.path.join(geo, 'dem.json')))
d = np.asarray(Image.open(os.path.join(geo, 'dem.png')).convert('RGB')).astype(np.float64)
H = d[..., 0] * 256 + d[..., 1] + d[..., 2] / 256 - 32768


def height(lat, lon):
    px, py = merc_px(lat, lon, dm['z'])
    px -= dm['tx0'] * 256; py -= dm['ty0'] * 256
    x0, y0 = int(math.floor(px)), int(math.floor(py)); fx, fy = px - x0, py - y0
    a, b, c, e = H[y0, x0], H[y0, x0 + 1], H[y0 + 1, x0], H[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy


def extent(meta):
    z = meta['z']; n = 2 ** z
    def ll(px, py):
        lon = px / (n * 256) * 360 - 180
        lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * py / (n * 256)))))
        return lat, lon
    nw = ll(meta['tx0'] * 256, meta['ty0'] * 256); se = ll((meta['tx1'] + 1) * 256, (meta['ty1'] + 1) * 256)
    x0, z0 = local(*nw); x1, z1 = local(*se)
    return {'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'w': meta['width'], 'h': meta['height'], 'lat_n': nw[0], 'lon_w': nw[1], 'lat_s': se[0], 'lon_e': se[1]}


osm = json.load(open(os.path.join(geo, 'osm.json'), encoding='utf-8'))['elements']
WALK = {'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'living_street', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'road', 'pedestrian', 'footway', 'path', 'track'}
adj, coord = {}, {}
for el in osm:
    t = el.get('tags', {})
    if el['type'] != 'way' or t.get('highway') not in WALK or 'geometry' not in el:
        continue
    g = el['geometry']; nodes = el.get('nodes') or [(round(q['lat'], 7), round(q['lon'], 7)) for q in g]  # 'out geom' has no node ids: key by coordinate
    w = 1.0 if t.get('highway') in ('primary', 'secondary', 'tertiary', 'trunk') else 1.6  # prefer the main ring road
    for i, nd in enumerate(nodes):
        coord[nd] = local(g[i]['lat'], g[i]['lon'])
    for i in range(len(nodes) - 1):
        a, b = nodes[i], nodes[i + 1]
        L = math.dist(coord[a], coord[b])
        adj.setdefault(a, []).append((b, L * w, L)); adj.setdefault(b, []).append((a, L * w, L))


def nearest(p):
    best = min(coord, key=lambda nd: (coord[nd][0] - p[0]) ** 2 + (coord[nd][1] - p[1]) ** 2)
    return best, math.dist(coord[best], p)


def dijkstra(s, t):
    dist, prev, pq = {s: 0}, {}, [(0, s)]
    while pq:
        dd, u = heapq.heappop(pq)
        if u == t:
            break
        if dd > dist[u]:
            continue
        for v, c, _ in adj.get(u, []):
            nd = dd + c
            if nd < dist.get(v, 1e18):
                dist[v] = nd; prev[v] = u; heapq.heappush(pq, (nd, v))
    path = [t]
    while path[-1] != s:
        path.append(prev[path[-1]])
    return path[::-1]


snap = []
for p in pts:
    nd, off = nearest(local(p['lat'], p['lon'])); snap.append(nd)
    print(f"{p['name']:<22} snapped {off:5.0f} m")
full, wp_idx = [snap[0]], [0]
for i in range(len(snap)):
    seg = dijkstra(snap[i], snap[(i + 1) % len(snap)])
    full += seg[1:]
    wp_idx.append(len(full) - 1)
wp_idx = wp_idx[:-1]
# lat/lon back for height: invert local
def inv(x, z):
    return olat - z / ky, olon + x / kx
poly, km, acc = [], [], 0.0
for i, nd in enumerate(full):
    x, z = coord[nd]
    if i:
        acc += math.dist(coord[full[i - 1]], coord[nd])
    poly.append([round(x, 2), round(height(*inv(x, z)), 2), round(z, 2)]); km.append(round(acc / 1000, 4))
print('route length km', round(acc / 1000, 2), 'points', len(poly))
os.makedirs(out, exist_ok=True)
json.dump({'origin': [olat, olon], 'poly': poly, 'km': km,
           'waypoints': [{'name': p['name'], 'i': wp_idx[k], 'km': km[wp_idx[k]], 'pos': poly[wp_idx[k]]} for k, p in enumerate(pts)]},
          open(os.path.join(out, 'route.json'), 'w'), separators=(',', ':'))
json.dump({'origin': [olat, olon], 'dem': extent(dm), 'sat': extent(json.load(open(os.path.join(geo, 'sat.json')))),
           'hmin': float(H.min()), 'hmax': float(H.max())}, open(os.path.join(out, 'terrain.json'), 'w'), indent=1)
roads = []
for el in osm:
    t = el.get('tags', {})
    if el['type'] == 'way' and t.get('highway') in ('trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified') and 'geometry' in el:
        roads.append({'k': t['highway'], 'p': [[round(v, 1) for v in local(g['lat'], g['lon'])] for g in el['geometry']]})
json.dump(roads, open(os.path.join(out, 'roads.json'), 'w'), separators=(',', ':'))
print('roads', len(roads))
