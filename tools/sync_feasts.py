# -*- coding: utf-8 -*-
"""월별 축일표(public/data/feasts.json)의 이름, 날짜, 등급을 viamedia.anglican.kr에 맞춘다.

이동 축일을 적은 notes와 쪽 번호는 parse_feasts.py가 만든 것을 그대로 쓴다.

    python3 tools/sync_feasts.py <sanctoral.json이 있는 폴더>
"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PATH = ROOT / "public" / "data" / "feasts.json"

RANK = {"principal": "principal", "major_feast": "major", "minor_feast": "feast", "commemoration": "memorial"}
FIX = {
    # 아빌라의 데레사는 1582년에 별세했다. 앞서 쓰던 이름도 1582년이다.
    "아빌라의 데레사(1592년)": "아빌라의 데레사(1582년)",
    # 성탄은 시간마다 셋으로 나뉘어 있다. 날짜 표에는 하나로 적는다.
    "성탄 낮": "성탄일", "성탄 밤": None, "성탄 새벽": None,
}


def main(src):
    doc = json.loads(PATH.read_text(encoding="utf-8"))
    site = json.loads((pathlib.Path(src) / "sanctoral.json").read_text(encoding="utf-8"))["entries"]
    page = {}
    for f in doc["feasts"]:
        page.setdefault((f["month"], f["day"]), f["page"])
    out = []
    for e in site:
        name = FIX.get(e["name"], e["name"])
        if not e["date"] or not name:
            continue                        # 설날과 추석은 음력이라 notes에 있다
        month, day = map(int, e["date"].split("."))
        near = min((k for k in page if k[0] == month), key=lambda k: abs(k[1] - day))
        out.append({"month": month, "day": day, "name": name, "rank": RANK[e["rank"]], "page": page[near]})
    order = list(RANK.values())
    out.sort(key=lambda f: (f["month"], f["day"], order.index(f["rank"]), "대한성공회" in f["name"]))
    doc["feasts"] = out
    doc["source"] = "대한성공회 기도서 「월별 축일」. 이름과 날짜, 등급은 viamedia.anglican.kr을 따른다."
    PATH.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(out), "축일")


if __name__ == "__main__":
    main(sys.argv[1])
