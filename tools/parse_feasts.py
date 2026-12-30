# -*- coding: utf-8 -*-
"""월별 축일표(32~38쪽) → 구조화 JSON.

기도서 32쪽 범례: 큰 글씨에 밑줄 = 대축일, 고딕 큰 글씨체(붉은 글씨) = 주요축일,
바탕체 = 축일, 이탤릭체 = 기념일.
"""
import sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pdfplumber
from extract import char_text, _is_rubric
from joinwords import join as join_lines

SRC = "TalkFile_성공회-기도서2004년-판 (1) (2).pdf"
FIRST, LAST = 32, 38
MONTH = re.compile(r"^(\d{1,2})\s*월\s*$")
# 자간이 넓은 줄은 날짜가 「1 3 일」처럼 벌어져 나오므로 숫자 사이 공백을 허용한다.
DAY = re.compile(r"^(\d\s*\d?)\s*(?:[-~]\s*(\d\s*\d?))?\s*일\s*(.*)$")
NOTE = re.compile(r"^[*※]\s*(.+)$")
FOOTER = re.compile(r"^교회력\s*\d{2}$|^\d{2}\s*교회력$|^\d{2}$")


def rows_of(page):
    rows = []
    for c in sorted(page.chars, key=lambda c: (c["top"], c["x0"])):
        if not c["text"].strip():
            continue
        mid = (c["top"] + c["bottom"]) / 2
        for r in rows:
            if abs(r["mid"] - mid) <= 4.2:
                r["chars"].append(c); break
        else:
            rows.append({"mid": mid, "chars": [c]})
    underlines = [(l["x0"], l["x1"], l["top"]) for l in page.lines]
    out = []
    for r in sorted(rows, key=lambda r: r["mid"]):
        cs = sorted(r["chars"], key=lambda c: c["x0"])
        gaps = [(b["x0"] - a["x1"]) / a["size"] for a, b in zip(cs, cs[1:])]
        rounded = [round(g, 2) for g in gaps]
        base = max(set(rounded), key=rounded.count) if rounded else 0
        parts = [char_text(cs[0])]
        for (a, b), g in zip(zip(cs, cs[1:]), gaps):
            if g > base + 0.12:
                parts.append(" ")
            parts.append(char_text(b))
        body = [c for c in cs if c["size"] > 16]          # 날짜 숫자는 작은 글씨
        out.append({
            "text": "".join(parts).strip(),
            "x0": round(cs[0]["x0"], 1),
            "size": round(max(c["size"] for c in cs), 1),
            "red": sum(1 for c in body if _is_rubric(c)) > max(1, len(body)) * 0.5,
            "italic": sum(1 for c in body if abs(c["matrix"][2]) > 0.5) > max(1, len(body)) * 0.5,
            "underline": any(abs(t - r["mid"]) < 14 and x0 < cs[-1]["x1"] and x1 > cs[0]["x0"]
                             for x0, x1, t in underlines),
        })
    return out


# 자간이 고른 줄에서는 낱말 사이가 벌어지지 않아 붙어 나온다.
# 「성무일과 송가표」 쪽의 joinwords.JOIN_OVERRIDE 와 같은 성격의 표다.
NAME_FIXES = {
    "성모수태고지": "성모 수태고지",
    "성세례요한탄생": "성 세례 요한 탄생",
    "사도성토마": "사도 성 토마",
    "성십자가의 날": "성 십자가의 날",
    "베네딕트(몬테카씨노의 수도원장, 서방 수도원의 교부, 550년경)":
        "베네딕트(몬테 카씨노의 수도원장, 서방 수도원의 교부, 550년경)",
}

# 앱에 실리는 최종 이름과 날짜는 sync_feasts.py가 viamedia.anglican.kr에 맞춘다.
# 아래는 그 전 단계다. 이름의 문구는 서울교구 「성공회사목예식서」(book-of-prayer.imweb.me)를 따른다.
# 그쪽이 「증거자」「시인」「탄생」처럼 책에 있는 말을 덜어낸 자리는 책을 따랐고,
# 문구나 표기가 다른 자리만 옮겼다.
WORDING = {
    "거룩한 이름 예수": "거룩한 이름 예수(주의 할례)",
    "대한성공회 최초의 한국인 수녀 이비비 서원일(1932)":
        "대한성공회 최초의 한국인 수녀 이비비 종신 서원일(1932)",
    "안토니오(에집트 은수자, 수도원장, 356년)":
        "안토니오(이집트 은수자, 수도원장, 356년)",
    "폴리캅(주교, 순교자, 스미르나, 156년경)": "폴리갑(주교, 순교자, 스미르나, 156년경)",
    "디트리히 본회퍼(독일, 학자, 순교자, 1945년)":
        "디트리히 본회퍼(독일학자, 순교자, 1945년)",
    "라틴 문 앞의 성 요한 사도": "라틴 문 앞의 사도 성 요한",
    "아씨시의 프란시스(수사, 부제, 작은 자들의 공동체 설립자, 1226년)":
        "아씨시의 프란시스(수사, 부제, 작은 자들의 수도공동체 설립자, 1226년)",
    "안나와 요하킴(성모 마리아의 양친)": "안나와 요아킴(성모 마리아의 양친)",
    "아빌라의 데레사(1592년)": "아빌라의 데레사(1582년)",   # 데레사는 1582년에 선종했다
    "프란시스 사베리오(선교사, 동양 수호성인, 1552년)":
        "프란시스 사베리오(선교사, 동양의 수호성인, 1552년)",
}

# 고딕으로 찍힌 주요축일. 이름만 보고는 가릴 수 없다 — 디모테오와 디도(「사도 바울로의
# 동역자」)와 「라틴 문 앞의 성 요한 사도」는 바탕체(축일)이고, 성십자가 · 한국인 순교자 ·
# 설립 기념일 · 예루살렘의 성 야고보는 고딕(주요축일)이다. 32~38쪽 판면을 보고 적었다.
MAJOR_BY_TEXT = re.compile(
    r"^사도|복음사가|죄없는 어린이|성\s*요셉|막달라 마리아|성\s*스테파노|성\s*십자가의 날|"
    r"한국인 순교자|성\s*니콜라|성모 방문|예루살렘의 성 야고보|대한성공회 설립 기념일")


def rank_of(row):
    if row["underline"]:
        return "principal"      # 대축일
    if row["red"]:
        return "major"          # 주요축일
    if row["italic"]:
        return "memorial"       # 기념일
    return "feast"              # 축일


def main():
    feasts, notes, month, prev = [], [], None, None
    with pdfplumber.open(SRC) as pdf:
        for pno in range(FIRST, LAST + 1):
            for row in rows_of(pdf.pages[pno - 1]):
                t = row["text"]
                if not t or FOOTER.match(t) or t.startswith("월별 축일"):
                    continue
                if row["size"] < 16 and "범례" not in t and t.startswith("큰 글씨"):
                    continue
                if m := MONTH.match(t):
                    month, prev = int(m.group(1)), None
                    continue
                if month is None:
                    continue
                if m := NOTE.match(t):
                    notes.append({"month": month, "text": m.group(1).strip()}); prev = None
                    continue
                if m := DAY.match(t):
                    if m.group(2):
                        # 「18-25일 사이에 오는 주일의 주간…」처럼 기간을 가리키는 줄은
                        # 특정 날짜의 축일이 아니라 그 달의 안내문이다.
                        notes.append({"month": month, "text": t}); prev = None
                        continue
                    name = m.group(3).strip()
                    name = NAME_FIXES.get(name, name)
                    name = WORDING.get(name, name)
                    rank = rank_of(row)
                    if rank == "feast" and MAJOR_BY_TEXT.search(name):
                        rank = "major"
                    f = {"month": month, "day": int(m.group(1).replace(" ", "")),
                         "name": name, "rank": rank, "page": pno}
                    feasts.append(f); prev = f
                    continue
                if prev is not None and row["x0"] > 90:
                    # 날짜가 없는 줄은 같은 날짜의 둘째 항목이거나 앞 줄에서 넘어온 줄이다.
                    # 이 책에서 줄이 넘어가는 자리는 언제나 괄호 안이므로,
                    # 앞 줄의 괄호가 닫히지 않았을 때만 이어붙인다.
                    if prev["name"].count("(") > prev["name"].count(")"):
                        joined = join_lines(prev["name"], t)
                        joined = NAME_FIXES.get(joined, joined)
                        prev["name"] = WORDING.get(joined, joined)
                    else:
                        feasts.append({"month": prev["month"], "day": prev["day"],
                                       "name": WORDING.get(NAME_FIXES.get(t, t),
                                                          NAME_FIXES.get(t, t)),
                                       "rank": ("major" if MAJOR_BY_TEXT.search(t) else rank_of(row)),
                                       "page": pno})
                    continue
                notes.append({"month": month, "text": t})

    json.dump({"source": "대한성공회 기도서(2004) 32~38쪽 「월별 축일」",
               "legend": {"principal": "대축일", "major": "주요축일",
                          "feast": "축일", "memorial": "기념일"},
               "feasts": feasts, "notes": notes},
              open("public/data/feasts.json", "w"), ensure_ascii=False, indent=1)
    from collections import Counter
    print("축일 수:", len(feasts), Counter(f["rank"] for f in feasts))
    print("이동/파생 안내:", len(notes))
    for f in feasts:
        if f["rank"] in ("principal", "major"):
            print(f"   [{f['rank']:>9}] {f['month']:>2}/{f['day']:<2} {f['name']}")


main()
