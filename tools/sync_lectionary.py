# -*- coding: utf-8 -*-
"""성무일과 정과표(public/data/lectionary.json)를 viamedia.anglican.kr 자료에 맞춘다.

정과표의 짜임(이름, 쪽, 절기 색인)은 parse_lectionary.py가 만든 것을 그대로 쓰고,
시편과 독서의 장절만 사이트 것으로 바꾼다. 사이트의 분명한 오식은 FIX에서 바로잡는다.

    python3 tools/sync_lectionary.py <office-readings.json이 있는 폴더>
"""
import collections, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PATH = ROOT / "public" / "data" / "lectionary.json"
WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]

# 사이트의 오식. 같은 시편을 다른 날에 적은 것과 견주어 바로잡는다.
FIX = {
    "68:1-20(21-33)": "68:1-20(21-23)",
    "139:1-17(18-23)": "139:1-18(19-24)",
    "109:1-4(5-19)20-30": "109:1-5(6-20)21-31",
}
# 공동번역 다니엘 3장은 「세 젊은이의 노래」 뒤에 24~33절로 끝나 98절이 없다. 같은 대목이 3:31이다.
# 공동번역 말라기에는 4장이 없다. 다른 번역의 4:1-6이 3:19-24이다.
SAME_PLACE = {"다니 3:98-4:15": "다니 3:31-4:15", "말라 4:1-6": "말라 3:19-24"}
# 이웃한 날의 시편이 딸려 들어간 날: 12월 29일(30일의 23, 27)과 1월 3일·4일(136).
# 이 날들의 저녁 시편은 첫 줄만 쓴다.
FIRST_PSALM_ONLY = {"12.29", "01.03", "01.04"}

SPECIAL = {
    "성탄전일": "성탄 전일", "공현일 전일": "공현일 전일", "주의 세례 전일": "주의 세례 전일",
    "승천일 전일": "승천일 전일", "강림 전일": "성령강림 전일", "성삼 전일": "성 삼위일체주일 전일",
    "거룩한 이름 예수 전일": "거룩한 이름 예수 전야", "그리스도의 성체 전일": "그리스도의 성체 전야",
    "주의 봉헌 전야": "주의 봉헌 전야", "성모수태고지전야": "성모수태고지 전야",
    "성모방문 전야": "성모 방문 전야", "성 세례요한 탄생 전야": "성 세례요한 탄생 전야",
    "주의 변모 전야": "주의 변모 전야", "성십자가 전야": "성십자가 전야",
    "모든 성인의 날 전야": "모든 성인의 날 전야",
}


ADDED = "10월 23일 예루살렘의 성 야고보"


def bare(s):
    return re.sub(r"\s", "", s or "")


def same(a, b):
    """띄어쓰기와 쉼표만 다르면 같은 것으로 본다."""
    f = lambda s: re.sub(r"[\s,]", "", s or "")
    return f(a) == f(b)


def psalms(label):
    s = label.replace("시편", "").strip()
    s = re.sub(r"\s*,?\s*(\([\d\-]+\))\s*,?\s*(?=\d+-)", r"\1", s)   # 109:1-5(6-20)21-31
    s = re.sub(r"\s*,?\s*(\([\d\-]+\))", r"\1", s)
    s = re.sub(r"\s*,\s*", ", ", s)
    for a, b in FIX.items():
        s = s.replace(a, b)
    return s


def site_index(entries):
    idx = collections.defaultdict(list)
    for e in entries:
        if e["season"] and e["week"] is not None and not e["date"] and e["type"] in ("sunday", "weekday"):
            idx[(e["season"], e["week"], e["weekday"])].append(e)
        if e["date"] and e["type"] != "eve":
            idx[tuple(map(int, e["date"].split(".")))].append(e)
        if e["name"]:
            idx[e["name"]].append(e)
    return idx


def lookup(d, idx):
    label = d["label"]
    if label in SPECIAL:
        return idx.get(SPECIAL[label])
    m = re.match(r"(\d+)월 (\d+)일", label)
    if m:
        return idx.get((int(m[1]), int(m[2])))
    if label.startswith("고난주일"):
        return idx.get(("lent", 6, WEEKDAYS[d["weekday"]]))
    if d.get("season") and d.get("week") is not None and d.get("weekday") is not None:
        hit = idx.get((d["season"], d["week"], WEEKDAYS[d["weekday"]]))
        if hit:
            return hit
    names = {"승천일": ("easter", 6, "thu"), "승천일 금요일": ("easter", 6, "fri"),
             "승천일 토요일": ("easter", 6, "sat")}
    if label in names:
        return idx.get(names[label])
    key = {"성탄일": "성탄절", "공현일": "공현", "삼위일체주일": "삼위일체", "성령강림주일": "성령강림",
           "거룩한 이름 예수(1월 1일)": "거룩한 이름 예수"}.get(label, label)
    hits = [k for k in idx if isinstance(k, str) and bare(key) in bare(k) and "전" not in k[-3:]]
    return idx.get(hits[0]) if len(hits) == 1 else None


def pick(entry, slot, *offices):
    """[본래 것, 대체 것…]"""
    rows = [r for r in entry["readings"] if r["slot"] == slot and r["office"] in offices]
    if slot == "psalm" and entry["date"] in FIRST_PSALM_ONLY:
        rows = rows[:1]
    out = []
    for r in rows:
        out += [SAME_PLACE.get(x["label"], x["label"]) for x in [r] + r.get("or", [])]
    return out


def main(src):
    doc = json.loads(PATH.read_text(encoding="utf-8"))
    idx = site_index(json.loads((pathlib.Path(src) / "office-readings.json").read_text(encoding="utf-8"))["entries"])
    log = []

    def put(d, box, k, new, tag):
        if new and not same(box.get(k), new):
            log.append(f"{d['label']} {tag}: {box.get(k)} → {new}")
            box[k] = new

    # 기도서 524쪽 표에 없고 사이트에만 있는 축일. 본문은 아래에서 채운다
    if not any(d["label"] == ADDED for d in doc["days"]):
        doc["days"].append({"label": ADDED, "kind": "feast", "page": 524, "psalms": {}, "readings": {},
                            "offices": {o: {"psalms": None, "readings": []} for o in ("morning", "evening")}})

    # 「5월 1일 사도 성 필리보와 성 야고보」의 이름을 축일표와 같게 적는다
    feasts = json.loads((PATH.parent / "feasts.json").read_text(encoding="utf-8"))["feasts"]
    names = {}
    for f in feasts:
        names.setdefault((f["month"], f["day"]), re.sub(r"\s*\(.*\)$", "", f["name"]))
    for d in doc["days"]:
        m = re.match(r"((\d+)월 (\d+)일) (?!사이)\S", d["label"])
        if m and d.get("offices"):
            d["label"] = f"{m[1]} {names[int(m[2]), int(m[3])]}"

    for d in doc["days"]:
        entries = lookup(d, idx)
        if not entries:
            log.append(f"!! 사이트에서 찾지 못함: {d['label']}")
            continue
        eve = entries[0]["type"] == "eve"
        for office in ("morning", "evening"):
            row = pick(entries[0], "psalm", office)
            if eve and office == "evening":
                put(d, d["psalms"], "morning", " 또는 ".join(map(psalms, row)), "시편")
            elif row and not eve:
                box = d["psalms"] if d["psalms"] else (d.get("offices") or {}).get(office)
                key = office if d["psalms"] else "psalms"
                if box is not None:
                    new = " 또는 ".join(map(psalms, row))
                    # 「113, 114, 또는 118」과 「[83] or 42, 43」은 적는 꼴만 다르다
                    old = re.sub(r",?\s*(또는|or)\s*", " 또는 ", box.get(key) or "")
                    if not same(old, new) or " or " in (box.get(key) or ""):
                        log.append(f"{d['label']} {office} 시편: {box.get(key)} → {new}")
                        box[key] = new
        if d["psalms"]:
            d["psalms"]["raw"] = "   ✛ ".join(f"시편 {d['psalms'][k]}" for k in ("morning", "evening") if d["psalms"].get(k))

        d.pop("alternates", None)      # 대체 독서는 갈음하는 독서 곁에 둔다
        for office, box in (d.get("offices") or {}).items():
            def rows(e):
                return [r for r in (pick(e, s, office) for s in ("first", "second", "gospel")) if r]
            firsts = [[r[0] for r in rows(e)] for e in entries]
            if firsts[0] != box["readings"]:
                log.append(f"{d['label']} {office}: {box['readings']} → {firsts[0]}")
                box["readings"] = firsts[0]
            if any(f != firsts[0] for f in firsts):
                box["byYear"] = {str(e["cycle"]): f for e, f in zip(entries, firsts)}
            spare = rows(entries[0])[-1][1:]
            if spare:
                box["alternates"] = spare
        if d.get("offices"):
            continue

        for cycle, box in d["readings"].items():
            e = next((x for x in entries if x["cycle"] in (None, int(cycle) if cycle != "both" else None)), entries[0])
            alternates, evening = {}, {}
            for slot, k in (("first", "ot"), ("second", "epistle"), ("gospel", "gospel")):
                row, late = pick(e, slot, "day", "morning"), pick(e, slot, "evening")
                if row and late:               # 성금요일의 복음, 성토요일의 서신
                    evening[k] = late[0]
                row = row or late
                if not row:
                    if k == "gospel" and box.pop(k, None):   # 성토요일에는 복음이 없다
                        log.append(f"{d['label']} {cycle}해 {k}: 비움")
                    continue
                # 전야의 복음서는 정과표 둘째 자리에 있다
                if k == "gospel" and k not in box and "epistle" not in alternates and not pick(e, "second", "day", "morning", "evening"):
                    k = "epistle"
                put(d, box, k, row[0], f"{cycle}해 {k}")
                if row[1:]:
                    alternates[k] = row[1:]
            for name, new in (("evening", evening), ("alternates", alternates)):
                if new != box.get(name, {}):
                    log.append(f"{d['label']} {cycle}해 {name}: {box.pop(name, None)} → {new}")
                    if new:
                        box[name] = new

    doc["source"] = "대한성공회 기도서 「성무일과 성서정과표」. 장절은 viamedia.anglican.kr을 따른다."
    PATH.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("\n".join(log))


if __name__ == "__main__":
    main(sys.argv[1])
