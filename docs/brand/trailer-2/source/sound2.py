"""Emotional soundtrack for trailer 2 (69 s), timed to trailer2.html."""
import wave, sys
import numpy as np

SR = 44100
DUR = 69.0
N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(11)


def add(sig, t, g=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i < 0:
        return
    sig = sig[: N - i]
    L[i:i + len(sig)] += sig * g * (1 - max(0, pan))
    R[i:i + len(sig)] += sig * g * (1 + min(0, pan))


def onepole(x, k):
    k = np.broadcast_to(np.asarray(k, float), x.shape)
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)):
        acc += k[i] * (x[i] - acc); y[i] = acc
    return y


def env(n, a=0.005, d=0.3):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)


NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)


def piano(m, dur=1.6, d=0.9):
    n = int(dur * SR); t = np.arange(n) / SR; f = NOTE(m)
    w = np.sin(2*np.pi*f*t) + 0.45*np.sin(2*np.pi*2*f*t)*np.exp(-t*3) + 0.2*np.sin(2*np.pi*3*f*t)*np.exp(-t*5)
    return w * env(n, 0.004, d) * 0.5


def pad(ms, dur, g=0.05):
    n = int(dur * SR); t = np.arange(n) / SR
    w = sum(np.sin(2*np.pi*NOTE(m)*t + k) + 0.6*np.sin(2*np.pi*NOTE(m)*1.004*t) for k, m in enumerate(ms))
    e = np.minimum(1, t / 0.8) * np.minimum(1, (dur - t) / 0.8)
    return w * e * g


def kick(dur=0.4, punch=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t * 30)
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t * 8) * punch


def heart():  # lub-dub, low and soft
    return np.concatenate([kick(0.22, 0.9) * 0.8, np.zeros(int(0.12 * SR)), kick(0.25, 0.7) * 0.6])


def hat(dur=0.05, open_=False):
    n = int((0.25 if open_ else dur) * SR); x = rng.standard_normal(n)
    x = x - onepole(x, 0.55)
    return x * np.exp(-np.arange(n) / SR * (12 if open_ else 80)) * 0.45


def clap():
    n = int(0.2 * SR); x = rng.standard_normal(n)
    x = onepole(x, 0.4) - onepole(x, 0.06)
    e = np.exp(-np.arange(n) / SR * 20) * (1 + 0.6 * (np.arange(n) < int(0.012 * SR)))
    return x * e * 1.2


def bass(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = NOTE(m)
    w = np.sin(2*np.pi*f*t) + 0.35*np.sin(2*np.pi*2*f*t)
    return w * np.minimum(1, t / 0.01) * np.exp(-t / (dur * 0.8)) * 0.5


def whoosh(dur=0.5, up=True):
    n = int(dur * SR); t = np.arange(n) / SR; x = rng.standard_normal(n)
    k = 0.02 + 0.35 * ((t / dur) if up else (1 - t / dur))
    return onepole(x, k) * np.sin(np.pi * t / dur) * 1.3


def riser(dur):
    n = int(dur * SR); t = np.arange(n) / SR; q = t / dur
    f = 180 + 1600 * q ** 2.2
    tone = np.sin(2*np.pi*np.cumsum(f)/SR) * 0.22
    nz = onepole(rng.standard_normal(n), 0.01 + 0.4 * q ** 2)
    return (tone + nz * 1.4) * q ** 2


def impact():
    n = int(1.8 * SR); t = np.arange(n) / SR
    boom = np.sin(2*np.pi*np.cumsum(38 + 90*np.exp(-t*12))/SR) * np.exp(-t * 2.2)
    nz = onepole(rng.standard_normal(n), 0.08) * np.exp(-t * 4)
    return boom * 1.1 + nz * 0.8


def glitchz(dur):
    n = int(dur * SR); t = np.arange(n) / SR; x = rng.standard_normal(n)
    return np.round(x * 3) / 3 * ((np.floor(t * 50) % 2) * 0.7 + 0.3) * np.sin(np.pi * t / dur) * 0.5


def chime(ms, t0, g=0.12, gap=0.07):
    for i, m in enumerate(ms):
        add(piano(m, 1.4, 0.6), t0 + i * gap, g)


# ---------- ACT 1: lonely piano + rain (0 - 12) ----------
rain = onepole(rng.standard_normal(int(12 * SR)), 0.25) - onepole(rng.standard_normal(int(12 * SR)), 0.02)
add(rain * np.minimum(1, np.arange(len(rain)) / SR / 2) * 0.06, 0)
add(pad([45, 52, 57], 12.0, 0.035), 0)
mel = [(0.3, 69), (1.1, 72), (1.9, 76), (2.9, 74), (3.7, 72), (4.5, 69), (5.5, 65), (6.3, 69), (7.1, 72), (8.0, 71)]
for t0, m in mel:
    add(piano(m, 2.0, 1.1), t0, 0.22)
for t0, m in [(0.3, 45), (2.9, 41), (5.5, 36), (8.0, 43)]:
    add(piano(m, 3.0, 1.6), t0, 0.18)
for i, t0 in enumerate([0.9, 1.45, 2.0]):  # notification pings
    add(piano(88, 0.4, 0.12), t0, 0.15, pan=0.3)
for t0 in (3.5, 4.5, 5.5):  # word slams
    add(kick(0.5) * 1.1, t0, 0.7); add(whoosh(0.3, False), t0 - 0.05, 0.25)
for t0 in (7.0, 7.5):
    add(kick(0.5), t0, 0.8); add(clap(), t0, 0.25)
for t0 in (9.5, 10.75):  # heartbeat
    add(heart(), t0, 0.9)
add(riser(2.2), 9.8, 0.45)

# ---------- DROP 12 ----------
add(impact(), 12.0, 0.9)
PROG = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]
BASS = [45, 41, 36, 43]


def groove(t0, bars, g=1.0, hats16=False):
    for b in range(bars):
        tb = t0 + b * 2.0
        if tb >= DUR - 1:
            break
        add(pad(PROG[b % 4], 2.0, 0.03 * g), tb)
        for k in range(8):
            add(bass(BASS[b % 4] + (12 if k in (3, 6) else 0), 0.24), tb + k * 0.25, 0.32 * g)
        for beat in range(4):
            tt = tb + beat * 0.5
            add(kick(), tt, 0.9 * g)
            if beat in (1, 3):
                add(clap(), tt, 0.3 * g, pan=-0.1)
            add(hat(), tt + 0.25, 0.22 * g, pan=0.25)
            if hats16:
                add(hat(), tt + 0.125, 0.12 * g, pan=-0.25); add(hat(), tt + 0.375, 0.12 * g, pan=0.25)
        # little melodic hook every bar
        hook = [76, 79, 81, 79] if b % 2 == 0 else [76, 74, 72, 74]
        for k, m in enumerate(hook):
            add(piano(m, 0.5, 0.25), tb + k * 0.5 + 0.25, 0.07 * g)


groove(12.0, 22)
# act-2 hits
for t0 in [12.0, 14.0, 16.5, 17.0]:
    add(whoosh(0.4), t0 - 0.35, 0.3)
for i in range(9):  # collage tiles pop
    add(piano(84 + (i % 3) * 3, 0.3, 0.08), 14.0 + i * 0.15, 0.12, pan=(i % 3 - 1) * 0.5)
add(whoosh(0.6), 15.4, 0.35)
add(impact() * 0.6, 18.0, 0.6); chime([69, 72, 76, 81], 18.6, 0.12)

# ---------- ACT 3: feature transitions ----------
F0, FD = 20.5, 4.0
for k in range(9):
    tk = F0 + k * FD
    add(whoosh(0.45), tk - 0.4, 0.35)
    add(kick(0.6) * 1.2, tk, 0.6)
add(glitchz(0.4), F0 + 7 * FD - 0.15, 0.6)
# discover: swipes
add(whoosh(0.35, False), F0 + 0.9, 0.3, pan=0.5); add(whoosh(0.35, False), F0 + 1.9, 0.3, pan=-0.5)
# voice: warm chord
chime([69, 73, 76], F0 + FD + 0.3, 0.08, 0.12)
# prompts: scramble ticks
for i in range(16):
    add(piano(96 + i % 5, 0.05, 0.02), F0 + 2 * FD + 1.0 + i * 0.05, 0.05)
    add(piano(96 + i % 4, 0.05, 0.02), F0 + 2 * FD + 2.6 + i * 0.05, 0.05)
# match: heartbeat + sparkle + ticking clock
add(heart(), F0 + 3 * FD + 0.15, 0.7)
chime([76, 79, 83, 88, 91], F0 + 3 * FD + 0.45, 0.12, 0.05)
for i in range(28):
    add(hat(0.02), F0 + 3 * FD + 2.2 + i * 0.06, 0.3)
# plan a date: blinds swoosh + stamp
for i in range(3):
    add(whoosh(0.3), F0 + 4 * FD + i * 0.12, 0.2, pan=(i - 1) * 0.6)
add(kick(0.5) * 1.3, F0 + 4 * FD + 2.3, 0.7); chime([72, 76, 79, 84], F0 + 4 * FD + 2.35, 0.1)
# tell a friend: soft typing
for i in range(36):
    add(hat(0.015), F0 + 5 * FD + 0.4 + i * 0.04, 0.15)
for t0 in (2.0, 2.5, 3.0):
    add(kick(0.4) * 1.1, F0 + 5 * FD + t0, 0.5)
# home safe: tap + warm chime
add(hat(0.03) * 3, F0 + 6 * FD + 2.5, 0.5); chime([72, 76, 79], F0 + 6 * FD + 2.6, 0.12, 0.09)
# what's on: crowd-ish noise + extra claps on strobes
crowd = onepole(rng.standard_normal(int(4 * SR)), 0.12)
add(crowd * np.sin(np.pi * np.arange(len(crowd)) / len(crowd)) * 0.25, F0 + 7 * FD)
for i in range(8):
    add(clap(), F0 + 7 * FD + i * 0.5, 0.18)
# plus: shimmer
for i in range(14):
    add(piano(84 + [0, 4, 7, 12, 16][i % 5], 0.6, 0.3), F0 + 8 * FD + 0.2 + i * 0.09, 0.05)

# ---------- ACT 4: montage build, breakdown, resolve ----------
groove(56.5, 1, g=1.1, hats16=True)
for i in range(24):  # strobe hits
    add(hat(0.03) * 2, 56.5 + i * 0.125, 0.25)
add(riser(1.5), 57.9, 0.5)
add(glitchz(0.3), 56.2, 0.5)
add(impact() * 0.7, 59.5, 0.7)
add(pad([45, 52, 57, 60, 64], 4.2, 0.05), 59.5)
for t0, m in [(59.9, 76), (60.5, 74), (61.1, 72), (61.9, 76), (62.5, 79), (63.0, 81)]:
    add(piano(m, 2.0, 1.0), t0, 0.22)
add(piano(45, 4.0, 2.0), 59.5, 0.2)
# end card
add(impact(), 63.5, 0.8)
add(pad([57, 60, 64, 69, 72], 5.5, 0.055), 63.5)
for t0, m in [(63.6, 69), (63.7, 72), (63.8, 76), (64.0, 81)]:
    add(piano(m, 4.0, 2.2), t0, 0.2)
for i in range(18):
    add(hat(0.015), 65.2 + i * 1.3 / 18, 0.2)

mix = np.stack([L, R], axis=1)
t = np.arange(N) / SR
mix *= np.clip((DUR - t) / 2.5, 0, 1)[:, None]
mix = np.tanh(mix * 1.15) * 0.88
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print("ok")
