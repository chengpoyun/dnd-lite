#!/usr/bin/env node
// 把處理結果傳回 LINE 群組（由 workflow 在開完 PR 後呼叫）
//   node bin/notify.mjs --result out/result.json --commit-url <url> --pr-url <url> --reply-token <token> --group-id <id>
// --commit-url：已直接寫進主分支的 commit；--pr-url：主分支推不上去時改開的 PR（兩個都空 = 沒有更新）
// 環境變數：LINE_CHANNEL_ACCESS_TOKEN、LINE_NOTIFY_MODE（reply_then_push｜reply_only｜off，預設 reply_then_push）

import fs from 'node:fs';
import { parseArgs, notifyTextFor, linkFromArgs } from '../src/cli.mjs';
import { notifyLine } from '../src/lineApi.mjs';

const args = parseArgs(process.argv.slice(2));
let outcome = { status: 'error' };
try {
  outcome = JSON.parse(fs.readFileSync(args.result ?? 'out/result.json', 'utf8'));
} catch {
  // 讀不到結果檔 = 前面步驟就失敗了，用 error 的文字
}

const text = notifyTextFor(outcome, linkFromArgs(args));
if (!text) {
  console.log('不需要通知');
} else {
  const via = await notifyLine({
    replyToken: typeof args['reply-token'] === 'string' ? args['reply-token'] : '',
    groupId: typeof args['group-id'] === 'string' ? args['group-id'] : '',
    text,
    token: process.env.LINE_CHANNEL_ACCESS_TOKEN,
    mode: process.env.LINE_NOTIFY_MODE || 'reply_then_push',
  });
  console.log(`通知方式：${via}`);
}
