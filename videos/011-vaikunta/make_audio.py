"""Original music bed + synthesized SFX for 011 Vaikunta Ekadasi. Cue times come from web/beats.json (sentence starts per paragraph)."""
import json, numpy as np, wave
SR = 48000
B = json.load(open('web/beats.json')); s = B['s']; DUR = B['end'] + 0.4
N = int(SR * DUR); t_all = np.arange(N) / SR

def write(path, x):
    x = x / (np.max(np.abs(x)) * 1.05)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
def bandnoise(n, lo, hi, seed=0):
    r = np.random.default_rng(seed); X = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(X, n); return y / (np.max(np.abs(y)) + 1e-9)
def env_ad(n, a, d):
    t = np.arange(n) / SR; dur = n / SR; return np.clip(np.minimum(t / a, (dur - t) / d), 0, 1)

# ---------------- music: tanpura drone + soft flute in raga Mohanam (D E F# A B) ----------------
mus = np.zeros((N, 2))
def addm(at, y, g, pan=0.5):
    a = int(at * SR); e = min(N, a + len(y));
    if e <= a: return
    mus[a:e, 0] += y[:e - a] * g * (1 - pan) * 2; mus[a:e, 1] += y[:e - a] * g * pan * 2
def tanpura(f0, dur=3.2):
    t = np.arange(int(SR * dur)) / SR; y = np.zeros_like(t)
    for k in range(1, 14):  # bright jawari partials that bloom then fade
        a = (1 / k ** 0.8) * (0.6 + 0.4 * np.sin(np.pi * np.clip(t * (0.6 + k * 0.08), 0, 1)))
        y += a * np.sin(2 * np.pi * f0 * k * t * (1 + 0.0004 * k)) * np.exp(-t * (0.5 + 0.05 * k))
    return y * (1 - np.exp(-t * 80)) * env_ad(len(t), 0.01, 0.6)
D = 146.83
cycle = [D * 0.75, D, D, D / 2]   # Pa Sa Sa Sa(low)
tt = 0.0; k = 0
while tt < DUR - 1:
    addm(tt, tanpura(cycle[k % 4]), 0.05, 0.35 + 0.3 * (k % 2)); tt += 0.8; k += 1
ratio = {'S': 1, 'R': 9 / 8, 'G': 5 / 4, 'P': 3 / 2, 'D': 5 / 3, 'S2': 2, 'R2': 9 / 4}
def flute(f, dur):
    n = int(SR * dur); t = np.arange(n) / SR; vib = 1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / 0.4, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * 2 * vib) / SR
    y = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph) + 0.06 * bandnoise(n, 1500, 6000, int(f)) * np.sin(ph) ** 2
    return y * env_ad(n, 0.12, 0.35)
phrases = [[('G', 1), ('P', 1), ('D', 2), ('P', 1), ('G', 1), ('R', 2)], [('S', 1), ('R', 1), ('G', 2), ('P', 2), ('G', 2)],
           [('D', 1), ('S2', 1), ('D', 1), ('P', 1), ('G', 2), ('R', 2)], [('G', 1), ('R', 1), ('S', 4), ('S', 2)]]
tt = 1.2; q = 0.6; pi = 0
while tt < DUR - 4:
    for sw, L in phrases[pi % 4]:
        addm(tt, flute(D * ratio[sw], L * q * 1.1), 0.05, 0.55); tt += L * q
    tt += 2.4; pi += 1
def bell(f0=520, dur=4.0, seed=0):
    n = int(SR * dur); t = np.arange(n) / SR
    y = sum(a * np.sin(2 * np.pi * f0 * m * t) * np.exp(-t * d) for m, a, d in [(1, 1, 0.9), (2.76, 0.6, 1.6), (5.4, 0.35, 2.6), (8.9, 0.2, 4)])
    return y + 0.3 * bandnoise(n, 2000, 8000, seed) * np.exp(-t * 40)
for k, at in enumerate(np.arange(0.3, DUR - 3, 9.6)): addm(at, bell(620, 4, k), 0.035, 0.7)
env = np.minimum(1, t_all / 1.0) * np.minimum(1, (DUR - t_all) / 1.8)
# gentle swell at the darshan moment (para 8)
sw = 1 + 0.6 * np.exp(-((t_all - (s[8][0] + 4)) / 4.5) ** 2)
mus *= (env * sw)[:, None]
write('audio/music.wav', mus)

# ---------------- sfx ----------------
fx = np.zeros((N, 2))
def put(at, y, g=1.0, pan=0.5):
    a = int(at * SR); e = min(N, a + len(y));
    if e <= a: return
    fx[a:e, 0] += y[:e - a] * g * (1 - pan) * 2; fx[a:e, 1] += y[:e - a] * g * pan * 2
def murmur(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; r = np.random.default_rng(seed)
    y = bandnoise(n, 180, 1800, seed) * 0.6 * (0.8 + 0.2 * np.sin(2 * np.pi * 0.17 * t))
    for _ in range(int(dur * 3)):  # vowel-ish voices in the crowd
        a = r.integers(0, max(1, n - SR)); L = int(SR * r.uniform(0.2, 0.6)); f = r.uniform(110, 260); tt = np.arange(L) / SR
        v = np.sin(2 * np.pi * f * tt) * (0.5 + 0.5 * np.sin(2 * np.pi * r.uniform(3, 6) * tt)) * env_ad(L, 0.05, 0.1)
        y[a:a + L] += v * 0.12 * (bandnoise(L, 300, 1200, int(a)) * 0.5 + 0.5)
    return y * env_ad(n, 0.6, 0.6)
def creak(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; f = 70 + 40 * np.sin(np.pi * t / dur)
    pulses = (np.sin(2 * np.pi * np.cumsum(f) / SR) > 0.97).astype(float)
    return (np.convolve(pulses, np.exp(-np.arange(400) / 60), 'same') * 0.6 + 0.3 * bandnoise(n, 60, 400, seed)) * env_ad(n, 0.2, 0.5)
def clank(seed, g=1):
    n = int(SR * 0.8); t = np.arange(n) / SR; y = np.zeros(n)
    for f, a in [(220, 1), (517, 0.6), (1043, 0.4), (1580, 0.25)]: y += a * np.sin(2 * np.pi * f * t) * np.exp(-t * (7 + f / 200))
    return (y + 0.5 * bandnoise(n, 300, 5000, seed) * np.exp(-t * 35)) * g
def slide(dur, seed):
    n = int(SR * dur); return bandnoise(n, 400, 3500, seed) * env_ad(n, 0.05, 0.1) * 0.6
def chime():
    n = int(SR * 1.4); t = np.arange(n) / SR; return sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * 3) for f, a in [(988, 1), (1319, 0.6), (1976, 0.3)])
def thud(seed):
    n = int(SR * 0.9); t = np.arange(n) / SR; return np.sin(2 * np.pi * (80 - 40 * t) * t) * np.exp(-t * 6) + 0.3 * bandnoise(n, 80, 1500, seed) * np.exp(-t * 14)
def tick():
    n = int(SR * 0.05); t = np.arange(n) / SR; return np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 160)
def drum(seed):
    n = int(SR * 0.6); t = np.arange(n) / SR; return np.sin(2 * np.pi * (140 - 60 * t) * t) * np.exp(-t * 9) + 0.25 * bandnoise(n, 200, 3000, seed) * np.exp(-t * 30)
def water(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 200, 4000, seed) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.3 * t)) * env_ad(n, 0.4, 0.5)
def splash(seed):
    n = int(SR * 1.5); t = np.arange(n) / SR; return bandnoise(n, 300, 7000, seed) * np.exp(-t * 3) * (1 - np.exp(-t * 60))
def coins(seed):
    r = np.random.default_rng(seed); n = int(SR * 1.4); y = np.zeros(n)
    for _ in range(18):
        a = r.integers(0, n - int(SR * 0.3)); L = int(SR * 0.25); t = np.arange(L) / SR; f = r.uniform(2500, 5200)
        y[a:a + L] += np.sin(2 * np.pi * f * t) * np.exp(-t * 25) * r.uniform(0.3, 1)
    return y
def whoosh(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 300, 6000, seed) * np.sin(np.pi * t / dur) ** 2
def shimmer(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; r = np.random.default_rng(seed); y = np.zeros(n)
    for _ in range(int(dur * 8)):
        a = r.integers(0, n - SR // 2); L = SR // 2; tt = np.arange(L) / SR; y[a:a + L] += np.sin(2 * np.pi * r.uniform(2000, 4500) * tt) * np.exp(-tt * 9) * 0.3
    return y * env_ad(n, 0.5, 0.8)

E = B['end']
# P0 hook: door opens, temple bell, crowd beyond
put(s[0][0] + 1.2, creak(2.6, 1), 0.35)
put(s[0][0] + 0.2, bell(520, 5, 2), 0.25)
put(s[0][1], murmur(s[1][0] - s[0][1] + 2, 3), 0.18)
# P1 temple + mukkoti lights
put(s[1][1], murmur(s[1][4] - s[1][1], 4), 0.12)
put(s[1][4], shimmer(s[1][5] - s[1][4], 5), 0.18)
for k in range(10): put(s[1][5] + 0.6 + k * 0.18, tick(), 0.25)          # calendar tiles
# P2 token / no tickets / gate
put(s[2][0] + 1.5, chime(), 0.25)                                         # token result on phone
put(s[2][1] + 1.3, thud(6), 0.4)                                          # red X on the ticket
put(s[2][2] + 0.4, clank(7), 0.3)                                         # guard at the gate
# P3 chariot (drums + bells) and chakrasnanam
for k in range(int((s[3][1] - s[3][0]) / 0.45)): put(s[3][0] + k * 0.45, drum(8 + k), 0.2 if k % 2 else 0.3, 0.4 + 0.2 * (k % 2))
put(s[3][0], murmur(s[3][1] - s[3][0], 9), 0.16)
put(s[3][1], water(s[4][0] - s[3][1], 10), 0.22)
put(s[3][1] + 1.6, splash(11), 0.3)
# P4 free darshan / long wait / compartments full
put(s[4][0] + 0.3, chime(), 0.2)
for k in range(int((s[4][3] - s[4][2]) / 0.5)): put(s[4][2] + k * 0.5, tick(), 0.18)   # clock ticking through 20-24 hours
put(s[4][3] + 0.6, clank(12), 0.3)
put(s[4][1], murmur(s[5][0] - s[4][1], 13), 0.1)
# P5 queue complex: gates close, open
put(s[5][0], murmur(s[6][2] - s[5][0], 14), 0.12)
put(s[5][2] + 0.7, slide(0.8, 15), 0.3); put(s[5][2] + 1.5, clank(16), 0.35)
put(s[5][3] + 0.5, slide(0.9, 17), 0.3); put(s[5][3] + 0.3, clank(18, 0.6), 0.2)
# P6 people waiting, Govinda: crowd swells
put(s[6][1], murmur(s[7][0] - s[6][1], 19), 0.2)
put(s[6][2] + 0.2, bell(560, 4, 20), 0.25)
# P7 stats: count ticks, coins, laddus, rice
for i in range(5):
    a = s[7][i]
    for k in range(14): put(a + 0.3 + k * 0.08, tick(), 0.12)
put(s[7][2] + 0.6, coins(21), 0.3)
for k in range(6): put(s[7][3] + 0.4 + k * 0.22, thud(22 + k) * 0.4, 0.2)
# P8 darshan moment
put(s[8][0] + 0.4, bell(480, 6, 30), 0.3)
put(s[8][1], shimmer(3.5, 31), 0.22)
# P9 tips: bag items drop, phone tap
for k in range(3): put(s[9][1] + 0.5 + k * 0.9, thud(40 + k) * 0.5, 0.25)
put(s[9][3] + 0.4, chime(), 0.15)
# P10 local temple
put(s[10][0] + 0.2, bell(660, 5, 50), 0.3)
put(s[10][1], murmur(s[11][0] - s[10][1], 51), 0.12)
# P11 follow card
put(s[11][0] - 0.3, whoosh(1.4, 60), 0.35)
write('audio/sfx.wav', fx)
print('ok', DUR)
