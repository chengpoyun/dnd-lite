// 從 LINE webhook 事件挑出「群組裡的圖片訊息」
import { describe, it, expect } from 'vitest';
import { extractImageJobs } from '../src/events.mjs';

const imageEvent = (over = {}) => ({
  type: 'message',
  replyToken: 'rt-1',
  timestamp: 1766600000000,
  source: { type: 'group', groupId: 'Cgroup1', userId: 'Uuser' },
  message: { id: '111', type: 'image', contentProvider: { type: 'line' } },
  ...over,
});

describe('extractImageJobs', () => {
  it('群組圖片訊息轉成一個工作（messageId、groupId、replyToken）', () => {
    const jobs = extractImageJobs({ events: [imageEvent()] });
    expect(jobs).toEqual([{ messageId: '111', groupId: 'Cgroup1', replyToken: 'rt-1', timestamp: 1766600000000 }]);
  });

  it('不是圖片的訊息、加入群組等事件都忽略', () => {
    const jobs = extractImageJobs({
      events: [
        imageEvent({ message: { id: '2', type: 'text', text: 'hi' } }),
        { type: 'join', source: { type: 'group', groupId: 'Cgroup1' } },
        imageEvent({ message: { id: '3', type: 'sticker' } }),
      ],
    });
    expect(jobs).toEqual([]);
  });

  it('一對一私訊的圖片不處理（只處理群組與多人聊天室）', () => {
    const jobs = extractImageJobs({
      events: [
        imageEvent({ source: { type: 'user', userId: 'U1' } }),
        imageEvent({ message: { id: '4', type: 'image', contentProvider: { type: 'line' } }, source: { type: 'room', roomId: 'Rroom' } }),
      ],
    });
    expect(jobs.map((j) => j.messageId)).toEqual(['4']);
    expect(jobs[0].groupId).toBe('Rroom');
  });

  it('外部連結的圖片（contentProvider 不是 line）抓不到內容，忽略', () => {
    const jobs = extractImageJobs({
      events: [imageEvent({ message: { id: '5', type: 'image', contentProvider: { type: 'external', originalContentUrl: 'https://x' } } })],
    });
    expect(jobs).toEqual([]);
  });

  it('有設定允許的群組時，只處理名單內的群組', () => {
    const payload = {
      events: [imageEvent(), imageEvent({ source: { type: 'group', groupId: 'Cother' }, message: { id: '6', type: 'image', contentProvider: { type: 'line' } } })],
    };
    expect(extractImageJobs(payload, { allowedGroupIds: ['Cother'] }).map((j) => j.messageId)).toEqual(['6']);
    // 名單是空的 → 全部群組都處理
    expect(extractImageJobs(payload, { allowedGroupIds: [] })).toHaveLength(2);
  });

  it('LINE 重送的事件（isRedelivery）照樣處理，並標記為重送（重複由 Actions 端依 messageId 擋掉）', () => {
    const jobs = extractImageJobs({ events: [imageEvent({ deliveryContext: { isRedelivery: true } })] });
    expect(jobs).toHaveLength(1);
    expect(jobs[0].redelivery).toBe(true);
  });

  it('payload 格式不對時回傳空陣列、不丟錯', () => {
    expect(extractImageJobs(null)).toEqual([]);
    expect(extractImageJobs({})).toEqual([]);
    expect(extractImageJobs({ events: 'x' })).toEqual([]);
  });
});
