#!/usr/bin/env node
// 把處理結果傳回 LINE 群組（由 workflow 在開完 PR 後呼叫）
//   node bin/notify.mjs --result out/result.json --pr-url <url> --reply-token <token> --group-id <id>
// 環境變數：LINE_CHANNEL_ACCESS_TOKEN、LINE_NOTIFY_MODE（reply_then_push｜reply_only｜off，預設 reply_then_push）

import fs from 'node:fs';
import { parseArgs, notifyTextFor } from '../src/cli.mjs';
import { notifyLine } from '../src/lineApi.mjs';

const args = parseArgs(process.argv.slice(2));
let outcome = { status: 'error' };
try {
  outcome = JSON.parse(fs.readFileSync(args.result ?? 'out/result.json', 'utf8'));
} catch {
  // 讀不到結果檔 = 前面步驟就失敗了，用 error 的文字
}

const prUrl = typeof args['pr-url'] === 'string' && args['pr-url'] ? args['pr-url'] : null;
const text = notifyTextFor(outcome, prUrl);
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
