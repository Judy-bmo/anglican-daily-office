# -*- coding: utf-8 -*-
"""성무일과 송가 → 구조화 JSON.

개정판 본문을 `tools/source/canticles.txt`에 옮겨 두고 그것을 원본으로 삼는다.
예식문 안에 있는 복음송가 셋(즈가리야·성모 마리아·시므온)은 예식문에서 가져와
함께 담는다. PDF에서 뽑던 옛 파서는 `parse_canticles_pdf.py`에 남겨 두었다.
"""
import re, json, pathlib

SRC = pathlib.Path(__file__).parent / "source" / "canticles.txt"
START = "── 여기부터 본문 ──"

HEAD = re.compile(r"^#(\d+)\|(.+?)\|(.*?)\|(.*)$")
ROW = re.compile(r"^@([a-z]+)\|(morning|evening)\|([a-z]+)\|(.+)$")
VERSE = re.compile(r"^(\d{1,3}|¶)\s+(.+)$")
# 예식문 안의 복음송가 — 표제에서 괄호를 뗀 것이 배정표의 이름이다
GOSPEL = ("즈가리야 송가", "성모 마리아송가", "시므온송가")


def from_offices():
    """예식문에서 복음송가 셋을 가져온다."""
    docs = json.load(open("public/data/offices.json", encoding="utf-8"))["offices"]
    out = []
    for doc in docs:
        cur = None
        for b in doc["blocks"]:
            if b["type"] == "option":
                title = b.get("title", "")
                name = re.sub(r"\s*\(.*$", "", title).strip()
                if name in GOSPEL and not any(c["name"] == name for c in out):
                    latin = re.search(r"\((.+?)\)", title)
                    cur = {"name": name, "latin": latin.group(1) if latin else None,
                           "ref": None, "page": b["page"], "rubric": None, "verses": []}
                    out.append(cur)
                else:
                    cur = None
            elif cur is not None and b["type"] == "verse":
                cur["verses"].append({"n": b["n"], "text": b["text"]})
            elif cur is not None and b["type"] == "response":
                cur["verses"].append({"n": "◎", "text": b["text"]})
            elif cur is not None and b["type"] in ("section", "rubric"):
                cur = None
    return out


def main():
    body = SRC.read_text(encoding="utf-8").split(START, 1)[1]
    canticles, table, cur, note = [], [], None, None

    for raw in body.splitlines():
        line = raw.rstrip()
        if not line.strip():
            continue
        line = line.replace("◯", "○")

        m = HEAD.match(line)
        if m:
            n, name, latin, ref = m.groups()
            cur = {"name": name, "latin": latin or None, "ref": ref or None,
                   "page": 180 + int(n), "rubric": None, "verses": []}
            canticles.append(cur); continue
        m = ROW.match(line)
        if m:
            day, office, season, names = m.groups()
            table.append({"day": day, "office": office, "season": season,
                          "canticles": [x.strip() for x in names.split(",") if x.strip()]})
            continue
        if line.startswith("%"):
            if cur is None:
                note = line[1:].strip()
            else:
                cur["rubric"] = line[1:].strip()
            continue
        if cur is None:
            continue
        if line.startswith("◉"):
            cur["verses"].append({"n": "◎", "text": line[1:].strip()}); continue
        m = VERSE.match(line)
        if m:
            cur["verses"].append({"n": m.group(1), "text": m.group(2).strip()})

    canticles += from_offices()

    names = {c["name"] for c in canticles}
    for r in table:
        for n in r["canticles"]:
            if n not in names:
                raise SystemExit(f"배정표의 「{n}」에 맞는 송가가 없습니다")

    out = {"source": "대한성공회 기도서 개정판 「성무일과 송가」",
           "rubric": note, "canticles": canticles, "table": table}
    pathlib.Path("public/data/canticles.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    print(f"송가 {len(canticles)}편 · 배정표 {len(table)}줄")
    for c in canticles:
        print(f"  {c['name']:14} {c['latin'] or '':30} 절 {len(c['verses']):2}")


if __name__ == "__main__":
    main()
