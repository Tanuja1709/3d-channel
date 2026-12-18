"""Join the two TTS parts into audio/voice_full.wav and write web/beats.json from the ElevenLabs alignment.
beats.json "s" holds, per script paragraph, the start time (s) of each sentence; "end" is the film length."""
import json, subprocess, sys
sys.stdout.reconfigure(encoding='utf-8')
A = 'audio/'; GAP = 0.35; TAIL = 1.2
parts = ['part1b', 'part2b']
dur = lambda f: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).decode())
chars, starts, off = [], [], 0.0
for k, p in enumerate(parts):
    al = json.load(open(A + p + '.align.json', encoding='utf-8'))
    if k: chars += ['\n', '\n']; starts += [off - GAP, off - GAP]
    chars += al['characters']; starts += [off + x for x in al['character_start_times_seconds']]
    off += dur(A + p + '.mp3') + GAP
total = off - GAP
# audio: part1 + silence + part2, 48 kHz mono wav
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', A + parts[0] + '.mp3', '-i', A + parts[1] + '.mp3', '-filter_complex',
                       f'[0:a]aresample=48000,apad=pad_dur={GAP}[a];[1:a]aresample=48000[b];[a][b]concat=n=2:v=0:a=1,pan=mono|c0=c0[o]',
                       '-map', '[o]', A + 'voice_full.wav'])
text = ''.join(chars)
assert text == open('script_tts.txt', encoding='utf-8').read().strip(), 'alignment text differs from script'
json.dump({'characters': chars, 'character_start_times_seconds': starts}, open(A + 'voice_full.align.json', 'w', encoding='utf-8'), ensure_ascii=False)
# sentence starts per paragraph
S, i = [], 0
for para in text.split('\n\n'):
    j = text.index(para, i); sent, new = [], True
    for q in range(j, j + len(para)):
        if new and not text[q].isspace(): sent.append(round(starts[q], 2)); new = False
        if text[q] in '.?!': new = True
    S.append(sent); i = j + len(para)
json.dump({'s': S, 'end': round(total + TAIL, 2)}, open('web/beats.json', 'w'))
print('voice', round(dur(A + 'voice_full.wav'), 2), 's; end', round(total + TAIL, 2), '; sentences/para', [len(x) for x in S])
print(S)
