/** 改職業／等級／子職業後自動學能力：讀已學、算差異、寫入，回傳給彈窗顯示的結果 */
import type { CharacterStats } from '../types';
import { getEffectiveClasses } from '../utils/classUtils';
import { getFinalAbilityModifier } from '../utils/characterAttributes';
import { ABILITY_KEYS } from '../utils/characterConstants';
import { computeMaxUses, getAbilityClassName, planAutoLearn, type LearnContext } from '../utils/autoLearn';
import type { AbilityDef } from '../types/ability';
import { abilityToCreateData, getAbilities } from './abilityCatalog';
import * as AbilityService from './abilityService';

export interface ReportItem {
  id: string;
  name: string;
  tag: string;
  description: string;
  maxUses: number;
}

export interface AutoLearnReport {
  title: string;
  learned: ReportItem[];
  extras: ReportItem[];
  updated: { name: string; from: number; to: number }[];
  removable: ReportItem[];
  failed: string[];
}

const signature = (stats: CharacterStats) =>
  getEffectiveClasses(stats)
    .map((c) => `${c.name}/${c.subclassName ?? ''}/${c.level}/${c.isPrimary}`)
    .sort()
    .join('|');

export const haveClassesChanged = (before: CharacterStats, after: CharacterStats) =>
  signature(before) !== signature(after);

const toContext = (stats: CharacterStats): LearnContext => ({
  classes: getEffectiveClasses(stats),
  modifiers: Object.fromEntries(
    ABILITY_KEYS.map((key) => [key, getFinalAbilityModifier(stats, key)])
  ) as LearnContext['modifiers'],
});

/** `職業-子職: 能力 (N級)` → `能力` */
const shortName = (name: string) =>
  (name.includes(': ') ? name.slice(name.indexOf(': ') + 2) : name.slice(name.indexOf('-') + 1)).replace(/ \(\d+級\)$/, '');

const describeClasses = (stats: CharacterStats) =>
  getEffectiveClasses(stats)
    .map((c) => `${c.name} ${c.level}${c.subclassName ? `（${c.subclassName}）` : ''}`)
    .join(' / ');

/** 手動學習時帶入的次數；角色沒有該職業、又得看職業等級時算不出來，給 1 */
export function suggestMaxUses(def: AbilityDef, stats: CharacterStats): number {
  const context = toContext(stats);
  const className = getAbilityClassName(def);
  const classLevel = context.classes.find((c) => c.name === className)?.level ?? 0;
  if (!classLevel && typeof def.uses === 'object' && 'perLevel' in def.uses) return 1;
  return computeMaxUses(def, classLevel, context);
}

export async function applyAutoLearn(
  characterId: string,
  before: CharacterStats,
  after: CharacterStats
): Promise<AutoLearnReport | null> {
  if (!haveClassesChanged(before, after)) return null;

  const [catalog, learned] = await Promise.all([getAbilities(), AbilityService.getCharacterAbilities(characterId)]);
  const plan = planAutoLearn(catalog, learned, toContext(before), toContext(after));
  if (!plan.learn.length && !plan.update.length && !plan.remove.length) return null;

  const report: AutoLearnReport = {
    title: `${describeClasses(before)} → ${describeClasses(after)}`,
    learned: [],
    extras: [],
    updated: [],
    removable: plan.remove.map((a) => ({
      id: a.id,
      name: shortName(a.name_override ?? ''),
      tag: (a.name_override ?? '').split(/[:\-(]/)[0],
      description: a.description_override ?? '',
      maxUses: a.max_uses,
    })),
    failed: [],
  };

  // 能力列表新的排在最前面：熟練與表格先寫，再由高等級寫到低等級
  const ordered = [...plan.learn].sort((a, b) => Number(b.isExtra) - Number(a.isExtra) || b.level - a.level);
  for (const item of ordered) {
    const result = await AbilityService.createCharacterAbility(characterId, abilityToCreateData(item.def, item.maxUses));
    const name = shortName(item.def.name);
    if (!result.success) {
      report.failed.push(name);
      continue;
    }
    (item.isExtra ? report.extras : report.learned).unshift({
      id: item.def.name,
      name,
      tag: `${item.className} ${item.level}級`,
      description: item.def.description,
      maxUses: item.maxUses,
    });
  }

  for (const u of plan.update) {
    try {
      await AbilityService.updateCharacterAbility(u.id, { max_uses: u.to, current_uses: u.current });
      report.updated.push({ name: shortName(u.name), from: u.from, to: u.to });
    } catch (error) {
      console.error('更新能力次數失敗:', error);
      report.failed.push(shortName(u.name));
    }
  }

  return report;
}
