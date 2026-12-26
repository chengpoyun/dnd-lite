# 專長

共用流程與規則見 `../SKILL.md`。2.35.0 匯入 293 項。

## 來源
- 灰機「专长一览」逐頁按「導出JSON數據」→ `bundle.json`（抓法見 `capture.md`）。
- 放到 `data/import/huijiwiki-feats/`，拆成一書一資料夾：
  ```
  python -I .claude/skills/dnd-data/scripts/feats/split.py data/import/huijiwiki-feats
  ```

## 產生
```
node .claude/skills/dnd-data/scripts/feats/build.cjs
```
寫 `data/import/ability-preview-feats.{json,md}`。摘要在 `summaries/feats.json`，鍵是 `書代號/英文名`；敘述裡放 `[長]`／`[短]` 表示次數的恢復方式（決定 `recoveryType`，輸出時會拿掉）。

匯入＝用預覽的條目新增或覆蓋 `data/abilities.json` 裡同名的專長。`abilities.json` 裡另有先前手動加的專長（含魔獸），不要動。

## 規格
- 2014 版只有規則不同才另列（名稱加「(2014)」）；相同的列在產生器的 `SKIP`。
- 魔獸世界不重複匯入；「健壯」已存在，跳過。
- 來源欄一律「專長」。敘述開頭是類別與先決條件，接屬性值提升。
- 固定的屬性 +1、先攻、速度、HP、技能熟練寫進 `statBonuses`（產生器的 `EXTRA`）；可選屬性的不自動加。
- 灰機清單欄位偶爾缺字，先決條件以 JSON 為準（`PREREQ`）。
