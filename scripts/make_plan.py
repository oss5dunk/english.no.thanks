"""Ask Gemini to watch a YouTube video and write story-style reel plans.

  python scripts/make_plan.py <youtube-url> --count 2      # prints JSON, writes nothing
"""
import argparse
import json
import os
import re
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite"]
YOUTUBE = re.compile(r"^https://(www\.youtube\.com/watch\?v=|youtu\.be/|www\.youtube\.com/shorts/)[\w-]{11}([?&][\w=&%.-]*)?$")
ARTS = ["hook", "ask", "say", "done", "tip", "walk", "recap"]
ICONS = ["face", "phone", "house", "laptop", "tv", "meal", "tree", "note"]


def gemini(parts, tries=3):
    """Return parsed JSON from Gemini, falling back to the lighter model on quota errors."""
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=os.environ.get("GEMINI_API_KEY") or os.environ["GOOGLE_API_KEY"])
    last = None
    for model in MODELS:
        for i in range(tries):
            try:
                r = client.models.generate_content(model=model, contents=parts(client, types),
                                                   config=types.GenerateContentConfig(response_mime_type="application/json"))
                return json.loads(r.text)
            except Exception as e:  # quota, overload or a malformed answer
                last = e
                print(f"  gemini {model} try {i + 1}: {str(e)[:150]}", file=sys.stderr)
                time.sleep(30 * (i + 1))
    raise SystemExit(f"gemini failed: {str(last)[:300]}")


def covered():
    """Titles and English example sentences of reels that already exist."""
    out = []
    for f in sorted((REPO / "plans").glob("*.beats.json")):
        p = json.loads(f.read_text(encoding="utf-8"))
        english = [t.replace("\n", " ") for s in p["scenes"] for t in [s["beats"][0]["text"]]
                   if not re.search(r"[가-힣]", t)]
        out.append(f"- {p['title']}: {' / '.join(english)}")
    return "\n".join(out)


PROMPT = """너는 한국인 초보자용 쉬운 영어 릴스(40초)의 작가다. 첨부한 영상에서 배울 점을 뽑아 릴스 {count}편 이하를 JSON으로 써라.

규칙
- 영상의 예문을 그대로 쓰지 말고 같은 쓰임의 새 문장을 만든다. 영어는 원어민이 실제로 쓰는 짧고 정확한 문장만.
- 아래 "이미 만든 릴스"와 같은 주제·예문은 만들지 않는다. 새로 다룰 것이 없으면 videos를 빈 배열로 둔다.
- 핵심 동사가 have / has / had 인 내용만 다룬다. 영상에 그런 내용이 없으면 videos를 빈 배열로 둔다.
- 순서: hook(원리를 먼저 쉽게 한 문장) → ask(상황을 한국어로 "…영어로는요?") → say(영어 문장) → done(뜻과 이유) → say → done → recap("정리해요. …"). 총 7~9장면.
- 한글 뜻은 형용사까지 영어 문장과 맞춘다. 영어를 한글 발음으로 적지 않는다.
- text는 화면 자막이자 읽는 말이다. 줄바꿈(\\n)으로 최대 3줄, 한 줄 16자 안팎. say 장면의 text는 영어 문장만 쓴다.
- 읽는 말이 기호(+ 등) 때문에 어색하면 say 필드에 읽을 문장을 따로 쓴다.

필드
- art: {arts} 중 하나
- word: "have" | "has" | "had" (화면에서 걷는 단어. 그 편의 주어에 맞춘다)
- load: 단어가 이고 가는 짧은 말 (12자 이하)
- icon(선택): {icons} 중 하나
- note(선택, done 장면): 말풍선 8자 이하
- head(선택, done·recap): 그림 위에 보일 영어 문장 또는 공식 (45자 이하)

출력 형식
{{"videos": [{{"title": "18자 이하 한국어 제목", "line1": "썸네일 첫 줄 9자 이하", "line2": "썸네일 둘째 줄 7자 이하(예: has!)",
"load": "썸네일 상자 글자", "tagline": "대표 영어 문장", "caption_tip": "원리 한 줄",
"scenes": [{{"art": "hook", "word": "has", "load": "성격", "icon": "face", "text": "..."}}]}}]}}

이미 만든 릴스
{covered}
"""


def validate(v):
    """Return a list of problems; an empty list means the video plan is usable."""
    bad = []
    for key, limit in (("title", 24), ("line1", 12), ("line2", 10), ("load", 14), ("tagline", 60), ("caption_tip", 100)):
        if not isinstance(v.get(key), str) or not 0 < len(v[key]) <= limit:
            bad.append(f"{key} missing or longer than {limit}")
    scenes = v.get("scenes")
    if not isinstance(scenes, list) or not 6 <= len(scenes) <= 10:
        return bad + ["need 6-10 scenes"]
    for i, s in enumerate(scenes):
        text = s.get("text") if isinstance(s, dict) else None
        if not isinstance(text, str) or not text.strip():
            bad.append(f"scene {i}: no text")
            continue
        if s.get("art") not in ARTS:
            bad.append(f"scene {i}: art must be one of {ARTS}")
        if s.get("word") not in ("have", "has", "had"):
            bad.append(f"scene {i}: word must be have/has/had")
        if not isinstance(s.get("load"), str) or not 0 < len(s["load"]) <= 14:
            bad.append(f"scene {i}: load must be 1-14 characters")
        if s.get("icon") not in (None, "", *ICONS):
            bad.append(f"scene {i}: unknown icon")
        if text.count("\n") > 2 or max(map(len, text.split("\n"))) > 30:
            bad.append(f"scene {i}: subtitle too long")
        if len(s.get("note") or "") > 10 or len(s.get("head") or "") > 48:
            bad.append(f"scene {i}: note or head too long")
    if not any(isinstance(s, dict) and s.get("art") == "say" for s in scenes):
        bad.append("no say scene")
    return bad


def make_plans(url, count):
    if not YOUTUBE.match(url):
        raise SystemExit("only a YouTube watch/shorts/youtu.be URL is accepted")
    prompt = PROMPT.format(count=count, arts=ARTS, icons=ICONS, covered=covered())
    feedback = ""
    for _ in range(3):
        data = gemini(lambda client, types: [types.Part(file_data=types.FileData(file_uri=url)), prompt + feedback])
        videos = (data.get("videos") or [])[:count]
        problems = [f"video {n}: {p}" for n, v in enumerate(videos) for p in validate(v)]
        if not problems:
            return videos
        print("  plan rejected:", problems[:6], file=sys.stderr)
        feedback = "\n\n이전 답의 문제를 고쳐서 다시 써라: " + "; ".join(problems[:10])
    raise SystemExit("could not get a valid plan")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("url")
    ap.add_argument("--count", type=int, default=1)
    a = ap.parse_args()
    print(json.dumps(make_plans(a.url, a.count), ensure_ascii=False, indent=1))
