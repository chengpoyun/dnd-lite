import { describe, it, expect } from 'vitest';
import abilities from '../../data/abilities.json';

const byName = (name: string) => abilities.find((a) => a.name === name);

describe('種族特性目錄', () => {
  it('收錄 2024、效果不同的 2014 版與亞種特性', () => {
    for (const name of ['矮人-石中精妙', '矮人(2014)-石中精妙', '矮人(2014)-丘陵矮人: 屬性加值', '牛頭人(2014)-角擊', '洛溫仙靈-飛行']) {
      expect(byName(name)?.source, name).toBe('種族');
    }
    expect(byName('矮人(2014)-黑暗視覺')).toBeDefined(); // 60 尺，和 2024 的 120 尺不同
    expect(byName('精靈(2014)-黑暗視覺')).toBeUndefined(); // 和 2024 相同
    expect(abilities.filter((a) => a.source === '種族')).toHaveLength(582);
  });

  it('只有無條件的固定加值會自動套用', () => {
    expect(byName('矮人(2014)-屬性加值')?.statBonuses).toEqual({ abilityScores: { con: 2 } });
    expect(byName('半獸人-兇惡')?.statBonuses).toEqual({ skillProficiency: { 威嚇: 1 } });
    expect(byName('戰俑-內嵌防護')?.statBonuses).toEqual({ combatStats: { ac: 1 } });
    expect(byName('矮人-石中精妙')?.statBonuses).toEqual({});
  });
});
