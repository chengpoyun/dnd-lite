# 職業能力整理

共用流程、敘述規則、版控規則見 `../SKILL.md`；這裡只寫職業能力特有的部分。`data/abilities.json` 就是成品（含自己寫的摘要），沒有整批重建的產生器，修改是直接改條目。

## 流程（一次一個職業）

**先拿 JSON，以 JSON 為底稿整理；JSON 沒有的部分才回網頁查。**

1. **抓 JSON**：確認 `data/import/huijiwiki-classes/{版本}/{職業簡中名}/` 有匯出檔；沒有就照 `capture.md` 抓。
2. **SRD 全文用腳本產**：`node .claude/skills/dnd-data/scripts/class/srd.cjs`（先看報告，沒問題加 `--write`）。它只覆寫已存在的項目。
3. **缺的回網頁查**（見下表），再整理其餘項目。
4. **預覽** `data/import/ability-preview-{英文職業名}.md`，回報各分類數量、判斷、缺漏、仍標「待補」的項目。
   - 子職不在 `SUBCLASSES_BY_CLASS`（`types/index.ts`）裡的直接加，不用問（先寫測試，見 `src/test/classUtils.test.ts`）。
5. 使用者同意後才匯入（`../SKILL.md` 步驟 5）。名稱不可和現有的重複。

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

讀到的文字用 `scripts/class/pull.py` 從 session 紀錄撈成 `sub-2024.txt`／`sub-2014.txt`，不用手抄（用法見檔頭）。

### SRD 全文怎麼產

`node .claude/skills/dnd-data/scripts/class/srd.cjs [--write]` 依名稱覆蓋現有條目：職業特性讀匯出 JSON；子選項內文讀 `data/import/ability-build/_raw/refs.json`（`{"簡中名|版本": "內文"}`，值為 `false` 代表略過）；SRD 子職讀 `_raw/subclasses.json`（灰機頁面抓下的原文）。報告裡的 `waiting` 是缺子選項內文、`noEntry` 是找不到對應條目，跑完要看。

## 整理規則

**一項能力一筆**，欄位：`name, nameEn, description, source, recoveryType, affectsStats, statBonuses`。

### 版本範圍
- 第三方子職不做。魔獸世界已從規則書 PDF 匯入（2.21.0），不重做。
- 只是用字不同就不另列 2014 版。

### 名稱
| 類型 | 格式 |
|---|---|
| 熟練項 5 筆 | `野蠻人: 豁免熟練`、`技能熟練`、`武器熟練`、`護甲熟練`、`工具熟練`（沒有就寫「無」） |
| 職業特性 | `野蠻人: 狂暴 (1級)`；2014 版 `野蠻人(2014): 狂暴 (1級)` |
| 子職特性 | `野蠻人-狂戰士道途: 狂怒 (3級)`；2014 版 `野蠻人(2014)-巨人道途: …` |
| 表格 | `野蠻人: 狂暴傷害表` |

子職名用 app 裡 `SUBCLASSES_BY_CLASS` 的寫法（例：wiki 的「兽心道途」= app 的「荒野之心道途」）。

### 敘述
- **表格獨立成一筆能力**：原文「見○○特性表中××一欄」→ 建 `{職業}: ××表`，敘述改成 `「{職業}: ××表」`。2014 表格數值不同才另列一份。敘述裡的大型隨機表（如狂野魔法表）也拆成獨立能力。
- 子選項（圖騰動物、風暴環境等）要列在該特性裡；出自其他書的選項標註書名。
- 召喚物／夥伴的數據（鋼鐵守衛、龍獸、野火靈魄等）直接寫在該特性敘述裡；JSON 沒有，從 5e.tools 取。

### 其他欄位
- `source`：`職業`。
- `recoveryType`：有次數限制、長休恢復 → `長休`；短休或長休恢復 → `短休`；其他 → `常駐`。
- `statBonuses`：只放**無條件**的加值（豁免熟練 `savingThrowProficiency`、永久屬性提升 `abilityScores`）。有條件的（著甲限制、狂暴中）不自動加。

### 不列
屬性值提升、傳奇恩惠、「選擇子職／子職特性」佔位、生命骰、起始裝備、兼職規則。

## 輔助腳本（`scripts/class/`）

| 腳本 | 用途 |
|---|---|
| `dump.cjs <簡中名>` | 把匯出 JSON 與子職原文整理成 `data/import/ability-build/_raw/digest-<名>.txt` |
| `apply.cjs <職業>` | 依 `data/import/ability-build/<職業>/update.txt`（`# 前綴` 標題行；`等級|標題|敘述`）按名稱覆寫敘述 |
| `add.cjs <名稱> <插在誰後面> <敘述檔>` | 新增一筆 |
| `tablecheck.cjs` | 表格條目逐格比對 `classTableGroups`（剩下的 DIFF 多半是寫法不同，逐一看） |

`data/import/` 裡舊的 `update.txt`、`abilities.txt`、`build.cjs` 可能是改寫前的全文版本，不要套用或重跑；要用 `apply.cjs` 就寫新的 `update.txt`。

## 自動學習用的欄位（使用者 2026-12-26）

新增職業能力時一併填。app 在改職業／等級／子職業後依這些自動學會（`utils/autoLearn.ts`）。

- 名稱格式 `職業: 能力 (N級)`、`職業-子職: 能力 (N級)`（2014 版加 `(2014)`）就是取得條件；格式不符的不會自動學。
- `grantedBy`：名稱沒標等級的能力（魔獸）用它指定職業、子職、等級。選用替換特性和自選的祈喚／戰技不填。
- `replaces`：取代掉的原職業能力名稱。
- `uses`：有次數限制的能力必填。固定數字、`{byLevel}`、`{ability,min,mult?,plus?}`、`{proficiency:true}`、`{perLevel,plus?}`；
  0 代表共用引導神力或法術位、沒有自己的次數。靈能骰這類短休只回一部分的標長休。

