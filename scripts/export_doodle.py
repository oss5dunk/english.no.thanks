#!/usr/bin/env python3
"""Beats file -> TTS per scene (cached) -> public/<name>.json + .wav for the Doodle composition.

  python scripts/export_doodle.py plans/2026-10-23-001.beats.json --name 2026-10-23-001

2026-12 update (clean sentence endings + continuous BGM):
  * Every scene is generated with a short dummy word appended (" 네."). The TTS stops abruptly on
    its last sound, which used to clip the final "-니다/-요"; now the real ending decays naturally
    into silence and the scene is cut inside that silence, dropping the dummy.
  * Scenes are joined one after another (no overlapping fade), so no ending is ever faded away.
  * A bright synthesized BGM bed (make_bgm.py) runs continuously under the whole video (fades only
    at the very start/end), so there is no "gap" feeling at sentence ends.

Differences from the old export_remotion.py (which made the narration sound choppy):
  * TTS runs once per *scene* (1-3 sentences together), so intonation flows across sentences.
  * Scenes are cross-faded; no digital silence is inserted, so the ambience the voice clone
    carries never gets hard-cut at sentence ends.
  * Subtitle "beats" (short phrases) are timed inside the scene audio by syllable weight and
    snapped to the quietest nearby moment.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import reel_audio as mr  # noqa: E402

REPO = Path(__file__).resolve().parent.parent
# Voice sample and TTS interpreter: local skill folders by default, env vars in the cloud build.
_SKILLS = Path.home() / ".claude" / "skills"
REF_AUDIO = Path(os.environ.get("REF_AUDIO") or _SKILLS / "youtube-to-reels" / "assets" / "ref_voice.wav")
REF_TEXT = Path(os.environ.get("REF_TEXT") or _SKILLS / "youtube-to-reels" / "assets" / "ref_voice.txt")
TTS_PYTHON = os.environ.get("TTS_PYTHON") or str(_SKILLS / "qwen3-tts" / ".venv" / "Scripts" / "python.exe")
FPS = mr.FPS
SR = mr.SR
LEAD, TAIL = 0.3, 1.2
GAP = 0.65  # silence between scenes (was 0.10; user asked for longer pauses between sentences, 2026-12-21). Write one sentence per scene.
DUMMY = " 네."
BGM_DB = -21  # BGM level relative to the narration RMS


def say_of(b):
    return b.get("say", b["text"]).replace(chr(10), " ")


def lang_of(say):
    """English pronunciation must be native: never write English as Hangul in `say`.
    Pure English -> English voice, mixed Korean/English -> Auto, else Korean."""
    if not re.search(r"[A-Za-z]", say):
        return "Korean"
    return "Auto" if re.search(r"[가-힣]", say) else "English"


def run_tts(items, cache):
    cache.mkdir(parents=True, exist_ok=True)
    jf = cache / f"items_{os.getpid()}.json"
    jf.write_text(json.dumps([{"id": i, "text": t, "language": l} for i, t, l in items], ensure_ascii=False), encoding="utf-8")
    subprocess.run([TTS_PYTHON, str(REPO / "scripts" / "tts.py"),
                    "--ref-audio", str(REF_AUDIO), "--ref-text-file", str(REF_TEXT),
                    "--items", str(jf), "--outdir", str(cache)], check=True,
                   env=dict(os.environ, PYTHONIOENCODING="utf-8"))


def weight(say):
    syl = len(re.sub(r"[^0-9A-Za-z가-힣]", "", say))
    pause = 3.0 if re.search(r"[.!?]$", say) else 1.5 if re.search(r"[,]$", say) else 0
    return max(1.0, syl + pause)


def snap(a, t, rad=0.28):
    """move boundary t (s) to the quietest 20 ms window within +-rad."""
    win = int(0.02 * SR)
    lo, hi = max(0, int((t - rad) * SR)), min(len(a) - win, int((t + rad) * SR))
    if hi <= lo:
        return t
    best, bt = 9, t
    for i in range(lo, hi, win // 2):
        e = float(np.sqrt(np.mean(a[i:i + win] ** 2))) + 0.002 * abs(i / SR - t)
        if e < best:
            best, bt = e, i / SR
    return bt


def cut_at_ending(w):
    """Drop the dummy word: cut inside the silence between the real ending and the dummy."""
    win = int(0.01 * SR)
    n = len(w) // win
    e = np.array([np.sqrt(np.mean(w[i * win:(i + 1) * win] ** 2)) for i in range(n)])
    e = np.convolve(e, [1 / 3] * 3, mode="same")   # the voice clone carries a noise floor up to ~0.015
    TH = 0.03
    i = n - 1
    while i >= 0 and e[i] <= TH:         # silence at the very end of the file
        i -= 1
    k = i
    while k >= 0 and e[k] > TH:          # voiced run = the dummy word
        k -= 1
    run = i - k
    j = k
    while j >= 0 and e[j] <= TH:         # silence between the real ending and the dummy
        j -= 1
    gap = k - j                           # windows of silence
    if 8 <= run <= 130 and gap >= 12:
        cut = (j + 1) * win + min(int(0.28 * SR), int(gap * win * 0.7))
        out = w[:cut].copy()
        fo = min(len(out), int(0.05 * SR))
        out[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
        return out, f"clean cut, gap {gap * 10} ms, dummy {run * 10} ms"
    # fallback: keep everything, long soft tail
    end = np.where(np.abs(w) > 0.012)[0]
    out = w[: min(len(w), (end[-1] if len(end) else len(w)) + int(0.40 * SR))].copy()
    fo = min(len(out), int(0.18 * SR))
    out[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
    return out, "FALLBACK (no dummy gap found)"


def cut_english(w):
    """English scenes: the pause before the dummy "Okay" can be too short for cut_at_ending,
    so find the dummy by word timestamps and cut just before it."""
    from faster_whisper import WhisperModel
    global _asr
    if _asr is None:
        _asr = WhisperModel("base.en", device="cpu", compute_type="int8")
    x = np.interp(np.arange(0, len(w), SR / 16000), np.arange(len(w)), w).astype(np.float32)
    words = [wd for s in _asr.transcribe(x, language="en", word_timestamps=True)[0] for wd in s.words]
    if len(words) < 2:
        return None
    if re.sub(r"[^a-z]", "", words[-1].word.lower()).startswith("ok"):
        end, nxt = words[-2].end, words[-1].start
        t = max(end, nxt - 0.1)
    else:  # the recognizer often drops a quiet "Okay": cut in the first 0.3 s silence after the last word
        win, quiet, t = SR // 20, 0, None
        for i in range(int(max(0, words[-1].end - 0.2) * SR), len(w) - win, win):
            quiet = quiet + 1 if np.sqrt(np.mean(w[i:i + win] ** 2)) < 0.025 else 0
            if quiet == 6:
                t = max((i + win) / SR - 0.02, words[-1].end + 0.15)
                break
        if t is None:
            return None
    out = w[: int(t * SR)].copy()
    fo = min(len(out), int(0.06 * SR))
    out[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
    return out, f"english cut before dummy at {t:.2f}s"


_asr = None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("beats")
    ap.add_argument("--name", required=True)
    ap.add_argument("--cache", default=str(REPO / "media" / "cache" / "tts-doodle"))
    a = ap.parse_args()

    plan = json.loads(Path(a.beats).read_text(encoding="utf-8"))
    cache = Path(a.cache)
    items = []
    for si, sc in enumerate(plan["scenes"]):
        say = " ".join(say_of(b) for b in sc["beats"])
        lang = lang_of(say)
        text = say + (" Okay." if lang == "English" else DUMMY)
        sc["_say"] = text
        sc["_lang"] = lang
        sc["_id"] = mr.sent_id("dd", si, 0, text if lang == "Korean" else f"{lang}|{text}")
        items.append((sc["_id"], text, lang))
    for sid, _, _ in items:  # same sentence moved to another scene: reuse its audio
        old = sorted(cache.glob(f"dd_s*_0_{sid.rsplit('_', 1)[1]}.wav"))
        if old and not (cache / f"{sid}.wav").exists():
            shutil.copy2(old[0], cache / f"{sid}.wav")
    run_tts(items, cache)

    # which cached take each scene used, so a failed listening check can redo just those
    (cache / f"{a.name}_scenes.json").write_text(json.dumps([sc["_id"] for sc in plan["scenes"]]), encoding="utf-8")

    track = np.zeros(int(LEAD * SR), dtype=np.float32)
    beats = []
    for sc in plan["scenes"]:
        w = mr.read_wav(str(cache / (sc["_id"] + ".wav")))[0]
        idx = np.where(np.abs(w) > 0.012)[0]
        w = w[max(0, idx[0] - int(0.03 * SR)):] if len(idx) else w
        w, how = (sc["_lang"] == "English" and cut_english(w)) or cut_at_ending(w)
        print(f"  scene {sc['_id']}: {len(w) / SR:.2f}s ({how})")
        t0 = len(track) / SR
        track = np.concatenate([track, w, np.zeros(int(GAP * SR), dtype=np.float32)])
        dur = len(w) / SR
        ws = np.array([weight(say_of(b)) for b in sc["beats"]])
        edges = np.concatenate([[0], np.cumsum(ws)]) / ws.sum() * (dur - 0.1)
        ab = [t0 + e for e in edges]
        for k in range(1, len(ab) - 1):
            ab[k] = snap(track, ab[k])
        ab[0] = t0 if not beats else beats[-1]["b"]
        ab[-1] = t0 + dur
        for k, b in enumerate(sc["beats"]):
            beats.append({**{x: b[x] for x in b if x != "say"}, "a": round(ab[k], 3), "b": round(ab[k + 1], 3)})
    track = np.concatenate([track, np.zeros(int(TAIL * SR), dtype=np.float32)])
    total = len(track) / SR
    if total > mr.MAX_SECONDS:
        print(f"!! {total:.1f}s exceeds {mr.MAX_SECONDS}s")
    # beats are contiguous: each lasts until the next starts
    for i, b in enumerate(beats):
        b["b"] = beats[i + 1]["a"] if i + 1 < len(beats) else round(total, 3)
    beats[0]["a"] = 0.0

    n = int(np.ceil(total * FPS))
    win = int(SR / FPS)
    env = np.array([np.sqrt(np.mean(track[i * win:(i + 1) * win] ** 2)) if i * win < len(track) else 0 for i in range(n)])
    p = np.percentile(env[env > 0.003], 90) if (env > 0.003).any() else 1
    env = np.convolve(np.clip(env / (p * 1.1), 0, 1), [0.25, 0.5, 0.25], mode="same")

    pub = REPO / "public"
    pub.mkdir(exist_ok=True)  # its files are git-ignored, so a fresh checkout has no folder
    raw = cache / f"{a.name}_raw.wav"
    mr.write_wav(str(raw), mr.clean_voice(track))
    voice = cache / f"{a.name}_voice.wav"
    subprocess.run([mr.ffmpeg_exe(), "-y", "-loglevel", "error", "-i", str(raw), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                    "-ar", "48000", "-ac", "1", str(voice)], check=True)
    # continuous BGM under the whole video
    import make_bgm
    v48 = np.frombuffer(subprocess.run([mr.ffmpeg_exe(), "-loglevel", "error", "-i", str(voice), "-f", "f32le", "-ac", "1", "-ar", "48000", "-"],
                                       capture_output=True, check=True).stdout, dtype=np.float32)
    speech = v48[np.abs(v48) > 0.02]
    vrms = float(np.sqrt(np.mean(speech ** 2))) if len(speech) else 0.1
    bgm = make_bgm.build(len(v48) / 48000 + 1)[: len(v48)]
    bgm = bgm / max(1e-6, float(np.sqrt(np.mean(bgm ** 2)))) * vrms * 10 ** (BGM_DB / 20)
    fi, fo = int(0.8 * 48000), int(1.6 * 48000)
    bgm[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
    bgm[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
    mix = v48 + bgm
    pk = float(np.abs(mix).max())
    if pk > 0.95:
        mix *= 0.95 / pk
    make_bgm.write(str(pub / f"{a.name}.wav"), mix)
    data = {"fps": FPS, "total": round(total, 3), "frames": n, "title": plan["title"], "audio": f"{a.name}.wav",
            "amp": [round(float(x), 2) for x in env], "beats": beats}
    (pub / f"{a.name}.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    print(f"{a.name}: {total:.1f}s, {len(beats)} beats")


if __name__ == "__main__":
    main()
