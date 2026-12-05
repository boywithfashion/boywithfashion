"""Generate the episode's dialogue with Kokoro TTS (Apache-2.0) using the series' fixed voices.

Writes:
  assets/voices/<id>.wav        one trimmed, pitch-shifted clip per line (48 kHz mono)
  assets/voices/voice_track.wav all lines placed on the episode timeline
  js/voice_data.js              lip-sync envelopes (30 fps) + one-word-at-a-time caption timings

Usage: python3 -I tools/make_voices.py <kokoro_dir>
"""
import json, os, subprocess, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'assets', 'voices')
RAW = os.path.join(OUT, 'raw')
SR = 48000
FPS = 30
DUR = 46.1

# Fixed forever (series bible): voice, speed, pitch factor
VOICES = {
    'rudy': ('am_puck', 1.10, 1.18),
    'mia': ('af_nicole', 1.00, 1.33),
    'mom': ('af_heart', 1.05, 1.00),
}

# (id, speaker, start_seconds, text, mode)  mode: 'scene' = on-screen lip-sync, 'vo' = voice-over
LINES = [
    ('l01', 'rudy', 0.15, "Okay... this looks bad.", 'vo'),
    ('l02', 'rudy', 1.55, "Let me explain.", 'vo'),
    ('l03', 'mom', 3.45, "These are for the bake sale.", 'scene'),
    ('l04', 'mom', 5.05, "Nobody touches them!", 'scene'),
    ('l05', 'mom', 6.35, "Especially YOU, Rudy.", 'scene'),
    ('l06', 'rudy', 8.35, "Who, me? Never!", 'scene'),
    ('l07', 'rudy', 10.1, "Eight cookies. Just sitting there.", 'vo'),
    ('l08', 'rudy', 12.0, "Relax. I've got a plan.", 'scene'),
    ('l09', 'mia', 14.3, "Mm-hm. Sure you do.", 'scene'),
    ('l10', 'rudy', 17.2, "Two A.M. Operation Cookie.", 'vo'),
    ('l11', 'rudy', 19.0, "Quiet... quiet... ninja mode.", 'scene'),
    ('l12', 'rudy', 21.9, "Chair.", 'scene'),
    ('l13', 'rudy', 22.7, "Crate.", 'scene'),
    ('l14', 'rudy', 23.25, "Book.", 'scene'),
    ('l15', 'rudy', 23.72, "Genius!", 'scene'),
    ('l16', 'rudy', 25.25, "Don't look down. Don't look down!", 'scene'),
    ('l17', 'rudy', 26.75, "Come to papa...", 'scene'),
    ('l18', 'rudy', 27.65, "Huh?", 'scene'),
    ('l19', 'rudy', 28.2, "Wait... MIA?!", 'vo'),
    ('l20', 'rudy', 29.9, "Uh-oh.", 'scene'),
    ('l21', 'mom', 31.1, "RUDYYYY!", 'scene'),
    ('l22', 'rudy', 33.05, "Whoa, whoa, WHOAAA!", 'scene'),
    ('l23', 'mia', 34.95, "Looking for this?", 'scene'),
    ('l24', 'mia', 36.75, "Too easy.", 'scene'),
    ('l25', 'mom', 38.25, "Mia, sweetie...?", 'scene'),
    ('l26', 'mia', 39.1, "Hi, Mommy!", 'scene'),
    ('l28', 'mom', 40.1, "Rudy. Bed. Now.", 'scene'),
    ('l29', 'mia', 41.7, "Mia, one. Rudy... zero.", 'scene'),
    ('l30', 'rudy', 44.35, "Wait... who is THAT?", 'vo'),
]


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def read_wav(p):
    with wave.open(p) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768
        return a.reshape(-1, w.getnchannels()).mean(axis=1), w.getframerate()


def write_wav(p, a, sr=SR):
    with wave.open(p, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype('<i2').tobytes())


def main():
    from kokoro_onnx import Kokoro
    kd = sys.argv[1]
    k = Kokoro(os.path.join(kd, 'kokoro-v1.0.onnx'), os.path.join(kd, 'voices-v1.0.bin'))
    os.makedirs(RAW, exist_ok=True)
    track = np.zeros(int(DUR * SR) + SR * 3)
    env = {s: [0.0] * int(DUR * FPS + 1) for s in VOICES}
    caps, report = [], []
    for lid, who, at, text, mode in LINES:
        voice, speed, pf = VOICES[who]
        samples, sr = k.create(text, voice=voice, speed=speed, lang='en-us')
        raw = os.path.join(RAW, f'{lid}.wav')
        write_wav(raw, np.asarray(samples, np.float32), sr)
        out = os.path.join(OUT, f'{lid}.wav')
        trim = ('silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,'
                'areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse')
        af = (f'asetrate={sr}*{pf},aresample={SR},atempo={1/pf:.5f},' if pf != 1 else f'aresample={SR},') + trim
        run(['ffmpeg', '-y', '-i', raw, '-af', af, '-ac', '1', '-ar', str(SR), out])
        a, _ = read_wav(out)
        a = a / max(1e-6, np.abs(a).max()) * 0.9
        d = len(a) / SR
        i = int(at * SR)
        track[i:i + len(a)] += a
        # lip-sync envelope (RMS per video frame, normalised per line)
        if mode == 'scene':
            hop = SR // FPS
            rms = np.array([np.sqrt(np.mean(a[j:j + hop] ** 2)) for j in range(0, len(a), hop)])
            rms = np.clip(rms / max(1e-6, np.percentile(rms, 90)), 0, 1.2)
            for f, v in enumerate(rms):
                gi = int(round(at * FPS)) + f
                if gi < len(env[who]):
                    env[who][gi] = round(float(max(env[who][gi], v)), 3)
        # captions: one word at a time, time split by word length, gaps follow the audio energy
        words = text.replace('...', '… ').split()
        weights = np.array([max(2, len(w.strip('.,!?…'))) + (2 if w[-1:] in '.,!?…' else 0) for w in words], float)
        bounds = np.concatenate([[0], np.cumsum(weights) / weights.sum()]) * d
        for wi, w in enumerate(words):
            caps.append({'w': w.replace('…', '...'), 't0': round(at + bounds[wi], 3), 't1': round(at + bounds[wi + 1], 3), 'who': who})
        report.append((lid, who, at, round(d, 2), round(at + d, 2), text))
    track = track[: int(DUR * SR)]
    write_wav(os.path.join(OUT, 'voice_track.wav'), track)
    with open(os.path.join(ROOT, 'js', 'voice_data.js'), 'w') as f:
        f.write('/* generated by tools/make_voices.py — do not edit */\n')
        f.write('window.RM = window.RM || {};\n')
        f.write(f'RM.VOICE = {{fps: {FPS}, env: {json.dumps(env, separators=(",", ":"))}}};\n')
        f.write(f'RM.CAPTIONS = {json.dumps(caps, separators=(",", ":"))};\n')
    for r in report:
        print(*r)
    # overlap check
    rep = sorted(report, key=lambda r: r[2])
    for a, b in zip(rep, rep[1:]):
        if a[4] > b[2] - 0.05:
            print('OVERLAP', a[0], b[0], a[4], b[2])


main()
