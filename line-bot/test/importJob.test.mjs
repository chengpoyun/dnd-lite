// 一張圖的完整流程：分類 → 抽取 → 合併 → 產出 PR 與 LINE 文字
import { describe, it, expect, vi } from 'vitest';
import { runImport } from '../src/importJob.mjs';

const catalog = [{ name: '藥草', nameEn: 'Herb', rarity: null, source: '採集' }];
const image = { data: 'x', mediaType: 'image/png' };
const material = {
  name: '新怪物的甲殼', nameEn: 'New Monster Shell', rarity: '9', source: '新怪物', description: '',
  weaponDecoration: false, armorDecoration: true, weaponEffect: '', armorEffect: 'AC +1', uncertain: '',
};

describe('runImport', () => {
  it('不是素材表的圖片：直接略過，不抽取、不改目錄', async () => {
    const classify = vi.fn(async () => ({ is_material_table: false, reason: '晚餐照片' }));
    const extract = vi.fn();
    const out = await runImport({ image, catalog, classify, extract });
    expect(out.status).toBe('skipped');
    expect(out.reason).toBe('晚餐照片');
    expect(extract).not.toHaveBeenCalled();
  });

  it('是素材表：回傳合併後的目錄文字、PR 標題內文與 LINE 文字', async () => {
    const classify = vi.fn(async () => ({ is_material_table: true, reason: '' }));
    const extract = vi.fn(async () => ({ monster: { name: '新怪物', nameEn: 'New Monster', cr: '9' }, materials: [material] }));
    const out = await runImport({ image, catalog, classify, extract, meta: { runUrl: 'https://run', messageId: '1' } });
    expect(out.status).toBe('changed');
    expect(JSON.parse(out.catalogText)).toHaveLength(2);
    expect(out.catalogText.endsWith('\n')).toBe(true);
    expect(out.prTitle).toContain('新怪物');
    expect(out.prBody).toContain('新怪物的甲殼');
    expect(out.commitTitle).toContain('新怪物');
    expect(out.lineText({ type: 'commit', url: 'https://c' })).toContain('https://c');
    expect(extract).toHaveBeenCalledWith(image, catalog);
  });

  it('是素材表但內容都已收錄：status = unchanged，不需要開 PR', async () => {
    const classify = vi.fn(async () => ({ is_material_table: true, reason: '' }));
    const extract = vi.fn(async () => ({
      monster: { name: '', nameEn: '', cr: '' },
      materials: [{ ...material, name: '藥草', nameEn: 'Herb', rarity: '', source: '採集', armorDecoration: false, armorEffect: '' }],
    }));
    const out = await runImport({ image, catalog, classify, extract });
    expect(out.status).toBe('unchanged');
    expect(out.lineText(null)).toContain('已經都在目錄裡');
  });

  it('是素材表但一筆都讀不出來：status = empty', async () => {
    const classify = vi.fn(async () => ({ is_material_table: true, reason: '' }));
    const extract = vi.fn(async () => ({ monster: { name: '', nameEn: '', cr: '' }, materials: [] }));
    const out = await runImport({ image, catalog, classify, extract });
    expect(out.status).toBe('empty');
  });
});
