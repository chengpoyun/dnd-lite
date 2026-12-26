---
name: dnd-class-abilities
description: 把 D&D 各職業的特性整理成 dnd-lite 的能力資料（data/abilities.json）。使用者提到整理／新增／匯入「職業能力」「職業特性」「子職能力」，或要接著做下一個職業（野蠻人、法師、戰士…）時使用。
---

# 職業能力整理

## 流程（一次一個職業）

**一律先拿 JSON，以 JSON 為底稿整理；JSON 沒有的部分才回網頁查。不可憑記憶寫。**

1. **抓 JSON**：確認 `data/import/huijiwiki-classes/{版本}/{職業簡中名}/` 有匯出檔；沒有就先到灰機 wiki 該職業頁按「導出JSON數據」。
2. **SRD 職業特性用腳本直接產全文**：`node .claude/skills/dnd-class-abilities/scripts/srd.cjs`（先看報告，沒問題加 `--write`）。它只覆寫已存在的項目，報告裡 `waiting` 是缺巢狀內文的項目。
3. **缺的回網頁查**（見下表），再整理其餘項目。
4. **產出預覽** `data/import/ability-preview-{英文職業名}.md` 給使用者看。回報：各分類數量、自己做的判斷、缺漏、仍標「待補」的項目。
   - 子職不在 `SUBCLASSES_BY_CLASS`（`types/index.ts`）裡的，**直接加**，不用問（先寫測試，見 `src/test/classUtils.test.ts`）。
5. **等使用者明確說要匯入**。預覽階段不動 `data/abilities.json`。
6. **匯入**：先寫會失敗的測試 → 加進 `data/abilities.json`（`JSON.stringify(x, null, 2) + '\n'`，名稱不可和現有的重複）→ `npm test`、`npx tsc --noEmit` → 版號 + `CHANGELOG.md`（CRLF）→ commit。使用者說「push 上去」才 push。
7. **清理**：`data/import/` 的來源檔要等資料已匯入且 push 之後才能刪。`huijiwiki-classes/` 是所有職業共用的，全部做完前保留。

## 資料來源

匯出檔在 `data/import/huijiwiki-classes/{2024|2014|魔獸世界|第三方}/{職業簡中名}/`。

| 內容 | 從哪裡讀 |
|---|---|
| 職業特性 | JSON：`dnd-class-{職業}.json` 的 `zh.classFeatures`（全文；`srd52`／`srd` 標記哪些是 SRD） |
| 特性表 | JSON：同一個檔的 `zh.classTableGroups` |
| 子職敘述 | JSON 的 `子职/` **只有特性名稱**，內文讀灰機 wiki 渲染後的頁面（見下） |
| 巢狀子特性、超魔法／祈喚／戰鬥風格等選項 | JSON 只有引用名稱（`refOptionalfeature`），內文讀灰機 wiki；取得後放進 `data/import/ability-build/_raw/refs.json`（`{"簡中名|2024": "內文"}`），重跑 `srd.cjs` |
| wiki 上沒有的段落 | `https://5e.tools/data/class/class-{英文名}.json`，翻譯英文原文 |

wiki 缺的段落一定要去 5e.tools 找；兩邊都找不到，敘述才寫「（待補）」，並在回報時列出。

### 讀子職原文

用 claude-in-chrome 開 `https://dnd.huijiwiki.com/wiki/职业/{2024|2014}/{職業簡中名}`，執行下面的腳本（`names` 換成該頁的官方子職名），再用 `get_page_text`：

```js
const names=['狂战士道途','世界树道途'];
const box=document.createElement('article'); const found=[];
for(const r of document.querySelectorAll('.dnd-title-row')){
  const n=names.find(o=>r.textContent.trim().startsWith(o)); if(!n) continue;
  const pane=r.closest('.tab-pane').cloneNode(true); pane.querySelectorAll('button,img,.dnd-translator-row,style,script').forEach(e=>e.remove());
  pane.className=''; pane.removeAttribute('style');
  pane.querySelectorAll('.collapse,.collapsed,.mw-collapsible-content').forEach(e=>{e.className='';e.removeAttribute('style')});
  const h=document.createElement('p'); h.textContent='=====SUB '+n; box.appendChild(h); box.appendChild(pane); found.push(n);
}
document.body.replaceChildren(box); JSON.stringify(found)
```

讀到的文字用 `scripts/pull.py` 從 session 紀錄撈成 `sub-2024.txt`／`sub-2014.txt`，不用手抄（用法見檔頭）。

### SRD 全文怎麼產

`node .claude/skills/dnd-class-abilities/scripts/srd.cjs [--write]` 依名稱覆蓋現有條目：職業特性讀匯出 JSON；子選項內文讀 `data/import/ability-build/_raw/refs.json`（`{"簡中名|版本": "內文"}`，值為 `false` 代表略過）；SRD 子職讀 `_raw/subclasses.json`（灰機頁面抓下的原文）。報告裡的 `waiting` 是缺子選項內文、`noEntry` 是找不到對應條目，跑完要看。

## 整理規則

**一項能力一筆**，欄位：`name, nameEn, description, source, recoveryType, affectsStats, statBonuses`。

### 版本範圍
- 以 2024 為主。2014 版**規則不同**才另列；只是用字不同就不重複。
- 第三方子職不做。魔獸世界已從規則書 PDF 匯入（2.21.0），不重做。

### 名稱
| 類型 | 格式 |
|---|---|
| 熟練項 5 筆 | `野蠻人: 豁免熟練`、`技能熟練`、`武器熟練`、`護甲熟練`、`工具熟練`（沒有就寫「無」） |
| 職業特性 | `野蠻人: 狂暴 (1級)`；2014 版 `野蠻人(2014): 狂暴 (1級)` |
| 子職特性 | `野蠻人-狂戰士道途: 狂怒 (3級)`；2014 版 `野蠻人(2014)-巨人道途: …` |
| 表格 | `野蠻人: 狂暴傷害表` |

子職名用 app 裡 `SUBCLASSES_BY_CLASS` 的寫法（例：wiki 的「兽心道途」= app 的「荒野之心道途」）。

### 敘述
- **SRD 內容全文收錄**（CC-BY-4.0）。
- **SRD 以外用自己的話寫**：規則要寫齊（數值、次數、豁免、條件、選項），只省背景描述，不整段照搬原書譯文（有版權，且 app 部署在公開網址）。使用者提供自己的書檔時才可照原文收。寫的時候一定要開著原文對。
- 繁體中文；技能與專有名詞的英文保留。
- 用 app 的用語：技能名照 `utils/characterConstants.ts` 的 `SKILLS_MAP`（生存→求生、洞悉→觀察）。
- **表格獨立成一筆能力**：原文「見○○特性表中××一欄」→ 建 `{職業}: ××表`，敘述改成 `「{職業}: ××表」`。2014 表格數值不同才另列一份。敘述裡的大型隨機表（如狂野魔法表）也拆成獨立能力。
- 子選項（圖騰動物、風暴環境等）要列在該特性裡；出自其他書的選項標註書名。
- 簡轉繁後要通讀一遍，常錯：併／並、用于、信息（資訊）、鏈接（連結）、雕／鵰。新發現的加進 `lib.cjs` 的 `FIXES`。

### 其他欄位
- `source`：`職業`。
- `recoveryType`：有次數限制、長休恢復 → `長休`；短休或長休恢復 → `短休`；其他 → `常駐`。
- `statBonuses`：只放**無條件**的加值（豁免熟練 `savingThrowProficiency`、永久屬性提升 `abilityScores`）。有條件的（著甲限制、狂暴中）不自動加。

### 不列
屬性值提升、傳奇恩惠、「選擇子職／子職特性」佔位、生命骰、起始裝備、兼職規則。

## 重新核對用的輔助腳本

放在 `data/import/ability-build/_raw/`（不進版控，不見了照下列用途重寫）：

| 腳本 | 用途 |
|---|---|
| `dump.cjs <簡中名>` | 把匯出 JSON 與子職原文整理成 `digest-<名>.txt` |
| `apply.cjs <職業>` | 依 `../<職業>/update.txt`（`# 前綴` 標題行；`等級|標題|敘述`）按名稱覆寫敘述 |
| `add.cjs <名稱> <插在誰後面> <敘述檔>` | 新增一筆 |
| `tablecheck.cjs` | 表格條目逐格比對 `classTableGroups`（剩下的 DIFF 多半是寫法不同，逐一看） |

召喚物／夥伴的數據（鋼鐵守衛、龍獸、野火靈魄等）直接寫在該特性敘述裡；JSON 沒有，從 5e.tools 取。

## 環境

`scripts/lib.cjs` 需要 `opencc-js`，裝在本資料夾的 `node_modules/`（不進版控）。不見了的話，徵得使用者同意後執行 `npm install --prefix .claude/skills/dnd-class-abilities opencc-js --no-save`。
