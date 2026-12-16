"""Original music bed + synthesized SFX for 009 Hyderabad Metro. Cue times come from web/beats.json and web/words.json."""
import json, numpy as np, wave
SR = 48000
B = json.load(open('web/beats.json')); Wd = json.load(open('web/words.json', encoding='utf-8'))
s = B['s']; DUR = B['end'] + 0.4
N = int(SR * DUR); t_all = np.arange(N) / SR

def write(path, x):
    x = x / (np.max(np.abs(x)) * 1.05)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
def bandnoise(n, lo, hi, seed=0):
    r = np.random.default_rng(seed); X = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(X, n); return y / np.max(np.abs(y))
def env_ad(n, a, d):
    t = np.arange(n) / SR; dur = n / SR; return np.minimum(1, t / a) * np.minimum(1, (dur - t) / d)

# ---------------- music: steady "building" pulse, D minor pentatonic ----------------
mus = np.zeros((N, 2))
def pluck(f0, dur=0.8):
    t = np.arange(int(SR * dur)) / SR; y = np.zeros_like(t)
    for k, a in [(1, 1), (2, 0.4), (3, 0.2), (5, 0.06)]:
        y += a * np.exp(-t * (6 + 3 * k)) * np.sin(2 * np.pi * f0 * k * t)
    return y * (1 - np.exp(-t * 300))
scale = [293.7, 349.2, 392.0, 440.0, 523.3, 587.3]
pattern = [0, 2, 3, 2, 4, 3, 2, 1, 0, 2, 3, 4, 5, 4, 3, 2]
bass = [0, 0, 1, 3]
bpm = 100; step = 60 / bpm / 2; i = 0; tt = 0.2
while tt < DUR - 1.2:
    n = pluck(scale[pattern[i % 16]] * (0.5 if (i // 32) % 2 else 1)); a = int(tt * SR); e = min(N, a + len(n))
    pan = 0.3 + 0.4 * ((i * 5) % 7) / 6
    mus[a:e, 0] += n[:e - a] * 0.15 * pan; mus[a:e, 1] += n[:e - a] * 0.15 * (1 - pan)
    if i % 4 == 0:
        b = pluck(scale[bass[(i // 16) % 4]] / 4, dur=1.5); e2 = min(N, a + len(b)); mus[a:e2] += (b[:e2 - a] * 0.24)[:, None]
    if i % 2 == 1:
        sh = bandnoise(int(SR * 0.05), 5000, 11000, i) * np.exp(-np.arange(int(SR * 0.05)) / SR * 70) * 0.03; e3 = min(N, a + len(sh)); mus[a:e3] += sh[:e3 - a, None]
    tt += step; i += 1
env = np.minimum(1, t_all / 0.8) * np.minimum(1, (DUR - t_all) / 1.5)
mus *= env[:, None]
write('audio/music.wav', mus)

# ---------------- sfx ----------------
fx = np.zeros((N, 2))
def put(at, y, g=1.0, pan=0.5):
    a = int(at * SR); e = min(N, a + len(y)); fx[a:e, 0] += y[:e - a] * g * (1 - pan) * 1.0; fx[a:e, 1] += y[:e - a] * g * pan * 1.0
def traffic(dur, seed, horns=True):
    n = int(SR * dur); y = bandnoise(n, 60, 700, seed) * 0.5 + bandnoise(n, 700, 3000, seed + 1) * 0.12
    if horns:
        r = np.random.default_rng(seed)
        for _ in range(int(dur / 2.5)):
            a = r.integers(0, max(1, n - SR)); L = int(SR * r.uniform(0.15, 0.4)); tt = np.arange(L) / SR; f = r.choice([420, 510, 620])
            y[a:a + L] += 0.18 * np.sign(np.sin(2 * np.pi * f * tt)) * env_ad(L, 0.01, 0.05)
    return y * env_ad(n, 0.4, 0.4)
def whoosh(dur, seed, up=True):
    n = int(SR * dur); t = np.arange(n) / SR; y = bandnoise(n, 300, 6000, seed)
    shape = np.sin(np.pi * t / dur) ** 2; return y * shape
def rumble(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR
    y = 0.6 * np.sin(2 * np.pi * 42 * t + 2 * np.sin(2 * np.pi * 3 * t)) + 0.5 * bandnoise(n, 40, 400, seed)
    return y * env_ad(n, 0.6, 0.8)
def clank(seed):
    n = int(SR * 0.7); t = np.arange(n) / SR; y = np.zeros(n)
    for f, a in [(180, 1), (433, 0.6), (871, 0.4), (1290, 0.25)]: y += a * np.sin(2 * np.pi * f * t) * np.exp(-t * (6 + f / 200))
    return y + 0.5 * bandnoise(n, 200, 4000, seed) * np.exp(-t * 30)
def winch(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; f = 95 + 25 * t / dur
    y = 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.4 + 0.4 * bandnoise(n, 200, 1500, seed)
    return y * env_ad(n, 0.2, 0.3)
def horn(dur):
    n = int(SR * dur); t = np.arange(n) / SR; y = sum(a * np.sin(2 * np.pi * f * t) for f, a in [(98, 1), (196, 0.5), (294, 0.3), (392, 0.15)])
    return y * env_ad(n, 0.15, 0.6)
def waves(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 100, 2500, seed) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.25 * t)) * env_ad(n, 0.4, 0.4)
def crickets(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; y = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 30 * t) > 0.3) * (np.sin(2 * np.pi * 0.9 * t) > -0.2)
    return 0.25 * y * env_ad(n, 0.5, 0.5) + 0.15 * bandnoise(n, 80, 300, seed) * env_ad(n, 0.5, 0.5)
def hit(seed):
    n = int(SR * 1.6); t = np.arange(n) / SR; return 0.9 * np.sin(2 * np.pi * (60 - 25 * t) * t) * np.exp(-t * 3) + 0.4 * bandnoise(n, 100, 3000, seed) * np.exp(-t * 6)
def chime():
    n = int(SR * 1.2); t = np.arange(n) / SR; return sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * 3) for f, a in [(880, 1), (1320, 0.5), (1760, 0.3)])

# road ambience in day road scenes
for a, b in [(0, s[1][0] + 0.2), (s[1][1], s[4][1]), (s[5][0], s[5][1]), (s[6][0], s[9][2]), (s[9][6], s[10][0]), (s[10][2], s[12][0] + 3)]:
    put(a, traffic(b - a, int(a * 10)), 0.22)
put(0.2, whoosh(2.6, 1), 0.5, 0.6)                     # train passing in hook
put(s[1][0] + 0.2, whoosh(1.8, 2), 0.6)                # rewind
put(s[2][0] + 0.3, rumble(3.0, 3), 0.25)               # pillar rises
put(s[2][2] - 0.1, clank(4), 0.35)                     # cap turns solid
put(s[3][1] + 0.2, rumble(1.5, 5), 0.2)
put(s[5][1], crickets(s[6][0] - s[5][1], 6), 0.2)      # night
put(s[5][1], rumble(s[6][0] - s[5][1], 7), 0.35)       # truck engine
put(s[6][1] + 2.0, hit(8), 0.6)                        # girder lands
put(Wd['ఒక్కో ముక్కని కింది'], winch(Wd['వరుసగా'] - Wd['ఒక్కో ముక్కని కింది'], 9), 0.3)
for k in range(5): put(Wd['వరుసగా'] + 0.4 * k, clank(10 + k), 0.18, 0.4 + 0.05 * k)
put(s[7][0] + 1.2, hit(15), 0.5)                       # pieces fall (what-if)
put(Wd['గట్టిగా'], winch(1.3, 16), 0.3)                # stressing pull
put(Wd['ఒకే బీమ్'], chime(), 0.25)
put(s[8][0] + 0.6, winch(5.0, 17), 0.18)               # girder walks
put(s[9][2], waves(Wd['ట్రైలర్ల'] - s[9][2], 18), 0.3)
put(s[9][2] + 0.4, horn(1.6), 0.4)                     # ship horn
put(Wd['ట్రైలర్ల'], rumble(s[9][3] - Wd['ట్రైలర్ల'], 19), 0.3)
put(s[9][5], whoosh(3.0, 20), 0.35)                    # train climbs ramp
put(s[10][0], crickets(Wd['పొద్దున్నే'] - s[10][0], 21), 0.22)
put(Wd['ఫ్లడ్‌లైట్ల'], clank(22) * 0.5, 0.25)    # flood lights clunk on
put(Wd['పొద్దున్నే'] + 0.3, whoosh(2.4, 23), 0.45)     # first train of the morning
put(s[12][0] + 0.3, whoosh(2.6, 24), 0.35)
write('audio/sfx.wav', fx)
print('ok', DUR)
