// LINE webhook 簽章驗證：x-line-signature = base64(HMAC-SHA256(channel secret, 原始 body))
import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import { verifyLineSignature } from '../src/signature.mjs';

const secret = 'test-channel-secret';
const body = JSON.stringify({ destination: 'U123', events: [] });
const sign = (b, s = secret) => createHmac('sha256', s).update(b).digest('base64');

describe('verifyLineSignature', () => {
  it('正確簽章回傳 true', async () => {
    expect(await verifyLineSignature(body, sign(body), secret)).toBe(true);
  });

  it('body 被竄改時回傳 false', async () => {
    expect(await verifyLineSignature(body + ' ', sign(body), secret)).toBe(false);
  });

  it('用錯的 secret 簽出來的回傳 false', async () => {
    expect(await verifyLineSignature(body, sign(body, 'other'), secret)).toBe(false);
  });

  it('沒有簽章或沒有設定 secret 時回傳 false（不能放行）', async () => {
    expect(await verifyLineSignature(body, '', secret)).toBe(false);
    expect(await verifyLineSignature(body, null, secret)).toBe(false);
    expect(await verifyLineSignature(body, sign(body), '')).toBe(false);
  });

  it('中文內容也能正確驗證（以 UTF-8 計算）', async () => {
    const zh = JSON.stringify({ text: '千刃龍的飛刃+' });
    expect(await verifyLineSignature(zh, sign(zh), secret)).toBe(true);
  });
});
