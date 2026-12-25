// LINE Messaging API：下載使用者傳的圖片、把結果回到群組
// 文件：https://developers.line.biz/en/reference/messaging-api/

/** Claude 看圖支援的格式 */
const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
/** Claude 單張圖片上限 5MB */
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * 下載圖片內容。LINE 只保留一段時間，過期會回 404。
 * @param {string} messageId webhook 裡的 message.id（純數字）
 * @param {string} accessToken channel access token
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<{ data: string, mediaType: string, bytes: number }>} data 為 base64
 */
export async function downloadLineContent(messageId, accessToken, fetchImpl = fetch) {
  if (!/^\d+$/.test(String(messageId))) throw new Error(`messageId 格式不對：${messageId}`);
  const res = await fetchImpl(`https://api-data.line.me/v2/bot/message/${messageId}/content`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`下載 LINE 圖片失敗（HTTP ${res.status}）：${(await res.text()).slice(0, 200)}`);

  const mediaType = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!SUPPORTED_TYPES.has(mediaType)) throw new Error(`不支援的圖片格式：${mediaType || '未知'}`);

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error(`圖片 ${(buf.length / 1024 / 1024).toFixed(1)}MB，超過 Claude 的 5MB 上限`);
  return { data: buf.toString('base64'), mediaType, bytes: buf.length };
}

async function postJson(fetchImpl, url, token, body) {
  return fetchImpl(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/**
 * 把結果傳回群組。
 * mode：
 *   reply_then_push（預設）先用 reply token 回覆（免費、不佔每月訊息額度）；token 過期就推播（push，會佔額度）
 *   reply_only      只用 reply，過期就不發
 *   off             不發訊息
 * @returns {Promise<'reply'|'push'|'none'>} 實際用了哪種方式
 */
export async function notifyLine({ replyToken, groupId, text, token, mode = 'reply_then_push' }, fetchImpl = fetch) {
  if (mode === 'off' || !text) return 'none';
  const messages = [{ type: 'text', text }];

  if (replyToken) {
    const res = await postJson(fetchImpl, 'https://api.line.me/v2/bot/message/reply', token, { replyToken, messages });
    if (res.ok) return 'reply';
    console.warn(`LINE reply 失敗（HTTP ${res.status}），reply token 可能已過期`);
  }
  if (mode === 'reply_only' || !groupId) return 'none';

  const res = await postJson(fetchImpl, 'https://api.line.me/v2/bot/message/push', token, { to: groupId, messages });
  if (!res.ok) throw new Error(`LINE push 失敗（HTTP ${res.status}）：${(await res.text()).slice(0, 200)}`);
  return 'push';
}
