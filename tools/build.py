# -*- coding: utf-8 -*-
"""기도서 → 앱 데이터 전체 파이프라인.

예식문과 송가는 tools/source/에서, 나머지는 2004년판 PDF에서 짜임을 뽑은 뒤
문구를 viamedia.anglican.kr 자료로 맞춘다(sync_*.py). 자료를 먼저 내려받아야 한다:
    python3 tools/fetch_site.py

    .venv/bin/python tools/build.py

성서 본문(공동번역)은 별도로 내려받는다:
    python3 tools/fetch_bible.py
"""
import subprocess, sys, pathlib

STEPS = [
    ("성무일과 예식문", "parse_offices.py"),
    ("성무일과 성서정과표 (484~524쪽)", "parse_lectionary.py"),
    ("시편 (526~764쪽)", "parse_psalter.py"),
    ("성무일과 송가", "parse_canticles.py"),
    ("주일 본기도 (41~84쪽)", "parse_collects.py"),
    ("축일 본기도 (85~102쪽)", "parse_feast_collects.py"),
    ("월별 축일 (32~38쪽)", "parse_feasts.py"),
    ("정과표를 사이트에 맞추기", "sync_lectionary.py"),
    ("시편을 사이트에 맞추기", "sync_psalter.py"),
    ("본기도를 사이트에 맞추기", "sync_collects.py"),
    ("월별 축일을 사이트에 맞추기", "sync_feasts.py"),
]

root = pathlib.Path(__file__).resolve().parent.parent
for label, script in STEPS:
    print(f"\n▶ {label}")
    args = [str(root / "scratch" / "viamedia")] if script.startswith("sync_") else []
    r = subprocess.run([sys.executable, str(root / "tools" / script), *args], cwd=root)
    if r.returncode:
        sys.exit(f"실패: {script}")
print("\n완료 — public/data/ 에 산출되었습니다.")
