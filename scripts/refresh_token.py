#!/usr/bin/env python3
"""Refresh the long-lived Instagram token (needs a token that is >=24h old and not yet expired).

  python scripts/refresh_token.py          # refresh: writes the new token into .env
  python scripts/refresh_token.py --check  # only verify the token still works

After refreshing, also update the GitHub secret (the value is not printed here):
  python scripts/refresh_token.py --push-secret
"""
import argparse
import json
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from media_paths import GH_REPO  # noqa: E402
from publish_reel import find_env, load_env  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--check", action="store_true")
ap.add_argument("--push-secret", action="store_true", help="copy IG_ACCESS_TOKEN from .env to the repo secret")
a = ap.parse_args()

env_path = find_env(None)
env = load_env(env_path)
token = env.get("IG_ACCESS_TOKEN", "")
if not token:
    sys.exit("IG_ACCESS_TOKEN is empty in .env")

if a.push_secret:
    p = subprocess.run(["gh", "secret", "set", "IG_ACCESS_TOKEN", "--repo", GH_REPO, "--body", token],
                       capture_output=True, text=True)
    sys.exit(p.stderr.strip()[:300] if p.returncode else print("repo secret IG_ACCESS_TOKEN updated"))

if a.check:
    url = "https://graph.instagram.com/v21.0/me?" + urllib.parse.urlencode({"fields": "user_id,username", "access_token": token})
else:
    url = "https://graph.instagram.com/refresh_access_token?" + urllib.parse.urlencode({"grant_type": "ig_refresh_token", "access_token": token})
try:
    with urllib.request.urlopen(url, timeout=60) as r:
        data = json.loads(r.read())
except Exception as e:  # never print the URL (it contains the token)
    sys.exit(f"refresh failed: {type(e).__name__}")
if a.check:
    sys.exit(print(f"token OK: @{data.get('username')} (issued {env.get('IG_TOKEN_ISSUED') or 'unknown'}; lasts ~60 days)"))
days = int(data.get("expires_in", 0)) / 86400
print(f"valid for {days:.0f} more days")
new = data.get("access_token")
if new and not a.check:
    txt = env_path.read_text(encoding="utf-8-sig")
    txt = re.sub(r"(?m)^IG_ACCESS_TOKEN=.*$", lambda m: f"IG_ACCESS_TOKEN={new}", txt)
    txt = re.sub(r"(?m)^IG_TOKEN_ISSUED=.*$", f"IG_TOKEN_ISSUED={date.today().isoformat()}", txt)
    env_path.write_text(txt, encoding="utf-8")
    print(".env updated. Now run with --push-secret to update the GitHub secret.")
