"""YouTube URL -> scripts -> voice -> check -> render -> queue. Run by .github/workflows/make-reel.yml.

  python scripts/cloud_build.py --url https://youtu.be/... --count 1 [--queue]

Without --queue (or when the audio check does not pass) the reel is uploaded as hold-<name>,
a draft that is never posted. Rename the release tag to reel-<name> to post it.
"""
import argparse
import json
import re
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from check_audio import check  # noqa: E402
from make_plan import make_plans  # noqa: E402

REPO = Path(__file__).resolve().parent.parent
CACHE = REPO / "media" / "cache" / "tts-doodle"
TAGS = "#영어공부 #기초영어 #영어회화 #쉬운영어 #영어표현 #하루한문장"


def run(*args):
    subprocess.run([sys.executable, *args], cwd=REPO, check=True)


def next_name():
    day = datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d")
    used = [int(m.group(1)) for f in (REPO / "plans").glob(f"{day}-*.beats.json")
            if (m := re.match(rf"{day}-(\d{{3}})\.", f.name))]
    return f"{day}-{max(used, default=0) + 1:03d}"


def write_files(name, v, url):
    scenes = []
    for s in v["scenes"]:
        beat = {k: s[k] for k in ("art", "word", "load", "icon", "note", "head", "text", "say") if s.get(k)}
        scenes.append({"beats": [{**beat, "props": [], "pose": "point"}]})
    plan = {"title": v["title"], "source": url, "scenes": scenes}
    (REPO / "plans" / f"{name}.beats.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
    listing = REPO / "src" / "auto-videos.json"
    entries = json.loads(listing.read_text(encoding="utf-8"))
    entries.append({"name": name, "style": "story", "thumb": {
        "kicker": "쉬운 영어 60초", "line1": v["line1"], "line2": v["line2"], "props": [v["load"]],
        "pose": "point", "tagline": v["tagline"]}})
    listing.write_text(json.dumps(entries, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    d = REPO / "media" / "drafts" / name
    d.mkdir(parents=True, exist_ok=True)
    (d / "caption.txt").write_text(f"{v['title']}\n{v['caption_tip']}\n{v['tagline']}\n\n{TAGS}\n", encoding="utf-8")


def voice_ok(name, redo=2):
    """Export the narration; redo failing scenes. False = do not post without a human."""
    for attempt in range(redo + 1):
        run("scripts/export_doodle.py", f"plans/{name}.beats.json", "--name", name)
        try:
            bad = check(name)
        except (Exception, SystemExit) as e:
            print(f"!! listening check could not run: {e}")
            return False
        if not bad:
            return True
        print(f"!! {name} attempt {attempt + 1}: {json.dumps(bad, ensure_ascii=False)}")
        if attempt < redo:
            ids = json.loads((CACHE / f"{name}_scenes.json").read_text(encoding="utf-8"))
            for i in bad:
                for f in CACHE.glob(f"dd_s*_0_{ids[i].rsplit('_', 1)[1]}.wav"):
                    f.unlink()
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--count", type=int, default=1, choices=[1, 2, 3])
    ap.add_argument("--queue", action="store_true")
    a = ap.parse_args()

    videos = make_plans(a.url, a.count)
    if not videos:
        print("nothing new to make from this video")
        return
    report = []
    for v in videos:
        name = next_name()
        write_files(name, v, a.url)
        ok = voice_ok(name)
        run("scripts/render_reel.py", name, "--doodle")
        post = ok and a.queue
        run("scripts/queue_reel.py", name, *([] if post else ["--hold"]))
        report.append(f"- `{name}` {v['title']}: {'queued' if post else 'held'} (audio check {'passed' if ok else 'FAILED'})")
    print("\n".join(report))
    (REPO / "media" / "build-report.md").write_text("### Reels built\n\n" + "\n".join(report) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
