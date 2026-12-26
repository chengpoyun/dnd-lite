# 物品

共用流程與規則見 `../SKILL.md`。2.37.0 時共 1,824 筆。

## 來源
灰機「物品一览」分頁清單（抓法見 `capture.md`），要抓**兩次**：
- 篩選「广义5.5E」→ `data/import/huijiwiki-items/bundle.json`
- 篩選「只限5E」→ `data/import/huijiwiki-items/y2014.json`（第一批拿不到 2014 版）

匯出檔沒有的共用詞條表從 `https://5e.tools/data/generated/gendata-tables.json` 取。

## 產生
```
node .claude/skills/dnd-data/scripts/items/build.cjs
```
寫 `data/import/item-preview.{json,md}`。摘要在 `summaries/items.json`（鍵是英文名；`+N 名稱` 是 +1/+2/+3 共用）。多件物品共用的隨機表在 `summaries/item-tables.json`。匯入＝整份預覽覆蓋 `data/general-items.json`。

## 規格（使用者決定的）
1. 魔法物品的變體（同一效果套不同武器／護甲）收合成一筆；效果不同的子項（抗性種類、巨人力量）各自一筆。
2. 版本規則同法術。一般非魔法裝備只留 2024。兩版都留的列在 `KEEP_BOTH`。
3. 冒險模組專屬物品不收。
4. 只有固定、裝備期間無條件生效的加值寫 `statBonuses`（`BONUS` 表）；武器命中／傷害加值不寫。
5. 分類：裝備＝武器、護甲、戒指、法杖、魔杖、權杖、奇物；藥水；其他（卷軸、裝備、工具、寶石、彈藥）＝雜項。

## 產生器的判斷
- 成長型物品的第一階（`(Dormant)` 等）雖然像變體，規則只寫在它身上，要保留。
- 只當分類用、子項都在清單裡的母項不收。
- 靠 `_copy` 繼承的物品匯出檔沒有內文，要寫摘要。
- 寶石、藝術品、錢幣只留價值與重量。
- 物品自己的隨機表寫進敘述；多件共用的獨立成一筆，敘述寫「見「○○表」」。
- 既有條目保留名稱、類別、部位、加值。
