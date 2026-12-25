// LINE webhook 簽章驗證
// LINE 會在標頭 x-line-signature 放 base64(HMAC-SHA256(channel secret, 原始 request body))。
// 用 Web Crypto（crypto.subtle）實作，Cloudflare Workers 與 Node 18+ 都能直接跑，不需要額外套件。

const encoder = new TextEncoder();

/** ArrayBuffer → base64 字串 */
function toBase64(buffer) {
  let binary = '';
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** 固定時間比較兩個字串，避免用回應時間猜出正確簽章 */
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * 驗證 LINE webhook 簽章。
 * @param {string} body 原始 request body（一定要用收到的原字串，不能 parse 後再 stringify）
 * @param {string|null|undefined} signature x-line-signature 標頭
 * @param {string} channelSecret LINE Messaging API channel secret
 * @returns {Promise<boolean>} 簽章正確才回 true；缺簽章或沒設定 secret 一律 false
 */
export async function verifyLineSignature(body, signature, channelSecret) {
  if (!signature || !channelSecret) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(channelSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  return timingSafeEqual(toBase64(mac), signature);
}
