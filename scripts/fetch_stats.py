"""Refresh public FFN statistics without replacing last-known valid snapshots on failure."""
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import time
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT / "stats.json"
TODAY = datetime.now(timezone.utc).date().isoformat()

def refresh(session, previous):
    story_id = previous.get("id")
    if not story_id:
        return None  # Non-FFN sources are manually maintained.
    url = f"https://www.fanfiction.net/s/{story_id}/1/"
    response = session.get(url, timeout=25)
    response.raise_for_status()
    if not re.search(r"/s/" + re.escape(str(story_id)) + r"/", response.url):
        raise ValueError("Unexpected story URL")
    soup = BeautifulSoup(response.text, "html.parser")
    profile = soup.select_one("#profile_top")
    if not profile:
        raise ValueError("Story metadata missing")
    text = profile.get_text(" ", strip=True)
    words = re.search(r"\bWords:\s*([\d,]+)\b", text, re.I)
    chapters = re.search(r"\bChapters:\s*([\d,]+)\b", text, re.I)
    if not words:
        raise ValueError("Word count missing")
    if chapters:
        chapter_count = int(chapters.group(1).replace(",", ""))
    else:
        options = soup.select("#chap_select option")
        if options:
            chapter_count = len(options)
        elif previous.get("chapters") == 1:
            chapter_count = 1
        else:
            raise ValueError("Chapter count missing")
    word_count = int(words.group(1).replace(",", ""))
    if not chapter_count or not word_count:
        raise ValueError("Invalid counts")
    # Refuse obvious partial/stale pages. Manual review can handle actual deletions.
    if chapter_count < previous.get("chapters", 0):
        raise ValueError("Chapter count regressed")
    updated = dict(previous, chapters=chapter_count, words=word_count,
                   source="FanFiction.net", source_url=response.url,
                   verified_at=TODAY)
    updated.pop("words_approx", None)
    return updated

def main():
    data = json.loads(FILE.read_text(encoding="utf-8"))
    if data.get("schema_version") != 2:
        raise ValueError("Unknown stats schema; refusing to overwrite")
    updated = 0
    with requests.Session() as session:
        session.headers.update({"User-Agent": "MandTeKadStoryCatalog/2.0 (public metadata refresh)"})
        for key, previous in data["stories"].items():
            if not previous.get("id"):
                continue
            try:
                snapshot = refresh(session, previous)
                if snapshot:
                    data["stories"][key] = snapshot
                    updated += 1
                    print(f"{key}: refreshed")
            except (requests.RequestException, ValueError) as error:
                print(f"{key}: keeping previous snapshot ({error})")
            time.sleep(2)
    if updated:
        data["checked_at"] = TODAY
        temp = FILE.with_suffix(".json.tmp")
        temp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        temp.replace(FILE)
    else:
        print("No refreshed stories; existing file unchanged")

if __name__ == "__main__":
    main()
