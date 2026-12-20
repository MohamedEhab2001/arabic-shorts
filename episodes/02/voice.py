"""Offline scratch takes. Only the local cache contains sound."""
import json, wave, sys, hashlib
from pathlib import Path
from piper_tts import PiperVoice
out = Path(__file__).resolve().parent/'renders'
model = None
for text in json.loads(Path(sys.argv[1]).read_text(encoding='utf8')):
    take = out/(hashlib.sha256(text.encode()).hexdigest()+'.wav')
    if not take.exists():
        model = model or PiperVoice.load(str(out/'k.onnx'))
        with wave.open(str(take.with_suffix('.tmp')), 'wb') as f:
            model.synthesize_wav(text, f)
        take.with_suffix('.tmp').replace(take)
