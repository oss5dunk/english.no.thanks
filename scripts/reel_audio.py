"""Small audio helpers shared by the export script (no dependency on local Claude skills)."""
import hashlib
import shutil
import wave

import numpy as np

FPS = 30
SR = 24000
MAX_SECONDS = 59.0


def ffmpeg_exe():
    p = shutil.which("ffmpeg")
    if p:
        return p
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def read_wav(path):
    with wave.open(path, "rb") as w:
        assert w.getsampwidth() == 2 and w.getnchannels() == 1
        sr = w.getframerate()
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return a, sr


def write_wav(path, a, sr=SR):
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())


def sent_id(ep_id, si, ki, text):
    h = hashlib.md5(text.encode("utf-8")).hexdigest()[:8]
    return f"{ep_id}_s{si}_{ki}_{h}"
