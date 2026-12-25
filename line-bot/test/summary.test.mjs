// PR 標題／內文與 LINE 回覆訊息
import { describe, it, expect } from 'vitest';
import { prTitle, renderPrBody, renderLineMessage } from '../src/summary.mjs';

const result = {
  monster: { name: '新怪物', nameEn: 'New Monster', cr: '9' },
  added: [{ name: '新怪物的甲殼', nameEn: 'New Monster Shell', rarity: '9', source: '新怪物', armorDecoration: true }],
  filled: [{ name: '棘茶龍的厚鱗', fields: ['decorationEffects.armor'] }],
  conflicts: [{ name: '千刃龍的飛刃+', field: 'rarity', current: '15', extracted: '16' }],
  aliases: [{ catalogName: '棘茶龍的厚鱗', extractedName: '棘茶龍厚鱗' }],
  notes: [{ name: '新怪物的甲殼', note: '效果被裁掉' }],
  unchanged: ['藥草'],
  changed: true,
};

describe('prTitle', () => {
  it('標題寫出怪物名與新增／補欄位數量', () => {
    expect(prTitle(result)).toBe('資料：MH素材目錄更新 新怪物（新增 1 筆、補欄位 1 筆）—LINE 自動辨識');
  });
});

describe('renderPrBody', () => {
  it('內文列出新增、補欄位、需人工確認的差異、別名與不確定處，以及原圖下載位置', () => {
    const body = renderPrBody(result, { runUrl: 'https://github.com/o/r/actions/runs/1', messageId: '999' });
    expect(body).toContain('新怪物的甲殼');
    expect(body).toContain('New Monster Shell');
    expect(body).toContain('棘茶龍的厚鱗');
    expect(body).toContain('decorationEffects.armor');
    expect(body).toMatch(/千刃龍的飛刃\+.*rarity.*15.*16/s);
    expect(body).toContain('棘茶龍厚鱗');
    expect(body).toContain('效果被裁掉');
    expect(body).toContain('https://github.com/o/r/actions/runs/1');
    expect(body).toMatch(/自動寫入/);
  });
});

describe('renderLineMessage', () => {
  it('直接寫進主分支時：說已更新，附 commit 連結，並提醒有幾處沒自動改', () => {
    const text = renderLineMessage(result, { type: 'commit', url: 'https://github.com/o/r/commit/abc' });
    expect(text).toContain('新怪物');
    expect(text).toContain('已更新');
    expect(text).toContain('新增 1');
    expect(text).toContain('補欄位 1');
    expect(text).toContain('與目錄不同 1');
    expect(text).toContain('https://github.com/o/r/commit/abc');
    expect(text).not.toMatch(/合併/);
  });

  it('主分支推不上去、改開 PR 時：說明需要合併並附 PR 連結', () => {
    const text = renderLineMessage(result, { type: 'pr', url: 'https://github.com/o/r/pull/5' });
    expect(text).toMatch(/合併/);
    expect(text).toContain('https://github.com/o/r/pull/5');
  });

  it('沒有變更時說明已收錄', () => {
    const text = renderLineMessage({ ...result, added: [], filled: [], conflicts: [], changed: false }, null);
    expect(text).toContain('已經都在目錄裡');
    expect(text).not.toContain('http');
  });

  it('LINE 單則訊息上限 5000 字，超過時截斷', () => {
    const many = { ...result, added: Array.from({ length: 2000 }, (_, i) => ({ name: `素材${i}` })) };
    expect(renderLineMessage(many, { type: 'commit', url: 'https://x' }).length).toBeLessThanOrEqual(5000);
  });
});
