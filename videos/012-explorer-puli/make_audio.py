"""Original music bed + synthesized SFX for 012 Explorer tiger. Cue times come from web/beats.json
(sentence starts per paragraph). Writes audio/music.wav and audio/sfx.wav; mix.sh-style ffmpeg step at the end."""
import json, subprocess, numpy as np, wave
SR = 48000
B = json.load(open('web/beats.json')); s = B['s']; E = B['end']; DUR = E + 0.4
N = int(SR * DUR); t_all = np.arange(N) / SR

def write(path, x):
    x = x / (np.max(np.abs(x)) * 1.05)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
def bandnoise(n, lo, hi, seed=0):
    r = np.random.default_rng(seed); X = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(X, n); return y / (np.max(np.abs(y)) + 1e-9)
def env_ad(n, a, d):
    t = np.arange(n) / SR; dur = n / SR; return np.clip(np.minimum(t / max(a, 1e-3), (dur - t) / max(d, 1e-3)), 0, 1)
def mixer():
    buf = np.zeros((N, 2))
    def add(at, y, g=1.0, pan=0.5):
        a = int(at * SR); e = min(N, a + len(y))
        if e <= a or a < 0: return
        buf[a:e, 0] += y[:e - a] * g * (1 - pan) * 2; buf[a:e, 1] += y[:e - a] * g * pan * 2
    return buf, add

# ---------------- music: D minor, 84 bpm. Low string drone, frame-drum pulse, plucked ostinato, lift at the end ----------------
mus, addm = mixer()
BPM = 84; beat = 60 / BPM
D2 = 73.42
def drone(f, dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; y = np.zeros(n)
    for k in range(1, 9): y += np.sin(2 * np.pi * f * k * t * (1 + 0.0007 * k) + seed * k) / k ** 1.2 * (1 + 0.25 * np.sin(2 * np.pi * (0.07 + 0.03 * k) * t))
    return y * env_ad(n, 2.5, 2.5)
def pluck(f, dur=1.2, seed=0):  # Karplus-Strong string
    n = int(SR * dur); L = max(2, int(SR / f)); buf = np.random.default_rng(seed).uniform(-1, 1, L); y = np.zeros(n)
    for i in range(n): y[i] = buf[i % L]; buf[i % L] = 0.5 * (buf[i % L] + buf[(i + 1) % L]) * 0.996
    return y * env_ad(n, 0.002, 0.3)
def drum(seed, f0=90):
    n = int(SR * 0.7); t = np.arange(n) / SR
    return np.sin(2 * np.pi * (f0 - 35 * t) * t) * np.exp(-t * 7) + 0.2 * bandnoise(n, 150, 2500, seed) * np.exp(-t * 28)
# chord roots per section (D minor: i - VI - III - VII), changes every 4 bars
roots = [D2, D2 * 1.5874 / 2 * 2, D2 * 1.1892 * 2 / 2, D2 * 0.8909 * 2 / 2]   # D, Bb, F, C
roots = [73.42, 58.27, 87.31, 65.41]
bar = 4 * beat; tt = 0.0; k = 0
while tt < DUR - 1:
    f = roots[(k // 4) % 4]
    if k % 4 == 0: addm(tt, drone(f, 4 * bar + 2.5, k), 0.05, 0.5); addm(tt, drone(f * 1.5, 4 * bar + 2.5, k + 1), 0.02, 0.4)
    tt += bar; k += 1
# ostinato notes (minor pentatonic over the root), sparse in the hook, fuller from P1, pause at the river swim, lift at the end
scale = [1, 1.1892, 1.3348, 1.4983, 1.7818]
pat = [0, 2, 4, 2, 3, 2, 1, 2]
intensity = lambda x: (0.5 if x < s[1][0] else 1.0) * (0.6 if s[5][0] <= x < s[5][2] else 1.0)
step = beat / 2; tt = 0.6; i = 0
while tt < E - 3:
    if i % 2 == 0 or tt > s[1][0]:
        f = roots[(int(tt / bar) // 4) % 4] * 4 * scale[pat[i % 8]]
        addm(tt, pluck(f, 1.0, i), 0.05 * intensity(tt), 0.3 + 0.4 * ((i % 4) / 3))
    tt += step; i += 1
# frame-drum pulse from P1; doubles in the night chase sections (P4 highway, P6 cattle)
tt = s[1][0]; i = 0
while tt < E - 3:
    dense = (s[4][3] <= tt < s[5][0]) or (s[6][0] <= tt < s[7][0])
    if i % 2 == 0 or dense: addm(tt, drum(i, 80 if i % 4 == 0 else 110), 0.09 if i % 4 == 0 else 0.05, 0.5)
    tt += beat; i += 1
# hopeful lift for the ending (P7): D major shimmer
for j, f in enumerate([293.66, 369.99, 440.0, 587.33]):
    addm(s[7][0] + j * 0.25, drone(f, E - s[7][0] + 1, 40 + j), 0.015, 0.3 + 0.15 * j)
env = np.minimum(1, t_all / 1.2) * np.minimum(1, (DUR - t_all) / 2.0)
mus *= env[:, None]
write('audio/music.wav', mus)

# ---------------- SFX ----------------
fx, put = mixer()
def crickets(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; r = np.random.default_rng(seed); y = np.zeros(n)
    for c in range(5):
        f = r.uniform(3800, 5200); rate = r.uniform(12, 18); ph = r.uniform(0, 6)
        chirp = (np.sin(2 * np.pi * rate * t + ph) > 0.4) * (np.sin(2 * np.pi * r.uniform(0.3, 0.6) * t + ph) > -0.2)
        y += np.sin(2 * np.pi * f * t) * chirp * r.uniform(0.3, 1)
    return (y * 0.2 + 0.05 * bandnoise(n, 200, 1200, seed)) * env_ad(n, 0.8, 0.8)
def birds(dur, seed):
    n = int(SR * dur); r = np.random.default_rng(seed); y = 0.05 * bandnoise(n, 300, 2000, seed)
    for _ in range(int(dur * 1.6)):
        a = r.integers(0, max(1, n - SR)); L = int(SR * r.uniform(0.08, 0.3)); tt = np.arange(L) / SR; f0 = r.uniform(2200, 4200)
        f = f0 * (1 + r.uniform(-0.3, 0.3) * tt / tt[-1] + 0.05 * np.sin(2 * np.pi * r.uniform(20, 40) * tt))
        y[a:a + L] += np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(L, 0.01, 0.05) * r.uniform(0.2, 0.6)
    return y * env_ad(n, 0.6, 0.6)
def water(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR
    return bandnoise(n, 150, 3500, seed) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.25 * t)) * env_ad(n, 0.6, 0.8)
def splash(seed):
    n = int(SR * 1.2); t = np.arange(n) / SR; return bandnoise(n, 300, 6000, seed) * np.exp(-t * 4) * (1 - np.exp(-t * 60))
def murmur(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; r = np.random.default_rng(seed)
    y = bandnoise(n, 180, 1500, seed) * 0.5 * (0.8 + 0.2 * np.sin(2 * np.pi * 0.2 * t))
    for _ in range(int(dur * 3)):
        a = r.integers(0, max(1, n - SR)); L = int(SR * r.uniform(0.2, 0.5)); tt = np.arange(L) / SR
        y[a:a + L] += np.sin(2 * np.pi * r.uniform(110, 240) * tt) * (0.5 + 0.5 * np.sin(2 * np.pi * r.uniform(3, 6) * tt)) * env_ad(L, 0.05, 0.1) * 0.12
    return y * env_ad(n, 0.5, 0.5)
def ping(f=1320):
    n = int(SR * 0.6); t = np.arange(n) / SR; return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2 * t)) * np.exp(-t * 7)
def beep(f=2000, d=0.09):
    n = int(SR * d); t = np.arange(n) / SR; return np.sin(2 * np.pi * f * t) * env_ad(n, 0.005, 0.01)
def whoosh(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 300, 6000, seed) * np.sin(np.pi * t / dur) ** 2
def engine(dur, seed, f0=42):
    n = int(SR * dur); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.03 * np.sin(2 * np.pi * 0.4 * t))) / SR
    y = sum(np.sin(k * ph) / k for k in range(1, 7)) + 0.4 * bandnoise(n, 40, 300, seed)
    return y * env_ad(n, 0.8, 0.8)
def horn(dur=1.1):
    n = int(SR * dur); t = np.arange(n) / SR
    y = sum(np.sign(np.sin(2 * np.pi * f * t)) * 0.3 for f in (330, 415)); return y * env_ad(n, 0.03, 0.15) * 0.5
def creak(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; f = 90 + 50 * np.sin(np.pi * t / dur)
    pulses = (np.sin(2 * np.pi * np.cumsum(f) / SR) > 0.97).astype(float)
    return (np.convolve(pulses, np.exp(-np.arange(400) / 60), 'same') * 0.6 + 0.2 * bandnoise(n, 80, 600, seed)) * env_ad(n, 0.1, 0.3)
def clank(seed):
    n = int(SR * 0.7); t = np.arange(n) / SR; y = np.zeros(n)
    for f, a in [(240, 1), (560, 0.6), (1130, 0.4)]: y += a * np.sin(2 * np.pi * f * t) * np.exp(-t * (8 + f / 200))
    return y + 0.4 * bandnoise(n, 300, 5000, seed) * np.exp(-t * 35)
def click():
    n = int(SR * 0.04); t = np.arange(n) / SR; return bandnoise(n, 1500, 8000, 3) * np.exp(-t * 200)
def thwip(seed):
    n = int(SR * 0.25); t = np.arange(n) / SR; return bandnoise(n, 1500, 7000, seed) * np.exp(-t * 18) * (1 - np.exp(-t * 300))
def step(seed):
    n = int(SR * 0.18); t = np.arange(n) / SR; return bandnoise(n, 100, 1800, seed) * np.exp(-t * 30)
def cowbell(seed):
    n = int(SR * 1.0); t = np.arange(n) / SR; return sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * 5) for f, a in [(540, 1), (845, 0.5), (1290, 0.3)])

# P0 hook: night forest, the tiger walking, river crossing, GPS footsteps on the map
put(0, crickets(s[0][2] + 0.5, 1), 0.22)
put(s[0][1], water(s[0][2] - s[0][1] + 0.6, 2), 0.25); put(s[0][1] + 0.8, splash(3), 0.2)
for k in range(5): put(s[0][2] + 0.4 + k * 0.55, beep(1800 + 80 * k), 0.12)      # GPS ticks along the route
put(s[0][3] - 0.2, whoosh(1.0, 4), 0.25)
# P1 pivot, Tadoba forest by day
put(s[1][0] - 0.3, whoosh(1.2, 5), 0.3)
put(s[1][1], birds(s[2][0] - s[1][1], 6), 0.14)
put(s[1][3] + 0.3, ping(1100), 0.15)                                             # Maharashtra on the map
# P2 village near Rajahmundry, capture, collar, release from the cage
put(s[2][0], murmur(s[2][1] - s[2][0], 7), 0.1); put(s[2][0], birds(s[3][0] - s[2][0], 8), 0.1)
put(s[2][1] + 0.6, thwip(9), 0.35)                                               # tranquilliser dart
put(s[2][2] + 0.5, click(), 0.4); put(s[2][2] + 0.62, click(), 0.3)               # collar buckle
rel = s[2][2] + (s[3][0] - s[2][2]) * 0.5
put(rel - 0.1, clank(10), 0.3); put(rel, creak(1.0, 11), 0.35)                    # cage door opens
# P3 collar sends location by satellite, dot on the map, villagers alerted
for k in range(3): put(s[3][0] + 1.0 + k * 0.35, beep(2400, 0.07), 0.15)
put(s[3][1] + 0.6, ping(1320), 0.2)
put(s[3][2], murmur(s[4][0] - s[3][2], 12), 0.16); put(s[3][2] + 0.4, ping(990), 0.15)
# P4 night walk, map route, highway trucks
put(s[4][0], crickets(s[4][1] - s[4][0] + 0.5, 13), 0.2)
for i in (1, 2): put(s[4][i] + 0.5, ping(1180 + 120 * i), 0.15)
put(s[4][3], engine(s[5][0] - s[4][3], 14), 0.16); put(s[4][3] + 1.2, horn(), 0.18); put(s[4][3], crickets(s[5][0] - s[4][3], 15), 0.1)
# P5 river swim at night, then Amrabad on the map
put(s[5][0], water(s[5][2] - s[5][0] + 0.5, 16), 0.28)
for k in range(4): put(s[5][0] + 1.5 + k * 2.2, splash(17 + k) * 0.5, 0.18)
put(s[5][2] + 0.4, ping(1480), 0.2)
# P6 cattle shed at night, farmer with torch, tying cattle, phone call
put(s[6][0], crickets(E - s[6][0] - 6, 20), 0.18)
for k in range(5): put(s[6][0] + 0.8 + k * 1.7, cowbell(21 + k) * 0.6, 0.06, 0.3 + 0.1 * k)
for k in range(8): put(s[6][1] + 0.5 + k * 0.55, step(30 + k), 0.18)
put(s[6][2] + 0.6, creak(0.8, 40), 0.18)
for k in range(7): put(s[6][3] + 1.6 + k * 0.16, beep(1400 + 150 * (k % 3), 0.08), 0.1)   # dialling
# P7 dawn hill, question marks on the map
put(s[7][0], birds(E - s[7][0], 50), 0.15)
for k in range(3): put(s[7][1] + 0.4 + k * 0.5, ping(880 + 220 * k), 0.12)
# P8 follow card
put(s[8][0] - 0.3, whoosh(1.4, 60), 0.3)
write('audio/sfx.wav', fx)

# ---------------- mix: voice -15 LUFS, music -31, sfx -29, final -14 LUFS ----------------
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', 'audio/voice_full.wav', '-i', 'audio/music.wav', '-i', 'audio/sfx.wav', '-filter_complex',
    '[0:a]aresample=48000,pan=stereo|c0=c0|c1=c0,loudnorm=I=-15:TP=-2:LRA=11[v];[1:a]loudnorm=I=-31:TP=-8[m];[2:a]loudnorm=I=-29:TP=-6[f];'
    '[v][m][f]amix=inputs=3:duration=longest:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]', '-map', '[o]', '-t', f'{DUR:.2f}', 'audio/mix.wav'])
print('ok', round(DUR, 2))
