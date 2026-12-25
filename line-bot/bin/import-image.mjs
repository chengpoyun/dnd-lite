#!/usr/bin/env node
// 辨識一張素材表圖片並更新 data/mh-materials.json
//
// GitHub Actions 用法（由 workflow 呼叫）：
//   node bin/import-image.mjs --message-id 123456 --catalog ../data/mh-materials.json --out-dir out
// 本機測試（不經過 LINE，用手邊的截圖；--dry-run 不改檔）：
//   ANTHROPIC_API_KEY=... node bin/import-image.mjs --file 素材表.png --dry-run
//
// 環境變數：
//   ANTHROPIC_API_KEY          Claude API 金鑰
//   LINE_CHANNEL_ACCESS_TOKEN  下載 LINE 圖片用（--message-id 模式才需要）
//   CLAUDE_MODEL               選填，預設 claude-opus-5-6
//   GITHUB_SERVER_URL / GITHUB_REPOSITORY / GITHUB_RUN_ID  Actions 自動提供，用來在 PR 裡附執行紀錄連結
//
// 輸出（--out-dir）：
//   result.json   { status, reason?, result? }，status = skipped | empty | unchanged | changed | error
//   pr-title.txt / pr-body.md   status = changed 時才有（commit 訊息與備用 PR 共用）
//   image.<ext>   原圖，workflow 會上傳成 artifact 方便對照
//   並在 $GITHUB_OUTPUT 寫入 status=<status>

import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { parseArgs, mediaTypeFromPath, extFromMediaType } from '../src/cli.mjs';
import { downloadLineContent } from '../src/lineApi.mjs';
import { classifyImage, extractMaterials, DEFAULT_MODEL } from '../src/extract.mjs';
import { runImport } from '../src/importJob.mjs';

const args = parseArgs(process.argv.slice(2));
const catalogPath = path.resolve(args.catalog ?? new URL('../../data/mh-materials.json', import.meta.url).pathname);
const outDir = path.resolve(args['out-dir'] ?? 'out');
const dryRun = Boolean(args['dry-run']);
const model = process.env.CLAUDE_MODEL || DEFAULT_MODEL;

fs.mkdirSync(outDir, { recursive: true });

/** 寫 result.json 與 GitHub Actions 的 output */
function finish(outcome) {
  fs.writeFileSync(path.join(outDir, 'result.json'), `${JSON.stringify(outcome, null, 2)}\n`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `status=${outcome.status}\n`);
  // repo 是公開的，Actions 紀錄任何人都看得到：不是素材表的照片不印出模型對照片的描述
  const detail = outcome.status === 'skipped' ? '（不是素材表）' : outcome.reason ? `（${outcome.reason}）` : '';
  console.log(`結果：${outcome.status}${detail}`);
}

try {
  // 1. 取得圖片：LINE 訊息 ID 或本機檔案
  let image;
  if (args['message-id']) {
    const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
    if (!token) throw new Error('缺少環境變數 LINE_CHANNEL_ACCESS_TOKEN');
    image = await downloadLineContent(String(args['message-id']), token);
  } else if (args.file) {
    const buf = fs.readFileSync(args.file);
    image = { data: buf.toString('base64'), mediaType: mediaTypeFromPath(args.file), bytes: buf.length };
  } else {
    throw new Error('請給 --message-id 或 --file');
  }
  fs.writeFileSync(path.join(outDir, `image.${extFromMediaType(image.mediaType)}`), Buffer.from(image.data, 'base64'));

  // 2. 辨識與合併
  const client = new Anthropic(); // 從 ANTHROPIC_API_KEY 讀金鑰
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
  const runUrl = GITHUB_RUN_ID ? `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` : undefined;

  const outcome = await runImport({
    image,
    catalog,
    classify: (img) => classifyImage(client, img, { model }),
    extract: (img, cat) => extractMaterials(client, img, cat, { model }),
    meta: { runUrl, messageId: args['message-id'] },
  });

  if (outcome.status === 'skipped') {
    finish({ status: 'skipped', reason: outcome.reason });
  } else {
    // 3. 有變更才寫回目錄（dry-run 只印出來）
    if (outcome.status === 'changed') {
      fs.writeFileSync(path.join(outDir, 'pr-title.txt'), outcome.prTitle);
      fs.writeFileSync(path.join(outDir, 'pr-body.md'), outcome.prBody);
      if (!dryRun) fs.writeFileSync(catalogPath, outcome.catalogText);
    }
    if (dryRun) console.log(`\n${outcome.prTitle}\n\n${outcome.prBody}\n`);
    finish({ status: outcome.status, result: outcome.result });
  }
} catch (err) {
  console.error(err);
  finish({ status: 'error', reason: err instanceof Error ? err.message : String(err) });
  process.exitCode = 1;
}
