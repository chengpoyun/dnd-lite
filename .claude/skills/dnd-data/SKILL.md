---
name: dnd-data
description: 新增或更新 dnd-lite 的遊戲資料（data/*.json）——職業能力、子職、種族、背景、專長、法術、物品、MH素材／怪物素材，以及之後任何新的資料類別。使用者說「匯入」「新增資料」「更新法術／物品／專長／能力庫」、給了灰機 wiki 或 5e.tools 連結、規則書 PDF、素材照片，或提到 data/import/ 時，一律先讀這個 skill，即使只是補一兩筆。
---

# dnd-lite 資料新增

## 依類別讀對應文件

| 要加什麼 | 資料檔 | 讀 |
|---|---|---|
| 職業能力、子職 | `data/abilities.json`（來源＝職業） | `references/abilities.md` |
| 專長 | `data/abilities.json`（來源＝專長） | `references/feats.md` |
| 種族特性 | `data/abilities.json`（來源＝種族） | `references/races.md` |
| 背景 | `data/abilities.json`（來源＝背景） | `references/backgrounds.md` |
| 法術 | `data/spells.json` | `references/spells.md` |
| 物品、藥水 | `data/general-items.json` | `references/items.md` |
| MH素材 | `data/mh-materials.json` | `references/mh-materials.md` |
| 要從網站抓資料 | — | `references/capture.md` |
| 上面沒有的類別 | — | 照本頁流程，做完依「新類別」補文件 |

## 共用流程

每一步的順序都是使用者要求的。

1. **問規格**：範圍、版本取捨、哪些不收、和既有資料重複時怎麼辦。新類別一定要問；舊類別照文件，只問文件沒寫到的。調整 app 功能（不是加資料）也要先問規格。
2. **先存成檔案**到 `data/import/`，再從檔案處理。不要在網頁上讀了直接改資料，也不要憑記憶寫。
3. **核對筆數**：和網站顯示的總數比一次（法術曾漏抓 5 筆卻回報完成）。
4. **產生預覽** `data/import/*-preview*.{json,md}`，回報數量、自己做的判斷、缺漏，然後**等使用者明確說要匯入**。預覽階段不動 `data/*.json`。
5. **匯入**：先寫會失敗的測試 → 寫入資料檔（`JSON.stringify(x, null, 2) + '\n'`）→ `npm test`、`npx tsc --noEmit` → 版號（大批資料升 minor、少量補充升 patch）＋`CHANGELOG.md`（CRLF）→ commit。
6. **使用者說「push 上去」才 push**（push 到 main 就會部署）。
7. **清理**：`data/import/` 的來源檔要等資料匯入且 push 之後才能刪，只刪處理完的。

## 共用規則

**敘述**
- SRD 內容全文收錄（CC-BY-4.0）。
- SRD 以外用自己的話寫：數值、次數、豁免、條件、選項都要寫齊，只省背景描述，不照搬原書譯文。原因：repo 和網站都是公開的。使用者提供自己的書檔時才可照原文收。寫摘要時一定要開著原文。
- 一整張只有描寫、沒有規則的大型隨機表（如恐怖飾品 d100）不逐條改寫。
- 繁體中文。技能名照 `utils/characterConstants.ts` 的 `SKILLS_MAP`（洞悉→觀察、生存→求生、奧秘→奧術）。法術名照 `data/spells.json`。
- 簡轉繁後抽看：併／並、信息（資訊）、鏈接（連結）、雕／鵰。新錯字加進 `scripts/lib.cjs` 的 `FIXES`。`terms.cjs` 含魔獸譯名（侏儒→地精），D&D 資料要保護（看各產生器的 `tw`）。
- 灰機的翻譯偶有錯（數值、環階、整段效果），看起來怪就對 5e.tools 英文原文。

**資料**
- 版本：以 2024 為主；2014 版**效果不同**才另外保留（名稱加「（2014）」或「(2014)」），只有 2014 版的照收。
- 用英文名判斷是不是同一筆。「已學會／已持有」也靠名稱，所以既有條目的中英文名不要隨意改。
- 第三方／合作方的書不收。
- `statBonuses` 只放固定、無條件生效的加值。
- 角色身上已學的法術、已持有的物品是快照，不要改。正式 DB 只有使用者的角色「貝瑞」可以改。

**版控**
- 進版控：本資料夾（產生器、摘要、文件）。
- 不進版控：`data/import/`（原始匯出、抓下來的全文、預覽）。任何含原書全文的檔案都留在這裡，不要搬進本資料夾。

## 產生器

`scripts/{feats,races,backgrounds,spells,items}/build.cjs`，在專案根目錄用 `node` 執行，只寫預覽、不動資料檔。它們讀現有資料檔，沿用既有的名稱和順序，所以匯入後用同一批來源重跑應該得到一模一樣的結果——改產生器後用這點驗證。來源檔清掉之後要重新抓（`references/capture.md`）。

非 SRD 摘要在 `summaries/{feats,races,backgrounds,spells,items}.json`。缺摘要時產生器會寫 `data/import/{類別}-build/_raw/todo.json`：

```
node .claude/skills/dnd-data/scripts/batch.cjs item|spell|feat|race|background
```

切成 `batch-NN.txt`，照著寫摘要加進 `summaries/`，重跑到「待寫摘要 0」。

## 新類別

做完後在同一個 commit 補上：`references/{類別}.md`（來源、怎麼抓、規格問答、欄位對應、驗證方式）、能重跑的產生器 `scripts/{類別}/`、摘要 `summaries/`，以及上面表格的一列和 frontmatter 的觸發詞。

## 環境

`scripts/lib.cjs` 需要 `opencc-js`，裝在本資料夾的 `node_modules/`（不進版控）。不見了的話，徵得使用者同意後執行 `npm install --prefix .claude/skills/dnd-data opencc-js --no-save`。
