"""Build the complete 398-clause Shanghan Lun data file.

Input : a long plain-text edition (default: source/shanghan-full.txt)
Output: data/shanghan.json + source/shanghan-398.txt (audit copy)

The parser intentionally does not "invent" any text: it only removes common
edition noise (page numbers, pinyin/annotation lines), joins wrapped lines,
and extracts chapter headings + numbered clauses.

Usage:
    python scripts/build-full-data.py
    python scripts/build-full-data.py --input my-book.txt --output data/shanghan.json
"""
from __future__ import annotations

import argparse
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_INPUT = ROOT / "source" / "shanghan-full.txt"
DEFAULT_OUTPUT = ROOT / "data" / "shanghan.json"
DEFAULT_AUDIT = ROOT / "source" / "shanghan-398.txt"
EXPECTED_COUNT = 398

CHAPTER_META: dict[str, tuple[str, str]] = {
    "辨太阳病脉证并治上": ("taiyang-shang", "太阳上篇"),
    "辨太阳病脉证并治中": ("taiyang-zhong", "太阳中篇"),
    "辨太阳病脉证并治下": ("taiyang-xia", "太阳下篇"),
    "辨阳明病脉证并治": ("yangming", "阳明篇"),
    "辨少阳病脉证并治": ("shaoyang", "少阳篇"),
    "辨太阴病脉证并治": ("taiyin", "太阴篇"),
    "辨少阴病脉证并治": ("shaoyin", "少阴篇"),
    "辨厥阴病脉证并治": ("jueyin", "厥阴篇"),
    "辨霍乱病脉证并治": ("huoluan", "霍乱篇"),
    "辨阴阳易差后劳复病脉证并治": ("yinyangyi", "阴阳易差后劳复篇"),
}

# 1–20 条保留原本人工挑选的关键词/学习提示；其余条文自动生成关键词。
CURATED_KEYWORDS: dict[int, list[str]] = {
    1: ["脉浮", "头项强痛", "恶寒"],
    2: ["发热", "汗出", "恶风", "脉缓", "中风"],
    3: ["恶寒", "体痛", "呕逆", "脉阴阳俱紧", "伤寒"],
    4: ["脉若静", "不传", "颇欲吐", "躁烦", "脉数急"],
    5: ["阳明", "少阳", "不传"],
    6: ["温病", "风温", "身灼热", "脉阴阳俱浮", "鼻息必鼾", "失溲", "惊痫", "瘛疭"],
    7: ["发热恶寒", "发于阳", "无热恶寒", "发于阴"],
    8: ["行其经尽", "再经", "针足阳明"],
    9: ["欲解时", "巳至未上"],
    10: ["风家", "表解", "不了了", "十二日"],
    11: ["身大热", "热在皮肤，寒在骨髓", "身大寒", "寒在皮肤，热在骨髓"],
    12: ["阳浮而阴弱", "啬啬恶寒", "淅淅恶风", "翕翕发热", "鼻鸣干呕", "桂枝汤"],
    13: ["头痛", "发热", "汗出", "恶风", "桂枝汤"],
    14: ["项背强几几", "反汗出", "桂枝加葛根汤"],
    15: ["下之后", "气上冲", "桂枝汤", "不上冲"],
    16: ["坏病", "观其脉证", "知犯何逆", "随证治之", "解肌", "脉浮紧", "常须识此"],
    17: ["酒客", "桂枝汤", "不喜甘"],
    18: ["喘家", "厚朴杏子"],
    19: ["服桂枝汤吐", "吐脓血"],
    20: ["遂漏不止", "恶风", "小便难", "四肢微急", "难以屈伸", "桂枝加附子汤"],
}

# 只给确定的多音字/生僻字加读音；其余条目保持 pinyin 缺失，App 会自动忽略。
CURATED_PINYIN: dict[int, dict[str, str]] = {
    1: {"恶寒": "wù hán / è hán"},
    3: {"恶寒": "wù hán / è hán"},
    6: {"瘛疭": "chì zòng"},
    12: {"啬啬": "sè sè", "淅淅": "xī xī", "翕翕": "xī xī"},
    14: {"几几": "shū shū / jǐ jǐ", "恶风": "wù fēng / è fēng"},
    20: {"恶风": "wù fēng / è fēng"},
    38: {"筋惕肉瞤": "jīn tì ròu shùn"},
    163: {"协热": "xié rè"},
}

CURATED_NOTES: dict[int, str] = {
    1: "提纲条文：太阳病总纲。",
    2: "太阳中风的主证与脉象。",
    3: "太阳伤寒的主证与脉象。",
    4: "辨太阳病传与不传。",
    5: "二三日不见阳明、少阳证，多为不传。",
    6: "温病与风温，以及误下、误火的变证。",
    7: "以发热与否辨病发于阳、发于阴。",
    8: "太阳病七日自愈，以及针法防传。",
    9: "太阳病欲解的时辰。",
    10: "风家表解后的恢复时间。",
    11: "辨真热假寒与真寒假热。",
    12: "桂枝汤证的主证与病机。",
    13: "桂枝汤证的代表条文。",
    14: "桂枝加葛根汤证。",
    15: "下后气上冲者，仍可解表。",
    16: "坏病随证治之，并列桂枝汤禁例。",
    17: "酒客不宜桂枝汤。",
    18: "喘家兼桂枝汤证加味。",
    19: "服桂枝汤致吐的变证。",
    20: "桂枝加附子汤证。",
}

CHAPTER_RE = re.compile(r"^辨[\u4e00-\u9fff]{1,40}脉证并治(?:[上中下])?$")
CLAUSE_RE = re.compile(r"^(\d{1,3})\s*[.．、]\s*(.+)$")
PAGE_NUMBER_RE = re.compile(
    r"^(?:"
    r"\d{1,4}"
    r"|第\s*\d{1,4}\s*页"
    r"|[—\-–－]\s*\d{1,4}\s*[—\-–－]"
    r"|\d{1,4}\s*/\s*\d{1,4}"
    r")$"
)
PINYIN_CHARS = "a-zA-ZāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜńňǹ"
INLINE_PINYIN_RE = re.compile(rf"[（(]\s*[{PINYIN_CHARS}\s]+\s*[）)]")
PINYIN_LINE_RE = re.compile(rf"^[\s.．、]*[\u4e00-\u9fff]?\s*[{PINYIN_CHARS}]+(?:\s+.*)?$")
BLANK_LINE_RE = re.compile(r"^[\s·•.．…—\-–－]*$")

# 依据底本注音/校注，把明确的古今字、异体字规范为现代通行字。
# 不在这里改“版本异文”（例如 92、141、321、390、392 条），这些在校勘报告中说明。
TEXT_NORMALIZATIONS: list[tuple[str, str]] = [
    ("痸疭", "瘛疭"),
    ("痓", "痉"),
    ("旋复代赭", "旋覆代赭"),
    ("恊", "协"),
    ("脐傍", "脐旁"),
    ("而写之", "而泻之"),
    ("畜血", "蓄血"),
]


def normalize_clause(text: str) -> str:
    for old, new in TEXT_NORMALIZATIONS:
        text = text.replace(old, new)
    return text


def normalize_lines(raw: str) -> list[str]:
    text = unicodedata.normalize("NFC", raw)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[\ufeff\u200b\u200c\u200d]", "", text)
    text = text.replace("\u3000", " ")

    lines: list[str] = []
    for raw_line in text.split("\n"):
        line = raw_line.replace("\t", " ").strip()
        line = re.sub(r"[ ]{2,}", " ", line)
        if not line or BLANK_LINE_RE.fullmatch(line):
            continue
        if PAGE_NUMBER_RE.fullmatch(line):
            continue
        line = INLINE_PINYIN_RE.sub("", line).strip()
        if not line:
            continue
        lines.append(line)
    return lines


def is_pinyin_line(line: str) -> bool:
    if not PINYIN_LINE_RE.fullmatch(line):
        return False
    # 真正的经文没有拉丁字母；含中文标点的行不应当作拼音删掉。
    return not re.search(r"[，。；：！？]", line)


def is_stop_line(line: str) -> bool:
    compact = re.sub(r"\s+", "", line)
    return compact in {"注音", "校注", "注释", "参考书目"} or compact.startswith("注音规则")


def flush_clause(chapter: dict | None, current: list | None) -> None:
    if chapter is None or current is None:
        return
    number, text = current
    text = INLINE_PINYIN_RE.sub("", text).strip()
    text = re.sub(r"\s*注\s*音\s*$", "", text)
    text = re.sub(r"\s*校\s*注\s*$", "", text)
    text = re.sub(r"\s+", "", text)
    text = normalize_clause(text)
    if not text:
        raise SystemExit(f"第 {number} 条正文为空，请检查源文本")
    chapter["items"].append({"number": number, "original": text})


def parse_book(raw: str) -> list[dict]:
    lines = normalize_lines(raw)
    chapters: list[dict] = []
    chapter: dict | None = None
    current: list | None = None
    seen_numbers: set[int] = set()

    for line in lines:
        if len(seen_numbers) >= EXPECTED_COUNT:
            break
        if chapter is not None and is_stop_line(line):
            break

        heading = line.strip(" 。.．")
        if CHAPTER_RE.fullmatch(heading):
            flush_clause(chapter, current)
            chapter = {"title": heading, "items": []}
            chapters.append(chapter)
            current = None
            continue

        match = CLAUSE_RE.match(line)
        if match:
            flush_clause(chapter, current)
            number = int(match.group(1))
            if number in seen_numbers:
                # 常见于正文之后的注音/校注重复序号，正文已抓完时直接停止。
                if len(seen_numbers) >= EXPECTED_COUNT:
                    break
                raise SystemExit(f"条文序号重复：{number}")
            if number > EXPECTED_COUNT:
                break
            seen_numbers.add(number)
            current = [number, match.group(2)]
            continue

        if current is None:
            # 序言、页码、拼音等章节外的内容直接跳过。
            continue
        if PAGE_NUMBER_RE.fullmatch(line) or is_pinyin_line(line):
            continue

        # 没有新序号的行视为上一条的换行续文。
        current[1] += line

    flush_clause(chapter, current)

    if not chapters:
        raise SystemExit("没有识别到任何篇章标题，请检查源文本格式")

    flat = [item for group in chapters for item in group["items"]]
    numbers = [item["number"] for item in flat]
    if len(flat) != EXPECTED_COUNT:
        raise SystemExit(f"应当解析出 {EXPECTED_COUNT} 条，实际 {len(flat)} 条")
    if numbers != list(range(1, EXPECTED_COUNT + 1)):
        missing = sorted(set(range(1, EXPECTED_COUNT + 1)) - set(numbers))
        duplicates = sorted({n for n in numbers if numbers.count(n) > 1})
        raise SystemExit(f"条文序号不连续；缺失 {missing[:10]}，重复 {duplicates[:10]}")
    return chapters


def derive_keywords(original: str) -> list[str]:
    candidates = [
        part.strip()
        for part in re.split(r"[，。；：！？、而\s]+", original)
        if 2 <= len(part.strip()) <= 6
    ]
    unique = list(dict.fromkeys(candidates))
    selected: list[str] = []
    for candidate in sorted(unique, key=len):
        if len(selected) >= 3:
            break
        if any(candidate in item or item in candidate for item in selected):
            continue
        selected.append(candidate)
    if not selected:
        clean = re.sub(r"[，。；：！？、而\s]", "", original)
        if len(clean) >= 2:
            selected.append(clean[: min(4, len(clean))])
    return sorted(selected, key=original.find)


def build_data(chapters: list[dict]) -> dict:
    out_chapters = []
    for index, chapter in enumerate(chapters, start=1):
        title = chapter["title"]
        chapter_id, short_title = CHAPTER_META.get(
            title,
            (f"chapter-{index:02d}", title.replace("辨", "").replace("病脉证并治", "")),
        )
        items = []
        for item in chapter["items"]:
            number = item["number"]
            original = item["original"]
            keywords = CURATED_KEYWORDS.get(number) or derive_keywords(original)
            for keyword in keywords:
                if keyword not in original:
                    raise SystemExit(f"第 {number} 条关键词不在原文中：{keyword}")
            item_data = {
                "id": f"sh-{number:03d}",
                "number": str(number),
                "original": original,
                "keywords": keywords,
                "note": CURATED_NOTES.get(number, ""),
                "translation": "",
            }
            if number in CURATED_PINYIN:
                for term in CURATED_PINYIN[number]:
                    if term not in original:
                        raise SystemExit(f"第 {number} 条读音词不在原文中：{term}")
                item_data["pinyin"] = CURATED_PINYIN[number]
            items.append(item_data)
        out_chapters.append(
            {
                "id": chapter_id,
                "title": title,
                "shortTitle": short_title,
                "items": items,
            }
        )

    return {
        "version": "宋本伤寒论-398条-v1.1",
        "source": "宋本《伤寒论》",
        "editionNote": (
            f"据宋本《伤寒论》原文整理，参校《金匮玉函经》《注解伤寒论》等相关古籍异文；"
            f"共 {sum(len(c['items']) for c in out_chapters)} 条、{len(out_chapters)} 篇；"
            "古今字、异体字已作规范处理，内容持续校对中。"
        ),
        "chapters": out_chapters,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="生成《伤寒论》398 条完整词库")
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--audit", type=Path, default=DEFAULT_AUDIT)
    args = parser.parse_args()

    if not args.input.exists():
        raise SystemExit(f"找不到输入文件：{args.input}")
    chapters = parse_book(args.input.read_text(encoding="utf-8"))
    data = build_data(chapters)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    audit_lines = [
        f"{item['number']}. {item['original']}"
        for chapter in data["chapters"]
        for item in chapter["items"]
    ]
    args.audit.parent.mkdir(parents=True, exist_ok=True)
    args.audit.write_text("\n".join(audit_lines) + "\n", encoding="utf-8")

    print(f"Wrote {args.output} ({sum(len(c['items']) for c in data['chapters'])} items)")
    print(f"Wrote {args.audit}")
    for chapter in data["chapters"]:
        print(f"  {chapter['title']}: {len(chapter['items'])} 条")


if __name__ == "__main__":
    main()
