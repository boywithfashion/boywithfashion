"""Synthesize the whole soundtrack for Rudy & Mia ep2 (music bed + cartoon SFX).

Everything is generated from scratch with numpy, so there are no licensing questions.
Output: assets/audio/mix_raw.wav (then loudness-normalised to -14 LUFS by ffmpeg).
"""
import numpy as np, wave, os, sys

SR = 48000
import json
_TM = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'assets', 'voices', 'timing.json')))
WARP = lambda x: float(np.interp(x, _TM['old'], _TM['new']))  # authored cue time -> output time
DUR = _TM['duration']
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


def place(buf, sig, at, gain=1.0, pan=0.0, warped=True):
    i = int((WARP(at) if warped else at) * SR)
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
    t0, t1 = WARP(t0), WARP(t1)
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
                place(mus, pluck(midi(m), 0.3) * 0.12, t + k * 0.012, gain, -0.3, warped=False)
        if i % 4 == 0:
            place(mus, bass(midi(ch[0] - 24), 0.45) * 0.45, t, gain, warped=False)
        if i % 4 == 2:
            place(mus, bass(midi(ch[2] - 24), 0.3) * 0.3, t, gain, warped=False)
        if i % 2 == 0:
            place(mus, pluck(midi(melody[(i // 2) % 16]), 0.35, 1.4) * 0.13, t, gain, 0.25, warped=False)
        # shaker
        place(mus, lp_fast(noise(0.05), 1) * np.exp(-t_(0.05) * 80) * 0.06, t + BEAT / 4, gain, 0.4, warped=False)
        t += BEAT / 2
        i += 1


def sneak_music(t0, t1, gain=1.0):
    t0, t1 = WARP(t0), WARP(t1)
    line = [57, 0, 60, 0, 64, 0, 63, 62, 57, 0, 60, 0, 59, 0, 56, 0]
    i, t = 0, t0
    b = BEAT * 1.0
    while t < t1:
        m = line[i % 16]
        if m:
            place(mus, pluck(midi(m), 0.18, 2.5) * 0.22, t, gain, -0.2, warped=False)
        if i % 4 == 0:
            place(mus, bass(midi(45), 0.25) * 0.4, t, gain, warped=False)
        if i % 2 == 1:
            place(mus, tick(0.02, 5200) * 0.05, t, gain, 0.5, warped=False)
        t += b / 2
        i += 1


def drone(t0, d, gain=1.0):
    t0, d = WARP(t0), WARP(t0 + d) - WARP(t0)
    t = t_(d)
    s = np.zeros_like(t)
    for m, a in [(45, 0.3), (52, 0.2), (57, 0.12), (58, 0.06)]:
        s += lp_fast(saw(midi(m) * (1 + 0.003 * np.sin(2 * np.pi * 0.3 * t)), t), 20) * a
    s *= np.minimum(1, t / 0.6) * np.minimum(1, (d - t) / 0.4)
    place(mus, s, t0, gain, warped=False)
    for k, m in enumerate([81, 84, 83, 79, 81]):
        place(mus, bell(midi(m), 0.9) * 0.18, t0 + 0.3 + k * 0.38, gain, 0.3, warped=False)


# ---------------- ep2 extras ----------------
def meow(d=0.55):
    t = t_(d)
    f = 620 + 380 * np.sin(np.pi * np.clip(t / d, 0, 1)) - 200 * (t / d)
    ph = np.cumsum(f) / SR
    s = sum(np.sin(2 * np.pi * h * ph) * (0.7 ** (h - 1)) for h in range(1, 6))
    vib = 1 + 0.1 * np.sin(2 * np.pi * 7 * t)
    return lp_fast(s * vib, 3) * np.minimum(1, t / 0.04) * np.minimum(1, (d - t) / 0.12) * 0.5


def scratch(d=0.5):
    t = t_(d)
    n = noise(d)
    am = (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 11 * t))) * np.exp(-((t % (1 / 11)) * 40))
    return (n - lp_fast(n, 3)) * am * np.sin(np.pi * t / d) * 0.9


def logo():
    with wave.open(os.path.join(os.path.dirname(__file__), '..', 'assets', 'audio', 'theme_logo.wav')) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float64) / 32768
    return a.reshape(-1, 2).mean(axis=1)


def creepy_bed(t0, t1, gain=1.0):
    """Low drone + a slow music-box line: the scary night bed."""
    t0, t1 = WARP(t0), WARP(t1)
    d = t1 - t0
    t = t_(d)
    s = np.zeros_like(t)
    for m, a in [(40, 0.3), (47, 0.18), (52, 0.1)]:
        s += lp_fast(saw(midi(m) * (1 + 0.003 * np.sin(2 * np.pi * 0.25 * t)), t), 24) * a
    s *= np.minimum(1, t / 0.5) * np.minimum(1, (t1 - t0 - t) / 0.3)
    place(mus, s, t0, gain * 0.8, warped=False)
    line = [76, 75, 72, 0, 71, 72, 67, 0]
    k, tt = 0, t0 + 0.2
    while tt < t1 - 0.4:
        m = line[k % 8]
        if m:
            place(mus, bell(midi(m), 1.0) * 0.16, tt, gain, 0.3, warped=False)
        tt += 0.42
        k += 1


# ---------------- cue sheet ----------------
def cues():
    # HOOK: 3 AM hallway, eyes in the hatch
    place(sfx, hit(45) * 0.8, 0.0, 0.85)
    place(sfx, heartbeat(), 0.35, 0.5)
    place(sfx, heartbeat(), 1.15, 0.5)
    creepy_bed(0.0, 4.4, 0.9)
    # bedroom scratching
    place(sfx, tick(0.05, 1200), 2.4, 0.3)
    for k in range(3):
        place(sfx, scratch(0.45), 2.55 + k * 0.6, 0.55, -0.6 + k * 0.6)
    # kitchen morning
    place(sfx, whoosh(0.3), 4.35, 0.5)
    day_music(4.5, 12.7, 0.85)
    place(sfx, pop(1200, 400, 0.15), 4.7, 0.5)
    place(sfx, slurp(0.6), 6.75, 0.4)
    place(sfx, whoosh(0.2), 6.55, 0.5)
    place(sfx, hit(38) * 0.5, 8.5, 0.35)
    place(sfx, bell(midi(88), 1.0) * 0.6, 9.2, 0.5)
    place(sfx, pop(500, 900, 0.1), 9.18, 0.4)
    # setting the trap
    place(sfx, whoosh(0.25), 10.75, 0.5)
    place(sfx, step(0.08, False), 11.2, 0.5)
    place(sfx, pop(700, 300, 0.12), 11.45, 0.45)
    # 3 AM again: waiting
    sneak_music(12.8, 15.2, 0.8)
    creepy_bed(12.8, 15.3, 0.8)
    place(sfx, creak(0.9, 70), 13.7, 0.7)
    place(sfx, bell(midi(93), 1.4), 14.35, 0.25)
    for k in range(3):
        place(sfx, heartbeat(), 14.4 + k * 0.42, 0.55)
    # drop + THUD
    place(sfx, slide_whistle(1400, 400, 0.22), 15.2, 0.35)
    place(sfx, whoosh(0.15), 15.38, 0.6)
    place(sfx, thump(60, 0.5), 15.52, 1.0)
    place(sfx, crash() * 0.4, 15.52, 0.5)
    place(sfx, chime_up(0.25, 84), 15.62, 0.25)
    # growling box
    creepy_bed(16.8, 19.6, 0.9)
    place(sfx, growl(1.4), 16.85, 0.55)
    for k in range(6):
        place(sfx, thump(120, 0.12), 16.9 + k * 0.23, 0.3)
    for k in range(4):
        place(sfx, heartbeat(), 18.0 + k * 0.38, 0.6)
    place(sfx, creak(0.6, 110), 18.9, 0.45)
    # reveal: kitten
    place(sfx, chime_up(0.6, 79), 19.6, 0.35)
    place(sfx, meow(0.6), 19.72, 0.85, 0.1)
    day_music(19.9, 23.25, 0.5)
    place(sfx, step(0.07), 21.25, 0.3, 0.4)
    place(sfx, step(0.07), 21.45, 0.3, 0.4)
    place(sfx, meow(0.4), 22.35, 0.5, 0.1)
    # lights on, Mom
    place(sfx, click(), 23.28, 0.9)
    place(sfx, hit(50), 23.32, 0.9)
    place(sfx, growl(1.6), 23.5, 0.6)
    place(sfx, kettle(1.6), 23.55, 0.45)
    # Mia + kitten melt Mom
    place(sfx, whoosh(0.2), 25.25, 0.5)
    day_music(25.4, 31.3, 0.5)
    place(sfx, chime_up(0.25, 96), 25.4, 0.25)
    place(sfx, chime_up(0.6, 79), 25.85, 0.3)
    place(sfx, meow(0.35), 26.95, 0.4, 0.2)
    place(sfx, sad_trombone(), 28.85, 0.35)
    place(sfx, whoosh(0.2), 29.65, 0.6)
    place(sfx, sting(), 30.55, 0.75)
    # scoreboard with the Rudy & Mia sonic logo
    place(sfx, whoosh(0.4), 31.25, 0.6)
    place(sfx, logo(), 31.35, 0.75)
    place(sfx, pop(500, 1100, 0.12), 31.85, 0.4)
    # teaser
    drone(33.4, 1.6, 0.9)
    place(sfx, click(), 33.55, 0.4)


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
out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'audio', 'mix_raw.wav')
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out)
