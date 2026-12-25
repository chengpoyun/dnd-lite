// 從 LINE webhook payload 挑出要處理的圖片訊息
// 只處理「群組」與「多人聊天室」裡、由使用者直接上傳到 LINE 的圖片；
// 文字、貼圖、加入群組等事件，以及一對一私訊都不處理。

/**
 * @param {unknown} payload LINE webhook 的 JSON（{ destination, events: [...] }）
 * @param {{ allowedGroupIds?: string[] }} [options] 允許的群組 ID；空陣列或不給 = 所有群組都處理
 * @returns {{ messageId: string, groupId: string, replyToken: string, timestamp: number, redelivery?: boolean }[]}
 */
export function extractImageJobs(payload, { allowedGroupIds = [] } = {}) {
  const events = payload && Array.isArray(payload.events) ? payload.events : [];
  const allow = new Set(allowedGroupIds.filter(Boolean));
  const jobs = [];

  for (const ev of events) {
    if (ev?.type !== 'message' || ev.message?.type !== 'image') continue;
    // 外部連結的圖片（contentProvider.type = external）無法用 API 下載內容
    if (ev.message.contentProvider && ev.message.contentProvider.type !== 'line') continue;

    const src = ev.source ?? {};
    const groupId = src.type === 'group' ? src.groupId : src.type === 'room' ? src.roomId : null;
    if (!groupId) continue; // 一對一私訊不處理
    if (allow.size > 0 && !allow.has(groupId)) continue;

    const job = { messageId: String(ev.message.id), groupId, replyToken: ev.replyToken, timestamp: ev.timestamp };
    // LINE 重送（上次 webhook 沒成功回 200）照樣處理；重複由 Actions 端依 messageId 擋掉
    if (ev.deliveryContext?.isRedelivery) job.redelivery = true;
    jobs.push(job);
  }
  return jobs;
}

/** 把環境變數裡逗號分隔的群組 ID 轉成陣列 */
export function parseGroupList(value) {
  return String(value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
