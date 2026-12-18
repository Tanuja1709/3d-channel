"""Original music bed + synthesized SFX for 016 Ramappa floating bricks. Cue times come from web/beats.json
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


# ---------------- music: D, tanpura-style drone (Sa-Pa), plucked raga line, soft hand drum, strings swell for the ending ----------------
mus, addm = mixer()
BPM = 72; beat = 60 / BPM; bar = 4 * beat
D2 = 73.42
def drone(f, dur, seed, bright=1.0):
    n = int(SR * dur); t = np.arange(n) / SR; y = np.zeros(n)
    for k in range(1, 11): y += np.sin(2 * np.pi * f * k * t * (1 + 0.0006 * k) + seed * k) / k ** (1.3 / bright) * (1 + 0.35 * np.sin(2 * np.pi * (0.05 + 0.04 * k) * t + k))
    return y * env_ad(n, 2.0, 2.5)
def pluck(f, dur=1.4, seed=0):
    n = int(SR * dur); L = max(2, int(SR / f)); b = np.random.default_rng(seed).uniform(-1, 1, L); y = np.zeros(n)
    for i in range(n): y[i] = b[i % L]; b[i % L] = 0.5 * (b[i % L] + b[(i + 1) % L]) * 0.997
    t = np.arange(n) / SR; return y * env_ad(n, 0.002, 0.4) * (1 + 0.3 * np.sin(2 * np.pi * 5 * t) * np.minimum(1, t * 2))  # slight gamaka wobble
def drum(seed, f0=95):
    n = int(SR * 0.6); t = np.arange(n) / SR
    return np.sin(2 * np.pi * (f0 - 30 * t) * t) * np.exp(-t * 9) + 0.15 * bandnoise(n, 400, 3500, seed) * np.exp(-t * 40)
def strings(f, dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; y = np.zeros(n); r = np.random.default_rng(seed)
    for d in (-0.004, 0.0, 0.0045):
        ph = 2 * np.pi * f * (1 + d) * t + 0.002 * np.sin(2 * np.pi * 5.2 * t) * f / 5
        y += sum(np.sin(k * ph) / k ** 1.6 for k in range(1, 7))
    return y * env_ad(n, 3.0, 3.0)
# tanpura: Sa (D) + Pa (A), all through, softer under the war, very soft under the final question
tan_gain = lambda x: 0.05 * (0.6 if s[7][0] <= x < s[8][0] else 1.0) * (0.5 if s[13][0] <= x < s[14][0] else 1.0)
tt = 0.0; k = 0
while tt < DUR - 1:
    addm(tt, drone(D2, 2 * bar + 3, k), tan_gain(tt), 0.5); addm(tt + beat, drone(D2 * 1.5, 2 * bar + 3, k + 50), tan_gain(tt) * 0.5, 0.35)
    tt += 2 * bar; k += 1
# raga-style line (D, Eb, F#, G, A, Bb, C# - a Kirwani/Bhairav colour), sparse in the hook, flowing from the pivot, rests in the war and the question
SC = [1, 1.0595, 1.2599, 1.3348, 1.4983, 1.5874, 1.8877, 2]
PH = [[0, 2, 3, 4, 3, 2, 1, 0], [4, 5, 4, 3, 2, 3, 1, 0], [0, 3, 4, 7, 6, 4, 5, 4], [3, 2, 1, 2, 0, 1, 2, 0]]
def line_on(x):
    if s[7][0] <= x < s[8][0] or s[13][0] <= x < s[14][0]: return 0
    return 0.55 if x < s[1][0] else 1.0
step = beat; tt = 0.8; i = 0
while tt < E - 2:
    g = line_on(tt)
    if g and (i % 2 == 0 or tt > s[1][0]):
        ph = PH[(i // 8) % 4]; f = D2 * 4 * SC[ph[i % 8]]
        addm(tt, pluck(f, 1.6, i), 0.05 * g, 0.35 + 0.3 * ((i % 4) / 3))
    tt += step * (2 if (i % 8) == 7 else 1); i += 1
# soft hand drum from the pivot to the war; war drums (deep, fast) in P7; drum returns gently for UNESCO
tt = s[1][0]; i = 0
while tt < E - 3:
    war = s[7][0] <= tt < s[7][3]
    on = (s[1][0] <= tt < s[7][0]) or war or (s[9][0] <= tt < s[11][0])
    if on and (war or i % 2 == 0): addm(tt, drum(i, 70 if war else (95 if i % 4 == 0 else 125)), (0.14 if war else 0.06), 0.5)
    tt += beat / (2 if war else 1); i += 1
# emotional strings: rise in the ending (P11 to P12), thin out under the question (P13), D major lift on the CTA
for j, f in enumerate([146.83, 220.0, 293.66]): addm(s[11][0] + j * 0.6, strings(f, s[13][0] - s[11][0] + 2, 10 + j), 0.035, 0.3 + 0.2 * j)
for j, f in enumerate([174.61, 261.63, 349.23]): addm(s[12][0] + j * 0.4, strings(f, s[13][0] - s[12][0] + 1.5, 20 + j), 0.03, 0.6 - 0.15 * j)
addm(s[8][0] - 0.5, strings(146.83, s[9][0] - s[8][0] + 2, 30), 0.03, 0.5)   # still standing
for j, f in enumerate([293.66, 369.99, 440.0, 587.33]): addm(s[14][0] - 0.3 + j * 0.2, drone(f, E - s[14][0] + 1.5, 40 + j, 1.4), 0.018, 0.3 + 0.15 * j)
env = np.minimum(1, t_all / 1.0) * np.minimum(1, (DUR - t_all) / 2.0)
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

def plop(seed, f0=420):
    n = int(SR * 0.5); t = np.arange(n) / SR; return np.sin(2 * np.pi * (f0 + 600 * t) * t) * np.exp(-t * 14) * 0.6 + 0.4 * bandnoise(n, 400, 5000, seed) * np.exp(-t * 18)
def glub(seed):
    n = int(SR * 0.12); t = np.arange(n) / SR; return np.sin(2 * np.pi * (500 + 1600 * t) * t) * np.exp(-t * 30)
def rumble(dur, seed, k=1.0):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 25, 160, seed) * env_ad(n, 0.25 * dur, 0.5 * dur) * (0.7 + 0.3 * np.sin(2 * np.pi * 7 * t)) * k
def crack(seed):
    n = int(SR * 1.2); t = np.arange(n) / SR; r = np.random.default_rng(seed); y = np.zeros(n)
    for c in sorted(r.uniform(0, 1.0, 14)): a = int(c * SR); L = 900; y[a:a + L] += bandnoise(L, 800, 7000, seed + a) * np.exp(-np.arange(L) / 120) * r.uniform(0.4, 1)
    return y
def hiss(dur, seed, lo=2000, hi=9000):
    n = int(SR * dur); return bandnoise(n, lo, hi, seed) * env_ad(n, 0.3, 0.4)
def fire(dur, seed):
    n = int(SR * dur); r = np.random.default_rng(seed); y = 0.35 * bandnoise(n, 60, 700, seed)
    for _ in range(int(dur * 18)): a = r.integers(0, n - 400); y[a:a + 400] += bandnoise(400, 1500, 8000, a) * np.exp(-np.arange(400) / 50) * r.uniform(0.2, 1)
    return y * env_ad(n, 0.4, 0.6)
def thud(seed, f0=60):
    n = int(SR * 0.5); t = np.arange(n) / SR; return np.sin(2 * np.pi * (f0 - 20 * t) * t) * np.exp(-t * 10) + 0.3 * bandnoise(n, 80, 900, seed) * np.exp(-t * 25)
def tap(seed):
    n = int(SR * 0.25); t = np.arange(n) / SR; return sum(a * np.sin(2 * np.pi * f * t) for f, a in [(1900, 1), (3100, 0.5), (4700, 0.3)]) * np.exp(-t * 40) + 0.5 * bandnoise(n, 2000, 9000, seed) * np.exp(-t * 80)
def wind(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 150, 1200, seed) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * t + seed)) * env_ad(n, 1.0, 1.0)
def hum(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return (np.sin(2 * np.pi * 100 * t) * 0.4 + np.sin(2 * np.pi * 200 * t) * 0.2 + 0.4 * bandnoise(n, 100, 900, seed)) * env_ad(n, 0.5, 0.6)
def chime(f):
    n = int(SR * 1.6); t = np.arange(n) / SR; return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * (2.5 + m)) for m, a in [(1, 1), (2.76, 0.4), (5.4, 0.2)])
def traffic(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 60, 900, seed) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.1 * t)) * env_ad(n, 1.0, 1.0)
nx = lambda i, k: s[i][k + 1] if k + 1 < len(s[i]) else (s[i + 1][0] if i + 1 < len(s) else E)
# P0 hook: normal brick sinks (splash + bubbles), Ramappa brick plops and floats
put(0, birds(s[1][0], 1), 0.06)
put(s[0][0] + 0.93, splash(2), 0.35); [put(s[0][0] + 1.2 + k * 0.22, glub(3 + k), 0.12) for k in range(8)]
put(s[0][1] + 0.83, plop(4), 0.3); put(s[0][1] + 0.85, splash(5) * 0.4, 0.2)
put(s[0][2] + 0.2, ping(990), 0.12)
# P1 pivot whoosh, temple, map ping, 1213 digging
put(s[1][0] - 0.3, whoosh(1.3, 6), 0.3); put(s[1][0], birds(s[2][0] - s[1][0], 7), 0.12)
put(s[1][1] + 0.3, ping(1320), 0.16); put(s[1][1] + 2.3, whoosh(0.8, 8), 0.15)
put(s[1][2], murmur(s[2][0] - s[1][2], 9), 0.08); [put(s[1][2] + 0.6 + k * 1.1, thud(10 + k, 75), 0.12) for k in range(7)]
# P2 heavy tower: low swell, weight thuds down the walls, crack
put(s[2][0], rumble(s[2][1] - s[2][0] + 0.5, 20, 0.6), 0.35)
put(s[2][1] + 0.8, thud(21, 50), 0.35); put(s[2][1] + 1.9, thud(22, 42), 0.4)
put(s[2][2] + 0.4, crack(23), 0.35)
# P3 clever sculptors: yard ambience, clay, sawdust, kiln fire, burn-out sizzle, sponge pop
put(s[3][0], birds(s[4][0] - s[3][0], 30), 0.08); put(s[3][0], murmur(s[3][2] - s[3][0], 31), 0.06)
[put(s[3][1] + 0.4 + k * 0.7, step(32 + k) * 0.6, 0.12) for k in range(5)]
put(s[3][2] + 0.2, hiss(nx(3, 2) - s[3][2] - 0.3, 33, 1500, 7000), 0.12)
put(s[3][3], fire(2.4, 34), 0.3); put(s[3][3] + 2.0, fire(nx(3, 3) - s[3][3] - 2.0, 35) * 0.6, 0.18); put(s[3][3] + 2.0, hiss(nx(3, 3) - s[3][3] - 2.2, 36, 3000, 9000), 0.06)
put(s[3][4] + 0.2, whoosh(0.6, 37), 0.12)
# P4 lab balance (creak + clunk), floating brick, lake
d4 = s[4][1] - s[4][0]; put(s[4][0] + d4 * 0.33, creak(d4 * 0.3, 40), 0.25); put(s[4][0] + d4 * 0.6, clank(41) * 0.6, 0.18)
put(s[4][1], water(s[4][2] - s[4][1] + 0.4, 42) * 0.5, 0.12); put(s[4][2], water(s[5][0] - s[4][2], 43), 0.18); put(s[4][2], birds(s[5][0] - s[4][2], 44), 0.08)
# P5 foundation: dive down, pouring ingredients, sandbox ping, quake waves fading in the sand
put(s[5][0] - 0.2, whoosh(1.4, 50), 0.25)
dd = (s[5][2] - s[5][1]) / 4.4; [put(s[5][1] + 0.3 + k * dd, hiss(1.2, 51 + k, 700, 5000), 0.14) for k in range(4)]
put(s[5][2] + 0.3, ping(1180), 0.14)
put(s[5][3], rumble(s[6][0] - s[5][3], 55, 1.0), 0.4)
# P6 three quakes
d6 = (s[7][0] - s[6][0]) / 3; [put(s[6][0] + k * d6, rumble(d6 * 0.8, 60 + k, 1.0), 0.55) for k in range(3)]; [put(s[6][0] + k * d6 + 0.2, crack(65 + k) * 0.5, 0.18) for k in range(3)]
# P7 war: night, torches, army murmur, horns, drums (music); stone chips; wind on the ruin; overgrowth
put(s[7][0], crickets(s[7][2] - s[7][0], 70) * 0.5, 0.12); put(s[7][0], fire(s[7][2] - s[7][0], 71) * 0.4, 0.14); put(s[7][0], murmur(s[7][2] - s[7][0], 72), 0.18)
put(s[7][1] + 0.3, horn(1.6), 0.12); put(s[7][1] + 2.6, horn(1.2), 0.08)
[put(s[7][2] + 0.1 + k * 0.4 + (k % 3) * 0.07, tap(75 + k), 0.16) for k in range(int((s[7][3] - s[7][2]) / 0.4))]
put(s[7][3], wind(s[8][0] - s[7][3], 80), 0.18); put(s[7][4], birds(s[8][0] - s[7][4], 81), 0.1)
# P8 still standing, P9 UNESCO visitors, map, tower tiers
put(s[8][0], birds(s[9][1] - s[8][0], 90), 0.1); put(s[9][0], murmur(s[9][1] - s[9][0], 91), 0.12)
put(s[9][1] + 0.3, ping(1320), 0.16)
[put(s[9][2] + 0.2 + k * 0.35, chime(660 * (1 + 0.125 * k)), 0.05) for k in range(9)]
# P10 sculptor at night: crickets, mallet on chisel (in step with the animation)
put(s[10][0], birds(s[10][1] - s[10][0], 95), 0.08); put(s[10][1], crickets(s[11][0] - s[10][1], 96), 0.12)
tt = s[10][1]; k = 0
while tt < s[11][0]:
    put(tt, tap(100 + k), 0.2); tt += np.pi / 4.5; k += 1
put(s[10][2] + 0.1, chime(880), 0.08)
# P11 factory hum and conveyor, then hands (quiet), then kiln fire
put(s[11][0], hum(s[11][1] - s[11][0] + 0.3, 110), 0.16); [put(s[11][0] + 0.3 + k * 0.5, click(), 0.12) for k in range(int((s[11][1] - s[11][0]) / 0.5))]
put(s[11][2], fire(s[12][0] - s[11][2], 111), 0.25)
# P12 kings gone (dust sweep), kingdoms gone (crumble), bricks still carry (wind)
put(s[12][0] + 0.4, whoosh(1.6, 120), 0.2); put(s[12][1] + 0.5, rumble(1.6, 121, 0.8), 0.3); put(s[12][1] + 0.6, crack(122) * 0.5, 0.15)
put(s[12][2], wind(s[13][0] - s[12][2], 123), 0.12)
# P13 modern flats: faint traffic; P14 follow card
put(s[13][0], traffic(s[14][0] - s[13][0], 130), 0.08)
put(s[14][0] - 0.3, whoosh(1.4, 140), 0.25)
write('audio/sfx.wav', fx)

# ---------------- mix: voice -15 LUFS, music -31, sfx -29, final -14 LUFS ----------------
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', 'audio/voice_full.wav', '-i', 'audio/music.wav', '-i', 'audio/sfx.wav', '-filter_complex',
    '[0:a]aresample=48000,pan=stereo|c0=c0|c1=c0,loudnorm=I=-15:TP=-2:LRA=11[v];[1:a]loudnorm=I=-31:TP=-8[m];[2:a]loudnorm=I=-29:TP=-6[f];'
    '[v][m][f]amix=inputs=3:duration=longest:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]', '-map', '[o]', '-t', f'{DUR:.2f}', 'audio/mix.wav'])
print('ok', round(DUR, 2))
