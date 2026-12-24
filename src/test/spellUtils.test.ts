import { describe, it, expect } from 'vitest';
import {
  getSpellLevelText,
  getSchoolColor,
  isSpellcaster,
  calculateMaxPrepared,
  calculateMaxCantrips,
} from '../../utils/spellUtils';
import type { ClassInfo } from '../../types';

const classInfo = (name: string, level: number, subclassName?: string): ClassInfo => ({
  name,
  level,
  hitDie: 'd6',
  isPrimary: true,
  subclassName,
});

describe('getSpellLevelText', () => {
  it('0 環回傳「戲法」', () => {
    expect(getSpellLevelText(0)).toBe('戲法');
  });

  it('1-9 環回傳「N環法術」', () => {
    expect(getSpellLevelText(1)).toBe('1環法術');
    expect(getSpellLevelText(9)).toBe('9環法術');
  });
});

describe('getSchoolColor', () => {
  it('回傳對應學派的顏色設定', () => {
    expect(getSchoolColor('塑能')).toEqual(
      expect.objectContaining({ name: '塑能', color: 'red', bg: 'bg-red-500' })
    );
    expect(getSchoolColor('死靈')).toEqual(
      expect.objectContaining({ name: '死靈', color: 'green' })
    );
  });
});

describe('isSpellcaster', () => {
  it('職業列表包含施法職業時回傳 true', () => {
    expect(isSpellcaster(['戰士', '法師'])).toBe(true);
    expect(isSpellcaster(['牧師'])).toBe(true);
  });

  it('半施法者（聖騎士/遊俠）與奇械師也算施法職業', () => {
    expect(isSpellcaster(['聖騎士'])).toBe(true);
    expect(isSpellcaster(['遊俠'])).toBe(true);
    expect(isSpellcaster(['奇械師'])).toBe(true);
  });

  it('武僧不是施法職業（迴歸測試：曾經誤把武僧列為施法者，與 spellSlots.ts 的法術位計算規則矛盾）', () => {
    expect(isSpellcaster(['武僧'])).toBe(false);
    expect(isSpellcaster(['武僧', '戰士'])).toBe(false);
  });

  it('職業列表不含任何施法職業時回傳 false', () => {
    expect(isSpellcaster(['戰士', '野蠻人'])).toBe(false);
  });

  it('空陣列回傳 false', () => {
    expect(isSpellcaster([])).toBe(false);
  });
});

// 5R（2024）：準備法術與戲法數量直接依「該職業等級」查表，不再加屬性調整值；多職各查各的再相加
const byLevel = (fn: (classes: ClassInfo[]) => number, name: string, subclass?: string) =>
  Array.from({ length: 20 }, (_, i) => fn([classInfo(name, i + 1, subclass)]));

const FULL = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
const HALF = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];
const THIRD = [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13];

describe('calculateMaxPrepared', () => {
  it.each([
    ['吟遊詩人', FULL],
    ['牧師', FULL],
    ['德魯伊', FULL],
    ['術士', [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22]],
    ['法師', [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25]],
    ['咒術師', [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15]],
    ['聖騎士', HALF],
    ['遊俠', HALF],
    ['奇械師', HALF],
  ])('%s 1–20 級', (name, expected) => {
    expect(byLevel(calculateMaxPrepared, name)).toEqual(expected);
  });

  it('奧術騎士／奧術詭術師 3 級起才有，其他子職業為 0', () => {
    expect(byLevel(calculateMaxPrepared, '戰士', '奧術騎士')).toEqual(THIRD);
    expect(byLevel(calculateMaxPrepared, '遊蕩者', '奧術詭術師')).toEqual(THIRD);
    expect(calculateMaxPrepared([classInfo('戰士', 10, '冠軍')])).toBe(0);
  });

  it('多職業各自查表後相加；非施法職業與空陣列為 0', () => {
    expect(calculateMaxPrepared([classInfo('牧師', 3), classInfo('法師', 2), classInfo('戰士', 5)])).toBe(11);
    expect(calculateMaxPrepared([])).toBe(0);
  });
});

describe('calculateMaxCantrips', () => {
  // [1–3 級, 4–9 級, 10–20 級]
  it.each([
    ['牧師', 3, 4, 5],
    ['法師', 3, 4, 5],
    ['吟遊詩人', 2, 3, 4],
    ['德魯伊', 2, 3, 4],
    ['咒術師', 2, 3, 4],
    ['術士', 4, 5, 6],
    ['聖騎士', 0, 0, 0],
    ['遊俠', 0, 0, 0],
  ])('%s', (name, low, mid, high) => {
    const values = byLevel(calculateMaxCantrips, name);
    expect([values[0], values[2], values[3], values[8], values[9], values[19]]).toEqual([low, low, mid, mid, high, high]);
  });

  it('奇械師在 10、14 級增加', () => {
    const values = byLevel(calculateMaxCantrips, '奇械師');
    expect([values[0], values[8], values[9], values[12], values[13]]).toEqual([2, 2, 3, 3, 4]);
  });

  it('1/3 施法子職業 3 級起，10 級加一', () => {
    const knight = byLevel(calculateMaxCantrips, '戰士', '奧術騎士');
    const trickster = byLevel(calculateMaxCantrips, '遊蕩者', '奧術詭術師');
    expect([knight[1], knight[2], knight[9]]).toEqual([0, 2, 3]);
    expect([trickster[1], trickster[2], trickster[9]]).toEqual([0, 3, 4]);
  });

  it('多職業相加', () => {
    expect(calculateMaxCantrips([classInfo('法師', 5), classInfo('術士', 1)])).toBe(8);
  });
});
