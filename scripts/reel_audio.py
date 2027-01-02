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


def clean_voice(x, sr=SR):
    """Remove the background noise the cloned voice carries over from the reference recording.

    Left in, it stops dead at every sentence end and sounds as if the music were cutting out.
    1) spectral subtraction of the noise measured in the quietest frames, 2) a soft expander that
    fades whatever is left between words (with hold and release so word endings survive).
    """
    n_fft, hop = 1024, 256
    win = np.hanning(n_fft).astype(np.float32)
    y = np.pad(x, (n_fft, n_fft))
    starts = range(0, len(y) - n_fft, hop)
    spec = np.array([np.fft.rfft(y[i:i + n_fft] * win) for i in starts])
    mag = np.abs(spec)
    level = np.sqrt((mag ** 2).mean(1))
    live = level > 1e-3 * level.max()  # ignore the digital silence between scenes
    noise = np.percentile(mag[live & (level < np.percentile(level[live], 20))], 75, axis=0)
    gain = np.maximum(np.sqrt(np.clip((mag ** 2 - 2.5 * noise ** 2) / (mag ** 2 + 1e-12), 0, 1)), 0.05)
    for t in range(1, len(gain)):  # open fast, close slowly: avoids chirping
        gain[t] = np.maximum(gain[t], gain[t - 1] * 0.7)
    gain = (np.roll(gain, 1, 1) + gain + np.roll(gain, -1, 1)) / 3
    out, norm = np.zeros(len(y)), np.zeros(len(y))
    for f, i in enumerate(starts):
        out[i:i + n_fft] += np.fft.irfft(spec[f] * gain[f]) * win
        norm[i:i + n_fft] += win ** 2
    out = (out / np.maximum(norm, 1e-6))[n_fft:n_fft + len(x)].astype(np.float32)

    w = sr // 100  # 10 ms steps
    env = np.array([np.sqrt(np.mean(out[i:i + w] ** 2)) for i in range(0, len(out), w)])
    open_at = np.percentile(env[env > 1e-3], 90) * 10 ** (-24 / 20)
    want = np.clip((env / open_at) ** 2, 0.08, 1.0)
    # hold: 40 ms before and 120 ms after any loud step stays open, then release over ~150 ms
    held = np.array([want[max(0, i - 12):i + 5].max() for i in range(len(want))])
    for i in range(1, len(held)):
        held[i] = max(held[i], held[i - 1] * 0.86)
    curve = np.interp(np.arange(len(out)), np.arange(len(held)) * w + w / 2, held)
    return (out * curve).astype(np.float32)
