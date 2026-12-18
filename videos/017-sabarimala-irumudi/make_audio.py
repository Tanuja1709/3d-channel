"""Synthesized SFX (no music bed: the user found background music noisy) for 017 Sabarimala Irumudi. Cue times come from web/beats.json
(sentence starts per paragraph). Writes audio/music.wav, audio/sfx.wav and audio/mix.wav."""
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

# ---------------- music: D tanpura drone, soft plucked line in Mohanam (D E F# A B), mridangam-like hand drum, temple bells, strings for the meaning ----------------
mus, addm = mixer()
BPM = 76; beat = 60 / BPM; bar = 4 * beat
D2 = 73.42
nx = lambda i, k: s[i][k + 1] if k + 1 < len(s[i]) else (s[i + 1][0] if i + 1 < len(s) else E)
hookMid = s[0][0] + (nx(0, 0) - s[0][0]) * 0.55
climbEnd = s[4][1] + (nx(4, 1) - s[4][1]) * 0.55
def bell(f, dur=4.0, seed=0):
    n = int(SR * dur); t = np.arange(n) / SR; y = np.zeros(n)
    for k, (m, d) in enumerate([(1, 1.2), (2.0, 1.6), (2.76, 2.2), (5.4, 3.5), (8.9, 5)]): y += np.sin(2 * np.pi * f * m * t + seed + k) * np.exp(-t * d) / (k + 1)
    return y * np.minimum(1, t / 0.003)
tan_gain = lambda x: 0.05 * (0.7 if x < s[1][0] else 1.0)
tt = 0.0; k = 0
while tt < DUR - 1:
    addm(tt, drone(D2, 2 * bar + 3, k), tan_gain(tt), 0.5); addm(tt + beat, drone(D2 * 1.5, 2 * bar + 3, k + 50), tan_gain(tt) * 0.5, 0.35)
    tt += 2 * bar; k += 1
SC = [1, 1.1225, 1.2599, 1.4983, 1.6818, 2, 2.245]
PH = [[0, 1, 2, 3, 2, 1, 0, 1], [2, 3, 4, 5, 4, 3, 2, 3], [5, 4, 3, 2, 3, 2, 1, 0], [0, 2, 3, 4, 3, 2, 1, 0]]
def line_on(x):
    if s[6][0] <= x < s[7][0]: return 0.5          # belief lines: let the strings carry
    return 0.5 if x < s[1][0] else 1.0
tt = 0.6; i = 0
while tt < E - 2:
    g = line_on(tt)
    if g and (i % 2 == 0 or tt > s[1][0]):
        ph = PH[(i // 8) % 4]; f = D2 * 4 * SC[ph[i % 8]]
        addm(tt, pluck(f, 1.6, i), 0.045 * g, 0.35 + 0.3 * ((i % 4) / 3))
    tt += beat * (2 if (i % 8) == 7 else 1); i += 1
# hand drum from the pivot, resting under the belief and Tat Tvam Asi, back for the journey; low hits on the hook
tt = s[1][0]; i = 0
while tt < s[11][0]:
    on = (s[1][0] <= tt < s[6][0]) or (s[7][0] <= tt < s[8][0]) or (s[9][0] <= tt < s[11][0])
    if on and i % 2 == 0: addm(tt, drum(i, 95 if i % 4 == 0 else 130), 0.05, 0.5)
    if on and i % 4 == 3: addm(tt + beat / 2, drum(i + 500, 160), 0.025, 0.6)
    tt += beat; i += 1
for x in (s[0][0] + 3.2, hookMid, s[0][1]): addm(x, drum(900 + int(x), 62), 0.16, 0.5)
# strings: under the soul/body meaning, Tat Tvam Asi, and the chant; D major lift on the CTA
for j, f in enumerate([146.83, 220.0, 293.66]): addm(s[6][0] + j * 0.5, strings(f, s[7][0] - s[6][0] + 2, 10 + j), 0.035, 0.3 + 0.2 * j)
for j, f in enumerate([146.83, 185.0, 220.0]): addm(s[8][0] + j * 0.4, strings(f, s[9][0] - s[8][0] + 1.5, 20 + j), 0.032, 0.6 - 0.15 * j)
for j, f in enumerate([146.83, 220.0, 293.66, 369.99]): addm(s[9][1] + j * 0.3, strings(f, E - s[9][1] + 1, 30 + j), 0.03, 0.3 + 0.15 * j)
# temple bells: pivot, Neyyabhishekam, Tat Tvam Asi, chant
for x, f in [(s[1][0], 587.3), (s[4][2], 523.3), (s[8][1], 587.3), (s[10][0], 440.0), (s[10][0] + 0.9, 587.3)]: addm(x, bell(f, 4.5, int(x)), 0.06, 0.55)
env = np.minimum(1, t_all / 1.0) * np.minimum(1, (DUR - t_all) / 2.0)
mus *= env[:, None]
# music bed is built but not used in the mix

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

def rustle(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 1500, 7000, seed) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 3.3 * t))) * env_ad(n, 0.1, 0.3)
def pour(dur, seed, lo=300, hi=3000):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, lo, hi, seed) * (0.8 + 0.2 * np.sin(2 * np.pi * 7 * t)) * env_ad(n, 0.15, 0.4)
def steps(t0, t1, seed, rate=0.42, g=0.12):
    x = t0; k = 0
    while x < t1: put(x, step(seed + k), g); x += rate; k += 1
# P0 hook: temple crowd, the stop (thud + X), feet on the steps
put(s[0][0] + 3.2, thud(2, 70), 0.3)
steps(hookMid + 0.3, nx(0, 0), 3); steps(s[0][1] + 0.2, nx(0, 1), 4, 0.5, 0.1)
put(s[0][2] + 0.2, ping(990), 0.12)
# P1 pivot + studio: whoosh, cloth, the knot
put(s[1][0] - 0.3, whoosh(1.3, 6), 0.3)
put(s[1][1] + 0.1, rustle(0.8, 8), 0.12); put(s[1][3] + 0.4, rustle(1.6, 9), 0.16); put(s[1][3] + 2.0, thwip(10), 0.18)
# P2 the two parts glow, forest trail, camp fire + item pops
put(s[2][1] + 0.3, chime(1175), 0.1); put(s[2][3] + 0.3, chime(880), 0.1)
steps(s[2][5] + 0.2, s[2][6], 21, 0.45, 0.08)
put(s[2][6], fire(2.5, 22) * 0.5, 0.1); [put(s[2][6] + 0.8 + j * 0.6, plop(23 + j, 700), 0.12) for j in range(3)]
# P3 the coconut: rise, water out, hot ghee in, label chime, Guru's room lamp
put(s[3][0] + 0.3, whoosh(0.9, 30), 0.12)
put(s[3][2] + 0.4, pour(nx(3, 2) - s[3][2] - 0.6, 31, 600, 5000), 0.12)
put(s[3][3] + 0.3, pour(nx(3, 3) - s[3][3] - 0.5, 32, 200, 1600), 0.14)
put(s[3][4] + 0.2, chime(1175), 0.1)
put(s[3][5] + 1.0, rustle(1.8, 34), 0.12)
# P4 climb + crack, abhishekam pour, prasadam
put(s[4][0] + 0.2, ping(990), 0.1)
steps(s[4][1] + 0.2, climbEnd, 40, 0.38, 0.12); put(climbEnd + (nx(4, 1) - climbEnd) * 0.15, crack(41), 0.3)
put(climbEnd + (nx(4, 1) - climbEnd) * 0.5, pour(1.6, 42, 200, 1600), 0.12)
put(s[4][2] + 0.6, pour(nx(4, 3) - s[4][2] - 0.8, 44, 200, 1400), 0.1)
put(s[4][4] + 0.3, chime(1318), 0.08)
# P5 the Aazhi: big fire, the throw, the night fire
put(s[5][1], fire(s[6][0] - s[5][1], 50), 0.16)
put(s[5][2] + (nx(5, 2) - s[5][2]) * 0.35, whoosh(0.8, 52), 0.2); put(s[5][2] + (nx(5, 2) - s[5][2]) * 0.85, thud(53, 80), 0.22)
# P6 soul rises (soft whoosh up), shell falls into the fire
mid6 = s[6][2] + (nx(6, 2) - s[6][2]) * 0.5
put(s[6][2] + 0.2, whoosh(1.8, 60), 0.12); put(mid6, fire(nx(6, 2) - mid6, 61), 0.22); put(mid6 + (nx(6, 2) - mid6) * 0.9, thud(62, 70), 0.15)
# P7 day counter ticks, then the climb
d7 = (nx(7, 1) - s[7][1]) * 0.38 / 41; [put(s[7][1] + 0.1 + j * d7, tap(70 + j), 0.07) for j in range(41)]
steps(s[7][1] + (nx(7, 1) - s[7][1]) * 0.45, nx(7, 1), 71, 0.38, 0.12)
# P8 Tat Tvam Asi, the greeting crowd
put(s[8][1] + 0.1, chime(1760), 0.06)
# P9 the journey: forest, feet, wind as the camera rises
steps(s[9][0] + 0.2, s[9][1], 91, 0.45, 0.08)
# P10 chant: crowd at the shrine; P11 follow card
put(s[11][0] - 0.3, whoosh(1.4, 110), 0.25)
for x, f in [(s[4][2], 523.3), (s[8][1], 587.3), (s[10][0], 440.0), (s[10][0] + 0.9, 587.3)]: put(x, bell(f, 4.5, int(x)), 0.12)
write('audio/sfx.wav', fx)

# ---------------- mix: voice -15 LUFS, sfx -32 (no music), final -14 LUFS ----------------
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', 'audio/voice_full.wav', '-i', 'audio/sfx.wav', '-filter_complex',
    '[0:a]aresample=48000,pan=stereo|c0=c0|c1=c0,loudnorm=I=-15:TP=-2:LRA=11[v];[1:a]loudnorm=I=-32:TP=-8[f];'
    '[v][f]amix=inputs=2:duration=longest:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]', '-map', '[o]', '-t', f'{DUR:.2f}', 'audio/mix.wav'])
print('ok', round(DUR, 2))

