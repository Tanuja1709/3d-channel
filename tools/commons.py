"""Search Wikimedia Commons files and print license + size. usage: commons.py "query" [n]"""
import json, sys, urllib.parse, urllib.request, re
sys.stdout.reconfigure(encoding='utf-8')
UA = {'User-Agent': 'ShortsResearchClient/1.0 (generic research script)'}
def api(params):
    url = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({**params, 'format': 'json'})
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60))
q = sys.argv[1]; n = int(sys.argv[2]) if len(sys.argv) > 2 else 15
d = api({'action': 'query', 'generator': 'search', 'gsrnamespace': 6, 'gsrsearch': q, 'gsrlimit': n,
         'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata', 'iiurlwidth': 400})
for p in sorted(d.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 0)):
    ii = p['imageinfo'][0]; m = ii.get('extmetadata', {})
    lic = m.get('LicenseShortName', {}).get('value', '?'); art = re.sub('<[^>]+>', '', m.get('Artist', {}).get('value', '?'))[:40]
    print(f"{ii['width']}x{ii['height']} | {lic} | {art} | {p['title']}")
