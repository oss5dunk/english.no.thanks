"""Listen to an exported reel and report the scenes whose narration is wrong.

  python scripts/check_audio.py 2027-01-04-001     # exit 0 = pass, 1 = problems, 2 = could not check
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_plan import gemini  # noqa: E402
from reel_audio import ffmpeg_exe  # noqa: E402

REPO = Path(__file__).resolve().parent.parent


def words(t):
    return re.sub(r"[^a-z' ]", " ", t.lower().replace("’", "'")).split()


def check(name):
    """Return {scene index: reason}. Raises if the listening check itself cannot run."""
    from faster_whisper import WhisperModel

    plan = json.loads((REPO / "plans" / f"{name}.beats.json").read_text(encoding="utf-8"))
    timeline = json.loads((REPO / "public" / f"{name}.json").read_text(encoding="utf-8"))
    wav = REPO / "public" / f"{name}.wav"
    expected = [s["beats"][0].get("say", s["beats"][0]["text"]).replace("\n", " ") for s in plan["scenes"]]
    bad = {}
    asr = WhisperModel("small.en", device="cpu", compute_type="int8")
    for i, (text, b) in enumerate(zip(expected, timeline["beats"])):
        if re.search(r"[가-힣]", text):
            continue
        raw = subprocess.run([ffmpeg_exe(), "-loglevel", "error", "-ss", str(b["a"]), "-to", str(b["b"]), "-i", str(wav),
                              "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
        heard = " ".join(s.text for s in asr.transcribe(np.frombuffer(raw, np.float32).copy(), beam_size=5)[0])
        if words(heard) != words(text):
            bad[i] = f"expected '{text}', heard '{heard.strip()}'"
    listing = "\n".join(f"{i}. [{b['a']:.1f}-{b['b']:.1f}s] {t}" for i, (t, b) in enumerate(zip(expected, timeline["beats"])))
    prompt = ("첨부한 나레이션을 엄격하게 들어라. 아래는 장면별로 말해야 하는 문장이다. 다음이 있는 장면만 보고해라: "
              "말이 잘림, 문장에 없는 소리(네, okay, 반복), 단어가 다른 말로 들림, 영어 문장이 한국식 발음으로 들림. "
              "배경음악과 한국어 문장 속 'have'의 한국식 발음은 문제가 아니다.\n"
              '형식: {"problems": [{"scene": 번호, "issue": "설명"}]}\n' + listing)
    data = gemini(lambda client, types: [types.Part.from_bytes(data=wav.read_bytes(), mime_type="audio/wav"), prompt])
    for p in data["problems"]:
        if 0 <= int(p["scene"]) < len(expected):
            bad.setdefault(int(p["scene"]), str(p["issue"]))
    return bad


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        result = check(sys.argv[1])
    except (Exception, SystemExit) as e:
        print("check could not run:", e)
        sys.exit(2)
    print(json.dumps(result, ensure_ascii=False, indent=1) if result else "PASS")
    sys.exit(1 if result else 0)
