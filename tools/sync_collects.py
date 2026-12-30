# -*- coding: utf-8 -*-
"""주일·축일 본기도의 문구를 viamedia.anglican.kr 자료로 바꾼다.

날 이름과 쪽, 주기 구성은 parse_collects.py와 parse_feast_collects.py가 만든 것을 그대로 쓴다.
주일 본기도는 parse_collects.py가 읽는 tools/source/collects.txt도 함께 새로 쓴다.
사이트의 분명한 오자는 FIX에서 바로잡고, 다른 날의 기도가 들어간 네 곳은 KEEP에 적은 문구를 쓴다.

    python3 tools/sync_collects.py <eucharist-collects.json과 commons.json이 있는 폴더>
"""
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
TXT = ROOT / "tools" / "source" / "collects.txt"
YEAR = {"가": "A", "나": "B", "다": "C"}

# (사이트의 글, 바로잡은 글). 적은 차례대로 바꾼다.
FIX = [
    ("비오니,우리", "비오니, 우리"), ("형상을 창조하셨으며", "형상으로 창조하셨으며"),
    ("항하게", "행하게"), ("얻었이다", "얻었나이다"),
    ("태어나게하소서", "태어나게 하소서"), ("마침내죄를", "마침내 죄를"),
    ("비천한자를", "비천한 자를"), ("고통중에서", "고통 중에서"),
    ("하느님. ", "하느님, "), ("주님의 우리 생명의", "주님은 우리 생명의"), ("가르치 주셨", "가르쳐 주셨"),
    ("보잘것 없는", "보잘것없는"), ("옛생활", "옛 생활"), ("온마음으로", "온 마음으로"),
    ("사랑없이", "사랑 없이"), ("이 세상만물", "이 세상 만물"),
    ("여러곳에서", "여러 곳에서"), ("여러가지", "여러 가지"), ("풍성하게하며", "풍성하게 하며"),
    ("생활과경배로", "생활과 경배로"),
    ("광야 사십 일을", "광야에서 사십 일을"), ("통치를 순종하며", "통치에 순종하며"),
]
ENDING = {
    "A": "성부와 성령과 함께 한 분 하느님이신 우리 주 예수 그리스도의 이름으로 기도하나이다. 아멘",
    "C": "성자께서는 성부와 성령과 함께 영원히 사시며 다스리시나이다. 아멘",
}
# 사이트에 다른 날의 기도가 들어간 곳. 앞서 쓰던 문구를 남긴다.
#   연중 28주일 나해 : 간구가 같은 주일 다해와 똑같다
#   연중 31주일 나해 : 연중 15주일 다해의 기도(율법의 완성)다. 책(개정판)에서 「평화의 하느님」을 확인했다
#   연중 32주일 다해 : 연중 31주일 다해의 기도(자캐오 이야기)다
#   부활 7주일 다해  : 연중 7주일 다해의 기도(원수 사랑)다
KEEP = {
    ("연중 28주일", "나"): "자비하신 하느님, 주님은 영원한 생명에 이르는 참 길을 가르쳐주시나이다. 비오니, 우리가 "
                      "죽음에 이르는 죄의 길을 버리고, 영원한 생명에 이르는 참 길로 가게 하소서.",
    ("연중 31주일", "나"): "평화의 하느님, 이 세상을 사랑으로 다스리시며 구원하시나이다. 비오니, 우리가 세상의 "
                      "헛된 권력에 굴하지 않고 담대하게 하느님의 정의와 진리를 지켜가게 하소서.",
    ("연중 32주일", "다"): "생명의 근원이신 하느님, 그리스도께서는 죽음을 이기시고 영원한 생명을 약속하셨나이다. "
                      "비오니, 우리가 새로운 마음과 착한 행실로 다시 오실 주님을 기다리며, 굳센 믿음으로 "
                      "살아가게 하소서.",
    ("부활 7주일", "다"): "전능하신 하느님, 예수 그리스도께서는 성부와 성자께서 하나이시듯 제자들도 하나 되기를 "
                     "기도하셨나이다. 구하오니, 주님의 교회가 성령 안에서 사랑과 순종으로 하나 되게 하시고, "
                     "교회를 통하여 하느님의 진리와 사랑을 온 세상에 드러내게 하소서.",
}
# 앱의 날 이름과 주기 → 사이트의 제목
TITLE = {
    ("대림 4주일", "주간"): ("성탄 8일 전", 2),
    ("성탄 밤", "전부"): ("성탄 밤", 1), ("성탄 새벽", "전부"): ("성탄 새벽", 1), ("성탄 낮", "전부"): ("성탄 낮", 1),
    ("성탄 1주일", "주간"): ("성탄주간", 1),
    ("공현일", "전부"): ("공현대축일", 1),
    ("사순 첫날", "전부"): ("재의 수요일", 1),
    ("사순 6주일", "전부"): ("성지주일", 1), ("사순 6주일", "주간"): ("성주간 월요일", 1),
    ("성목요일", "전부"): ("성 목요일", 1), ("성금요일", "전부"): ("성 금요일", 1), ("성토요일", "전부"): ("성 토요일", 1),
    ("부활밤", "전부"): ("부활밤", 1), ("부활주일", "전부"): ("부활대축일", None), ("부활주일", "주간"): ("부활1주간", 1),
    ("부활 6주일", "주간"): ("부활6주 월·화·수·목요일", 1),
    ("예수 승천일", "전부"): ("승천대축일", 1),
    ("성령강림주일", None): ("성령강림대축일", 1), ("삼위일체주일", None): ("성삼위일체대축일", 1),
    ("그리스도의 성체일", "전부"): ("그리스도의 성체일", 1),
}
COMMON = {"순교자": "martyr", "선교사": "missionary", "성직자": "pastor",
          "신학자 및 교육자": "teacher", "수도자": "monastic", "다른 성인들": "saint"}


# 기도서 축일 본기도에 없고 사이트에만 있는 날. secondary는 같은 날의 다른 축일 뒤에 둔다.
EXTRA = [("02.11", "병자를 위한 기도일", 87, False), ("03.01", "삼일절", 87, False),
         ("05.01", "노동자의 날", 88, True), ("08.15", "광복절", 94, True)]

# 해마다 날짜가 바뀌는 날의 기도. 축일표(feasts.json)의 movable과 이름으로 잇는다.
MOVABLE = {"설날": "설날", "추석 명절": "추석 명절", "주의 변모 주일": "주의 변모 주일",
           "맥추감사주일": "맥추감사주일", "추수감사주일": "추수감사주일",
           **{t.format(s): s for s in ("춘계재", "하계재", "추계재", "동계재")
              for t in ("성직자의 성소를 위한 {}", "성직후보자의 성소를 위한 {}", "수도자의 성소를 위한 {}",
                        "모든 신자의 성소를 위한 {}")}}
WEEKDAY = {"wed": 3, "fri": 5, "sat": 6}

# 축일표(sync_feasts.py)와 같은 이름으로 적는다.
NAME = {(5, 3): "성 십자가 발견", (5, 6): "라틴 문 앞의 사도 성 요한", (7, 25): "사도 성 장 야고보",
        (8, 1): "사도 성 베드로의 탈옥", (8, 15): "성모안식", (9, 14): "성 십자가의 날",
        (9, 26): "모든 한국의 순교자들", (12, 8): "성모시태", (12, 28): "죄 없는 아기들의 순교"}


def polish(text, ending):
    text = " ".join(text.split())
    for a, b in FIX:
        text = text.replace(a, b)
    return f"{text} {ENDING[ending]}"


def main(src):
    src = pathlib.Path(src)
    entries = json.loads((src / "eucharist-collects.json").read_text(encoding="utf-8"))["entries"]

    def years(e):
        return e["year"] if isinstance(e["year"], list) else [e["year"]]

    def find(c, cycle):
        head = c["name"].split(" / ")[0]
        head = re.sub(r"(공현일|그리스도의 성체일) .*", r"\1", head)
        if (head, cycle) in KEEP:
            return [polish(KEEP[head, cycle], "A")]
        want = YEAR.get(cycle)
        if hit := TITLE.get((head, cycle)) or TITLE.get((head, None)):
            title, no = hit
            rows = [e for e in entries if e["title"] == title and (no is None or e["collect_no"] == no)
                    and (want is None or want in years(e))]
            # 같은 제목이 날짜마다 되풀이된다
            rows = [e for i, e in enumerate(rows) if e["collect_no"] not in [x["collect_no"] for x in rows[:i]]]
        else:
            k = c["key"]
            kind = "weekday" if cycle == "주간" else "sunday"
            rows = [e for e in entries if (e["season"], e["week"], e["type"]) == (k["season"], k["week"], kind)
                    and (want is None or want in years(e) or years(e) == [None])]
        if not rows:
            sys.exit(f"사이트에서 찾지 못했습니다: {c['day']} {cycle}")
        return [polish(e["text"], e["ending"]) for e in rows]

    path = DATA / "collects.json"
    doc = json.loads(path.read_text(encoding="utf-8"))
    lines = ["# 주일 본기도의 문구. viamedia.anglican.kr 자료를 tools/sync_collects.py가 옮겨 적는다.",
             "# 손으로 고치지 말고 그 파일의 FIX와 KEEP을 고친다.",
             "#", "#     #날 이름          기도서 41~84쪽의 이름 그대로",
             "#     주기|본문         주기는 가·나·다·주간·전부", ""]
    for c in doc["collects"]:
        if c["day"] == "사순 3주일" and c["rubric"] == "가, 다해":
            # 가해와 다해가 같은 기도를 쓴다. 나해에도 이 말이 보이지 않게 해마다 나누어 둔다
            c["rubric"] = None
            same = c["cycles"].pop(0)
            c["cycles"] = [same | {"cycle": "가"}, c["cycles"][0], same | {"cycle": "다"}, *c["cycles"][1:]]
        if c["rubric"]:
            c["rubric"] = c["rubric"].replace("참조이 본기도", "참조. 이 본기도")
        lines.append(f"#{c['day']}")
        for cy in c["cycles"]:
            cy["texts"] = find(c, cy["cycle"])
            lines += [f"{cy['cycle']}|{t}" for t in cy["texts"]]
    doc["source"] = "대한성공회 기도서 「주일 본기도」. 문구와 맺음말은 viamedia.anglican.kr을 따른다."
    path.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    TXT.write_text("\n".join(lines) + "\n", encoding="utf-8")

    path = DATA / "feast-collects.json"
    doc = json.loads(path.read_text(encoding="utf-8"))
    extra = {name for _, name, _, _ in EXTRA}
    doc["feasts"] = [f for f in doc["feasts"] if f["name"] not in extra and f.get("month")]
    for f in doc["feasts"]:
        date = f"{f['month']:02d}.{f['day']:02d}"
        rows = [e for e in entries if e["date"] == date and e["type"] == "feast"
                and e["title"] not in extra]
        if len(rows) != 1:
            sys.exit(f"사이트에서 찾지 못했습니다: {date} {f['name']} {[e['title'] for e in rows]}")
        f["name"] = NAME.get((f["month"], f["day"]), f["name"])
        f["text"] = polish(rows[0]["text"], rows[0]["ending"])
    for date, name, page, secondary in EXTRA:
        month, day = map(int, date.split("."))
        e = next(e for e in entries if e["date"] == date and e["title"] == name)
        f = {"month": month, "day": day, "name": name, "page": page, "rubric": None,
             "text": polish(e["text"], e["ending"])}
        doc["feasts"].append(f | {"secondary": True} if secondary else f)
    doc["feasts"].sort(key=lambda f: (f["month"], f["day"], bool(f.get("secondary"))))
    for title, name in MOVABLE.items():
        e = next(e for e in entries if e["title"] == title)
        f = {"name": name, "rubric": None, "text": polish(e["text"], e["ending"])}
        doc["feasts"].append(f | ({"title": title, "weekday": WEEKDAY[e["weekday"]]} if title != name else {}))
    classes = json.loads((src / "commons.json").read_text(encoding="utf-8"))["classes"]
    for c in doc["commons"]:
        site = classes[COMMON[c["name"]]]["collect"]
        c["text"] = polish(site["text"].replace("{name}을(를)", "( )을/를").replace("{name}", "( )"), site["ending"])
    doc["source"] = "대한성공회 기도서 「축일 본기도」. 문구와 맺음말은 viamedia.anglican.kr을 따른다."
    path.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    print(sum(len(cy["texts"]) for c in json.loads((DATA / "collects.json").read_text(encoding="utf-8"))["collects"]
              for cy in c["cycles"]), "주일 본기도 ·", len(doc["feasts"]), "축일 본기도")


if __name__ == "__main__":
    main(sys.argv[1])
