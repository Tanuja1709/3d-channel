"""Export town features for the 3D build, in local metres (x east, z south; origin from terrain.json).

usage: python features.py <geo_dir> <web_dir> [--mask-preview out.jpg]

Writes <web_dir>/features.json:
  towers:   OSM man_made=tower footprints (gopurams) as oriented rectangles {name, c:[x,z], len, wid, ang}
  temple:   the main temple outline polygon
  water:    water polygons (tanks)
  osmBuild: OSM building polygons, as oriented rectangles
  houses:   generated house lots in built-up areas, detected from the satellite image
            (bright, grey, busy pixels on flat ground, away from roads and water), as [x, z, w, d, ang, floors, colorIdx]
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw

geo, web = sys.argv[1], sys.argv[2]
prev = sys.argv[sys.argv.index('--mask-preview') + 1] if '--mask-preview' in sys.argv else None
T = json.load(open(os.path.join(web, 'terrain.json')))
olat, olon = T['origin']; R = 6378137.0
kx = math.cos(math.radians(olat)) * math.pi * R / 180; ky = math.pi * R / 180
loc = lambda la, lo: ((lo - olon) * kx, -(la - olat) * ky)
osm = json.load(open(os.path.join(geo, 'osm.json'), encoding='utf-8'))['elements']


def rect(pts):  # minimum-area oriented rectangle of a polygon (rotating calipers over hull edges)
    P = np.array(pts)
    best = None
    for i in range(len(P)):
        e = P[(i + 1) % len(P)] - P[i]; L = np.hypot(*e)
        if L < 1e-6: continue
        u = e / L; v = np.array([-u[1], u[0]])
        a, b = P @ u, P @ v
        area = (a.max() - a.min()) * (b.max() - b.min())
        if best is None or area < best[0]:
            ca, cb = (a.max() + a.min()) / 2, (b.max() + b.min()) / 2
            best = (area, (ca * u + cb * v).tolist(), a.max() - a.min(), b.max() - b.min(), math.atan2(u[1], u[0]))
    _, c, l, w, ang = best
    return {'c': [round(c[0], 2), round(c[1], 2)], 'len': round(l, 2), 'wid': round(w, 2), 'ang': round(ang, 4)}


towers, water, osmB, temple, roads = [], [], [], None, []
for e in osm:
    if e['type'] != 'way' or 'geometry' not in e: continue
    t = e.get('tags', {}); P = [loc(g['lat'], g['lon']) for g in e['geometry']]
    if t.get('man_made') == 'tower':
        r = rect(P[:-1] if P[0] == P[-1] else P); r['name'] = t.get('name', ''); towers.append(r)
    elif t.get('natural') == 'water' or 'water' in t:
        water.append([[round(x, 1), round(z, 1)] for x, z in P])
    elif t.get('building') == 'temple' and 'Arunachal' in t.get('name', '') + t.get('name:en', ''):
        temple = [[round(x, 1), round(z, 1)] for x, z in P]
    elif 'building' in t:
        r = rect(P[:-1] if P[0] == P[-1] else P); r['kind'] = t['building']; osmB.append(r)
    if 'highway' in t:
        roads.append((t['highway'], np.array(P)))

# ---- built-up detection from the satellite image ----
S = T['sat']; img = np.asarray(Image.open(os.path.join(geo, 'sat.jpg')).convert('RGB')).astype(np.float32) / 255
Hs, Ws = img.shape[:2]
L = img @ np.array([0.299, 0.587, 0.114], np.float32)
mx, mn = img.max(2), img.min(2); sat = (mx - mn) / np.maximum(mx, 1e-3)
# local variance (busy texture) over 3x3
pad = np.pad(L, 1, mode='edge'); var = np.zeros_like(L)
for dy in (-1, 0, 1):
    for dx in (-1, 0, 1):
        var += (pad[1 + dy:1 + dy + Hs, 1 + dx:1 + dx + Ws] - L) ** 2
var /= 9
greenish = (img[..., 1] > img[..., 0] * 1.02) & (img[..., 1] > img[..., 2])
built = (L > 0.38) & (sat < 0.27) & (~greenish) & (img[..., 2] > img[..., 0] * 0.72)  # beige-grey roofs and concrete
# smooth: keep pixels with enough built neighbours in a 5x5 window
k = 2; acc = np.zeros_like(L)
bp = np.pad(built.astype(np.float32), k)
for dy in range(-k, k + 1):
    for dx in range(-k, k + 1):
        acc += bp[k + dy:k + dy + Hs, k + dx:k + dx + Ws]
built = acc >= 14
# urban envelope: share of roof-coloured pixels within ~200 m
r_px = int(100 / ((T['sat']['x1'] - T['sat']['x0']) / Ws))
ci = np.pad(built.astype(np.float64), ((1, 0), (1, 0))).cumsum(0).cumsum(1)
def boxmean(y, x):
    y0, y1, x0, x1 = max(0, y - r_px), min(Hs, y + r_px), max(0, x - r_px), min(Ws, x + r_px)
    return (ci[y1, x1] - ci[y0, x1] - ci[y1, x0] + ci[y0, x0]) / max(1, (y1 - y0) * (x1 - x0))
# DEM: exclude hill slopes (more than 30 m above the local plain level of 175 m)
dm = json.load(open(os.path.join(geo, 'dem.json')))
dem = np.asarray(Image.open(os.path.join(geo, 'dem.png')).convert('RGB')).astype(np.float64)
Hd = dem[..., 0] * 256 + dem[..., 1] + dem[..., 2] / 256 - 32768
D = T['dem']


def hgt(x, z):
    i = int((x - D['x0']) / (D['x1'] - D['x0']) * D['w']); j = int((z - D['z0']) / (D['z1'] - D['z0']) * D['h'])
    return Hd[min(max(j, 0), D['h'] - 1), min(max(i, 0), D['w'] - 1)]


plain = np.percentile(Hd, 20)
# spatial hash of road segments for clearance tests
CELL = 40.0; grid = {}
for kind, P in roads:
    half = {'trunk': 8, 'primary': 7, 'secondary': 6.5, 'tertiary': 5.5}.get(kind, 2.8)
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]
        for gx in range(int(min(a[0], b[0]) // CELL) - 1, int(max(a[0], b[0]) // CELL) + 2):
            for gz in range(int(min(a[1], b[1]) // CELL) - 1, int(max(a[1], b[1]) // CELL) + 2):
                grid.setdefault((gx, gz), []).append((a, b, half))


dens = {}
for kind, P in roads:
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]; m = (a + b) / 2; key = (int(m[0] // CELL), int(m[1] // CELL)); dens[key] = dens.get(key, 0) + float(np.hypot(*(b - a)))


def road_density(x, z):  # metres of road within the 3x3 cells (120 m square) around a point
    gx, gz = int(x // CELL), int(z // CELL)
    return sum(dens.get((gx + i, gz + j), 0) for i in (-1, 0, 1) for j in (-1, 0, 1))


def road_clear(x, z, r):
    for a, b, half in grid.get((int(x // CELL), int(z // CELL)), []):
        e = b - a; L2 = e @ e or 1; u = max(0, min(1, ((x - a[0]) * e[0] + (z - a[1]) * e[1]) / L2))
        if math.hypot(x - a[0] - e[0] * u, z - a[1] - e[1] * u) < half + r: return False
    return True


def road_dir(x, z):  # direction of the nearest road (for aligning houses with streets)
    best, ang = 1e9, 0.0
    for a, b, half in grid.get((int(x // CELL), int(z // CELL)), []):
        e = b - a; L2 = e @ e or 1; u = max(0, min(1, ((x - a[0]) * e[0] + (z - a[1]) * e[1]) / L2))
        d = math.hypot(x - a[0] - e[0] * u, z - a[1] - e[1] * u)
        if d < best: best, ang = d, math.atan2(e[1], e[0])
    return ang, best


wpolys = [np.array(w) for w in water]


def in_poly(x, z, P):
    c = False; n = len(P)
    for i in range(n):
        x1, z1 = P[i]; x2, z2 = P[(i + 1) % n]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1 + 1e-12) + x1: c = not c
    return c


tpoly = np.array(temple) if temple else None
rng = np.random.default_rng(7); houses = []
step = 9.5
for z in np.arange(S['z0'] + 50, S['z1'] - 50, step):
    for x in np.arange(S['x0'] + 50, S['x1'] - 50, step):
        px = int((x - S['x0']) / (S['x1'] - S['x0']) * Ws); py = int((z - S['z0']) / (S['z1'] - S['z0']) * Hs)
        rd = road_density(x, z); share = boxmean(py, px)
        dT = math.hypot(x - 1341, z - 1139)  # distance to the temple: the town grows around it
        urban = share > 0.30 and dT < 3300
        if not ((built[py, px] and rd >= 420) or (urban and not greenish[py, px]) or (urban and share > 0.45)): continue
        if hgt(x, z) > plain + 30: continue
        jx, jz = x + rng.uniform(-2.5, 2.5), z + rng.uniform(-2.5, 2.5)
        w, d = rng.uniform(6.5, 10), rng.uniform(7, 11)
        if not road_clear(jx, jz, max(w, d) * 0.5 + 0.2): continue
        if any(in_poly(jx, jz, P) for P in wpolys): continue
        if tpoly is not None and in_poly(jx, jz, tpoly): continue
        ang, dr = road_dir(jx, jz)
        if dr > 1e8: ang = rng.uniform(0, math.pi)
        dist0 = math.hypot(jx - towers[0]['c'][0], jz - towers[0]['c'][1]) if towers else 3000
        fl = int(np.clip(rng.choice([1, 2, 2, 3, 3, 4]) - (1 if dist0 > 2500 else 0), 1, 4))
        houses.append([round(jx, 1), round(jz, 1), round(w, 1), round(d, 1), round(ang, 3), fl, int(rng.integers(0, 12))])
# trees: dark-green satellite pixels in and around town (dense), sparse along the fields; never on roads or houses
trees = []; occ = set((int(h[0] // 6), int(h[1] // 6)) for h in houses)
for z in np.arange(S['z0'] + 50, S['z1'] - 50, 12.0):
    for x in np.arange(S['x0'] + 50, S['x1'] - 50, 12.0):
        px = int((x - S['x0']) / (S['x1'] - S['x0']) * Ws); py = int((z - S['z0']) / (S['z1'] - S['z0']) * Hs)
        if not greenish[py, px] or L[py, px] > 0.36: continue
        if hgt(x, z) > plain + 30: continue
        dT = math.hypot(x - 1341, z - 1139); p = 0.55 if dT < 3300 else 0.12
        if rng.random() > p: continue
        jx, jz = x + rng.uniform(-4, 4), z + rng.uniform(-4, 4)
        if (int(jx // 6), int(jz // 6)) in occ or not road_clear(jx, jz, 3.0): continue
        if any(in_poly(jx, jz, P) for P in wpolys): continue
        trees.append([round(jx, 1), round(jz, 1), round(rng.uniform(7, 14), 1), 1 if rng.random() < 0.22 else 0])  # 1 = coconut palm
json.dump({'trees': trees, 'towers': towers, 'temple': temple, 'water': water, 'osmBuild': osmB, 'houses': houses, 'plain': plain},
          open(os.path.join(web, 'features.json'), 'w'), separators=(',', ':'))
print('trees', len(trees), 'towers', len(towers), [t['name'] or '-' for t in towers], 'houses', len(houses), 'water', len(water), 'osm buildings', len(osmB))
if prev:
    im = Image.open(os.path.join(geo, 'sat.jpg')).convert('RGB'); dr = ImageDraw.Draw(im)
    f = lambda x, z: ((x - S['x0']) / (S['x1'] - S['x0']) * Ws, (z - S['z0']) / (S['z1'] - S['z0']) * Hs)
    for h in houses:
        a, b = f(h[0], h[1]); dr.rectangle([a - 1, b - 1, a + 1, b + 1], fill=(255, 0, 200))
    for t in towers:
        a, b = f(*t['c']); dr.ellipse([a - 6, b - 6, a + 6, b + 6], outline=(0, 255, 255), width=3)
    im.resize((1280, 1152)).save(prev, quality=88)
