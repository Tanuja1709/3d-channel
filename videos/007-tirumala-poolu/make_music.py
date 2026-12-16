"""Original devotional music bed: tanpura-style drone (Pa-Sa-Sa-Sa), soft pad, two temple-bell hits."""
import numpy as np, wave
SR = 48000; DUR = 142.5
t_all = np.arange(int(SR * DUR)) / SR
out = np.zeros((len(t_all), 2))

def pluck(f0, dur=5.5, seed=0):
    rng = np.random.default_rng(seed); t = np.arange(int(SR * dur)) / SR; y = np.zeros_like(t)
    for k in range(1, 26):
        amp = 1.0 / k ** 0.85
        swell = 1 - np.exp(-t * (40 / k))                  # jawari: upper partials bloom a little later
        dec = np.exp(-t * (0.55 + 0.045 * k))
        ph = rng.uniform(0, 6.28)
        y += amp * swell * dec * np.sin(2 * np.pi * f0 * k * (1 + 0.0004 * np.sin(2 * np.pi * 0.7 * t)) * t + ph)
    return y / np.max(np.abs(y))

C3 = 130.81
notes = {'pa': pluck(C3 * 0.75, seed=1), 'sa': pluck(C3, seed=2), 'sa2': pluck(C3, seed=3), 'low': pluck(C3 / 2, seed=4)}
pattern = ['pa', 'sa', 'sa2', 'low']
step = 1.45; t = 0.6; i = 0
while t < DUR - 1:
    n = notes[pattern[i % 4]]; s = int(t * SR); e = min(len(out), s + len(n))
    pan = [0.8, 0.55, 0.45, 0.65][i % 4]
    out[s:e, 0] += n[:e - s] * 0.22 * pan; out[s:e, 1] += n[:e - s] * 0.22 * (1 - pan + 0.3)
    t += step; i += 1

# soft pad (C - G - C) with slow swell
for f, a in [(C3, 0.05), (C3 * 1.5, 0.035), (C3 * 2, 0.025), (C3 * 2.5198, 0.012)]:
    lfo = 0.75 + 0.25 * np.sin(2 * np.pi * 0.05 * t_all + f)
    pad = a * lfo * (np.sin(2 * np.pi * f * t_all) + 0.3 * np.sin(2 * np.pi * f * 1.003 * t_all))
    out[:, 0] += pad; out[:, 1] += pad * 0.95

def bell(at, f=587.0, gain=0.35, dur=6.0):
    tt = np.arange(int(SR * dur)) / SR; y = np.zeros_like(tt)
    for r, a, d in [(1, 1, 0.6), (2.0, 0.5, 0.9), (2.76, 0.45, 1.3), (4.07, 0.25, 1.9), (5.4, 0.18, 2.6), (0.5, 0.3, 0.5)]:
        y += a * np.exp(-tt * d) * np.sin(2 * np.pi * f * r * tt)
    y *= (1 - np.exp(-tt * 400)); y /= np.max(np.abs(y))
    s = int(at * SR); e = min(len(out), s + len(y)); out[s:e, 0] += y[:e - s] * gain; out[s:e, 1] += y[:e - s] * gain

bell(0.25); bell(127.75, gain=0.28)
env = np.minimum(1, t_all / 1.5) * np.minimum(1, (DUR - t_all) / 2.5)
out *= env[:, None]
out /= np.max(np.abs(out)) * 1.05
pcm = (out * 32767).astype('<i2')
with wave.open('audio/music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('music.wav', DUR, 's')
