import json, urllib.request, urllib.error
def key():
    for l in open(r'd:/3d channel/.env', encoding='utf-8'):
        if 'elevenlabs' in l.lower() and '=' in l:
            return l.split('=', 1)[1].strip().strip('"\'')
def call(path, body=None):
    h = {'xi-api-key': key(), 'Content-Type': 'application/json'}
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.urlopen(urllib.request.Request('https://api.elevenlabs.io' + path, data=data, headers=h), timeout=300)
    return json.load(r)
