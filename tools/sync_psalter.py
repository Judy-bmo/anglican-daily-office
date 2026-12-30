# -*- coding: utf-8 -*-
"""시편 문구(public/data/psalter.json)를 viamedia.anglican.kr의 「전례시편」으로 바꾼다.

편과 쪽, 낭송 구분, 영광송은 parse_psalter.py가 만든 것을 그대로 두고 절의 본문만 바꾼다.
사이트의 분명한 오자는 FIX에서 바로잡고, 하느님을 부르는 말은 LORD에서 기도서대로 적는다. 문장이 빠진 두 곳은 KEEP에서 채운다.

    python3 tools/sync_psalter.py <lps-1.json … lps-150.json이 있는 폴더>
"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PATH = ROOT / "public" / "data" / "psalter.json"

FIX = {
    (32, 5): ("용서 하셨", "용서하셨"),
    (44, 8): ("우리의 언제나", "우리는 언제나"),
    (55, 14): ("나눈며", "나누며"),
    (57, 10): ("닿았습 니다", "닿았습니다"),
    (68, 27): ("대표들가", "대표들이"),
    (73, 28): ("두소 시온", "수도 시온"),
    (75, 3): ("기둥들을 든든", "기둥들은 든든"),
    (76, 6): ("전차병들들이", "전차병들이"),
    (77, 19): ("발자취 를", "발자취를"),
    (86, 2): ("이종을", "이 종을"),
    (86, 14): ("때지어", "떼 지어"),
    (102, 2): ("들리지 마소서", "돌리지 마소서"),
    (103, 16): ("바람 곁에도", "바람결에도"),
    (116, 18): ("나의 성원을", "나의 서원을"),
    (126, 2): ("놀라와라", "놀라워라"),
    (135, 5): ("주 님이시다", "주님이시다"),
    (138, 2): ("명성보 다", "명성보다"),
    (139, 6): ("놀라와 내", "놀라워 내"),
    (139, 19): ("망하게 주소서", "망하게 하소서"),
    (148, 9): ("이 산 저산", "이 산 저 산"),
    (149, 5): ("찬치", "잔치"),
}
# 사이트는 「야훼」이나 기도서는 「주님」, 「주께서」인 절. 기도서를 따른다(2026-12-30 비모 결정).
# 기도서에도 「야훼」인 20:7, 81:10, 83:18, 113:5는 그대로 둔다.
LORD = {
    (18, 18): ("야훼께서", "주께서"), (18, 21): ("야훼께서", "주께서"), (18, 30): ("야훼의", "주님의"),
    (25, 15): ("야훼", "주님"), (64, 10): ("야훼에게서", "주님에게서"), (68, 26): ("야훼를", "주님을"),
    (89, 6): ("야훼와", "주와"), (106, 25): ("야훼의", "주님의"), (106, 34): ("야훼의", "주님의"),
    (107, 13): ("야훼께서", "주께서"), (144, 15): ("야훼를", "주님을"),
}
# 사이트에 뒷문장이 빠진 절. 기도서와 공동번역에는 모두 있어 앞서 쓰던 문장을 남긴다.
KEEP = {
    (141, 5): " ○ 나는 언제나 그들의 악행을 반대하여 기도합니다.",
    (142, 6): "나를 핍박하는 자들에게서 이 몸을 건져 주소서. ○ 그들은 나보다 강합니다.",
}


def main(src):
    doc = json.loads(PATH.read_text(encoding="utf-8"))
    used = set()
    for p in doc["psalms"]:
        num = p["number"]
        site = json.loads((pathlib.Path(src) / f"lps-{num}.json").read_text(encoding="utf-8"))["verses"]
        # 낭송 구분은 그 뒤에 오는 절에 걸어 둔다
        parts = {}
        for a, b in zip(p["verses"], p["verses"][1:]):
            if "part" in a:
                parts[b["n"]] = a["part"]
        out = []
        for v in site:
            n = "¶" if v.get("versicle") else str(v["number"])
            if v.get("range_end"):
                n = ",".join(str(i) for i in range(v["number"], v["range_end"] + 1))
            if n in parts:
                out.append({"part": parts.pop(n)})
            text = " ○ ".join(" ".join(s["text"].split()) for s in v["segments"])
            key = (num, v["number"])
            if key in FIX and FIX[key][0] in text:
                text = text.replace(*FIX[key])
                used.add(key)
            if key in LORD and LORD[key][0] in text:
                text = text.replace(*LORD[key])
                used.add(key)
            if key == (141, 5):
                text = text.replace(" ○ ", " ") + KEEP[key]
            out.append({"n": n, "text": text})
            if key == (142, 6):
                out.append({"n": "¶", "text": KEEP[key]})
        if parts:
            sys.exit(f"{num}편의 낭송 구분을 놓을 절이 없습니다: {parts}")
        p["verses"] = out
    if missing := (set(FIX) | set(LORD)) - used:
        sys.exit(f"사이트 문구가 바뀌어 고칠 곳을 찾지 못했습니다: {sorted(missing)}")
    doc["source"] = "대한성공회 기도서 「시편」. 문구는 viamedia.anglican.kr의 「전례시편」을 따른다."
    doc["note"] = "○=구절 중간 쉼, ¶=한 절을 두 절로 나눔"
    PATH.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    print(sum(len(p["verses"]) for p in doc["psalms"]), "줄")


if __name__ == "__main__":
    main(sys.argv[1])
