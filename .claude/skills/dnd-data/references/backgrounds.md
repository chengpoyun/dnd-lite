# 背景

## 來源
灰機 wiki 背景一覽 <https://dnd.huijiwiki.com/wiki/%E8%83%8C%E6%99%AF%E4%B8%80%E8%A7%88>，抓法同 `capture.md`：
規則限定分別選「广义5.5E」「只限5E」、自制資源「排除自制資源」，逐頁收 API 回應（`dataType: background`），
打包成 `{y2024:[…], y2014:[…]}` 放 `data/import/huijiwiki-backgrounds/bundle.json`。
2026-12-26：2024 系 74 筆、2014 系顯示 451 筆（有 7 筆重複列出，實際 444）。
網站的「排除合作方」濾不掉 IRK*、SGttEH、DrDhrolin 這些第三方，產生器用來源代號排除。

## 規格（使用者 2026-12-26）
- 一個背景一筆能力，名稱即背景名；2014 版有同名 2024 版時加「(2014)」。
- 敘述：屬性值、起源專長、技能、工具、語言、裝備；2014 版加背景特性。
- 自動加值只放固定的技能熟練；屬性值提升和「任選」不自動加。
- 不收：個性／理想／牽絆／缺點表、背景故事、第三方、Plane Shift、自訂背景。
- 變體背景只有特性不同才另列（貴族（騎士）、水手（海盜））。
- 博德之門的變體（PHB 同名背景＋當地特性）不收；無面者是獨立背景，照收。
- 撞名：和專長同名的加「(背景)」；Inquisitive＝偵探、Marine＝水兵（寫在產生器的 `NAME`）。

## 產生與驗證
`node .claude/skills/dnd-data/scripts/backgrounds/build.cjs` → `data/import/ability-preview-backgrounds.{json,md}`。
摘要在 `summaries/backgrounds.json`，鍵是 `來源代號/特性英文名`；SRD 背景（`srd: true`）的特性用原文。
匯入後用同一批來源重跑，輸出應和資料檔裡的背景條目一模一樣。測試：`src/test/backgroundData.test.ts`。
