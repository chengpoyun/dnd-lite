# MH素材

共用流程見 `../SKILL.md`。資料檔 `data/mh-materials.json`，型別 `types/mhMaterial.ts`。

## 兩條路
**自動（平常的新素材）**：Notion「dnd-lite 待上線素材」→ GitHub Actions 每天跑 `scripts/sync-notion-materials.mjs`，只新增或補空白欄位，衝突寫回 Notion 給人確認。合併規則在 `scripts/lib/mhCatalogMerge.mjs`。這條路不升版號。它會直接推上 main，所以本機動這個檔之前先 `git pull`。

**手動（使用者給照片或文字）**：
1. 照片放 `data/import/`，逐字辨識，看不清楚的字列出來問，不要猜。
2. 先用中文名、再用英文名比對目錄，避免重複。
3. 列出要新增／修改的內容給使用者確認，再照 `../SKILL.md` 步驟 5（少量補充升 patch）。

## 欄位
- `name`（唯一鍵）、`nameEn`、`source`（哪隻怪物；沒有特定怪物寫「採集」）。
- `rarity` 是怪物的 CR，存文字（`"15"`、`"1/8"` 照寫，不換算）；採集素材為 `null`。
- `weaponDecoration`／`armorDecoration`、`decorationEffects.{weapon,armor}.{note,statBonuses}`。
- 有明確固定數值的鑲嵌效果才寫 `statBonuses`（例：力量改為 25 用 `abilityScoreFloors`），其餘只寫 `note`。
- 不確定既有素材是不是同一個東西（譯名不同）時問使用者。

## 玩家資料
`node scripts/scan-mh-materials.mjs` 唯讀掃描玩家持有、目錄缺的素材。要改玩家資料只能改「貝瑞」，改前備份到 `backups/`（不進版控）。

## 驗證
`npx vitest run src/test/mhMaterialCatalog.test.ts src/test/mhCatalogMerge.test.ts src/test/terrainRewardCatalog.test.ts`
