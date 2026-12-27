"""Pre-render approved public prompts. No model or Python is needed at runtime."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

from vieneu import Vieneu

out = Path("public/audio/vi")
out.mkdir(parents=True, exist_ok=True)
voice = "Mỹ Duyên"
engine = None
manifest = {}
for text in json.load(sys.stdin):
    key = hashlib.sha256(f"vieneu-v3-turbo:{voice}:v1:{text}".encode()).hexdigest()[:16]
    dest = out / (key + ".mp3")
    if not dest.exists():
        if engine is None:
            engine = Vieneu(backend="onnx")
        audio = engine.infer(text, voice=voice, temperature=0.87)
        encoded = subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", str(engine.sample_rate),
             "-ac", "1", "-i", "pipe:0", "-af", "loudnorm=I=-18:TP=-2:LRA=7",
             "-ar", "24000", "-b:a", "80k", "-f", "mp3", "pipe:1"],
            input=audio.astype("<f4").tobytes(), stdout=subprocess.PIPE, check=True,
        )
        temp = dest.with_suffix(".tmp")
        temp.write_bytes(encoded.stdout)
        temp.replace(dest)
    manifest[text] = key
print(json.dumps(manifest, ensure_ascii=False))
