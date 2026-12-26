import { describe, it, expect } from 'vitest';
import abilities from '../../data/abilities.json';

const byName = (name: string) => abilities.find((a) => a.name === name);

describe('專長目錄', () => {
  it('收錄 2024、規則不同的 2014 版與其他官方書的專長', () => {
    for (const name of ['演員', '演員(2014)', '擒抱者', '異種龍紋', '異種龍紋(2014)', '寒地施法者', '外層位面後裔']) {
      expect(byName(name)?.source, name).toBe('專長');
    }
    expect(abilities.filter((a) => a.source === '專長')).toHaveLength(305);
  });

  it('只有無條件的固定加值會自動套用', () => {
    expect(byName('演員')?.statBonuses).toEqual({ abilityScores: { cha: 1 } });
    expect(byName('超凡強韌之恩惠')?.statBonuses).toEqual({ combatStats: { maxHp: 40 } });
    expect(byName('擒抱者')?.statBonuses).toEqual({});
  });

  it('能力名稱不重複', () => {
    const names = abilities.map((a) => a.name);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
});
