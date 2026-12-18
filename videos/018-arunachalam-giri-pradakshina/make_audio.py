"""Synthesized quiet SFX for 018 Arunachalam giri pradakshina (no music bed: the user finds music noisy).
Cue times come from web/beats.json (sentence starts per paragraph). Writes audio/sfx.wav and audio/mix.wav.
Run from the video folder: python make_audio.py"""
import json, subprocess, numpy as np, wave
SR = 48000
B = json.load(open('web/beats.json')); s = B['s']; E = B['end']; DUR = E + 0.4
N = int(SR * DUR)

def write(path, x):
    x = x / (np.max(np.abs(x)) * 1.05)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
def bandnoise(n, lo, hi, seed=0):
    r = np.random.default_rng(seed); X = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(X, n); return y / (np.max(np.abs(y)) + 1e-9)
def env_ad(n, a, d):
    t = np.arange(n) / SR; dur = n / SR; return np.clip(np.minimum(t / max(a, 1e-3), (dur - t) / max(d, 1e-3)), 0, 1)
fx = np.zeros((N, 2))
def put(at, y, g=1.0, pan=0.5):
    a = int(at * SR); e = min(N, a + len(y))
    if e <= a or a < 0: return
    fx[a:e, 0] += y[:e - a] * g * (1 - pan) * 2; fx[a:e, 1] += y[:e - a] * g * pan * 2
nx = lambda i, k: s[i][k + 1] if k + 1 < len(s[i]) else (s[i + 1][0] if i + 1 < len(s) else E)

def wind(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 150, 1200, seed) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * t + seed)) * env_ad(n, 1.0, 1.0)
def whoosh(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 300, 6000, seed) * np.sin(np.pi * t / dur) ** 2
def step(seed):
    n = int(SR * 0.18); t = np.arange(n) / SR; return bandnoise(n, 100, 1800, seed) * np.exp(-t * 30)
def steps(t0, t1, seed, rate=0.45, g=0.1):
    x = t0; k = 0
    while x < t1: put(x, step(seed + k), g, 0.45 + 0.1 * (k % 2)); x += rate; k += 1
def fire(dur, seed):
    n = int(SR * dur); r = np.random.default_rng(seed); y = 0.35 * bandnoise(n, 60, 700, seed)
    for _ in range(int(dur * 18)): a = r.integers(0, n - 400); y[a:a + 400] += bandnoise(400, 1500, 8000, a) * np.exp(-np.arange(400) / 50) * r.uniform(0.2, 1)
    return y * env_ad(n, 0.4, 0.8)
def rumble(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; return bandnoise(n, 25, 160, seed) * env_ad(n, 0.05 * dur, 0.6 * dur)
def thud(seed, f0=60):
    n = int(SR * 0.5); t = np.arange(n) / SR; return np.sin(2 * np.pi * (f0 - 20 * t) * t) * np.exp(-t * 10) + 0.3 * bandnoise(n, 80, 900, seed) * np.exp(-t * 25)
def flap(seed):
    n = int(SR * 0.22); t = np.arange(n) / SR; return bandnoise(n, 200, 2500, seed) * np.sin(np.pi * t / 0.22) ** 3
def bell(f, dur=4.0, seed=0):
    n = int(SR * dur); t = np.arange(n) / SR; y = np.zeros(n)
    for k, (m, d) in enumerate([(1, 1.2), (2.0, 1.6), (2.76, 2.2), (5.4, 3.5), (8.9, 5)]): y += np.sin(2 * np.pi * f * m * t + seed + k) * np.exp(-t * d) / (k + 1)
    return y * np.minimum(1, t / 0.003)
def chime(f):
    n = int(SR * 1.6); t = np.arange(n) / SR; return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * (2.5 + m)) for m, a in [(1, 1), (2.76, 0.4), (5.4, 0.2)])
def birds(dur, seed):
    n = int(SR * dur); r = np.random.default_rng(seed); y = 0.04 * bandnoise(n, 300, 2000, seed)
    for _ in range(int(dur * 1.2)):
        a = r.integers(0, max(1, n - SR)); L = int(SR * r.uniform(0.08, 0.3)); tt = np.arange(L) / SR; f0 = r.uniform(2200, 4200)
        f = f0 * (1 + r.uniform(-0.3, 0.3) * tt / tt[-1] + 0.05 * np.sin(2 * np.pi * r.uniform(20, 40) * tt))
        y[a:a + L] += np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(L, 0.01, 0.05) * r.uniform(0.2, 0.6)
    return y * env_ad(n, 0.6, 0.6)
def crickets(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; r = np.random.default_rng(seed); y = np.zeros(n)
    for c in range(5):
        f = r.uniform(3800, 5200); rate = r.uniform(12, 18); ph = r.uniform(0, 6)
        chirp = (np.sin(2 * np.pi * rate * t + ph) > 0.4) * (np.sin(2 * np.pi * r.uniform(0.3, 0.6) * t + ph) > -0.2)
        y += np.sin(2 * np.pi * f * t) * chirp * r.uniform(0.3, 1)
    return (y * 0.2 + 0.05 * bandnoise(n, 200, 1200, seed)) * env_ad(n, 0.8, 0.8)
def murmur(dur, seed):
    n = int(SR * dur); t = np.arange(n) / SR; r = np.random.default_rng(seed)
    y = bandnoise(n, 180, 1500, seed) * 0.5 * (0.8 + 0.2 * np.sin(2 * np.pi * 0.2 * t))
    for _ in range(int(dur * 3)):
        a = r.integers(0, max(1, n - SR)); L = int(SR * r.uniform(0.2, 0.5)); tt = np.arange(L) / SR
        y[a:a + L] += np.sin(2 * np.pi * r.uniform(110, 240) * tt) * (0.5 + 0.5 * np.sin(2 * np.pi * r.uniform(3, 6) * tt)) * env_ad(L, 0.05, 0.1) * 0.12
    return y * env_ad(n, 0.5, 0.5)

# P0 hook: dawn wind over the hill, bare feet on the road, whoosh as the drone pulls up
put(0.2, wind(s[0][3] - 0.2, 1), 0.10)
steps(s[0][3] + 0.1, 13.0, 2, 0.48, 0.12); put(13.0 - 0.4, whoosh(1.6, 3), 0.18)
# P1 Tiruvannamalai: wind, whoosh on the pull-out
put(s[1][0], wind(s[2][0] - s[1][0], 4), 0.08); put(s[1][1] - 0.2, whoosh(1.4, 5), 0.12)
# P2 the legend: the column bursts (rumble + fire), swan wings, boar digging, settle whoosh
put(s[2][1] - 0.05, rumble(3.5, 10), 0.35); put(s[2][1] + 0.2, fire(s[2][7] - s[2][1] - 0.2, 11), 0.10)
for j in range(10): put(s[2][4] + 0.3 + j * 0.42, flap(20 + j), 0.12, 0.4)
for j in range(7): put(s[2][5] + 0.3 + j * 0.45, thud(30 + j, 55), 0.14)
put(s[2][7] + 0.3, whoosh(2.4, 12), 0.14)
# P3 morning at the shrine: birds, the temple bell, his footsteps round the lingam
put(s[3][0], birds(s[4][0] - s[3][0], 40), 0.10)
put(s[3][2] + 0.2, bell(587.3, 4.5, 41), 0.10)
steps(s[3][4] + 0.1, s[3][5], 42, 0.55, 0.08)
# P4 on the road: crowd murmur and feet, a soft ping for "clockwise", feet again
put(s[4][0], murmur(s[4][2] - s[4][0], 50), 0.10); steps(s[4][0] + 0.1, s[4][2], 51, 0.45, 0.07)
put(s[4][2] + 0.1, chime(1175), 0.08)
put(s[4][4], murmur(s[5][0] - s[4][4], 52), 0.08); steps(s[4][4] + 0.1, s[5][0], 53, 0.6, 0.06)
# P5 eight lingams: bell at the Indra shrine, a soft ping as each point appears on the map
put(s[5][0] + 0.3, bell(523.3, 4.0, 60), 0.08)
D30 = s[6][0] - s[5][1]
for i in range(8): put(s[5][1] + (i / 9 + 0.04) * D30, chime(880 * 2 ** (i / 12)), 0.05)
# P6 the hill's faces: wind, whoosh on the orbit
put(s[6][0], wind(s[7][0] - s[6][0], 70), 0.08); put(s[6][1] - 0.2, whoosh(2.0, 71), 0.12)
# P7 time-lapse, full-moon night: crickets, the crowd, the Deepam lighting
put(s[7][0] + 0.2, whoosh(2.5, 80), 0.10)
put(s[7][1], crickets(s[8][0] - s[7][1], 81), 0.07); put(s[7][1], murmur(s[7][2] - s[7][1], 82), 0.10)
ign = s[7][2] + (s[7][3] - s[7][2]) * 0.12
put(ign - 0.1, whoosh(1.0, 83), 0.16); put(ign + 0.3, fire(s[8][0] - ign - 0.3, 84), 0.10)
put(s[7][3], murmur(s[8][0] - s[7][3], 85), 0.08)
# P8 today: wind on the path, the walker turning back, the ghee team climbing at dusk
put(s[8][0], wind(s[9][0] - s[8][0], 90), 0.08)
steps(s[8][1] + 0.1, s[8][2], 91, 0.55, 0.08); steps(s[8][2] + 0.1, s[9][0], 92, 0.5, 0.07)
# P9 next time you go: dusk crickets, feet on the road
put(s[9][0], crickets(s[10][0] - s[9][0], 95), 0.05); steps(s[9][0] + 0.1, s[9][1], 96, 0.5, 0.06)
# P10 the chant: one bell; P11 follow card whoosh
put(s[10][0] + 0.2, bell(440.0, 4.5, 100), 0.10)
put(s[11][0] - 0.3, whoosh(1.4, 110), 0.14)
write('audio/sfx.wav', fx)

# mix: voice -15 LUFS, sfx -32 (no music), final -14 LUFS
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', 'audio/voice_full.wav', '-i', 'audio/sfx.wav', '-filter_complex',
    '[0:a]aresample=48000,pan=stereo|c0=c0|c1=c0,loudnorm=I=-15:TP=-2:LRA=11[v];[1:a]loudnorm=I=-32:TP=-8[f];'
    '[v][f]amix=inputs=2:duration=longest:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]', '-map', '[o]', '-t', f'{DUR:.2f}', 'audio/mix.wav'])
print('ok', round(DUR, 2))
