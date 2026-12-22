#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
构建「提示词库」页面所需的数据文件。

数据源：https://github.com/freestylefly/awesome-gpt-image-2 （MIT）
  data/cases.json 里的 546 条案例，每条含中文标题、分类、风格、场景、完整 prompt、原帖链接。

产物（供 static/prompts/ 直接加载，零依赖、零运行时外部请求）：
  static/prompts/data/index.js      元数据：标题 / 分类 / 标签 / 字符数 / 原帖链接
  static/prompts/data/cat-<id>.js   按分类切分的完整 prompt 正文，点开卡片时才加载

这样做的好处：首屏只拉 index.js（约 100KB），正文按分类懒加载，
不用把上游 1.35MB 的 JSON 整个塞给访客。

用法：python3 scripts/build_prompts_data.py
失败且本地已有旧数据时保留旧数据、退出码 0，不阻塞 Hugo 构建。
"""

import json
import os
import sys
import urllib.request
from datetime import datetime, timezone, timedelta

SRC = "https://raw.githubusercontent.com/freestylefly/awesome-gpt-image-2/main/data/cases.json"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "static", "prompts", "data")

# 分类：英文原名 -> (短 id, 中文名)
CATS = {
    "Posters & Typography":       ("poster",    "海报与排版"),
    "Photography & Realism":      ("photo",     "摄影与写实"),
    "UI & Interfaces":            ("ui",        "界面与交互"),
    "Illustration & Art":         ("illus",     "插画与艺术"),
    "Charts & Infographics":      ("chart",     "图表与信息图"),
    "Products & E-commerce":      ("product",   "产品与电商"),
    "Characters & People":        ("character", "角色与人物"),
    "Brand & Logos":              ("brand",     "品牌与标识"),
    "Other Use Cases":            ("other",     "其他用途"),
    "Scenes & Storytelling":      ("scene",     "场景与叙事"),
    "History & Classical Themes": ("history",   "历史与古典"),
    "Architecture & Spaces":      ("arch",      "建筑与空间"),
    "Documents & Publishing":     ("doc",       "文档与出版物"),
}

# 风格标签：上游有 Product/Products、Character/Characters 这类重复项，合并
STYLES = {
    "UI": "界面", "Realistic": "写实", "Poster": "海报",
    "Character": "角色", "Characters": "角色",
    "Illustration": "插画", "Brand": "品牌",
    "Infographic": "信息图", "Charts": "信息图",
    "Product": "产品", "Products": "产品",
    "3D": "3D", "Classical": "古典", "History": "历史",
    "Architecture": "建筑", "Documents": "文档",
    "Photography": "摄影", "Scenes": "场景",
    "Other Use Cases": "其他",
}

SCENES = {
    "Tech": "科技", "Commerce": "商业", "Fashion": "时尚",
    "Social": "社交", "Story": "故事", "Creative": "创意",
    "Travel": "旅行", "Food": "美食", "Education": "教育",
    "History": "历史",
}


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "prompts-data-builder/1.0"})
    with urllib.request.urlopen(req, timeout=45) as r:
        return r.read().decode("utf-8")


def dedupe(seq):
    seen, out = set(), []
    for x in seq:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out


def main():
    os.makedirs(OUT_DIR, exist_ok=True)

    try:
        raw = fetch(SRC)
        data = json.loads(raw)
        cases = data.get("cases") or []
        if not cases:
            raise ValueError("cases 为空")
    except Exception as e:
        have = os.path.exists(os.path.join(OUT_DIR, "index.js"))
        print("::warning::拉取上游数据失败：%s" % e)
        if have:
            print("沿用仓库里已有的 data/index.js，本次跳过重建")
            return 0
        print("::error::拉取失败且没有旧数据可沿用")
        return 1

    items = []
    chunks = {}

    for c in cases:
        cid = c.get("id")
        prompt = (c.get("prompt") or "").strip()
        if not cid or not prompt:
            continue
        cat_en = c.get("category") or "Other Use Cases"
        cat_id, cat_zh = CATS.get(cat_en, ("other", "其他用途"))

        styles = dedupe([STYLES.get(s, s) for s in (c.get("styles") or [])])
        scenes = dedupe([SCENES.get(s, s) for s in (c.get("scenes") or [])])

        items.append({
            "i": cid,
            "t": (c.get("title") or "未命名").strip(),
            "c": cat_id,
            "g": styles,
            "s": scenes,
            "n": len(prompt),
            "u": c.get("sourceUrl") or "",
            "b": c.get("sourceLabel") or "",
        })
        chunks.setdefault(cat_id, {})[str(cid)] = prompt

    items.sort(key=lambda x: x["i"], reverse=True)

    # 分类统计（按数量降序）
    counts = {}
    for it in items:
        counts[it["c"]] = counts.get(it["c"], 0) + 1
    cats = sorted(
        [[cid, zh, counts[cid]] for cid, zh in CATS.values() if counts.get(cid)],
        key=lambda x: -x[2],
    )

    tz = timezone(timedelta(hours=8))
    index = {
        "updated": datetime.now(tz).strftime("%Y-%m-%d"),
        "total": len(items),
        "cats": cats,
        "items": items,
    }

    index_path = os.path.join(OUT_DIR, "index.js")
    with open(index_path, "w", encoding="utf-8") as f:
        f.write("window.PI=")
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    # 清掉已经不存在分类的旧文件
    wanted = {"cat-%s.js" % cid for cid in chunks}
    for name in os.listdir(OUT_DIR):
        if name.startswith("cat-") and name.endswith(".js") and name not in wanted:
            os.remove(os.path.join(OUT_DIR, name))

    total_text = 0
    for cat_id, mapping in chunks.items():
        total_text += sum(len(v) for v in mapping.values())
        path = os.path.join(OUT_DIR, "cat-%s.js" % cat_id)
        with open(path, "w", encoding="utf-8") as f:
            f.write("window.PT=window.PT||{};window.PT[%s]=" % json.dumps(cat_id))
            json.dump(mapping, f, ensure_ascii=False, separators=(",", ":"))
            f.write(";\n")

    print("条目 %d，分类 %d，正文合计 %d 字符" % (len(items), len(cats), total_text))
    print("index.js %.0f KB，最大分类文件 %.0f KB" % (
        os.path.getsize(index_path) / 1024,
        max(os.path.getsize(os.path.join(OUT_DIR, n)) for n in wanted) / 1024,
    ))
    return 0


if __name__ == "__main__":
    sys.exit(main())
