#!/usr/bin/env node
// Notion「dnd-lite 待上線素材」→ data/mh-materials.json（GitHub Actions：.github/workflows/notion-materials-sync.yml）
//
//   node scripts/sync-notion-materials.mjs plan [--out .notion-sync/updates.json]
//     抓「狀態＝待上線」的列，合併進目錄（只新增或補空白欄位，不覆寫），每列結果存檔
//   node scripts/sync-notion-materials.mjs mark [--in .notion-sync/updates.json]
//     （測試通過、推上 main 之後）把那些列改成「已上線」或「需確認」，並寫上線結果
//   node scripts/sync-notion-materials.mjs prune [--days 30]
//     把「已上線」超過 N 天沒動的列移到 Notion 垃圾桶（30 天內可從垃圾桶還原）
//
// 需要的環境變數：NOTION_TOKEN（Notion integration 金鑰）、NOTION_DATABASE_ID（資料庫 ID）

import fs from 'node:fs';
import { createNotionClient, runPlan, runMark, runPrune } from './lib/notionMaterialSync.mjs';

const [command, ...rest] = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 && rest[i + 1] ? rest[i + 1] : fallback;
};

const token = process.env.NOTION_TOKEN;
const databaseId = process.env.NOTION_DATABASE_ID;
if (!token || !databaseId) {
  console.error('缺少環境變數 NOTION_TOKEN 或 NOTION_DATABASE_ID（請在 repo 的 Actions secrets 設定）');
  process.exit(1);
}
const client = createNotionClient({ token });
const updatesPath = flag(command === 'mark' ? 'in' : 'out', '.notion-sync/updates.json');

/** 寫進 GitHub Actions 的 step output，讓後面的步驟判斷要不要 commit */
const setOutput = (key, value) => {
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
};

if (command === 'plan') {
  const r = await runPlan({ client, databaseId, catalogPath: 'data/mh-materials.json', outPath: updatesPath });
  console.log(`待上線 ${r.rows} 列，目錄${r.changed ? '有' : '沒有'}變更`);
  for (const u of r.updates) console.log(`- ${u.status}：${u.note}`);
  setOutput('changed', String(r.changed));
  setOutput('rows', String(r.rows));
} else if (command === 'mark') {
  const n = await runMark({ client, inPath: updatesPath });
  console.log(`已更新 Notion ${n} 列`);
} else if (command === 'prune') {
  const days = Number(flag('days', '30'));
  if (!Number.isFinite(days) || days < 1) {
    console.error('--days 要是 1 以上的數字');
    process.exit(1);
  }
  const n = await runPrune({ client, databaseId, days });
  console.log(`已把 ${n} 列（已上線超過 ${days} 天）移到 Notion 垃圾桶`);
} else {
  console.error('用法：node scripts/sync-notion-materials.mjs plan|mark|prune');
  process.exit(1);
}
