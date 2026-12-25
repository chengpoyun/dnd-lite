// Cloudflare Worker：收 LINE webhook → 驗簽 → 把群組圖片轉成 GitHub repository_dispatch
import { describe, it, expect, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import worker, { buildDispatchRequest } from '../src/worker.mjs';

const env = {
  LINE_CHANNEL_SECRET: 'sec',
  GITHUB_TOKEN: 'ghp_test',
  GITHUB_REPO: 'chengpoyun/dnd-lite',
  ALLOWED_GROUP_IDS: '',
};
const sign = (b) => createHmac('sha256', env.LINE_CHANNEL_SECRET).update(b).digest('base64');
const imagePayload = {
  destination: 'Ubot',
  events: [
    {
      type: 'message',
      replyToken: 'rt-1',
      timestamp: 1,
      source: { type: 'group', groupId: 'Cg' },
      message: { id: '999', type: 'image', contentProvider: { type: 'line' } },
    },
  ],
};

function makeCtx() {
  const pending = [];
  return { waitUntil: (p) => pending.push(p), settle: () => Promise.all(pending) };
}

function post(body, signature = sign(body)) {
  return new Request('https://bot.example.workers.dev/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-line-signature': signature },
    body,
  });
}

describe('buildDispatchRequest', () => {
  it('組出 GitHub repository_dispatch 的網址、標頭與內容', () => {
    const req = buildDispatchRequest({ messageId: '999', groupId: 'Cg', replyToken: 'rt-1', timestamp: 1 }, env);
    expect(req.url).toBe('https://api.github.com/repos/chengpoyun/dnd-lite/dispatches');
    expect(req.init.method).toBe('POST');
    expect(req.init.headers.Authorization).toBe('Bearer ghp_test');
    const body = JSON.parse(req.init.body);
    expect(body.event_type).toBe('line-mh-material-image');
    expect(body.client_payload).toEqual({ message_id: '999', group_id: 'Cg', reply_token: 'rt-1' });
  });
});

describe('worker.fetch', () => {
  it('GET 回 200（LINE 後台「驗證」webhook 網址和健康檢查用）', async () => {
    const res = await worker.fetch(new Request('https://bot.example/webhook'), env, makeCtx());
    expect(res.status).toBe(200);
  });

  it('簽章不對回 401，不會送出 dispatch', async () => {
    const fetchSpy = vi.fn();
    const res = await worker.fetch(post(JSON.stringify(imagePayload), 'bad'), { ...env, fetchImpl: fetchSpy }, makeCtx());
    expect(res.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('簽章正確的群組圖片：立刻回 200，並在背景送一次 dispatch', async () => {
    const fetchSpy = vi.fn(async () => new Response(null, { status: 204 }));
    const ctx = makeCtx();
    const res = await worker.fetch(post(JSON.stringify(imagePayload)), { ...env, fetchImpl: fetchSpy }, ctx);
    expect(res.status).toBe(200);
    await ctx.settle();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://api.github.com/repos/chengpoyun/dnd-lite/dispatches');
    expect(JSON.parse(init.body).client_payload.message_id).toBe('999');
  });

  it('沒有圖片的事件（例如 LINE 後台的驗證請求 events: []）回 200、不送 dispatch', async () => {
    const fetchSpy = vi.fn();
    const ctx = makeCtx();
    const body = JSON.stringify({ destination: 'Ubot', events: [] });
    const res = await worker.fetch(post(body), { ...env, fetchImpl: fetchSpy }, ctx);
    expect(res.status).toBe(200);
    await ctx.settle();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('不在允許名單的群組不送 dispatch', async () => {
    const fetchSpy = vi.fn();
    const ctx = makeCtx();
    await worker.fetch(post(JSON.stringify(imagePayload)), { ...env, ALLOWED_GROUP_IDS: 'Cother, Cmore', fetchImpl: fetchSpy }, ctx);
    await ctx.settle();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('dispatch 失敗也回 200（避免 LINE 一直重送），錯誤記在 log', async () => {
    const fetchSpy = vi.fn(async () => new Response('nope', { status: 403 }));
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const ctx = makeCtx();
    const res = await worker.fetch(post(JSON.stringify(imagePayload)), { ...env, fetchImpl: fetchSpy }, ctx);
    await ctx.settle();
    expect(res.status).toBe(200);
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it('body 不是 JSON 時回 400', async () => {
    const res = await worker.fetch(post('not json'), env, makeCtx());
    expect(res.status).toBe(400);
  });
});
