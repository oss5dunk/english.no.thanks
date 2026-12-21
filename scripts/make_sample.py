#!/usr/bin/env python3
"""Make a silent 6 s smoke-test video (public/2026-12-22-000.{json,wav}) so the Remotion
composition can be rendered without running TTS. Files are git-ignored."""
import json
import math
import struct
import wave
from pathlib import Path

pub = Path(__file__).resolve().parent.parent / "public"
pub.mkdir(exist_ok=True)
fps, total = 30, 6.0
frames = int(total * fps)
sr = 48000
with wave.open(str(pub / "2026-12-22-000.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes(b"".join(struct.pack("<h", int(2000 * math.sin(i / 40) * (1 if (i // sr) % 2 else 0.2))) for i in range(int(sr * total))))
beats = [
    {"text": "영어, 어렵게\n느껴지셨죠?", "props": ["question", "bubble"], "pose": "shrug", "a": 0.0, "b": 2.0},
    {"text": "하루 한 문장이면\n충분해요!", "props": ["pencil", "book", "check"], "pose": "point", "a": 2.0, "b": 4.0},
    {"text": "Hello!\n안녕하세요", "props": ["T:Hello:blue", "bubble2"], "pose": "pocket", "a": 4.0, "b": 6.0},
]
amp = [round(0.5 + 0.5 * math.sin(i / 3), 2) for i in range(frames)]
data = {"fps": fps, "total": total, "frames": frames, "title": "sample", "audio": "2026-12-22-000.wav", "amp": amp, "beats": beats}
(pub / "2026-12-22-000.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
print("sample written")
