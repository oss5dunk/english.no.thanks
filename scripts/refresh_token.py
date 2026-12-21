#!/usr/bin/env python3
"""Check / refresh the Instagram access token (Facebook-Login tokens `EA...` and Instagram-Login tokens `IGAA...`).

  python scripts/refresh_token.py --check        # does the token work? when does it expire?
  python scripts/refresh_token.py                # exchange for a fresh long-lived token, write it to .env
  python scripts/refresh_token.py --push-secret  # copy IG_ACCESS_TOKEN / IG_USER_ID from .env to the GitHub secrets

Token values are never printed.
"""
import argparse
import json
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from media_paths import GH_REPO  # noqa: E402
from publish_reel import find_env, load_env  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--check", action="store_true")
ap.add_argument("--push-secret", action="store_true")
a = ap.parse_args()

env_path = find_env(None)
env = load_env(env_path)
token, uid = env.get("IG_ACCESS_TOKEN", ""), env.get("IG_USER_ID", "")
if not token:
    sys.exit("IG_ACCESS_TOKEN is empty in .env")

if a.push_secret:
    for name, val in (("IG_ACCESS_TOKEN", token), ("IG_USER_ID", uid)):
        p = subprocess.run(["gh", "secret", "set", name, "--repo", GH_REPO, "--body", val], capture_output=True, text=True)
        print(f"secret {name}:", "updated" if p.returncode == 0 else "FAILED " + p.stderr.strip()[:200])
    sys.exit(0)


def get(url):
    try:
        with urllib.request.urlopen(url, timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:  # never echo the URL (it contains secrets)
        try:
            msg = json.loads(e.read()).get("error", {}).get("message")
        except Exception:
            msg = None
        sys.exit(f"request failed: HTTP {e.code} {msg or ''}")


fb = token.startswith("EA")
app_id, secret = env.get("IG_APP_ID", ""), env.get("IG_APP_SECRET", "")
if fb:
    if not (app_id and secret):
        sys.exit("IG_APP_ID / IG_APP_SECRET needed for Facebook-Login tokens")
    dbg = get("https://graph.facebook.com/v21.0/debug_token?" + urllib.parse.urlencode(
        {"input_token": token, "access_token": f"{app_id}|{secret}"})).get("data", {})
    exp = dbg.get("expires_at", 0)
    when = "never" if not exp else datetime.fromtimestamp(exp, timezone.utc).strftime("%Y-%m-%d")
    print(f"valid={dbg.get('is_valid')} type={dbg.get('type')} expires={when}")
    if not dbg.get("is_valid"):
        sys.exit("token is not valid: issue a new one")
    if a.check:
        sys.exit(0)
    new = get("https://graph.facebook.com/v21.0/oauth/access_token?" + urllib.parse.urlencode(
        {"grant_type": "fb_exchange_token", "client_id": app_id, "client_secret": secret, "fb_exchange_token": token})).get("access_token")
else:
    if a.check:
        r = get("https://graph.instagram.com/v21.0/me?" + urllib.parse.urlencode({"fields": "user_id,username", "access_token": token}))
        sys.exit(print(f"token OK: @{r.get('username')}"))
    new = get("https://graph.instagram.com/refresh_access_token?" + urllib.parse.urlencode(
        {"grant_type": "ig_refresh_token", "access_token": token})).get("access_token")

if new:
    txt = env_path.read_text(encoding="utf-8-sig")
    txt = re.sub(r"(?m)^IG_ACCESS_TOKEN=.*$", lambda m: f"IG_ACCESS_TOKEN={new}", txt)
    txt = re.sub(r"(?m)^IG_TOKEN_ISSUED=.*$", f"IG_TOKEN_ISSUED={datetime.now().date().isoformat()}", txt)
    env_path.write_text(txt, encoding="utf-8")
    print(".env updated. Now run: python scripts/refresh_token.py --push-secret")
