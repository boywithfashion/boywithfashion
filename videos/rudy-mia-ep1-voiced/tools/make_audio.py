"""Synthesize the whole soundtrack for Rudy & Mia ep1 (music bed + cartoon SFX).

Everything is generated from scratch with numpy, so there are no licensing questions.
Output: assets/audio/mix_raw.wav (then loudness-normalised to -14 LUFS by ffmpeg).
"""
import numpy as np, wave, os, sys

SR = 48000
DUR = 46.1
N = int(SR * DUR)
rng = np.random.default_rng(11)
mus = np.zeros((N, 2))
sfx = np.zeros((N, 2))


def t_(d):
    return np.arange(int(d * SR)) / SR


def env(d, a=0.005, r=None, curve=6.0):
    t = t_(d)
    e = np.minimum(1, t / max(a, 1e-4))
    e *= np.exp(-curve * t / d) if r is None else np.clip(1 - (t - (d - r)) / r, 0, 1)
    return e


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def lp_fast(x, k):  # moving-average low pass (vectorised)
    k = max(1, int(k))
    c = np.cumsum(np.insert(x, 0, 0))
    y = (c[k:] - c[:-k]) / k
    return np.concatenate([y, np.zeros(k - 1)])


def place(buf, sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i : i + len(sig), 0] += sig * gain * l * 1.414
    buf[i : i + len(sig), 1] += sig * gain * r * 1.414


def midi(m):
    return 440 * 2 ** ((m - 69) / 12)


# ---------------- instruments ----------------
def pluck(f, d=0.5, bright=1.0):
    t = t_(d)
    s = np.zeros_like(t)
    for h in range(1, 7):
        s += np.sin(2 * np.pi * f * h * t) * (0.6 ** (h - 1)) * np.exp(-t * (5 + h * 4 * bright))
    return s * np.minimum(1, t / 0.003)


def bell(f, d=1.2):
    t = t_(d)
    s = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6)
         + 0.25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 12))
    return s * np.exp(-t * 3.2) * np.minimum(1, t / 0.002)


def bass(f, d=0.4):
    t = t_(d)
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)
    return s * np.exp(-t * 5) * np.minimum(1, t / 0.005)


def saw(f, t):
    ph = np.cumsum(np.broadcast_to(f, t.shape) / SR)
    return 2 * (ph % 1) - 1


def noise(d):
    return rng.uniform(-1, 1, int(d * SR))


# ---------------- SFX ----------------
def whoosh(d=0.45, up=True):
    n = noise(d)
    t = t_(d)
    k = np.linspace(40, 4, len(n)) if up else np.linspace(4, 40, len(n))
    out = np.zeros_like(n)
    # crude time-varying LP by mixing two fixed filters
    a, b = lp_fast(n, 4), lp_fast(n, 40)
    mix = (k - 4) / 36
    out = a * (1 - mix) + b * mix
    return out * np.sin(np.pi * t / d) ** 2 * 1.6


def pop(f0=900, f1=250, d=0.12):
    t = t_(d)
    f = np.linspace(f0, f1, len(t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30)


def click(d=0.03):
    t = t_(d)
    return (noise(d) * 0.6 + np.sin(2 * np.pi * 2200 * t)) * np.exp(-t * 300)


def thump(f=70, d=0.35):
    t = t_(d)
    f_ = f * (1 + 1.5 * np.exp(-t * 30))
    return (np.sin(2 * np.pi * np.cumsum(f_) / SR) * np.exp(-t * 9) + lp_fast(noise(d), 8) * np.exp(-t * 40) * 0.7)


def step(d=0.09, soft=True):
    t = t_(d)
    return lp_fast(noise(d), 12 if soft else 5) * np.exp(-t * 60) * 2 + np.sin(2 * np.pi * 140 * t) * np.exp(-t * 50) * 0.4


def hit(root=50):
    """Shock stab: brassy minor-ish chord + thump."""
    d = 1.1
    t = t_(d)
    s = np.zeros_like(t)
    for m in [root, root + 6, root + 12, root + 13, root + 19]:
        s += saw(midi(m) * (1 + 0.002 * np.sin(2 * np.pi * 5 * t)), t)
    s = lp_fast(s, 6) * np.exp(-t * 3.5) * 0.35
    th = thump(55, 0.6)
    s[: len(th)] += th * 0.9
    return s * np.minimum(1, t / 0.004)


def slide_whistle(f0, f1, d):
    t = t_(d)
    f = np.geomspace(f0, f1, len(t)) * (1 + 0.01 * np.sin(2 * np.pi * 6 * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.03) * np.minimum(1, (d - t) / 0.05)


def creak(d=0.6, f=90):
    t = t_(d)
    pulses = np.zeros_like(t)
    rate = f * (1 + 0.4 * np.sin(2 * np.pi * 1.3 * t))
    ph = np.cumsum(rate) / SR
    pulses = (np.diff(np.floor(ph), prepend=0) > 0).astype(float)
    s = np.convolve(pulses, np.exp(-np.arange(200) / 20) * np.sin(np.arange(200) * 0.9), mode='same')
    return s * np.sin(np.pi * t / d) * 0.8


def scrape(d=0.8):
    t = t_(d)
    n = noise(d)
    am = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 23 * t + 3 * np.sin(2 * np.pi * 3 * t)))
    return lp_fast(n, 3) * am * np.minimum(1, t / 0.02) * np.minimum(1, (d - t) / 0.05) * 1.2


def crash():
    d = 1.4
    t = t_(d)
    s = thump(45, 0.8)
    s = np.concatenate([s, np.zeros(len(t) - len(s))])
    s += noise(d) * np.exp(-t * 5) * 0.5
    for i in range(14):  # clatter
        at = rng.uniform(0, 0.8)
        c = bell(rng.uniform(300, 1400), 0.25) * 0.25
        st = step(0.06, False) * 0.6
        c[: len(st)] += st
        j = int(at * SR)
        s[j : j + len(c)] += c[: len(s) - j]
    return s


def rewind(d=0.8):
    t = t_(d)
    f = 900 - 600 * (t / d) + 200 * np.sin(2 * np.pi * 18 * t)
    s = saw(f, t) * 0.25 + noise(d) * 0.15
    s += saw(f * 1.5, t) * 0.12
    return lp_fast(s, 3) * np.sin(np.pi * t / d) ** 0.5


def sting():
    """Mia's signature sting: same every episode. Quick sparkle arpeggio up + bright bell."""
    out = np.zeros(int(1.6 * SR))
    for i, m in enumerate([84, 88, 91, 96]):
        b = bell(midi(m), 1.2) * 0.5
        j = int(i * 0.06 * SR)
        out[j : j + len(b)] += b[: len(out) - j]
    b = bell(midi(103), 1.0) * 0.3
    j = int(0.26 * SR)
    out[j : j + len(b)] += b
    return out


def tick(d=0.03, f=3000):
    t = t_(d)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 250)


def heartbeat():
    return np.concatenate([thump(50, 0.15) * 0.8, np.zeros(int(0.08 * SR)), thump(45, 0.2) * 0.6])


def chime_up(d=0.6, base=72):
    out = np.zeros(int((d + 1.0) * SR))
    for i, m in enumerate([0, 4, 7, 12, 16, 19, 24]):
        b = bell(midi(base + m), 0.8) * 0.25
        j = int(i * d / 7 * SR)
        out[j : j + len(b)] += b[: len(out) - j]
    return out


def sad_trombone():
    out = np.zeros(int(2.0 * SR))
    for i, (m, d) in enumerate([(55, 0.35), (54, 0.35), (53, 0.35), (52, 0.8)]):
        t = t_(d)
        f = midi(m) * (1 + (0.02 * np.sin(2 * np.pi * 6 * t) if i == 3 else 0))
        s = lp_fast(saw(f, t), 10) * np.minimum(1, t / 0.04) * np.minimum(1, (d - t) / 0.06) * 0.5
        j = int(i * 0.38 * SR)
        out[j : j + len(s)] += s[: len(out) - j]
    return out


def kettle(d=1.8):
    t = t_(d)
    f = 1800 + 500 * (t / d) + 40 * np.sin(2 * np.pi * 9 * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.1) * 0.25 + lp_fast(noise(d), 2) * 0.1


def growl(d=1.6):
    t = t_(d)
    s = lp_fast(saw(70 + 10 * np.sin(2 * np.pi * 3 * t), t), 12) * (0.6 + 0.4 * np.sin(2 * np.pi * 14 * t))
    return s * np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.2)


def crunch():
    d = 0.25
    t = t_(d)
    s = np.zeros_like(t)
    for i in range(6):
        j = int(rng.uniform(0, 0.15) * SR)
        c = noise(0.03) * np.exp(-t_(0.03) * 120)
        s[j : j + len(c)] += c[: len(s) - j]
    return lp_fast(s, 2)


def slurp(d=0.7):
    t = t_(d)
    n = lp_fast(noise(d), 6)
    am = 0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)
    return n * am * np.sin(np.pi * t / d) * 1.5


def fanfare():
    out = np.zeros(int(2.2 * SR))
    seq = [(72, 0.0), (76, 0.12), (79, 0.24), (84, 0.42)]
    for m, at in seq:
        d = 0.9 if m == 84 else 0.2
        t = t_(d)
        s = lp_fast(saw(midi(m), t) + saw(midi(m) * 1.003, t), 4) * 0.22 * np.minimum(1, t / 0.01) * np.exp(-t * (1.5 if m == 84 else 8))
        j = int(at * SR)
        out[j : j + len(s)] += s
    out[int(0.42 * SR):int(0.42 * SR) + int(1.2 * SR)] += chime_up(0.4, 84)[: int(1.2 * SR)] * 0.6
    return out


def tweet():
    t = t_(0.12)
    f = 2600 + 900 * np.sin(np.pi * t / 0.12)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.12) * 0.3


# ---------------- music ----------------
BPM = 116
BEAT = 60 / BPM


def day_music(t0, t1, gain=1.0):
    chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]
    melody = [76, 79, 81, 79, 76, 74, 72, 74, 76, 72, 69, 72, 74, 71, 67, 71]
    i = 0
    t = t0
    while t < t1:
        bar = int(i // 8) % 4
        ch = chords[bar]
        # off-beat ukulele strums
        if i % 2 == 1:
            for k, m in enumerate(ch):
                place(mus, pluck(midi(m), 0.3) * 0.12, t + k * 0.012, gain, -0.3)
        if i % 4 == 0:
            place(mus, bass(midi(ch[0] - 24), 0.45) * 0.45, t, gain)
        if i % 4 == 2:
            place(mus, bass(midi(ch[2] - 24), 0.3) * 0.3, t, gain)
        if i % 2 == 0:
            place(mus, pluck(midi(melody[(i // 2) % 16]), 0.35, 1.4) * 0.13, t, gain, 0.25)
        # shaker
        place(mus, lp_fast(noise(0.05), 1) * np.exp(-t_(0.05) * 80) * 0.06, t + BEAT / 4, gain, 0.4)
        t += BEAT / 2
        i += 1


def sneak_music(t0, t1, gain=1.0):
    line = [57, 0, 60, 0, 64, 0, 63, 62, 57, 0, 60, 0, 59, 0, 56, 0]
    i, t = 0, t0
    b = BEAT * 1.0
    while t < t1:
        m = line[i % 16]
        if m:
            place(mus, pluck(midi(m), 0.18, 2.5) * 0.22, t, gain, -0.2)
        if i % 4 == 0:
            place(mus, bass(midi(45), 0.25) * 0.4, t, gain)
        if i % 2 == 1:
            place(mus, tick(0.02, 5200) * 0.05, t, gain, 0.5)
        t += b / 2
        i += 1


def drone(t0, d, gain=1.0):
    t = t_(d)
    s = np.zeros_like(t)
    for m, a in [(45, 0.3), (52, 0.2), (57, 0.12), (58, 0.06)]:
        s += lp_fast(saw(midi(m) * (1 + 0.003 * np.sin(2 * np.pi * 0.3 * t)), t), 20) * a
    s *= np.minimum(1, t / 0.6) * np.minimum(1, (d - t) / 0.4)
    place(mus, s, t0, gain)
    for k, m in enumerate([81, 84, 83, 79, 81]):
        place(mus, bell(midi(m), 0.9) * 0.18, t0 + 0.3 + k * 0.38, gain, 0.3)


# ---------------- cue sheet ----------------
def cues():
    # HOOK
    place(sfx, hit(50), 0.0, 0.9)
    place(sfx, pop(1200, 400, 0.15), 0.03, 0.4)
    place(sfx, rewind(0.8), 2.5, 0.8)
    # DAY
    day_music(3.3, 16.9, 1.0)
    for k in range(5):
        place(sfx, step(0.08), 3.4 + k * 0.27, 0.35, 0.2)
    place(sfx, pop(700, 300, 0.12), 5.35, 0.5)
    place(sfx, chime_up(0.3, 84), 5.38, 0.25)
    for k in range(9):
        place(sfx, whoosh(0.12), 6.4 + k * 0.21, 0.12)
    place(sfx, slide_whistle(600, 1500, 0.22), 9.05, 0.12)
    place(sfx, chime_up(0.9, 72), 10.0, 0.45)
    place(sfx, bell(midi(96), 1.5), 10.2, 0.15)
    for k in range(5):
        place(sfx, whoosh(0.1), 11.85 + k * 0.14, 0.12)
    place(sfx, bell(midi(88), 1.0) * 0.6 + 0, 12.5, 0.5)
    place(sfx, pop(500, 900, 0.1), 12.48, 0.4)
    place(sfx, hit(38) * 0.5, 11.8, 0.35)
    place(sfx, slurp(0.7), 14.3, 0.45)
    place(sfx, slide_whistle(800, 1300, 0.18), 15.2, 0.1)
    # time-lapse
    place(sfx, whoosh(0.7), 16.4, 0.6)
    tt = 16.5
    gap = 0.25
    while tt < 18.4:
        place(sfx, tick(), tt, 0.35)
        tt += gap
        gap = max(0.05, gap * 0.9)
    # NIGHT
    sneak_music(18.6, 29.0, 0.9)
    for k in range(5):
        place(sfx, step(0.07), 18.95 + k * 0.62, 0.3, -0.2)
    place(sfx, bell(midi(93), 1.4), 19.72, 0.12)  # mystery window ping
    place(sfx, creak(0.5, 60), 19.75, 0.15)
    place(sfx, scrape(0.8), 21.8, 0.5)
    place(sfx, thump(80, 0.3), 22.85, 0.9)
    place(sfx, thump(110, 0.25), 23.22, 0.7)
    place(sfx, pop(600, 1200, 0.1), 23.4, 0.35)
    place(sfx, creak(0.8, 80), 24.3, 0.5)
    place(sfx, creak(1.4, 70), 25.1, 0.45)
    for k in range(3):
        place(sfx, heartbeat(), 25.25 + k * 0.45, 0.6)
    place(sfx, pop(300, 180, 0.15), 26.75, 0.6)
    place(sfx, whoosh(0.25), 27.05, 0.35)
    for k in range(5):
        place(sfx, tick(0.04, 1800) * 0.8, 27.55 + k * 0.12, 0.3)
    place(sfx, hit(45) * 0.6, 28.2, 0.55)
    # CAUGHT
    place(sfx, click(), 28.98, 0.9)
    place(sfx, hit(50), 29.02, 0.95)
    place(sfx, growl(1.8), 31.0, 0.7)
    place(sfx, kettle(1.9), 31.05, 0.5)
    place(sfx, creak(0.6, 100), 33.0, 0.6)
    place(sfx, slide_whistle(1400, 300, 0.45), 33.6, 0.3)
    place(sfx, crash(), 34.04, 0.9)
    for k in range(3):
        place(sfx, tweet(), 34.3 + k * 0.16, 0.5, 0.3)
    # REVEAL
    place(sfx, whoosh(0.25), 34.75, 0.7)
    day_music(35.0, 41.3, 0.55)
    place(sfx, crunch(), 36.1, 0.8)
    place(sfx, crunch(), 36.4, 0.8)
    place(sfx, sting(), 37.7, 0.75)
    place(sfx, chime_up(0.25, 96), 39.05, 0.25)
    place(sfx, chime_up(0.6, 79), 39.6, 0.3)
    place(sfx, sad_trombone(), 38.6, 0.3)
    place(sfx, thump(90, 0.25), 40.05, 0.4)
    # SCOREBOARD
    place(sfx, whoosh(0.4), 41.25, 0.6)
    place(sfx, fanfare(), 41.4, 0.7)
    place(sfx, pop(500, 1100, 0.12), 41.95, 0.4)
    # TEASER
    drone(43.9, 2.2, 0.9)
    place(sfx, click(), 44.4, 0.4)
    place(sfx, pop(400, 900, 0.12), 44.9, 0.4)


cues()

# simple sidechain-ish ducking: music dips when SFX are loud
sfx_env = lp_fast(np.abs(sfx).mean(axis=1), 2400)
duck = 1 / (1 + 4 * sfx_env)
# dialogue: music ducks hard under voices, ambience/SFX dip a little
with wave.open(os.path.join(os.path.dirname(__file__), '..', 'assets', 'voices', 'voice_track.wav')) as w:
    vo = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float64) / 32768
vo = np.concatenate([vo, np.zeros(max(0, N - len(vo)))])[:N]
v_env = np.clip(lp_fast(np.abs(vo), 4800) * 8, 0, 1)
v_env = np.maximum(v_env, np.roll(v_env, int(0.15 * SR)))  # hold the duck a little after each phrase
mix = mus * (duck * (1 - 0.7 * v_env))[:, None] * 0.7 + sfx * (1 - 0.35 * v_env)[:, None] * 0.8 + vo[:, None] * 1.0
mix /= max(1e-6, np.abs(mix).max()) / 0.9
out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'audio', 'mix_raw_voiced.wav')
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out)
