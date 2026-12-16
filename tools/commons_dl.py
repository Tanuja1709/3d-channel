"""Download Commons files (scaled thumb) + record credits.
usage: python -I commons_dl.py <outdir> <width> "File:A.jpg" "File:B.jpg" ...
Writes <outdir>/<slug>.jpg and appends to <outdir>/credits.json."""
import json, sys, os, re, time, urllib.parse, urllib.request, urllib.error
sys.stdout.reconfigure(encoding='utf-8')
UA = {'User-Agent': 'ShortsResearchClient/1.0 (generic research script)'}

def get(url, tries=6):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
        except urllib.error.HTTPError as e:
            if e.code == 429 and i < tries - 1:
                time.sleep(15 * (i + 1)); continue
            raise
        except (TimeoutError, urllib.error.URLError, ConnectionError):
            if i < tries - 1:
                time.sleep(10); continue
            raise

out, width, titles = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
os.makedirs(out, exist_ok=True)
cred_path = os.path.join(out, 'credits.json')
credits = json.load(open(cred_path, encoding='utf-8')) if os.path.exists(cred_path) else {}
for t in titles:
    slug = re.sub(r'[^A-Za-z0-9]+', '_', t[5:].rsplit('.', 1)[0]).strip('_')[:60] + '.jpg'
    if os.path.exists(os.path.join(out, slug)):
        print('skip', slug); continue
    q = urllib.parse.urlencode({'action': 'query', 'titles': t, 'prop': 'imageinfo', 'format': 'json',
                                'iiprop': 'url|size|extmetadata', 'iiurlwidth': width})
    d = json.loads(get('https://commons.wikimedia.org/w/api.php?' + q))
    p = next(iter(d['query']['pages'].values()))
    if 'imageinfo' not in p:
        print('MISSING', t); time.sleep(3); continue
    ii = p['imageinfo'][0]; m = ii.get('extmetadata', {})
    strip = lambda s: re.sub(r'\s+', ' ', re.sub('<[^>]+>', '', s)).strip()
    url = ii.get('thumburl') or ii['url']
    time.sleep(3)
    data = get(url)
    open(os.path.join(out, slug), 'wb').write(data)
    credits[slug] = {'title': t, 'page': ii.get('descriptionurl'),
                     'artist': strip(m.get('Artist', {}).get('value', '?')),
                     'license': m.get('LicenseShortName', {}).get('value', '?'),
                     'license_url': m.get('LicenseUrl', {}).get('value', ''),
                     'size': f"{ii['width']}x{ii['height']}"}
    json.dump(credits, open(cred_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('ok', slug, len(data) // 1024, 'KB', credits[slug]['license'], '|', credits[slug]['artist'][:40])
    time.sleep(4)
