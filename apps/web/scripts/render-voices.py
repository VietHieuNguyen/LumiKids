"""Render approved Vietnamese lines locally with one Piper session."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import wave

from piper_tts import PiperVoice, SynthesisConfig

voice = PiperVoice.load(sys.argv[1])
out = Path("public/audio/vi")
out.mkdir(parents=True, exist_ok=True)
config = SynthesisConfig(length_scale=1.18, noise_scale=0.45, noise_w_scale=0.3)
manifest = {}
for text in json.load(sys.stdin):
    key = hashlib.sha256(("vais1000-1.18-v1:" + text).encode()).hexdigest()[:16]
    dest = out / (key + ".mp3")
    if not dest.exists():
        audio = io.BytesIO()
        with wave.open(audio, "wb") as wav:
            voice.synthesize_wav(text, wav, syn_config=config)
        encoded = subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-ac", "1",
             "-b:a", "64k", "-f", "mp3", "pipe:1"],
            input=audio.getvalue(), stdout=subprocess.PIPE, check=True,
        )
        dest.write_bytes(encoded.stdout)
    manifest[text] = key
print(json.dumps(manifest, ensure_ascii=False))
