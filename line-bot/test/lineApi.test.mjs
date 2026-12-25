// LINE Messaging API：下載圖片內容、回覆／推播結果
import { describe, it, expect, vi } from 'vitest';
import { downloadLineContent, notifyLine } from '../src/lineApi.mjs';

describe('downloadLineContent', () => {
  it('用 access token 從 api-data.line.me 下載，回傳 base64 與 media type', async () => {
    const fetchImpl = vi.fn(async () => new Response(new Uint8Array([104, 105]), { status: 200, headers: { 'content-type': 'image/jpeg' } }));
    const out = await downloadLineContent('999', 'tok', fetchImpl);
    expect(fetchImpl).toHaveBeenCalledWith('https://api-data.line.me/v2/bot/message/999/content', { headers: { Authorization: 'Bearer tok' } });
    expect(out).toEqual({ data: 'aGk=', mediaType: 'image/jpeg', bytes: 2 });
  });

  it('不支援的格式（Claude 只吃 jpeg/png/gif/webp）會丟錯', async () => {
    const fetchImpl = vi.fn(async () => new Response(new Uint8Array([1]), { status: 200, headers: { 'content-type': 'image/heic' } }));
    await expect(downloadLineContent('1', 't', fetchImpl)).rejects.toThrow(/heic/);
  });

  it('圖片超過 5MB 會丟錯', async () => {
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    const fetchImpl = vi.fn(async () => new Response(big, { status: 200, headers: { 'content-type': 'image/png' } }));
    await expect(downloadLineContent('1', 't', fetchImpl)).rejects.toThrow(/5MB/);
  });

  it('LINE 回錯誤（例如內容已過期 404）會丟錯並帶狀態碼', async () => {
    const fetchImpl = vi.fn(async () => new Response('gone', { status: 404 }));
    await expect(downloadLineContent('1', 't', fetchImpl)).rejects.toThrow(/404/);
  });

  it('messageId 只能是數字，避免組出奇怪的網址', async () => {
    await expect(downloadLineContent('../x', 't', vi.fn())).rejects.toThrow(/messageId/);
  });
});

describe('notifyLine', () => {
  const ok = () => new Response('{}', { status: 200 });

  it('預設先用 reply token 回覆（不佔免費訊息額度）', async () => {
    const fetchImpl = vi.fn(async () => ok());
    const out = await notifyLine({ replyToken: 'rt', groupId: 'Cg', text: 'hi', token: 'tok' }, fetchImpl);
    expect(out).toBe('reply');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.line.me/v2/bot/message/reply');
    expect(JSON.parse(init.body)).toEqual({ replyToken: 'rt', messages: [{ type: 'text', text: 'hi' }] });
  });

  it('reply token 過期時改用推播（push）到群組', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(new Response('{"message":"Invalid reply token"}', { status: 400 })).mockResolvedValueOnce(ok());
    const out = await notifyLine({ replyToken: 'rt', groupId: 'Cg', text: 'hi', token: 'tok' }, fetchImpl);
    expect(out).toBe('push');
    const [url, init] = fetchImpl.mock.calls[1];
    expect(url).toBe('https://api.line.me/v2/bot/message/push');
    expect(JSON.parse(init.body)).toEqual({ to: 'Cg', messages: [{ type: 'text', text: 'hi' }] });
  });

  it('mode=reply_only 時 reply 失敗就不推播', async () => {
    const fetchImpl = vi.fn(async () => new Response('x', { status: 400 }));
    const out = await notifyLine({ replyToken: 'rt', groupId: 'Cg', text: 'hi', token: 'tok', mode: 'reply_only' }, fetchImpl);
    expect(out).toBe('none');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('mode=off 時完全不發訊息', async () => {
    const fetchImpl = vi.fn();
    expect(await notifyLine({ replyToken: 'rt', groupId: 'Cg', text: 'hi', token: 'tok', mode: 'off' }, fetchImpl)).toBe('none');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
