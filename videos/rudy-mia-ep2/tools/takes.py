"""Generate several expressive Chatterbox takes per line and keep the one whose transcript matches the script best.

Needs its own venv (Python 3.11): chatterbox-tts, torch (CPU), torchaudio, faster-whisper, 'setuptools<81'.
Voices are cloned from tools/voice_refs/ref_<who>.wav; each try is [text as spoken, exaggeration, cfg_weight].
Usage: <venv>/bin/python -I tools/takes.py tools/voice_jobs_ep2.json <out_dir>/best.json   (takes go next to best.json)
"""
import os, re, sys, json, torch, torchaudio
from chatterbox.tts import ChatterboxTTS
from faster_whisper import WhisperModel
REFS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voice_refs')
V = os.path.dirname(os.path.abspath(sys.argv[2]))
tts = ChatterboxTTS.from_pretrained(device='cpu')
asr = WhisperModel('small.en', device='cpu', compute_type='int8')
norm = lambda s: re.sub(r'[^a-z ]', '', s.lower().replace('-', ' ')).split()
def score(target, heard):
    a, b = norm(target), norm(heard)
    a = [re.sub(r'(.)\1+', r'\1', w) for w in a]; b = [re.sub(r'(.)\1+', r'\1', w) for w in b]
    hit = sum(1 for w in a if w in b)
    return hit / max(1, len(a)) - 0.1 * max(0, len(b) - len(a))
jobs = json.load(open(sys.argv[1]))
out = {}
for j in jobs:
    best = None
    for n, (spoken, ex, cfg) in enumerate(j['tries']):
        torch.manual_seed(100 + n)
        wav = tts.generate(spoken, audio_prompt_path=f"{REFS}/ref_{j['who']}.wav", exaggeration=ex, cfg_weight=cfg)
        p = f"{V}/take_{j['id']}_{n}.wav"; torchaudio.save(p, wav, tts.sr)
        heard = ' '.join(s.text.strip() for s in asr.transcribe(p, beam_size=5, language='en')[0])
        sc = score(j['check'], heard)
        print(j['id'], n, round(sc, 2), '|', spoken, '->', heard, flush=True)
        if best is None or sc > best[0]: best = (sc, p, heard)
        if sc >= 1.0: break
    out[j['id']] = {'path': best[1], 'score': best[0], 'heard': best[2]}
json.dump(out, open(sys.argv[2], 'w'), indent=1)
