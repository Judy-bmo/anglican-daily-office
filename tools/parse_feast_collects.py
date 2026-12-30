# -*- coding: utf-8 -*-
"""축일 본기도(85~102쪽) → 구조화 JSON.

  날 표제    「1월 25일 사도 성 바울로의 회심 백색」 (이름만 있고 기도가 없는 날이 더 많다)
  지시문     「성지주일과 부활 2주일 사이에 올 때는 이동한다.」
  본문       첫 줄만 들여쓰고 이어지는 줄은 판면 왼쪽 끝에서 시작한다
  독서       13pt 한 줄 — 성찬례 독서이므로 싣지 않는다
  성인 공통   101쪽부터. 붉은 표제(순교자 · 선교사 …) 아래 기도 하나씩

기도문은 책에서 뽑고, 서울교구 「성공회사목예식서」와 다른 여덟 곳은 WORDING 표로 바꾼다.
책에는 맺음말이 인쇄되어 있지 않아, 어느 맺음말로 마치는지도 예식서를 따른다.
"""
import sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pdfplumber
from extract import page_lines
from joinwords import join as join_lines

SRC = "TalkFile_성공회-기도서2004년-판 (1) (2).pdf"
FIRST, LAST = 85, 102

FOOTER = re.compile(r"^\d{2,3}\s*본기도$|^축일본기도\s*\d{2,3}$")
# 자간이 넓은 줄에서는 「1 0 월 1 0 일」처럼 벌어진다
HEAD = re.compile(r"^((?:\d ?){1,2}) ?월 ?((?:\d ?){1,2}) ?(-\d+)?일\s*(.+)$")
COLOR = re.compile(r"\s*(백색|홍색|자색)$")

ENDINGS = {
    "이름": "성부와 성령과 함께 한 분 하느님이신 우리 주 예수 그리스도의 이름으로 기도하나이다. 아멘",
    "찬양": "성부 하느님께서는 성령 안에서 성자 예수 그리스도를 통하여 이제와 영원토록 "
            "찬양을 받으시나이다. 아멘",
}
# 「찬양」으로 마치는 날. 나머지는 「이름」으로 마친다.
PRAISE = {"1-25", "5-6", "5-14", "7-22", "7-25", "8-1", "8-24", "9-26", "9-29", "11-1",
          "12-3", "12-6", "12-26", "12-27", "12-28",
          "순교자", "선교사", "신학자 및 교육자", "수도자", "다른 성인들"}
# 예식서에 없는 날 — 책 본문 그대로 둔다
NO_ENDING = {"5-3"}

# 줄을 이을 때 어긋난 띄어쓰기
SPACING = {
    "불화하고적대하는": "불화하고 적대하는",
    "본 받게": "본받게",
    "속죄받은": "속죄 받은",
}


# 예식서 문구로 바꾸는 곳. 「요아킴」은 예식서 기도문의 표기로, 이름도 여기에 맞춘다.
WORDING = {
    "3-19": [("보호자이며 성모", "보호자이며 동정 성모")],
    "5-31": [
        ("주님의 은총으로 성자 예수를 잉태케 하심으로써 동정녀 마리아를 축복하셨나이다",
         "성자 예수를 잉태한 마리아로 하여금 세상을 향한 주님의 크신 사랑을 찬양케 하셨나이다"),
        ("우리가 자신을 낮추어 주님의 뜻에 온전히 순종한 성모를 본받게 하소서",
         "우리도 주님의 뜻에 온전히 순종하고 크신 사랑을 찬양함으로 이 세상 속에서 주님의 영광을 나타내게 하소서"),
    ],
    "7-22": [("회복시키시어", "회복시키시고"), ("기도하오니, 우리의", "비오니, 우리의"),
             ("더욱 사랑하게", "더욱 알게")],
    "7-25": [
        ("사도 중의 첫 순교자 야고보를", "열두 제자 중 처음으로 주님을 위하여 순교한 사도 야고보를"),
        ("자신을 버리고 봉사하는 정신이 참된 권위의 근본임을",
         "참된 권위의 원천이 자신을 버리고 봉사하는 정신에 있음을"),
    ],
    "7-26": [("요하킴", "요아킴")],
    "8-15": [("어머니이신 동정녀", "어머니, 복되신 동정녀")],
    "12-8": [("동정녀 마리아", "동정 마리아")],
    "순교자": [("힘을 주사", "힘을 주시어")],
}


def finish(key, text):
    for a, b in WORDING.get(key, []):
        if a not in text:
            sys.exit(f"WORDING 을 찾지 못했습니다: {key} {a}")
        text = text.replace(a, b)
    for a, b in SPACING.items():
        text = text.replace(a, b)
    if key in NO_ENDING:
        return text
    return f"{text} {ENDINGS['찬양' if key in PRAISE else '이름']}"


def main():
    feasts, commons = [], []
    cur, common_part = None, False
    with pdfplumber.open(SRC) as pdf:
        for pno in range(FIRST, LAST + 1):
            for l in page_lines(pdf.pages[pno - 1]):
                t = l["text"].strip()
                if not t or FOOTER.match(t) or l["size"] >= 29:
                    continue
                if t == "성인 공통":
                    common_part, cur = True, None
                    continue
                if common_part:
                    # 101쪽 머리의 안내는 문장이고, 갈래 표제는 짧은 이름이다
                    if l["rubric"]:
                        if l["x0"] < 90 and not l["full"] and not t.endswith("."):
                            cur = {"name": t, "page": pno, "text": ""}
                            commons.append(cur)
                        continue
                else:
                    # 지시문도 「10월 30일과 11월 5일 사이에…」처럼 날짜로 시작하는 것이 있다
                    m = None if l["rubric"] else HEAD.match(t)
                    if m:
                        month, day = (int(re.sub(r"\s", "", g)) for g in m.group(1, 2))
                        name = COLOR.sub("", m.group(4)).strip()
                        cur = {"month": month, "day": day, "name": re.sub(r"\s*\([^)]*\)?$", "", name),
                               "page": pno, "rubric": None, "text": ""}
                        feasts.append(cur)
                        continue
                    if l["rubric"]:
                        if cur is not None:
                            cur["rubric"] = join_lines(cur["rubric"], t) if cur["rubric"] else t
                        continue
                if cur is None or l["size"] < 16:
                    continue
                # 앞 쪽 표제에서 넘어온 뒷줄(「1556년)」)은 본문보다 훨씬 들여쓰여 있다
                if l["x0"] > 120:
                    continue
                if not cur["text"]:
                    cur["page"] = pno
                cur["text"] = join_lines(cur["text"], t) if cur["text"] else t

    feasts = [f for f in feasts if f["text"]]
    for f in feasts:
        f["name"] = f["name"].replace("요하킴", "요아킴")
        f["text"] = finish(f"{f['month']}-{f['day']}", f["text"])
    for c in commons:
        c["text"] = finish(c["name"], c["text"])

    out = {"source": "대한성공회 기도서(2004) 85~102쪽 「축일 본기도」. "
                     "문구와 맺음말은 서울교구 「성공회사목예식서」를 따른다.",
           "feasts": feasts, "commons": commons}
    with open("public/data/feast-collects.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"축일 본기도 {len(feasts)}일치 · 성인 공통 {len(commons)}갈래")


if __name__ == "__main__":
    main()
