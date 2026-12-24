import type { ClassInfo } from '../types';
import {
  FULL_CASTER_CLASS_NAMES,
  HALF_CASTER_CLASS_NAMES,
  ARTIFICER_CLASS_NAME,
  THIRD_CASTER_CLASS_SUBCLASS,
} from './spellSlots';

export const SPELL_SCHOOLS = {
  '塑能': { 
    name: '塑能',
    color: 'red', 
    bg: 'bg-red-500', 
    text: 'text-red-400', 
    border: 'border-red-500',
    bgLight: 'bg-red-500/20'
  },
  '惑控': { 
    name: '惑控',
    color: 'pink', 
    bg: 'bg-pink-500', 
    text: 'text-pink-400', 
    border: 'border-pink-500',
    bgLight: 'bg-pink-500/20'
  },
  '預言': { 
    name: '預言',
    color: 'gray', 
    bg: 'bg-gray-500', 
    text: 'text-gray-400', 
    border: 'border-gray-500',
    bgLight: 'bg-gray-500/20'
  },
  '咒法': { 
    name: '咒法',
    color: 'yellow', 
    bg: 'bg-yellow-500', 
    text: 'text-yellow-400', 
    border: 'border-yellow-500',
    bgLight: 'bg-yellow-500/20'
  },
  '變化': { 
    name: '變化',
    color: 'orange', 
    bg: 'bg-orange-500', 
    text: 'text-orange-400', 
    border: 'border-orange-500',
    bgLight: 'bg-orange-500/20'
  },
  '防護': { 
    name: '防護',
    color: 'blue', 
    bg: 'bg-blue-500', 
    text: 'text-blue-400', 
    border: 'border-blue-500',
    bgLight: 'bg-blue-500/20'
  },
  '死靈': { 
    name: '死靈',
    color: 'green', 
    bg: 'bg-green-500', 
    text: 'text-green-400', 
    border: 'border-green-500',
    bgLight: 'bg-green-500/20'
  },
  '幻術': { 
    name: '幻術',
    color: 'purple', 
    bg: 'bg-purple-500', 
    text: 'text-purple-400', 
    border: 'border-purple-500',
    bgLight: 'bg-purple-500/20'
  },
} as const;

export type SpellSchool = keyof typeof SPELL_SCHOOLS;

/**
 * 施法職業名稱（不含 1/3 施法者，那需要搭配特定子職業才算，見 spellSlots.ts 的
 * THIRD_CASTER_CLASS_SUBCLASS）。跟 spellSlots.ts 共用同一份分類，避免兩邊各自
 * 維護一套「誰算施法者」的名單而互相矛盾（曾經這裡誤把武僧列為施法職業）。
 */
const SPELLCASTER_CLASSES: readonly string[] = [
  ...FULL_CASTER_CLASS_NAMES,
  ...HALF_CASTER_CLASS_NAMES,
  ARTIFICER_CLASS_NAME,
];

/**
 * 取得法術環位的顯示文字
 * @param level 0-9 環位
 * @returns "戲法" 或 "N環法術"
 */
export function getSpellLevelText(level: number): string {
  if (level === 0) return '戲法';
  return `${level}環法術`;
}

/**
 * 取得法術學派的顏色配置
 * @param school 法術學派名稱
 * @returns 顏色配置物件
 */
export function getSchoolColor(school: SpellSchool) {
  return SPELL_SCHOOLS[school];
}

/**
 * 判斷職業列表中是否包含施法職業
 * @param classNames 職業名稱陣列
 * @returns 是否為施法者
 */
export function isSpellcaster(classNames: string[]): boolean {
  return classNames.some(name => SPELLCASTER_CLASSES.includes(name as any));
}

// 5R（2024）職業表：索引 0 = 1 級。奇械師與兩個 1/3 施法子職業是社群站數字，其餘為官方免費規則
const FULL_PREPARED = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
const HALF_PREPARED = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];
const THIRD_PREPARED = [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13];

const PREPARED_BY_CLASS: Record<string, readonly number[]> = {
  '吟遊詩人': FULL_PREPARED,
  '牧師': FULL_PREPARED,
  '德魯伊': FULL_PREPARED,
  '術士': [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
  '法師': [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25],
  '咒術師': [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
  '聖騎士': HALF_PREPARED,
  '遊俠': HALF_PREPARED,
  '奇械師': HALF_PREPARED,
  '奧術騎士': THIRD_PREPARED,
  '奧術詭術師': THIRD_PREPARED,
};

/** [起始等級, 戲法數量]，取最後一個已達到的門檻 */
const CANTRIPS_BY_CLASS: Record<string, readonly (readonly [number, number])[]> = {
  '吟遊詩人': [[1, 2], [4, 3], [10, 4]],
  '牧師': [[1, 3], [4, 4], [10, 5]],
  '德魯伊': [[1, 2], [4, 3], [10, 4]],
  '術士': [[1, 4], [4, 5], [10, 6]],
  '法師': [[1, 3], [4, 4], [10, 5]],
  '咒術師': [[1, 2], [4, 3], [10, 4]],
  '奇械師': [[1, 2], [10, 3], [14, 4]],
  '奧術騎士': [[3, 2], [10, 3]],
  '奧術詭術師': [[3, 3], [10, 4]],
};

/** 查表用的鍵：1/3 施法者看子職業，其餘看職業 */
function spellTableKey({ name, subclassName }: ClassInfo): string {
  return subclassName && THIRD_CASTER_CLASS_SUBCLASS[name] === subclassName ? subclassName : name;
}

/**
 * 可準備法術數量：各職業依自己的等級查表後相加（5R 多職是各職業分開準備，
 * 但本 app 的法術不記所屬職業，所以只管總數）。永遠準備的法術不佔這個數量。
 */
export function calculateMaxPrepared(classes: ClassInfo[]): number {
  return classes.reduce((sum, cls) => {
    const table = PREPARED_BY_CLASS[spellTableKey(cls)];
    return sum + (table?.[Math.min(cls.level, 20) - 1] ?? 0);
  }, 0);
}

/** 可準備戲法數量：同樣各職業查表後相加 */
export function calculateMaxCantrips(classes: ClassInfo[]): number {
  return classes.reduce((sum, cls) => {
    const steps = CANTRIPS_BY_CLASS[spellTableKey(cls)] ?? [];
    return sum + steps.reduce((count, [from, value]) => (cls.level >= from ? value : count), 0);
  }, 0);
}
