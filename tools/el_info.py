import json, re, sys, urllib.request
sys.stdout.reconfigure(encoding='utf-8')
key = None
for line in open(r'd:/3d channel/.env', encoding='utf-8'):
    if 'elevenlabs' in line.lower() and '=' in line:
        key = line.split('=', 1)[1].strip().strip('"').strip("'")
def get(path):
    req = urllib.request.Request('https://api.elevenlabs.io' + path, headers={'xi-api-key': key})
    return json.load(urllib.request.urlopen(req, timeout=60))
s = get('/v1/user/subscription')
print('tier', s.get('tier'), 'used', s.get('character_count'), 'limit', s.get('character_limit'), 'reset', s.get('next_character_count_reset_unix'))
v = get('/v2/voices?page_size=100')
for x in v.get('voices', []):
    print('VOICE', x['voice_id'], '|', x['name'], '|', x.get('category'))
m = get('/v1/models')
for x in m:
    print('MODEL', x['model_id'], '|', x.get('name'), '| tts' if x.get('can_do_text_to_speech') else '')
