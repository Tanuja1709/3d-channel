"""Download a terrain heightmap and a satellite mosaic for a lat/lon box and stitch each into one image.

usage: python fetch_tiles.py <out_dir> <lat_s> <lon_w> <lat_n> <lon_e> [dem_zoom=14] [sat_zoom=15]

Outputs, in out_dir:
  dem.png and dem.json: AWS Terrain Tiles (terrarium, Mapzen/Tilezen open data).
    height = R*256 + G + B/256 - 32768 (metres).
  sat.jpg and sat.json: EOX Sentinel-2 cloudless 2016 (CC BY 4.0).
    Credit: "Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH
    (Contains modified Copernicus Sentinel data 2016)".
    The later EOX years are CC BY-NC-SA, which is non-commercial, so they are not used here.

Each .json holds the Web-Mercator tile range, so pixels can be mapped back to lat/lon.
"""
import io, json, math, os, sys, time, urllib.request
from PIL import Image

UA = {'User-Agent': 'map-research-script'}
DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
SAT = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'


def tile_xy(lat, lon, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def get(url, tries=4):
    for k in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
        except Exception as e:
            if k == tries - 1:
                raise
            time.sleep(2 + 2 * k)


def mosaic(tmpl, z, box, out_img, cache):
    s, w, n, e = box
    x0, y0 = tile_xy(n, w, z)
    x1, y1 = tile_xy(s, e, z)
    tx0, ty0, tx1, ty1 = int(x0), int(y0), int(x1), int(y1)
    os.makedirs(cache, exist_ok=True)
    W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
    img = Image.new('RGB', (W, H))
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            f = os.path.join(cache, f'{z}_{tx}_{ty}' + os.path.splitext(tmpl)[1])
            if not os.path.exists(f):
                open(f, 'wb').write(get(tmpl.format(z=z, x=tx, y=ty)))
            img.paste(Image.open(f).convert('RGB'), ((tx - tx0) * 256, (ty - ty0) * 256))
    img.save(out_img, quality=95) if out_img.endswith('.jpg') else img.save(out_img)
    meta = {'z': z, 'tx0': tx0, 'ty0': ty0, 'tx1': tx1, 'ty1': ty1, 'width': W, 'height': H}
    json.dump(meta, open(os.path.splitext(out_img)[0] + '.json', 'w'), indent=1)
    print(out_img, W, 'x', H, 'tiles', (tx1 - tx0 + 1) * (ty1 - ty0 + 1))
    return meta


if __name__ == '__main__':
    out = sys.argv[1]
    box = tuple(map(float, sys.argv[2:6]))
    dz = int(sys.argv[6]) if len(sys.argv) > 6 else 14
    sz = int(sys.argv[7]) if len(sys.argv) > 7 else 15
    os.makedirs(out, exist_ok=True)
    mosaic(DEM, dz, box, os.path.join(out, 'dem.png'), os.path.join(out, 'cache_dem'))
    mosaic(SAT, sz, box, os.path.join(out, 'sat.jpg'), os.path.join(out, 'cache_sat'))
