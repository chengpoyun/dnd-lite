// Cloudflare Worker：LINE webhook 的入口
// 流程：驗證簽章 → 挑出群組圖片 → 立刻回 200 給 LINE → 在背景呼叫 GitHub repository_dispatch，
// 讓 GitHub Actions 去下載圖片、用 Claude 辨識、更新 data/mh-materials.json 並開 PR。
//
// 為什麼不在 Worker 裡直接辨識？Claude 看圖抽表格要十幾秒以上，Worker 回應後的背景時間有限；
// 交給 Actions 沒有時間壓力，還能在開 PR 前跑專案測試。
//
// 需要的環境變數（用 `wrangler secret put` 設定，不要寫進程式或 wrangler.toml）：
//   LINE_CHANNEL_SECRET  LINE Messaging API 的 channel secret（驗簽用）
//   GITHUB_TOKEN         可對 dnd-lite 觸發 repository_dispatch 的 fine-grained token（Contents: Read and write）
// 一般設定（可寫在 wrangler.toml 的 [vars]）：
//   GITHUB_REPO          例如 chengpoyun/dnd-lite
//   ALLOWED_GROUP_IDS    只處理這些群組（逗號分隔）；留空 = 機器人在的所有群組都處理

import { verifyLineSignature } from './signature.mjs';
import { extractImageJobs, parseGroupList } from './events.mjs';

export const DISPATCH_EVENT_TYPE = 'line-mh-material-image';

/** 組出 GitHub repository_dispatch 請求（拆成純函式方便測試） */
export function buildDispatchRequest(job, env) {
  return {
    url: `https://api.github.com/repos/${env.GITHUB_REPO}/dispatches`,
    init: {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'dnd-lite-line-bot',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event_type: DISPATCH_EVENT_TYPE,
        client_payload: { message_id: job.messageId, group_id: job.groupId, reply_token: job.replyToken },
      }),
    },
  };
}

/** 送出 dispatch；失敗只記 log，不往外丟（LINE 那邊已經回 200 了） */
async function dispatch(job, env, fetchImpl) {
  const { url, init } = buildDispatchRequest(job, env);
  try {
    const res = await fetchImpl(url, init);
    if (!res.ok) console.error(`repository_dispatch 失敗 ${res.status}: ${(await res.text()).slice(0, 200)}`);
  } catch (err) {
    console.error('repository_dispatch 連線失敗', err);
  }
}

export default {
  /**
   * @param {Request} request
   * @param {Record<string, any>} env Worker 環境變數（測試時可多傳 fetchImpl 取代全域 fetch）
   * @param {{ waitUntil(p: Promise<unknown>): void }} ctx
   */
  async fetch(request, env, ctx) {
    // GET：LINE 後台「Verify」以外的健康檢查，或在瀏覽器打開確認有部署成功
    if (request.method !== 'POST') return new Response('dnd-lite LINE bot OK', { status: 200 });

    const body = await request.text();
    const ok = await verifyLineSignature(body, request.headers.get('x-line-signature'), env.LINE_CHANNEL_SECRET);
    if (!ok) return new Response('invalid signature', { status: 401 });

    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      return new Response('invalid json', { status: 400 });
    }

    const jobs = extractImageJobs(payload, { allowedGroupIds: parseGroupList(env.ALLOWED_GROUP_IDS) });
    const fetchImpl = env.fetchImpl ?? fetch;
    for (const job of jobs) ctx.waitUntil(dispatch(job, env, fetchImpl));

    // 不論有沒有圖片都回 200，LINE 才不會重送
    return new Response('ok', { status: 200 });
  },
};
