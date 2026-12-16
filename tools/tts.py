import sys, json, base64, urllib.error
sys.path.insert(0, r'd:/3d channel/tools'); sys.stdout.reconfigure(encoding='utf-8')
import elcommon
def tts(voice, text, out, model='eleven_v4', lang='te', prev=None, nxt=None):
    body = {'text': text, 'model_id': model,
            'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75, 'style': 0.0, 'use_speaker_boost': True}}
    if lang: body['language_code'] = lang
    if prev: body['previous_text'] = prev  # context only, not spoken or billed
    if nxt: body['next_text'] = nxt
    try:
        d = elcommon.call(f'/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128', body)
    except urllib.error.HTTPError as e:
        msg = e.read()[:400]
        if lang and b'language' in msg.lower():
            print('retry without language_code:', msg[:150]); return tts(voice, text, out, model, None, prev, nxt)
        print('ERR', e.code, msg); return False
    open(out, 'wb').write(base64.b64decode(d['audio_base64']))
    json.dump(d.get('alignment'), open(out.rsplit('.', 1)[0] + '.align.json', 'w', encoding='utf-8'), ensure_ascii=False)
    return True
if __name__ == '__main__':
    voice, textfile, out = sys.argv[1:4]
    print('ok' if tts(voice, open(textfile, encoding='utf-8').read().strip(), out) else 'failed')
