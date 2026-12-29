"""Original soundtrack + sound effects for the Amor trailer, timed to trailer.html (70 s)."""
import wave, sys
import numpy as np

SR = 44100
DUR = 70.0
N = int(SR * DUR)
L = np.zeros(N)
R = np.zeros(N)
rng = np.random.default_rng(7)


def add(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    L[i : i + len(sig)] += sig * gain * (1 - max(0, pan))
    R[i : i + len(sig)] += sig * gain * (1 + min(0, pan))


def env(n, a=0.005, d=0.2):
    t = np.arange(n) / SR
    e = np.minimum(1, t / a) * np.exp(-t / d)
    return e


def lowpass(x, k=0.08):
    k = np.broadcast_to(np.asarray(k, dtype=float), x.shape)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += k[i] * (x[i] - acc)
        y[i] = acc
    return y


def tone(f, dur, d=0.3, a=0.005, kind="sine"):
    n = int(dur * SR)
    t = np.arange(n) / SR
    if kind == "sine":
        w = np.sin(2 * np.pi * f * t)
    elif kind == "tri":
        w = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * f * t))
    else:  # soft saw
        w = sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, 6))
    return w * env(n, a, d)


def kick(dur=0.35):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 50 + 90 * np.exp(-t * 35)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 9)


def hat(dur=0.06):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    x = x - lowpass(x, 0.5)
    return x * np.exp(-np.arange(n) / SR * 70) * 0.5


def clap(dur=0.18):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    x = lowpass(x, 0.35) - lowpass(x, 0.05)
    return x * np.exp(-np.arange(n) / SR * 22)


def click():
    n = int(0.03 * SR)
    x = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 260)
    return x - lowpass(x, 0.3)


def noise_burst(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    # stuttered, bit-crushed feel
    gate = (np.floor(t * 40) % 2 == 0).astype(float) * 0.7 + 0.3
    crush = np.round(x * 4) / 4
    return crush * gate * np.sin(np.pi * t / dur) * 0.55


def riser(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 200 + 1400 * (t / dur) ** 2
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = rng.standard_normal(n)
    nz = lowpass(x, 0.02 + 0.3 * (t / dur) ** 2)
    return (np.sin(ph) * 0.25 + nz * 1.2) * (t / dur) ** 2


def pad(freqs, dur, gain=0.12):
    n = int(dur * SR)
    t = np.arange(n) / SR
    w = sum(np.sin(2 * np.pi * f * t + k) + 0.5 * np.sin(2 * np.pi * f * 2.003 * t) for k, f in enumerate(freqs))
    e = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.6)
    return w * e * gain


NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)
# Am - F - C - G, two seconds each (120 bpm: one bar = 2 s)
PROG = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]
BASS = [45, 41, 36, 43]

# ---- 0 - 9.6: drone, typing, message pops, error ----
add(pad([NOTE(45), NOTE(52)], 9.6, 0.06), 0)
for i in range(28):
    add(click(), 0.5 + i * (2.4 / 28), 0.5, pan=rng.uniform(-0.3, 0.3))
for i in range(12):
    add(tone(NOTE(76 + (i % 3) * 2), 0.18, d=0.06), 4.2 + 0.25 * i, 0.22, pan=-0.4 if i % 2 == 0 else 0.4)
add(kick(0.6) * 1.2, 7.8, 0.9)
add(tone(NOTE(52), 0.9, d=0.5, kind="saw"), 7.8, 0.12)
add(tone(NOTE(46), 0.9, d=0.5, kind="saw"), 8.05, 0.12)
add(click() * 2, 9.15, 0.8)

# ---- glitches ----
for t0, d in [(9.55, 0.4), (16.95, 0.38), (59.55, 0.4), (64.25, 0.25)]:
    add(noise_burst(d), t0, 0.5)

# ---- 9.9 - 17: beat in, strips whoosh, riser, logo impact ----
def bar_beat(t0, bars, full=True, gain=1.0):
    for b in range(bars):
        tb = t0 + b * 2.0
        for beat in range(4):
            tt = tb + beat * 0.5
            add(kick(), tt, 0.85 * gain)
            add(hat(), tt + 0.25, 0.25 * gain, pan=0.3)
            if full and beat in (1, 3):
                add(clap(), tt, 0.32 * gain, pan=-0.1)
        if full:
            ch = PROG[b % 4]
            add(pad([NOTE(n) for n in ch], 2.0, 0.035 * gain), tb)
            for k in range(8):
                add(tone(NOTE(BASS[b % 4]) * (2 if k in (3, 6) else 1), 0.25, d=0.12, kind="tri"), tb + k * 0.25, 0.22 * gain)


bar_beat(9.9, 2, full=False, gain=0.8)
for i in range(12):
    add(lowpass(rng.standard_normal(int(0.25 * SR)), 0.15) * env(int(0.25 * SR), 0.05, 0.08), 9.9 + 0.1 * i, 0.35, pan=-0.6 if i % 2 == 0 else 0.6)
add(riser(1.6), 13.4, 0.35)
add(kick(0.8) * 1.4, 15.0, 1.0)
add(pad([NOTE(57), NOTE(64), NOTE(69), NOTE(72)], 2.2, 0.05), 15.0)
for i in range(4):
    add(click(), 15.1 + i * 0.15, 0.6)

# ---- 17.3 - 59.6: chapters on the full beat ----
bar_beat(17.3, 21, full=True)
CH0, CHD = 17.3, (59.6 - 17.3) / 9
for k in range(9):
    add(tone(NOTE(81), 0.25, d=0.08), CH0 + k * CHD, 0.2)  # chapter pop
    add(tone(NOTE(88), 0.2, d=0.06), CH0 + k * CHD + 0.06, 0.12)
# prompts: typing + scramble ticks
c3 = CH0 + 2 * CHD
for i in range(29):
    add(click(), c3 + 0.2 + i * 0.7 / 29, 0.35)
for i in range(16):
    add(tone(NOTE(96 + (i % 5)), 0.03, d=0.01), c3 + 1.0 + i * 0.05, 0.08)
    add(tone(NOTE(96 + (i % 4)), 0.03, d=0.01), c3 + 2.7 + i * 0.05, 0.08)
# match: sparkle + fast countdown ticks
c4 = CH0 + 3 * CHD
for i, m in enumerate([76, 79, 83, 88]):
    add(tone(NOTE(m), 0.6, d=0.3), c4 + 0.45 + i * 0.06, 0.12)
for i in range(30):
    add(click(), c4 + 1.9 + i * 1.7 / 30, 0.25)
# chat: message pops
c5 = CH0 + 4 * CHD
for i in range(5):
    add(tone(NOTE(79 if i % 2 else 84), 0.15, d=0.05), c5 + 0.15 + i * 0.6, 0.2)
# plan a date: taps + "date set" chime
c6 = CH0 + 5 * CHD
for tt in (1.15, 2.15, 3.05):
    add(click() * 2, c6 + tt, 0.7)
for i, m in enumerate([72, 76, 79, 84]):
    add(tone(NOTE(m), 0.8, d=0.4), c6 + 3.3 + i * 0.07, 0.12)
# safety: typing + tap + chime
c7 = CH0 + 6 * CHD
for i in range(40):
    add(click(), c7 + 0.3 + i * 1.3 / 40, 0.25)
add(click() * 2, c7 + 3.0, 0.7)
for i, m in enumerate([79, 84]):
    add(tone(NOTE(m), 0.6, d=0.3), c7 + 3.2 + i * 0.08, 0.13)
# what's on: card flicks + scramble
c8 = CH0 + 7 * CHD
for i in range(3):
    add(lowpass(rng.standard_normal(int(0.2 * SR)), 0.25) * env(int(0.2 * SR), 0.02, 0.05), c8 + 0.3 + i * 0.25, 0.3)
for i in range(16):
    add(tone(NOTE(96 + (i % 5)), 0.03, d=0.01), c8 + 2.0 + i * 0.05, 0.08)
# plus: shimmer
c9 = CH0 + 8 * CHD
for i in range(12):
    add(tone(NOTE(84 + [0, 4, 7, 12][i % 4]), 0.4, d=0.2), c9 + 0.1 + i * 0.08, 0.06)
for i in range(4):
    add(tone(NOTE(88), 0.2, d=0.08), c9 + 0.8 + i * 0.4, 0.12)

# ---- 59.9 - 64.4: finale (filtered), fixed chime ----
add(pad([NOTE(45), NOTE(52), NOTE(57)], 4.4, 0.05), 59.9)
for i in range(4):
    add(kick() * 0.6, 59.9 + i * 1.0, 0.5)
for i, m in enumerate([72, 76, 79]):
    add(tone(NOTE(m), 0.7, d=0.35), 61.6 + i * 0.08, 0.14)
for i, m in enumerate([76, 79, 84, 88]):
    add(tone(NOTE(m), 0.9, d=0.45), 62.8 + i * 0.08, 0.14)

# ---- 64.4 - 70: end card ----
add(kick(0.9) * 1.4, 64.5, 1.0)
add(pad([NOTE(n) for n in (57, 60, 64, 69)], 5.4, 0.06), 64.5)
add(tone(NOTE(45), 4.0, d=2.0, kind="tri"), 64.5, 0.3)
for i in range(18):
    add(click(), 66.0 + i * 1.4 / 18, 0.35)

# master: gentle limiter, fade out
mix = np.stack([L, R], axis=1)
t = np.arange(N) / SR
fade = np.clip((DUR - t) / 2.0, 0, 1)
mix *= fade[:, None]
mix = np.tanh(mix * 1.2) * 0.85
pcm = (mix * 32767).astype(np.int16)
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("ok", pcm.shape)
