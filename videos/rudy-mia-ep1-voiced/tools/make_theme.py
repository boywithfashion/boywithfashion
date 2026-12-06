"""Rudy & Mia theme music, synthesized from scratch with numpy (no samples, no licences).

The idea is call and response, like the two of them:
  Rudy  = bouncy ukulele + whistle line, a bit cheeky, jumps upward ("I've got a plan!")
  Mia   = sparkly bells answering one octave higher, built on her fixed sting
  Both  = the same hook together, then a button hit.

Writes (48 kHz stereo WAV, raw, normalised later by ffmpeg):
  assets/audio/theme_full_raw.wav   ~8 s  full theme (channel trailer, long videos, end of a short)
  assets/audio/theme_logo_raw.wav   ~2.4 s sonic logo (Rudy motif + Mia sparkle), for the end card

Usage: python3 -I tools/make_theme.py
"""
import os, wave
import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'assets', 'audio')
rng = np.random.default_rng(7)
BPM = 132
B = 60 / BPM  # one beat


def t_(d):
    return np.arange(int(d * SR)) / SR


def midi(m):
    return 440 * 2 ** ((m - 69) / 12)


def lp(x, k):
    k = max(1, int(k))
    c = np.cumsum(np.insert(x, 0, 0))
    return np.concatenate([(c[k:] - c[:-k]) / k, np.zeros(k - 1)])


def saw(f, t):
    return 2 * (np.cumsum(np.broadcast_to(f, t.shape) / SR) % 1) - 1


def pluck(f, d=0.4, bright=1.0):
    t = t_(d)
    s = sum(np.sin(2 * np.pi * f * h * t) * 0.6 ** (h - 1) * np.exp(-t * (5 + h * 4 * bright)) for h in range(1, 7))
    return s * np.minimum(1, t / 0.003)


def bell(f, d=1.0):
    t = t_(d)
    s = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6)
         + 0.25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 12))
    return s * np.exp(-t * 3.2) * np.minimum(1, t / 0.002)


def whistle(f, d):
    """Rudy's whistle: sine with a little scoop up into the note and vibrato."""
    t = t_(d)
    scoop = 1 - 0.06 * np.exp(-t * 40)
    vib = 1 + 0.008 * np.sin(2 * np.pi * 6 * t) * np.minimum(1, t / 0.15)
    s = np.sin(2 * np.pi * np.cumsum(f * scoop * vib) / SR)
    s += 0.15 * np.sin(2 * 2 * np.pi * np.cumsum(f * scoop * vib) / SR)
    return s * np.minimum(1, t / 0.02) * np.minimum(1, (d - t) / 0.04)


def bass(f, d=0.3):
    t = t_(d)
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 6) * np.minimum(1, t / 0.005)


def kick():
    t = t_(0.25)
    f = 55 * (1 + 2.5 * np.exp(-t * 35))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)


def clap():
    d = 0.18
    t = t_(d)
    n = rng.uniform(-1, 1, len(t))
    burst = np.zeros_like(t)
    for o in (0, 0.01, 0.02):
        burst += np.exp(-np.clip(t - o, 0, None) * 60) * (t >= o)
    return (n - lp(n, 6)) * burst * 0.5


def shaker():
    t = t_(0.05)
    n = rng.uniform(-1, 1, len(t))
    return (n - lp(n, 3)) * np.exp(-t * 90) * 0.5


def slide_up(d=0.35):
    t = t_(d)
    f = np.linspace(500, 1400, len(t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) * 0.35


def mia_sting():
    """Identical to Mia's sting in make_audio.py (series rule: never changes)."""
    out = np.zeros(int(1.6 * SR))
    for i, m in enumerate([84, 88, 91, 96]):
        b = bell(midi(m), 1.2) * 0.5
        j = int(i * 0.06 * SR)
        out[j:j + len(b)] += b[:len(out) - j]
    b = bell(midi(103), 1.0) * 0.3
    j = int(0.26 * SR)
    out[j:j + len(b)] += b
    return out


def button():
    """Final 'ta-da' hit: bright chord stab + kick + cymbal tail."""
    d = 1.4
    t = t_(d)
    s = np.zeros_like(t)
    for m in (60, 64, 67, 72, 76):
        s += lp(saw(midi(m), t) + saw(midi(m) * 1.004, t), 4) * 0.09
    s *= np.exp(-t * 2.6) * np.minimum(1, t / 0.004)
    k = kick()
    s[:len(k)] += k * 0.9
    n = rng.uniform(-1, 1, len(t))
    s += (n - lp(n, 2)) * np.exp(-t * 3) * 0.12
    return s


class Mix:
    def __init__(self, dur):
        self.b = np.zeros((int(dur * SR), 2))

    def put(self, sig, at, gain=1.0, pan=0.0):
        i = int(at * SR)
        sig = sig[:max(0, len(self.b) - i)]
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        self.b[i:i + len(sig), 0] += sig * gain * l * 1.414
        self.b[i:i + len(sig), 1] += sig * gain * r * 1.414


# Rudy's motif (8th notes, C major): "da-da da-DUM, da-da-DAAA" -> cheeky leap up to the 6th
RUDY = [(72, .5), (72, .5), (76, .5), (79, 1.0), (77, .5), (76, .5), (81, 1.5)]   # beats
# Mia's answer: same rhythm idea, an octave up on bells, ending on her sparkle
MIA = [(84, .5), (88, .5), (86, .5), (84, .5), (91, 1.0)]
CHORDS = [(48, (60, 64, 67)), (53, (60, 65, 69)), (45, (57, 60, 64)), (43, (55, 59, 62))]  # C F Am G


def groove(m, t0, bars, gain=1.0):
    """Ukulele off-beat strums, bass, kick on 1 and 3, clap on 2 and 4, shaker 16ths."""
    for bar in range(bars):
        root, ch = CHORDS[bar % 4]
        for beat in range(4):
            t = t0 + (bar * 4 + beat) * B
            if beat in (0, 2):
                m.put(kick(), t, 0.55 * gain)
                m.put(bass(midi(root - 12 if beat == 0 else root - 5), 0.35), t, 0.5 * gain)
            else:
                m.put(clap(), t, 0.2 * gain, 0.1)
            for k, n in enumerate(ch):
                m.put(pluck(midi(n), 0.25), t + B / 2 + k * 0.01, 0.10 * gain, -0.35)
            for s in range(4):
                m.put(shaker(), t + s * B / 4, (0.03 if s % 2 else 0.018) * gain, 0.45)


def line(m, notes, t0, voice, gain, pan):
    t = t0
    for n, beats in notes:
        d = beats * B
        if voice == 'rudy':
            m.put(pluck(midi(n - 12), d + 0.2, 1.2), t, 0.16 * gain, pan)   # ukulele doubles the whistle
            m.put(whistle(midi(n), d * 0.92), t, 0.24 * gain, pan)
        else:
            m.put(bell(midi(n), d + 0.6), t, 0.20 * gain, pan)
        t += d
    return t


def theme_full():
    # 8 s: pickup | Rudy (2 bars) | Mia answers (1 bar + sting) | both together (2 bars) | button
    dur = 8.6
    m = Mix(dur)
    m.put(slide_up(0.35), 0.0, 0.8, -0.2)                      # pickup "whee"
    t0 = 0.35
    groove(m, t0, 6)
    line(m, RUDY, t0, 'rudy', 1.0, -0.25)                      # bars 1-2: Rudy
    tm = t0 + 8 * B
    end = line(m, MIA, tm, 'mia', 1.0, 0.3)                    # bar 3: Mia answers
    m.put(mia_sting(), end - 0.5 * B, 0.55, 0.3)               # her signature sparkle
    tb = t0 + 12 * B                                           # bars 4-5: together
    line(m, RUDY, tb, 'rudy', 0.9, -0.2)
    line(m, [(n + 12, b) for n, b in RUDY], tb, 'mia', 0.55, 0.3)
    m.put(button(), t0 + 20 * B, 0.8)                          # bar 6 downbeat: ta-da
    return m.b


def theme_logo():
    # 2.4 s: Rudy's first 4 notes, Mia's sparkle on top, button
    dur = 2.6
    m = Mix(dur)
    t = 0.05
    for n, beats in RUDY[:4]:
        d = beats * B * 0.85
        m.put(pluck(midi(n - 12), d + 0.2, 1.2), t, 0.18, -0.2)
        m.put(whistle(midi(n), d * 0.92), t, 0.18, -0.2)
        t += d
    m.put(mia_sting(), t - 0.12, 0.6, 0.3)
    m.put(button(), t + 0.15, 0.7)
    return m.b


def write(path, a):
    a = a / max(1e-6, np.abs(a).max()) * 0.89
    fade = int(0.08 * SR)
    a[-fade:] *= np.linspace(1, 0, fade)[:, None]
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((a * 32767).astype('<i2').tobytes())


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    write(os.path.join(OUT, 'theme_full_raw.wav'), theme_full())
    write(os.path.join(OUT, 'theme_logo_raw.wav'), theme_logo())
    print('ok')
