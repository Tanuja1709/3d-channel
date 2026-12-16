"""List files in a Commons category with license + size. usage: commons_cat.py "Category:X" [n]"""
import json, sys, urllib.parse, urllib.request, re
sys.stdout.reconfigure(encoding='utf-8')
UA = {'User-Agent': 'ShortsResearchClient/1.0 (generic research script)'}
def api(params):
    url = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({**params, 'format': 'json'})
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60))
cat = sys.argv[1]; n = int(sys.argv[2]) if len(sys.argv) > 2 else 50
d = api({'action': 'query', 'generator': 'categorymembers', 'gcmtitle': cat, 'gcmlimit': n, 'gcmtype': 'file|subcat',
         'prop': 'imageinfo', 'iiprop': 'size|extmetadata'})
for p in d.get('query', {}).get('pages', {}).values():
    if 'imageinfo' not in p: print('SUBCAT', p['title']); continue
    ii = p['imageinfo'][0]; m = ii.get('extmetadata', {})
    lic = m.get('LicenseShortName', {}).get('value', '?'); art = re.sub('<[^>]+>', '', m.get('Artist', {}).get('value', '?'))[:30]
    print(f"{ii['width']}x{ii['height']} | {lic} | {art} | {p['title']}")
