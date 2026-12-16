"""Original music bed (light curious pluck loop) + synthesized SFX for 008 pressure cooker."""
import numpy as np, wave
SR = 48000; DUR = 109.6
N = int(SR * DUR); t_all = np.arange(N) / SR
rng = np.random.default_rng(1)

def write(path, x):
    x = x / (np.max(np.abs(x)) * 1.05)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())

def lowpass(x, a):  # one-pole
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc += a * (x[i] - acc); y[i] = acc
    return y
def bandnoise(n, lo, hi, seed=0):
    r = np.random.default_rng(seed); X = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(X, n); return y / np.max(np.abs(y))

# ---------------- music ----------------
mus = np.zeros((N, 2))
def pluck(f0, dur=0.9, seed=0):
    t = np.arange(int(SR * dur)) / SR; y = np.zeros_like(t)
    for k, a in [(1, 1), (2, 0.35), (3, 0.18), (4, 0.08)]:
        y += a * np.exp(-t * (5 + 3 * k)) * np.sin(2 * np.pi * f0 * k * t)
    return y * (1 - np.exp(-t * 300))
scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3]  # C major pentatonic
pattern = [0, 2, 4, 3, 2, 4, 5, 4, 0, 2, 3, 2, 1, 2, 4, 2]
bpm = 104; step = 60 / bpm / 2; i = 0; tt = 0.3
while tt < DUR - 1.5:
    n = pluck(scale[pattern[i % 16]] * (0.5 if i % 32 >= 16 else 1), seed=i); s = int(tt * SR); e = min(N, s + len(n))
    pan = 0.35 + 0.3 * ((i * 7) % 5) / 4
    mus[s:e, 0] += n[:e - s] * 0.16 * pan; mus[s:e, 1] += n[:e - s] * 0.16 * (1 - pan)
    if i % 4 == 0:  # bass
        b = pluck(scale[[0, 0, 3, 4][(i // 16) % 4]] / 4, dur=1.4); e2 = min(N, s + len(b)); mus[s:e2] += (b[:e2 - s] * 0.22)[:, None]
    if i % 2 == 1:  # soft shaker
        sh = bandnoise(int(SR * 0.06), 5000, 11000, i) * np.exp(-np.arange(int(SR * 0.06)) / SR * 60) * 0.03; e3 = min(N, s + len(sh)); mus[s:e3] += sh[:e3 - s, None]
    tt += step; i += 1
env = np.minimum(1, t_all / 1.0) * np.minimum(1, (DUR - t_all) / 2.0)
# duck music a little under the boom moment for drama
env *= 1 - 0.7 * np.exp(-((t_all - 48.3) / 1.2) ** 2)
mus *= env[:, None]
write('audio/music.wav', mus)

# ---------------- sfx ----------------
fx = np.zeros((N, 2))
def put(at, y, g=1.0, pan=0.5):
    s = int(at * SR); e = min(N, s + len(y)); fx[s:e, 0] += y[:e - s] * g * (1 - pan) * 2 ** 0.5 * 0.7; fx[s:e, 1] += y[:e - s] * g * pan * 2 ** 0.5 * 0.7
def whistle(dur=0.9, seed=0):
    n = int(SR * dur); t = np.arange(n) / SR
    env = np.minimum(1, t / 0.06) * np.minimum(1, (dur - t) / 0.25)
    hiss = bandnoise(n, 1500, 9000, seed) * 0.55
    f = 2350 + 160 * np.sin(2 * np.pi * 7 * t) + 120 * t / dur
    tone = 0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.2 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR)
    rattle = 0.25 * (np.sin(2 * np.pi * 38 * t) > 0.6) * bandnoise(n, 300, 2000, seed + 5)
    return env * (hiss + tone + rattle)
def click():
    n = int(SR * 0.08); t = np.arange(n) / SR; return bandnoise(n, 1500, 8000, 3) * np.exp(-t * 90)
def ignite():
    n = int(SR * 0.9); t = np.arange(n) / SR; return bandnoise(n, 80, 900, 4) * np.minimum(1, t / 0.05) * np.exp(-t * 3) * 0.8
def boom():
    n = int(SR * 2.4); t = np.arange(n) / SR
    low = np.sin(2 * np.pi * (55 - 20 * t) * t) * np.exp(-t * 2.5)
    return 0.9 * low + 0.7 * bandnoise(n, 200, 6000, 8) * np.exp(-t * 2.2)
def hiss(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 2500, 10000, seed) * np.minimum(1, t / 0.05) * np.minimum(1, (dur - t) / 0.4)
def boil(dur, seed):
    n = int(SR * dur); y = np.zeros(n); r = np.random.default_rng(seed)
    for k in range(int(dur * 26)):
        s = r.integers(0, n - 4000); f = r.uniform(300, 900); tt = np.arange(3000) / SR
        y[s:s + 3000] += np.sin(2 * np.pi * f * (1 + 2 * tt) * tt) * np.exp(-tt * 60) * r.uniform(0.3, 1)
    t = np.arange(n) / SR; return y / np.max(np.abs(y)) * np.minimum(1, t / 1.5) * np.minimum(1, (dur - t) / 0.5)

for w in [2.35, 3.15, 3.95, 63.0, 64.5, 100.4, 101.5, 102.6]: put(w, whistle(0.9, int(w * 10)), 0.55, 0.55)
put(59.6, whistle(3.0, 5), 0.5, 0.55)
for c in [1.15, 4.55, 14.5, 103.45]: put(c, click(), 0.35, 0.45)
for c in [1.2, 14.55]: put(c, ignite(), 0.3, 0.45)
put(47.9, boom(), 0.9)
put(83.2, hiss(1.7, 11), 0.35, 0.6); put(91.5, hiss(3.4, 12), 0.35, 0.4)
put(16.4, boil(9.4, 13), 0.22)
put(33.4, boil(14.0, 14), 0.12)
write('audio/sfx.wav', fx)
print('ok')
