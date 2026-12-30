# -*- coding: utf-8 -*-
"""viamedia.anglican.kr의 성무일과 자료를 scratch/viamedia/에 내려받는다.

앱 문구의 기준이 되는 자료다. sync_*.py가 이 폴더를 읽어 public/data/를 맞춘다.

    python3 tools/fetch_site.py
"""
import pathlib, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "scratch" / "viamedia"
SITE = "https://viamedia.anglican.kr/data"
FILES = [f"lectionary/{n}.json" for n in
         ("office-readings", "eucharist-collects", "commons", "sanctoral", "daily-office",
          "temporal-feasts", "kasi-lunar")]
FILES += [f"bible/lps-{n}.json" for n in range(1, 151)] + [f"bible/cant-{n}.json" for n in range(1, 14)]

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for f in FILES:
        with urllib.request.urlopen(f"{SITE}/{f}", timeout=30) as r:
            (OUT / f.split("/")[-1]).write_bytes(r.read())
    print(len(FILES), "파일 →", OUT)
