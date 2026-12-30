# -*- coding: utf-8 -*-
"""축일표(public/data/feasts.json)를 viamedia.anglican.kr에 맞춘다.

날짜가 붙박인 축일은 feasts에, 설·추석·사계재처럼 해마다 바뀌는 날은 movable에 둔다.
이름과 날짜, 등급, 겹칠 때의 앞뒤(order), 옮기는지(moves), 전례색을 사이트에서 가져온다.
쪽 번호는 parse_feasts.py가 만든 것을 쓴다.

    python3 tools/sync_feasts.py <sanctoral.json, temporal-feasts.json, kasi-lunar.json이 있는 폴더>
"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PATH = ROOT / "public" / "data" / "feasts.json"

RANK = {"principal": "principal", "major_feast": "major", "minor_feast": "feast", "commemoration": "memorial",
        "regional_festival": "festival"}
FIX = {
    # 아빌라의 데레사는 1582년에 별세했다. 앞서 쓰던 이름도 1582년이다.
    "아빌라의 데레사(1592년)": "아빌라의 데레사(1582년)",
    # 성탄은 시간마다 셋으로 나뉘어 있다. 날짜 표에는 하나로 적는다.
    "성탄 낮": "성탄일", "성탄 밤": None, "성탄 새벽": None,
}
# 부활주일처럼 교회력 이름에 이미 나오는 날(churchCalendar.ts)은 여기 다시 적지 않는다.
RULES = {
    "주의 변모 주일": ("easter:-49", "sunday"), "가정주일": ("nthSunday:5:2", "sunday"),
    "맥추감사주일": ("nthSunday:7:1", "sunday"), "평화통일주일": ("sundayBefore:8:15", "sunday"),
    "여성선교주일": ("nthSunday:9:1", "memorial"), "추수감사주일": ("nthSunday:11:3", "sunday"),
    "춘계재": ("ember:-42", "ember"), "하계재": ("ember:49", "ember"),
    "추계재": ("ember:9:14", "ember"), "동계재": ("ember:12:13", "ember"),
}
LAST = 9            # 등급이 없거나 기념일이면 그날을 차지하지 않는다


def traits(e, rank):
    """앞뒤를 가리고 색을 고르는 데 쓰는 것들"""
    order = LAST if rank in ("memorial", "sunday", "ember") else 1.5 if e.get("outranks_sunday") else e["precedence"]
    alt = e.get("color_alt")
    out = {
        "order": order,
        "moves": e.get("transferable") and rank in ("major", "feast"),
        "proper": e.get("has_proper"),
        "color": e.get("color"),
        "altColors": [alt] if isinstance(alt, str) else alt,
        "keepsColor": e.get("alternate_readings"),
        "lord": rank == "principal" or (rank == "major" and e.get("priority_group") == "A"),
    }
    return {k: v for k, v in out.items() if v is not None and v is not False}


def main(src):
    src = pathlib.Path(src)
    load = lambda name: json.loads((src / f"{name}.json").read_text(encoding="utf-8"))
    doc = json.loads(PATH.read_text(encoding="utf-8"))
    site = load("sanctoral")["entries"]
    page = {}
    for f in doc["feasts"]:
        page.setdefault((f["month"], f["day"]), f["page"])
    doc.pop("notes", None)      # 이동 축일을 글로 적은 것. movable이 갈음한다
    out, movable = [], []
    for e in site:
        name, rank = FIX.get(e["name"], e["name"]), RANK[e["rank"]]
        if e.get("lunar"):
            movable.append({"rule": f"lunar:{e['lunar']}", "name": e["name"], "rank": rank, "movable": True}
                           | traits(e, rank))
            continue
        if not e["date"] or not name:
            continue
        month, day = map(int, e["date"].split("."))
        near = min((k for k in page if k[0] == month), key=lambda k: abs(k[1] - day))
        out.append({"month": month, "day": day, "name": name, "rank": rank, "page": page[near]} | traits(e, rank))
    for e in load("temporal-feasts")["entries"]:
        if e["name"] in RULES:
            rule, rank = RULES[e["name"]]
            movable.append({"rule": rule, "name": e["name"], "rank": rank, "movable": True} | traits(e, rank))
    order = list(RANK.values())
    out.sort(key=lambda f: (f["month"], f["day"], order.index(f["rank"]), "대한성공회" in f["name"]))
    doc["feasts"], doc["movable"] = out, movable
    doc["lunar"] = load("kasi-lunar")["years"]
    doc["legend"] |= {"festival": "명절", "sunday": "주일", "ember": "사계재"}
    doc["source"] = "대한성공회 기도서 「월별 축일」. 이름과 날짜, 등급, 색은 viamedia.anglican.kr을 따른다."
    PATH.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(out), "축일 ·", len(movable), "해마다 바뀌는 날")


if __name__ == "__main__":
    main(sys.argv[1])
