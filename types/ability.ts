import type { AbilitySource, AbilityRecoveryType, CreateAbilityData } from '../services/abilityService';

/** 使用次數：固定值、依職業等級、屬性調整值、熟練加值、職業等級倍數 */
export type AbilityUses =
  | number
  | { byLevel: Record<string, number> }
  | { ability: 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'; min: number; mult?: number; plus?: number | Record<string, number> }
  | { proficiency: true }
  | { perLevel: number; plus?: number };

/** 能力目錄條目（data/abilities.json 的單筆結構） */
export interface AbilityDef {
  name: string;
  nameEn: string;
  description: string;
  source: AbilitySource;
  recoveryType: AbilityRecoveryType;
  affectsStats?: boolean;
  statBonuses?: CreateAbilityData['stat_bonuses'];
  /** 最大使用次數的算法（職業能力才有）；0 代表沒有自己的次數（共用引導神力、法術位等） */
  uses?: AbilityUses;
  /** 名稱沒有標職業／等級的能力，用這裡指定何時自動學會 */
  grantedBy?: { class: string; subclass: string; level: number };
  /** 取代掉的原職業能力名稱：有這項能力時不學那一項 */
  replaces?: string;
}
