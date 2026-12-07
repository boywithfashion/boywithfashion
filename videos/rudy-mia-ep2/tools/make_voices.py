"""Build the episode's dialogue track from expressive Chatterbox takes and retime the episode around it.

Voices: Chatterbox TTS (MIT licence) cloning each character from a fixed reference clip
(tools/voice_refs/ref_<who>.wav, made with Kokoro: rudy am_puck 0.95 x1.26, mia af_nicole 0.9 x1.38,
mom af_heart 0.95 x1.06), with a per-line emotion level. Several takes per line are made and the one
whose speech-recognition transcript matches the script is kept (tools/takes.py, run in its own venv).

Each shot is stretched just enough that its line fits, so the pacing follows the voices.
Writes:
  assets/voices/voice_track.wav  all lines on the new timeline (48 kHz mono)
  js/voice_data.js               time warp + lip-sync envelopes (30 fps) + one-word captions
  assets/voices/timing.json      the warp, for tools/make_audio.py

Usage: python3 -I tools/make_voices.py <best_takes.json>
"""
import json, os, subprocess, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'assets', 'voices')
SR = 48000
FPS = 30

# shot boundaries of the animation as authored in js/story.js (seconds)
SHOTS = [0, 2.4, 4.4, 6.6, 8.5, 10.8, 12.8, 15.2, 16.8, 19.6, 21.2, 23.3, 25.3, 27.5, 29.7, 31.3, 33.4, 35.0]

# (id, speaker, start on the authored timeline, caption text, mode)
LINES = [
    ('l01', 'rudy', 0.12, "Something... is living in our attic.", 'scene'),
    ('l02', 'rudy', 2.55, "Every night. Three A.M.", 'vo'),
    ('l03', 'rudy', 4.55, "And our food keeps disappearing!", 'scene'),
    ('l04', 'mia', 6.75, "Probably a ghost.", 'scene'),
    ('l05', 'rudy', 8.65, "Relax. I've got a plan.", 'scene'),
    ('l06', 'rudy', 10.95, "Ghost trap. Cookie bait.", 'scene'),
    ('l07', 'rudy', 13.1, "Come on... come on...", 'scene'),
    ('l08', 'rudy', 15.55, "GOT YOU!", 'scene'),
    ('l09', 'rudy', 17.3, "Okay ghost... show yourself.", 'scene'),
    ('l10', 'rudy', 20.25, "A... kitten?", 'scene'),
    ('l11', 'mia', 21.35, "Her name is Cookie.", 'scene'),
    ('l12', 'mom', 23.5, "Oh! RUDY!!", 'scene'),
    ('l13', 'mom', 25.55, "Aww... we're keeping her!", 'scene'),
    ('l14', 'mom', 27.6, "And YOU... clean the litter box.", 'scene'),
    ('l15', 'mia', 29.85, "Too easy.", 'scene'),
]
PAD = 0.3  # breathing room after a line before the shot cuts


def load(p):
    tmp = p + '.48k.wav'
    trim = ('silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02,'
            'areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06,areverse')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-af', f'aresample={SR},{trim}', '-ac', '1', tmp], check=True)
    with wave.open(tmp) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768
    os.remove(tmp)
    return a / max(1e-6, np.abs(a).max()) * 0.9


def main():
    best = json.load(open(sys.argv[1]))
    clips = {lid: load(best[lid]['path']) for lid, *_ in LINES}
    # stretch factor per shot so each line fits after its (stretched) start
    k = []
    for i in range(len(SHOTS) - 1):
        a, b = SHOTS[i], SHOTS[i + 1]
        f = 1.0
        for lid, who, at, text, mode in LINES:
            if a <= at < b:
                rel, d = at - a, len(clips[lid]) / SR
                f = max(f, (rel + d + PAD) / (b - a))
        k.append(round(f, 4))
    new = [0.0]
    for i in range(len(k)):
        new.append(round(new[-1] + (SHOTS[i + 1] - SHOTS[i]) * k[i], 3))
    warp = lambda x: float(np.interp(x, SHOTS, new))
    dur = new[-1]
    track = np.zeros(int(dur * SR) + SR)
    env = {s: [0.0] * int(dur * FPS + 2) for s in ('rudy', 'mia', 'mom')}
    caps = []
    for lid, who, at, text, mode in LINES:
        a = clips[lid]
        t0 = warp(at)
        i = int(t0 * SR)
        track[i:i + len(a)] += a
        d = len(a) / SR
        if mode == 'scene':
            hop = SR // FPS
            rms = np.array([np.sqrt(np.mean(a[j:j + hop] ** 2)) for j in range(0, len(a), hop)])
            rms = np.clip(rms / max(1e-6, np.percentile(rms, 90)), 0, 1.2)
            for f, v in enumerate(rms):
                gi = int(round(t0 * FPS)) + f
                if gi < len(env[who]):
                    env[who][gi] = round(float(max(env[who][gi], v)), 3)
        words = text.replace('...', '… ').split()
        wts = np.array([max(2, len(w.strip('.,!?…'))) + (2 if w[-1:] in '.,!?…' else 0) for w in words], float)
        bounds = np.concatenate([[0], np.cumsum(wts) / wts.sum()]) * d
        for wi, w in enumerate(words):
            caps.append({'w': w.replace('…', '...'), 't0': round(t0 + bounds[wi], 3), 't1': round(t0 + bounds[wi + 1], 3), 'who': who})
        print(lid, who, round(t0, 2), round(d, 2), best[lid]['heard'])
    track = track[: int(dur * SR)]
    with wave.open(os.path.join(OUT, 'voice_track.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(track, -1, 1) * 32767).astype('<i2').tobytes())
    json.dump({'old': SHOTS, 'new': new, 'duration': dur}, open(os.path.join(OUT, 'timing.json'), 'w'))
    with open(os.path.join(ROOT, 'js', 'voice_data.js'), 'w') as f:
        f.write('/* generated by tools/make_voices.py — do not edit */\n')
        f.write('window.RM = window.RM || {};\n')
        f.write(f'RM.WARP = {json.dumps({"old": SHOTS, "new": new})};\n')
        f.write(f'RM.DURATION_OUT = {dur};\n')
        f.write(f'RM.VOICE = {{fps: {FPS}, env: {json.dumps(env, separators=(",", ":"))}}};\n')
        f.write(f'RM.CAPTIONS = {json.dumps(caps, separators=(",", ":"))};\n')
    print('duration', dur, 'stretch', k)


main()
