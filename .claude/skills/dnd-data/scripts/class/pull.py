# 從 session 紀錄撈回 get_page_text 讀到的子職原文，避免手抄
# 用法: python -I pull.py <session.jsonl> <輸出資料夾> <職業簡中名，如 野蛮人>
# 前提: 頁面先用 SKILL.md 的腳本整理成一段段 "=====SUB <子職名>"
import json, sys
src, out, cls = sys.argv[1], sys.argv[2], sys.argv[3]
pages = {}
def walk(o):
    if isinstance(o, str):
        if "灰机wiki" in o[:120] and cls in o[:120] and "=====SUB" in o:
            ed = "2014" if "/2014/" in o[:300] else "2024"
            # 同一頁可能讀過好幾次，保留最完整的那份
            if len(o) > len(pages.get(ed, "")): pages[ed] = o
    elif isinstance(o, dict):
        for v in o.values(): walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
with open(src, encoding="utf-8") as f:
    for line in f:
        if "=====SUB" in line: walk(json.loads(line))
for k, v in pages.items():
    v = v.split("\nTab Context:")[0]
    open(f"{out}/sub-{k}.txt", "w", encoding="utf-8").write(v)
    print(k, len(v), v.count("=====SUB"))
