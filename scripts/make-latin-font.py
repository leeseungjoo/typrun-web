"""영어(라틴) 화면용 작은 본문 글꼴 만들기 — Pretendard 가변 폰트에서 라틴 글자만 뽑는다.

왜: 본문 글꼴 원본은 한글 전부가 든 2MB 한 파일이라, 한글을 쓰지 않는 영어 화면도 2MB 를 받고 있었다(2026-12-28).
사용: python -I scripts/make-latin-font.py <PretendardVariable.woff2> src/assets/fonts/TypRunLatin.woff2
  원본: https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/web/variable/woff2/PretendardVariable.woff2
  필요: pip install fonttools brotli
다 만들면 마지막에 찍히는 unicode-range 를 src/index.css 의 @font-face 'TypRun Latin' 에 그대로 옮긴다
(scripts/fonts.test.mjs 가 영어 문구의 글자가 모두 들어 있는지 본다).

라이선스: 원본은 SIL OFL 1.1, 예약 글꼴 이름 "Pretendard" — 고친 글꼴에는 그 이름을 쓸 수 없어 'TypRun Latin' 으로 바꾼다.
저작권·라이선스 표기(name 0·13·14)는 파일 안에 남긴다.
"""
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

FAMILY = "TypRun Latin"
# 라틴 기본·보충·확장 A(스페인어·포르투갈어·독일어·프랑스어·인도네시아어까지) + 화면에 쓰는 문장부호·통화·화살표·도형
WANTED = (
    list(range(0x20, 0x7F)) + list(range(0xA0, 0x180)) + [0x218, 0x219, 0x21A, 0x21B, 0x2C6, 0x2DA, 0x2DC, 0x3B1, 0x3B2]
    + list(range(0x2010, 0x2028)) + [0x2030, 0x2032, 0x2033, 0x2039, 0x203A, 0x2044]
    + [0x20A9, 0x20AB, 0x20AC, 0x20B9, 0x2116, 0x2122]
    + [0x2190, 0x2191, 0x2192, 0x2193, 0x2194, 0x2195, 0x2196, 0x2197, 0x2198, 0x2199, 0x21A9, 0x21AA, 0x21BA, 0x21BB]
    + [0x2212, 0x221E, 0x2248, 0x2260, 0x2264, 0x2265]
    + [0x25A0, 0x25A1, 0x25B2, 0x25B6, 0x25BC, 0x25C0, 0x25C6, 0x25C7, 0x25CB, 0x25CF, 0x2605, 0x2606, 0x2713, 0x2715]
)
FEATURES = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "case", "tnum", "pnum", "lnum"]
NAME_FAMILY, NAME_STYLE, NAME_UNIQUE, NAME_FULL, NAME_POSTSCRIPT = 1, 2, 3, 4, 6
NAME_KEEP = {0, 13, 14}  # 저작권 · 라이선스 설명 · 라이선스 주소


def as_unicode_range(codepoints: list[int]) -> str:
    parts, start, prev = [], None, None
    for cp in sorted(codepoints) + [None]:
        if start is not None and cp == prev + 1:
            prev = cp
            continue
        if start is not None:
            parts.append(f"U+{start:04X}" if start == prev else f"U+{start:04X}-{prev:04X}")
        start = prev = cp
    return ", ".join(parts)


def rename(font: TTFont) -> None:
    name = font["name"]
    name.names = [r for r in name.names if r.nameID in NAME_KEEP]
    postscript = FAMILY.replace(" ", "")
    for name_id, value in {
        NAME_FAMILY: FAMILY, NAME_STYLE: "Regular", NAME_UNIQUE: f"{postscript}-Subset", NAME_FULL: FAMILY, NAME_POSTSCRIPT: postscript,
    }.items():
        name.setName(value, name_id, 3, 1, 0x409)
    if "STAT" in font:
        del font["STAT"]  # 축 이름이 지운 name 항목을 가리킨다 — 웹에서는 쓰지 않는다
    for axis in font["fvar"].axes:
        axis.axisNameID = NAME_FAMILY
    font["fvar"].instances = []


def main(source: str, target: str) -> None:
    font = TTFont(source)
    have = set(font.getBestCmap())
    picked = [cp for cp in WANTED if cp in have]
    options = subset.Options(flavor="woff2", layout_features=FEATURES, name_IDs=["*"], name_languages=["*"], notdef_outline=True, hinting=False)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=picked)
    subsetter.subset(font)
    rename(font)
    font.flavor = "woff2"
    font.save(target)
    missing = [f"U+{cp:04X}" for cp in WANTED if cp not in have]
    print("원본에 없어 뺀 글자:", ", ".join(missing) or "없음")
    print("unicode-range:", as_unicode_range(picked))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
