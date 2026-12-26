import { describe, it, expect } from 'vitest';
import abilities from '../../data/abilities.json';

const byName = (name: string) => abilities.find((a) => a.name === name);

describe('背景目錄', () => {
  it('收錄 2024 與 2014 背景，撞名的改名', () => {
    for (const name of ['侍僧', '侍僧(2014)', '工匠(背景)', '運動員(背景)', '偵探', '水兵', '貴族（騎士）', '無面者']) {
      expect(byName(name)?.source, name).toBe('背景');
    }
    expect(byName('工匠')?.source).toBe('專長');
    expect(byName('博德之門侍僧')).toBeUndefined(); // 只比 PHB 多一個當地特性的變體不收
    expect(abilities.filter((a) => a.source === '背景')).toHaveLength(146);
  });

  it('固定的技能熟練會自動套用', () => {
    expect(byName('侍僧')?.statBonuses).toEqual({ skillProficiency: { 觀察: 1, 宗教: 1 } });
    expect(byName('侍僧(2014)')?.description).toContain('背景特性「信仰庇護」');
  });
});
