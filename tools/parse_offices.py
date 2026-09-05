# -*- coding: utf-8 -*-
"""성무일과 예식문 → 구조화 JSON.

2004년판 PDF에서 뽑은 예식문이 개정 전 판이어서, 개정판 본문을
`tools/source/offices.txt`에 옮겨 두고 그것을 원본으로 삼는다.
PDF에서 뽑던 옛 파서는 `parse_offices_pdf.py`에 남겨 두었다.
"""
import re, json, pathlib

SRC = pathlib.Path(__file__).parent / "source" / "offices.txt"
START = "── 여기부터 본문 ──"

OFFICE = re.compile(r"^#([a-z]+)\|(.+?)\|(\d+)\|(\d+)\|(lect)?$")
SECTION = re.compile(r"^##(\d+)\|(.+)$")
OPTION = re.compile(r"^\*(\d*)\|(.+)$")
VERSE = re.compile(r"^(\d{1,3}|¶)\s+(.+)$")
# 부르고 답하는 줄 — 책의 기호를 그대로 적어 두고 여기서 자료용 기호로 바꾼다
CALL = {"✝": ("versicle", "†"), "◯": ("versicle", "○"),
        "◉": ("response", "◎"), "●": ("response", "●")}


def main():
    text = SRC.read_text(encoding="utf-8")
    body = text.split(START, 1)[1]

    offices, cur = [], None
    for raw in body.splitlines():
        line = raw.rstrip()
        if not line.strip():
            continue
        # 절 안의 구분 기호도 자료용으로 맞춘다
        line = line.replace("◯", "○") if not line.startswith("◯") else "◯" + line[1:].replace("◯", "○")

        m = OFFICE.match(line)
        if m:
            oid, title, first, last, lect = m.groups()
            cur = {"office": oid, "title": title, "pages": [int(first), int(last)],
                   "lectionaryLinked": bool(lect), "blocks": []}
            cur["blocks"].append({"type": "title", "title": title, "page": int(first)})
            offices.append(cur)
            continue
        if cur is None:
            continue
        page = cur["pages"][0]
        add = cur["blocks"].append

        m = SECTION.match(line)
        if m:
            add({"type": "section", "n": int(m.group(1)), "title": m.group(2), "page": page}); continue
        m = OPTION.match(line)
        if m:
            n = int(m.group(1)) if m.group(1) else len(
                [b for b in cur["blocks"] if b["type"] == "option"]) + 1
            add({"type": "option", "n": n, "title": m.group(2), "page": page}); continue
        if line.startswith("%"):
            add({"type": "rubric", "text": line[1:].strip(), "page": page}); continue
        if line.startswith("."):
            add({"type": "text", "text": line[1:].strip(), "page": page}); continue
        if line[0] in CALL:
            kind, marker = CALL[line[0]]
            add({"type": kind, "marker": marker, "text": line[1:].strip(), "page": page}); continue
        m = VERSE.match(line)
        if m:
            add({"type": "verse", "n": m.group(1), "text": m.group(2).strip(), "page": page}); continue
        add({"type": "text", "text": line.strip(), "page": page})

    out = {"source": "대한성공회 기도서 개정판 「성무일과」", "offices": offices}
    pathlib.Path("public/data/offices.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    for o in offices:
        kinds = {}
        for b in o["blocks"]:
            kinds[b["type"]] = kinds.get(b["type"], 0) + 1
        print(f"  {o['title']:12} 블록 {len(o['blocks']):3}  "
              + " ".join(f"{k} {v}" for k, v in sorted(kinds.items())))


if __name__ == "__main__":
    main()
