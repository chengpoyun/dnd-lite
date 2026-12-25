// 素材合併規則（從 dnd-lite-line-inbox 的 src/catalog.mjs 搬來，Notion 待上線素材同步共用）
import { describe, it, expect } from 'vitest';
import { sanitizeMaterials, mergeMaterials, serializeCatalog, toCatalogEntry } from '../../scripts/lib/mhCatalogMerge.mjs';

const base = () => [
  {
    name: '千刃龍的飛刃+',
    nameEn: 'Seregios Airblade+',
    rarity: '15',
    source: '千刃龍',
    weaponDecoration: true,
    armorDecoration: true,
    decorationEffects: { weapon: { note: '剝取優勢' }, armor: { note: '攀爬速度' } },
  },
  { name: '棘茶龍的厚鱗', nameEn: 'Espinas Thick Scale', rarity: '15', source: '棘茶龍', armorDecoration: true },
  { name: '藥草', nameEn: 'Herb', rarity: null, source: '採集' },
];

const mat = (over = {}) => ({
  name: '新怪物的甲殼',
  nameEn: 'New Monster Shell',
  rarity: '9',
  source: '新怪物',
  description: '',
  weaponDecoration: false,
  armorDecoration: true,
  weaponEffect: '',
  armorEffect: '穿戴時 AC +1。',
  uncertain: '',
  ...over,
});

describe('sanitizeMaterials', () => {
  it('去掉前後空白、丟掉沒有中文名稱的條目', () => {
    const out = sanitizeMaterials([mat({ name: '  新怪物的甲殼 ', nameEn: ' New Monster Shell ' }), mat({ name: '   ' })]);
    expect(out).toHaveLength(1);
    expect(out[0].name).toBe('新怪物的甲殼');
    expect(out[0].nameEn).toBe('New Monster Shell');
  });

  it('CR 只接受整數或分數文字（如 15、1/8），其他值清成空的並記到 uncertain', () => {
    const out = sanitizeMaterials([mat({ rarity: 'CR 15' }), mat({ name: 'b', rarity: '1/8' }), mat({ name: 'c', rarity: '十五' })]);
    expect(out[0].rarity).toBe('15');
    expect(out[1].rarity).toBe('1/8');
    expect(out[2].rarity).toBe('');
    expect(out[2].uncertain).toContain('CR');
  });

  it('同一張圖裡重複出現的素材只留第一筆', () => {
    const out = sanitizeMaterials([mat(), mat({ armorEffect: '另一個' })]);
    expect(out).toHaveLength(1);
  });

  it('輸入不是陣列時回傳空陣列', () => {
    expect(sanitizeMaterials(undefined)).toEqual([]);
  });
});

describe('toCatalogEntry', () => {
  it('轉成目錄格式：空欄位不寫出、CR 空的寫 null、有效果文字才寫 decorationEffects', () => {
    expect(toCatalogEntry(mat())).toEqual({
      name: '新怪物的甲殼',
      nameEn: 'New Monster Shell',
      rarity: '9',
      source: '新怪物',
      armorDecoration: true,
      decorationEffects: { armor: { note: '穿戴時 AC +1。' } },
    });
    expect(toCatalogEntry(mat({ rarity: '', armorDecoration: false, armorEffect: '', description: '採集素材' }))).toEqual({
      name: '新怪物的甲殼',
      nameEn: 'New Monster Shell',
      rarity: null,
      source: '新怪物',
      description: '採集素材',
    });
  });

  it('來源空白時預設為「採集」（與目錄慣例一致）', () => {
    expect(toCatalogEntry(mat({ source: '' })).source).toBe('採集');
  });
});

describe('mergeMaterials', () => {
  it('目錄沒有的素材加在最後面，列在 added', () => {
    const r = mergeMaterials(base(), [mat()]);
    expect(r.catalog).toHaveLength(4);
    expect(r.catalog[3].name).toBe('新怪物的甲殼');
    expect(r.added.map((e) => e.name)).toEqual(['新怪物的甲殼']);
    expect(r.changed).toBe(true);
  });

  it('不會改動傳進來的原陣列', () => {
    const catalog = base();
    const snapshot = JSON.stringify(catalog);
    mergeMaterials(catalog, [mat(), mat({ name: '棘茶龍的厚鱗', nameEn: '', weaponDecoration: true })]);
    expect(JSON.stringify(catalog)).toBe(snapshot);
  });

  it('已收錄的素材只補空白欄位：補效果、補旗標，列在 filled', () => {
    const r = mergeMaterials(base(), [
      mat({ name: '棘茶龍的厚鱗', nameEn: 'Espinas Thick Scale', rarity: '15', source: '棘茶龍', weaponDecoration: true, weaponEffect: '火焰傷害 +1d6', armorEffect: '毒抗性' }),
    ]);
    const entry = r.catalog.find((e) => e.name === '棘茶龍的厚鱗');
    expect(entry?.weaponDecoration).toBe(true);
    expect(entry?.decorationEffects).toEqual({ weapon: { note: '火焰傷害 +1d6' }, armor: { note: '毒抗性' } });
    expect(r.filled).toEqual([{ name: '棘茶龍的厚鱗', fields: ['weaponDecoration', 'decorationEffects.weapon', 'decorationEffects.armor'] }]);
    expect(r.added).toEqual([]);
  });

  it('已有的值和辨識結果不同時不覆寫，列在 conflicts 給人確認', () => {
    const r = mergeMaterials(base(), [
      mat({ name: '千刃龍的飛刃+', nameEn: 'Seregios Airblade+', rarity: '16', source: '千刃龍', weaponDecoration: true, armorDecoration: true, weaponEffect: '剝取有優勢（新寫法）', armorEffect: '攀爬速度' }),
    ]);
    const entry = r.catalog.find((e) => e.name === '千刃龍的飛刃+');
    expect(entry?.rarity).toBe('15');
    expect(entry?.decorationEffects.weapon.note).toBe('剝取優勢');
    expect(r.conflicts).toEqual([
      { name: '千刃龍的飛刃+', field: 'rarity', current: '15', extracted: '16' },
      { name: '千刃龍的飛刃+', field: 'decorationEffects.weapon', current: '剝取優勢', extracted: '剝取有優勢（新寫法）' },
    ]);
    expect(r.changed).toBe(false);
  });

  it('中文名不同但英文名相同（忽略大小寫與符號）時視為同一筆，列在 aliases，不新增重複條目', () => {
    const r = mergeMaterials(base(), [mat({ name: '棘茶龍厚鱗', nameEn: 'espinas thick-scale', armorEffect: '毒抗性' })]);
    expect(r.catalog).toHaveLength(3);
    expect(r.aliases).toEqual([{ catalogName: '棘茶龍的厚鱗', extractedName: '棘茶龍厚鱗' }]);
    expect(r.filled[0]).toEqual({ name: '棘茶龍的厚鱗', fields: ['decorationEffects.armor'] });
  });

  it('完全一樣的素材再傳一次：沒有任何變更', () => {
    const r = mergeMaterials(base(), [
      mat({ name: '藥草', nameEn: 'Herb', rarity: '', source: '採集', armorDecoration: false, armorEffect: '' }),
    ]);
    expect(r.changed).toBe(false);
    expect(r.unchanged).toEqual(['藥草']);
  });

  it('辨識到但不確定的內容（uncertain）會帶出來給 PR 說明', () => {
    const r = mergeMaterials(base(), [mat({ uncertain: '效果文字被裁掉一半' })]);
    expect(r.notes).toEqual([{ name: '新怪物的甲殼', note: '效果文字被裁掉一半' }]);
    // uncertain 不寫進目錄
    expect(r.catalog[3]).not.toHaveProperty('uncertain');
  });

  it('已存在 statBonuses 的效果，補 note 時保留 statBonuses', () => {
    const catalog = [{ name: 'X', nameEn: 'X', rarity: '1', source: 'Y', weaponDecoration: true, decorationEffects: { weapon: { statBonuses: { combatStats: { attackDamage: '1d6' } } } } }];
    const r = mergeMaterials(catalog, [mat({ name: 'X', nameEn: 'X', rarity: '1', source: 'Y', weaponDecoration: true, armorDecoration: false, weaponEffect: '額外 1d6 火焰傷害', armorEffect: '' })]);
    expect(r.catalog[0].decorationEffects.weapon).toEqual({ statBonuses: { combatStats: { attackDamage: '1d6' } }, note: '額外 1d6 火焰傷害' });
  });
});

describe('serializeCatalog', () => {
  it('輸出格式與 dnd-lite 現有檔案一致（2 空格縮排、中文不跳脫、結尾換行）', () => {
    const text = '[\n  {\n    "name": "藥草",\n    "nameEn": "Herb",\n    "rarity": null,\n    "source": "採集"\n  }\n]\n';
    expect(serializeCatalog(JSON.parse(text))).toBe(text);
  });
});
