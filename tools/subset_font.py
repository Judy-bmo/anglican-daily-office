#!/usr/bin/env python3
"""앱에 나오는 글자만 남겨 본문 글꼴을 줄인다.

예식문이나 성서 본문을 고쳐 새 글자가 들어오면 다시 돌린다. 빠진 글자는
기기 글꼴로 나오므로 깨지지는 않는다.

    npm i --prefix /tmp/font @expo-google-fonts/noto-serif-kr
    pip install fonttools brotli
    python3 tools/subset_font.py /tmp/font/node_modules/@expo-google-fonts/noto-serif-kr
"""
import sys
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'src/assets/fonts'
WEIGHTS = {'500Medium/NotoSerifKR_500Medium.ttf': 'noto-serif-kr-500.woff2',
           '700Bold/NotoSerifKR_700Bold.ttf': 'noto-serif-kr-700.woff2'}


def used_characters() -> str:
    chars = {chr(c) for c in range(0x20, 0x7F)}
    files = [*(ROOT / 'public/data').rglob('*.json'), *(ROOT / 'src').rglob('*.ts*'), ROOT / 'index.html']
    for f in files:
        chars |= set(f.read_text(encoding='utf-8'))
    return ''.join(sorted(c for c in chars if c >= ' '))


def shrink_marks(font) -> None:
    """기도문 사이의 ○ ● ◎가 글자보다 튀지 않게 한가운데를 기준으로 줄인다."""
    glyf, hmtx, cmap = font['glyf'], font['hmtx'], font.getBestCmap()
    for mark in '○●◎':
        name = cmap[ord(mark)]
        g = glyf[name]
        cx, cy = (g.xMin + g.xMax) / 2, (g.yMin + g.yMax) / 2
        advance = hmtx[name][0]
        slim = round(advance * 0.86)
        for i, (x, y) in enumerate(g.coordinates):
            g.coordinates[i] = (round((x - cx) * 0.76 + cx - (advance - slim) / 2), round((y - cy) * 0.76 + cy))
        g.recalcBounds(glyf)
        hmtx[name] = (slim, g.xMin)


def main() -> None:
    source = Path(sys.argv[1])
    text = used_characters()
    OUT.mkdir(parents=True, exist_ok=True)
    for name, out in WEIGHTS.items():
        options = subset.Options(flavor='woff2', layout_features=['kern', 'liga', 'ccmp', 'locl', 'mark', 'tnum'],
                                 hinting=False)
        font = subset.load_font(str(source / name), options)
        s = subset.Subsetter(options)
        s.populate(text=text)
        s.subset(font)
        shrink_marks(font)
        subset.save_font(font, str(OUT / out), options)
        print(out, (OUT / out).stat().st_size // 1024, 'KB', len(text), '자')


if __name__ == '__main__':
    main()
