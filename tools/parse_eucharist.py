# -*- coding: utf-8 -*-
"""감사성찬례 1형식(성찬기도~영성체 후 기도) → 구조화 JSON.

원본은 tools/source/eucharist.txt 다. 성찬기도 네 양식 가운데 하나를 고르고, 절기나
축일의 특정문(감사서문 특송 · 영성체 후 기도)을 끼워 쓰는 구조를 그대로 옮긴다.
"""
import json, pathlib, re

SRC = pathlib.Path(__file__).parent / "source" / "eucharist.txt"
START = "── 여기부터 본문 ──"
CALL = {"✝": ("versicle", "†"), "◉": ("response", "◎")}
KIND = {"특송": "prefaces", "영성체 후 기도": "postCommunions"}


def items_of(lines):
    """「1) 제목」 다음 줄에 본문이 오기도 하고, 「1) 본문」으로 바로 오기도 한다."""
    out = []
    for t in lines:
        m = re.match(r"^\d+\)\s*(.+)$", t)
        body = m.group(1) if m else t
        if m and not re.search(r"[.)]$", body):
            out.append({"label": body, "text": ""})
        elif out and not out[-1]["text"]:
            out[-1]["text"] = body
        else:
            out.append({"label": None, "text": body})
    return out


def main():
    body = SRC.read_text(encoding="utf-8").split(START, 1)[1]
    prayers, sections, propers = [], [], []
    title = group = proper = lines = blocks = None
    page = 0

    for line in body.splitlines():
        line = line.rstrip()
        if not line:
            continue
        c, rest = line[0], line[1:].strip()
        if line.startswith("##"):
            n, name, p = line[2:].split("|")
            page, blocks = int(p), []
            head = {"type": "section", "n": int(n), "title": name, "page": page}
            if n == "15":
                title = head
            else:
                blocks.append(head)
                sections.append({"n": int(n), "blocks": blocks})
        elif c == "#":
            group = rest
        elif c == "=":
            proper = {"name": rest, "group": group}
            propers.append(proper)
        elif c == ">":
            kind, p = rest.split("|")
            lines = []
            proper[KIND[kind]] = {"page": int(p), "items": lines}
        elif proper is not None:
            lines.append(rest)
        elif c == "*" and rest[0] != "|":
            n, name, p = rest.split("|")
            page, blocks = int(p), []
            prayers.append({"n": int(n), "title": name, "page": page, "blocks": blocks})
        elif c == "*":
            blocks.append({"type": "heading", "text": rest[1:], "page": page})
        elif c == "%":
            blocks.append({"type": "rubric", "text": rest, "page": page})
        elif c in CALL:
            t, marker = CALL[c]
            blocks.append({"type": t, "marker": marker, "text": rest, "page": page})
        elif c == "+":
            blocks[-1]["text"] += "\n" + rest
        elif c == ".":
            blocks.append({"type": "text", "text": rest, "page": page})
        else:
            raise SystemExit(f"읽지 못한 줄: {line}")

    for p in propers:
        for k in KIND.values():
            p[k]["items"] = items_of(p[k]["items"])

    out = {"source": "대한성공회 기도서(2004) 247~260쪽, 269~306쪽",
           "title": "감사성찬례 1형식", "pages": [247, 260],
           "heading": title, "prayers": prayers, "sections": sections, "propers": propers}
    with open("public/data/eucharist.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"성찬기도 {len(prayers)}양식 · 절 {len(sections)}개 · 특정문 {len(propers)}가지")


if __name__ == "__main__":
    main()
