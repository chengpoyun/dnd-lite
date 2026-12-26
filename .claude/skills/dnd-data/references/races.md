# 種族特性

資料檔 `data/abilities.json`（來源＝種族）。一個特性一筆；app 沒有「選種族」欄位，玩家從能力庫學。

## 來源
灰機「种族一览」https://dnd.huijiwiki.com/wiki/种族一览 。排除合作方、排除自製，規則限定分兩次抓：「广义5.5E」（2024 系）和「只限5E」（2014），XHR 回應的 `_embedded`（`dataType: race`）。抓法見 `capture.md`，存成 `data/import/huijiwiki-races/*.json`（`{ y2024: [...], y2014: [...] }`）。

## 規格（使用者 2026-12-26 同意）
- 2014 與 2024 效果不同就兩版都留，2014 版名稱加「(2014)」；只有 2014 版的種族不加。效果差不多的特性只留 2024。同一個 2014 種族多書重印只取最新。
- 亞種／血統：2024 血統選項寫在該特性敘述裡；2014 亞種獨有特性另立。
- 只收有規則效果的特性（年齡、陣營、體型、語言不收）；速度不是 30 尺或有特殊移動方式才收。2014 固定屬性加值每個種族一筆，學會後自動加值。
- 不收 Plane Shift、UA、第三方；魔獸種族已從規則書匯入，不從 wiki 匯入；既有種族條目不動。

## 名稱
`矮人-石中精妙`、`矮人(2014)-丘陵矮人: 矮人剛毅`、`矮人(2014)-屬性加值`。Gnome＝侏儒、Goblin＝哥布林；和魔獸同名的（哥布林、牛頭人）2014 版加「(2014)」。

## 產生
`node .claude/skills/dnd-data/scripts/races/build.cjs` → `data/import/ability-preview-races.{json,md}`。摘要 `summaries/races.json`，鍵是「種族 id/特性英文名」，值 `"="` 表示和另一版相同、不收（SRD 條目也可用它略過）。取捨、自動加值（`EXTRA`）、恢復類型例外都寫在產生器裡。缺摘要時 `node .claude/skills/dnd-data/scripts/batch.cjs race`。

## 注意
- 洛溫（LFL）種族是 `_copy` 別的種族再修改，產生器會展開。
- 匯入後重跑的輸出應和資料檔裡的條目一致。
